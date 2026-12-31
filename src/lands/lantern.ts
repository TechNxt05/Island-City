import { clamp, fbm, lerp, noise, smooth } from '../core/math';
import { Way, flatten, mix, pave, type Land, type P2, type Pad, type Pond, type RGB1, type Spot } from './ways';

/** The Lantern Isles: Serenella, a canal city on its lagoon, and Suvarnagar, a rose-stone city of palaces and bazaars. Relative to the centre. */
export const LAN = { x: 1720, z: 1280, half: 384, grid: 193, name: 'The Lantern Isles' };
export type Rect = [number, number, number, number];
/** Height of the quays above the sea. */ export const QUAY = 1.5;
const COLS_N: P2[] = [[-290, -236], [-228, -180], [-158, -98], [-90, -30]], COLS_S: P2[] = [[-290, -212], [-204, -112], [-90, -30]], ROWS_N: P2[] = [[-214, -146], [-138, -60]], ROWS_S: P2[] = [[-38, 34], [42, 118]];
/** Islands of the canal city, each one block of stone. x0, z0, x1, z1. */
export const BLOCKS: Rect[] = [...ROWS_N.flatMap((r) => COLS_N.map((c): Rect => [c[0], r[0], c[1], r[1]])), ...ROWS_S.flatMap((r) => COLS_S.map((c): Rect => [c[0], r[0], c[1], r[1]]))];
/** The great square, open to the lagoon in the south. */ export const PIAZZA = BLOCKS[12];
export interface Span { x: number; z: number; /** Runs along x, or along z. */ along: 'x' | 'z'; len: number; half: number; rise: number; name?: string }
const midZ = (r: P2) => (r[0] + r[1]) / 2, midX = (c: P2) => (c[0] + c[1]) / 2;
export const BRIDGES: Span[] = [
  ...ROWS_N.flatMap((r) => [[-232, 8], [-94, 8]].map(([x, len]): Span => ({ x, z: midZ(r), along: 'x', len, half: 1.7, rise: 1.9 }))), { x: -169, z: midZ(ROWS_N[1]), along: 'x', len: 22, half: 3.2, rise: 3.4, name: 'Ponte della Luna' },
  ...COLS_N.map((c): Span => ({ x: midX(c), z: -142, along: 'z', len: 8, half: 1.7, rise: 1.9 })), ...[-251, -190, -60].map((x): Span => ({ x, z: -49, along: 'z', len: 22, half: 2, rise: 3 })),
  ...ROWS_S.map((r): Span => ({ x: -208, z: midZ(r), along: 'x', len: 8, half: 1.7, rise: 1.9 })), { x: -101, z: midZ(ROWS_S[0]), along: 'x', len: 22, half: 2.4, rise: 3.2 }, { x: -101, z: midZ(ROWS_S[1]), along: 'x', len: 22, half: 2, rise: 3 }, ...COLS_S.map((c): Span => ({ x: midX(c), z: 38, along: 'z', len: 8, half: 1.7, rise: 1.9 })),
];
/** The long bridge from the canals to the rose-stone city. */
export const CAUSEWAY = { x0: -30, x1: 24, z: -2, half: 3.4 };
export const GATE = { x: 32, z: -2 }, BAZAAR = { x0: 40, x1: 158, z: -2, half: 5.5 }, WELL = { x: 92, z: 78, half: 15, top: 8.6, deep: 7.4 }, PALACE: Pad = { x: 232, z: -132, r: 62, h: 27 }, MAHAL: Pad = { x: 176, z: 190, r: 70, h: 7 }, POOL = { x: 176, z: 158, hx: 5, hz: 28 }, TEMPLE: Pad = { x: 266, z: 22, r: 26, h: 7.4 }, GHAT = { z0: -14, z1: 92, top: 5.4 };
export const LPONDS: (Pond & { id: string })[] = [{ id: 'well', x: WELL.x, z: WELL.z, rx: 9, rz: 9, y: 2.2, deep: 2 }, { id: 'pool', x: POOL.x, z: POOL.z, rx: POOL.hx, rz: POOL.hz, y: 6.75, deep: 0.8 }];
export const blockAt = (x: number, z: number, m = 0) => BLOCKS.find((b) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m) ?? null;
/** Metres from the rose-stone city's shore, positive on land. */
export function coast(x: number, z: number) { const a = Math.hypot((x - 166) / 158, (z - 20) / 262), n = (fbm(x / 80 + 40, z / 80 + 11, 3) - 0.5) * 26; let d = (1 - a) * 158 + n; /* a straight river front for the bathing steps */ if (z > GHAT.z0 - 30 && z < GHAT.z1 + 30) { const k = smooth(GHAT.z0 - 30, GHAT.z0, z) * (1 - smooth(GHAT.z1, GHAT.z1 + 30, z)); if (x > 230) d = lerp(d, 306 - x, k); if (x < 60) d = lerp(d, x - 13, smooth(-30, -14, z) * (1 - smooth(10, 26, z))); } return d; }
const PADS: Pad[] = [PALACE, MAHAL, TEMPLE, { x: 100, z: -2, r: 40, h: 7 }, { x: 58, z: -2, r: 18, h: 5.2 }, { x: WELL.x, z: WELL.z, r: 24, h: WELL.top }];
function wild(x: number, z: number) {
  const d = coast(x, z), lagoon = x < 40 ? smooth(70, 0, Math.hypot(Math.max(0, -300 - x, x - 30), Math.max(0, -224 - z, z - 128))) : 0; if (d < 0) return lerp(Math.max(-38, d * 0.16 - 0.3), -3.4, clamp(lagoon * smooth(0, -10, d), 0, 1));
  return Math.min(5 + 3 * smooth(30, 120, d) + (fbm(x / 70 + 3, z / 70, 3) - 0.5) * 7 * smooth(20, 80, d) + 5 * smooth(-60, -140, z), 0.1 + d * 0.26);
}
const land = (x: number, z: number) => flatten(PADS, x, z, wild(x, z), 1);
export const LANES: P2[][] = [[[20, -2], [60, -2], [110, -2], [158, -2], [196, 6], [238, 22]], [[158, -2], [182, -30], [178, -66], [196, -86], [216, -86], [232, -78]], [[110, -2], [116, 34], [116, 62], [120, 96], [146, 116], [176, 122]], [[238, 22], [270, 54], [252, 100], [214, 116], [176, 122]]];
const ways = LANES.map((l, i) => new Way(l, 40 + l.length * 12, 200, land, i ? 2.6 : 3.4));
export const onLane = (x: number, z: number, m = 0) => ways.some((w) => !!w.near(x, z, w.half + m));
export function lanGround(x: number, z: number) {
  const b = blockAt(x, z, -3.9); if (b) return { h: QUAY - 0.3, s: 1 }; const q = pave(ways, x, z, land(x, z), 11);
  if (Math.max(Math.abs(x - WELL.x), Math.abs(z - WELL.z)) < WELL.half - 1) { q.h = WELL.top - WELL.deep - 0.7; q.s = 1; } if (Math.abs(x - POOL.x) < POOL.hx && Math.abs(z - POOL.z) < POOL.hz) { q.h = 5.7; q.s = 1; } /* level ground above the bathing steps, and room under them */ if (x > 262 && x <= 284) q.h = lerp(q.h, GHAT.top, smooth(262, 272, x) * smooth(GHAT.z0 - 14, GHAT.z0 - 3, z) * (1 - smooth(GHAT.z1 + 3, GHAT.z1 + 14, z))); if (x > 284.5 && z > GHAT.z0 - 3 && z < GHAT.z1 + 3) q.h = Math.min(q.h, GHAT.top - 0.9 - (x - 284) * 0.2654); if (Math.hypot(x - PALACE.x, z - PALACE.z) < 46 || Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < 17) q.s = 1; if (Math.abs(z - BAZAAR.z) < BAZAAR.half + 2 && x > 26 && x < BAZAAR.x1) q.s = 1; return q;
}
export const lanHeight = (x: number, z: number) => lanGround(x, z).h;
/** Height somebody stands at: the quays lie a little above the ground under them. */
export const lanFloor = (x: number, z: number) => (blockAt(x, z) ? QUAY : lanHeight(x, z));
export const lanWater = (x: number, z: number) => (Math.max(Math.abs(x - WELL.x), Math.abs(z - WELL.z)) < WELL.half - 8 ? 2.2 : Math.abs(x - POOL.x) < POOL.hx && Math.abs(z - POOL.z) < POOL.hz ? 6.75 : null);
export function lanRegion(x: number, z: number) {
  if (x > -304 && x < -22 && z > -228 && z < 132) return Math.abs(x + 169) < 11 && z < -49 ? 'Canal Grande' : blockAt(x, z) === PIAZZA ? 'Piazza Aurora' : 'Serenella'; if (coast(x, z) < -6) return 'Lantern Lagoon'; if (Math.hypot(x - PALACE.x, z - PALACE.z) < 70) return 'Sunstone Palace'; if (Math.hypot(x - MAHAL.x, z - 180) < 66) return 'Moonrise Mahal'; if (Math.abs(z - BAZAAR.z) < 26 && x < 164) return 'Marigold Bazaar'; if (x > 236 && z > -30 && z < 104) return 'Lamp Ghats'; return 'Suvarnagar';
}
export function lanColor(wx: number, wz: number, h: number, slope: number): RGB1 {
  const x = wx - LAN.x, z = wz - LAN.z, n = noise(x / 14, z / 14); if (blockAt(x, z, 1)) return [0.7, 0.67, 0.62]; let c = mix([0.42, 0.56, 0.24], [0.56, 0.6, 0.3], fbm(x / 46 + 4, z / 46, 3)); if (Math.hypot(x - MAHAL.x, z - 180) < 62) c = mix(c, [0.3, 0.56, 0.22], 0.85); c = mix(c, [0.68, 0.52, 0.36], smooth(0.5, 0.95, slope)); c = mix(c, [0.86, 0.76, 0.56], 1 - smooth(1.6, 3.2, h + n)); if (h < 0.3) c = mix(c, [0.34, 0.5, 0.46], smooth(0.3, -3, h));
  if (h > 0 && lanGround(x, z).s) c = mix(c, [0.78, 0.6, 0.46], 0.9); const k = 0.92 + 0.14 * n; return [c[0] * k, c[1] * k, c[2] * k];
}
export function lanGrass(x: number, z: number, r: () => number): { cell: number; h: number } | null { if (blockAt(x, z, 1) || coast(x, z) < 8 || lanGround(x, z).s || Math.max(Math.abs(x - WELL.x), Math.abs(z - WELL.z)) < WELL.half + 4.6) return null; const k = r(), n = noise(x / 13 + 2, z / 13); if (Math.hypot(x - MAHAL.x, z - 180) < 62) return k < 0.6 ? { cell: 4, h: 0.2 } : null; return n > 0.68 && k < 0.4 ? { cell: 28, h: 0.5 } : k < 0.45 ? { cell: 4, h: 0.36 } : k < 0.55 ? { cell: 27, h: 0.5 } : null; }
const HP = Math.PI / 2;
export const LSPOTS: Spot[] = [
  { id: 'dock', name: 'Piazza Aurora', about: 'The great square of Serenella, and the ferry.', x: -150, z: 112, yaw: Math.PI, icon: 'boat', color: '#7fe0d0' }, { id: 'ponte', name: 'Ponte della Luna', about: 'The old bridge over the Canal Grande.', x: -184, z: -90, yaw: HP, icon: 'eye', color: '#ffd9a0' },
  { id: 'gate', name: 'Suraj Gate', about: 'The way into Suvarnagar.', x: 27, z: 3, yaw: HP, icon: 'flag', color: '#ff9f6a' }, { id: 'bazaar', name: 'Marigold Bazaar', about: 'Cloth, spice, brass and flowers.', x: 104, z: -2, yaw: HP, icon: 'cart', color: '#ffb84d' }, { id: 'well', name: 'Chand Stepwell', about: 'A thousand steps down to cool water.', x: 92, z: 58, yaw: 0, icon: 'eye', color: '#ffd9a0' },
  { id: 'palace', name: 'Sunstone Palace', about: 'Domes, courts and a view over both cities.', x: 232, z: -84, yaw: Math.PI, icon: 'home', color: '#ff9f6a' }, { id: 'mahal', name: 'Moonrise Mahal', about: 'A pale marble hall at the end of a long pool.', x: 176, z: 120, yaw: 0, icon: 'eye', color: '#ffe9d8' }, { id: 'ghat', name: 'Lamp Ghats', about: 'Steps to the water, and a thousand lamps after dark.', x: 276, z: 60, yaw: HP, icon: 'eye', color: '#ffc94d' },
];
export const LANTERN: Land = { id: 'lan', name: LAN.name, x: LAN.x, z: LAN.z, half: LAN.half, grid: LAN.grid, reach: 1000, dry: 330, ground: lanGround, color: lanColor, region: lanRegion, water: lanWater, ponds: LPONDS, grass: lanGrass, spots: LSPOTS, about: 'A canal city and a city of rose stone' };
/** The way of the gondolas: once round, up the Canal Grande and back through the small canals. Heights are above the sea. */
export const GONDOLA: [number, number, number][] = ([[-152, 134.4], [-140, 134.2], [-117, 132.5], [-105, 126], [-101, 112], [-101, 60], [-101, 0], [-101, -40], [-112, -49], [-150, -49], [-166, -58], [-169, -80], [-169, -130], [-169, -200], [-172, -220], [-184, -223], [-222, -223], [-232, -212], [-232, -180], [-232, -120], [-232, -66], [-228, -52], [-216, -46], [-208, -36], [-208, 0], [-208, 60], [-208, 116], [-206, 127], [-194, 134], [-174, 135]] as P2[]).map(([x, z]) => [x, -0.1, z]);
