import type { Physics } from '../physics/physics';
import { download } from '../core/download';

/* Shapes for things that are drawn outdoors but were not solid, worked out by tools/bake-solids.mjs. Kept as whole numbers of 5 cm from the middle of each area. */
export const AREAS: Record<string, { x: number; z: number }> = { main: { x: 0, z: 0 }, hal: { x: -40, z: 1620 }, vey: { x: 1840, z: -250 }, syl: { x: 0, z: 0 }, lan: { x: 0, z: 0 }, mir: { x: 0, z: 0 } };
const N = 20;
/** Six numbers a shape: middle and half size, in metres. */
export function pack(list: number[], at: { x: number; z: number }) { const o = new Int16Array(list.length); for (let i = 0; i < list.length; i += 6) { o[i] = Math.round((list[i] - at.x) * N); o[i + 1] = Math.round(list[i + 1] * N); o[i + 2] = Math.round((list[i + 2] - at.z) * N); for (const k of [3, 4, 5]) o[i + k] = Math.max(1, Math.round(list[i + k] * N * 2)); } return o; }
export function unpack(o: Int16Array, at: { x: number; z: number }) { const l: number[] = []; for (let i = 0; i < o.length; i += 6) l.push(o[i] / N + at.x, o[i + 1] / N, o[i + 2] / N + at.z, o[i + 3] / N / 2, o[i + 4] / N / 2, o[i + 5] / N / 2); return l; }
/** Fetches the shapes of an area and puts them in place a few at a time, so play stays smooth. */
export async function solidify(phys: Physics, area: string, at = AREAS[area]) {
  const l = unpack(new Int16Array(await download(`solids-${area}.bin`)), at); for (let i = 0; i < l.length; i += 6) { phys.box(l[i], l[i + 1], l[i + 2], l[i + 3], l[i + 4], l[i + 5], 0, 0.3); if (i % 900 === 894) await new Promise((r) => setTimeout(r, 16)); } return l.length / 6;
}
