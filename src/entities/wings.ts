import type { Geo, RGB } from '../gfx/geo';
import { PAINT } from '../gfx/geo';
import { part } from '../gfx/models';

/** Rear spoilers. The first is no spoiler. */
export const WINGS = ['None', 'Lip spoiler', 'Street wing', 'Race wing'] as const;
const FITS = new Set(['auto/saloon', 'auto/estate', 'auto/hatch', 'auto/sports', 'auto/muscle', 'auto/gtr', 'auto/hyper', 'auto/classic', 'auto/limo']);
export const takesWing = (model?: string) => !!model && FITS.has(model);
const CARBON: RGB = [30, 31, 34];
/** Finds the top edge of the tail: how high the bodywork is at each step forward from the bumper, its width and its colour. */
function tail(model: string) {
  const p = part(model, 'body'), n = p.pos.length / 3, z0 = p.min[2], top = new Float32Array(16).fill(-1), seen = new Map<string, number>(); let wide = 0;
  for (let i = 0; i < n; i++) { const x = Math.abs(p.pos[i * 3]), y = p.pos[i * 3 + 1], z = p.pos[i * 3 + 2], k = Math.floor((z - z0) / 0.06); if (p.col[i * 4 + 3] === PAINT && i % 7 === 0) { const c = `${p.col[i * 4]},${p.col[i * 4 + 1]},${p.col[i * 4 + 2]}`; seen.set(c, (seen.get(c) ?? 0) + 1); } if (k < 0 || k > 15) continue; if (x < 0.42) top[k] = Math.max(top[k], y); }
  let edge = 1; for (let k = 1; k < 15; k++) { top[k] = Math.max(top[k], top[k - 1]); } const high = top[12]; while (edge < 11 && top[edge] < high - 0.09) edge++; const y = top[edge], z = z0 + edge * 0.06 + 0.03;
  for (let i = 0; i < n; i++) if (Math.abs(p.pos[i * 3 + 2] - z) < 0.15 && p.pos[i * 3 + 1] > y - 0.14) wide = Math.max(wide, Math.abs(p.pos[i * 3])); let col: RGB = [200, 200, 200], best = 0; for (const [c, k] of seen) if (k > best) { best = k; col = c.split(',').map(Number) as unknown as RGB; } return { y, z, wide: Math.min(0.95, Math.max(0.5, wide)), col, at: (d: number) => top[Math.min(15, Math.max(0, edge + Math.round(d / 0.06)))] };
}
const cache = new Map<string, ReturnType<typeof tail>>();
/** Draws a spoiler for one model, in the car's own space. */
export function wing(g: Geo, model: string, kind: number) {
  let t = cache.get(model); if (!t) cache.set(model, (t = tail(model))); const { y, z, wide, col } = t, tilt = (a: number) => ({ x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) });
  /** Aerofoil: a thick rounded front edge and a thin tail, built from flat strips. */
  const foil = (cy: number, cz: number, w: number, chord: number, a: number, c: RGB, flag = 255) => { const S = [[0.5, 0], [0.42, 0.055], [0.2, 0.085], [-0.15, 0.07], [-0.5, 0.012], [-0.5, -0.004], [-0.1, -0.02], [0.3, -0.035], [0.46, -0.025]].map(([u, v]) => ({ z: cz + (u * Math.cos(a) - v * Math.sin(a)) * chord, y: cy + (u * Math.sin(a) + v * Math.cos(a)) * chord })), n = S.length; for (let i = 0; i < n; i++) { const p = S[i], q = S[(i + 1) % n]; g.quad({ x: -w, ...p }, { x: w, ...p }, { x: w, ...q }, { x: -w, ...q }, c, flag); } for (const s of [-1, 1]) for (let i = 1; i < n - 2; i += 2) { const v = [S[0], S[i], S[i + 1], S[Math.min(n - 1, i + 2)]].map((q) => ({ x: s * w, ...q })); if (s > 0) g.quad(v[3], v[2], v[1], v[0], c, flag); else g.quad(v[0], v[1], v[2], v[3], c, flag); } };
  if (kind === 1) { foil(y + 0.035, z + 0.02, wide * 0.82, 0.24, -0.32, col, PAINT); return; }
  if (kind === 2) { const h = 0.17; foil(y + h, z + 0.05, wide * 0.86, 0.27, -0.16, col, PAINT); for (const s of [-1, 1]) g.box(s * wide * 0.66, (y + h + t.at(0.1)) / 2 - 0.02, z + 0.08, 0.02, h / 2 + 0.04, 0.075, col, { flag: PAINT, taper: 0.8 }); g.box(0, y + h + 0.012, z - 0.085, 0.26, 0.012, 0.008, [150, 20, 16]); return; }
  const h = 0.34; foil(y + h, z - 0.02, 0.88, 0.32, -0.2, CARBON); foil(y + h + 0.075, z - 0.17, 0.88, 0.13, -0.62, CARBON); for (const s of [-1, 1]) { g.box(s * 0.89, y + h + 0.01, z - 0.05, 0.009, 0.115, 0.21, col, { flag: PAINT }); g.box(s * 0.42, (y + h + t.at(0.14)) / 2 - 0.03, z + 0.06, 0.011, h / 2 + 0.02, 0.07, CARBON, { q: tilt(0.18) }); g.box(s * 0.42, t.at(0.14) + 0.004, z + 0.09, 0.05, 0.008, 0.1, [70, 72, 76]); }
}
