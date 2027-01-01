import { noise, rng, smooth } from '../core/math';
import { onBridge } from './bridge';
import { onSpan } from './crossings';
import { ALBA, ALBA_SIDE, AMBIENT, ISLET, JUMPS, LAKE, PADS, PEAK, PLACES, RUNWAY, TREASURE, VIEWS, brookAt, onDrive } from './layout';
import { onParade, roads } from './roads';
import { heightAt } from './terrain';

/** Where the villages, farms and fields of the countryside lie. Everything is worked out once from the land and the roads. */
export type Crop = 'wheat' | 'corn' | 'lavender' | 'rape' | 'plough' | 'pasture' | 'orchard' | 'vines';
/** A plot: middle, half sizes along its own axes, and its turn. The front (+z at yaw 0) faces the road. */
export interface Plot { x: number; z: number; hx: number; hz: number; yaw: number }
export interface Cottage extends Plot { y: number; low: number; /** From the front door to the road. */ path: number }
export interface Parcel extends Plot { crop: Crop; seed: number }
export interface Barn extends Plot { y: number; low: number; seed: number }
export interface Country { cottages: Cottage[]; parcels: Parcel[]; barns: Barn[] }

/** The seaside hotel and its pool garden. */
export const BEACH_HOTEL = { hotel: { x: -60, z: 694 }, ground: { x: -60, z: 706, hx: 40, hz: 26, yaw: 0 } as Plot };

const CROPS: Crop[] = ['wheat', 'lavender', 'corn', 'pasture', 'rape', 'vines', 'plough', 'orchard'];
/** Spots that jobs, races and people use, kept open. */
const KEEP: { x: number; z: number }[] = [...PLACES, ...JUMPS, ...TREASURE, ...AMBIENT, ...VIEWS, { x: 60, z: 752 }];

/** A point given in the plot's own axes. */
export const inPlot = (p: Plot, u: number, v: number) => { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); return { x: p.x + u * c + v * s, z: p.z + v * c - u * s }; };
/** Whether a point lies on a plot, or within `m` metres of it. */
export const covers = (p: Plot, x: number, z: number, m = 0) => { const dx = x - p.x, dz = z - p.z, c = Math.cos(p.yaw), s = Math.sin(p.yaw); return Math.abs(dx * c - dz * s) < p.hx + m && Math.abs(dx * s + dz * c) < p.hz + m; };

