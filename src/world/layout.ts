import { BEACON, NEON_ROW, OLD_TOWN, PARADE, inNeonRow, inOldTown } from './quarters';
import type { V2 } from '../core/math';
import { NESTS } from '../game/nestRules';
import { HAL, HAL_PLACES, lifted, POOLS as HAL_POOLS, hal, halRegion, inHal, inNacre } from '../resort/isleplan';
import { GANGWAY, SHIP, SHIP_POOL, aboard, onShip } from '../resort/plan';
import { FIELD_PLACES, onField } from './airfields';
import { CROSS_PLACES, inTube } from './crossings';
import { CLINIC_PLACES } from './clinicPlan';
import { LAND_PLACES, landAt, landLake, landPool } from '../lands/lands';
import { TARN, VEY, VEY_PLACES, inVey, tarnAt, veyRegion } from '../veyra/plan';
import { DINO_AMBIENT, DINO_PLACES, isleRegion, onIsle } from '../dino/layout';

/** Map axes: x grows east, z grows south. 1 unit = 1 metre. Sea level is y = 0. */
export const CELL = 4;
export const GRID = 641;
export const HALF = ((GRID - 1) * CELL) / 2; // 1280

export interface Pad { id: string; x: number; z: number; hx: number; hz: number; h: number; margin: number; ground: 'concrete' | 'grass' | 'suburb' | 'tarmac' }
export const PADS: Pad[] = [
  { id: 'city', x: 0, z: 160, hx: 325, hz: 268, h: 6, margin: 46, ground: 'concrete' },
  { id: 'suburb', x: -60, z: -262, hx: 290, hz: 108, h: 9, margin: 46, ground: 'suburb' },
  { id: 'industrial', x: 650, z: 330, hx: 190, hz: 180, h: 4, margin: 40, ground: 'concrete' },
  { id: 'airport', x: -640, z: 150, hx: 145, hz: 370, h: 7, margin: 60, ground: 'grass' },
  { id: 'circuit', x: 610, z: -285, hx: 240, hz: 262, h: 8, margin: 60, ground: 'grass' },
  { id: 'palace', x: 35, z: 546, hx: 36, hz: 36, h: 13, margin: 34, ground: 'grass' }, { id: 'azure', x: -385, z: 742, hx: 36, hz: 36, h: 6, margin: 34, ground: 'grass' }, { id: 'lodge', x: 170, z: -612, hx: 36, hz: 36, h: 8, margin: 34, ground: 'grass' },
  { id: 'coral', x: 420, z: 780, hx: 36, hz: 36, h: 5, margin: 34, ground: 'grass' }, { id: 'emerald', x: -540, z: -420, hx: 36, hz: 36, h: 10.8, margin: 34, ground: 'grass' }, { id: 'nova', x: 500, z: 610, hx: 36, hz: 36, h: 11.8, margin: 34, ground: 'grass' },
  { id: 'alps', x: 330, z: -672, hx: 84, hz: 60, h: 9, margin: 62, ground: 'grass' }, { id: 'albatop', x: 449, z: -748, hx: 17.5, hz: 11, h: 104, margin: 18, ground: 'grass' },
  { id: 'cricket', x: -198, z: 522, hx: 80, hz: 66, h: 7, margin: 26, ground: 'grass' }, { id: 'football', x: 290, z: 512, hx: 62, hz: 68, h: 10, margin: 26, ground: 'grass' }, { id: 'tennis', x: 398, z: 98, hx: 40, hz: 38, h: 5.5, margin: 20, ground: 'grass' }, { id: 'tower', x: -384, z: 44, hx: 34, hz: 64, h: 7, margin: 32, ground: 'grass' }, { id: 'beachclub', x: 22, z: 750, hx: 15, hz: 9, h: 8.2, margin: 12, ground: 'grass' },
];
const padAt = (id: string) => { const p = PADS.find((q) => q.id === id)!; return { x: p.x, y: p.h, z: p.z }; };
/** Middle of each playing field. */
export const FIELDS = { cricket: padAt('cricket'), football: padAt('football'), tennis: padAt('tennis') };
/** The iron tower, and how high its decks are. */
export const TOWER = { ...padAt('tower'), z: 30 }, TOWER_FLOORS = [24, 50, 107];
/** The pool beside the beach party. */
export const CLUB = { ...padAt('beachclub'), hx: 7, hz: 4, top: padAt('beachclub').y + 1.76 };
/** Mount Alba, the sharp snowy peak, and the lake at its foot. */
export const ALBA = { x: 520, z: -776, r: 225, h: 262 };
/** Lower summits that stand beside it. */
export const ALBA_SIDE = [{ x: 652, z: -716, r: 132, h: 158 }, { x: 424, z: -846, r: 104, h: 128 }];
export const LAKE = { x: 314, z: -690, rx: 48, rz: 32, y: 8.62 };
/** The brook that runs from Mirror Lake down its valley to the northern shore: x, z and the height of the water. */
export const BROOK: [number, number, number][] = [[268, -704, 8.6], [252, -709, 8.5], [236, -713, 7.7], [220, -719, 6.4], [205, -729, 5.2], [194, -742, 4.4], [186, -760, 4.0], [179, -782, 3.8], [173, -806, 3.6], [175, -832, 3.3], [181, -858, 2.7], [185, -882, 1.5], [188, -906, 0.5], [190, -930, 0.1]];
/** Distance to the brook and the height of its water at the nearest spot. */
export function brookAt(x: number, z: number) {
  if (x < 150 || x > 290 || z < -945 || z > -685) return null; let d = 1e9, y = 0; for (let i = 1; i < BROOK.length; i++) { const [ax, az, ay] = BROOK[i - 1], [bx, bz, by] = BROOK[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), q = Math.hypot(x - ax - dx * t, z - az - dz * t); if (q < d) { d = q; y = ay + (by - ay) * t; } } return { d, y };
}
/** Chalets: place, heading and size. */
export const ALPS: [number, number, number, number][] = [[268, -634, 0.35, 1], [292, -628, 0.1, 1.15], [368, -621, -0.2, 1], [394, -628, -0.35, 1.1], [404, -690, -1.5, 1], [398, -716, -1.4, 1.1], [256, -690, 1.5, 1.05]];
/** The cable car: height is that of the cable at each station. */
export const CABLE = { base: { x: 410, y: 13.6, z: -654 }, top: { x: 448, y: 108.6, z: -737 }, stop: { x: 404, z: -648 } };
/** Places to stop and look. `face` keeps looking the same way at dawn and dusk, to see the light on the peaks. */
export interface View { id: string; name: string; about: string; x: number; z: number; yaw: number; when: 'rise' | 'set' | 'both'; face?: boolean; rail?: boolean; /** Height, when it is up on something. */ y?: number; tilt: number; rise: number }
export const VIEWS: View[] = [
  { id: 'viewlake', name: 'Mirror Lake', about: 'Mount Alba and its reflection.', x: 292, z: -650, yaw: 2.12, when: 'both', face: true, tilt: 0.13, rise: 2 },
  { id: 'viewalba', name: 'Alba Lookout', about: 'The whole island from the snow line.', x: 435, z: -743, yaw: -0.62, when: 'both', rail: true, tilt: -0.1, rise: 5 },
  { id: 'viewwest', name: 'Sunset Point', about: 'The bay and the open sea to the west.', x: -262, z: 792, yaw: -0.9, when: 'set', tilt: 0.02, rise: 3 },
  { id: 'vieweast', name: 'Sunrise Point', about: 'First light over the lighthouse.', x: 548, z: 770, yaw: 1.1, when: 'rise', tilt: 0.02, rise: 3 },
  { id: 'viewtower', name: 'Aurora Tower', about: 'City, sea and mountains, 107 metres up.', x: TOWER.x, z: TOWER.z + 3.6, y: TOWER.y + 107, yaw: 0.9, when: 'both', tilt: -0.06, rise: 0.4 },
];
/** The great houses. Each stands at the back of its own level plot and faces +z. */
export interface Home { id: string; name: string; x: number; z: number; y: number; drive: [number, number][] }
const home = (id: string, name: string, drive: [number, number][]): Home => { const p = PADS.find((q) => q.id === id)!; return { id, name, x: p.x, z: p.z, y: p.h, drive }; };
export const HOMES: Home[] = [home('palace', 'Crown Palace', [[35, 562], [35, 590], [-12, 588], [-57, 572]]), home('azure', 'Villa Azure', [[-385, 764], [-346, 764], [-342, 700], [-330, 612]]), home('lodge', 'Ember Lodge', [[170, -596], [170, -574], [162, -540], [140, -506]]),
  home('coral', 'Coral Deep', [[420, 802], [378, 802], [378, 735], [446, 698]]), home('emerald', 'Emerald Falls', [[-540, -404], [-540, -378], [-490, -353]]), home('nova', 'Nova House', [[500, 626], [500, 660], [496, 696]])];
