import { COTS } from './cottageRooms';
import { ISLE_INFO } from './isleRooms';

/** Everybody who opens their own door to you: the village cottages and the houses of the Lantern Isles. */
export const HOMESTEADS: { id: string; name: string; hello: string; bye: string; tales: string[] }[] = [...COTS, ...ISLE_INFO];
export const homeOf = (id: string) => HOMESTEADS.find((c) => c.id === id);
