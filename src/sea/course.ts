import { clamp, lerp, smooth, wrapAngle, type V2 } from '../core/math';
import { heightAt } from '../world/terrain';
import { ISLES, isleById, moored, seaWay, type IsleId } from '../world/trip';
import { RUNWAY } from '../world/layout';
import { airfield, onField, outOf } from '../world/airfields';

/** A smooth line to travel along, measured in metres. */
export class Course {
  readonly pts: V2[]; private sum: number[] = [0];
  constructor(way: V2[], round = 5) {
    let p: V2[] = []; for (let i = 0; i + 1 < way.length; i++) { const a = way[i], b = way[i + 1], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 10)); for (let k = 0; k < n; k++) p.push({ x: lerp(a.x, b.x, k / n), z: lerp(a.z, b.z, k / n) }); } p.push(way[way.length - 1]);
    for (let t = 0; t < 2; t++) p = p.map((q, i) => { const r = Math.min(round, i, p.length - 1 - i); let x = 0, z = 0; for (let k = -r; k <= r; k++) { x += p[i + k].x; z += p[i + k].z; } return { x: x / (2 * r + 1), z: z / (2 * r + 1) }; });
    this.pts = p; for (let i = 1; i < p.length; i++) this.sum.push(this.sum[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z));
  }
  get length() { return this.sum[this.sum.length - 1]; }
  at(s: number): V2 { const S = this.sum, d = clamp(s, 0, this.length); let a = 0, b = S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= d) a = m; else b = m; } const k = S[b] > S[a] ? (d - S[a]) / (S[b] - S[a]) : 0, p = this.pts; return { x: lerp(p[a].x, p[b].x, k), z: lerp(p[a].z, p[b].z, k) }; }
  /** Which way it leads there, looking a little ahead and back so that long hulls turn gently. */
  yaw(s: number, reach = 20) { const L = this.length, a = this.at(clamp(s - reach, 0, L - 1)), b = this.at(clamp(s + reach, 1, L)); return Math.atan2(b.x - a.x, b.z - a.z); }
}
/** Height of the land or of the sea floor, whichever island it belongs to. */
export function landAt(x: number, z: number) { const f = onField(x, z); let h = f ? f.top : heightAt(x, z); for (const q of ISLES) if (Math.abs(x - q.x) < q.half && Math.abs(z - q.z) < q.half) h = Math.max(h, q.ground(x - q.x, z - q.z).h); return h; }
/** Between two piers over the open sea. `wide` keeps a great ship far from every shore. */
export function sail(from: IsleId, to: IsleId, wide = false) { const w = seaWay(isleById(from).pier, isleById(to).pier, wide); return new Course(w.length > 3 ? w.slice(1, -1) : w); }
/** Round trip past several islands, starting and ending off the marina. */
export function round(ids: IsleId[]) { const w: V2[] = []; let a: IsleId = 'main'; for (const b of [...ids, 'main' as IsleId]) { w.push(...seaWay(isleById(a).pier, isleById(b).pier, true).slice(w.length ? 2 : 1, -1)); a = b; } return new Course(w, 7); }

/** Past several islands, ending at the last of them. */
export function tourOf(ids: IsleId[]) { const w: V2[] = []; let a: IsleId = 'main'; for (const b of ids) { w.push(...seaWay(isleById(a).pier, isleById(b).pier, true).slice(w.length ? 2 : 1, -1)); a = b; } return new Course(w, 7); }