/** Half size of a great house, and the height of its roof terrace. */
export const HOME_R = { hx: 16, hz: 11 }, HOME_H = 8.8;
/** The raised pool beside a great house. */
export const homePool = (h: Home) => ({ x: h.x + 20.5, z: h.z + 15, hx: 6.5, hz: 4, top: h.y + 1.76 });
/** Ground taken by the drives, kept clear of trees and grass. */
/** Other paved ways: to the alpine village. */
export const LANES: [number, number][][] = [[[322, -484], [336, -540], [330, -596], [330, -622]], [[330, -622], [380, -646], [402, -646]], [[330, -622], [294, -646]], [[-198, 592], [-198, 628]], [[186, 512], [236, 512]], [[398, 134], [398, 160]], [[-384, 92], [-384, 154]]];
export const onDrive = (x: number, z: number, m = 4) => [...HOMES.filter((h) => Math.abs(x - h.x) < 110 && Math.abs(z - h.z) < 150).map((h) => h.drive), ...LANES].some((d) => d.some(([bx, bz], i) => { if (!i) return false; const [ax, az] = d[i - 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t) < m; }));

export const CITY_X = [-300, -180, -60, 60, 180, 300];
export const CITY_Z = [-80, 40, 160, 280, 400];
export const SUB_X = [-300, -180, -60, 60, 180];
export const SUB_Z = [-200, -320];
export const IND_X = [500, 640, 780];
export const IND_Z = [200, 330, 460];

