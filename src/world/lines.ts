import { dist2, lerp, type V2, type V3 } from '../core/math';
import { spline } from './roads';

/** A closed railway: evenly spaced points, stops along it, and a timetable that depends only on the clock. */
export interface Stop { name: string; /** Distance along the line. */ s: number; /** Which side the platform is on: 1 left of travel, -1 right. */ side: number }
export interface Line { id: string; pts: V3[]; step: number; len: number; stops: Stop[]; trains: number; cars: number; gap: number; top: number; /** Height of the carriage floor above the line. */ floor: number; /** How far out the stairs stand. */ stairs: number; mono: boolean }
export const DWELL = 11, ACC = 1.7;
export interface Where { s: number; /** Index of the stop it stands at, or -1. */ at: number; left: number; next: number }

export function pose(l: Line, s: number) {
  const n = l.pts.length, f = ((((s % l.len) + l.len) % l.len) / l.step), i = Math.floor(f) % n, u = f - Math.floor(f), P = (k: number) => l.pts[(i + k + n) % n], a = P(0), b = P(1), z = P(-1), c = P(2);
  const tx = lerp(b.x - z.x, c.x - a.x, u), ty = lerp(b.y - z.y, c.y - a.y, u), tz = lerp(b.z - z.z, c.z - a.z, u), L = Math.hypot(tx, tz) || 1;
  return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u), dx: tx / L, dz: tz / L, yaw: Math.atan2(tx, tz), pitch: -Math.atan2(ty, L) };
}
export type Pose = ReturnType<typeof pose>;
/** A point `a` along and `o` out from a pose, on the side where the platform is. */
export const beside = (p: Pose, side: number, a: number, o: number, y = 0): V3 => ({ x: p.x + p.dx * a + p.dz * side * o, y: p.y + y, z: p.z + p.dz * a - p.dx * side * o });

const legTime = (d: number, v: number) => (d > (v * v) / ACC ? d / v + v / ACC : 2 * Math.sqrt(d / ACC));
/** Distance covered after t seconds of a leg that starts and ends standing still. */
function covered(d: number, v: number, t: number) { const T = legTime(d, v), top = Math.min(v, Math.sqrt(d * ACC)), ta = top / ACC; if (t < ta) return (ACC * t * t) / 2; if (t > T - ta) return d - (ACC * (T - t) ** 2) / 2; return (top * ta) / 2 + top * (t - ta); }
const legs = (l: Line) => l.stops.map((q, i) => { const b = l.stops[(i + 1) % l.stops.length], d = (b.s - q.s + l.len) % l.len || l.len; return { d, t: legTime(d, l.top) + DWELL }; });
export const roundTrip = (l: Line) => legs(l).reduce((a, q) => a + q.t, 0);
export function whereIs(l: Line, train: number, time: number): Where {
  const g = legs(l), T = g.reduce((a, q) => a + q.t, 0); let t = (((time + (T * train) / l.trains) % T) + T) % T;
  for (let i = 0; i < g.length; i++) { if (t < g[i].t) { const next = (i + 1) % g.length; return t < DWELL ? { s: l.stops[i].s, at: i, left: DWELL - t, next } : { s: l.stops[i].s + covered(g[i].d, l.top, t - DWELL), at: -1, left: g[i].t - t, next }; } t -= g[i].t; }
  return { s: l.stops[0].s, at: 0, left: 0, next: 1 % g.length };
}
/** Seconds until the next train stands at a stop. */
export function wait(l: Line, stop: number, time: number) { const g = legs(l), T = g.reduce((a, q) => a + q.t, 0); let before = 0; for (let i = 0; i < stop; i++) before += g[i].t; let best = T; for (let k = 0; k < l.trains; k++) { const t = (((time + (T * k) / l.trains) % T) + T) % T, w = (((before - t) % T) + T) % T; if (w > T - DWELL) return 0; best = Math.min(best, w); } return best; }

