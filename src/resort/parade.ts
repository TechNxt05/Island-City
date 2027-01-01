import type { Game } from '../game/game';
import { Quaternion, type InstancedMesh } from '../gfx/babylon';
import type { RGB } from '../gfx/geo';
import { RAPIER, GROUPS } from '../physics/physics';
import { HAL, PARADE_PTS, along, track } from './isleplan';
import { FLOATS, banner } from './tideglass';

/** The Lantern Parade: four floats, nine characters and marchers from the gate to the castle, from noon to four each day. */
export const PARADE = { from: 12, to: 16, floats: [0, -19, -38, -57], /** Which float each character rides, and where on it. */ riders: [[0, -0.8, 1.4], [0, 0.9, 0.7], [1, 0, 1.5], [2, -0.8, 1.5], [2, 0.9, 0.8], [3, 0, 1.2], [1, -0.9, 0.4], [1, 0.9, 0.4], [3, -0.9, 0.2]] as [number, number, number][], marchers: [8, 11, -9.5, -28.5, -47.5] };
const COLS: RGB[] = [[230, 90, 90], [250, 190, 80], [90, 180, 220], [180, 120, 220], [110, 200, 140]], SKINS = [['women/Sport', 'men/Sport'], ['women/Sundress', 'men/Waistcoat'], ['women/Denim', 'men/Denim'], ['women/Shore', 'men/Shore'], ['women/Smart', 'men/Polo']];
type Marcher = { c: ReturnType<Game['cast']['make']>; flag: InstancedMesh; row: number; side: number };
export class Parade {
  route = track(PARADE_PTS, false, 0); on = false; /** Distance of the first float along the way. */ d = 0; private cars: InstancedMesh[] = []; private walls: InstanceType<typeof RAPIER.RigidBody>[] = []; private people: Marcher[] = []; private told = false; private pop = 0;
  constructor(private g: Game) {}
  *prepare(): Generator<null> { for (let i = 0; i < FLOATS.length; i++) { const m = this.g.bank.instance('float' + i, FLOATS[i]); m.setEnabled(false); this.cars.push(m); yield null; } }
  /** Where something stands, `back` metres from the first float and `side` metres to the left of the way. */
  spot(back: number, side = 0) { const s = this.d + back, q = along(this.route, s), l = Math.hypot(q.f.x, q.f.z) || 1, fx = q.f.x / l, fz = q.f.z / l; return { x: q.p.x + fz * side, z: q.p.z - fx * side, yaw: Math.atan2(fx, fz), on: this.on && s > 2 && s < this.route.len - 2 }; }
  /** Where character n rides, or null when the parade is away. */
  rider(n: number) { const [f, a, e] = PARADE.riders[n], q = this.spot(PARADE.floats[f]); if (!q.on) return null; const c = Math.cos(q.yaw), s = Math.sin(q.yaw); return { x: q.x + a * c + e * s, z: q.z + e * c - a * s, y: 1.08, yaw: q.yaw }; }
  update(dt: number) {
    const g = this.g, h = g.sky.hour, on = h >= PARADE.from && h < PARADE.to && g.sky.wet < 0.5; if (!on) { if (this.on) this.hide(); this.told = false; return; } this.on = true; this.d = ((h - PARADE.from) / (PARADE.to - PARADE.from)) * (this.route.len + 62);
    if (!this.told) { this.told = true; g.toast('The Lantern Parade has set off down the avenue to the castle', 'info'); } const p = g.player.pos; let best = 1e9;
    this.cars.forEach((m, i) => { const q = this.spot(PARADE.floats[i]); if (m.isEnabled() !== q.on) m.setEnabled(q.on); let b = this.walls[i]; if (!b) { b = this.walls[i] = g.phys.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()); g.phys.world.createCollider(RAPIER.ColliderDesc.cuboid(1.9, 1.4, 3).setCollisionGroups(GROUPS.static), b); } b.setNextKinematicTranslation({ x: HAL.x + q.x, y: q.on ? HAL.y + 1.4 : -60, z: HAL.z + q.z }); b.setNextKinematicRotation({ x: 0, y: Math.sin(q.yaw / 2), z: 0, w: Math.cos(q.yaw / 2) }); if (!q.on) return; m.rotationQuaternion = null; m.position.set(HAL.x + q.x, HAL.y + Math.sin(g.time * 2.2 + i) * 0.015, HAL.z + q.z); m.rotation.set(0, q.yaw, Math.sin(g.time * 1.7 + i) * 0.006);
      /* a float gently moves people out of its way */ const dx = p.x - m.position.x, dz = p.z - m.position.z, c = Math.cos(q.yaw), s = Math.sin(q.yaw), a = dx * c - dz * s, e = dx * s + dz * c, far = Math.hypot(dx, dz); best = Math.min(best, far); if (!g.player.vehicle && !g.player.carried && Math.abs(a) < 2.3 && e > -3 && e < 3.9 && p.y < HAL.y + 1.2) { const k = (a < 0 ? -1 : 1) * Math.min(2.6 * dt, 2.4 - Math.abs(a)); g.player.pos.x += c * k; g.player.pos.z -= s * k; } });
    this.pop -= dt; if (this.pop <= 0 && best < 70) { this.pop = 0.35; const q = this.spot(PARADE.floats[Math.floor(Math.random() * 4)]); if (q.on) g.fx.confetti({ x: HAL.x + q.x, y: HAL.y + 4.6, z: HAL.z + q.z }, 9); }
    /* those who walk between the floats exist only near the player */ PARADE.marchers.forEach((back, row) => { const q = this.spot(back), near = q.on && Math.hypot(HAL.x + q.x - p.x, HAL.z + q.z - p.z) < 48, have = this.people.some((w) => w.row === row); if (near && !have && g.preset.peds >= 10) { for (const side of [-1, 1]) { const c = g.cast.make(SKINS[row][side < 0 ? 0 : 1], false, row + 1), flag = g.bank.instance('banner' + row, banner(COLS[row])); c.lazy = 2; this.people.push({ c, flag, row, side }); } } else if (!near && have) this.drop((w) => w.row === row); });
    for (const w of this.people) { const q = this.spot(PARADE.marchers[w.row], w.side * 1.35); w.c.place(HAL.x + q.x, HAL.y + 0.05, HAL.z + q.z, q.yaw); w.c.play('walk', 1.05); w.c.update(dt); const c = Math.cos(q.yaw), s = Math.sin(q.yaw), a = -w.side * 0.34; w.flag.rotationQuaternion ??= new Quaternion(); w.flag.rotationQuaternion = null; w.flag.position.set(HAL.x + q.x + a * c + 0.2 * s, HAL.y + 1.05, HAL.z + q.z + 0.2 * c - a * s); w.flag.rotation.set(0.12, q.yaw, Math.sin(g.time * 3 + w.row) * 0.08); }
    g.audio.march(best);
  }
  private drop(f: (w: Marcher) => boolean) { for (const w of this.people.filter(f)) { w.c.dispose(); this.g.bank.release(w.flag); } this.people = this.people.filter((w) => !f(w)); }
  hide() { this.on = false; for (const m of this.cars) m.setEnabled(false); for (const b of this.walls) this.g.phys.world.removeRigidBody(b); this.walls = []; this.drop(() => true); }
}