export type RoadKind = 'street' | 'highway' | 'dirt';
export interface RoadNode extends V2 { id: string; light?: boolean }
export interface RoadDef { id: string; a: string; b: string; via: V2[]; kind: RoadKind; width: number }

export const NODES: Record<string, RoadNode> = {};
export const ROADS: RoadDef[] = [];
const node = (id: string, x: number, z: number, light = false) => (NODES[id] = { id, x, z, light });
const road = (a: string, b: string, kind: RoadKind, via: [number, number][] = [], width = kind === 'dirt' ? 9 : 12) =>
  ROADS.push({ id: `${a}>${b}`, a, b, kind, width, via: via.map(([x, z]) => ({ x, z })) });
function grid(p: string, X: number[], Z: number[], light: (i: number, j: number) => boolean) {
  X.forEach((x, i) => Z.forEach((z, j) => node(`${p}${i}${j}`, x, z, light(i, j))));
  X.forEach((_, i) => Z.forEach((_z, j) => {
    if (i + 1 < X.length) road(`${p}${i}${j}`, `${p}${i + 1}${j}`, 'street');
    if (j + 1 < Z.length) road(`${p}${i}${j}`, `${p}${i}${j + 1}`, 'street');
  }));
}
grid('c', CITY_X, CITY_Z, (i, j) => i > 0 && i < 5 && j > 0 && j < 4);
grid('s', SUB_X, SUB_Z, () => false);
grid('i', IND_X, IND_Z, () => false);

node('air', -470, 160); node('sw', -330, 600); node('beach', -60, 640); node('se', 330, 620);
node('track', 330, -60); node('ne', 310, -480); node('pass', -60, -455); node('forest', -430, -430); node('west', -470, -150);
node('pier', 180, 655); node('summit', -150, -735);

