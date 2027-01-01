import type { V2 } from '../core/math';
import { AMBIENT, BRIDGE, DECKS, HALF, PADS, placeById } from './layout';
import { navPath } from './roads';
import { heightAt, surfaceAt } from './terrain';
import { beyond } from './edge';
import { DINO, isleGround } from '../dino/layout';
import { HAL, halGround } from '../resort/isleplan';
import { airfield, exitWay, onField, shoreOf } from './airfields';
import { SHIP } from '../resort/plan';
import { VEY, veyGround } from '../veyra/plan';
import { LANDS } from '../lands/lands';
import { BRIDGES, CAUSEWAY } from '../lands/lantern';
import { heads, onSpan, roadWay, shutSea } from './crossings';

/** Works out how to really get somewhere: by road, on foot along the paths, and over the sea by boat or by air. */
export type IsleId = 'main' | 'dino' | 'hal' | 'vey' | 'syl' | 'lan' | 'mir' | 'qad' | 'mer';
/** How to cross the sea. */
export type By = 'ferry' | 'flight' | 'boat' | 'fly' | 'road'; /** What tickets are sold for. */ export type Ticket = 'ferry' | 'flight' | 'seaplane';
export interface Isle { id: IsleId; name: string; x: number; z: number; half: number; /** Where ferries land. */ pier: V2; /** The place that stands for the pier. */ dock: string; fare: number; about: string; /** Height, and 1 or more on a path. */ ground(x: number, z: number): { h: number; s: number } }
const spot = (id: string): V2 => { const p = placeById(id); return { x: p.x, z: p.z }; };
const onDeck = (x: number, z: number) => DECKS.some((d) => Math.abs(x - d.x) < d.hx + 2 && Math.abs(z - d.z) < d.hz + 2) || overBridge(x, z);
function overBridge(x: number, z: number) { const { a, b } = BRIDGE, dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < 6; }
/** The bridges of the canal city, which stand on their own over the water. */
const overCanal = (x: number, z: number) => (x > CAUSEWAY.x0 - 6 && x < CAUSEWAY.x1 + 8 && Math.abs(z - CAUSEWAY.z) < 6) || BRIDGES.some((b) => Math.abs((b.along === 'x' ? x - b.x : z - b.z)) < b.len / 2 + 6 && Math.abs((b.along === 'x' ? z - b.z : x - b.x)) < 5.7);
export const ISLES: Isle[] = [
  { id: 'main', name: 'Island City', x: 0, z: 0, half: HALF, pier: spot('marina'), dock: 'marina', fare: 20, about: 'Lands at the marina', ground: (x, z) => (onDeck(x, z) ? { h: 4, s: 2 } : { h: heightAt(x, z), s: surfaceAt(x, z) ? 1 : 0 }) },
  { id: 'dino', name: 'Dino Island', x: DINO.x, z: DINO.z, half: DINO.half, pier: spot('dinodock'), dock: 'dinodock', fare: 40, about: 'Living dinosaurs in a wild park', ground: isleGround },
  { id: 'hal', name: HAL.name, x: HAL.x, z: HAL.z, half: HAL.half, pier: spot('haldock'), dock: 'haldock', fare: 20, about: 'Four parks full of rides, and a great castle', ground: halGround },
  { id: 'vey', name: VEY.name, x: VEY.x, z: VEY.z, half: VEY.half, pier: spot('veydock'), dock: 'veydock', fare: 25, about: 'A snowy mountain, a sled run and two beaches', ground: veyGround },
  ...LANDS.map((l): Isle => ({ id: l.id as IsleId, name: l.name, x: l.x, z: l.z, half: l.half, pier: spot(l.id + ':dock'), dock: l.id + ':dock', fare: 30, about: l.about, ground: (x, z) => (l.id === 'lan' && overCanal(x, z) ? { h: 2, s: 2 } : l.ground(x, z)) })),
];
/* the airports count as ground, as far as the square of their island reaches */ const bare = new Map<IsleId, Isle['ground']>(); for (const q of ISLES) { const own = q.ground; bare.set(q.id, own); if (q.id !== 'main') q.ground = (x, z) => { const f = onField(x + q.x, z + q.z); return f ? { h: f.top, s: 1 } : own(x, z); }; }
/** Height of an island itself, without its airport. */ export const soil = (id: IsleId, x: number, z: number) => { const q = isleById(id); return Math.abs(x - q.x) < q.half && Math.abs(z - q.z) < q.half ? bare.get(id)!(x - q.x, z - q.z).h : -30; };
export const isleById = (id: IsleId) => ISLES.find((q) => q.id === id)!;
/** The island a point belongs to, or null out at sea. The city island comes last because its square reaches over a neighbour. */
export function isleOf(x: number, z: number): Isle | null { const f = onField(x, z); if (f) return isleById(f.id); for (const q of [...ISLES.slice(1), ISLES[0]]) if (Math.abs(x - q.x) < q.half && Math.abs(z - q.z) < q.half) return q.ground(x - q.x, z - q.z).h > -3 || Math.hypot(x - q.x, z - q.z) < q.half * 0.8 ? q : null; return null; }

