import type { V2 } from '../core/math';
/** The cruise ship lies at the end of the marina with its bow to the open sea. Along the ship, u grows towards the bow; v grows to port, the pier side. */
export const SHIP = { x: -330, z: 972.5, len: 85, half: 13, deck: 5.2, top: 9, name: 'Aurelia' };
/** A place on the ship in the world. */
export const aboard = (u: number, v: number) => ({ x: SHIP.x - u, z: SHIP.z - v });
export const local = (x: number, z: number) => ({ u: SHIP.x - x, v: SHIP.z - z });
/** Half the width of the hull at a place along it. */
export function beam(u: number): number { if (u > 38) { const k = (u - 38) / (SHIP.len - 38); return SHIP.half * Math.sqrt(Math.max(0, 1 - k ** 2.1)); } if (u < -70) { const k = (-70 - u) / 15; return SHIP.half * (1 - 0.3 * k * k); } return SHIP.half; }
export const onShip = (x: number, z: number) => { const q = local(x, z); return Math.abs(q.u) < SHIP.len && Math.abs(q.v) < beam(q.u); };
export const near = (x: number, z: number, r: number) => { const q = local(x, z); return Math.hypot(Math.max(0, Math.abs(q.u) - SHIP.len), Math.max(0, Math.abs(q.v) - SHIP.half)) < r; };
/** The pool stands on the top deck, with steps up to its rim. */
export const SHIP_POOL = { u: 12, v: 0, hu: 8, hv: 4, top: SHIP.top + 1.76 };
/** Rooms on the main deck, as [from, to] along the ship. */
export const ROOM = { cabins: [-58, -10] as const, lobby: [-10, 10] as const, lounge: [10, 44] as const, wide: 9, cabin: 8 };
export interface Cabin { u: number; side: 1 | -1; i: number }
export const CABINS: Cabin[] = Array.from({ length: 12 }, (_, i) => ({ u: ROOM.cabins[0] + 4 + Math.floor(i / 2) * ROOM.cabin, side: i % 2 ? -1 : 1, i }));
export const GANGWAY: V2 = { x: SHIP.x, z: 953 };
/** More to do on board, as places along and across the ship. */
export const TUB = { u: -9.5, v: -8 }, GOLF = { u: -18.5, v: -7 }, BOARD = { u: -14, v: 6.8 }, CASINO = { u: -70 };
/** Binoculars on posts by the rail. */
export const GLASSES = [{ u: 33, v: 10.9, top: true }, { u: 33, v: -10.9, top: true }, { u: -4, v: 10.9, top: true }, { u: 72, v: 0, top: false }];