road('s10', 'c10', 'highway'); road('s30', 'c30', 'highway'); road('s40', 'c40', 'highway');
road('c02', 'air', 'highway'); road('air', 'sw', 'highway', [[-462, 330], [-430, 490]]); road('sw', 'beach', 'highway', [[-200, 632]]);
road('beach', 'pier', 'highway', [[60, 652]]); road('pier', 'se', 'highway'); road('se', 'i02', 'highway', [[430, 560]]);
road('c24', 'beach', 'highway'); road('c44', 'pier', 'highway');
road('c52', 'i00', 'highway', [[400, 172]]); road('c50', 'track', 'highway'); road('track', 'i10', 'highway', [[470, 20], [610, 60]]);
road('track', 'ne', 'highway', [[322, -270]]); road('ne', 'pass', 'highway', [[130, -500]]); road('s21', 'pass', 'highway');
road('pass', 'forest', 'highway', [[-240, -430]]); road('forest', 'west', 'highway', [[-500, -300]]); road('west', 'air', 'highway', [[-452, 0]]);
road('s01', 'forest', 'street', [[-360, -390]]);
node('bridge', 660, 690); road('se', 'bridge', 'highway', [[440, 686], [555, 712]]); road('bridge', 'i22', 'highway', [[738, 632], [778, 550]]);
/* the roads out to the crossings */ node('xwest', -806, 560); road('sw', 'xwest', 'highway', [[-430, 572], [-560, 556], [-690, 560]]); node('xeast', 872, -44); road('i20', 'xeast', 'highway', [[826, 166], [846, 100], [848, 16]]); node('xsouth', 132, 846); road('pier', 'xsouth', 'highway', [[160, 690], [144, 740], [140, 790]]);
road('pass', 'summit', 'dirt', [[70, -570], [130, -690], [50, -810], [-100, -860], [-250, -800], [-300, -690], [-235, -595], [-120, -590], [-55, -670], [-80, -750]]);
road('forest', 'west', 'dirt', [[-560, -520], [-700, -560], [-790, -440], [-720, -300], [-590, -260]]);

/** Racing circuit centre line (closed), run clockwise as listed. */
export const CIRCUIT: V2[] = ([
  [450, -100], [600, -96], [735, -100], [808, -140], [812, -215], [755, -258], [680, -240], [620, -205], [560, -232], [585, -305],
  [690, -335], [795, -352], [818, -430], [765, -500], [640, -512], [560, -462], [500, -405], [448, -452], [404, -430], [412, -330], [432, -240], [392, -160],
] as [number, number][]).map(([x, z]) => ({ x, z }));
export const CIRCUIT_WIDTH = 15;

export const RUNWAY = { x: -705, z0: -190, z1: 490, w: 42 };
export const TAXI = { x: -620, w: 20 };

/** Superellipse radius: a rounded-square island. */
export const COAST = 905;
export const ISLET = { x: 960, z: 860, r: 95 };
/** Suspension bridge from the shore to the islet. */
export const BRIDGE = { a: { x: 664.5, z: 692.6 }, b: { x: 916, z: 838 } };
export const WRECK = { x: 560, z: 1090 };
export const PEAK = { x: -150, z: -725, r: 270, h: 118 };

/** Solid platforms reaching over the water (axis aligned). */
export interface Deck { id: string; x: number; z: number; hx: number; hz: number; y: number; wood?: boolean }
export const DECKS: Deck[] = [
  { id: 'harbour', x: 925, z: 330, hx: 105, hz: 16, y: 4 },
  { id: 'harbour2', x: 1012, z: 280, hx: 18, hz: 66, y: 4 },
  { id: 'pier', x: 180, z: 868, hx: 9, hz: 105, y: 3.4, wood: true },
  { id: 'pierhead', x: 180, z: 985, hx: 30, hz: 24, y: 3.4, wood: true },
  { id: 'marina', x: -200, z: 860, hx: 4, hz: 90, y: 1.6, wood: true },
  { id: 'marinaT', x: -200, z: 950, hx: 46, hz: 4, y: 1.6, wood: true }, { id: 'cruise', x: -294, z: 950, hx: 48, hz: 4, y: 1.6, wood: true },
];

