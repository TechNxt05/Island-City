import type { Game } from './game';
import type { Vehicle } from '../entities/vehicle';
import type { Strike } from '../entities/rig';
import { Quaternion, type InstancedMesh } from '../gfx/babylon';
import type { Geo, RGB } from '../gfx/geo';
import { clamp, damp, type V3 } from '../core/math';

const RIM: RGB = [26, 26, 30], HUB: RGB = [44, 46, 52], RADIUS = 0.185, RAKE = 0.42;
function wheel(g: Geo) { const n = 18; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = RADIUS * Math.PI / n + 0.006; g.box(Math.cos(a) * RADIUS, Math.sin(a) * RADIUS, 0, 0.015, r, 0.015, RIM, { q: { x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) } }); } g.box(0, 0, 0.012, 0.06, 0.045, 0.02, HUB); g.box(0, -0.002, 0.012, RADIUS, 0.017, 0.008, HUB); g.box(0, -0.09, 0.012, 0.018, 0.09, 0.008, HUB); g.box(0, 0, 0.12, 0.028, 0.028, 0.12, RIM); }
/** Where the driver's body goes, seen from the driver's own eyes. `turn` is how far the wheel is turned, to the left. */
export function atWheel(e: V3, turn: number, yoke: boolean): Strike {
  const c = { y: e.y - 0.36, z: e.z + 0.43 }, hand = (a: number): [number, number, number] => { const x = Math.cos(a) * RADIUS, y = Math.sin(a) * RADIUS; return [x, c.y + y * Math.cos(RAKE) - 0.01, c.z + y * Math.sin(RAKE) - 0.055]; }, t = yoke ? turn * 0.4 : turn;
  return { hips: [e.y - 0.7, e.z - 0.2], lean: -0.06, hand: [hand(0.25 + t), hand(Math.PI - 0.25 + t)], foot: [[0.13, e.y - 1.02, e.z + 0.55], [-0.1, e.y - 1.0, e.z + 0.6]], toe: -0.5, look: [0, 0], elbow: [0.6, -0.9, -0.1], knee: [0.15, 1, 0.3] };
}
/** The player's own arms and the wheel, shown only when looking out from inside. */
export class Cabin {
  private in: Vehicle | null = null; private rim: InstancedMesh | null = null; private turn = 0;
  constructor(private g: Game) {}
  update(dt: number, eyes: boolean) {
    const g = this.g, pl = g.player, v = pl.vehicle, c = pl.char, want = eyes && v && !v.openTop && !v.dead ? v : null; if (want !== this.in || (want && c.root.parent !== want.anchor)) { this.out(); if (want) { this.in = want; c.root.parent = want.anchor; c.setVisible(true); c.upper(''); c.play('drive'); c.place(want.eyes.x, 0, 0, 0); if (want.kind === 'car') { this.rim = g.bank.instance('cabin-wheel', wheel); this.rim.parent = want.anchor; this.rim.rotationQuaternion = new Quaternion(); } } }
    if (!this.in) return; const e = this.in.eyes; this.turn += (clamp((this.in.phys.controls.steer ?? 0) * 1.1, -1.1, 1.1) - this.turn) * damp(9, dt); c.posing = atWheel(e, this.turn, !this.rim); if (this.rim) { this.rim.position.set(e.x, e.y - 0.36, e.z + 0.43); Quaternion.RotationYawPitchRollToRef(0, RAKE, this.turn, this.rim.rotationQuaternion!); }
  }
  private out() { if (this.rim) { this.g.bank.release(this.rim); this.rim = null; } if (!this.in) return; this.in = null; this.turn = 0; const pl = this.g.player, c = pl.char; c.posing = null; if (pl.vehicle && !pl.vehicle.openTop) { c.root.parent = null; c.setVisible(false); } else if (!pl.vehicle) c.root.parent = null; }
  /** Before a vehicle goes away its driver must have left it. */
  gone(v: Vehicle) { if (this.in === v) this.out(); }
}
