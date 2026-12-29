export interface V3 { x: number; y: number; z: number }
export interface Q4 extends V3 { w: number }
export interface V2 { x: number; z: number }

export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Frame-rate independent approach factor. */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
export const wrapAngle = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
export const approach = (v: number, target: number, step: number) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));
export const dist2 = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
export const len3 = (v: V3) => Math.hypot(v.x, v.y, v.z);
export const dot3 = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;

/** Rotates v by unit quaternion q. */
export function rotate(q: Q4, v: V3): V3 {
  const tx = 2 * (q.y * v.z - q.z * v.y), ty = 2 * (q.z * v.x - q.x * v.z), tz = 2 * (q.x * v.y - q.y * v.x);
  return { x: v.x + q.w * tx + q.y * tz - q.z * ty, y: v.y + q.w * ty + q.z * tx - q.x * tz, z: v.z + q.w * tz + q.x * ty - q.y * tx };
}
export const yawQuat = (yaw: number): Q4 => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
/** Heading of a rotated +Z axis. Yaw 0 looks along +Z, positive yaw turns toward +X. */
export function yawOf(q: Q4) { const f = rotate(q, { x: 0, y: 0, z: 1 }); return Math.atan2(f.x, f.z); }

export type Rng = () => number;
export function rng(seed: number): Rng {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const pick = <T>(r: Rng, a: readonly T[]): T => a[Math.floor(r() * a.length)];

const hash = (x: number, z: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth value noise in 0..1. */
export function noise(x: number, z: number) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash(xi, zi), hash(xi + 1, zi), u), lerp(hash(xi, zi + 1), hash(xi + 1, zi + 1), u), v);
}
/** Worn ground: detail fades where the slope is already steep, which leaves sharp crests and smooth valleys. */
export function eroded(x: number, z: number, oct = 5) { let a = 0.5, s = 0, n = 0, gx = 0, gz = 0; for (let i = 0; i < oct; i++) { const v = noise(x, z); gx += (noise(x + 0.1, z) - v) * 10; gz += (noise(x, z + 0.1) - v) * 10; s += (a * v) / (1 + 0.8 * (gx * gx + gz * gz)); n += a; a *= 0.5; const t = 1.62 * x - 1.18 * z + 17.1; z = 1.18 * x + 1.62 * z + 9.7; x = t; } return s / n; }
export function fbm(x: number, z: number, oct = 4) { let a = 0.5, s = 0, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(x, z); n += a; a *= 0.5; x = x * 2.03 + 17.1; z = z * 2.03 + 9.7; } return s / n; }
