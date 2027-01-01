import type { V3 } from '../core/math';
import { COTS } from './cottageRooms';
import { CANAL } from './isleRooms';

/** Front doors of the village cottages, filled in as the houses are built: which room lies behind, what the house is called, and the top step. */
export interface Doorstep { /** A great house that is open to everybody: you enter, and do not knock. */ open?: boolean; id: string; name: string; x: number; y: number; z: number; yaw: number }
export const DOORSTEPS: Doorstep[] = [];
/** The same on the Lantern Isles, filled in when those are built. */
export const ISLE_DOORS: Doorstep[] = [];
/** And in the ten towns of Meridia. */
export const TOWN_DOORS: Doorstep[] = [];
/** Adds a door in Meridia: bright rooms in the south, panelled ones in the north, and one great hall open to all. */
export function townDoor(names: string[], kind: 'south' | 'north' | 'hall', p: V3, yaw: number) { const i = TOWN_DOORS.length, n = TOWN_DOORS.filter((q) => q.name.startsWith(names[0]) || names.some((m) => q.name.startsWith(m))).length, name = names[n % names.length], k = Math.floor(n / names.length); TOWN_DOORS.push({ id: kind === 'hall' ? 'lanpalace' : kind === 'south' ? CANAL[i % CANAL.length] : COTS[i % COTS.length].id, name: k ? `${name} ${k + 1}` : name, ...p, yaw, ...(kind === 'hall' ? { open: true } : {}) }); }
const FIRST = ['Bramble', 'Honeysuckle', 'Swallow', 'Clover', 'Juniper', 'Hazel', 'Wren', 'Primrose', 'Thistle', 'Willow', 'Robin', 'Marigold', 'Orchard', 'Foxglove', 'Meadow', 'Ivy', 'Larkspur', 'Rowan', 'Poppy', 'Heather', 'Plum', 'Sorrel', 'Finch'], LAST = ['Cottage', 'House', 'Corner'];
/** Neighbours never have the same trade, and no two houses the same name. */
export const doorstep = (i: number, p: V3, yaw: number): Doorstep => ({ id: COTS[i % COTS.length].id, name: `${FIRST[i % FIRST.length]} ${LAST[Math.floor(i / FIRST.length) % LAST.length]}${i >= FIRST.length * LAST.length ? ' ' + (i + 1) : ''}`, ...p, yaw });
export function nearestDoor(x: number, z: number, m: number): Doorstep | null { let best: Doorstep | null = null; for (const l of [DOORSTEPS, ISLE_DOORS, TOWN_DOORS]) for (const q of l) { const d = Math.hypot(q.x - x, q.z - z); if (d < m) { m = d; best = q; } } return best; }

const ROSE = ['Lotus', 'Peacock', 'Mango', 'Saffron', 'Jasmine', 'Parrot', 'Sandalwood', 'Marigold', 'Tamarind', 'Moonstone', 'Banyan', 'Coral', 'Silver Bell', 'Nightingale', 'Cardamom', 'Blue Lamp'], CANALE = ['Aurora', 'Delfina', 'Corallo', 'Stella', 'Fiorita', 'Marina', 'Serena', 'Luna', 'Perla', 'Bianca', 'Rondine', 'Salice'], WELL = ['Haveli', 'House', 'Court', 'Gate', 'Lodge', 'Terrace'], CASE = ['', ' Alta', ' Nuova', ' Piccola', ' Vecchia', ' del Ponte', ' Rossa', ' d’Oro', ' Gentile', ' Felice', ' Grande', ' Antica'];
/** Adds a door to a house on the Lantern Isles. */
export function isleDoor(kind: 'rose' | 'canal', rooms: string[], p: V3, yaw: number) { const i = ISLE_DOORS.filter((q) => rooms.includes(q.id)).length, name = kind === 'rose' ? `${ROSE[i % 16]} ${WELL[Math.floor(i / 16) % 6]}` : `Casa ${CANALE[i % 12]}${CASE[Math.floor(i / 12) % 12]}${i >= 144 ? ' II' : ''}`; ISLE_DOORS.push({ id: rooms[i % rooms.length], name, ...p, yaw }); }
