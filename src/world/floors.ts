import type { Statics } from './statics';
import { VILLA_LIST, type Villa } from './villas';
import { GRAND } from './grandRooms';
import { STEP, solidsOf } from './decorGeo';
import { STAIR, minus, type Rect } from './villaKit';
import type { Extra, Room } from './interiors';

/** Buildings with several storeys, stacked one above the other and joined by stairs and a lift. */
export { STEP };
export const BASE = 60;
export interface Floor { name: string; about: string; mood?: [number, number, number, number] }
type Spot = Room['spots'][number];
const HX = 14, HZ = 10;
const spot = (bx: number, f: number, x: number, z: number, id: string, text: string): Spot => ({ x: bx + x, z, id, text, f });
function tall(id: string, bx: number, floors: Floor[], spots: Spot[], people: Extra[]): Room { return { id, x: bx, y: BASE, z: 0, hx: HX, hz: HZ, h: 1.8, exit: { x: bx, z: 9 }, floors, people, spots: [...spots, ...floors.map((_, f) => spot(bx, f, -8.6, -8.3, 'floors', 'Call the lift'))] }; }

/** Everything with storeys: the villas, and the four big buildings of the city. */
export const STOREYED: Villa[] = [...GRAND, ...VILLA_LIST];
export const TALL: Record<string, Room> = Object.fromEntries(STOREYED.map((v) => [v.id, tall(v.id, v.x, v.floors, v.spots.map(([f, x, z, id, text]) => spot(v.x, f, x, z, id, text)), v.people)]));

/** Which storey a height belongs to. */
export const floorAt = (r: Room, y: number) => (r.floors ? Math.max(0, Math.min(r.floors.length - 1, Math.floor((y - r.y + 0.7) / STEP))) : 0);

/** What you stand on and bump into in a building with storeys. How it looks is drawn by decor.ts from the same plan. */
function villaShell(s: Statics, v: Villa) {
  const P = s.phys, X = v.x, N = 12, rise = STEP / 2 / N, zb = -4.2, zt = -8.2, run = (zb - zt) / N, top = v.floors.length - 1;
  for (let f = 0; f <= top; f++) {
    const Y = BASE + f * STEP; if (!f) P.box(X, Y - 0.5, 0, HX, 0.5, HZ); else for (const [a, b, c, d] of minus([-HX, -HZ, HX, HZ], [STAIR, ...(v.hole?.f === f ? [v.hole.r as Rect] : [])])) P.box(X + (a + c) / 2, Y - 0.15, (b + d) / 2, (c - a) / 2, 0.15, (d - b) / 2); if (f === top) P.box(X, Y + 3.75, 0, HX, 0.15, HZ);
    for (const [x, z, a, e] of [[0, -HZ, HX, 0.2], [0, HZ, HX, 0.2], [-HX, 0, 0.2, HZ], [HX, 0, 0.2, HZ]]) P.box(X + x, Y + 1.8, z, a, 1.95, e); P.box(X - 10.4, Y + 1.8, -7, 0.1, 1.8, 2.8);
    if (f < top) { for (let i = 0; i < N; i++) { const h = rise * (i + 1); P.box(X - 12.98, Y + h - 0.12, zb - run * (i + 0.5), 0.8, 0.12, run / 2 + 0.03); P.box(X - 11.3, Y + STEP / 2 + h - 0.12, zt + run * (i + 0.5), 0.8, 0.12, run / 2 + 0.03); } P.box(X - 12.1, Y + STEP / 2 - 0.1, -9.05, 1.7, 0.1, 0.88); P.box(X - 12.14, Y + STEP / 2 + 0.45, -6.2, 0.05, STEP / 2 + 0.45, 2); P.box(X - 12.98, Y + STEP / 4 - 0.2, -6.9, 0.8, 0.05, 1.3); } else { P.box(X - 13, Y + 0.6, zb, 0.9, 0.6, 0.06); P.box(X - 12.1, Y + 0.6, -6.9, 0.06, 0.6, 2.6); }
  }
  for (const q of solidsOf(v)) P.box(X + q.x, BASE + q.f * STEP + q.y + q.h / 2, q.z, q.hx, q.h / 2, q.hz);
}
export function buildTall(s: Statics) { for (const v of STOREYED) villaShell(s, v); }
