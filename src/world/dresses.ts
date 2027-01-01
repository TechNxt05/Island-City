import { dressBank } from './bankRoom';
import { OWN } from './ownRooms';
import { NIGHT } from './nightRooms';
import { DAY } from './dayRooms';
import { SHOPS } from './shopRooms';
import { VILLAS } from './villas';
import { COTTAGES } from './cottageRooms';
import { GRAND } from './grandRooms';
import { ISLES } from './isleRooms';
import type { Dress } from './decorGeo';

/** Every furnished room. Nothing in here may touch the page or the graphics card: rooms are also built in a background thread. */
export const ROOM: Record<string, Dress> = { bank: dressBank, ...OWN, ...NIGHT, ...DAY, ...SHOPS, ...COTTAGES, ...ISLES, ...VILLAS, ...Object.fromEntries(GRAND.map((v) => [v.id, v])) };
