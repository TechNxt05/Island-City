import { Geo, GLASS, PAINT, hex, type RGB } from '../gfx/geo';
import { DUNE } from './duneCars';
import { attitude } from '../physics/craft';
import type { Part } from '../gfx/geo';
import type { Ride } from './rig';
import { CYCLE } from './funCars';
import { bar } from '../resort/kit';

const W: RGB = [240, 241, 245], G: RGB = [96, 98, 110], K: RGB = [44, 45, 52], S: RGB = [176, 180, 190], GL: RGB = [120, 176, 236];
const HP = Math.PI / 2, fwdCyl = attitude(0, -HP, 0); // cylinder pointing along +z
const sideCyl = attitude(0, 0, -HP);
/** Collects shapes, where `c` is the paintable body colour. */
type Build = (g: Geo, c: RGB) => void;
/** Moving pieces: spinning rotors and propellers. */
export interface Rotor { at: [number, number, number]; axis: 'y' | 'z' | 'x'; geo: (g: Geo) => void; rate: number }
export interface Built { build: Build; rotors?: Rotor[]; seat?: [number, number, number]; seatAnim?: string; ride?: Ride; open?: boolean; wheels?: { r: number; w: number }; /** Four wheels: how far they stand out and ahead, and the size of the body. */ four?: { track: number; front: number; rear: number; half: [number, number, number]; cy: number; /** Where the driver looks from. */ eye: [number, number, number] } }

const blades = (n: number, len: number, w: number, axis: 'y' | 'z') => (g: Geo) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; if (axis === 'y') g.box(Math.cos(a) * len * 0.5, 0, Math.sin(a) * len * 0.5, len / 2, 0.03, w, K, { yaw: -a }); else g.box(Math.cos(a) * len * 0.5, Math.sin(a) * len * 0.5, 0, len / 2, w, 0.03, K, { q: attitude(0, 0, a) }); } };
const bike = (o: { fairing: boolean; high: boolean }): Build => (g, c) => {
  const y = o.high ? 0.12 : 0;
  g.box(0, 0.62 + y, 0.05, 0.13, 0.16, 0.42, G); g.box(0, 0.86 + y, 0.2, 0.17, 0.14, 0.3, c, { taper: 0.8, flag: PAINT }); g.box(0, 0.86 + y, -0.32, 0.14, 0.06, 0.36, K); g.box(0, 0.94 + y, -0.66, 0.1, 0.07, 0.2, c, { flag: PAINT });
  for (const k of [-1, 1]) g.cyl(k * 0.09, 0.34, 0.74, 0.035, 0.035, 0.72 + y, S, { seg: 5, q: attitude(0, 0.35, 0) });
  g.box(0, 1.06 + y, 0.46, 0.34, 0.025, 0.03, K); g.ball(0, 0.92 + y, 0.62, 0.11, 0.11, 0.08, [255, 246, 214], { seg: 6 }); g.cyl(0.17, 0.4, -0.1, 0.055, 0.075, 0.6, S, { seg: 6, q: attitude(Math.PI, -HP + 0.15, 0) });
  g.box(0, 0.75 + y, 0.74, 0.09, 0.03, 0.26, c, { flag: PAINT }); g.box(0, 0.45, -0.42, 0.05, 0.05, 0.36, G);
  if (o.fairing) { g.box(0, 0.74, 0.44, 0.19, 0.24, 0.22, c, { taper: 0.75, flag: PAINT }); g.box(0, 1.08, 0.5, 0.13, 0.12, 0.05, GL, { flag: GLASS }); }
};

