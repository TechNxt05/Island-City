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
  /** Can be repainted. */
  paint?: boolean; siren?: boolean; engine: 'car' | 'sport' | 'truck' | 'bike' | 'boat' | 'heli' | 'prop' | 'jet' | 'sub';
}
const S: [number, number, number] = [1.42, 1.42, 1.75];
const H = (mass: number, accel: number, top: number, grip: number, drive: CarSpec['drive'], offroad: number, o: Partial<Handling> = {}): Handling => ({ mass, accel, top, brake: 21, steer: 0.6, grip, drive, offroad, ...o });
const car = (id: string, name: string, cls: VehicleClass, model: string, price: number, handling: Handling, o: Partial<VehicleDef> = {}): VehicleDef => ({ id, name, cls, model: 'car/' + model, scale: S, price, handling, health: 100, paint: true, engine: 'car', ...o });
/** Uses one of the detailed models built by tools/cars. */
const auto = (name: string, o: Partial<VehicleDef> = {}): Partial<VehicleDef> => ({ model: 'auto/' + name, scale: [1, 1, 1], ...o });
const craft = (id: string, name: string, cls: VehicleClass, price: number, spec: CraftSpec, engine: VehicleDef['engine'], o: Partial<VehicleDef> = {}): VehicleDef => ({ id, name, cls, price, craft: spec, engine, health: 100, ...o });

