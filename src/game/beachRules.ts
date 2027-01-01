import type { V3 } from '../core/math';

/** What goes on along a beach, and where. No engine code, so it can be tested alone. */
export type BeachKind = 'volley' | 'football' | 'cricket' | 'frisbee' | 'sun' | 'castle' | 'swim' | 'float' | 'lounge';
/** A place for something: its middle, and the way down to the sea. */
export interface Site { kind: BeachKind; x: number; z: number; yaw: number; key: string; /** A net is already standing. */ net?: boolean; n?: number }
/** Half the room each needs along the shore and towards the sea, and how many take part. */
export const ROOM: Record<BeachKind, [number, number, number]> = { football: [11, 6.5, 6], cricket: [13, 5.5, 6], volley: [8, 5, 4], frisbee: [7, 2.5, 2], sun: [3.4, 3, 3], castle: [2, 2, 2], swim: [7, 5, 2], float: [3, 3, 1], lounge: [1.6, 1.4, 2] };
export const CELL = 27;
/** The same number for the same square, always. */
export const dice = (i: number, j: number, k = 0) => { let h = (i * 374761393 + j * 668265263 + k * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** What is tried in a square, in order, until something has room. Some squares stay empty, as they would. */
export function wishes(i: number, j: number): BeachKind[] { const r = dice(i, j); if (r < 0.12) return []; const games: BeachKind[] = ['cricket', 'football', 'volley'], g = Math.floor(dice(i, j, 1) * 3), turn: BeachKind[] = [...games.slice(g), ...games.slice(0, g), ...(dice(i, j, 4) < 0.3 ? ['frisbee' as const] : [])]; return r < 0.62 ? [...turn, 'sun', 'castle'] : r < 0.86 ? ['sun', 'castle'] : ['castle', 'sun']; }
/** A thing in the air: `k` runs from 0 to 1, and `h` is how high it rises above the straight line. */
export const lob = (a: V3, b: V3, h: number, k: number): V3 => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k + 4 * h * k * (1 - k), z: a.z + (b.z - a.z) * k });
/** Volleyball: who may touch it next. Three touches at most on one side, and nobody twice running. */
export function nextTouch(side: number[], last: number, touches: number, r: number): { to: number; over: boolean } { const s = side[last], over = touches >= 3 || (touches === 2 && r < 0.45) || (touches === 1 && r < 0.12), l = side.map((q, i) => ({ q, i })).filter(({ q, i }) => (over ? q !== s : q === s && i !== last)); if (!l.length) { const o = side.findIndex((q) => q !== s); return { to: o, over: true }; } return { to: l[Math.floor(r * 7919) % l.length].i, over }; }
/** One ball of beach cricket, in seconds: run up, let go, reach the bat, fielded, thrown back. */
export const OVER = { run: 1.5, air: 0.85, hit: 1.5, pick: 0.7, back: 1.25, rest: 1.6 };
/** Where a stroke sends the ball, along the shore and towards the sea from the batter, who faces the bowler up the shore. */
export function smack(r1: number, r2: number): { a: number; b: number; h: number } { const w = (r1 - 0.5) * 2.1, d = 7 + r2 * 9; return { a: -Math.cos(w) * d, b: Math.sin(w) * Math.min(d, 6.5), h: 0.8 + r2 * 3.4 }; }
/** What a run of returns earns. */
export const streak = (n: number) => (n === 5 ? 'Five in a row!' : n === 10 ? 'Ten in a row! They want you on the team' : n === 20 ? 'Twenty! The whole beach is watching' : n > 20 && n % 10 === 0 ? `${n} in a row!` : '');