export interface Place { id: string; name: string; x: number; z: number; yaw: number; icon: string }
const HP = Math.PI / 2;
/** Interactive places. Positions are kerbside markers the player walks or drives into. */
export const PLACES: Place[] = [
  { id: 'home', name: 'Your house', x: -240, z: -211, yaw: 0, icon: 'home' },
  { id: 'garage', name: 'Respray & Mods', x: -240, z: 291, yaw: 0, icon: 'spray' },
  { id: 'dealer', name: 'Island Motors', x: 240, z: 291, yaw: 0, icon: 'car' },
  { id: 'hospital', name: 'Hospital', x: 120, z: 51, yaw: 0, icon: 'health' },
  { id: 'police', name: 'Police station', x: -120, z: 51, yaw: 0, icon: 'police' },
  { id: 'diner', name: 'Corner Diner', x: 71, z: -20, yaw: HP, icon: 'food' },
  { id: 'clothes', name: 'Threads Clothing', x: -71, z: 100, yaw: -HP, icon: 'clothes' },
  { id: 'arms', name: 'Harbour Arms', x: -291, z: 100, yaw: HP, icon: 'target' },
  { id: 'taxi', name: 'Taxi depot', x: 291, z: 100, yaw: -HP, icon: 'taxi' },
  { id: 'depot', name: 'Harbour Freight', x: 651, z: 260, yaw: HP, icon: 'box' },
  { id: 'raceway', name: 'Island Raceway', x: 520, z: -70, yaw: 0, icon: 'flag' },
  { id: 'airfield', name: 'Airfield', x: -545, z: 160, yaw: 0, icon: 'plane' },
  { id: 'marina', name: 'Marina', x: -185, z: 745, yaw: 0, icon: 'boat' },
  { id: 'bank', name: 'Island Bank', x: 49, z: 100, yaw: -HP, icon: 'bank' }, { id: 'jewel', name: 'Tidewater Jewels', x: 0, z: 149, yaw: Math.PI, icon: 'gem' },
  { id: 'store1', name: 'Corner Store', x: 169, z: -20, yaw: -HP, icon: 'cart' }, { id: 'store2', name: 'Corner Store', x: -191, z: 220, yaw: -HP, icon: 'cart' }, { id: 'store3', name: 'Corner Store', x: 191, z: 220, yaw: HP, icon: 'cart' },
  { id: 'club', name: 'Club Neon', x: 71, z: 220, yaw: HP, icon: 'music' }, { id: 'casino', name: 'Palm Casino', x: 169, z: 220, yaw: -HP, icon: 'dice' }, { id: 'bar', name: 'The Anchor', x: -71, z: 220, yaw: -HP, icon: 'glass' }, { id: 'hotel', name: 'Bayview Hotel', x: -169, z: 220, yaw: HP, icon: 'bed' }, { id: 'seaside', name: 'Saltwind Hotel', x: -60, z: 681.5, yaw: Math.PI, icon: 'bed' },
  { id: 'bakery', name: 'Sol Bakery', x: 49, z: 140, yaw: -HP, icon: 'food' }, { id: 'noodle', name: 'Noodle Alley', x: 169, z: 180, yaw: -HP, icon: 'food' }, { id: 'pharmacy', name: 'City Pharmacy', x: 169, z: 140, yaw: -HP, icon: 'health' }, { id: 'books', name: 'Harbour Books', x: 49, z: 300, yaw: -HP, icon: 'eye' }, { id: 'records', name: 'Old Pier Records', x: -71, z: 380, yaw: -HP, icon: 'music' }, { id: 'petshop', name: 'Paws & Whiskers', x: 289, z: 142, yaw: -HP, icon: 'heart' }, { id: 'arcade', name: 'Pixel Palace', x: 289, z: 180, yaw: -HP, icon: 'dice' },
  { id: 'office', name: 'Meridian Tower', x: -49, z: 100, yaw: HP, icon: 'key' }, { id: 'mall', name: 'Palmview Galleria', x: 191, z: 100, yaw: HP, icon: 'clothes' },
  { id: 'gym', name: 'Ironside Gym', x: -71, z: 340, yaw: -HP, icon: 'gym' }, { id: 'estate', name: 'Island Estates', x: 49, z: -20, yaw: -HP, icon: 'key' }, { id: 'chop', name: 'Chop shop', x: 629, z: 400, yaw: -HP, icon: 'wrench' },
  { id: 'skyline', name: 'Skyline rooftop pool', x: 0, z: 291, yaw: Math.PI, icon: 'glass' }, { id: 'rail1', name: 'Foundry Street station', x: 565, z: 190.2, yaw: Math.PI, icon: 'train' }, { id: 'rail2', name: 'Harbour Road station', x: 715, z: 469.8, yaw: 0, icon: 'train' },
  { id: 'skydive', name: 'Skydive Island City', x: -545, z: 105, yaw: 0, icon: 'chute' }, { id: 'paraglide', name: 'Ember Paragliding', x: -165, z: -722, yaw: 0, icon: 'chute' }, { id: 'balloon', name: 'Skylark Balloons', x: -240, z: -186, yaw: 0, icon: 'chute' }, { id: 'surfshack', name: 'Surf Shack', x: -20, z: 838, yaw: 0, icon: 'wave' }, { id: 'divecentre', name: 'Dive Centre', x: -160, z: 838, yaw: 0, icon: 'fish' }, { id: 'snowhut', name: 'Alba Snow Sports', x: 362, z: -650, yaw: 0, icon: 'flag' }, { id: 'jetski', name: 'Jet Ski Hire', x: 262, z: 838, yaw: 0, icon: 'wave' },
  ...HOMES.map((h) => ({ id: h.id, name: h.name, x: h.x, z: h.z + (h.id === 'palace' ? 6.6 : 1.8), yaw: 0, icon: 'home' })),
  ...NESTS.map((n) => ({ id: n.id, name: n.name, x: n.x, z: n.z, yaw: n.yaw, icon: 'home' })),
  { id: 'cricket', name: 'Island Cricket Ground', x: -198, z: 588, yaw: Math.PI, icon: 'ball' }, { id: 'football', name: 'Harbour Football Park', x: 231, z: 512, yaw: HP, icon: 'ball' }, { id: 'tennis', name: 'Centre Court', x: 398, z: 135, yaw: Math.PI, icon: 'ball' }, { id: 'tower', name: 'Aurora Tower', x: TOWER.x, z: TOWER.z + 9, yaw: Math.PI, icon: 'tower' },
  ...VIEWS.filter((v) => v.y == null).map((v) => ({ id: v.id, name: v.name, x: v.x, z: v.z, yaw: v.yaw, icon: 'eye' })), { id: 'cable', name: 'Alba cable car', x: CABLE.stop.x, z: CABLE.stop.z, yaw: 0.4, icon: 'cable' }, { id: 'cruise', name: 'Cruise ship Aurelia', x: GANGWAY.x, z: GANGWAY.z - 2, yaw: 0, icon: 'boat' },
];
/** Places on both islands. */
export const ALL_PLACES: Place[] = [...PLACES, ...DINO_PLACES, ...HAL_PLACES, ...VEY_PLACES, ...LAND_PLACES, ...FIELD_PLACES, ...CLINIC_PLACES, ...CROSS_PLACES];
export const placeById = (id: string) => ALL_PLACES.find((p) => p.id === id)!;