const CLEAR = 45, HIGH = 130, CLIMB = 620;
/** A flight between two piers: off the water, in a wide curve over the sights, and down onto the water again. */
/** How far it runs on along the water after touching down, beyond the least. */ const SKIM = 55;
export class Flight extends Course {
  private h: number[] = [];
  /** The lowest it ever comes over dry land. */ low = 999;
  /** Straight over the sights if the hills allow it, otherwise round by the sea. */
  static between(from: IsleId, to: IsleId) { const f = new Flight(from, to); return f.low > 10 ? f : new Flight(from, to, true); }
  constructor(from: IsleId, to: IsleId, bySea = false) {
    const w = seaWay(isleById(from).pier, isleById(to).pier).slice(1, -1), s0 = seaWay(isleById(from).pier, isleById(to).pier), a = w[0] ?? s0[0], b = w[w.length - 1] ?? s0[1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
    /* starts and lands the way the open water lies, and is a straight line in between */ const lead = (p: V2, q: V2): V2 => { const d = Math.hypot(q.x - p.x, q.z - p.z) || 1, k = Math.min(d, 260); return { x: p.x + ((q.x - p.x) / d) * k, z: p.z + ((q.z - p.z) / d) * k }; };
    /* a short hop takes the long way round, for the view */ const hop = (k: number): V2[] => { const nx = (dz / L) * k, nz = (-dx / L) * k; return [a, { x: a.x + nx * 0.8, z: a.z + nz * 0.8 }, { x: (a.x + b.x) / 2 + nx * 1.25, z: (a.z + b.z) / 2 + nz * 1.25 }, { x: b.x + nx * 0.8, z: b.z + nz * 0.8 }, b]; }, dry = (q: V2[]) => { const c = new Course(q, 16); let n = 0; for (let s = 0; s < 330; s += 10) for (const p of [c.at(s), c.at(c.length - s)]) if (landAt(p.x, p.z) > -1 || moored(p.x, p.z)) n++; return n; }, e = hop(560), o = hop(-560);
    super(L < 900 ? (dry(e) < dry(o) ? e : o) : w.length < 2 ? [a, b] : bySea ? w : [a, lead(a, w[1]), lead(b, w[w.length - 2]), b], 16);
    const n = Math.ceil(this.length / 20), need: number[] = []; for (let i = 0; i <= n; i++) { let g = -99; const p = this.at(i * 20); for (const [x, z] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]]) g = Math.max(g, landAt(p.x + x, p.z + z)); need.push(g > -1 ? g + CLEAR : 0); }
    const run = Math.min(CLIMB, this.length * 0.4); for (let i = 0; i <= n; i++) { const s = Math.min(i * 20, this.length), up = HIGH * smooth(run * 0.18, run, s) * smooth(run * 0.12, run, this.length - s); let m = up; for (let k = 0; k <= n; k++) m = Math.max(m, need[k] * (1 - smooth(0, 640, Math.abs(k - i) * 20))); this.h.push(m * smooth(run * 0.1, run * 0.45, s) * smooth(run * 0.06 + SKIM, run * 0.4 + SKIM, this.length - s)); }
    const H = this.h, C = 9.5; for (let i = 1; i <= n; i++) { H[i] = Math.min(H[i], H[i - 1] + C); H[n - i] = Math.min(H[n - i], H[n - i + 1] + C); }
    for (let i = 0; i <= n; i++) if (need[i]) this.low = Math.min(this.low, H[i] - need[i] + CLEAR);
  }
  height(s: number) { const k = clamp(s / 20, 0, this.h.length - 1), i = Math.min(Math.floor(k), this.h.length - 2); return lerp(this.h[i], this.h[i + 1], k - i); }
  /** Whether it is over before it touches down. */ early = 3;
  /** Bow up or down, in radians. */
  slope(s: number) { return Math.atan2(this.height(s + 12) - this.height(s - 12), 24); }
  /** How sharply it turns, for leaning into the curve. */
  bend(s: number) { return wrapAngle(this.yaw(s + 40, 20) - this.yaw(s - 40, 20)) / 80; }
}
type Head = V2 & { a: number };
/** The ways from one heading to another with one turn at each end and a straight line between, `R` metres round. */
function turns(p: Head, q: Head, R: number): V2[][] {
  const out: V2[][] = []; for (const i of [1, -1]) for (const j of [1, -1]) {
    /* a turn to the left of +z goes towards +x; its middle lies a radius to that side */ const c = { x: p.x + Math.cos(p.a) * R * i, z: p.z - Math.sin(p.a) * R * i }, e = { x: q.x + Math.cos(q.a) * R * j, z: q.z - Math.sin(q.a) * R * j }, dx = e.x - c.x, dz = e.z - c.z, D = Math.hypot(dx, dz), off = ((i - j) * R) / D; if (Math.abs(off) > 1) continue;
    const h = Math.atan2(dx, dz) + Math.asin(off), arc = (m: V2, a0: number, k: number, by: number, w: V2[]) => { const n = Math.max(1, Math.ceil((by * R) / 15)); for (let t = 0; t <= n; t++) { const a = a0 + (k * by * t) / n; w.push({ x: m.x - Math.cos(a) * R * k, z: m.z + Math.sin(a) * R * k }); } }, span = (a: number, b: number, k: number) => { const d = (((b - a) * k) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); return d > Math.PI * 2 - 1e-6 ? 0 : d; }, w: V2[] = [];
    arc(c, p.a, i, span(p.a, h, i), w); arc(e, h, j, span(h, q.a, j), w); out.push(w);
  } return out;
}
const DOWN = 360, LEVEL = 170, TIGHT = 330;
/** From the runway of one airport to the runway of another: off the ground, a turn, over the sea, and down on a straight approach. */
export class JetFlight extends Course {
  private h: number[] = []; /** How far the hills would push it up where it has to be low. */ strain = 0; readonly touch: number; readonly ground: [number, number];
  /** The best of both runway ends and every way round. */
  static between(from: IsleId, to: IsleId) { const A = airfield(from), B = airfield(to), R = RUNWAY; let best: JetFlight | null = null, cost = Infinity; for (const d of [1, -1]) for (const e of [1, -1]) {
    const z0 = d > 0 ? R.z0 + 64 : R.z1 - 64, z1 = e > 0 ? 430 : -130, at = (f: typeof A, z: number) => outOf(f, R.x, z), up = at(A, z0 + d * 900), fix = at(B, z1 + e * 800), ha = A.yaw + (d > 0 ? 0 : Math.PI), hb = B.yaw + (e > 0 ? Math.PI : 0);
    for (const w of turns({ ...up, a: ha }, { ...fix, a: hb }, TIGHT)) { const c = new JetFlight([at(A, z0), ...w, at(B, z1 - e * DOWN)], [A.top + 0.05, B.top + 0.05]), k = c.length + c.strain * 200; if (k < cost) { cost = k; best = c; } } } return best!; }
  private constructor(way: V2[], ground: [number, number]) {
    super(way, 4); this.ground = ground; const L = this.length, T = (this.touch = L - DOWN), n = Math.ceil(L / 20), soft = (x: number, k: number) => (x <= 0 ? 0 : x < 240 ? (k * x * x) / 480 : k * (x - 120)), H = this.h; for (let i = 0; i <= n; i++) { const s = i * 20; H.push(Math.min(ground[0] + soft(s - 300, 0.17), ground[1] + soft(T - s, 0.1), LEVEL)); }
    const need: [number, number][] = []; for (let i = 0; i <= n; i++) { const s = i * 20; if (s < 700 || s > T - 700) continue; const p = this.at(s); let g = -99; for (const [x, z] of [[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40]]) g = Math.max(g, landAt(p.x + x, p.z + z)); if (g > -1) need.push([i, g + 50]); }
    for (let i = 0; i <= n; i++) { let m = H[i]; for (const [k, h] of need) m = Math.max(m, h - 2.6 * Math.abs(i - k)); const s = i * 20; if (s < 420 || s > T - 300) this.strain = Math.max(this.strain, m - H[i]); H[i] += (m - H[i]) * smooth(330, 760, s) * smooth(T - 200, T - 760, s); }
    for (let t = 0; t < 3; t++) { const q = [...H]; for (let i = 3; i < n - 3; i++) { const s = i * 20; if (s < 420 || s > T - 300) continue; H[i] = (q[i - 3] + q[i - 2] + q[i - 1] + q[i] + q[i + 1] + q[i + 2] + q[i + 3]) / 7; } }
  }
  height(s: number) { if (s <= 300) return this.ground[0]; if (s >= this.touch) return this.ground[1]; const k = clamp(s / 20, 0, this.h.length - 1.001), i = Math.floor(k); return lerp(this.h[i], this.h[i + 1], k - i); }
  /** The nose lifts for the climb, and again just before the wheels touch. */
  slope(s: number) { return Math.atan2(this.height(s + 12) - this.height(s - 12), 24) + 0.05 * smooth(240, 330, s) * smooth(1700, 1000, s) + 0.12 * smooth(this.touch - 260, this.touch - 40, s) * smooth(this.touch + 110, this.touch + 10, s); }
  bend(s: number) { return wrapAngle(this.yaw(s + 60, 30) - this.yaw(s - 60, 30)) / 120; }
}
