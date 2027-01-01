import { clamp, fbm, lerp, noise, smooth } from '../core/math';
import { Way, flatten, mix, pave, shoreOf, type Land, type P2, type Pad, type Pond, type RGB1, type Spot } from './ways';

/** Meridia: one island with ten small towns, each with the feel of a far place. Measured from its middle; -z is north. */
export const MER = { x: -1050, z: 2700, half: 640, grid: 321, r: 560, name: 'Meridia' };
export type Town = 'aurelia' | 'merlune' | 'silvretta' | 'keizer' | 'walzburg' | 'alcazul' | 'corcovinha' | 'dunmorrow' | 'limone' | 'tarn';
/** Middle and reach of every town. */
export const TOWNS: { id: Town; name: string; about: string; x: number; z: number; r: number }[] = [
  { id: 'merlune', name: 'Merlune Bay', about: 'Glass towers, trees of light and a garden in the sky.', x: 330, z: -310, r: 105 }, { id: 'silvretta', name: 'Silvretta', about: 'A grand hotel, a mountain lake and snow on the peaks.', x: 20, z: -300, r: 90 },
  { id: 'dunmorrow', name: 'Dunmorrow', about: 'A castle on black rock and a mile of old stone below it.', x: -320, z: -300, r: 120 }, { id: 'walzburg', name: 'Walzburg', about: 'A yellow palace, coffee houses and music after dark.', x: -370, z: -30, r: 110 },
  { id: 'aurelia', name: 'Aurelia', about: 'An old arena, broken columns and a singing fountain.', x: -330, z: 235, r: 115 }, { id: 'alcazul', name: 'Alcazul', about: 'Blue tiles on a steep hill, and a yellow tram that climbs it.', x: -70, z: 300, r: 115 },
  { id: 'corcovinha', name: 'Corcovinha', about: 'A wave-paved promenade, a long beach and a cable car to the top of a great rock.', x: 180, z: 400, r: 110 }, { id: 'limone', name: 'Costa Limone', about: 'Houses stacked above the sea, and lemon trees on every ledge.', x: 420, z: 165, r: 100 },
  { id: 'keizer', name: 'Keizerveld', about: 'Narrow houses on quiet canals, windmills and tulips.', x: 425, z: -88, r: 105 }, { id: 'tarn', name: 'Tarnhaven', about: 'A deep blue lake, a small steamer and a fast way down the hill.', x: 90, z: -10, r: 85 },
];
export const town = (id: Town) => TOWNS.find((t) => t.id === id)!;
export type Rect = [number, number, number, number];
/** Islands of the canal town, and the height of their quays. */
export const QUAY = 1.5, POLDER: Rect = [318, -182, 560, 6];
const COLS: P2[] = [[327, 381], [392, 446], [457, 509]], ROWS: P2[] = [[-172, -124], [-113, -65], [-54, -6]];
export const BLOCKS: Rect[] = ROWS.flatMap((r) => COLS.map((c): Rect => [c[0], r[0], c[1], r[1]]));
export const blockAt = (x: number, z: number, m = 0) => BLOCKS.find((b) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m) ?? null;
const inside = (r: Rect, x: number, z: number, m = 0) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
/** Humped bridges of the canal town. Two carry cars. */
export const SPANS = [...ROWS.flatMap((r, j) => [[386.5, 11], [451.5, 11]].map(([x, len]) => ({ x, z: (r[0] + r[1]) / 2, along: 'x' as const, len, half: j === 1 ? 3.4 : 1.8 }))), { x: 322, z: -89, along: 'x' as const, len: 10, half: 3.4 }, ...COLS.flatMap((c) => [-118.5, -59.5].map((z) => ({ x: (c[0] + c[1]) / 2, z, along: 'z' as const, len: 11, half: 1.8 })))];
export const CRAG = { x: -385, z: -345, r: 40, h: 50 }, HILL = { x: -70, z: 300, r: 130, h: 42 }, ARENA = { x: -372, z: 270, rx: 40, rz: 32 }, PALACE = { x: -425, z: -30 }, HOTEL = { x: 30, z: -352 }, ROCK = { x: 330, z: 505, r: 46, h: 96 }, LUGE = { x: -60, z: -240 }, DOCK = { x: 110, z: 462 };
export const PEAKS: [number, number, number, number][] = [[-70, -455, 92, 138], [60, -470, 84, 120], [-170, -420, 78, 92], [150, -430, 66, 74], [0, -420, 60, 84]];
export const PONDS: (Pond & { id: string })[] = [{ id: 'tarn', x: -50, z: -70, rx: 112, rz: 66, y: 11, deep: 14 }, { id: 'silver', x: 20, z: -285, rx: 48, rz: 26, y: 33, deep: 6 }, { id: 'loch', x: -270, z: -210, rx: 44, rz: 18, y: 9, deep: 4 }, { id: 'singing', x: -292, z: 214, rx: 11, rz: 9, y: 9.35, deep: 0.7 }];
export const pond = (id: string) => PONDS.find((p) => p.id === id)!;
export const pondAt = (p: Pond, x: number, z: number) => Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) * (p.rx < 20 ? 1 : 1 + (noise(x / 16 + p.x, z / 16) - 0.5) * 0.24);
export const PADS: Pad[] = [{ x: 330, z: -330, r: 78, h: 4.6 }, { x: 290, z: -250, r: 40, h: 4.6 }, { x: HOTEL.x, z: HOTEL.z, r: 30, h: 38 }, { x: 74, z: -262, r: 18, h: 35 }, { x: -340, z: -20, r: 92, h: 10 }, { x: PALACE.x, z: PALACE.z, r: 48, h: 11 }, { x: ARENA.x, z: ARENA.z, r: 52, h: 9 }, { x: -292, z: 214, r: 36, h: 9 }, { x: -230, z: 260, r: 26, h: 9 }, { x: 96, z: 0, r: 46, h: 13 }, { x: HILL.x, z: HILL.z, r: 21, h: HILL.h }, { x: LUGE.x, z: LUGE.z, r: 11, h: 44 }, { x: 74, z: 150, r: 24, h: 12 }, { x: 150, z: 168, r: 16, h: 10 }, { x: 286, z: -142, r: 46, h: 3.2 }, { x: -338, z: -323, r: 12, h: 42 }, { x: 290, z: -36, r: 46, h: 3.2 }];
/** Ledges of the lemon coast: steps six metres high, each wide enough for a row of houses. */
export const LEDGE = { deep: 16, high: 5.6, n: 6 };
function wild(x: number, z: number) {
  const R = Math.hypot(x, z), coast = MER.r + (fbm(x / 140 + 60, z / 140 + 12, 3) - 0.5) * 80 * smooth(260, 440, R) - R - 34 * smooth(70, 20, Math.abs(Math.atan2(x - 0, z) - 0.42) * R * 0.5); if (coast < 0) { const s = Math.max(-44, coast * 0.17 - 0.3); const d = Math.hypot(x - ROCK.x, z - ROCK.z) / ROCK.r; return d < 1.3 ? Math.max(s, ROCK.h * (1 - Math.pow(Math.min(1, d / 1.06), 2.6)) - 4) : s; }
  let h = 5 + 6 * smooth(50, 220, coast) + (fbm(x / 90 + 3, z / 90, 3) - 0.5) * 9 * smooth(40, 120, coast), rise = 0.2;
  for (const [a, b, r, top] of PEAKS) { const d = Math.hypot(x - a, z - b) / (r * 1.35); if (d < 1) { const rib = 1 - Math.abs(noise(x / 26 + a, z / 26) * 2 - 1) * 0.32; h += top * Math.pow(1 - d, 1.5) * rib; rise = Math.max(rise, 1.2); } } { const d = Math.hypot((x - 20) / 1.5, z + 300); h = Math.max(h, 34 * smooth(150, 62, d)); }
  { const d = Math.hypot(x - CRAG.x, z - CRAG.z) / CRAG.r + (noise(x / 13, z / 13) - 0.5) * 0.25, t = clamp((x - CRAG.x) / 170, 0, 1), off = Math.abs(z - CRAG.z - t * 84); h = Math.max(h, CRAG.h * smooth(1.35, 1, d), lerp(CRAG.h - 4, 12, Math.pow(t, 0.8)) * smooth(40, 20, off) * smooth(-0.05, 0.02, (x - CRAG.x) / 170) * smooth(1.25, 1, (x - CRAG.x) / 170)); if (d < 1.4) rise = 2; }
  { const d = Math.hypot(x - HILL.x, z - HILL.z) / HILL.r; if (d < 1) h = Math.max(h, 7 + (HILL.h - 7) * (0.5 + 0.5 * Math.cos(d * Math.PI))); }
  h = Math.min(h, 0.1 + coast * rise); /* the ledges climb from a strip of beach */ { const k = smooth(62, 90, z) * smooth(262, 232, z) * smooth(296, 356, x); if (k > 0) { const s = clamp((coast - 16) / LEDGE.deep, 0, LEDGE.n), i = Math.floor(s), f = s - i; h = lerp(h, Math.min(2.2, 0.1 + coast * 0.2) + (i + smooth(0.8, 1, f)) * LEDGE.high * smooth(6, 16, coast), k); } }
  return h;
}
function carve(x: number, z: number, h: number) {
  for (const p of PONDS) { const d = pondAt(p, x, z); if (d < 1.7) h = d < 1 ? Math.min(h, p.y - 0.25 - p.deep * smooth(1, 0.45, d)) : lerp(Math.max(p.y + 0.5, Math.min(h, p.y + 0.8)), h, smooth(1.08, 1.7, d)); } return h;
}
const base = (x: number, z: number) => carve(x, z, flatten(PADS, x, z, wild(x, z), 0.9));
/** Streets for cars: a ring through all ten towns, with ways into each. */
export const STREETS: P2[][] = [
  [[440, -330], [416, -318], [372, -302], [320, -296], [276, -288], [270, -230], [284, -160], [302, -89], [300, 0], [292, 80]], [[292, 80], [286, 160], [282, 240], [244, 300], [190, 348], [110, 384], [20, 404], [-60, 414], [-150, 384], [-206, 320], [-238, 262]], [[-238, 262], [-250, 180], [-262, 110], [-284, 40], [-290, -40], [-262, -120], [-214, -174], [-206, -240], [-150, -214], [-60, -178], [40, -206], [84, -238], [150, -232], [210, -210], [270, -230]],
  [[302, -89], [230, -60], [160, -26], [110, 14], [78, 70], [74, 150], [96, 240], [120, 320], [110, 384]], [[74, 150], [0, 168], [-90, 160], [-180, 140], [-250, 180]], [[84, -238], [96, -290], [76, -326], [44, -328], [-20, -330]], [[-290, -40], [-340, -34], [-378, -30]], [[-238, 262], [-284, 250], [-316, 262]], [[-206, -240], [-232, -272], [-290, -302], [-345, -326]], [[110, 384], [112, 420], [DOCK.x, DOCK.z]], [[-60, 414], [-20, 370], [26, 318], [0, 244], [-66, 222], [-128, 250], [-140, 312], [-102, 346], [-60, 330], [-60, 312]], [[320, -296], [322, -350], [320, -392]], [[282, 240], [322, 254], [346, 216], [352, 160], [352, 104]],
];
const ways = STREETS.map((l, i) => new Way(l, 30 + l.length * 14, 220, base, i === 9 ? 2.9 : 3.7));
export const onStreet = (x: number, z: number, m = 0) => ways.some((w) => !!w.near(x, z, w.half + m));
export function merGround(x: number, z: number) {
  const q = pave(ways, x, z, base(x, z), 10); for (const p of PONDS) { const d = pondAt(p, x, z); if (d < 1) { q.h = Math.min(q.h, p.y - 0.25 - p.deep * smooth(1, 0.45, d)); q.s = 0; } }
  if (inside(POLDER, x, z, 14)) { const b = blockAt(x, z, -3.9); if (b) return { h: QUAY - 0.3, s: 1 }; if (inside(POLDER, x, z)) return { h: -3.4, s: 0 }; const d = Math.max(POLDER[0] - x, POLDER[1] - z, z - POLDER[3]), t = smooth(2, 14, d); if (x < POLDER[2] - 20) q.h = lerp(1.7, q.h, t); } return q;
}
export const merHeight = (x: number, z: number) => merGround(x, z).h;
/** Where people stand: on the quays, a little above the ground under them. */
export const merFloor = (x: number, z: number) => (blockAt(x, z) ? QUAY : merHeight(x, z));
export const merWater = (x: number, z: number) => { for (const p of PONDS) if (pondAt(p, x, z) < 1.1) return p.y; return null; };
export const shore = (x: number, z: number, dx: number, dz: number, level = 0.6) => shoreOf(merHeight, x, z, dx, dz, level);
export const townAt = (x: number, z: number): (typeof TOWNS)[number] | null => { if (inside(POLDER, x, z)) return town('keizer'); let best = null as (typeof TOWNS)[number] | null, d = 1; for (const t of TOWNS) { const k = Math.hypot(x - t.x, z - t.z) / t.r; if (k < d) { d = k; best = t; } } return best; };
export function merRegion(x: number, z: number) { const t = townAt(x, z); if (t) return t.name; if (merHeight(x, z) < -7) return 'Open Sea'; if (Math.hypot(x - ROCK.x, z - ROCK.z) < 60) return 'The Loaf'; if (pondAt(pond('tarn'), x, z) < 1.2) return 'Lake Tarn'; if (merHeight(x, z) > 60) return 'The Silver Horns'; return MER.name; }
export function merColor(wx: number, wz: number, h: number, slope: number): RGB1 {
  const x = wx - MER.x, z = wz - MER.z, f = fbm(x / 48 + 5, z / 48, 3), n = noise(x / 9, z / 9); if (blockAt(x, z, 1)) return [0.66, 0.62, 0.58]; let c = mix([0.3, 0.52, 0.22], [0.48, 0.62, 0.28], f); const dry = smooth(60, 260, z); c = mix(c, [0.6, 0.6, 0.32], dry * 0.45); const north = smooth(-60, -220, z); c = mix(c, [0.26, 0.45, 0.24], north * 0.5);
  c = mix(c, mix([0.5, 0.48, 0.46], [0.36, 0.34, 0.34], north), smooth(0.62, 1.0, slope)); if (Math.hypot(x - CRAG.x, z - CRAG.z) < 62) c = mix(c, [0.27, 0.27, 0.29], smooth(0.5, 0.9, slope)); if (z < -240 && h > 48) c = mix(c, [0.94, 0.96, 1], smooth(48, 66, h + (n - 0.5) * 16) * (1 - 0.72 * smooth(0.9, 1.5, slope))); if (Math.hypot(x - ROCK.x, z - ROCK.z) < 70 && h > 2) c = mix([0.46, 0.42, 0.38], [0.3, 0.42, 0.22], smooth(0.9, 0.5, slope) * f * 1.4);
  c = mix(c, [0.94, 0.86, 0.68], 1 - smooth(1.9, 3.4, h + (n - 0.5) * 0.6)); if (h < 0.3) c = mix(c, [0.5, 0.6, 0.5], smooth(0, -10, h)); for (const p of PONDS) { const d = pondAt(p, x, z); if (d < 1.06) c = mix(c, [0.46, 0.46, 0.4], smooth(1.06, 0.98, d)); } if (h > 2.2) { const k = paved(x, z); if (k) c = mix(c, PAVING[townAt(x, z)!.id], k); } if (h > 0 && merGround(x, z).s) c = mix(c, [0.62, 0.58, 0.53], 0.92); const k = 0.92 + n * 0.14; return [c[0] * k, c[1] * k, c[2] * k];
}
/** Squares and quays laid with stone: middle and reach. */
export const PLAZAS: [number, number, number][] = [[-290, 222, 30], [ARENA.x, ARENA.z, 54], [318, -300, 34], [360, -262, 40], [330, -360, 52], [HOTEL.x, -334, 22], [-340, -26, 46], [PALACE.x + 24, PALACE.z, 24], [-318, 8, 26], [HILL.x, HILL.z, 22], [CRAG.x, CRAG.z, 36], [-338, -323, 14], [88, -8, 26], [352, 160, 26], [204, 394, 22], [110, 436, 16]];
const PAVING: Record<Town, RGB1> = { aurelia: [0.68, 0.6, 0.5], merlune: [0.7, 0.7, 0.68], silvretta: [0.62, 0.6, 0.58], keizer: [0.56, 0.46, 0.4], walzburg: [0.72, 0.67, 0.57], alcazul: [0.72, 0.7, 0.66], corcovinha: [0.7, 0.65, 0.57], dunmorrow: [0.42, 0.41, 0.41], limone: [0.74, 0.66, 0.54], tarn: [0.56, 0.54, 0.5] };
/** 1 on a town square or beside a street in town, 0 on grass. */
export function paved(x: number, z: number): number { const t = townAt(x, z); if (!t || t.id === 'keizer') return 0; let k = 0; const w = (noise(x / 5, z / 5) - 0.5) * 3; for (const [a, b, r] of PLAZAS) k = Math.max(k, smooth(r + 1.5, r - 1.5, Math.hypot(x - a, z - b) + w)); if (k < 1 && (t.id === 'limone' ? x > 340 && z > 84 && z < 232 && merHeight(x, z) > 7 && noise(x / 7, z / 7) > 0.35 : onStreet(x, z, (t.id === 'silvretta' || t.id === 'tarn' ? 1.5 : 8) + w))) k = 1; return k; }
/** Cars and cycles that wait in the towns. */
export const RIDES = ([['cycle', 372, -70, 0.3, '#d8433f'], ['cycle', 374, -70.4, 0.3, '#2f6fd0'], ['cycle', 344, -116, 2.8, '#2fa36b'], ['classic', -268, 246, 2.6, '#b8322a'], ['streetbike', -272, 236, 1.2, '#8fd0c0'], ['hatch', 352, 210, 0.3, '#f0e0a0'], ['classic', 60, -333.5, 1.57, '#20242c'], ['wedge', 300, -286, 1, '#e8e2d2'], ['streetbike', 124, 378, 1.2, '#f0b429'], ['hatch', 118, 434, 0.2, '#3a6fd0'], ['classic', -300, -42, 1.57, '#2b4a3c'], ['hatch', -214, -226, 0.2, '#6a4a7a'], ['cruiser', 96, 52, 2.4, '#8a5a3a']] as const).map(([def, x, z, yaw, paint]) => ({ def, x: MER.x + x, z: MER.z + z, yaw, paint }));
/** Fields of tulips beside the windmills, in bands of colour. */ export const TULIPS: Rect = [214, -150, 280, -102];
export function merGrass(x: number, z: number, r: () => number): { cell: number; h: number } | null {
  const k = r(), h = merHeight(x, z); if (inside(POLDER, x, z, 6) || h > 52 || inside(TULIPS, x, z, 1)) return null; for (const p of PONDS) if (pondAt(p, x, z) < 1.05) return null; if (paved(x, z) > 0.3) return null; const t = townAt(x, z); if (t && Math.hypot(x - t.x, z - t.z) < t.r * 0.72) return k < 0.12 && noise(x / 9, z / 9) > 0.6 ? { cell: 4, h: 0.24 } : null; const n = noise(x / 13 + 2, z / 13); return k < 0.3 + n * 0.3 ? { cell: 4, h: 0.34 } : k > 0.965 ? { cell: n > 0.5 ? 7 : 6, h: 0.45 } : null;
}
const S = (id: string, name: string, about: string, x: number, z: number, yaw: number, icon: string, color: string): Spot => ({ id, name, about, x, z, yaw, icon, color });
export const SPOTS: Spot[] = [
  S('dock', 'Meridia harbour', 'The ferry, and the way into ten towns.', DOCK.x, DOCK.z - 6, Math.PI, 'boat', '#7fe0d0'), S('merlune', 'Merlune Bay', 'Trees of light and a garden in the sky.', 318, -290, 0.6, 'tower', '#8fe8f4'), S('silvretta', 'Silvretta', 'The Grand Hotel Edelweiss, above its lake.', 26, -322, 0, 'home', '#e8f4ff'), S('dunmorrow', 'Dunmorrow Castle', 'A castle on black rock. Mind the one o’clock gun.', -338, -322, -2, 'home', '#b8c0d0'), S('walzburg', 'Walzburg', 'A yellow palace, coffee and waltzes.', -372, -24, -1.57, 'music', '#ffe08a'),
  S('aurelia', 'Arena of Aurelia', 'Two thousand years old, and still standing. Mostly.', -322, 258, -1.4, 'eye', '#ffc08a'), S('alcazul', 'Alcazul', 'Yellow tram, blue tiles, and a view from the old fort.', -62, 322, 3.1, 'eye', '#7fb4ff'), S('corcovinha', 'Corcovinha beach', 'Wave-paved promenade and the cable car to the Loaf.', 204, 386, 0.5, 'wave', '#7fe08a'), S('limone', 'Costa Limone', 'Houses stacked above the sea.', 344, 158, 1.57, 'eye', '#ffe45c'), S('keizer', 'Keizerveld', 'Canals, gables and tulips.', 306, -94, 1.57, 'boat', '#ff9f6a'), S('tarn', 'Tarnhaven', 'The steamer pier and the hill luge.', 86, -6, -1.9, 'flag', '#8fd0ff'),
];
export const MERIDIA: Land = { id: 'mer', name: MER.name, x: MER.x, z: MER.z, half: MER.half, grid: MER.grid, reach: 1250, dry: 560, ground: merGround, color: merColor, region: merRegion, water: merWater, ponds: PONDS, grass: merGrass, spots: SPOTS, about: 'Ten towns on one island' };