/** What each city block holds; key is column,row. Unlisted blocks are ordinary shops and offices. */
export const BLOCKS: Record<string, 'park' | 'police' | 'hospital' | 'garage' | 'dealer' | 'plaza' | 'parking'> = {
  '2,2': 'park', '1,1': 'police', '3,1': 'hospital', '0,3': 'garage', '4,3': 'dealer', '4,0': 'parking',
};
/** Blocks where towers stand. */
export const isDowntown = (i: number, j: number) => Math.abs(i - 2) + Math.abs(j - 1.6) < 2.3;

export function regionAt(x: number, z: number): string {
  const port = onField(x, z); if (port) return port.name;
  if (onIsle(x, z)) return isleRegion(x, z); if (onShip(x, z)) return 'Aurelia'; if (inHal(x, z)) return halRegion(x, z); if (inVey(x, z)) return veyRegion(x, z); { const l = landAt(x, z); if (l) return l.region(x - l.x, z - l.z); }
  if (x > 690 && x < 915 && Math.abs((x - 664.5) * 0.5 - (z - 692.6) * 0.866) < 14) return 'Lantern Bridge';
  if (x > 340 && x < 870 && z > -560 && z < -20) return 'Island Raceway';
  if (x > 440 && z > 130 && z < 560) return x > 830 ? 'Harbour' : 'Industrial District';
  if (x > PARADE.x0 && x < PARADE.x1 && z > 615 && z < 672) return PARADE.name; if (inNeonRow(x, z)) return NEON_ROW.name; if (Math.abs(x - BEACON.x) < 46 && Math.abs(z - BEACON.z) < 46) return BEACON.name; if (inOldTown(x, z) || (x > OLD_TOWN.x0 && x < OLD_TOWN.x1 && Math.abs(z - OLD_TOWN.street) < 13)) return OLD_TOWN.name;
  if (Math.abs(x) < 330 && z > -110 && z < 430) return Math.abs(x) < 190 && z > 20 && z < 300 ? 'Downtown' : 'City Outskirts';
  if (x > -355 && x < 235 && z > -375 && z <= -110) return 'Maple Suburb';
  if (x < -480 && z > -230 && z < 530) return 'Airport';
  for (const h of HOMES) if (Math.abs(x - h.x) < 38 && Math.abs(z - h.z) < 38) return h.name;
  for (const [id, a, b] of [['cricket', 82, 68], ['football', 64, 70], ['tennis', 42, 40], ['tower', 36, 66]] as const) { const p = PADS.find((q) => q.id === id)!; if (Math.abs(x - p.x) < a && Math.abs(z - p.z) < b) return PLACES.find((q) => q.id === id)!.name; }
  if (Math.abs(x - 330) < 90 && Math.abs(z + 672) < 66) return 'Mirror Lake';
  if (Math.hypot(x - ALBA.x, z - ALBA.z) < 190) return 'Mount Alba';
  if (Math.hypot(x - PEAK.x, z - PEAK.z) < 270) return 'Mount Ember';
  if (x < -340 && z < -200) return 'Pine Forest';
  if (Math.hypot(x - ISLET.x, z - ISLET.z) < 140) return 'Lighthouse Islet';
  if (Math.sqrt(Math.sqrt(x ** 4 + z ** 4)) > COAST) return 'Open Sea';
  if (z > 660) return 'Sunset Beach';
  return 'Countryside';
}

