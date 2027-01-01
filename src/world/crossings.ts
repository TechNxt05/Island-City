import { clamp, lerp, type V2, type V3 } from '../core/math';
import type { IsleId } from './trip';

/* The ways a car can take from one island to another: bridges of different kinds, and a tunnel of glass on the bed of the sea. */
export type CrossKind = 'towers' | 'harp' | 'glass' | 'arch' | 'shops';
export interface Crossing { id: string; name: string; about: string; kind: CrossKind; from: IsleId; to: IsleId; a: V3; b: V3; /** Half the width of everything you can move on. */ half: number; /** How far the deck climbs in the middle. */ rise: number; /** Where ships pass below, as metres from the start. */ gate?: [number, number]; /** Height of the road along the way, where it is not an even arc. */ line?: [number, number][] }
/** Radius of the glass, and how far its middle lies above the road. */
export const TUBE = { r: 5.9, mid: 2.5, half: 5.1 };
export const CROSSINGS: Crossing[] = [
  { id: 'ternhead', name: 'Ternhead Bridge', about: 'Stone arches and two great towers to Sylvara', kind: 'towers', from: 'main', to: 'syl', a: { x: -806, y: 4.6, z: 560 }, b: { x: -1540, y: 2.8, z: 690 }, half: 7.4, rise: 25, gate: [293, 453] },
  { id: 'harp', name: 'Harpstring Bridge', about: 'Two tall masts and a fan of cables to Veyra Island', kind: 'harp', from: 'main', to: 'vey', a: { x: 872, y: 6.8, z: -44 }, b: { x: 1464, y: 9, z: -300 }, half: 8.2, rise: 27, gate: [202, 442] },
  { id: 'ironbow', name: 'Ironbow Bridge', about: 'One great arch of steel from the snow of Veyra to the sand of Qadira', kind: 'arch', from: 'vey', to: 'qad', a: { x: 1462, y: 9, z: -336 }, b: { x: 1800, y: 5.2, z: -1360 }, half: 8, rise: 27, gate: [399, 679] },
  { id: 'ponteverde', name: 'Ponte dei Mercanti', about: 'An old covered bridge with shops on both sides, from Halcyon Isle to the ten towns', kind: 'shops', from: 'hal', to: 'mer', a: { x: -150, y: 3.5, z: 1850 }, b: { x: -610, y: 4.9, z: 2370 }, half: 9, rise: 11, gate: [300, 390] },
  { id: 'glasswater', name: 'Glasswater Tunnel', about: 'A road of glass on the bed of the sea to Halcyon Isle', kind: 'glass', from: 'main', to: 'hal', a: { x: 132, y: 4.6, z: 846 }, b: { x: 40, y: 3.4, z: 1390 }, half: 4.9, rise: 0, line: [[0, 4.7], [20, 4.5], [50, 2.6], [78, 0.9], [202, -16], [372, -16], [466, -4.9], [500, 0], [530, 3.3], [552, 3.3]] },
];
export const crossing = (id: string) => CROSSINGS.find((c) => c.id === id)!;
/** Measures and directions of a crossing. */
export class Span {
  readonly L: number; readonly ux: number; readonly uz: number; readonly yaw: number;
  constructor(readonly c: Crossing) { const dx = c.b.x - c.a.x, dz = c.b.z - c.a.z; this.L = Math.hypot(dx, dz); this.ux = dx / this.L; this.uz = dz / this.L; this.yaw = Math.atan2(this.ux, this.uz); }
  /** Height of the road, s metres from the start. */
  deck(s: number): number {
    const { c, L } = this, t = clamp(s / L, 0, 1); if (!c.line) return lerp(c.a.y, c.b.y, t) + c.rise * Math.sin(Math.PI * t);
    /* straight pieces with the corners rounded off */ const at = (v: number) => { const P = c.line!, q = clamp(v, 0, L); let i = 1; while (i < P.length - 1 && P[i][0] < q) i++; return lerp(P[i - 1][1], P[i][1], clamp((q - P[i - 1][0]) / (P[i][0] - P[i - 1][0]), 0, 1)); }; let h = 0; for (let k = -4; k <= 4; k++) h += at(s + k * 4); return h / 9;
  }
  /** A point s metres along, `o` to the left and `y` above the road. */
  at(s: number, o = 0, y = 0): V3 { return { x: this.c.a.x + this.ux * s + this.uz * o, y: this.deck(s) + y, z: this.c.a.z + this.uz * s - this.ux * o }; }
  /** Metres along and to the left of a point. */
  into(x: number, z: number) { const dx = x - this.c.a.x, dz = z - this.c.a.z; return { s: dx * this.ux + dz * this.uz, o: dx * this.uz - dz * this.ux }; }
}
export const SPANS = CROSSINGS.map((c) => new Span(c));
export const spanOf = (id: string) => SPANS.find((s) => s.c.id === id)!;
/** The crossing that runs over or under a point, if any. */
export const onSpan = (x: number, z: number, m = 0) => SPANS.find((q) => { const p = q.into(x, z); return p.s > -m && p.s < q.L + m && Math.abs(p.o) < q.c.half + m; }) ?? null;
const GLASS = SPANS.filter((s) => s.c.kind === 'glass');
/** Inside the glass, where it is dry however deep it lies. */
export const inTube = (x: number, y: number, z: number, m = 0) => GLASS.some((q) => { const p = q.into(x, z); if (p.s < 0 || p.s > q.L || Math.abs(p.o) > TUBE.r + m) return false; const h = y - q.deck(p.s) - TUBE.mid; return Math.hypot(h, p.o) < TUBE.r + m; });
/** Where the glass goes through the surface: the line of its middle from one point to another, with its height at both. */
export const MOUTHS = GLASS.flatMap((q) => [1, -1].map((way) => { const at = (s: number) => q.at(way > 0 ? s : q.L - s, 0, TUBE.mid); let a = 0, b = 0; for (let s = 0; s < q.L / 2; s++) { const y = at(s).y; if (y > TUBE.r) a = s; if (y > -TUBE.r) b = s; } return { a: at(a), b: at(b + 1) }; }));
/** Ships keep away from the piers, and go through under the middle. Great ships never do. */
export const shutSea = (x: number, z: number, m = 34) => SPANS.some((q) => { if (!q.c.gate) return false; const p = q.into(x, z); return p.s > -30 && p.s < q.L + 30 && Math.abs(p.o) < m && (p.s < q.c.gate[0] + 24 || p.s > q.c.gate[1] - 24); });
export const underSpan = (x: number, z: number, m = 60) => SPANS.some((q) => { if (q.c.kind === 'glass') return false; const p = q.into(x, z); return p.s > -40 && p.s < q.L + 40 && Math.abs(p.o) < m; });
/** The chain of crossings that leads from one island to another by road, or null. */
export function roadWay(from: IsleId, to: IsleId): { c: Crossing; back: boolean }[] | null {
  const seen = new Map<IsleId, { c: Crossing; back: boolean; prev: IsleId } | null>([[from, null]]), line: IsleId[] = [from]; while (line.length) { const q = line.shift()!; if (q === to) break; for (const c of CROSSINGS) for (const back of [false, true]) { const s = back ? c.to : c.from, e = back ? c.from : c.to; if (s === q && !seen.has(e)) { seen.set(e, { c, back, prev: q }); line.push(e); } } }
  if (!seen.has(to)) return null; const out: { c: Crossing; back: boolean }[] = []; for (let q = to; q !== from;) { const e = seen.get(q)!; out.unshift({ c: e.c, back: e.back }); q = e.prev; } return out;
}
export const heads = (c: Crossing, back: boolean): [V2, V2] => (back ? [c.b, c.a] : [c.a, c.b]);
export const CROSS_PLACES = CROSSINGS.map((c) => { const s = spanOf(c.id), p = s.at(-5); return { id: c.from === 'main' ? c.id : `${c.from}:${c.id}`, name: c.name, x: p.x, z: p.z, yaw: s.yaw, icon: (c.kind === 'glass' ? 'fish' : 'flag') as 'fish' | 'flag' }; });
