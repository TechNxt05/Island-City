import type { Geo, Part, RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import type { V3 } from '../core/math';

/** One flat side of the space a panel is cut from: a point is inside while n·p > d. */
export type Side = [number, number, number, number];
export interface Hood {
  /** Half of the panel's outline from above, as [across, along], from the hinge end or from the front. The other half mirrors it. */ edge: [number, number][];
  /** Only the top skin lifts, this thick. Without it everything above `low` goes, as with a lorry's cab. */ skin?: number; low?: number;
  /** Height and place of the hinge, and how far it opens, in radians. Positive lifts the front. */ hinge: [number, number]; open: number;
  /** Where a person stands: 1 in front of the car, -1 behind it. */ end: 1 | -1; /** Or beside it, at this place, on either side. */ stand?: [number, number];
  /** Floor of the engine bay and half its width between the wheels. */ floor: number; half: number; /** Without inner walls: a tractor's engine stands in the open. */ bare?: boolean;
  /** Where the rod that holds it up is fixed, as [across, up, along], and where it meets the panel. */ rod: [V3, V3];
}
const v = (x: number, y: number, z: number): V3 => ({ x, y, z });
const front = (edge: [number, number][], y: number, half = 0.57, open = 0.95, skin = 0.06): Hood => { const z = edge[0][1], x = edge[1][0], k = Math.min(1, (edge[edge.length - 1][1] - z) / 0.9), s = k < 0.7 ? 0.08 : 0; return { edge, skin, hinge: [y, z + 0.02], open, end: 1, floor: 0.25, half, rod: [v(x - 0.05 - s, y - 0.13, z + 0.42 * k), v(x - 0.07 - s, y - 0.05, z + 0.5 * k)] }; };
/** Mid-engined cars lift the whole rear deck with its window. */
const rear = (edge: [number, number][], y: number, half = 0.55): Hood => ({ edge, skin: 0.06, hinge: [y, edge[0][1] - 0.03], open: -0.85, end: -1, floor: 0.22, half, rod: [v(edge[1][0] - 0.05, 0.8, -1.35), v(edge[1][0] - 0.07, 0.87, -1.45)] });
const cab = (back: number): Hood => ({ edge: [[1.6, back], [1.6, 3.6]], low: 1.02, hinge: [0.98, 3.2], open: -0.84, end: 1, stand: [1.8, 2.1], floor: 0.5, half: 0.56, rod: [v(0.5, 0.85, 1.75), v(0.5, 1.08, 1.85)] });
const SALOON = front([[0.72, 1.12], [0.735, 1.3], [0.7, 1.75], [0.6, 2.02], [0.001, 2.085]], 0.95), VAN = front([[0.72, 1.92], [0.66, 2.25], [0.001, 2.42]], 1.2, 0.62, 1.05);
/** By model name. The outlines of the bonnets are the shut lines in tools/cars/fleet.py. */
export const HOODS: Record<string, Hood> = {
  saloon: SALOON, taxi: SALOON, police: SALOON, estate: SALOON, van: VAN, ambulance: VAN,
  hatch: front([[0.68, 1.02], [0.69, 1.3], [0.55, 1.77], [0.001, 1.82]], 0.93, 0.55), muscle: front([[0.68, 0.98], [0.7, 1.5], [0.66, 2.1], [0.001, 2.17]], 0.93, 0.58, 0.95, 0.1), gtr: front([[0.7, 1.05], [0.72, 1.5], [0.62, 2.02], [0.001, 2.08]], 0.92, 0.58), classic: front([[0.62, 1.05], [0.63, 1.4], [0.56, 1.9], [0.42, 2.16], [0.001, 2.2]], 0.95, 0.55),
  limo: front([[0.76, 1.3], [0.77, 1.9], [0.7, 2.45], [0.5, 2.6]], 1.08, 0.6), suv: front([[0.8, 1.1], [0.8, 1.6], [0.76, 2.06]], 1.18, 0.6), cruiser: front([[0.8, 1.22], [0.8, 1.7], [0.7, 2.22], [0.001, 2.27]], 1.15, 0.6), suvlux: front([[0.75, 1.22], [0.76, 1.6], [0.62, 2.14], [0.001, 2.2]], 1.08, 0.6), pickup: front([[0.82, 1.46], [0.84, 2.0], [0.8, 2.62]], 1.22, 0.66),
  sports: rear([[0.5, -0.58], [0.62, -0.95], [0.62, -1.75], [0.45, -1.98]], 1.12), wedge: rear([[0.5, -0.62], [0.62, -0.95], [0.62, -1.7], [0.5, -1.84]], 1.08), hyper: rear([[0.44, -0.6], [0.58, -0.95], [0.6, -1.7], [0.42, -1.95]], 1.15),
  flatbed: cab(1.14), delivery: cab(1.14), garbage: cab(1.14), firetruck: cab(1.14),
  tractor: { edge: [[0.33, 0.42], [0.33, 2.2]], low: 0.8, hinge: [0.82, 2.0], open: -0.95, end: 1, stand: [0.95, 0.75], floor: 0.6, half: 0.24, bare: true, rod: [v(0.22, 0.95, 0.9), v(0.22, 1.12, 1.0)] },
  formula: { edge: [[0.27, -0.62], [0.27, -1.98]], low: 0.42, hinge: [0.5, -1.98], open: 0.72, end: -1, floor: 0.27, half: 0.26, rod: [v(0.2, 0.42, -1.35), v(0.2, 0.52, -1.25)] },
};
/** The closed outline, clockwise or not, without repeated points. */
export function outline(h: Hood): [number, number][] { const e = h.edge, mid = e[e.length - 1][0] < 0.01; return [...e, ...e.slice(0, mid ? -1 : undefined).reverse().map(([x, z]) => [-x, z] as [number, number])]; }
function sides(h: Hood): Side[] { const o = outline(h), c = o.reduce((a, p) => a + p[1], 0) / o.length, S: Side[] = o.map((p, i) => { const q = o[(i + 1) % o.length]; let nx = -(q[1] - p[1]), nz = q[0] - p[0]; const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L; if (nx * (0 - p[0]) + nz * (c - p[1]) < 0) { nx = -nx; nz = -nz; } return [nx, 0, nz, nx * p[0] + nz * p[1]]; }); if (h.low) S.push([0, 1, 0, h.low]); return S; }

class Build {
  pos: number[] = []; nor: number[] = []; col: number[] = []; idx: number[] = []; private seen = new Map<number, number>();
  constructor(private p: Part) {}
  /** A corner taken over unchanged. */
  old(i: number) { let k = this.seen.get(i); if (k == null) { k = this.add([0, 1, 2].map((a) => this.p.pos[i * 3 + a]), [0, 1, 2].map((a) => this.p.nor[i * 3 + a]), [0, 1, 2, 3].map((a) => this.p.col[i * 4 + a])); this.seen.set(i, k); } return k; }
  add(p: number[], n: number[], c: number[]) { this.pos.push(...p); this.nor.push(...n); this.col.push(...c); return this.pos.length / 3 - 1; }
  done(): Part { return { ...this.p, pos: new Float32Array(this.pos), nor: new Int8Array(this.nor), col: new Uint8Array(this.col), idx: (this.pos.length > 196600 ? new Uint32Array(this.idx) : new Uint16Array(this.idx)) as Uint16Array }; }
}
const CELL = 0.03;
/** Heights of the outer skin seen from above, inside the outline. */
export function skinOf(p: Part, h: Hood): (x: number, z: number) => number {
  const o = outline(h), z0 = Math.min(...o.map((q) => q[1])) - 0.1, z1 = Math.max(...o.map((q) => q[1])) + 0.1, X = Math.max(...o.map((q) => q[0])) + 0.1, W = Math.ceil((X * 2) / CELL) + 1, D = Math.ceil((z1 - z0) / CELL) + 1, H = new Float32Array(W * D).fill(-1);
  for (let k = 0; k < p.idx.length; k += 3) { const [a, b, c] = [p.idx[k] * 3, p.idx[k + 1] * 3, p.idx[k + 2] * 3], P = p.pos, x = [P[a], P[b], P[c]], z = [P[a + 2], P[b + 2], P[c + 2]], y = [P[a + 1], P[b + 1], P[c + 1]]; if (Math.max(...z) < z0 || Math.min(...z) > z1 || Math.min(...x) > X || Math.max(...x) < -X) continue; const d = (x[1] - x[0]) * (z[2] - z[0]) - (x[2] - x[0]) * (z[1] - z[0]); if (Math.abs(d) < 1e-9) continue;
    const i0 = Math.max(0, Math.ceil((Math.min(...x) + X) / CELL)), i1 = Math.min(W - 1, Math.floor((Math.max(...x) + X) / CELL)), j0 = Math.max(0, Math.ceil((Math.min(...z) - z0) / CELL)), j1 = Math.min(D - 1, Math.floor((Math.max(...z) - z0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = i * CELL - X, pz = j * CELL + z0, u = ((px - x[0]) * (z[2] - z[0]) - (x[2] - x[0]) * (pz - z[0])) / d, w = ((x[1] - x[0]) * (pz - z[0]) - (px - x[0]) * (z[1] - z[0])) / d; if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue; const t = y[0] + u * (y[1] - y[0]) + w * (y[2] - y[0]); if (t > H[j * W + i]) H[j * W + i] = t; } }
  return (x, z) => { const i = Math.round((x + X) / CELL), j = Math.round((z - z0) / CELL); let m = -1; for (let r = 0; r < 4 && m < 0; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const q = i + a, s = j + b; if (q >= 0 && s >= 0 && q < W && s < D) m = Math.max(m, H[s * W + q]); } return m; };
}
/** Cuts a model in two along the outline of its bonnet. */
export function split(p: Part, h: Hood, top: (x: number, z: number) => number): { lid: Part; rest: Part } {
  const S = sides(h), lid = new Build(p), rest = new Build(p);
  /* the skin lifts; whatever is hidden under it makes way for the engine bay */ const layer = (q: number[][], i: number): Build | null => { if (!h.skin) return lid; const dark = p.col[i * 4 + 3] === 255 - SURF.rubber && p.col[i * 4] < 14; /* the shut line itself */ if (dark) return null; const coated = p.col[i * 4 + 3] === 255 - SURF.paint && p.nor[i * 3 + 1] > 40; const x = q.reduce((a, w) => a + w[0], 0) / q.length, y = q.reduce((a, w) => a + w[1], 0) / q.length, z = q.reduce((a, w) => a + w[2], 0) / q.length; if (p.col[i * 4 + 3] !== 255 - SURF.paint && S.some((s) => x * s[0] + z * s[2] - s[3] < 0.05)) return null; /* lamp housings reach under the edge */ const T = top(x, z); return (y > T - h.skin && q.every((w) => w[1] > top(w[0], w[2]) - h.skin! * 1.6)) || (coated && y > T - h.skin * 2) ? lid : y > h.floor - 0.03 ? null : rest; };
  carve(p, S, rest, layer); return { lid: lid.done(), rest: rest.done() };
}
/** Cuts a model in two: what lies inside every side, and is wanted by `take`, and the rest. */
export function cut(p: Part, S: Side[], take: (x: number, y: number, z: number, i: number) => boolean): { lid: Part; rest: Part } { const lid = new Build(p), rest = new Build(p); carve(p, S, rest, (q, i) => (take(q.reduce((a, w) => a + w[0], 0) / q.length, q.reduce((a, w) => a + w[1], 0) / q.length, q.reduce((a, w) => a + w[2], 0) / q.length, i) ? lid : rest)); return { lid: lid.done(), rest: rest.done() }; }
/** Sorts every triangle; those across a side are split there. */
function carve(p: Part, S: Side[], rest: Build, layer: (q: number[][], i: number) => Build | null) {
  const dist = (q: ArrayLike<number>, i: number, s: Side) => q[i] * s[0] + q[i + 1] * s[1] + q[i + 2] * s[2] - s[3];
  for (let k = 0; k < p.idx.length; k += 3) {
    const t = [p.idx[k], p.idx[k + 1], p.idx[k + 2]]; let out = false, crossed = false; for (const s of S) { let n = 0; for (const i of t) if (dist(p.pos, i * 3, s) > 0) n++; if (!n) { out = true; break; } if (n < 3) crossed = true; }
    if (out || !crossed) { const b = out ? rest : layer(t.map((i) => [0, 1, 2].map((a) => p.pos[i * 3 + a])), t[0]); if (b) for (const i of t) b.idx.push(b.old(i)); continue; }
    /* a triangle across the line is cut, side by side */ interface C { p: number[]; n: number[]; c: number[] } let poly: C[] = t.map((i) => ({ p: [0, 1, 2].map((a) => p.pos[i * 3 + a]), n: [0, 1, 2].map((a) => p.nor[i * 3 + a]), c: [0, 1, 2, 3].map((a) => p.col[i * 4 + a]) }));
    const put = (b: Build, q: C[]) => { if (q.length < 3) return; const at = q.map((w) => b.add(w.p, w.n, w.c)); for (let i = 1; i + 1 < at.length; i++) b.idx.push(at[0], at[i], at[i + 1]); };
    for (const s of S) { const inside: C[] = [], away: C[] = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = dist(a.p, 0, s), db = dist(b.p, 0, s); (da > 0 ? inside : away).push(a); if (da > 0 !== db > 0) { const f = da / (da - db), m = (u: number[], w: number[]) => u.map((e, j) => e + (w[j] - e) * f), q = { p: m(a.p, b.p), n: m(a.n, b.n), c: [...m(a.c, b.c).slice(0, 3), a.c[3]] }; inside.push(q); away.push(q); } } put(rest, away); poly = inside; if (poly.length < 3) break; }
    if (poly.length > 2) { const b = layer(poly.map((w) => w.p), t[0]); if (b) put(b, poly); }
  }
}
const LINING: RGB = [30, 31, 34];
/** The panel with an inner side, so it does not vanish when seen from below. */
export function panel(g: Geo, lid: Part, h: Hood) {
  g.part(lid, { x: 0, y: 0, z: 0 }); const n = lid.pos.length / 3, pos = lid.pos.slice(), nor = lid.nor.slice(), col = lid.col.slice(), idx = h.skin ? lid.idx.slice() : lid.idx.filter((_, k) => { const t = k - (k % 3); return [0, 1, 2].every((j) => lid.col[lid.idx[t + j] * 4 + 3] === 255 - SURF.paint); }) /* letters and badges are too thin to line */, deep = h.skin ? 0.02 : 0.035;
  for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) { pos[i * 3 + a] -= (nor[i * 3 + a] / 127) * deep; nor[i * 3 + a] = Math.max(-127, -nor[i * 3 + a]); } const e = (i * 4) | 0; const own = col[e + 3] === 255 - SURF.paint; for (let a = 0; a < 3; a++) col[e + a] = own ? col[e + a] * 0.5 : LINING[a]; col[e + 3] = own ? 255 - SURF.paint : 255 - SURF.cabin; } for (let k = 0; k < idx.length; k += 3) { const t = idx[k]; idx[k] = idx[k + 1]; idx[k + 1] = t; } g.part({ ...lid, pos, nor, col, idx }, { x: 0, y: 0, z: 0 });
  if (h.skin) lining(g, lid, h);
  if (h.low && !h.bare && h.half > 0.5) { /* floor of a lorry's cab */ const y = h.low + 0.02, b = h.edge[0][1] + 0.03; g.surf = SURF.rubber; g.quad(v(-1.08, y, b), v(1.08, y, b), v(1.08, y, 3.14), v(-1.08, y, 3.14), [34, 35, 38]); g.surf = 0; for (const x of [-0.42, 0.42]) g.box(x, y - 0.03, 2.1, 0.05, 0.03, 0.9, [48, 50, 54]); }
}
/** A padded mat against noise and the pressed ribs around it, on the inner side of a bonnet. */
function lining(g: Geo, lid: Part, h: Hood) {
  const o = outline(h), top = skinOf(lid, h), c = (Math.min(...o.map((q) => q[1])) + Math.max(...o.map((q) => q[1]))) / 2, S = sides(h), fit = (x: number, z: number) => S.every((s) => x * s[0] + z * s[2] - s[3] > 0.07), N = 15, X = Math.max(...o.map((q) => q[0])), L = Math.max(...o.map((q) => q[1])) - c, at = (i: number, j: number) => ({ x: -X + (i / N) * 2 * X, z: c - L + (j / N) * 2 * L });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; if (!q.every((p) => fit(p.x, p.z))) continue; const y = q.map((p) => top(p.x, p.z) - 0.034); if (Math.max(...y) - Math.min(...y) > 0.09) continue; const seam = i % 5 === 2 || j % 5 === 2; g.surf = SURF.cabin; g.quad(v(q[0].x, y[0], q[0].z), v(q[1].x, y[1], q[1].z), v(q[2].x, y[2], q[2].z), v(q[3].x, y[3], q[3].z), seam ? [30, 31, 34] : [48, 49, 53]); }
  g.surf = 0;
}
export interface Bay { /** Limits of the space for the engine. */ z0: number; z1: number; half: number; floor: number; top: number; end: 1 | -1; /** How far the engine may stand above it. */ rise?: number }
/** Inner wings, bulkhead and floor. Returns the space left for the engine. */
export function bay(g: Geo, h: Hood, top: (x: number, z: number) => number, paint: RGB): Bay {
  const o = outline(h), pts: { x: number; z: number; y: number }[] = []; let low = 9;
  for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.09)); for (let k = 0; k < n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n; pts.push({ x, z, y: h.low ?? top(x * 0.97, z + (z < 0 ? -1 : 1) * (Math.abs(z - o[0][1]) < 0.01 ? 0.07 : 0)) }); } } const zs = o.map((q) => q[1]), z0 = Math.min(...zs), z1 = Math.max(...zs), c = (z0 + z1) / 2; for (const p of pts) low = Math.min(low, p.y);
  const lorry = !!h.low && h.half > 0.5, B = { z0: lorry ? 1.2 : z0 + 0.04, z1: lorry ? 3.0 : z1 - 0.04, half: h.half, floor: h.floor, top: low - 0.03, end: h.end, rise: h.low ? (h.bare ? 0.42 : lorry ? 0.2 : 0.1) : 0 }; if (h.bare) return B;
  const dim = (k: number): RGB => [paint[0] * k, paint[1] * k, paint[2] * k], N = pts.length, inner = pts.map((p) => ({ x: Math.max(-h.half, Math.min(h.half, p.x * 0.955)), z: Math.max(B.z0, Math.min(B.z1, p.z + (c - p.z) * 0.045)), y: p.y - 0.022 }));
  const O = pts.map((p) => (lorry ? { x: Math.max(-1.09, Math.min(1.09, p.x)), y: p.y - 0.004, z: Math.max(1.14, Math.min(3.16, p.z)) } : { ...p, y: p.y - 0.004 })), away = (q: V3[], col: RGB, flag: number, nx: number, ny: number, nz: number) => { const [a, b, , d] = q, ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, wx = d.x - a.x, wy = d.y - a.y, wz = d.z - a.z, s = (uy * wz - uz * wy) * nx + (uz * wx - ux * wz) * ny + (ux * wy - uy * wx) * nz; if (s > 0) g.quad(q[0], q[1], q[2], q[3], col, flag); else g.quad(q[0], q[3], q[2], q[1], col, flag); };
  for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = O[i], b = O[j], e = inner[i], f = inner[j]; away([a, b, f, e], dim(0.62), 255 - SURF.paint, 0, 1, 0); const mx = (e.x + f.x) / 2, mz = (e.z + f.z) / 2 - c; away([e, f, { ...f, y: h.floor }, { ...e, y: h.floor }], dim(0.42), 255 - SURF.paint, -mx, 0, -mz); /* rubber seal */ g.surf = SURF.rubber; const m = 0.35, s = (p: V3, q: V3, k: number, up: number) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k + up, z: p.z + (q.z - p.z) * k }); away([s(a, e, m, 0.009), s(b, f, m, 0.009), s(b, f, m + 0.22, 0.009), s(a, e, m + 0.22, 0.009)], [18, 18, 20], 255, 0, 1, 0); g.surf = 0; }
  g.surf = SURF.rubber; for (let i = 0; i < N; i++) { const e = inner[i], f = inner[(i + 1) % N]; away([v(e.x, h.floor, e.z), v(f.x, h.floor, f.z), v(f.x * 0.02, h.floor, c + (f.z - c) * 0.02), v(e.x * 0.02, h.floor, c + (e.z - c) * 0.02)], [20, 20, 22], 255, 0, 1, 0); } g.surf = 0; return B;
}
/** The colour a model is painted in, before it is recoloured. */
export function coat(p: Part): RGB { let r = 0, k = 0; for (let i = 0; i < p.col.length; i += 4) if (p.col[i + 3] === 255 - SURF.paint) { const s = p.col[i] + p.col[i + 1] + p.col[i + 2]; if (s > r) { r = s; k = i; } } return r ? [p.col[k], p.col[k + 1], p.col[k + 2]] : [170, 172, 176]; }
