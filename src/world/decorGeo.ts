import type { RGB } from '../gfx/geo';
import { rotate, type Q4, type V3 } from '../core/math';

/** A finish: name of its picture in assets/decor ('plain' is none, 'print' the lettering of the room), metres covered by one copy, tint, how metallic it is, whether the grain stands upright, whether it shines by itself, and for things outside the windows the kind of surface. */
export interface Finish { l: string; m: number; c: RGB; metal?: number; up?: boolean; glow?: boolean; kind?: number }
/** Kinds beyond furniture: scenery outside, the sky around it, falling water, things that sway (fish, kelp), and still water. */
export const KIND = { scene: 3, sky: 4, fall: 5, sway: 6, water: 7 } as const;
interface Rec { n: number; t: number; layers: string[]; min: number[]; max: number[]; uv: number[]; p: number; m: number; u: number; l: number; k: number; g: number; i: number }
export interface DecorIndex { size: number; layers: Record<string, RGB>; models: Record<string, Rec> }
/** What has been fetched so far. Without `bins` a room is only measured: which pictures and furniture it needs, and what cannot be walked through. */
export interface DecorPack { index: DecorIndex | null; bins: Map<string, ArrayBuffer> | null }
export interface Spot { x: number; y: number; z: number; yaw?: number; s?: number; q?: Q4 }
/** Something that cannot be walked through: middle, half sizes, bottom above the floor of its storey, height, and storey. */
export interface Solid { x: number; z: number; hx: number; hz: number; y: number; h: number; f: number; yaw: number }
/** Height from one storey to the next. */
export const STEP = 3.9;
export class Part { pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; deco: number[] = []; idx: number[] = []; n = 0; glass: number[] = []; /** Turns around this point, radians a second, and rises and falls. */ spin?: { x: number; y: number; z: number; w: number; bob: number }; }

