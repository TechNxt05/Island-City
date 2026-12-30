import { SURF } from '../gfx/surface';
import { hex, type Geo, type RGB } from '../gfx/geo';
import type { Q4, V3 } from '../core/math';

/** Things worn or ridden in the adventure sports, built from simple shapes. */
const v = (x: number, y: number, z: number): V3 => ({ x, y, z });
const along = (a: V3, b: V3): Q4 => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, L = Math.hypot(x, y, z) || 1, q = { x: z / L, y: 0, z: -x / L, w: 1 + y / L }, n = Math.hypot(q.x, q.z, q.w) || 1; return { x: q.x / n, y: 0, z: q.z / n, w: q.w / n }; };
/** A thin rod between two points. */
export function rod(g: Geo, a: V3, b: V3, r: number, col: RGB, seg = 4) { g.cyl(a.x, a.y, a.z, r, r, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), col, { seg, q: along(a, b), caps: false }); }
/** A flat piece whose front looks away from `from`. */
function plate(g: Geo, a: V3, b: V3, c: V3, d: V3, from: V3, col: RGB) { const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, wx = d.x - a.x, wy = d.y - a.y, wz = d.z - a.z, n = (uy * wz - uz * wy) * ((a.x + c.x) / 2 - from.x) + (uz * wx - ux * wz) * ((a.y + c.y) / 2 - from.y) + (ux * wy - uy * wx) * ((a.z + c.z) / 2 - from.z); if (n >= 0) g.quad(a, b, c, d, col); else g.quad(a, d, c, b, col); }

