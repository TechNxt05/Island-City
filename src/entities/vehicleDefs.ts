import type { CarSpec } from '../physics/car';
import type { CraftSpec } from '../physics/craft';

export type VehicleClass = 'car' | 'sport' | 'offroad' | 'heavy' | 'service' | 'bike' | 'race' | 'boat' | 'air' | 'sub';
type Handling = Pick<CarSpec, 'mass' | 'accel' | 'top' | 'brake' | 'steer' | 'grip' | 'drive' | 'offroad'> & { suspension?: number };
export interface VehicleDef {
  id: string; name: string; cls: VehicleClass; price: number; health: number;
  /** Baked model, or a builder id from craftModels. */
  model?: string; built?: string; scale?: [number, number, number];
  handling?: Handling; craft?: CraftSpec;
  /** Where the head and tail lamps are: side, height, forward. */
  lamps?: { head: [number, number, number]; tail: [number, number, number] };
  /** Roof lights: height and distance forward. */
  beacon?: [number, number];
  /** Can be repainted. */
  paint?: boolean; /** Back wheels are a different size from the front ones. */ twoSizes?: boolean; siren?: boolean; engine: 'car' | 'sport' | 'truck' | 'bike' | 'boat' | 'heli' | 'prop' | 'jet' | 'sub' | /** No engine at all. */ 'cycle';
}
const S: [number, number, number] = [1.42, 1.42, 1.75];
const H = (mass: number, accel: number, top: number, grip: number, drive: CarSpec['drive'], offroad: number, o: Partial<Handling> = {}): Handling => ({ mass, accel, top, brake: 21, steer: 0.6, grip, drive, offroad, ...o });
const car = (id: string, name: string, cls: VehicleClass, model: string, price: number, handling: Handling, o: Partial<VehicleDef> = {}): VehicleDef => ({ id, name, cls, model: 'car/' + model, scale: S, price, handling, health: 100, paint: true, engine: 'car', ...o });
/** Uses one of the detailed models built by tools/cars. */
const auto = (name: string, o: Partial<VehicleDef> = {}): Partial<VehicleDef> => ({ model: 'auto/' + name, scale: [1, 1, 1], ...o });
const craft = (id: string, name: string, cls: VehicleClass, price: number, spec: CraftSpec, engine: VehicleDef['engine'], o: Partial<VehicleDef> = {}): VehicleDef => ({ id, name, cls, price, craft: spec, engine, health: 100, ...o });

