import { Geo, type RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import type { Statics } from '../world/statics';
import type { Q4, V3 } from '../core/math';
import { GROUPS, RAPIER } from '../physics/physics';

export const GLASS = 254, GLOW = 252;
export interface Opt { surf?: number; flag?: number; solid?: boolean; top?: RGB; /** Drawn only from close by. */ fine?: boolean; q?: Q4; taper?: number }
/** A rotation `q`, then a turn by `yaw`. */
const turned = (yaw: number, q: Q4): Q4 => { const s = Math.sin(yaw / 2), c = Math.cos(yaw / 2); return { x: c * q.x + s * q.z, y: c * q.y + s * q.w, z: c * q.z - s * q.x, w: c * q.w - s * q.y }; };
/** Builds in the directions of a frame: a at right angles, b up, c along `yaw`. */
export class Kit {
  private c: number; private d: number; /** Balls and tilted rounds turn with the frame, as boxes always do. Frames inside this one take it over. */ turn = false;
  constructor(public s: Statics, public x: number, public y: number, public z: number, public yaw = 0) { this.c = Math.cos(yaw); this.d = Math.sin(yaw); }
  at(a: number, b: number, e: number): V3 { return { x: this.x + a * this.c + e * this.d, y: this.y + b, z: this.z + e * this.c - a * this.d }; }
  /** A frame inside this one. */
  sub(a: number, b: number, e: number, yaw = 0) { const p = this.at(a, b, e); const k = new Kit(this.s, p.x, p.y, p.z, this.yaw + yaw); k.turn = this.turn; return k; }
  draw(a: number, e: number, fine: boolean, f: (g: Geo) => void) { const p = this.at(a, 0, e); if (fine) f(this.s.near(p.x, p.z)); else this.s.both(p.x, p.z, f); }
  box(a: number, b: number, e: number, ha: number, hb: number, he: number, col: RGB, o: Opt = {}) {
    const p = this.at(a, b, e); this.draw(a, e, !!o.fine, (g) => { g.surf = o.surf ?? SURF.plain; g.box(p.x, p.y, p.z, ha, hb, he, col, { yaw: this.yaw, flag: o.flag, top: o.top, taper: o.taper }); g.surf = 0; }); if (o.solid) this.s.phys.box(p.x, p.y, p.z, ha, hb, he, this.yaw); return this;
  }
  cyl(a: number, b: number, e: number, r0: number, r1: number, h: number, col: RGB, o: Opt & { seg?: number } = {}) { const p = this.at(a, b, e); this.draw(a, e, !!o.fine, (g) => { g.surf = o.surf ?? SURF.plain; g.cyl(p.x, p.y, p.z, r0, r1, h, col, { seg: o.seg ?? 12, flag: o.flag, q: this.turn && o.q ? turned(this.yaw, o.q) : o.q }); g.surf = 0; }); if (o.solid) this.s.phys.cylinder(p.x, p.y + h / 2, p.z, h / 2, Math.max(r0, r1)); return this; }
  ball(a: number, b: number, e: number, rx: number, ry: number, rz: number, col: RGB, o: Opt & { seg?: number } = {}) { const p = this.at(a, b, e); this.draw(a, e, !!o.fine, (g) => { g.surf = o.surf ?? SURF.plain; g.ball(p.x, p.y, p.z, rx, ry, rz, col, { seg: o.seg ?? 10, flag: o.flag, yaw: this.turn ? this.yaw : 0 }); g.surf = 0; }); return this; }
  /** A round bar between two points. */
  rod(p: [number, number, number], q: [number, number, number], r: number, col: RGB, o: Opt & { seg?: number } = {}) { const A = this.at(...p), B = this.at(...q); this.draw(p[0], p[2], !!o.fine, (g) => { g.surf = o.surf ?? SURF.plain; bar(g, A, B, r, col, o.seg ?? 6, o.flag); g.surf = 0; }); return this; }
  quad(p: [number, number, number][], col: RGB, o: Opt = {}) { const w = p.map((q) => this.at(...q)); this.draw(p[0][0], p[0][2], !!o.fine, (g) => { g.surf = o.surf ?? SURF.plain; g.quad(w[0], w[1], w[2], w[3], col, o.flag); g.surf = 0; }); return this; }
  /** An invisible wall. */
  block(a: number, b: number, e: number, ha: number, hb: number, he: number) { const p = this.at(a, b, e); this.s.phys.box(p.x, p.y, p.z, ha, hb, he, this.yaw); return this; }
  /** Steps from one point up to another, `half` wide each side, with a smooth slope to walk on. */
  steps(p: [number, number, number], q: [number, number, number], half: number, col: RGB, o: Opt & { rail?: RGB } = {}) {
    const L = Math.hypot(q[0] - p[0], q[2] - p[2]), H = q[1] - p[1], n = Math.max(2, Math.round(H / 0.19)), k = this.sub(p[0], p[1], p[2], Math.atan2(q[0] - p[0], q[2] - p[2])); for (let i = 0; i < n; i++) k.box(0, (H * (i + 0.5)) / n, (L * (i + 0.5)) / n, half, H / n / 2 + 0.04, L / n / 2 + 0.02, col, { surf: o.surf, fine: o.fine });
    if (o.rail) for (const e of [-1, 1]) { k.rod([e * half, 1, 0], [e * half, H + 1, L], 0.035, o.rail, { fine: o.fine, surf: SURF.chrome }); for (let i = 0; i <= 3; i++) k.rod([e * half, (H * i) / 3, (L * i) / 3], [e * half, (H * i) / 3 + 1, (L * i) / 3], 0.025, o.rail, { fine: o.fine, surf: SURF.chrome }); }
    const T = 0.3, V = ([[-1, 0, 0], [1, 0, 0], [-1, H, L], [1, H, L], [-1, -T, 0], [1, -T, 0], [-1, H - T, L], [1, H - T, L]] as const).map(([a, b, e]) => k.at(a * half, b + 0.02, e)), h = RAPIER.ColliderDesc.convexHull(new Float32Array(V.flatMap((v) => [v.x, v.y, v.z]))); if (h) this.s.phys.world.createCollider(h.setCollisionGroups(GROUPS.static).setFriction(0.8)); return this;
  }
}
/** Round bar between two world points. */
export function bar(g: Geo, A: V3, B: V3, r: number, col: RGB, seg = 6, flag?: number) { const d = { x: B.x - A.x, y: B.y - A.y, z: B.z - A.z }, L = Math.hypot(d.x, d.y, d.z) || 1, h = Math.hypot(d.x, d.z), w = Math.acos(Math.max(-1, Math.min(1, d.y / L))), k = h > 1e-5 ? Math.sin(w / 2) / h : 0; g.cyl(A.x, A.y, A.z, r, r, L, col, { seg, flag, caps: false, q: h > 1e-5 ? { x: d.z * k, y: 0, z: -d.x * k, w: Math.cos(w / 2) } : d.y < 0 ? { x: 1, y: 0, z: 0, w: 0 } : { x: 0, y: 0, z: 0, w: 1 } }); }
