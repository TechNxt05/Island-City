import type { V3 } from '../core/math';
import { COTS } from './cottageRooms';

/** Front doors of the village cottages, filled in as the houses are built: which room lies behind, what the house is called, and the top step. */
export interface Doorstep { id: string; name: string; x: number; y: number; z: number; yaw: number }
export const DOORSTEPS: Doorstep[] = [];
const FIRST = ['Bramble', 'Honeysuckle', 'Swallow', 'Clover', 'Juniper', 'Hazel', 'Wren', 'Primrose', 'Thistle', 'Willow', 'Robin', 'Marigold', 'Orchard', 'Foxglove', 'Meadow', 'Ivy', 'Larkspur', 'Rowan', 'Poppy', 'Heather', 'Plum', 'Sorrel', 'Finch'], LAST = ['Cottage', 'House', 'Corner'];
/** Neighbours never have the same trade, and no two houses the same name. */
export const doorstep = (i: number, p: V3, yaw: number): Doorstep => ({ id: COTS[i % COTS.length].id, name: `${FIRST[i % FIRST.length]} ${LAST[Math.floor(i / FIRST.length) % LAST.length]}${i >= FIRST.length * LAST.length ? ' ' + (i + 1) : ''}`, ...p, yaw });
export function nearestDoor(x: number, z: number, m: number): Doorstep | null { let best: Doorstep | null = null; for (const q of DOORSTEPS) { const d = Math.hypot(q.x - x, q.z - z); if (d < m) { m = d; best = q; } } return best; }