/** The island somebody is on, or the closest one to a swimmer. */
export function nearestIsle(p: V2): IsleId { const on = isleOf(p.x, p.z); if (on && !atSea(p)) return on.id; let best: IsleId = on?.id ?? 'main', bd = Infinity; for (const q of ISLES) { const w = walks(q); for (let k = 0; k < w.cost.length; k += 3) if (w.cost[k]) { const d = Math.hypot(((k % w.n) + 0.5) * w.step - q.half + q.x - p.x, (((k / w.n) | 0) + 0.5) * w.step - q.half + q.z - p.z); if (d < bd) { bd = d; best = q.id; } } } return best; }
/** Shortest way over a grid of costs, where 0 is blocked. Answers with cells, or nothing if there is no way. */
export function search(cost: Float32Array, n: number, from: number, to: number, look?: (k: number) => void, least = 0.5): number[] {
  const g = new Float32Array(n * n).fill(Infinity), prev = new Int32Array(n * n).fill(-1), done = new Uint8Array(n * n), heap: [number, number][] = [[0, from]], tx = to % n, tz = (to / n) | 0; g[from] = 0;
  const push = (e: [number, number]) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; }, pop = () => { const top = heap[0], e = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top[1]; };
  while (heap.length) {
    const c = pop(); if (c === to) break; if (done[c]) continue; done[c] = 1; const x = c % n, z = (c / n) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if ((!dx && !dz) || x + dx < 0 || z + dz < 0 || x + dx >= n || z + dz >= n) continue; const k = (z + dz) * n + x + dx; if (done[k]) continue; look?.(k); const w = cost[k]; if (!w || (dx && dz && (!cost[z * n + x + dx] || !cost[(z + dz) * n + x]))) continue; const d = g[c] + ((w + cost[c]) / 2) * (dx && dz ? 1.4142 : 1); if (d < g[k]) { g[k] = d; prev[k] = c; push([d + Math.hypot(x + dx - tx, z + dz - tz) * least, k]); } }
  }
  if (from !== to && prev[to] < 0) return []; const out = [to]; while (out[0] !== from) out.unshift(prev[out[0]]); return out;
}
/** The nearest open cell to a point, or -1. */
function open(cost: Float32Array, n: number, i: number, j: number, far: number, look?: (k: number) => void) { let best = -1, bd = far * far + 1; for (let b = Math.max(0, Math.ceil(j - far)); b <= Math.min(n - 1, j + far); b++) for (let a = Math.max(0, Math.ceil(i - far)); a <= Math.min(n - 1, i + far); a++) { const d = (a - i) ** 2 + (b - j) ** 2; if (d < bd && cost[b * n + a]) { look?.(b * n + a); if (!cost[b * n + a]) continue; bd = d; best = b * n + a; } } return best; }
/** Drops the points a straight line can do without, as long as it costs no more than the way found. */
function pull(cells: number[], cost: Float32Array, n: number, look?: (k: number) => void) {
  const out = [cells[0]]; let i = 0; while (i < cells.length - 1) { let k = Math.min(cells.length - 1, i + 24); for (; k > i + 1; k--) { const a = cells[i], b = cells[k], ax = a % n, az = (a / n) | 0, bx = b % n, bz = (b / n) | 0, m = Math.ceil(Math.hypot(bx - ax, bz - az) * 2); let line = 0, way = 0, ok = true; for (let s = 0; s <= m && ok; s++) { const c = Math.round(az + ((bz - az) * s) / m) * n + Math.round(ax + ((bx - ax) * s) / m); look?.(c); const w = cost[c]; if (!w) ok = false; line += w / 2; } if (!ok) continue; for (let q = i; q < k; q++) { const c = cells[q], e = cells[q + 1]; way += ((cost[c] + cost[e]) / 2) * Math.hypot((e % n) - (c % n), ((e / n) | 0) - ((c / n) | 0)); } if (line <= way * 1.08 + 0.6) break; } out.push(cells[k]); i = k; } return out;
}