const list: VehicleDef[] = [
  car('sedan', 'Corvan', 'car', 'sedan', 4000, H(1300, 8.6, 41, 2.2, 'front', 0.35), auto('saloon', { lamps: { head: [0.65, 0.7, 2.13], tail: [0.72, 0.85, -2.19] } })),
  car('hatch', 'Pico GT', 'sport', 'hatchback-sports', 9500, H(1100, 11, 49, 2.5, 'front', 0.3), auto('hatch', { lamps: { head: [0.65, 0.67, 1.85], tail: [0.7, 0.86, -1.9] } })),
  car('sports', 'Viento', 'sport', 'sedan-sports', 22000, H(1250, 13.5, 58, 2.75, 'rear', 0.2), auto('sports', { lamps: { head: [0.72, 0.61, 1.95], tail: [0.6, 0.735, -2.16] }, engine: 'sport' })),
  car('cruiser', 'Nomad', 'offroad', 'suv', 16000, H(2200, 9.8, 42, 2.3, 'all', 0.9, { suspension: 0.42 }), auto('cruiser', { lamps: { head: [0.72, 0.9, 2.25], tail: [0.78, 0.98, -2.35] }, health: 160 })),
  car('muscle', 'Brawler V8', 'sport', 'sedan-sports', 19000, H(1650, 13.2, 54, 2.35, 'rear', 0.25), auto('muscle', { lamps: { head: [0.66, 0.675, 2.25], tail: [0.62, 0.8, -2.35] }, engine: 'sport' })),
  car('gtr', 'Ronin R', 'sport', 'sedan-sports', 28000, H(1600, 14.6, 60, 2.95, 'all', 0.3), auto('gtr', { lamps: { head: [0.66, 0.69, 2.1], tail: [0.61, 0.8, -2.25] }, engine: 'sport' })),
  car('limo', 'Regent', 'car', 'suv-luxury', 42000, H(2500, 10.4, 50, 2.3, 'rear', 0.3), auto('limo', { lamps: { head: [0.67, 0.87, 2.6], tail: [0.7, 0.84, -2.8] }, health: 150 })),
  car('wedge', 'Vespera', 'sport', 'race-future', 52000, H(1400, 16, 66, 3.1, 'all', 0.12, { suspension: 0.22 }), auto('wedge', { lamps: { head: [0.72, 0.55, 1.95], tail: [0.7, 0.79, -2.2] }, engine: 'sport' })),
  car('suv', 'Ridgeback', 'offroad', 'suv', 12000, H(1900, 9.6, 41, 2.3, 'all', 0.85, { suspension: 0.42 }), auto('suv', { lamps: { head: [0.75, 0.905, 2.15], tail: [0.85, 0.98, -2.17] }, health: 140 })),
  car('suvlux', 'Baron', 'offroad', 'suv-luxury', 18000, H(2000, 10.6, 46, 2.35, 'all', 0.7, { suspension: 0.38 }), auto('suvlux', { lamps: { head: [0.75, 0.845, 2.15], tail: [0.7, 0.92, -2.3] }, health: 140 })),
  car('pickup', 'Hauler', 'offroad', 'truck', 8000, H(1800, 9.2, 39, 2.2, 'all', 0.85, { suspension: 0.42 }), auto('pickup', { lamps: { head: [0.8, 0.93, 2.7], tail: [0.89, 0.95, -2.9] }, health: 140 })),
  car('van', 'Boxer Van', 'heavy', 'van', 6000, H(1900, 7.2, 35, 2, 'front', 0.3), auto('van', { lamps: { head: [0.7, 0.8, 2.35], tail: [0.89, 0.97, -2.68] }, health: 130 })),
  car('flatbed', 'Flatbed', 'heavy', 'truck-flat', 7500, H(2300, 7, 33, 2, 'rear', 0.4), auto('flatbed', { lamps: { head: [0.87, 0.785, 3.2], tail: [0.93, 0.8, -3.28] }, health: 150, engine: 'truck' })),
  car('taxi', 'Island Cab', 'service', 'taxi', 5500, H(1350, 9, 43, 2.3, 'rear', 0.35), auto('taxi', { lamps: { head: [0.65, 0.7, 2.13], tail: [0.72, 0.85, -2.19] }, paint: false })),
  car('police', 'Police Cruiser', 'service', 'police', 16000, H(1500, 11.8, 52, 2.65, 'all', 0.5), auto('police', { lamps: { head: [0.65, 0.7, 2.13], tail: [0.72, 0.85, -2.19] }, paint: false, siren: true, health: 150, beacon: [1.56, -0.2] })),
  car('ambulance', 'Ambulance', 'service', 'ambulance', 14000, H(2300, 8.6, 41, 2.2, 'rear', 0.35), auto('ambulance', { lamps: { head: [0.7, 0.8, 2.35], tail: [0.89, 0.97, -2.68] }, paint: false, siren: true, health: 160, engine: 'truck', beacon: [2.46, 0.3] })),
  car('firetruck', 'Fire Engine', 'heavy', 'firetruck', 26000, H(4200, 7.6, 36, 2.2, 'all', 0.4), auto('firetruck', { lamps: { head: [0.87, 0.785, 3.2], tail: [0.93, 0.8, -3.28] }, paint: false, siren: true, health: 260, engine: 'truck', beacon: [2.86, 2.2] })),
  car('delivery', 'Box Truck', 'heavy', 'delivery', 11000, H(2900, 6.8, 33, 2, 'rear', 0.35), auto('delivery', { lamps: { head: [0.87, 0.785, 3.2], tail: [0.93, 0.8, -3.28] }, health: 180, engine: 'truck' })),
  car('garbage', 'Garbage Truck', 'heavy', 'garbage-truck', 13000, H(4000, 6.2, 29, 2.1, 'rear', 0.4), auto('garbage', { lamps: { head: [0.87, 0.785, 3.2], tail: [0.93, 0.8, -3.28] }, health: 240, engine: 'truck' })),
  car('tractor', 'Old Tractor', 'offroad', 'tractor', 3000, H(2100, 6.5, 17, 2.3, 'rear', 1), auto('tractor', { lamps: { head: [0.16, 1.13, 1.95], tail: [0.86, 1.28, -1.7] }, health: 180, engine: 'truck', twoSizes: true })),
  car('estate', 'Corvan Estate', 'car', 'sedan', 5000, H(1420, 8.4, 41, 2.2, 'front', 0.4), auto('estate', { lamps: { head: [0.65, 0.7, 2.13], tail: [0.72, 0.85, -2.25] } })),
  car('classic', 'Marlowe 62', 'car', 'sedan', 24000, H(1350, 8.2, 38, 2.0, 'rear', 0.3), auto('classic', { lamps: { head: [0.635, 0.665, 2.2], tail: [0.66, 0.72, -2.4] } })),
  car('formula', 'Apex F1', 'race', 'race', 90000, H(780, 19, 76, 3.7, 'rear', 0.05, { suspension: 0.14 }), auto('formula', { lamps: { head: [0.1, 0.3, 2.6], tail: [0.02, 0.4, -2.3] }, engine: 'sport', twoSizes: true })),
  car('hyper', 'Seraph', 'race', 'race-future', 65000, H(980, 17, 71, 3.3, 'all', 0.1, { suspension: 0.16 }), auto('hyper', { lamps: { head: [0.66, 0.62, 1.95], tail: [0.6, 0.7, -2.2] }, engine: 'sport' })),
  car('ladybird', 'Dotty', 'car', 'hatchback-sports', 9000, H(1100, 9.5, 40, 2.5, 'front', 0.4), auto('hatch', { lamps: { head: [0.65, 0.67, 1.85], tail: [0.7, 0.86, -1.9] } })),
  car('bumble', 'Bumble', 'car', 'sedan', 9000, H(1350, 8.8, 40, 2.3, 'front', 0.45), auto('estate', { lamps: { head: [0.65, 0.7, 2.13], tail: [0.72, 0.85, -2.25] } })),
  car('hopper', 'Hopper', 'offroad', 'suv', 14000, H(1850, 9.8, 40, 2.35, 'all', 0.9, { suspension: 0.5 }), auto('suv', { lamps: { head: [0.75, 0.905, 2.15], tail: [0.85, 0.98, -2.17] }, health: 140 })),
  car('tabby', 'Whiskers', 'car', 'sedan', 12000, H(1350, 9, 40, 2.2, 'rear', 0.35), auto('classic', { lamps: { head: [0.635, 0.665, 2.2], tail: [0.66, 0.72, -2.4] } })),
  { id: 'cycle', name: 'Petal bicycle', cls: 'bike', price: 250, health: 60, built: 'cycle', engine: 'cycle', paint: true, handling: H(240, 4.2, 9.5, 2.6, 'rear', 0.7) },
  { id: 'streetbike', name: 'Wasp 400', cls: 'bike', price: 5000, health: 70, built: 'streetbike', engine: 'bike', paint: true, handling: H(320, 12.5, 47, 2.5, 'rear', 0.4) },
  { id: 'sportbike', name: 'Falcon RR', cls: 'bike', price: 16000, health: 70, built: 'sportbike', engine: 'bike', paint: true, handling: H(300, 16.5, 63, 2.9, 'rear', 0.2) },
  { id: 'dirtbike', name: 'Mudhopper', cls: 'bike', price: 4500, health: 80, built: 'dirtbike', engine: 'bike', paint: true, handling: H(260, 12, 37, 2.6, 'rear', 1, { suspension: 0.45 }) },
  { id: 'dunequad', name: 'Jackal 350', cls: 'offroad', price: 3800, health: 90, built: 'dunequad', engine: 'bike', paint: true, handling: H(340, 11.5, 31, 2.4, 'all', 1, { suspension: 0.34 }) },
  { id: 'sandbug', name: 'Sand Viper', cls: 'offroad', price: 11000, health: 130, built: 'sandbug', engine: 'sport', paint: true, handling: H(780, 13.5, 42, 2.5, 'all', 1, { suspension: 0.5 }) },
  craft('speedboat', 'Marlin', 'boat', 15000, { kind: 'boat', mass: 1500, half: { x: 1.3, y: 0.7, z: 3 }, cy: 0.7, accel: 11, top: 27, turn: 1.15, draft: 0.45 }, 'boat', { model: 'water/boat-speed-a', scale: [1.5, 1.5, 1.8] }),
  craft('raceboat', 'Barracuda', 'boat', 34000, { kind: 'boat', mass: 1300, half: { x: 1.3, y: 0.65, z: 3.6 }, cy: 0.65, accel: 15, top: 38, turn: 1.2, draft: 0.4 }, 'boat', { model: 'water/boat-speed-j', scale: [1.5, 1.5, 1.7] }),
  craft('fishing', 'Old Salt', 'boat', 7000, { kind: 'boat', mass: 2600, half: { x: 1.6, y: 0.9, z: 3.4 }, cy: 0.9, accel: 6, top: 15, turn: 0.9, draft: 0.7 }, 'boat', { model: 'water/boat-fishing-small', scale: [1.9, 1.9, 1.9], health: 150 }),
  craft('jetski', 'Splash', 'boat', 6000, { kind: 'boat', mass: 380, half: { x: 0.6, y: 0.5, z: 1.5 }, cy: 0.45, accel: 17, top: 30, turn: 1.8, draft: 0.35 }, 'bike', { built: 'jetski', health: 70 }),
  craft('heli', 'Sparrow', 'air', 60000, { kind: 'heli', mass: 1400, half: { x: 1.1, y: 1.3, z: 2.4 }, cy: 1.3, accel: 14, top: 42, turn: 1.25, climb: 13 }, 'heli', { built: 'heli' }),
  craft('cargoheli', 'Goliath', 'air', 120000, { kind: 'heli', mass: 4200, half: { x: 1.6, y: 1.8, z: 5 }, cy: 1.8, accel: 8, top: 34, turn: 0.8, climb: 9 }, 'heli', { built: 'cargoheli', health: 220 }),
  craft('prop', 'Skylark', 'air', 45000, { kind: 'plane', mass: 1000, half: { x: 1, y: 1, z: 3.2 }, cy: 1, accel: 9, top: 58, turn: 0.85, stall: 25 }, 'prop', { built: 'prop' }),
  craft('jet', 'Comet Jet', 'air', 180000, { kind: 'plane', mass: 3800, half: { x: 1.2, y: 1.2, z: 6 }, cy: 1.2, accel: 15, top: 110, turn: 0.62, stall: 40 }, 'jet', { built: 'jet', health: 140 }),
  craft('sub', 'Nautilus', 'sub', 75000, { kind: 'sub', mass: 5000, half: { x: 1.4, y: 1.4, z: 3.6 }, cy: 1.4, accel: 6, top: 15, turn: 0.75, climb: 6 }, 'sub', { built: 'sub', health: 200 }),
];
export const DEFS: Record<string, VehicleDef> = Object.fromEntries(list.map((d) => [d.id, d]));
export const DEF_LIST = list;
export const TRAFFIC = { city: ['sedan', 'sedan', 'estate', 'classic', 'hatch', 'suv', 'suvlux', 'cruiser', 'pickup', 'van', 'taxi', 'taxi', 'sports', 'muscle', 'gtr', 'limo', 'wedge', 'delivery', 'streetbike', 'ambulance', 'garbage'], country: ['sedan', 'estate', 'classic', 'pickup', 'suv', 'cruiser', 'muscle', 'tractor', 'van', 'flatbed', 'sports', 'dirtbike'], industrial: ['delivery', 'flatbed', 'van', 'pickup', 'garbage', 'sedan'] };
export const PAINTS = ['#d8433f', '#2f6fd0', '#2fa36b', '#f0b429', '#f4f4f6', '#2b2d36', '#8d95a5', '#ef7d34', '#7b52c7', '#2bb3b1', '#e86aa6', '#6b3f2a'];
