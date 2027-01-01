import type { Game } from './game';
import type { InstancedMesh } from '../gfx/babylon';
import type { Geo, RGB } from '../gfx/geo';
const rnd = Math.random;
const shape = (c: RGB) => (g: Geo) => { const P: [number, number][] = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.2832; P.push([0.0062 * 16 * Math.sin(a) ** 3, 0.0062 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]); } for (const s of [1, -1]) for (let i = 0; i < 20; i++) { const a = P[i], b = P[(i + 1) % 20], A = { x: a[0], y: a[1], z: 0 }, B = { x: b[0], y: b[1], z: 0 }, M = { x: 0, y: 0, z: 0.03 * s }; const C = { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: 0 }; if (s > 0) g.quad(M, B, C, A, c, 254); else g.quad(M, A, C, B, c, 254); } };
/** Small hearts that rise and fade, for pets and for people. */
export class Hearts {
  private list: { m: InstancedMesh; x: number; y: number; z: number; t: number; d: number; s: number; w: number }[] = [];
  constructor(private g: Game) {}
  burst(p: { x: number; y: number; z: number }, n = 4, gold = false, size = 1) { for (let i = 0; i < n && this.list.length < 24; i++) { const m = this.g.bank.instance(gold ? 'heartgold' : 'heart', shape(gold ? [255, 190, 110] : [255, 84, 120])); m.scaling.setAll(0.001); this.list.push({ m, x: p.x + (rnd() - 0.5) * 0.5, y: p.y, z: p.z + (rnd() - 0.5) * 0.5, t: -i * 0.16, d: 1.5 + rnd() * 0.7, s: (0.8 + rnd() * 0.6) * size, w: rnd() * 6 }); } }
  update(dt: number) {
    if (!this.list.length) return; const e = this.g.camera.eye;
    this.list = this.list.filter((h) => { h.t += dt; const k = Math.max(0, h.t / h.d); if (k >= 1) { this.g.bank.release(h.m); return false; } h.m.position.set(h.x + Math.sin(h.w + h.t * 2.4) * 0.07, h.y + k * 0.75, h.z + Math.cos(h.w + h.t * 2) * 0.05); h.m.rotation.y = Math.atan2(h.x - e.x, h.z - e.z) + Math.sin(h.w + h.t * 2) * 0.3; h.m.scaling.setAll(h.s * Math.max(0.001, Math.min(1, k * 7, (1 - k) * 3))); return true; });
  }
}