function open(x: number, z: number, m: number) {
  if (Math.sqrt(Math.sqrt(x ** 4 + z ** 4)) > 850 || onParade(x, z, m) || onBridge(x, z, m + 9) || onSpan(x, z, m + 9) || onDrive(x, z, m + 5)) return false;
  for (const p of PADS) if (Math.abs(x - p.x) < p.hx + 10 + m && Math.abs(z - p.z) < p.hz + 10 + m) return false;
  if (x < -480 && x > RUNWAY.x - 70 && z > -340 && z < 650) return false; // flight path
  if (Math.hypot(x - PEAK.x, z - PEAK.z) < PEAK.r * 1.12 || Math.hypot(x - ALBA.x, z - ALBA.z) < ALBA.r * 1.35 || ALBA_SIDE.some((p) => Math.hypot(x - p.x, z - p.z) < p.r * 1.2) || Math.hypot(x - LAKE.x, z - LAKE.z) < 110 || Math.hypot(x - ISLET.x, z - ISLET.z) < 150) return false;
  if ((brookAt(x, z)?.d ?? 99) < 14 + m || smooth(-300, -430, x) * smooth(-150, -300, z) > 0.4) return false;
  const h = heightAt(x, z); return h > 5.4 && h < 40;
}
/** All road points in squares, for quick distance checks. */
function roadMap() {
  const C = 32, cells = new Map<string, { x: number; z: number; w: number }[]>(); for (const r of roads) for (const p of r.pts) { const k = `${Math.floor(p.x / C)},${Math.floor(p.z / C)}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push({ x: p.x, z: p.z, w: r.width / 2 }); }
  /** Whether every road's edge is at least `m` away (up to 32 m). */
  return (x: number, z: number, m: number) => { const i = Math.floor(x / C), j = Math.floor(z / C); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of cells.get(`${i + a},${j + b}`) ?? []) if (Math.hypot(x - p.x, z - p.z) < p.w + m) return false; return true; };
}

let made: Country | null = null;
export function country(): Country {
  if (made) return made; const r = rng(4711), clear = roadMap(), cottages: Cottage[] = [], parcels: Parcel[] = [], barns: Barn[] = [], all: Plot[] = [BEACH_HOTEL.ground];
  /** Fits a plot onto the land, or says no. `fall` is the most its corners may differ in height. */
  const fit = (p: Plot, gap: number, road: number, fall: number, keep: number) => {
    let lo = 1e9, hi = -1e9; const n = Math.max(1, Math.ceil(p.hx / 9)), m = Math.max(1, Math.ceil(p.hz / 9));
    for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) { const q = inPlot(p, (i / n) * p.hx, (j / m) * p.hz); if (!open(q.x, q.z, gap) || !clear(q.x, q.z, road)) return null; const h = heightAt(q.x, q.z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    if (hi - lo > fall || KEEP.some((q) => covers(p, q.x, q.z, keep))) return null;
    for (const o of all) { if (Math.hypot(o.x - p.x, o.z - p.z) > Math.hypot(o.hx, o.hz) + Math.hypot(p.hx, p.hz) + gap) continue; for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) { const q = inPlot(p, (i / n) * p.hx, (j / m) * p.hz); if (covers(o, q.x, q.z, gap)) return null; } for (let i = -1; i <= 1; i += 0.5) for (let j = -1; j <= 1; j += 0.5) { const q = inPlot(o, i * o.hx, j * o.hz); if (covers(p, q.x, q.z, gap)) return null; } }
    return { lo, hi };
  };
  // Villages: two rows of houses on both sides of the country roads, thinning out between one village and the next.
  for (const row of [0, 1]) for (const rd of roads) {
    if (rd.kind === 'dirt' || /^[csi]\d\d>[csi]\d\d$/.test(rd.id)) continue;
    for (const side of [1, -1]) { let walked = 0, next = 14 + r() * 10; for (let i = 1; i < rd.pts.length; i++) {
      const a = rd.pts[i - 1], b = rd.pts[i], L = Math.hypot(b.x - a.x, b.z - a.z); walked += L; if (walked < next) continue; const dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, off = rd.width / 2 + 19 + row * 31 + r() * 3, x = b.x - dz * off * side, z = b.z + dx * off * side;
      if (noise(x / 120 + 7, z / 120 + 2) < 0.4 + row * 0.08) { next = walked + 12; continue; }
      const p: Plot = { x, z, hx: 11.5, hz: 13, yaw: Math.atan2(dz * side, -dx * side) }, f = fit(p, 1, row ? 8 : 4, 2.2, 14); if (!f) { next = walked + 8; continue; }
      const c = { ...p, y: f.hi + 0.1, low: f.lo - 0.6, path: off - rd.width / 2 }; cottages.push(c); all.push(c); next = walked + 25 + r() * 6;
    } }
  }
  // A barn and silo beside every second field, while there is still room.
  const farm = (from: number) => { for (let k = from; k < parcels.length; k += 2) { const f = parcels[k]; for (const [u, v] of [[f.hx + 14, 0], [-f.hx - 14, 0], [0, f.hz + 13], [0, -f.hz - 13], [f.hx + 14, 12], [-f.hx - 14, -12]]) { const m = inPlot(f, u, v), p: Plot = { ...m, hx: 11, hz: 9.5, yaw: f.yaw }, t = fit(p, 1, 6, 3, 14); if (!t) continue; const b = { ...p, y: t.hi + 0.05, low: t.lo - 0.6, seed: f.seed }; barns.push(b); all.push(b); break; } } };
  // Farmland: a patchwork of fields, each block of land turned its own way.
  for (const [tilt, w, d, ox] of [[0.16, 58, 44, 0], [0.16, 58, 44, 29], [-0.24, 46, 38, 21], [-0.24, 46, 38, 5], [0.52, 36, 28, 9], [0.02, 28, 26, 0], [0.02, 28, 26, 14]] as const) { const c = Math.cos(tilt), s = Math.sin(tilt), from = parcels.length; for (let i = -30; i <= 30; i++) for (let j = -30; j <= 30; j++) {
    const u = i * (w + 5) + ox, v = j * (d + 5) + ox, x = u * c + v * s, z = v * c - u * s; if (Math.abs(x) > 830 || Math.abs(z) > 700 || noise(x / 210 + 31, z / 210 + 4) < 0.27) continue;
    const p: Plot = { x, z, hx: w / 2, hz: d / 2, yaw: tilt }; if (!fit(p, 1.5, 5, 13, 10)) continue; const seed = Math.abs(i * 31 + j * 17 + w), q = { ...p, crop: CROPS[(parcels.length * 5 + Math.floor(r() * 3)) % CROPS.length], seed }; parcels.push(q); all.push(q);
  } if (w > 40) farm(from); }
  made = { cottages, parcels, barns }; index(all); return made;
}
const C = 64, near = new Map<string, Plot[]>();
function index(all: Plot[]) { near.clear(); for (const p of all) { const R = Math.hypot(p.hx, p.hz) + 8; for (let i = Math.floor((p.x - R) / C); i <= Math.floor((p.x + R) / C); i++) for (let j = Math.floor((p.z - R) / C); j <= Math.floor((p.z + R) / C); j++) { const k = `${i},${j}`; (near.get(k) ?? near.set(k, []).get(k)!).push(p); } } }
/** The plot at a place, if any (m up to 8). */
export function plotAt(x: number, z: number, m = 0): Plot | null { country(); for (const p of near.get(`${Math.floor(x / C)},${Math.floor(z / C)}`) ?? []) if (covers(p, x, z, m)) return p; return null; }