/* Ways of the rides, from the middle of the island, heights above the sea. */
const over = (l: P2[], up: number): [number, number, number][] => l.map(([x, z]) => [x, merHeight(x, z) + up, z]);
export const TRAM_LINE = () => { const q = ways[10]; const l: [number, number, number][] = []; for (let i = 4; i < q.p.length - 3; i += 6) l.push([q.p[i].x, merHeight(q.p[i].x, q.p[i].z) + 0.12, q.p[i].z]); return l; };
export const LAKE_LINE = (): [number, number, number][] => { const p = pond('tarn'); return Array.from({ length: 16 }, (_, i) => { const a = -0.05 + (i / 16) * Math.PI * 2, k = i ? 0.62 + 0.05 * Math.sin(i * 2.1) : 0.78; return [p.x + Math.cos(a) * p.rx * k, p.y, p.z + Math.sin(a) * p.rz * k]; }); };
export const CANAL_LINE: [number, number, number][] = ([[387, -100], [387, -118], [396, -118.5], [440, -118.5], [451, -114], [451.5, -100], [451.5, -78], [448, -60], [440, -59.5], [398, -59.5], [388, -62], [387, -78]] as P2[]).map(([x, z]) => [x, 0, z]);
export const LUGE_LINE = () => { const l = over([[LUGE.x + 4, LUGE.z + 8], [-40, -222], [-10, -226], [14, -214], [36, -196], [70, -190], [104, -180], [96, -154], [70, -140], [78, -118], [112, -106], [128, -84], [108, -62], [86, -50], [84, -34]], 0.35); /* always a little downhill, on trestles where the ground dips */ for (let i = l.length - 2; i >= 0; i--) l[i][1] = Math.max(l[i][1], l[i + 1][1] + 0.9); return l; };
export const CABLE_LINE = (): [number, number, number][] => { const a = { x: 216, y: merHeight(216, 400) + 6.5, z: 400 }, b = { x: ROCK.x - 6, y: ROCK.h + 2.5, z: ROCK.z - 6 }; return Array.from({ length: 11 }, (_, i) => { const t = i / 10; return [lerp(a.x, b.x, t), lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * 5, lerp(a.z, b.z, t)]; }); };
