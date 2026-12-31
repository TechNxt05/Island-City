import { clamp, lerp, smooth } from '../core/math';

export type P2 = [number, number];
export type RGB1 = [number, number, number];
export interface Pad { x: number; z: number; r: number; h: number }
/** Still water above the sea: an ellipse with a soft, uneven edge. */
export interface Pond { x: number; z: number; rx: number; rz: number; y: number; deep: number }
export interface Spot { id: string; name: string; about: string; x: number; z: number; yaw: number; icon: string; color: string }
/** One of the far islands. Everything is measured from its centre. */
export interface Land {
  id: string; name: string; x: number; z: number; half: number; grid: number; /** How far out the sea around it can be crossed. */ reach: number; /** Half the width of its dry part. */ dry: number;
  ground(x: number, z: number): { h: number; s: number }; color(x: number, z: number, h: number, slope: number): RGB1; region(x: number, z: number): string; /** Level of still water here, or null. */ water(x: number, z: number): number | null; ponds: Pond[]; /** What carpets the ground here, see LEAF. */ grass(x: number, z: number, r: () => number): { cell: number; h: number } | null; spots: Spot[]; about: string;
}
export const mix = (a: RGB1, b: RGB1, t: number): RGB1 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const flatten = (pads: readonly Pad[], x: number, z: number, h: number, soft = 1.3) => { for (const p of pads) { const d = Math.hypot(x - p.x, z - p.z) - p.r; if (d < p.r * soft) h = lerp(p.h, h, smooth(0, p.r * soft, d)); } return h; };
/** A path of points every few metres whose height is eased, so nothing juts out. */
export class Way {
  p: { x: number; z: number; y: number }[] = []; private box: [number, number, number, number];
  constructor(l: P2[], n: number, ease: number, height: (x: number, z: number) => number, public half = 2.4) {
    const at = (i: number) => l[clamp(i, 0, l.length - 1)];
    for (let i = 0; i <= n; i++) { const f = (i / n) * (l.length - 1), k = Math.min(l.length - 2, Math.floor(f)), t = f - k, a = at(k - 1), b = at(k), c = at(k + 1), d = at(k + 2), q = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t), x = q(0), z = q(1); this.p.push({ x, z, y: height(x, z) }); }
    for (let s = 0; s < ease; s++) for (let i = 1; i < n; i++) this.p[i].y = (this.p[i - 1].y + this.p[i].y * 2 + this.p[i + 1].y) / 4;
    const X = this.p.map((q) => q.x), Z = this.p.map((q) => q.z); this.box = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)];
  }
  near(x: number, z: number, reach: number) {
    const B = this.box; if (x < B[0] - reach || x > B[1] + reach || z < B[2] - reach || z > B[3] + reach) return null; let b = reach, y = 0; const p = this.p;
    for (let i = 1; i < p.length; i++) { const a = p[i - 1], c = p[i]; if (Math.abs(x - a.x) > reach + 12 || Math.abs(z - a.z) > reach + 12) continue; const dx = c.x - a.x, dz = c.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t); if (d < b) { b = d; y = a.y + (c.y - a.y) * t; } }
    return b < reach ? { d: b, y } : null;
  }
}
/** Lays paths over the land. */
export const pave = (ways: readonly Way[], x: number, z: number, h: number, soft = 13) => { let s = 0; for (const w of ways) { const q = w.near(x, z, w.half + soft); if (q) { h = lerp(q.y, h, smooth(w.half + 0.6, w.half + soft, q.d)); if (q.d < w.half) s = 1; } } return { h, s }; };
/** First point below `level` when walking one way. */
export function shoreOf(height: (x: number, z: number) => number, x: number, z: number, dx: number, dz: number, level = 0.6) { for (let d = 0; d < 500; d += 2) if (height(x + dx * d, z + dz * d) < level) return { x: x + dx * d, z: z + dz * d }; return { x, z }; }