/** How wide the patches are that walking is worked out on. The canal city has narrow quays. */
const stepOf = (q: Isle) => (q.id === 'lan' ? 4 : 8), PATH = 0.3;
interface Walks { n: number; step: number; cost: Float32Array; /** 1 once the walls here have been looked at. */ seen: Uint8Array; /** Where in a patch there is room to stand, in quarters of it. */ off: Int8Array; free: Uint8Array }
const grounds = new Map<IsleId, Walks>();
/** Asks whether somebody could stand at a point: true, false, or null while nothing is built there yet. Set by the game. */
export const walls: { room: ((x: number, h: number, z: number, isle: IsleId) => boolean | null) | null } = { room: null };
/** What each patch of an island costs to walk over. Paths are easiest, steep slopes hard, water and cliffs shut. */
function walks(q: Isle): Walks {
  const had = grounds.get(q.id); if (had) return had; const step = stepOf(q), n = Math.floor((q.half * 2) / step), H = new Float32Array(n * n), S = new Uint8Array(n * n), cost = new Float32Array(n * n), free = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const e = q.ground((i + 0.5) * step - q.half, (j + 0.5) * step - q.half); H[j * n + i] = e.h; S[j * n + i] = e.s ? 1 : 0; /* bridges and decks stand on their own */ if (e.s > 1) free[j * n + i] = 1; }
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; if (S[k]) { cost[k] = PATH; continue; } if (H[k] < 0.2) continue; const rise = Math.max(Math.abs(H[k + 1] - H[k - 1]), Math.abs(H[k + n] - H[k - n])) / (step * 2); if (rise < 1.1) cost[k] = 1 + rise * rise * 9; }
  const made = { n, step, cost, seen: new Uint8Array(n * n), off: new Int8Array(n * n), free }; grounds.set(q.id, made); return made;
}
const TRY = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
/** Looks for walls in a patch the first time a way comes through it, and shuts it if there is no room. */
function looker(q: Isle, w: Walks) {
  const ask = walls.room; if (!ask) return undefined; return (k: number) => { if (w.seen[k] || !w.cost[k]) return; if (w.free[k]) { w.seen[k] = 1; return; } const x = ((k % w.n) + 0.5) * w.step - q.half, z = (((k / w.n) | 0) + 0.5) * w.step - q.half; for (let t = 0; t < 5; t++) { const a = x + TRY[t][0] * w.step * 0.3, b = z + TRY[t][1] * w.step * 0.3, ok = ask(a + q.x, q.ground(a, b).h, b + q.z, q.id); if (ok == null) return; if (ok) { w.seen[k] = 1; w.off[k] = t; return; } } w.seen[k] = 1; w.cost[k] = 0; };
}
/** A way on foot from one point of an island to another. Falls back to a straight line if the ground offers none. */
export function footWay(q: Isle, a: V2, b: V2): V2[] {
  const w = walks(q), { n, cost, step } = w, look = looker(q, w), I = (v: number, o: number) => (v - o + q.half) / step - 0.5, far = 72 / step, s = open(cost, n, I(a.x, q.x), I(a.z, q.z), far, look), e = open(cost, n, I(b.x, q.x), I(b.z, q.z), far, look); if (s < 0 || e < 0) return [a, b]; const c = search(cost, n, s, e, look, PATH); if (!c.length) return [a, b];
  return [a, ...pull(c, cost, n, look).slice(1, -1).map((k) => { const t = TRY[w.off[k]]; return { x: ((k % n) + 0.5 + t[0] * 0.3) * step - q.half + q.x, z: (((k / n) | 0) + 0.5 + t[1] * 0.3) * step - q.half + q.z }; }), b];
}
/** A point of a way. `off` marks that the stretch up to it has no road or path. */
export type Step = V2 & { off?: boolean };
/** Cuts a way where roads and paths end, so the map can show the rest as a walk. */
export function marked(q: Isle, pts: V2[]): Step[] {
  const out: Step[] = []; if (!pts.length) return out; out.push({ ...pts[0] }); const on = (x: number, z: number) => q.ground(x - q.x, z - q.z).s > 0 || (q.id === 'main' && ((x > -778 && x < -470 && z > -110 && z < 420 && (x < -520 || Math.abs(z - 160) < 12)) || [[3, 0], [-3, 0], [0, 3], [0, -3]].some(([a, b]) => surfaceAt(x + a, z + b) > 0) || PADS.some((p) => p.ground !== 'grass' && Math.abs(x - p.x) < p.hx && Math.abs(z - p.z) < p.hz)));
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.z - a.z), m = Math.max(1, Math.round(L / 7)); if (L < 0.05) continue; for (let k = 1; k <= m; k++) { const t = (k - 0.5) / m, off = !on(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t), p: Step = { x: a.x + ((b.x - a.x) * k) / m, z: a.z + ((b.z - a.z) * k) / m, off }, last = out[out.length - 1]; if (k > 1 && !!last.off === off) Object.assign(last, p); else out.push(p); } }
  return out;
}
/** Where dry land is left behind on the straight line from a point of an island to one in the water. */
function beachTo(q: Isle, to: V2): V2 { const w = walks(q); let best = q.pier, bd = Math.hypot(q.pier.x - to.x, q.pier.z - to.z); for (let k = 0; k < w.cost.length; k++) { if (!w.cost[k]) continue; const x = ((k % w.n) + 0.5) * w.step - q.half + q.x, z = (((k / w.n) | 0) + 0.5) * w.step - q.half + q.z, d = Math.hypot(x - to.x, z - to.z); if (d < bd) { bd = d; best = { x, z }; } } return best; }
/** Roads first on the city island, with a walk at the end where the road stops short. */
export function landWay(q: Isle, a: V2, b: V2): V2[] {
  if (q.id !== 'main') { const f = airfield(q.id), A = onField(a.x, a.z), B = onField(b.x, b.z); if (A && B) return [a, b]; if (A) return [...exitWay(f, a).slice(0, -1), ...footWay(q, shoreOf(f), b)]; if (B) return [...footWay(q, a, shoreOf(f)), ...exitWay(f, b).slice(0, -1).reverse()]; return footWay(q, a, b); } const p = navPath(a, b), end = p[p.length - 2], start = p[0], far = Math.hypot(a.x - b.x, a.z - b.z); if (!end) return footWay(q, a, b); const lead = Math.hypot(start.x - a.x, start.z - a.z), tail = Math.hypot(end.x - b.x, end.z - b.z);
  if (far < lead + tail) return footWay(q, a, b); return [...(lead > 14 ? footWay(q, a, start).slice(0, -1) : []), ...p.slice(0, -1), ...(tail > 14 ? footWay(q, end, b).slice(1) : [b])];
}