/** Cash machines on the pavements, and the spot where the beach party gathers after dark. */
export const ATMS = [{ x: 47.2, z: 72, yaw: HP }, { x: -167.4, z: 78, yaw: -HP }, { x: 167.4, z: 90, yaw: HP }, { x: -72.6, z: 310, yaw: HP }, { x: 190, z: 6, yaw: -HP }, { x: -47.4, z: -44, yaw: -HP }];
export const PARTY = { x: 60, z: 752 };
/** Rooftop pool above the Skyline tower. Pool, dance floor and lift are measured from the middle of the roof. */
export const ROOF = { x: 0, z: 340, y: 48.6, half: 19, pool: { x: -5, z: 7.4, hx: 8.6, hz: 4.6 }, dance: { x: -5, z: -7.6 }, lift: { x: 11, z: -14.4 } };
/** Water level of a pool above the ground, or null. */
/** Mirror Lake bears people while this is on. */ export const ICE = { on: false };
export const poolAt = (x: number, y: number, z: number) => inTube(x, y, z) ? -99 : /* dry under the glass of the palace */ inHal(x, z) && inNacre(x, y, z) ? -99 : inVey(x, z) ? (y > TARN.y - 6 && y < TARN.y + 4 ? tarnAt(x - VEY.x, z - VEY.z) : null) : landAt(x, z) ? landPool(x, y, z) : (Math.abs(x - ROOF.x - ROOF.pool.x) < ROOF.pool.hx && Math.abs(z - ROOF.z - ROOF.pool.z) < ROOF.pool.hz && y > ROOF.y - 3 && y < ROOF.y + 3 ? ROOF.y - 0.18 : !ICE.on && Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) < 1.12 && y > LAKE.y - 5 && y < LAKE.y + 4 ? LAKE.y : homeWater(x, y, z));
const POOLS = [...HOMES.map((h) => ({ ...homePool(h), y: h.y })), CLUB, ...HAL_POOLS.map((p) => ({ ...hal(p.x, p.z), hx: p.hx, hz: p.hz, y: p.floor, top: p.top + 0.18 })), { ...aboard(SHIP_POOL.u, SHIP_POOL.v), hx: SHIP_POOL.hu, hz: SHIP_POOL.hv, y: SHIP.top, top: SHIP_POOL.top }];
const homeWater = (x: number, y: number, z: number) => { for (const p of POOLS) { if (Math.abs(x - p.x) < p.hx && Math.abs(z - p.z) < p.hz && y > p.y - 1 && y < p.top + 3) return p.top - 0.18 + (inHal(x, z) ? lifted(x - HAL.x, z - HAL.z) : 0); } return null; };

