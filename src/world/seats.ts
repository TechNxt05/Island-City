import type { Line } from './lines';

/** Places inside a carriage and the ways in and out. Pure sums, tested without a browser. */
export interface Spot { /** To the left of the direction of travel, along the carriage, and the way they face, all in the carriage's own directions. */ x: number; z: number; yaw: number; sit: boolean }
const HALF = Math.PI / 2;
export function spots(mono: boolean): Spot[] {
  const x = (mono ? 1.25 : 1.4) - 0.5, o: Spot[] = []; for (const k of [1, -1]) for (const z of [-4.32, -3.68, -1.15, -0.4, 0.4, 1.15, 3.68, 4.32]) if (k < 0 || z !== 0.4) /* the player stands there */ o.push({ x: k * x, z, yaw: -k * HALF, sit: true });
  for (const [px, z, yaw] of [[0.14, -1.6, 0.4], [-0.14, 1.6, 2.6], [-0.12, -2.95, -0.5], [0.12, 2.95, 3.6]]) o.push({ x: px, z, yaw, sit: false }); return o;
}
export interface Mark { /** Along the platform and out from the line, at a stop. */ a: number; o: number; /** Height above the platform; below it on the stairs. */ y: number }
/** Middle of a carriage along the platform when the train stands at a stop. */
export const offset = (l: Line, car: number) => -(car - (l.cars - 1) / 2) * l.gap;
export const edge = (l: Line) => (l.mono ? 1.55 : 1.6);
/** From a place in the carriage out to the platform. */
export function out(l: Line, car: number, side: number, s: Spot, lane: number): Mark[] { const c = offset(l, car), door = s.z < 0 ? -2.5 : 2.5; return [{ a: c + s.z, o: s.x * side, y: 0 }, { a: c + s.z, o: 0.05, y: 0 }, { a: c + door, o: 0.05, y: 0 }, { a: c + door, o: edge(l) + 1.2 + lane, y: 0 }]; }
/** From the platform down to the street. `foot` is where the stairs end, along the platform, and how far below it. */
export function down(l: Line, foot: { a: number; drop: number }, lane: number): Mark[] { return [{ a: 12.6, o: edge(l) + 1.2 + lane, y: 0 }, { a: 12.6, o: l.stairs + lane * 0.6, y: 0 }, { a: 10.6, o: l.stairs + lane * 0.6, y: 0 }, { a: foot.a, o: l.stairs + lane * 0.6, y: -foot.drop }, { a: foot.a - 2.2, o: l.stairs + lane * 0.6, y: -foot.drop }]; }
/** Moves along a row of marks. Returns true at the end. */
export function follow(p: Mark & { i: number }, way: Mark[], step: number) {
  while (p.i < way.length) { const q = way[p.i], d = Math.hypot(q.a - p.a, q.o - p.o); if (d > step) { const k = step / d; p.a += (q.a - p.a) * k; p.o += (q.o - p.o) * k; p.y += (q.y - p.y) * k; return false; } p.a = q.a; p.o = q.o; p.y = q.y; step -= d; p.i++; } return true;
}
