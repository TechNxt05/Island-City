/** Two streets with a character of their own: Kaleido Row, all neon and lanterns, and Auberon Avenue, all pale stone and iron balconies. Every name and sign is invented. */
export const NEON_ROW = { name: 'Kaleido Row', x: 180, z0: 160, z1: 280, west: 168.6, east: 191.4 };
export const OLD_TOWN = { name: 'Auberon Avenue', x0: -300, x1: -60, z0: -80, z1: 160, /** The avenue itself, looking west to the iron tower. */ street: 40 };
/** A crossing downtown ringed with great screens. */
export const BEACON = { name: 'Beacon Square', x: 60, z: 40, r: 78 };
/** The seafront of pastel hotels along the beach road, by its two ends. */
export const PARADE = { name: 'Flamingo Parade', x0: -40, x1: 164 };
/** Where steam rises from the streets around it. */
export const STEAM: [number, number][] = [[56.5, 71], [90, 43.5], [63.4, 4], [22, 36.6], [-56.8, 96], [63.2, 128]];
/** Blocks of the old quarter, by column and row. The police station keeps its own look. */
export const inOldTown = (x: number, z: number) => x > OLD_TOWN.x0 && x < OLD_TOWN.x1 && z > OLD_TOWN.z0 && z < OLD_TOWN.z1 && !(x > -180 && z > 40);
export const inNeonRow = (x: number, z: number, m = 0) => Math.abs(x - NEON_ROW.x) < 13 + m && z > NEON_ROW.z0 - 4 - m && z < NEON_ROW.z1 + 4 + m;
/** How many more people than usual are out: evenings on Kaleido Row, daytime on the avenue. */
export const bustle = (x: number, z: number, night: number) => (inNeonRow(x, z, 25) ? 1 + 0.9 * night : x > PARADE.x0 && x < PARADE.x1 && z > 615 && z < 690 ? 1.6 - 0.4 * night : inOldTown(x, z) && Math.abs(z - OLD_TOWN.street) < 30 ? 1.35 - 0.3 * night : 1);
/** Outline of every building, noted while the city is built, so signs can hang on real walls. */
export interface Outline { x: number; z: number; ex: number; ez: number; y: number; h: number }
export const outlines: Outline[] = [];
