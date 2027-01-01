import type { V2 } from '../core/math';

/* Every far island has a copy of the city airport, on reclaimed land beside it. All of them are laid out in the measures of the city airport, and turned and moved into place. */
/** Middle of the city airport, and the height of its ground. */
export const CORE = { x: -620, z: 150, y: 7 };
/** Edges of the reclaimed land around it, and the road through the gate. */
export const PLATE = { x0: -776, x1: -494, z0: -212, z1: 512 }, ROAD = { z: 160, half: 6 };
export type FieldId = 'main' | 'dino' | 'hal' | 'vey' | 'syl' | 'lan' | 'mir' | 'qad' | 'mer';
export interface Airfield { id: FieldId; name: string; x: number; z: number; /** The gate looks east at 0, and north at a quarter turn. */ yaw: number; top: number; /** Length of the causeway to the shore. */ reach: number; /** Seconds its timetable runs ahead of the city's. */ ahead: number }
const HP = Math.PI / 2;
export const CITY: Airfield = { id: 'main', name: 'City Airport', x: CORE.x, z: CORE.z, yaw: 0, top: CORE.y, reach: 0, ahead: 0 };
export const AIRFIELDS: Airfield[] = [
  { id: 'hal', name: 'Halcyon Airport', x: -466, z: 1630, yaw: 0, top: 4, reach: 66, ahead: 40 },
  { id: 'vey', name: 'Veyra Airport', x: 1835, z: 416, yaw: HP, top: 4, reach: 168, ahead: 75 },
  { id: 'syl', name: 'Sylvara Airport', x: -1960, z: 1221, yaw: HP, top: 4, reach: 68, ahead: 20 },
  { id: 'lan', name: 'Lantern Airport', x: 1880, z: 1756, yaw: HP, top: 4, reach: 66, ahead: 95 },
  { id: 'mir', name: 'Mirabilia Airport', x: 1071, z: -1690, yaw: Math.PI, top: 4, reach: 52, ahead: 55 },
  { id: 'qad', name: 'Qadira Airport', x: 2801, z: -1700, yaw: Math.PI, top: 4, reach: 60, ahead: 30 },
  { id: 'mer', name: 'Meridia Airport', x: -1754, z: 2700, yaw: 0, top: 4, reach: 52, ahead: 55 },
  { id: 'dino', name: 'Dino Island Airport', x: -2650, z: -1159, yaw: HP, top: 4, reach: 82, ahead: 8 },
];
export const airfield = (id: string): Airfield => AIRFIELDS.find((f) => f.id === id) ?? CITY;
/** From the measures of the city airport to where the same spot is at another. */
export const outOf = (f: Airfield, x: number, z: number): V2 => { const c = Math.cos(f.yaw), s = Math.sin(f.yaw), a = x - CORE.x, b = z - CORE.z; return { x: f.x + a * c + b * s, z: f.z + b * c - a * s }; };
/** And back again. */
export const into = (f: Airfield, x: number, z: number): V2 => { const c = Math.cos(f.yaw), s = Math.sin(f.yaw), a = x - f.x, b = z - f.z; return { x: CORE.x + a * c - b * s, z: CORE.z + b * c + a * s }; };
/** The airport of a far island that a point lies on, counting its causeway. */
export function onField(x: number, z: number): Airfield | null { for (const f of AIRFIELDS) { if (Math.abs(x - f.x) > 480 || Math.abs(z - f.z) > 480) continue; const p = into(f, x, z); if ((p.x > PLATE.x0 && p.x < PLATE.x1 && p.z > PLATE.z0 && p.z < PLATE.z1) || (p.x >= PLATE.x1 && p.x < PLATE.x1 + f.reach && Math.abs(p.z - ROAD.z) < ROAD.half)) return f; } return null; }
/** True on a causeway or right beside it, where nothing may stand in the way. */
export const onRoad = (x: number, z: number) => AIRFIELDS.some((f) => { if (Math.abs(x - f.x) > 480 || Math.abs(z - f.z) > 480) return false; const p = into(f, x, z); return p.x > PLATE.x1 - 2 && p.x < PLATE.x1 + f.reach + 9 && Math.abs(p.z - ROAD.z) < ROAD.half + 2.5; });
/** Metres from the nearest edge of an airport, 0 on it. */
export const offField = (x: number, z: number) => Math.min(...AIRFIELDS.map((f) => { const p = into(f, x, z); return Math.hypot(Math.max(0, PLATE.x0 - p.x, p.x - PLATE.x1), Math.max(0, PLATE.z0 - p.z, p.z - PLATE.z1)); }));
/** Where travellers step out, in front of the terminal. */
export const arrivals = (f: Airfield) => ({ ...outOf(f, -552, 168), yaw: HP + f.yaw });
export const FIELD_PLACES = AIRFIELDS.map((f) => ({ id: `${f.id}:airport`, name: f.name, ...outOf(f, -545, 160), yaw: f.yaw, icon: 'plane' as const }));
/** The end of the causeway on the island, a few steps inland. */
export const shoreOf = (f: Airfield) => outOf(f, PLATE.x1 + f.reach + 3, ROAD.z);
/** On foot from a place at the airport out to the island. */
export const exitWay = (f: Airfield, from: V2): V2[] => [from, outOf(f, -520, ROAD.z), shoreOf(f)];
