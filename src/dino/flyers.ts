import type { Game } from '../game/game';
import type { InstancedMesh } from '../gfx/babylon';
import type { Geo, RGB } from '../gfx/geo';
import type { V3 } from '../core/math';
import { at } from './layout';

const HIDE: RGB = [122, 96, 74], PALE: RGB = [196, 170, 134], SKIN: RGB = [158, 112, 84], BEAK: RGB = [214, 176, 112], CREST: RGB = [186, 74, 44];
/** Body along +z, about 6 m across the wings. */
function body(g: Geo) { g.ball(0, 0, 0, 0.32, 0.3, 0.85, HIDE, { seg: 12 }); g.ball(0, -0.09, 0.1, 0.26, 0.24, 0.7, PALE, { seg: 10 }); for (let i = 0; i < 4; i++) g.ball(0, 0.1 + i * 0.09, 0.75 + i * 0.2, 0.15 - i * 0.015, 0.15 - i * 0.012, 0.2, HIDE, { seg: 8 }); g.ball(0, 0.5, 1.62, 0.14, 0.16, 0.3, HIDE, { seg: 10 }); const q = (a: number) => ({ x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) }); g.cyl(0, 0.46, 1.8, 0.1, 0.01, 1.05, BEAK, { seg: 7, q: q(1.62) }); g.cyl(0, 0.6, 1.5, 0.1, 0.01, 0.85, CREST, { seg: 6, q: q(-1.2) }); for (const s of [1, -1]) { g.ball(s * 0.125, 0.55, 1.7, 0.03, 0.035, 0.035, [20, 16, 14], { seg: 6 }); g.cyl(s * 0.14, -0.05, -0.7, 0.05, 0.025, 0.75, HIDE, { seg: 5, q: q(-1.75) }); } }
/** One wing out along +x from the shoulder; `tip` is its outer half. */
function wing(side: number, tip: boolean) { return (g: Geo) => { const P = (x: number, y: number, z: number): V3 => ({ x: x * side, y, z }), two = (a: V3, b: V3, c: V3, d: V3, col: RGB) => { g.quad(a, b, c, d, col); g.quad(d, c, b, a, [col[0] * 0.86, col[1] * 0.86, col[2] * 0.86]); }; if (tip) { two(P(0, 0, 0.42), P(1.7, 0, 0.05), P(1.72, 0, 0), P(0, 0, -0.5), SKIN); g.box(0.85 * side, 0.02, 0.25, 0.87, 0.028, 0.035, HIDE, { yaw: side * 0.21 }); } else { two(P(0, 0, 0.35), P(1.35, 0, 0.42), P(1.35, 0, -0.5), P(0, 0, -0.78), SKIN); g.box(0.68 * side, 0.02, 0.39, 0.7, 0.045, 0.05, HIDE); } }; }
interface Flyer { b: InstancedMesh; w: InstancedMesh[]; a: number; r: number; h: number; v: number; cx: number; cz: number; t: number }
/** Pterosaurs circling the volcano and the cliffs. */
export class Flyers {
  private list: Flyer[] = []; private on = true;
  constructor(g: Game) { for (let i = 0; i < 7; i++) { const c = i < 4 ? at(-140, -300) : at(330, -260), b = g.bank.instance('ptero', body), w = [1, -1].flatMap((s) => { const n = g.bank.instance('pteroW' + s, wing(s, false)), t = g.bank.instance('pteroT' + s, wing(s, true)); n.parent = b; n.position.set(s * 0.2, 0.1, 0.1); t.parent = n; t.position.set(s * 1.35, 0, 0); return [n, t]; }); b.scaling.setAll(1.5 + (i % 3) * 0.35); this.list.push({ b, w, a: i * 1.7, r: 90 + i * 22, h: (i < 4 ? 168 : 62) + i * 9, v: (i % 2 ? 1 : -1) * (11 + i), cx: c.x, cz: c.z, t: i }); } }
  hide() { if (this.on) { this.on = false; for (const f of this.list) for (const m of [f.b, ...f.w]) m.setEnabled(false); } }
  update(dt: number) {
    if (!this.on) { this.on = true; for (const f of this.list) for (const m of [f.b, ...f.w]) m.setEnabled(true); }
    for (const f of this.list) { f.t += dt; f.a += (f.v / f.r) * dt; const s = Math.sign(f.v), beat = Math.max(0, Math.sin(f.t * 0.45)), k = Math.sin(f.t * 5.2) * (0.12 + beat * 0.5), y = f.h + Math.sin(f.t * 0.23) * 14; f.b.position.set(f.cx + Math.cos(f.a) * f.r, y + k * -0.5, f.cz + Math.sin(f.a) * f.r); f.b.rotation.set(Math.cos(f.t * 0.23) * -0.12, -f.a + (s > 0 ? 0 : Math.PI), s * 0.32); const up = 0.12 + k; f.w[0].rotation.z = up; f.w[1].rotation.z = -0.15 + Math.sin(f.t * 5.2 - 0.9) * (0.1 + beat * 0.45); f.w[2].rotation.z = -up; f.w[3].rotation.z = -f.w[1].rotation.z; }
  }
}