/** Collects the furnishing of one room. Heights are above the floor of the current storey, x and z from the middle of the room. */
export class DecorGeo {
  parts: Record<string, Part> = { f0: new Part() }; solids: Solid[] = []; used: string[] = ['plain']; models = new Set<string>();
  private o = this.parts.f0; private y0 = 0; private f = 0;
  /** Things that stand on the floor and darken it softly: centre and half sizes. */
  private feet: [number, number, number, number][] = [];
  constructor(private pack: DecorPack) {}
  private get dry() { return !this.pack.bins; }
  private part(k: string) { return (this.o = this.parts[k] ??= new Part()); }
  /** Everything after this belongs to storey `f`. */
  level(f: number) { this.part('f' + f); this.f = f; this.y0 = f * STEP; this.feet = []; }
  /** Everything after this is outside the windows, seen from all storeys. */
  outside() { this.part('view'); this.y0 = 0; this.feet = []; }
  /** Everything after this circles around a point outside, measured from that point. */
  mover(name: string, x: number, y: number, z: number, w: number, bob = 0) { this.part('m' + name).spin = { x, y, z, w, bob }; this.y0 = 0; this.feet = []; }
  solid(x: number, z: number, hx: number, hz: number, h: number, y = 0, yaw = 0) { this.solids.push({ x, z, hx, hz, h, y, f: this.f, yaw }); }
  private lay(l: string) { let i = this.used.indexOf(l); if (i < 0) i = this.used.push(l) - 1; return i; }
  private vert(x: number, y: number, z: number, a: number, b: number, c: number, u: number, v: number, f: Finish, shade: number, kind = f.kind ?? (f.glow ? 1 : 0)) { const o = this.o; o.pos.push(x, y + this.y0, z); o.nor.push(Math.round(a * 127), Math.round(b * 127), Math.round(c * 127), 0); o.uv.push(u, v); o.col.push(f.c[0], f.c[1], f.c[2], 255); o.deco.push(this.lay(f.l), Math.round((f.metal ?? 0) * 255), Math.round(shade * 255), kind); return o.n++; }
  /** Darker close to the floor, where less light arrives. */
  private low(y: number) { return y < 0.5 ? 0.62 + 0.76 * Math.max(0, y) : 1; }
  foot(x: number, z: number, hx: number, hz: number) { this.feet.push([x, z, hx, hz]); }
  /** How much light reaches a point of the floor. */
  floorLight(x: number, z: number) { let k = 1; for (const [a, b, c, d] of this.feet) { const e = Math.hypot(Math.max(0, Math.abs(x - a) - c), Math.max(0, Math.abs(z - b) - d)); if (e < 0.7) k *= 1 - 0.62 * (1 - e / 0.7) ** 2; } return Math.max(0.3, k); }
  /** A flat piece with four corners, going round; `uv` in metres. `k` picks how it bends in the current, for things that sway. */
  quad(p: V3[], f: Finish, uv?: [number, number][]) { if (this.dry) { this.lay(f.l); return; } const [a, b, c] = p, u = [b.x - a.x, b.y - a.y, b.z - a.z], w = [c.x - a.x, c.y - a.y, c.z - a.z], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], L = Math.hypot(...n) || 1, i = this.o.n; p.forEach((q, k) => { const t = uv?.[k] ?? (Math.abs(n[1]) > 0.7 * L ? [q.x, q.z] : [Math.abs(n[0]) > Math.abs(n[2]) ? q.z : q.x, -q.y]); this.vert(q.x, q.y, q.z, n[0] / L, n[1] / L, n[2] / L, f.kind === KIND.sway ? t[0] : t[0] / f.m, f.kind === KIND.sway ? t[1] : t[1] / f.m, f, 1); }); for (let k = 2; k < p.length; k++) this.o.idx.push(i, i + k - 1, i + k); }
  /** A clear pane. */
  glass(x: number, y: number, z: number, hx: number, hy: number, hz: number) { if (this.dry) return; y += this.y0; const t = hx < hz ? [[0, -hy, -hz], [0, -hy, hz], [0, hy, hz], [0, hy, -hz]] : hy < hz ? [[-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz]] : [[-hx, -hy, 0], [hx, -hy, 0], [hx, hy, 0], [-hx, hy, 0]]; for (const [a, b, c] of t) this.o.glass.push(x + a, y + b, z + c); }
  /** Box with half sizes; `q` or `yaw` turns it. The picture is laid on in metres, so nothing stretches. */
  box(x: number, y: number, z: number, hx: number, hy: number, hz: number, f: Finish, o: { yaw?: number; q?: Q4; off?: number } = {}) {
    if (this.dry) { this.lay(f.l); return; } const q = o.q ?? { x: 0, y: Math.sin((o.yaw ?? 0) / 2), z: 0, w: Math.cos((o.yaw ?? 0) / 2) }, h = [hx, hy, hz], off = o.off ?? (x * 0.37 + z * 0.73 + y * 0.21);
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
      const u = a === 0 ? 2 : 0, v = a === 1 ? 2 : 1, nrm = [0, 0, 0]; nrm[a] = s; const N = rotate(q, { x: nrm[0], y: nrm[1], z: nrm[2] }), b = this.o.n, flip = (a === 0 ? -1 : 1) * (a === 1 ? -1 : 1) * s;
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[a] = s * h[a]; p[u] = i * h[u]; p[v] = j * h[v]; const w = rotate(q, { x: p[0], y: p[1], z: p[2] }); let U = p[u] / f.m + off, V = -p[v] / f.m + off * 0.6; if (f.up) [U, V] = [V, U]; this.vert(x + w.x, y + w.y, z + w.z, N.x, N.y, N.z, U, V, f, this.low(y + w.y)); }
      this.o.idx.push(...(flip > 0 ? [b, b + 1, b + 2, b, b + 2, b + 3] : [b, b + 2, b + 1, b, b + 3, b + 2]));
    }
  }
  /** Cushion: a box with round edges, lit smoothly. */
  soft(x: number, y: number, z: number, hx: number, hy: number, hz: number, r: number, f: Finish, q: Q4 = { x: 0, y: 0, z: 0, w: 1 }) {
    if (this.dry) { this.lay(f.l); return; } const h = [hx, hy, hz]; r = Math.min(r, hx, hy, hz); for (let a = 0; a < 3; a++) for (const s of [1, -1]) { const u = (a + 1) % 3, v = (a + 2) % 3, b = this.o.n, g = (k: number) => [-h[k], r - h[k], h[k] - r, h[k]]; for (const i of g(u)) for (const j of g(v)) { const c = [0, 0, 0]; c[a] = s * h[a]; c[u] = i; c[v] = j; const k = c.map((e, m) => Math.max(r - h[m], Math.min(h[m] - r, e))), d = c.map((e, m) => e - k[m]), L = Math.hypot(...d) || 1, N = rotate(q, { x: d[0] / L, y: d[1] / L, z: d[2] / L }), w = rotate(q, { x: k[0] + (d[0] / L) * r, y: k[1] + (d[1] / L) * r, z: k[2] + (d[2] / L) * r }), t = a === 0 ? [c[2], c[1]] : a === 1 ? [c[0], c[2]] : [c[0], c[1]]; this.vert(x + w.x, y + w.y, z + w.z, N.x, N.y, N.z, t[0] / f.m + x, t[1] / f.m + z, f, this.low(y + w.y)); } for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const e = b + i * 4 + j; this.o.idx.push(...(s > 0 ? [e, e + 4, e + 5, e, e + 5, e + 1] : [e, e + 5, e + 4, e, e + 1, e + 5])); } }
  }
  /** Floor of long boards laid in rows, darkened softly around whatever stands on it. Lay it last. */
  boards(x0: number, z0: number, x1: number, z1: number, len: number, wide: number, f: Finish) {
    if (this.dry) { this.lay(f.l); return; } this.box((x0 + x1) / 2, -0.01, (z0 + z1) / 2, (x1 - x0) / 2, 0.01, (z1 - z0) / 2, { l: 'plain', m: 1, c: [44, 32, 24] }); const n = Math.max(1, Math.round((z1 - z0) / wide)), w = (z1 - z0) / n;
    for (let j = 0; j < n; j++) { const h = Math.abs(Math.sin((j + z0) * 78.23) * 43758.5) % 1; for (let a = x0 - h * len; a < x1; a += len) { const p = Math.max(x0, a) + 0.002, q = Math.min(x1, a + len) - 0.002; if (q - p < 0.01) continue; const k = Math.abs(Math.sin(a * 12.99 + j * 41.3) * 4375.5) % 1, t: Finish = { ...f, c: f.c.map((e) => e * (0.82 + 0.18 * k)) as unknown as RGB }, N = 4, b = this.o.n; for (let i = 0; i <= N; i++) for (const e of [0, 1]) { const x = p + ((q - p) * i) / N, z = z0 + j * w + 0.002 + e * (w - 0.004); this.vert(x, 0.014, z, 0, 1, 0, x / f.m + k * 7, z / f.m + k * 3, t, this.floorLight(x, z)); } for (let i = 0; i < N; i++) { const e = b + i * 2; this.o.idx.push(e, e + 1, e + 3, e, e + 3, e + 2); } } }
  }
  /** Solid of revolution around an upright (or turned) axis: pairs of radius and height. */
  lathe(x: number, y: number, z: number, prof: [number, number][], f: Finish, o: { seg?: number; q?: Q4 } = {}) {
    if (this.dry) { this.lay(f.l); return; } const S = o.seg ?? 20, q = o.q ?? { x: 0, y: 0, z: 0, w: 1 }; let run = 0;
    for (let i = 0; i + 1 < prof.length; i++) {
      const [r0, h0] = prof[i], [r1, h1] = prof[i + 1], L = Math.hypot(r1 - r0, h1 - h0) || 1, nr = (h1 - h0) / L, ny = (r0 - r1) / L, b = this.o.n;
      for (let k = 0; k <= S; k++) { const a = (k / S) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), N = rotate(q, { x: c * nr, y: ny, z: d * nr }); for (const [r, h, t] of [[r0, h0, 0], [r1, h1, L]]) { const p = rotate(q, { x: c * r, y: h, z: d * r }), R = Math.max(r0, r1); this.vert(x + p.x, y + p.y, z + p.z, N.x, N.y, N.z, Math.abs(ny) > 0.9 ? (c * r) / f.m : ((k / S) * Math.max(1, Math.round((6.283 * R) / f.m))), Math.abs(ny) > 0.9 ? (d * r) / f.m : (run + t) / f.m, f, this.low(y + p.y)); } }
      for (let k = 0; k < S; k++) { const a = b + k * 2; this.o.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } run += L;
    }
  }
  /** Flat picture or sign: middle, half sizes, turn, and the part of the layer it shows. */
  sign(x: number, y: number, z: number, hx: number, hy: number, yaw: number, uv: [number, number, number, number], f: Finish) { if (this.dry) { this.lay(f.l); return; } const c = Math.cos(yaw), d = Math.sin(yaw), b = this.o.n; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.vert(x + i * hx * c, y + j * hy, z - i * hx * d, d, 0, c, i < 0 ? uv[0] : uv[2], j < 0 ? uv[3] : uv[1], f, 1); this.o.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  /** Floor of large slabs, each cut from another part of the stone, darkened softly around whatever stands on it. Lay it last. */
  floor(x0: number, z0: number, x1: number, z1: number, slab: number, pick: (cx: number, cz: number) => Finish, joint: RGB = [96, 86, 74]) {
    if (this.dry) { for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) this.lay(pick(x0 + ((i + 0.5) * (x1 - x0)) / 12, z0 + ((j + 0.5) * (z1 - z0)) / 12).l); return; }
    this.box((x0 + x1) / 2, 0, (z0 + z1) / 2, (x1 - x0) / 2, 0.004, (z1 - z0) / 2, { l: 'plain', m: 1, c: joint }); const J = 0.004, nx = Math.max(1, Math.round((x1 - x0) / slab)), nz = Math.max(1, Math.round((z1 - z0) / slab)), K = 4, w = (x1 - x0) / nx, d = (z1 - z0) / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const f = pick(x0 + (i + 0.5) * w, z0 + (j + 0.5) * d), h = Math.abs(Math.sin(i * 12.99 + j * 78.23) * 43758.5) % 1, g = (h * 37) % 1, b = this.o.n, t: Finish = { ...f, c: f.c.map((q) => q * (0.86 + 0.14 * g)) as unknown as RGB }; for (let a = 0; a <= K; a++) for (let e = 0; e <= K; e++) { const x = x0 + i * w + J + (a / K) * (w - 2 * J), z = z0 + j * d + J + (e / K) * (d - 2 * J); this.vert(x, 0.014, z, 0, 1, 0, (x - x0) / f.m + h, (z - z0) / f.m + g, t, this.floorLight(x, z)); } for (let a = 0; a < K; a++) for (let e = 0; e < K; e++) { const q = b + a * (K + 1) + e; this.o.idx.push(q, q + 1, q + K + 2, q, q + K + 2, q + K + 1); } }
  }
  /** A piece of furniture from the pack. */
  model(name: string, at: Spot, o: { foot?: boolean; tint?: RGB; /** Stands outside the windows. */ scene?: boolean } = {}) {
    const r = this.pack.index?.models[name]; this.models.add(name); if (!r) return; const B = this.pack.bins?.get(name); if (!B) { for (const l of r.layers) this.lay(l); return; }
    const P = new Uint16Array(B, r.p, r.n * 3), M = new Int8Array(B, r.m, r.n * 3), U = new Uint16Array(B, r.u, r.n * 2), L = new Uint8Array(B, r.l, r.n), K = new Uint8Array(B, r.k, r.n), G = new Uint8Array(B, r.g, r.n), s = at.s ?? 1, q = at.q ?? { x: 0, y: Math.sin((at.yaw ?? 0) / 2), z: 0, w: Math.cos((at.yaw ?? 0) / 2) }, b = this.o.n, f: Finish = { l: 'plain', m: 1, c: o.tint ?? [255, 255, 255] };
    for (let i = 0; i < r.n; i++) { const v = [0, 1, 2].map((k) => (r.min[k] + (P[i * 3 + k] / 65535) * (r.max[k] - r.min[k])) * s), p = rotate(q, { x: v[0], y: v[1], z: v[2] }), m = rotate(q, { x: M[i * 3] / 127, y: M[i * 3 + 1] / 127, z: M[i * 3 + 2] / 127 }); f.l = L[i] === 255 ? 'plain' : r.layers[L[i]]; f.metal = K[i] / 255; f.c = G[i] === 1 ? [255, 226, 176] : o.tint ?? [255, 255, 255]; this.vert(at.x + p.x, at.y + p.y, at.z + p.z, m.x, m.y, m.z, r.uv[0] + (U[i * 2] / 65535) * (r.uv[2] - r.uv[0]), r.uv[1] + (U[i * 2 + 1] / 65535) * (r.uv[3] - r.uv[1]), f, at.y > 0.3 ? 1 : this.low(at.y + p.y), o.scene && G[i] !== 1 ? (G[i] === 2 ? 8 : 3) : G[i]); }
    for (const i of new Uint16Array(B, r.i, r.t)) this.o.idx.push(b + i); if (o.foot !== false && at.y < 0.3) { const c = Math.abs(Math.cos(at.yaw ?? 0)), d = Math.abs(Math.sin(at.yaw ?? 0)), hx = ((r.max[0] - r.min[0]) / 2) * s * 0.85, hz = ((r.max[2] - r.min[2]) / 2) * s * 0.85; this.foot(at.x, at.z, hx * c + hz * d, hz * c + hx * d); }
  }
  /** Width, height and depth of a piece of furniture; ones until the list has arrived. */
  size(name: string) { const r = this.pack.index?.models[name]; return r ? r.max.map((v, i) => v - r.min[i]) : [1, 1, 1]; }
}
export interface Dress { build(g: DecorGeo): void; /** Lettering, painted on a square picture. */ paint(c: CanvasRenderingContext2D, size: number): void; /** Haze outside the windows and which world it is (see `farView` in surface.ts). */ view?: [number, number, number, number]; /** The storeys that can be seen from each other through an opening. */ open?: boolean }
/** What cannot be walked through in a furnished room. */
export const solidsOf = (d: Dress) => { const g = new DecorGeo({ index: null, bins: null }); d.build(g); return g.solids; };