const list: VehicleDef[] = [
  car('sedan', 'Corvan', 'car', 'sedan', 4000, H(1300, 8.6, 41, 2.2, 'front', 0.35), auto('saloon', { lamps: { head: [0.65, 0.7, 2.13], tail: [0.72, 0.85, -2.19] } })),
  car('hatch', 'Pico GT', 'sport', 'hatchback-sports', 9500, H(1100, 11, 49, 2.5, 'front', 0.3)),
  car('sports', 'Viento', 'sport', 'sedan-sports', 22000, H(1250, 13.5, 58, 2.75, 'rear', 0.2), { engine: 'sport' }),
  car('suv', 'Ridgeback', 'offroad', 'suv', 12000, H(1900, 9.6, 41, 2.3, 'all', 0.85, { suspension: 0.42 }), { health: 140 }),
  car('suvlux', 'Baron', 'offroad', 'suv-luxury', 18000, H(2000, 10.6, 46, 2.35, 'all', 0.7, { suspension: 0.38 }), { health: 140 }),
  car('pickup', 'Hauler', 'offroad', 'truck', 8000, H(1800, 9.2, 39, 2.2, 'all', 0.85, { suspension: 0.42 }), { health: 140 }),
  car('van', 'Boxer Van', 'heavy', 'van', 6000, H(1900, 7.2, 35, 2, 'front', 0.3), { health: 130 }),
  car('flatbed', 'Flatbed', 'heavy', 'truck-flat', 7500, H(2300, 7, 33, 2, 'rear', 0.4), { health: 150, engine: 'truck' }),
  car('taxi', 'Island Cab', 'service', 'taxi', 5500, H(1350, 9, 43, 2.3, 'rear', 0.35), { paint: false }),
  car('police', 'Police Cruiser', 'service', 'police', 16000, H(1500, 11.8, 52, 2.65, 'all', 0.5), { paint: false, siren: true, health: 150 }),
  car('ambulance', 'Ambulance', 'service', 'ambulance', 14000, H(2300, 8.6, 41, 2.2, 'rear', 0.35), { paint: false, siren: true, health: 160, engine: 'truck' }),
  car('firetruck', 'Fire Engine', 'heavy', 'firetruck', 26000, H(4200, 7.6, 36, 2.2, 'all', 0.4), { paint: false, siren: true, health: 260, engine: 'truck', scale: [1.6, 1.6, 2.1] }),
  car('delivery', 'Box Truck', 'heavy', 'delivery', 11000, H(2900, 6.8, 33, 2, 'rear', 0.35), { health: 180, engine: 'truck', scale: [1.55, 1.55, 1.95] }),
  car('garbage', 'Garbage Truck', 'heavy', 'garbage-truck', 13000, H(4000, 6.2, 29, 2.1, 'rear', 0.4), { health: 240, engine: 'truck', scale: [1.55, 1.55, 2] }),
  car('tractor', 'Old Tractor', 'offroad', 'tractor', 3000, H(2100, 6.5, 17, 2.3, 'rear', 1), { health: 180, engine: 'truck', scale: [1.5, 1.5, 1.6] }),
  car('formula', 'Apex F1', 'race', 'race', 90000, H(780, 19, 76, 3.7, 'rear', 0.05, { suspension: 0.14 }), { engine: 'sport', scale: [1.55, 1.45, 1.8] }),
  car('hyper', 'Seraph', 'race', 'race-future', 65000, H(980, 17, 71, 3.3, 'all', 0.1, { suspension: 0.16 }), { engine: 'sport', scale: [1.6, 1.5, 1.8] }),
  { id: 'streetbike', name: 'Wasp 400', cls: 'bike', price: 5000, health: 70, built: 'streetbike', engine: 'bike', paint: true, handling: H(320, 12.5, 47, 2.5, 'rear', 0.4) },
  { id: 'sportbike', name: 'Falcon RR', cls: 'bike', price: 16000, health: 70, built: 'sportbike', engine: 'bike', paint: true, handling: H(300, 16.5, 63, 2.9, 'rear', 0.2) },
  { id: 'dirtbike', name: 'Mudhopper', cls: 'bike', price: 4500, health: 80, built: 'dirtbike', engine: 'bike', paint: true, handling: H(260, 12, 37, 2.6, 'rear', 1, { suspension: 0.45 }) },
  craft('speedboat', 'Marlin', 'boat', 15000, { kind: 'boat', mass: 1500, half: { x: 1.3, y: 0.7, z: 3 }, cy: 0.7, accel: 11, top: 27, turn: 1.15, draft: 0.45 }, 'boat', { model: 'water/boat-speed-a', scale: [1.5, 1.5, 1.8] }),
  craft('raceboat', 'Barracuda', 'boat', 34000, { kind: 'boat', mass: 1300, half: { x: 1.3, y: 0.65, z: 3.6 }, cy: 0.65, accel: 15, top: 38, turn: 1.2, draft: 0.4 }, 'boat', { model: 'water/boat-speed-j', scale: [1.5, 1.5, 1.7] }),
  craft('fishing', 'Old Salt', 'boat', 7000, { kind: 'boat', mass: 2600, half: { x: 1.6, y: 0.9, z: 3.4 }, cy: 0.9, accel: 6, top: 15, turn: 0.9, draft: 0.7 }, 'boat', { model: 'water/boat-fishing-small', scale: [1.9, 1.9, 1.9], health: 150 }),
  craft('jetski', 'Splash', 'boat', 6000, { kind: 'boat', mass: 380, half: { x: 0.6, y: 0.5, z: 1.5 }, cy: 0.45, accel: 14, top: 26, turn: 1.8, draft: 0.35 }, 'bike', { built: 'jetski', health: 70 }),
  craft('heli', 'Sparrow', 'air', 60000, { kind: 'heli', mass: 1400, half: { x: 1.1, y: 1.3, z: 2.4 }, cy: 1.3, accel: 14, top: 42, turn: 1.25, climb: 13 }, 'heli', { built: 'heli' }),
  craft('cargoheli', 'Goliath', 'air', 120000, { kind: 'heli', mass: 4200, half: { x: 1.6, y: 1.8, z: 5 }, cy: 1.8, accel: 8, top: 34, turn: 0.8, climb: 9 }, 'heli', { built: 'cargoheli', health: 220 }),
  craft('prop', 'Skylark', 'air', 45000, { kind: 'plane', mass: 1000, half: { x: 1, y: 1, z: 3.2 }, cy: 1, accel: 9, top: 58, turn: 0.85, stall: 25 }, 'prop', { built: 'prop' }),
  craft('jet', 'Comet Jet', 'air', 180000, { kind: 'plane', mass: 3800, half: { x: 1.2, y: 1.2, z: 6 }, cy: 1.2, accel: 15, top: 110, turn: 0.62, stall: 40 }, 'jet', { built: 'jet', health: 140 }),
  craft('sub', 'Nautilus', 'sub', 75000, { kind: 'sub', mass: 5000, half: { x: 1.4, y: 1.4, z: 3.6 }, cy: 1.4, accel: 6, top: 15, turn: 0.75, climb: 6 }, 'sub', { built: 'sub', health: 200 }),
];
export const DEFS: Record<string, VehicleDef> = Object.fromEntries(list.map((d) => [d.id, d]));
export const DEF_LIST = list;
export const TRAFFIC = { city: ['sedan', 'sedan', 'sedan', 'hatch', 'suv', 'suvlux', 'pickup', 'van', 'taxi', 'taxi', 'sports', 'delivery', 'streetbike', 'ambulance', 'garbage'], country: ['sedan', 'pickup', 'suv', 'tractor', 'van', 'flatbed', 'sports', 'dirtbike'], industrial: ['delivery', 'flatbed', 'van', 'pickup', 'garbage', 'sedan'] };
export const PAINTS = ['#d8433f', '#2f6fd0', '#2fa36b', '#f0b429', '#f4f4f6', '#2b2d36', '#8d95a5', '#ef7d34', '#7b52c7', '#2bb3b1', '#e86aa6', '#6b3f2a'];
