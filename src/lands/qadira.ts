import { clamp, fbm, lerp, noise, smooth } from '../core/math';
import { Way, flatten, mix, pave, shoreOf, type Land, type P2, type Pad, type Pond, type RGB1, type Spot } from './ways';

/** Qadira: an island of sand. Everything here is measured from its middle; -z is north. */
export const QAD = { x: 2100, z: -1760, half: 640, grid: 321, r: 540, name: 'Qadira' };
export const KASBAH = { x: 150, z: 320, r: 66, h: 9 }, STATION = { x: -6, z: 312, r: 34, h: 8 }, OASIS = { x: -10, z: 118, r: 66, h: 7 }, CAMP = { x: 46, z: 88, yaw: -2.1 }, SICK = { x: 62, z: 424, r: 22, h: 7 }, DOCK = { x: 214, z: 492, r: 20, h: 3 }, ARCH = { x: -316, z: -66, r: 22, h: 11, yaw: 0.5 }, WRECK = { x: 268, z: -70, yaw: 0.9 }, BONES = { x: 104, z: -236, yaw: -0.5 }, KING = { x: -70, z: -300, r: 190, h: 56 }, HEAD = { x: -300, z: 400 };
export const POOLS: Pond[] = [{ id: 'oasis', x: OASIS.x, z: OASIS.z, rx: 32, rz: 20, y: 6, deep: 3 } as Pond];
/** Table mountains of red rock, with steep sides and flat tops. */
export const MESAS: [number, number, number, number][] = [[-382, -140, 52, 44], [-270, -170, 34, 36], [-400, -10, 40, 32], [-300, 44, 26, 24], [-224, -84, 18, 21], [-366, 104, 30, 27]];
export const pondAt = (p: Pond, x: number, z: number) => Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) * (1 + (noise(x / 9 + p.x, z / 9) - 0.5) * 0.22);
/** How much of the sea of sand there is at a spot: none by the town and the rocks, all of it in the north and east. */
export function sands(x: number, z: number) { const calm = (q: { x: number; z: number }, r: number) => smooth(r, r + 90, Math.hypot(x - q.x, z - q.z)); return Math.min(calm(KASBAH, 74), calm(STATION, 42), calm(OASIS, 62), calm(DOCK, 40), calm(SICK, 26), calm(HEAD, 30), smooth(-250, -130, x + (noise(z / 40, 3) - 0.5) * 40) + 0.12); }
/** The wind comes from one side all year: a long slope up to the crest, and a slip face behind it at the steepest angle dry sand can hold, about 34 degrees. */
export const WIND = { x: 0.8, z: 0.6, gap: 100, slip: 0.37, repose: 34 };
export function dune(x: number, z: number) {
  const u = x * WIND.x + z * WIND.z + 20 * Math.sin((x * WIND.z - z * WIND.x) / 74) + (fbm(x / 170 + 4, z / 170 + 9, 2) - 0.5) * 74, k = Math.floor(u / WIND.gap), t = u / WIND.gap - k, v = (x * WIND.z - z * WIND.x) / 130, H = (i: number) => 4 + 10 * smooth(0.25, 0.75, noise(v + i * 7.3, i * 3.1)), h = lerp(H(k), H(k + 1), smooth(0, 1, t)), up = 1 - WIND.slip;
  return h * (t < up ? Math.pow(Math.sin((t / up) * Math.PI / 2), 1.6) : Math.pow(Math.cos(((t - up) / WIND.slip) * Math.PI / 2), 1.3));
}
function wild(x: number, z: number) {
  const R = Math.hypot(x, z), coast = QAD.r + (fbm(x / 150 + 31, z / 150 + 2, 3) - 0.5) * 90 * smooth(200, 420, R) - R; if (coast < 0) return Math.max(-46, coast * 0.16 - 0.3) - smooth(0, 200, -coast) * 3 * noise(x / 50, z / 50);
  const s = sands(x, z); let h = 5 + 4 * smooth(40, 200, coast) + (noise(x / 60, z / 60) - 0.5) * 2.4 + dune(x, z) * s * smooth(20, 150, coast);
  /* the Old King: a star dune with four long arms */ { const d = Math.hypot(x - KING.x, z - KING.z) / KING.r; if (d < 1) { const a = Math.atan2(x - KING.x, z - KING.z), arm = 0.5 + 0.5 * Math.cos(a * 4 + Math.sin(d * 5) * 1.1); h = lerp(h, 9 + KING.h * Math.pow(1 - d, 1.15) * lerp(1, 0.62 + 0.38 * arm, smooth(0.04, 0.35, d)), smooth(1, 0.72, d)); } }
  let rise = 0.13; for (const [mx, mz, r, top] of MESAS) { const d = Math.hypot(x - mx, z - mz) / r + (noise(x / 15 + mx, z / 15) - 0.5) * 0.34 + (noise(x / 5, z / 5 + mz) - 0.5) * 0.1; if (d < 1.9) { h = Math.max(h, lerp(h, top * 0.34, smooth(1.9, 1.12, d)), top * smooth(1.14, 0.9, d) + (noise(x / 12, z / 12) - 0.5) * 2); rise = 1.5; } }
  return Math.min(h, 0.1 + coast * rise);
}
const PADS: Pad[] = [KASBAH, STATION, OASIS, SICK, DOCK, ARCH].map((p) => ({ x: p.x, z: p.z, r: p.r, h: p.h }));
function wet(x: number, z: number, h: number) { for (const p of POOLS) { const d = pondAt(p, x, z); if (d < 1.9) h = d < 1 ? Math.min(h, p.y - 0.25 - p.deep * smooth(1, 0.35, d)) : lerp(p.y + 0.6, h, smooth(1.1, 1.9, d)); } return h; }
const base = (x: number, z: number) => wet(x, z, flatten(PADS, x, z, wild(x, z), 1.1));
/** Gravel tracks for cars. */
export const TRACKS: P2[][] = [
  [[HEAD.x, HEAD.z], [-236, 372], [-150, 352], [-76, 344], [-6, 332]], [[-6, 332], [30, 352], [64, 340], [84, 322]], [[30, 352], [44, 384], [50, 404]], [[150, 384], [176, 430], [206, 466], [214, 492]], [[-6, 332], [-44, 290], [-62, 230], [-66, 170], [-78, 120]], [[-78, 120], [-150, 92], [-210, 30], [-262, -24], [-300, -52]],
  [[-66, 170], [-20, 168], [40, 160], [86, 120], [150, 60], [214, 6], [252, -40]], [[214, 320], [280, 270], [360, 180], [440, 110], [516, 72]], [[252, -40], [222, -120], [160, -190], [122, -222]],
];
const ways = TRACKS.map((l) => new Way(l, 36 + l.length * 12, 240, base, 3.6));
export const onTrack = (x: number, z: number, m = 0) => ways.some((w) => !!w.near(x, z, w.half + m));
export function qadGround(x: number, z: number) { const q = pave(ways, x, z, base(x, z), 11); for (const p of POOLS) { const d = pondAt(p, x, z); if (d < 1) { q.h = Math.min(q.h, p.y - 0.25 - p.deep * smooth(1, 0.35, d)); q.s = 0; } } return q; }
export const qadHeight = (x: number, z: number) => qadGround(x, z).h;
export const qadWater = (x: number, z: number) => { for (const p of POOLS) if (pondAt(p, x, z) < 1.1) return p.y; return null; };
export const shore = (x: number, z: number, dx: number, dz: number, level = 0.6) => shoreOf(qadHeight, x, z, dx, dz, level);
/** Cars that wait at Dune Station, free to take. */
export const RIDES = ([['cruiser', -30, 318, 2.6, '#d9c089'], ['cruiser', -24, 322, 2.6, '#8a5a3a'], ['hopper', -18, 326, 2.6, '#c9553d'], ['sandbug', 18, 322, -2.6, '#f0b429'], ['sandbug', 22.5, 319, -2.6, '#2f9fb0'], ['dunequad', 11.5, 325, -2.6, '#d8433f'], ['dunequad', 9, 326.5, -2.6, '#2fa36b'], ['dunequad', 6.5, 328, -2.6, '#3a6fd0'], ['cruiser', 88, 334, 1.2, '#e8e2d2'], ['dunequad', 58, 74, 0.6, '#e07a2a']] as const).map(([def, x, z, yaw, paint]) => ({ def, x: QAD.x + x, z: QAD.z + z, yaw, paint }));
/** The dune safari: gates to drive through, in order. */
export const COURSE: P2[] = [[-66, 222], [-150, 150], [-120, 20], [-40, -40], [60, -20], [150, -60], [230, -150], [150, -300], [20, -250], [-30, -130], [90, 20], [40, 160], [-44, 290]];
export const SPOTS: Spot[] = [
  { id: 'dock', name: 'Qadira dock', about: 'Boats and the ferry home.', x: DOCK.x, z: DOCK.z - 4, yaw: Math.PI, icon: 'boat', color: '#7fe0d0' }, { id: 'kasbah', name: 'Qasr Tamir', about: 'A mud-brick town with a market in its walls.', x: 89, z: 320, yaw: Math.PI / 2, icon: 'home', color: '#ffb46a' },
  { id: 'station', name: 'Dune Station', about: 'Jeeps, sand buggies and quads for the dunes, and a timed safari.', x: -6, z: 326, yaw: Math.PI, icon: 'flag', color: '#ffc94d' }, { id: 'oasis', name: 'Oasis of Lanterns', about: 'Palms, still water, tents and camels to ride.', x: 30, z: 104, yaw: 2.2, icon: 'eye', color: '#5fe0a0' },
  { id: 'arch', name: 'The Needle Arch', about: 'A red stone arch among table mountains.', x: -300, z: -44, yaw: -2.4, icon: 'eye', color: '#ff8a5a' }, { id: 'wreck', name: 'Ship in the sand', about: 'The sea went away and left her here.', x: 246, z: -44, yaw: 2.4, icon: 'eye', color: '#d8b48a' }, { id: 'bones', name: 'Valley of the old whales', about: 'Bones from when all this was sea floor.', x: 118, z: -218, yaw: -2.5, icon: 'eye', color: '#f2e6cc' },
];
export function qadRegion(x: number, z: number) {
  if (qadHeight(x, z) < -7) return 'Open Sea'; const at = (q: { x: number; z: number }, r: number) => Math.hypot(x - q.x, z - q.z) < r; if (at(KASBAH, 74)) return 'Qasr Tamir'; if (at(STATION, 46)) return 'Dune Station'; if (at(OASIS, 74)) return 'Oasis of Lanterns'; if (at(KING, 150)) return 'The Old King'; if (at(WRECK, 46)) return 'Ship in the sand'; if (at(BONES, 44)) return 'Valley of the old whales'; if (x < -190 && z > -220 && z < 150) return 'Red Tables'; return sands(x, z) > 0.5 ? 'The Golden Sea' : QAD.name;
}
export function qadColor(wx: number, wz: number, h: number, slope: number): RGB1 {
  const x = wx - QAD.x, z = wz - QAD.z, s = sands(x, z), f = fbm(x / 50, z / 50, 3); let c = mix([0.86, 0.66, 0.4], [0.93, 0.74, 0.47], smooth(0.35, 0.65, f)); /* deep gold in the dunes, paler on the plain */ c = mix(c, [0.9, 0.62, 0.33], s * 0.55); c = mix(c, [0.8, 0.52, 0.27], s * smooth(0.4, 0.72, slope) * 0.6);
  const red = Math.max(...MESAS.map(([a, b, r]) => 1 - smooth(1, 1.7, Math.hypot(x - a, z - b) / r))); if (red > 0) { const band = Math.sin(h * 0.9 + noise(x / 30, z / 30) * 3); c = mix(c, mix([0.62, 0.27, 0.16], [0.8, 0.43, 0.26], smooth(-0.5, 0.6, band)), red * Math.max(smooth(0.5, 1.1, slope), 0.8 * smooth(8, 16, h))); }
  const o = Math.hypot(x - OASIS.x, z - OASIS.z), d = pondAt(POOLS[0], x, z); if (o < 90) c = mix(c, mix([0.4, 0.52, 0.24], [0.52, 0.6, 0.3], f), smooth(1.9, 1.15, d + (noise(x / 7, z / 7) - 0.5) * 0.6) * 0.9); if (d < 1.15) c = mix(c, [0.5, 0.44, 0.3], smooth(1.15, 0.95, d));
  c = mix(c, [0.95, 0.86, 0.68], 1 - smooth(1.5, 3, h)); if (h < 0.3) c = mix(c, [0.55, 0.62, 0.5], smooth(0, -10, h)); if (qadGround(x, z).s) c = mix(c, [0.7, 0.56, 0.4], 0.8); const n = 0.95 + noise(x / 5, z / 5) * 0.1; return [clamp(c[0] * n, 0, 1), clamp(c[1] * n, 0, 1), clamp(c[2] * n, 0, 1)];
}
export function qadGrass(x: number, z: number, r: () => number): { cell: number; h: number } | null { const k = r(), d = pondAt(POOLS[0], x, z); if (d < 1.04) return null; if (d < 1.3) return k < 0.6 ? { cell: 29, h: 1.3 } : { cell: 4, h: 0.4 }; if (d < 1.9) return k < 0.6 ? { cell: 4, h: 0.3 } : k < 0.66 ? { cell: 7, h: 0.4 } : null; if (Math.hypot(x - KASBAH.x, z - KASBAH.z) < 82 || Math.hypot(x - STATION.x, z - STATION.z) < 30) return null; return sands(x, z) < 0.3 && noise(x / 11, z / 11) > 0.62 && k < 0.16 ? { cell: 27, h: 0.5 } : null; }
export const QADIRA: Land = { id: 'qad', name: QAD.name, x: QAD.x, z: QAD.z, half: QAD.half, grid: QAD.grid, reach: 1250, dry: 540, ground: qadGround, color: qadColor, region: qadRegion, water: qadWater, ponds: POOLS, grass: qadGrass, spots: SPOTS, about: 'Golden dunes, an oasis and a town of clay' };

/** Sandstorms are rare. While somebody is on the island the sky is asked now and then; most of the time nothing comes. */
export const STORM = { ask: 90, chance: 0.07, warn: 14, least: 70, most: 125 };
export const rolls = (r: number) => r < STORM.chance;
/** How thick the air is, 0 to 1, from the seconds since the warning and how long the storm lasts. */
export const thick = (t: number, len: number) => smooth(STORM.warn * 0.5, STORM.warn + 9, t) * smooth(STORM.warn + len + 12, STORM.warn + len - 8, t);