const SEA = 40, SX = -3560, SZ = -2860, SN = 175; let sea: Float32Array | null = null, wideSea: Float32Array | null = null;
/** Jetties, and the cruise ship at hers, which are too narrow to show up in the grid. */
export const moored = (x: number, z: number) => DECKS.some((d) => Math.abs(x - d.x) < d.hx + 26 && Math.abs(z - d.z) < d.hz + 26) || (Math.abs(x - SHIP.x) < SHIP.len + 26 && Math.abs(z - SHIP.z) < SHIP.half + 26);
/** The open sea, kept clear of every shore. */
function waters() {
  if (sea) return sea; const wet = new Uint8Array(SN * SN), cost = new Float32Array(SN * SN); for (let j = 0; j < SN; j++) for (let i = 0; i < SN; i++) { const x = SX + i * SEA, z = SZ + j * SEA; if (beyond(x, z) > -60 || moored(x, z) || shutSea(x, z)) continue; let h = -30; if ([[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]].some(([a, b]) => onField(x + a, z + b))) continue; for (const q of ISLES) if (Math.abs(x - q.x) < q.half && Math.abs(z - q.z) < q.half) for (const [a, b] of [[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]]) h = Math.max(h, q.ground(x + a - q.x, z + b - q.z).h); if (h < -2.5) wet[j * SN + i] = 1; }
  for (let j = 1; j < SN - 1; j++) for (let i = 1; i < SN - 1; i++) { const k = j * SN + i; if (!wet[k]) continue; let shore = 0; for (const d of [1, -1, SN, -SN, SN + 1, SN - 1, -SN + 1, -SN - 1]) if (!wet[k + d]) shore++; cost[k] = shore ? 2.2 : 1; } return (sea = cost);
}
/** The part of the sea where a great ship has room to turn. */
function deepWaters() { if (wideSea) return wideSea; const c = waters(), out = new Float32Array(SN * SN); for (let j = 3; j < SN - 3; j++) for (let i = 3; i < SN - 3; i++) { let ok = true; for (let b = -2; b <= 2 && ok; b++) for (let a = -2; a <= 2 && ok; a++) if (!c[(j + b) * SN + i + a]) ok = false; if (ok) out[j * SN + i] = 1; } return (wideSea = out); }
/** True where a great ship may go. */
export const roomy = (p: V2) => { const i = Math.round((p.x - SX) / SEA), j = Math.round((p.z - SZ) / SEA); return i >= 0 && j >= 0 && i < SN && j < SN && deepWaters()[j * SN + i] > 0; };
const cell = (p: V2, c = waters()) => open(c, SN, (p.x - SX) / SEA, (p.z - SZ) / SEA, 12), at = (k: number): V2 => ({ x: SX + (k % SN) * SEA, z: SZ + ((k / SN) | 0) * SEA });
/** A way over the sea, never over land. `wide` leaves room for a great ship. */
export function seaWay(a: V2, b: V2, wide = false): V2[] { const c = wide ? deepWaters() : waters(), s = cell(a, c), e = cell(b, c); if (s < 0 || e < 0) return [a, b]; const p = search(c, SN, s, e); return p.length ? [a, ...pull(p, c, SN).map(at), b] : [a, b]; }
/** True where there is only water to stand on. */
export const atSea = (p: V2) => { if (onField(p.x, p.z) || onSpan(p.x, p.z)) return false; const q = ISLES.find((o) => Math.abs(p.x - o.x) < o.half && Math.abs(p.z - o.z) < o.half); return !ISLES.some((o) => Math.abs(p.x - o.x) < o.half && Math.abs(p.z - o.z) < o.half && o.ground(p.x - o.x, p.z - o.z).h > -0.5) || !q; };

