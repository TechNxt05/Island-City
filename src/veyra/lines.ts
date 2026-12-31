import { CAR, LEDGE, STATION, veyHeight } from './plan';
type P3 = [number, number, number];
const seg = (x: number, z: number, a: P3, b: P3) => { const dx = b[0] - a[0], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t); };
const base: P3 = [CAR[0], 0, CAR[1]], top: P3 = [CAR[2], STATION.h + 5, CAR[3]]; base[1] = veyHeight(base[0], base[2]) + 5;
/** The cable car from the village up to the station. */
export const CABLE = { base, top, yaw: Math.atan2(top[0] - base[0], top[2] - base[2]), near: (x: number, z: number) => seg(x, z, base, top) };
/** A point of the cable, 0 in the village and 1 at the station. It hangs a little. */
export const cableY = (u: number): P3 => [base[0] + (top[0] - base[0]) * u, base[1] + (top[1] - base[1]) * u - Math.sin(u * Math.PI) * 3, base[2] + (top[2] - base[2]) * u];
const za: P3 = [LEDGE.x - 5, LEDGE.h + 4.6, LEDGE.z + 7], zb: P3 = [128, 0, 352]; zb[1] = veyHeight(zb[0], zb[2]) + 3;
/** The zip line from Fern Ledge down to Pearl Sands. */
export const ZIP = { top: za, end: zb, at: (u: number): P3 => [za[0] + (zb[0] - za[0]) * u, za[1] + (zb[1] - za[1]) * u - Math.sin(u * Math.PI) * 7, za[2] + (zb[2] - za[2]) * u], near: (x: number, z: number) => seg(x, z, za, zb) };