/** What turns on the detailed models: part name, axis and speed. The disc is the blur seen at full speed. */
export const SPIN: Record<string, { key: string; axis: 'x' | 'y' | 'z'; rate: number; disc: number }[]> = {
  heli: [{ key: 'rotor0', axis: 'y', rate: 26, disc: 4.6 }, { key: 'rotor1', axis: 'x', rate: 40, disc: 0.82 }], cargoheli: [{ key: 'rotor0', axis: 'y', rate: 20, disc: 5.6 }, { key: 'rotor1', axis: 'y', rate: -20, disc: 5.6 }],
  prop: [{ key: 'rotor0', axis: 'z', rate: 38, disc: 1.02 }], sub: [{ key: 'rotor0', axis: 'z', rate: 14, disc: 0 }],
};
/** Where the player sits or stands at the helm of the detailed boats. */
export const HELM: Record<string, { ride?: import('./rig').Ride; seat: [number, number, number] }> = {
  speedboat: { ride: { hips: [0.67, -0.28], lean: 0.05, hand: [0.16, 0.84, 0.38], foot: [0.15, 0.17, 0.24] }, seat: [0, 0.55, -0.3] }, raceboat: { ride: { hips: [0.44, -0.4], lean: -0.05, hand: [0.14, 0.58, 0.19], foot: [0.13, 0.12, 0.3] }, seat: [0, 0.4, -0.4] }, fishing: { seat: [0, 0.245, 0.42] },
};
/** Navigation lights: green to starboard, red to port, white at the masthead or tail. The last number is how fast it flashes. */
type Nav = [number, number, number, 'g' | 'r' | 'w', number?]; const sides = (x: number, y: number, z: number): Nav[] => [[-x, y, z, 'g'], [x, y, z, 'r']];
export const NAV: Record<string, Nav[]> = {
  heli: [...sides(0.9, 2.03, -3.95), [0, 0.52, 0.3, 'r', 6], [0, 2.72, -4.97, 'w']], cargoheli: [...sides(2.0, 1.25, 0.6), [0, 4.1, -5.66, 'r', 6], [0.55, 1.0, 5.42, 'w'], [-0.55, 1.0, 5.42, 'w']], prop: [...sides(5.26, 2.52, 0.6), [0, 3.04, -4.24, 'r', 6], [0, 0.98, 3.06, 'w']], jet: [...sides(6.38, 1.98, -2.52), [0, 2.82, 0.4, 'r', 6], [0, 4.55, -7.4, 'w'], [0, 0.66, 4.16, 'w']],
  speedboat: [...sides(0.3, 0.86, 2.98), [0, 1.18, -2.92, 'w']], raceboat: sides(0.3, 0.68, 3.38), fishing: [...sides(0.96, 2.14, 1.15), [0, 3.94, 0.1, 'w'], [0, 2.4, 1.74, 'w']], jetski: [[0, 0.54, 1.18, 'w']], sub: [...sides(1.86, 1.4, -2.35), [0.78, 2.42, 2.86, 'w'], [-0.78, 2.42, 2.86, 'w'], [0.08, 4.36, -0.58, 'r', 4]],
};
/** The simple shapes below are used only if the detailed models could not be downloaded. */
export const BUILT: Record<string, Built> = {
  cycle: CYCLE, ...DUNE,
  streetbike: { build: bike({ fairing: false, high: false }), seat: [0, 0.62, -0.28], seatAnim: 'drive', open: true, ride: { hips: [0.97, -0.16], lean: 0.58, hand: [0.29, 1.1, 0.35], foot: [0.18, 0.5, -0.17] }, wheels: { r: 0.34, w: 0.09 } },
  sportbike: { build: bike({ fairing: true, high: false }), seat: [0, 0.62, -0.3], seatAnim: 'drive', open: true, ride: { hips: [0.98, -0.24], lean: 0.8, hand: [0.29, 1.1, 0.35], foot: [0.18, 0.5, -0.19] }, wheels: { r: 0.34, w: 0.12 } },
  dirtbike: { build: bike({ fairing: false, high: true }), seat: [0, 0.74, -0.28], seatAnim: 'drive', open: true, ride: { hips: [1.12, -0.16], lean: 0.58, hand: [0.29, 1.22, 0.35], foot: [0.18, 0.54, -0.15] }, wheels: { r: 0.36, w: 0.08 } },
  jetski: { ride: { hips: [0.85, -0.1], lean: 0.6, hand: [0.31, 1.0, 0.46], foot: [0.3, 0.5, -0.1] }, seat: [0, 0.5, -0.35], seatAnim: 'drive', open: true, build: (g, c) => { g.box(0, 0.2, 0, 0.5, 0.2, 1.3, W); g.box(0, 0.32, 1.35, 0.32, 0.16, 0.35, W, { taper: 0.6 }); g.box(0, 0.55, 0.45, 0.32, 0.22, 0.7, c, { taper: 0.7, flag: PAINT }); g.box(0, 0.6, -0.5, 0.2, 0.14, 0.6, K); g.box(0, 0.95, 0.55, 0.36, 0.03, 0.04, K); g.box(0, 0.8, 0.62, 0.06, 0.2, 0.05, G); } },
  heli: {
    seat: [0.42, 0.55, 0.9], seatAnim: 'drive', rotors: [{ at: [0, 2.95, -0.1], axis: 'y', geo: blades(3, 4.6, 0.16, 'y'), rate: 26 }, { at: [0.2, 1.95, -4.7], axis: 'x', geo: (g) => { for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283; g.box(0, Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.02, 0.45, 0.07, K, { q: { x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) } }); } }, rate: 40 }],
    build: (g, c) => { g.ball(0, 1.45, 0.35, 1.08, 1.05, 1.9, c, { seg: 12, flag: PAINT }); g.ball(0, 1.6, 1.0, 0.94, 0.85, 1.45, GL, { seg: 12, flag: GLASS }); g.cyl(0, 1.75, -1.2, 0.42, 0.16, 3.6, c, { seg: 8, q: attitude(Math.PI, -HP, 0), flag: PAINT }); g.box(0, 2.2, -4.6, 0.05, 0.62, 0.3, c, { taper: 0.6, flag: PAINT }); g.box(0, 1.8, -4.3, 0.85, 0.04, 0.2, W); g.cyl(0, 2.35, -0.1, 0.28, 0.12, 0.6, G); for (const k of [-1, 1]) { g.box(k * 0.95, 0.05, 0.1, 0.06, 0.05, 1.8, G); for (const z of [-0.7, 0.9]) g.box(k * 0.85, 0.35, z, 0.05, 0.32, 0.05, G); } },
  },
  cargoheli: {
    rotors: [{ at: [0, 4.35, 3.6], axis: 'y', geo: blades(3, 5.6, 0.22, 'y'), rate: 20 }, { at: [0, 4.75, -4.3], axis: 'y', geo: blades(3, 5.6, 0.22, 'y'), rate: -20 }],
    build: (g, c) => { g.box(0, 1.9, 0, 1.5, 1.35, 4.6, c, { flag: PAINT }); g.ball(0, 1.9, 4.5, 1.45, 1.35, 1.2, c, { seg: 10, flag: PAINT }); g.ball(0, 2.3, 4.75, 1.2, 0.85, 1.15, GL, { seg: 10, flag: GLASS }); g.box(0, 3.6, 3.6, 0.55, 0.6, 0.9, G, { taper: 0.7 }); g.box(0, 3.8, -4.1, 0.6, 0.85, 1.1, G, { taper: 0.7 }); for (const k of [-1, 1]) { g.box(k * 1.7, 1.2, -1, 0.3, 0.4, 3, W); for (const z of [-3, 3]) g.cyl(k * 1.5 - 0.15, 0.32, z, 0.32, 0.32, 0.3, K, { q: sideCyl, seg: 8 }); for (const z of [-2, 0, 2]) g.box(k * 1.52, 2.3, z, 0.02, 0.32, 0.32, GL, { flag: GLASS }); } },
  },
  prop: {
    rotors: [{ at: [0, 1.25, 3.42], axis: 'z', geo: blades(3, 1.05, 0.09, 'z'), rate: 38 }],
    build: (g, c) => { g.cyl(0, 1.25, -0.6, 0.72, 0.5, 3.7, W, { q: fwdCyl, seg: 10 }); g.cyl(0, 1.25, -0.6, 0.72, 0.16, 3.4, W, { q: attitude(Math.PI, -HP, 0), seg: 10 }); g.cyl(0, 1.25, 3.05, 0.5, 0.12, 0.45, c, { q: fwdCyl, seg: 10, flag: PAINT }); g.box(0, 1.95, 0.4, 0.55, 0.34, 1.05, GL, { taper: 0.75, flag: GLASS }); g.box(0, 2.28, 0.5, 5.2, 0.07, 0.75, c, { flag: PAINT }); g.box(0, 1.4, -3.6, 1.7, 0.05, 0.45, c, { flag: PAINT }); g.box(0, 2.05, -3.7, 0.05, 0.75, 0.45, c, { taper: 0.65, flag: PAINT }); for (const k of [-1, 1]) { g.box(k * 1.9, 1.75, 0.5, 0.04, 0.62, 0.06, G, { q: attitude(0, 0, k * -0.95) }); g.box(k * 0.85, 0.5, 0.6, 0.05, 0.36, 0.05, G); g.cyl(k * 0.95 - 0.1, 0.24, 0.6, 0.24, 0.24, 0.2, K, { q: sideCyl, seg: 8 }); } g.cyl(-0.08, 0.2, 2.5, 0.2, 0.2, 0.16, K, { q: sideCyl, seg: 8 }); g.box(0, 0.6, 2.5, 0.04, 0.4, 0.04, G); },
  },
  jet: {
    build: (g, c) => { g.cyl(0, 1.7, -3, 0.95, 0.9, 6, W, { q: fwdCyl, seg: 12 }); g.cyl(0, 1.7, 3, 0.9, 0.12, 2.8, W, { q: fwdCyl, seg: 12 }); g.cyl(0, 1.7, -3, 0.95, 0.3, 3, W, { q: attitude(Math.PI, -HP, 0), seg: 12 }); g.box(0, 2.35, 3.2, 0.5, 0.24, 0.8, GL, { taper: 0.6, flag: GLASS }); g.box(0, 1.55, 0, 0.98, 0.12, 5.4, c, { flag: PAINT }); for (const k of [-1, 1]) { g.quad({ x: 0, y: 1.3, z: k > 0 ? 1.6 : -1.4 }, { x: k * 6.4, y: 1.75, z: k > 0 ? -1.4 : -2.4 }, { x: k * 6.4, y: 1.75, z: k > 0 ? -2.4 : -1.4 }, { x: 0, y: 1.3, z: k > 0 ? -1.4 : 1.6 }, W); g.quad({ x: 0, y: 1.2, z: k > 0 ? -1.4 : 1.6 }, { x: k * 6.4, y: 1.7, z: k > 0 ? -2.4 : -1.4 }, { x: k * 6.4, y: 1.7, z: k > 0 ? -1.4 : -2.4 }, { x: 0, y: 1.2, z: k > 0 ? 1.6 : -1.4 }, S); g.box(k * 6.4, 2.1, -1.9, 0.04, 0.45, 0.45, c, { flag: PAINT }); g.cyl(k * 1.5, 2.15, -3.9, 0.46, 0.42, 2.2, c, { q: fwdCyl, seg: 10, flag: PAINT }); g.cyl(k * 1.5, 2.15, -1.72, 0.36, 0.36, 0.04, K, { q: fwdCyl, seg: 10 }); g.box(k * 1.1, 2.1, -3, 0.3, 0.06, 0.5, W); for (let i = 0; i < 6; i++) g.box(k * 0.91, 1.95, 2 - i * 0.95, 0.05, 0.16, 0.16, GL, { flag: GLASS }); g.cyl(k * 1.2 - 0.12, 0.3, -1, 0.3, 0.3, 0.24, K, { q: sideCyl, seg: 8 }); g.box(k * 1.2, 0.8, -1, 0.06, 0.45, 0.06, G); } g.box(0, 3.2, -5.2, 0.07, 1.3, 0.7, c, { taper: 0.6, flag: PAINT }); g.box(0, 4.45, -5.4, 2, 0.06, 0.45, W); g.cyl(-0.1, 0.26, 4, 0.26, 0.26, 0.2, K, { q: sideCyl, seg: 8 }); g.box(0, 0.8, 4, 0.05, 0.5, 0.05, G); },
  },
  sub: {
    rotors: [{ at: [0, 1.4, -4.1], axis: 'z', geo: blades(4, 0.75, 0.16, 'z'), rate: 14 }],
    build: (g, c) => { g.ball(0, 1.4, 0, 1.35, 1.35, 3.6, c, { seg: 14, flag: PAINT }); g.box(0, 2.95, -0.2, 0.5, 0.6, 1, c, { taper: 0.75, flag: PAINT }); g.cyl(0.1, 3.5, 0.1, 0.07, 0.07, 1, G, { seg: 5 }); g.box(0.1, 4.45, 0.2, 0.08, 0.08, 0.18, G); g.ball(0, 1.6, 2.35, 0.9, 0.85, 1.05, GL, { seg: 10, flag: GLASS }); g.cyl(0, 1.4, -4, 0.75, 0.75, 0.5, G, { q: fwdCyl, seg: 12, caps: false }); for (const k of [-1, 1]) { g.box(k * 1.6, 1.4, -2.6, 0.7, 0.07, 0.4, G); g.box(k * 1.55, 1.2, 1.2, 0.5, 0.06, 0.3, G); g.ball(k * 0.8, 0.7, 2.7, 0.2, 0.2, 0.2, [255, 244, 200], { seg: 6 }); for (const z of [-1, 0.2]) g.cyl(k * 1.24 - 0.05, 1.6, z, 0.24, 0.24, 0.1, GL, { q: sideCyl, seg: 8, flag: GLASS }); } g.box(0, 1.4, -2.8, 0.07, 1.3, 0.35, G); },
  },
};
export function bikeWheel(r: number, w: number): (g: Geo) => void { if (w < 0.06) return (g) => { /* a bicycle's: a thin tyre, a bright rim and spokes */ const at = (i: number, q: number) => { const a = (i / 28) * 6.2832; return { x: 0, y: Math.cos(a) * q, z: Math.sin(a) * q }; }; for (let i = 0; i < 28; i++) { bar(g, at(i, r - w / 2), at(i + 1, r - w / 2), w / 2, K, 7); bar(g, at(i, r - w - 0.008), at(i + 1, r - w - 0.008), w * 0.36, S, 6); } for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832; g.cyl(0, 0, 0, 0.0035, 0.0035, r - 0.05, S, { seg: 4, q: attitude(0, -a, 0) }); } g.cyl(-0.05, 0, 0, 0.022, 0.022, 0.1, S, { q: sideCyl, seg: 8 }); }; return (g) => { g.cyl(-w / 2, 0, 0, r, r, w, K, { q: sideCyl, seg: 14 }); g.cyl(-w / 2 - 0.01, 0, 0, r * 0.62, r * 0.62, w + 0.02, S, { q: sideCyl, seg: 10 }); g.cyl(-w / 2 - 0.03, 0, 0, r * 0.18, r * 0.18, w + 0.06, G, { q: sideCyl, seg: 6 }); }; }
export const paintOf = (h: string): RGB => hex(h);
export type { Part };