export interface Leg { how: 'land' | 'sea' | 'air'; pts: V2[] }
export interface Plan { legs: Leg[]; /** What to do at the end of the first leg. */ then: string; /** Ferry or flight to board where the first leg ends. */ board: { by: 'ferry' | 'flight'; to: IsleId } | null }
/** Boats and helicopters that wait on an island, free to take. */
export const waiting = (q: Isle, by: 'boat' | 'fly') => AMBIENT.filter((a) => (by === 'boat' ? ['speedboat', 'raceboat', 'fishing'].includes(a.def) : a.def === 'heli') && Math.abs(a.x - q.x) < q.half && Math.abs(a.z - q.z) < q.half)[0] ?? null;
/** The counter to go to for a crossing. */
export const counter = (q: Isle, by: By): V2 => (by === 'flight' ? spot(q.id === 'main' ? 'airfield' : `${q.id}:airport`) : q.pier);
/** Every leg between two points for somebody on foot, in a car, or already in a boat or an aircraft. */
export function plan(from: V2, to: V2, kind: string | undefined, by: By): Plan {
  const A = isleOf(from.x, from.z), B = isleOf(to.x, to.z), wet = atSea(to), name = B?.name ?? 'the marked spot', legs: Leg[] = [];
  const land = (q: Isle, a: V2, b: V2) => legs.push({ how: 'land', pts: marked(q, landWay(q, a, b)) });
  if (kind === 'plane' || kind === 'heli') return { legs: [{ how: 'air', pts: [from, to] }], then: A === B ? '' : `Fly to ${name}${kind === 'plane' && B && B.id !== 'main' ? `. Land at ${airfield(B.id).name}` : ''}`, board: null };
  if (kind === 'boat' || kind === 'sub') { if (wet || !B) return { legs: [{ how: 'sea', pts: seaWay(from, to) }], then: '', board: null }; legs.push({ how: 'sea', pts: seaWay(from, B.pier) }); land(B, B.pier, to); return { legs, then: `Sail to the pier${A === B ? '' : ` of ${B.name}`}`, board: null }; }
  /* out on a bridge or in the tunnel: on to the end that leads there */ const mid = onSpan(from.x, from.z); if (mid && B && !wet && (!A || Math.hypot(mid.c.a.x - from.x, mid.c.a.z - from.z) > 8 && Math.hypot(mid.c.b.x - from.x, mid.c.b.z - from.z) > 8)) { const [near, end] = [mid.c.from, mid.c.to].map((id) => ({ id, n: id === B.id ? 0 : roadWay(id, B.id)?.length ?? 9 })).sort((p, q) => p.n - q.n)[0].id === mid.c.to ? [mid.c.to, mid.c.b] : [mid.c.from, mid.c.a], rest = near === B.id ? null : plan(end, to, kind, 'road'), pts = near === B.id ? marked(B, landWay(B, end, to)) : rest!.legs[0].pts; return { legs: [{ how: 'land', pts: [from, { x: end.x, z: end.z }, ...pts.slice(1)] }, ...(rest?.legs.slice(1) ?? [])], then: rest?.then ?? '', board: rest?.board ?? null }; }
  if (!A) { const near = ISLES.reduce((m, q) => (Math.hypot(q.pier.x - from.x, q.pier.z - from.z) < Math.hypot(m.pier.x - from.x, m.pier.z - from.z) ? q : m)); return { legs: [{ how: 'sea', pts: Math.hypot(near.pier.x - from.x, near.pier.z - from.z) > 160 ? seaWay(from, near.pier) : [from, near.pier] }], then: `Swim to ${near.name}`, board: null }; }
  /* a spot in the water close to this island: go to the shore, or to a boat if it is a long swim */
  if (wet && (A === B || !B) && by !== 'fly') { const edge = beachTo(A, to), swim = Math.hypot(edge.x - to.x, edge.z - to.z), b = swim > 120 ? waiting(A, 'boat') : null; if (b) { land(A, from, beachTo(A, b)); legs.push({ how: 'sea', pts: seaWay(b, to) }); return { legs, then: 'Take a boat and sail to the marked spot', board: null }; } land(A, from, edge); legs.push({ how: 'sea', pts: [edge, to] }); return { legs, then: 'Swim out to the marked spot', board: null }; }
  if (A === B || (!B && by !== 'boat' && by !== 'fly')) { land(A, from, to); return { legs, then: '', board: null }; }
  /* by road over the bridges and through the tunnel, for somebody at the wheel */
  const drive = B && !wet && (kind || by === 'road') ? roadWay(A.id, B.id) : null; if (drive && by === 'road') { let at = from, q = A; const names: string[] = []; for (const { c, back } of drive) { const [s, e] = heads(c, back); land(q, at, s); legs.push({ how: 'land', pts: [{ x: s.x, z: s.z }, { x: e.x, z: e.z }] }); q = isleById(back ? c.from : c.to); at = e; names.push(c.name); } land(q, at, to); /* the first stretch on land leads straight on over the bridge */ const first = legs[0]; first.pts = legs.flatMap((l, i) => (i ? l.pts.slice(1) : l.pts)); return { legs: [first], then: `Drive over ${names.join(', then ')}`.replace('over Glasswater', 'through Glasswater'), board: null }; }
  const own = by === 'boat' || by === 'fly' ? waiting(A, by) : null;
  if (own) { land(A, from, by === 'boat' ? beachTo(A, own) : own); if (by === 'fly') legs.push({ how: 'air', pts: [own, to] }); else if (B && !wet) { legs.push({ how: 'sea', pts: seaWay(own, B.pier) }); land(B, B.pier, to); } else legs.push({ how: 'sea', pts: seaWay(own, to) }); return { legs, then: by === 'fly' ? `Take the helicopter and fly to ${name}` : `Take a boat at the pier and sail to ${name}`, board: null }; }
  /* ferries and flights all call at Island City, so two far islands need two crossings */
  const way: 'ferry' | 'flight' = by === 'flight' || by === 'fly' ? 'flight' : 'ferry', next = A.id === 'main' ? B! : ISLES[0], hop = (a: V2, b: V2) => legs.push(way === 'ferry' ? { how: 'sea', pts: seaWay(a, b) } : { how: 'air', pts: [a, b] }), out = counter(A, way); land(A, from, out); hop(out, counter(next, way)); if (B && next !== B) hop(counter(next, way), counter(B, way)); if (B) land(B, counter(B, way), to);
  return { legs, then: `Board the ${way === 'ferry' ? 'ferry' : 'flight'} to ${next.name}`, board: { by: way, to: next.id } };
}
export const lengthOf = (p: V2[]) => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return s; };