/** Pools with clear water one can swim in, where they stand in the world: middle, half sizes, floor and rim. The one on the ship goes wherever it sails, so it has its own. */
export const BASINS: { x: number; z: number; hx: number; hz: number; y: number; top: number; waves?: boolean }[] = [...HOMES.map((h) => ({ ...homePool(h), y: h.y + 0.17 })), { x: CLUB.x, z: CLUB.z, hx: CLUB.hx, hz: CLUB.hz, top: CLUB.top, y: CLUB.y + 0.11 }, { x: ROOF.x + ROOF.pool.x, z: ROOF.z + ROOF.pool.z, hx: ROOF.pool.hx, hz: ROOF.pool.hz, y: ROOF.y - 2.2, top: ROOF.y }, ...HAL_POOLS.map((p) => ({ ...hal(p.x, p.z), hx: p.hx, hz: p.hz, y: p.floor, top: p.top + 0.18, waves: p.id === 'waves' }))];
/** Stunt ramps. Yaw is the direction of travel. */
export const JUMPS = [{ x: -300, z: 730, yaw: HP }, { x: 118, z: 735, yaw: -HP }, { x: -590, z: 460, yaw: Math.PI }, { x: 640, z: 555, yaw: -HP }, { x: 405, z: 300, yaw: -HP }, { x: -400, z: 250, yaw: 0 }];
/** Hidden gems. Those with y sit on the sea floor or up high. */
export const TREASURE: { x: number; z: number; y?: number }[] = [{ x: 0, z: 232 }, { x: -640, z: -428 }, { x: -158, z: -744 }, { x: 963, z: 868 }, { x: 180, z: 1004 }, { x: -200, z: 953 }, { x: 1012, z: 338 }, { x: 806, z: 278 }, { x: -540, z: 128 }, { x: 556, z: 1075, y: -1 }, { x: 700, z: 1050, y: -1 }, { x: -820, z: 60 }, { x: 610, z: -300 }, { x: -420, z: 566 }, { x: 240, z: -20 }];
/** Craft that wait at the airfield and marina, free for anyone bold enough. */
export const AMBIENT: { def: string; x: number; z: number; yaw: number; paint?: string }[] = [{ def: 'heli', x: -590, z: -80, yaw: -HP, paint: '#2f6fd0' }, { def: 'prop', x: -582, z: 40, yaw: -HP, paint: '#d8433f' }, { def: 'prop', x: -582, z: 2, yaw: -HP, paint: '#2fa36b' }, { def: 'jet', x: -585, z: 250, yaw: Math.PI, paint: '#f4f4f6' }, { def: 'cargoheli', x: -590, z: 395, yaw: -HP, paint: '#f0b429' }, { def: 'speedboat', x: -190, z: 880, yaw: 0 }, { def: 'raceboat', x: -212, z: 880, yaw: 0 }, { def: 'jetski', x: -190, z: 905, yaw: 0, paint: '#f0b429' }, { def: 'jetski', x: 165, z: 905, yaw: 0, paint: '#d8433f' }, { def: 'fishing', x: -212, z: 905, yaw: 0 }, { def: 'sub', x: 985, z: 372, yaw: 0 }, { def: 'formula', x: 584, z: -66, yaw: HP, paint: '#d8433f' }, { def: 'dirtbike', x: -632, z: -436, yaw: 0, paint: '#2fa36b' }, { def: 'tractor', x: 90, z: 470, yaw: 1 }, { def: 'limo', x: 21, z: 562, yaw: 0.5, paint: '#1a1a1f' }, { def: 'hyper', x: -399, z: 756, yaw: 0.6, paint: '#1f5fd0' }, { def: 'sports', x: -407, z: 760, yaw: 0.6, paint: '#f4f4f6' }, { def: 'suvlux', x: 156, z: -598, yaw: 0.6, paint: '#20302a' }, ...DINO_AMBIENT];

/** Height of a still lake close by, or 0. */
export const lakeNear = (x: number, z: number) => (Math.hypot(x - LAKE.x, z - LAKE.z) < 130 ? LAKE.y : Math.hypot(x - VEY.x - TARN.x, z - VEY.z - TARN.z) < 100 ? TARN.y : landLake(x, z));