export interface WingShape { span: number; chord: number; cells: number; /** Angle the wing bends through to each side. */ arc: number; high: number; tip: number; cols: RGB[]; stripe: RGB }
export const CHUTE: WingShape = { span: 8.2, chord: 2.7, cells: 9, arc: 0.6, high: 6.1, tip: 0.94, cols: ['#ff6a3d', '#faf6ec', '#ff6a3d', '#1d2b4f'].map(hex), stripe: hex('#ffc94d') };
export const GLIDER: WingShape = { span: 12.4, chord: 2.75, cells: 26, arc: 0.92, high: 7.6, tip: 0.3, cols: ['#12a5b8', '#12a5b8', '#0f7fa8', '#0f7fa8'].map(hex), stripe: hex('#ffd36b') };
/** An inflated wing with its lines, hanging from the harness at the origin. */
export function wingModel(g: Geo, w: WingShape) {
  const R = w.span / 2 / w.arc, N = w.cells * 2, P = 7, LINE: RGB = [225, 225, 230], ring = (i: number) => {
    const t = (i / N) * 2 - 1, a = t * w.arc, puff = i % 2 ? 0.045 : 0, c = w.chord * (w.tip + (1 - w.tip) * Math.sqrt(Math.max(0, 1 - t * t * 0.98))), up = v(Math.sin(a), Math.cos(a), 0), mid = v(Math.sin(a) * R, w.high - R * (1 - Math.cos(a)), (1 - Math.sqrt(1 - t * t * 0.9)) * -w.chord * 0.25), pt = (k: number, e: number) => v(mid.x + up.x * e, mid.y + up.y * e, mid.z + (0.42 - k) * c);
    return { mid, top: Array.from({ length: P }, (_, j) => { const k = j / (P - 1); return pt(k, (0.62 * Math.sqrt(k + 0.02) * (1 - k) * 0.42 + puff * (1 - k * 0.7)) * c); }), low: Array.from({ length: P }, (_, j) => { const k = j / (P - 1); return pt(k, -(0.02 + puff * 0.5 * (1 - k)) * c * (1 - k)); }), hang: [0.12, 0.42, 0.74].map((k) => pt(k, -0.02 * c)) };
  }, S = Array.from({ length: N + 1 }, (_, i) => ring(i));
  for (let i = 0; i < N; i++) { const a = S[i], b = S[i + 1], cell = i >> 1, col = w.cols[Math.min(cell, w.cells - 1 - cell) % w.cols.length], in_ = v((a.mid.x + b.mid.x) / 2, (a.mid.y + b.mid.y) / 2 + 0.05 * w.chord, a.mid.z); for (let j = 0; j < P - 1; j++) { plate(g, a.top[j], a.top[j + 1], b.top[j + 1], b.top[j], in_, j === 1 || j === 4 ? w.stripe : col); plate(g, a.low[j], b.low[j], b.low[j + 1], a.low[j + 1], in_, col); } plate(g, a.top[0], b.top[0], b.low[0], a.low[0], v(in_.x, in_.y, in_.z - 9), [30, 30, 36]); }
  const step = w.cells > 12 ? 4 : 2; for (let i = 0; i <= N; i += step) { const s = Math.sign(S[i].mid.x) || (i % 4 ? 1 : -1); S[i].hang.forEach((h, k) => rod(g, v(s * 0.23, 0.18, 0.07 - k * 0.07), h, 0.009, LINE, 3)); }
  for (const s of [-1, 1]) { rod(g, v(s * 0.2, -0.05, 0), v(s * 0.23, 0.2, 0), 0.02, [40, 40, 46]); rod(g, v(s * 0.3, 0.42, 0.06), v(s * 0.23, 0.3, -0.05), 0.012, w.stripe); }
}
/** The seat a paraglider pilot sits in, measured from the harness. */
export function seat(g: Geo) { const C: RGB = [34, 38, 48]; g.box(0, -0.52, 0.02, 0.21, 0.06, 0.24, C); g.box(0, -0.26, -0.24, 0.2, 0.3, 0.1, C, { taper: 0.8 }); g.box(0, -0.26, -0.35, 0.15, 0.2, 0.03, hex('#12a5b8')); for (const s of [-1, 1]) g.box(s * 0.2, -0.3, -0.04, 0.02, 0.24, 0.06, C); }
export function pack(g: Geo) { g.box(0, 0.02, -0.2, 0.17, 0.25, 0.09, hex('#1d2b4f'), { taper: 0.86 }); g.box(0, 0.08, -0.295, 0.1, 0.1, 0.01, hex('#ff6a3d')); }
export function helmet(g: Geo, c: RGB) { g.ball(0, 0.135, 0.005, 0.122, 0.135, 0.142, c, { seg: 14 }); g.box(0, 0.115, 0.125, 0.09, 0.035, 0.025, [24, 26, 32]); }
export function board(g: Geo) {
  const N = 18, L = 0.98, W = 0.265, at = (i: number) => { const t = (i / N) * 2 - 1, w = W * Math.pow(Math.max(0, 1 - Math.abs(t) ** 2.3), 0.62) * (1 - 0.08 * t), y = 0.16 * Math.max(0, t) ** 3 + 0.03 * Math.max(0, -t) ** 2; return { z: t * L, w, y, h: 0.034 * (1 - Math.abs(t) ** 3 * 0.75) }; };
  for (let i = 0; i < N; i++) { const a = at(i), b = at(i + 1), c: RGB = i === 4 || i === 5 || i === 12 ? hex('#ff6a3d') : i === 6 ? hex('#ffc94d') : [250, 247, 238], low = v(0, (a.y + b.y) / 2, (a.z + b.z) / 2); for (const [p, q, k, l] of [[-1, -0.55, 0, 1], [-0.55, 0.55, 1, 1], [0.55, 1, 1, 0]]) plate(g, v(a.w * p, a.y + a.h * k, a.z), v(b.w * p, b.y + b.h * k, b.z), v(b.w * q, b.y + b.h * l, b.z), v(a.w * q, a.y + a.h * l, a.z), v(low.x, low.y - 0.5, low.z), c); plate(g, v(-a.w, a.y, a.z), v(-b.w, b.y, b.z), v(b.w, b.y, b.z), v(a.w, a.y, a.z), v(0, low.y + 0.5, low.z), [236, 232, 220]); }
  g.box(0, 0.035, 0, 0.006, 0.002, 0.86, [170, 130, 84]); for (const [x, z] of [[0, -0.84], [-0.13, -0.66], [0.13, -0.66]]) g.box(x, -0.06, z, 0.005, 0.07, 0.05, [30, 34, 44], { taper: 0.55 });
}
export function tank(g: Geo) { const Y = hex('#ffc94d'); g.cyl(0, -0.3, -0.24, 0.085, 0.085, 0.46, Y, { seg: 14 }); g.ball(0, 0.16, -0.24, 0.085, 0.07, 0.085, Y, { seg: 12 }); g.cyl(0, 0.2, -0.24, 0.028, 0.028, 0.08, [190, 195, 202], { seg: 8 }); g.box(0, 0.0, -0.15, 0.17, 0.25, 0.035, [28, 32, 40]); for (const s of [-1, 1]) { g.box(s * 0.115, 0.02, 0.0, 0.026, 0.23, 0.155, [28, 32, 40]); rod(g, v(0, 0.24, -0.24), v(s * 0.16, 0.24, -0.02), 0.012, [22, 24, 28]); } }
export function mask(g: Geo) { g.box(0, 0.125, 0.118, 0.078, 0.042, 0.024, [26, 30, 38]); g.box(0, 0.127, 0.144, 0.066, 0.031, 0.003, [96, 170, 200]); g.box(0, 0.05, 0.125, 0.026, 0.02, 0.028, [26, 30, 38]); g.box(0.125, 0.16, 0.02, 0.01, 0.16, 0.012, hex('#ffc94d')); }
export function fin(g: Geo) { const C: RGB = [232, 178, 60], K: RGB = [28, 32, 40]; g.box(0, -0.03, 0.035, 0.062, 0.062, 0.175, K); const s = [[0.15, 0.052, 0.016], [0.34, 0.078, 0.01], [0.56, 0.098, 0.005]]; for (let i = 0; i < 2; i++) { const [z, w, h] = s[i], [y, u, k] = s[i + 1]; for (const q of [1, -1]) plate(g, v(-w, -0.05 + h * q, z), v(-u, -0.05 + k * q, y), v(u, -0.05 + k * q, y), v(w, -0.05 + h * q, z), v(0, -0.05 - q, z), C); for (const q of [-1, 1]) rod(g, v(w * q, -0.05, z), v(u * q, -0.05, y), 0.011, K, 5); } }
/** Red and white rings on the ground to land in. */
export function target(g: Geo) { [[10, 0.02, '#f4f1e8'], [7.5, 0.04, '#e0453a'], [5, 0.06, '#f4f1e8'], [2, 0.08, '#e0453a']].forEach(([r, y, c]) => g.cyl(0, y as number, 0, r as number, r as number, 0.03, hex(c as string), { seg: 40 })); }
export function buoy(g: Geo, c: RGB) { g.cyl(0, -0.5, 0, 0.62, 0.62, 0.9, c, { seg: 14 }); g.cyl(0, 0.4, 0, 0.62, 0.12, 1.9, c, { seg: 14 }); g.cyl(0, 1.0, 0, 0.45, 0.36, 0.34, [248, 246, 240], { seg: 14 }); g.ball(0, 2.38, 0, 0.13, 0.13, 0.13, [255, 238, 190], { seg: 8, flag: 252 }); }
/** A floating ramp rising towards +z. */
export function ramp(g: Geo, hx: number, len: number, up: number) { const a = v(-hx, -0.5, -len), b = v(hx, -0.5, -len), c = v(hx, up, len), d = v(-hx, up, len), W: RGB = [244, 242, 236], O = hex('#ff6a3d'); for (let i = 0; i < 6; i++) { const k = (n: number, s: number) => v(s * hx, -0.5 + ((up + 0.5) * n) / 6, -len + (2 * len * n) / 6); plate(g, k(i, -1), k(i + 1, -1), k(i + 1, 1), k(i, 1), v(0, -99, 0), i % 2 ? O : W); } plate(g, v(-hx, -0.6, len), v(hx, -0.6, len), c, d, v(0, 0, 0), O); for (const [p, q, s] of [[a, d, -1], [b, c, 1]] as const) plate(g, p, v(p.x, -0.6, len), q, q, v(-s * 9 + p.x, 0, 0), [40, 60, 90]); }
/** A closed motorcycle helmet: shell, dark visor, chin guard and a stripe. It covers the whole head. */
export function fullHelmet(g: Geo, c: RGB) {
  const dark: RGB = [18, 20, 26], lit: RGB = c[0] + c[1] + c[2] > 380 ? [40, 44, 54] : [226, 228, 230]; g.surf = SURF.smooth;
  g.ball(0, 0.1, 0.005, 0.138, 0.158, 0.162, c, { seg: 18 }); g.ball(0, 0.025, 0.05, 0.112, 0.082, 0.135, c, { seg: 14 }); g.ball(0, 0.092, 0.03, 0.13, 0.052, 0.153, dark, { seg: 18 }); g.ball(0, 0.118, 0, 0.03, 0.148, 0.164, lit, { seg: 12 }); g.ball(0, 0.02, 0.176, 0.035, 0.012, 0.012, dark, { seg: 8 }); g.surf = 0;
}
