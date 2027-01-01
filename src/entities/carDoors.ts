import type { Geo, Part } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import type { Side } from './hoods';
import { cut } from './hoods';

type Pts = [number, number][];
/** One driver's door. Heights, and distances along the car, in metres. */
export interface Door {
  /** Front and back edge, sill and top. */ front: number; back: number; sill: number; top: number;
  /** Half the width of the car at the door, and where the windows begin. */ half: number; belt: number;
  /** Half the width of the cabin and the windscreen's place, by height. Below the first point the body is upright. */ cabin: Pts; screen: Pts;
  /** How thick the door is. */ deep: number; /** Where the driver sits: left is 1. */ seat?: 1 | -1; open: number;
}
const along = (p: Pts, y: number) => { if (y <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (y <= p[i][0]) { const [a, b] = [p[i - 1], p[i]]; return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]); } return p[p.length - 1][1]; };
/** The same numbers as in tools/cars: the door's shut lines, and the cabin between heights z0 and z1 given as shares of its height. */
const door = (half: number, front: number, belt: number, sill: number, back: number, top: number, z0: number, z1: number, gw: Pts, fy: Pts, deep = 0.15): Door => { const up = (p: Pts): Pts => p.map(([f, v]) => [z0 + f * (z1 - z0), v]); return { front, back, sill, top, half, belt, cabin: up(gw), screen: up(fy), deep, open: 1.15 }; };
const GW: Pts = [[0, 0.8], [0.2, 0.795], [0.5, 0.735], [0.8, 0.655], [1, 0.6]], SALOON = door(0.925, 0.87, 1.05, 0.262, -0.225, 1.4, 0.82, 1.462, GW, [[0, 1.24], [0.23, 1.02], [0.6, 0.66], [0.85, 0.39], [1, 0.2]]);
const VAN: Door = { ...door(0.99, 1.37, 1.3, 0.37, 0.1, 2.08, 1.02, 2.38, [[0, 0.945], [0.2, 0.94], [0.5, 0.905], [0.8, 0.855], [1, 0.8]], [[0, 2.05], [0.2, 1.78], [0.5, 1.3], [0.75, 0.98], [0.9, 0.78], [1, 0.62]]), open: 1.1 };
const LORRY: Door = { front: 2.93, back: 1.52, sill: 0.8, top: 2.56, half: 1.16, belt: 1.7, cabin: [[1.6, 1.12], [2.6, 1.02]], screen: [[1.6, 3.6], [2.6, 3.4]], deep: 0.17, open: 1.05 };
const craft = (half: number, front: number, back: number, sill: number, top: number, seat: 1 | -1, deep = 0.24): Door => ({ front, back, sill, top, half, belt: sill + 0.5, cabin: [[0, half], [9, half]], screen: [[0, 9], [9, 9]], deep, seat, open: 1.2 });
/** By model name. */
export const CAR_DOORS: Record<string, Door> = {
  saloon: SALOON, taxi: SALOON, police: SALOON, estate: SALOON, van: VAN, ambulance: VAN, flatbed: LORRY, delivery: LORRY, garbage: LORRY, firetruck: LORRY,
  hyper: door(0.985, 0.9, 0.84, 0.215, -0.49, 1.13, 0.66, 1.205, [[0, 0.84], [0.25, 0.79], [0.55, 0.69], [0.8, 0.58], [1, 0.5]], [[0, 1.5], [0.25, 1.18], [0.6, 0.69], [0.85, 0.32], [1, 0.06]]),
  sports: door(0.975, 0.92, 0.83, 0.215, -0.5, 1.12, 0.64, 1.19, [[0, 0.82], [0.25, 0.77], [0.55, 0.67], [0.8, 0.565], [1, 0.49]], [[0, 1.62], [0.22, 1.3], [0.6, 0.74], [0.85, 0.35], [1, 0.1]]),
  wedge: door(1, 0.9, 0.815, 0.215, -0.55, 1.08, 0.62, 1.135, [[0, 0.84], [0.25, 0.78], [0.55, 0.67], [0.8, 0.57], [1, 0.5]], [[0, 1.78], [0.2, 1.42], [0.6, 0.78], [0.85, 0.38], [1, 0.13]]),
  limo: door(0.99, 1.02, 1.19, 0.295, -0.29, 1.56, 0.96, 1.63, [[0, 0.85], [0.2, 0.845], [0.5, 0.785], [0.8, 0.7], [1, 0.64]], [[0, 1.42], [0.22, 1.18], [0.6, 0.84], [0.85, 0.6], [1, 0.42]]),
  suv: door(0.97, 0.8, 1.26, 0.455, -0.29, 1.81, 1.02, 1.93, [[0, 0.9], [0.2, 0.888], [0.6, 0.845], [1, 0.79]], [[0, 1.12], [0.2, 1.02], [0.6, 0.87], [0.9, 0.76], [1, 0.72]]),
  cruiser: door(0.985, 0.9, 1.24, 0.445, -0.27, 1.78, 1.02, 1.9, [[0, 0.9], [0.2, 0.885], [0.6, 0.815], [1, 0.72]], [[0, 1.36], [0.2, 1.18], [0.6, 0.88], [0.88, 0.66], [1, 0.54]]),
  suvlux: door(0.985, 0.93, 1.17, 0.355, -0.24, 1.6, 0.92, 1.69, [[0, 0.87], [0.2, 0.86], [0.55, 0.785], [0.82, 0.69], [1, 0.62]], [[0, 1.42], [0.23, 1.17], [0.6, 0.78], [0.87, 0.48], [1, 0.28]]),
  pickup: door(1, 1.17, 1.29, 0.49, 0.205, 1.8, 1.04, 1.92, [[0, 0.905], [0.2, 0.89], [0.6, 0.82], [1, 0.73]], [[0, 1.62], [0.2, 1.44], [0.6, 1.1], [0.88, 0.86], [1, 0.72]]),
  muscle: door(0.955, 0.74, 1.01, 0.245, -0.62, 1.315, 0.8, 1.375, [[0, 0.79], [0.2, 0.78], [0.5, 0.705], [0.8, 0.62], [1, 0.565]], [[0, 1.1], [0.23, 0.88], [0.6, 0.49], [0.86, 0.2], [1, 0]]),
  gtr: door(0.955, 0.8, 1, 0.235, -0.56, 1.315, 0.79, 1.375, [[0, 0.79], [0.2, 0.78], [0.5, 0.71], [0.8, 0.63], [1, 0.575]], [[0, 1.22], [0.23, 0.98], [0.6, 0.58], [0.86, 0.28], [1, 0.08]]),
  hatch: door(0.9, 0.79, 1.04, 0.25, -0.26, 1.385, 0.81, 1.445, [[0, 0.775], [0.2, 0.77], [0.5, 0.71], [0.8, 0.635], [1, 0.58]], [[0, 1.16], [0.23, 0.94], [0.6, 0.56], [0.86, 0.28], [1, 0.08]]),
  classic: door(0.92, 0.82, 1.03, 0.3, -0.29, 1.395, 0.8, 1.462, [[0, 0.775], [0.2, 0.77], [0.5, 0.715], [0.8, 0.645], [1, 0.59]], [[0, 1], [0.23, 0.84], [0.6, 0.58], [0.86, 0.4], [1, 0.24]]),
  heli: craft(1.04, 1.2, 0.1, 0.72, 2.2, -1), cargoheli: craft(1.49, 4.7, 3.75, 1.1, 2.72, -1), prop: craft(0.63, 1.1, 0.15, 1.12, 2.26, 1, 0.2), jet: craft(0.93, 2.6, 1.75, 1.2, 2.42, 1),
};
/** Half the width of the outside at a height. */
const skin = (d: Door, y: number) => Math.min(d.half, along([[d.cabin[0][0] + 0.02, d.half], [d.cabin[0][0] + 0.12, along(d.cabin, d.cabin[0][0] + 0.12)], ...d.cabin.filter((q) => q[0] > d.cabin[0][0] + 0.12)], y));
/** The front edge leans back along the windscreen pillar. */
export const pillar = (d: Door, y: number) => Math.min(d.front, along(d.screen, y) - 0.2);
/** The space the door is cut from, on the left (1) or the right (-1). */
export function space(d: Door, side: 1 | -1): Side[] {
  const S: Side[] = [[0, 0, -1, -d.front], [0, 0, 1, d.back], [0, 1, 0, d.sill], [0, -1, 0, -d.top]], y0 = d.sill, y1 = d.top, x0 = d.half - d.deep - 0.14, x1 = skin(d, y1) - d.deep, k = (x1 - x0) / (y1 - y0), L = Math.hypot(1, k); S.push([side / L, -k / L, 0, (x0 - k * y0) / L]);
  const a = d.belt, z0 = along(d.screen, a) - 0.2, z1 = along(d.screen, y1) - 0.2, m = (z1 - z0) / (y1 - a), M = Math.hypot(1, m); if (z1 < d.front) S.push([0, m / M, -1 / M, (-(z0 - m * a)) / M]); return S;
}
export interface Cut { lid: Part; rest: Part }
/** Cuts the door out of the bodywork, or its window out of the glass. */
export const cutDoor = (p: Part, d: Door, side: 1 | -1): Cut => cut(p, space(d, side), (x, y) => x * side > skin(d, y) - d.deep);
/** The door with an inner side, so that it can be seen from within. */
export function leaf(g: Geo, lid: Part, side: 1 | -1) {
  g.part(lid, { x: 0, y: 0, z: 0 }); const n = lid.pos.length / 3, pos = lid.pos.slice(), nor = lid.nor.slice(), col = lid.col.slice(), idx = lid.idx.slice(); for (let i = 0; i < n; i++) { pos[i * 3] -= side * 0.035; for (let a = 0; a < 3; a++) nor[i * 3 + a] = Math.max(-127, -nor[i * 3 + a]); const own = col[i * 4 + 3] === 255 - SURF.paint; for (let a = 0; a < 3; a++) col[i * 4 + a] = own ? 52 : col[i * 4 + a] * 0.7; if (own) col[i * 4 + 3] = 255 - SURF.cabin; } for (let k = 0; k < idx.length; k += 3) { const t = idx[k]; idx[k] = idx[k + 1]; idx[k + 1] = t; } g.part({ ...lid, pos, nor, col, idx }, { x: 0, y: 0, z: 0 });
}
