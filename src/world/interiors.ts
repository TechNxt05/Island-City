import type { RGB } from '../gfx/geo';
import type { Statics } from './statics';
import { SURF } from '../gfx/surface';
import { TALL, buildTall, type Floor } from './floors';
import { BANK_SOLID } from './bankRoom';
import { OWN } from './ownRooms';
import { NIGHT } from './nightRooms';
import { DAY } from './dayRooms';
import { COTTAGES, COT_ROOMS } from './cottageRooms';
import { solidsOf } from './decorGeo';
import { SHOPS, SHOP_ROOMS } from './shopRooms';
import { ISLES, ISLE_ROOMS } from './isleRooms';
/** `people` stand at positions relative to the middle of the room. */
export interface Extra { x: number; z: number; yaw: number; skin: string; v?: number; clip?: string; every?: string; /** Storey, in tall buildings. */ f?: number }
export interface Room { id: string; x: number; y: number; z: number; exit: { x: number; z: number }; spots: { x: number; z: number; id: string; text: string; f?: number }[]; /** Storeys of a tall building, from the street up. */ floors?: Floor[]; hx?: number; hz?: number; h?: number; people?: Extra[]; dark?: boolean }
const Y = 60;
/** Rooms furnished by decor.ts, of one storey. */
export const FURNISHED = { ...OWN, ...NIGHT, ...DAY, ...COTTAGES, ...SHOPS, ...ISLES };
/** Small rooms built far off the map. Doors fade the player in and out. */
export const ROOMS: Record<string, Room> = {
  home: { id: 'home', x: 3000, y: Y, z: 0, hx: 10, hz: 8, h: 1.9, exit: { x: 3000, z: 7 }, spots: [{ x: 2995.6, z: -5.2, id: 'sleep', text: 'Sleep and save' }, { x: 2992, z: 3.2, id: 'wardrobe', text: 'Change clothes' }] },
  diner: { id: 'diner', x: 3100, y: Y, z: 0, hx: 8, hz: 7, h: 1.95, exit: { x: 3100, z: 6 }, spots: [{ x: 3100, z: -2, id: 'meal', text: 'Order a meal ($25)' }], people: [{ x: 0.4, z: -4.5, yaw: 0, skin: 'female-d', v: 2 }, { x: -3, z: -5.3, yaw: 3.14, skin: 'men/Polo', v: 1 }, { x: 6.4, z: 2, yaw: 0, skin: 'male-b', v: 2, clip: 'sit' }] },
  clothes: { id: 'clothes', x: 3200, y: Y, z: 0, hx: 8, hz: 7, h: 2, exit: { x: 3200, z: 6 }, spots: [{ x: 3200, z: -2.8, id: 'shop', text: 'Browse outfits' }], people: [{ x: 0.6, z: -5.2, yaw: 0, skin: 'women/Smart', v: 2 }] },
  store: { id: 'store', x: 3400, y: Y, z: 0, hx: 8, hz: 7, h: 2, exit: { x: 3400, z: 6 }, spots: [{ x: 3397, z: -2.3, id: 'snack', text: 'Buy a snack ($10)' }, { x: 3401.4, z: -2.3, id: 'rob', text: 'Rob the till' }], people: [{ x: 0, z: -4.4, yaw: 0, skin: 'female-a', v: 2 }] },
  bank: { id: 'bank', x: 3500, y: Y, z: 0, hx: 11, hz: 8, h: 2.6, exit: { x: 3500, z: 7 }, spots: [{ x: 3500, z: -1.4, id: 'rob', text: 'Rob the counter' }, { x: 3508, z: -1, id: 'vault', text: 'Work on the vault' }, { x: 3492.4, z: 3, id: 'camera', text: 'Check the camera' }, { x: 3507.6, z: 4.6, id: 'door', text: 'Check the side door' }], people: [{ x: -3, z: -4, yaw: 0, skin: 'female-c', v: 1 }, { x: 0, z: -4, yaw: 0, skin: 'male-c' }, { x: 3, z: -4, yaw: 0, skin: 'female-b', v: 3 }, { x: -4, z: 1.4, yaw: 3.1, skin: 'male-b', v: 2 }, { x: 8.6, z: 2, yaw: -1.6, skin: 'worker', v: 3 }] },
  jewel: { id: 'jewel', x: 3600, y: Y, z: 0, hx: 9, hz: 7, h: 2, exit: { x: 3600, z: 6 }, spots: [{ x: 3600, z: -1.6, id: 'rob', text: 'Smash the display cases' }], people: [{ x: 0, z: -4.4, yaw: 0, skin: 'female-b' }, { x: 7.6, z: 2.4, yaw: -1.6, skin: 'male-c', v: 2 }] },
  club: { id: 'club', x: 3700, y: Y, z: 0, hx: 12, hz: 10, h: 3, dark: true, exit: { x: 3700, z: 9 }, spots: [{ x: 3700, z: 0.5, id: 'dance', text: 'Dance' }, { x: 3691.5, z: -1, id: 'drink', text: 'Buy a drink ($15)' }, { x: 3708.6, z: 3.4, id: 'boss', text: 'Talk to Sable' }], people: [{ x: 0, z: -7.6, yaw: 0, skin: 'male-d', clip: 'dance' }, ...[[-3, -2], [-1.4, 1.8], [2.4, -1.6], [3.4, 2.2], [-3.6, 2.9], [1.2, -3.4]].map(([x, z], i) => ({ x, z, yaw: i * 1.3, skin: ['female-a', 'male-b', 'female-b', 'male-e', 'female-d', 'male-a'][i], v: 1 + (i % 4), clip: 'dance' })), { x: -11.1, z: -1, yaw: 1.57, skin: 'female-c', v: 4 }, { x: 10.2, z: 3.4, yaw: -1.57, skin: 'female-d' }] },
  casino: { id: 'casino', x: 3800, y: Y, z: 0, hx: 16, hz: 12, h: 2.6, exit: { x: 3800, z: 11 }, spots: [{ x: 3790.2, z: -2, id: 'slots', text: 'Play the slots' }, { x: 3800, z: -2.2, id: 'blackjack', text: 'Play blackjack' }, { x: 3807, z: 1, id: 'roulette', text: 'Play roulette' }], people: [{ x: 0, z: -5, yaw: 0, skin: 'male-c' }, { x: 7, z: -2, yaw: 0, skin: 'female-c' }, { x: -9.6, z: 1.6, yaw: -1.57, skin: 'female-a', v: 2 }, { x: 3, z: -2.6, yaw: 3, skin: 'male-f', v: 1, every: 'talk' }, { x: 9.6, z: 0.4, yaw: -1.6, skin: 'female-b', v: 2, every: 'talk' }, { x: 13.2, z: -8.6, yaw: -0.6, skin: 'male-d', v: 1, every: 'talk' }, { x: 11.4, z: -7.2, yaw: 2.2, skin: 'female-d', v: 3 }, { x: -3.2, z: 5.6, yaw: 3.14, skin: 'male-a', v: 3 }] },
  bar: { id: 'bar', x: 3900, y: Y, z: 0, hx: 9, hz: 7, h: 2, exit: { x: 3900, z: 6 }, dark: true, spots: [{ x: 3898, z: -3.9, id: 'drink', text: 'Buy a drink ($15)' }, { x: 3906.2, z: 1.4, id: 'darts', text: 'Play darts ($50)' }, { x: 3895.4, z: 1.8, id: 'rumour', text: 'Listen for rumours ($40)' }], people: [{ x: 0, z: -6.05, yaw: 0, skin: 'male-b', v: 4 }, { x: -6.4, z: 1.9, yaw: 1.57, skin: 'male-f', v: 3, every: 'talk' }, { x: 2.6, z: -3.9, yaw: 3.1, skin: 'female-e', v: 1 }] },
  gym: { id: 'gym', x: 4100, y: Y, z: 0, hx: 10, hz: 8, h: 2.2, exit: { x: 4100, z: 7 }, spots: [{ x: 4094.2, z: -2.6, id: 'lift', text: 'Lift weights ($20)' }, { x: 4106, z: -0.8, id: 'run', text: 'Use the treadmill ($20)' }, { x: 4100, z: -3.4, id: 'bag', text: 'Hit the bag ($20)' }], people: [{ x: 7.6, z: 1.6, yaw: 1.57, skin: 'male-e', v: 2, clip: 'jog' }, { x: -4.6, z: 4.2, yaw: 1.2, skin: 'female-d', v: 2, every: 'cross' }] },
  suite: { id: 'suite', x: 4300, y: Y, z: 0, hx: 12, hz: 9, h: 2, exit: { x: 4300, z: 8 }, spots: [{ x: 4294, z: -5.4, id: 'sleep', text: 'Sleep and save' }, { x: 4289.8, z: 3.6, id: 'wardrobe', text: 'Change clothes' }, { x: 4295, z: 7.7, id: 'lift', text: 'Take the lift to your garage' }] },
  showroom: { id: 'showroom', x: 4400, y: Y, z: 0, hx: 15, hz: 11, h: 2.5, exit: { x: 4400, z: 10 }, spots: [{ x: 4406.4, z: 9.4, id: 'up', text: 'Take the lift up' }] },
  nest: { id: 'nest', x: 3300, y: Y, z: 0, hx: 10.5, hz: 6.5, h: 1.45, exit: { x: 3300, z: 5.6 }, spots: [] },
  jail: { id: 'jail', x: 4200, y: Y, z: 0, hx: 8, hz: 6, h: 1.95, exit: { x: 4204.6, z: 5 }, spots: [{ x: 4197.4, z: 1.6, id: 'cell', text: 'Pick the cell lock' }], people: [{ x: 3.4, z: -3.4, yaw: -1.2, skin: 'men/Police' }] },
};
Object.assign(ROOMS, TALL, COT_ROOMS, SHOP_ROOMS, ISLE_ROOMS);
/** Floor, walls and trim of the bank, seen until its furnishing has loaded. */
const LOOK: [RGB, RGB, RGB] = [[214, 206, 190], [232, 226, 212], [120, 92, 50]];
/** Lamp colour and brightness of each room. */
export const MOOD: Record<string, [number, number, number, number]> = { diner: [1, 0.97, 0.92, 1.22], clothes: [1.02, 0.99, 0.97, 1.32], store: [1.02, 0.97, 0.86, 1.26], gym: [1, 0.88, 0.78, 1.4], jail: [1, 0.92, 0.84, 1.16], club: [0.62, 0.4, 1, 0.8], casino: [1, 0.9, 0.72, 1.12], bar: [1, 0.93, 0.82, 1.12], home: [1, 0.95, 0.85, 1.36], nest: [1, 0.95, 0.86, 1.3], suite: [1, 0.93, 0.88, 1.08], showroom: [1, 1, 1, 1.36], jewel: [1.02, 0.98, 1.06, 1.42], petshop: [1.03, 0.98, 0.92, 1.32], bakery: [1.04, 0.96, 0.84, 1.3], noodle: [1.04, 0.84, 0.7, 1.1], pharmacy: [0.98, 1.02, 1.02, 1.34], books: [1.03, 0.95, 0.84, 1.2], records: [1.04, 0.92, 0.9, 1.2], arcade: [0.74, 0.62, 1.1, 0.95], lanpalace: [1.05, 0.9, 0.78, 1.25], lanmarble: [0.96, 0.99, 1.08, 1.3], langold: [1.08, 0.9, 0.66, 1.15], ...Object.fromEntries(Object.keys(ISLES).filter((id) => !['lanpalace', 'lanmarble', 'langold'].includes(id)).map((id) => [id, [1.03, 0.95, 0.84, 1.3] as [number, number, number, number]])), ...Object.fromEntries(Object.keys(COTTAGES).map((id) => [id, [1, 0.94, 0.84, 1.3] as [number, number, number, number]])) };
export function buildInteriors(s: Statics) {
  buildTall(s);
  for (const r of Object.values(ROOMS)) {
    if (r.floors || r.id === 'nest') continue; /* a home of your own is built when you walk in */
    /* furnished by decor.ts: only what you stand on and bump into is built here */ if (FURNISHED[r.id]) { const hx = r.hx!, hz = r.hz!, h = r.h!, P = s.phys; P.box(r.x, Y - 0.5, r.z, hx, 0.5, hz); P.box(r.x, Y + h * 2 + 0.2, r.z, hx, 0.2, hz); for (const [a, b, c, d] of [[0, -hz, hx, 0.2], [0, hz, hx, 0.2], [-hx, 0, 0.2, hz], [hx, 0, 0.2, hz]]) P.box(r.x + a, Y + h, r.z + b, c, h, d); for (const q of solidsOf(FURNISHED[r.id])) P.box(r.x + q.x, Y + q.y + q.h / 2, r.z + q.z, q.hx, q.h / 2, q.hz, q.yaw); continue; }
    const { x, z } = r, hx = r.hx!, hz = r.hz!, h = r.h!, [floor, wall, trim] = LOOK, g = s.near(x, z), b = (dx: number, y: number, dz: number, a: number, c: number, e: number, col: RGB) => g.box(x + dx, Y + y, z + dz, a, c, e, col);
    s.solid(x, Y - 0.5, z, hx, 0.5, hz, floor); s.solid(x, Y + h * 2 + 0.2, z, hx, 0.2, hz, [244, 244, 244]); for (const [a, c, e, f] of [[0, -hz, hx, 0.2], [0, hz, hx, 0.2], [-hx, 0, 0.2, hz], [hx, 0, 0.2, hz]]) { s.solid(x + a, Y + h, z + c, e, h, f, wall); b(a, 0.12, c, e + 0.04, 0.12, f + 0.04, trim); }
    g.surf = SURF.marble; g.quad({ x: x - hx, y: Y + 0.006, z: z + hz }, { x: x + hx, y: Y + 0.006, z: z + hz }, { x: x + hx, y: Y + 0.006, z: z - hz }, { x: x - hx, y: Y + 0.006, z: z - hz }, floor); g.surf = 0; for (const [a, c, e, f] of [[0, -hz + 0.24, hx, 0.05], [0, hz - 0.24, hx, 0.05], [-hx + 0.24, 0, 0.05, hz], [hx - 0.24, 0, 0.05, hz]]) b(a, h * 2 - 0.08, c, e, 0.08, f, [250, 248, 244]); const ex = r.exit.x - x; b(ex, 1.15, hz - 0.22, 0.75, 1.15, 0.08, trim); b(ex + 0.5, 1.1, hz - 0.34, 0.05, 0.05, 0.05, [230, 200, 90]);
    s.solid(x, Y + 0.52, z - 3, 6, 0.52, 0.4, [116, 78, 50]); b(0, 1.08, -3, 6.1, 0.05, 0.5, [226, 218, 200]); b(8.4, 2.5, -2.72, 2.38, 2.5, 0.38, [120, 126, 136]); for (const [q, e, a, c, k] of BANK_SOLID) s.phys.box(x + q, Y + k / 2, z + e, a, k / 2, c);
  }
}