const nearest = (pts: V3[], p: V2) => { let b = 0, d = Infinity; pts.forEach((q, i) => { const e = dist2(q.x, q.z, p.x, p.z); if (e < d) { d = e; b = i; } }); return b; };
type Setup = Omit<Line, 'pts' | 'step' | 'len' | 'stops'> & { stops: { name: string; at: V2; /** A point on the platform side. */ side: V2 }[] };
/** Lays a line through control points, high enough to clear the ground, and level at its stops. */
export function lay(ctrl: V2[], ground: (x: number, z: number) => number, clear: number, o: Setup): Line {
  const flat = spline(ctrl, true, 3), pts: V3[] = flat.map((p) => ({ x: p.x, y: 0, z: p.z })); if (dist2(pts[0].x, pts[0].z, pts[pts.length - 1].x, pts[pts.length - 1].z) < 1) pts.pop(); const n = pts.length; let len = 0; for (let i = 0; i < n; i++) len += dist2(pts[i].x, pts[i].z, pts[(i + 1) % n].x, pts[(i + 1) % n].z);
  const g = pts.map((p) => Math.max(0, ground(p.x, p.z))), W = (i: number, r: number) => { let m = -1e9; for (let k = -r; k <= r; k++) m = Math.max(m, g[(i + k + n) % n]); return m + clear; }, step = len / n, at = o.stops.map((q) => nearest(pts, q.at)), pin = new Map<number, number>();
  // The gentlest line that still clears everything: each point may only be a little lower than its neighbours.
  const ease = (v: number[]) => { const y = [...v], most = 0.12 * step; for (const d of [1, -1]) for (let k = 0; k < n * 2; k++) { const i = (((k * d) % n) + n) % n; y[i] = Math.max(y[i], y[(i - d + n) % n] - most); } return y; }, low = ease(g.map((_, i) => W(i, 2)));
  for (const i of at) { let y = 0; for (let k = -8; k <= 8; k++) y = Math.max(y, low[(i + k + n) % n]); for (let k = -8; k <= 8; k++) pin.set((i + k + n) % n, y); }
  let y = ease(low.map((v, i) => pin.get(i) ?? v)); for (let t = 0; t < 400; t++) y = y.map((v, i) => pin.get(i) ?? Math.max(low[i], (y[(i + n - 1) % n] + v * 2 + y[(i + 1) % n]) / 4)); pts.forEach((p, i) => (p.y = y[i]));
  const stops = o.stops.map((q, k) => { const i = at[k], p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], left = (b.z - a.z) * (q.side.x - p.x) - (b.x - a.x) * (q.side.z - p.z); return { name: q.name, s: i * step, side: left > 0 ? 1 : -1 }; });
  const order = stops.map((_, i) => i).sort((a, b) => stops[a].s - stops[b].s); return { ...o, pts, step, len, stops: order.map((i) => stops[i]) };
}
/** Where the stairs of a stop meet the ground, along and out from the stop. */
export function foot(l: Line, stop: Stop, ground: (x: number, z: number) => number) { const p = pose(l, stop.s); let a = 0, y = 0; for (let k = 0; k < 6; k++) { const q = beside(p, stop.side, a, l.stairs); y = ground(q.x, q.z); a = 10.6 - (p.y + l.floor - y) * 1.25; } return { ...beside(p, stop.side, a, l.stairs), y, a }; }

/** Raised railway above the streets of the industrial quarter. */
const R = 16, [X0, X1, Z0, Z1] = [500, 780, 200, 460];
function rect(): V2[] { const o: V2[] = [], line = (ax: number, az: number, bx: number, bz: number) => { const n = Math.round(dist2(ax, az, bx, bz) / 6); for (let i = 0; i < n; i++) o.push({ x: lerp(ax, bx, i / n), z: lerp(az, bz, i / n) }); }, arc = (x: number, z: number, from: number) => { for (let i = 0; i < 5; i++) { const a = from + (i / 5) * Math.PI / 2; o.push({ x: x + Math.cos(a) * R, z: z + Math.sin(a) * R }); } };
  line(X0 + R, Z0, X1 - R, Z0); arc(X1 - R, Z0 + R, -Math.PI / 2); line(X1, Z0 + R, X1, Z1 - R); arc(X1 - R, Z1 - R, 0); line(X1 - R, Z1, X0 + R, Z1); arc(X0 + R, Z1 - R, Math.PI / 2); line(X0, Z1 - R, X0, Z0 + R); arc(X0 + R, Z0 + R, Math.PI); return o; }
export const cityLine = (ground: (x: number, z: number) => number) => lay(rect(), ground, 9.4, { id: 'rail', trains: 2, cars: 3, gap: 10.4, top: 15, floor: 1.05, stairs: 9.8, mono: false, stops: [{ name: 'Foundry Street', at: { x: 570, z: 200 }, side: { x: 570, z: 180 } }, { name: 'Harbour Road', at: { x: 710, z: 460 }, side: { x: 710, z: 480 } }] });
/** Is this place under or beside the line? */
export const nearLine = (l: Line, x: number, z: number, d: number) => { for (let i = 0; i < l.pts.length; i += 2) if (Math.abs(l.pts[i].x - x) < d && Math.abs(l.pts[i].z - z) < d) return true; return false; };
