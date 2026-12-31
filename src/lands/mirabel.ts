import { clamp, fbm, lerp, noise, smooth } from '../core/math';
import { Way, flatten, mix, pave, type Land, type P2, type Pad, type Pond, type RGB1, type Spot } from './ways';

/** Mirabilia, the Isle of Wonders: buildings of the ancient world beside buildings nobody would dare to build. Relative to its centre. */
export const MIR = { x: 500, z: -1800, half: 512, grid: 257, r: 425, name: 'Mirabilia' };
export const MPONDS: (Pond & { id: string })[] = [{ id: 'mere', x: -30, z: -128, rx: 88, rz: 46, y: 8, deep: 9 }];
export const MERE = MPONDS[0];
export const DOCK: Pad = { x: 0, z: 400, r: 20, h: 2.7 }, ARENA: Pad & { a: number; b: number } = { x: 0, z: 185, r: 98, h: 9, a: 62, b: 52 }, TWINE: Pad = { x: -225, z: 196, r: 40, h: 11 }, LOOP: Pad = { x: -122, z: 296, r: 30, h: 6 }, PYRAMID: Pad = { x: 256, z: 120, r: 84, h: 10 }, STEPPED: Pad = { x: -306, z: 24, r: 46, h: 14 }, PHAROS: Pad = { x: -56, z: 368, r: 15, h: 5 }, CRAG: Pad = { x: 30, z: -275, r: 60, h: 54 };
/** Red rock with a temple cut into its western face. */
export const MESA = { x: 340, z: -84, hx: 46, hz: 60, h: 52, foot: 13, face: 293 };
/** The way of the long wall over the hills in the north-west. */
export const WALL: P2[] = [[-338, -74], [-312, -112], [-268, -142], [-238, -192], [-190, -226], [-152, -270], [-104, -300], [-88, -340]];
const near = (l: P2[], x: number, z: number) => { let b = Infinity; for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], [bx, bz] = l[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b; };
export const wallDist = (x: number, z: number) => near(WALL, x, z);
/** 1 in the desert of the east. */
export const desert = (x: number, z: number) => smooth(118, 176, x + (noise(x / 40, z / 40) - 0.5) * 30) * smooth(-170, -120, z) * (1 - smooth(262, 310, z));
/** 1 in the jungle of the west. */
export const jungle = (x: number, z: number) => (1 - smooth(-190, -140, x)) * smooth(-70, -20, z) * (1 - smooth(110, 150, z));
/** 1 in the dark wood under the castle. */
export const darkwood = (x: number, z: number) => (1 - smooth(-40, 10, x)) * (1 - smooth(-130, -90, z));
export const mereAt = (x: number, z: number) => Math.hypot((x - MERE.x) / MERE.rx, (z - MERE.z) / MERE.rz) + (noise(x / 12, z / 12) - 0.5) * 0.16;
/** The clearing where the great spider walks. */
export const WEAVER = { x: -126, z: -222 };
/** Where the light that lifts you to Skyhold stands, and how high Skyhold floats. */
export const HOLD = { x: 84, z: 62, y: 122 };
const PADS = [DOCK, ARENA, TWINE, LOOP, PYRAMID, STEPPED, PHAROS];
export const coast = (x: number, z: number) => { const R = Math.hypot(x, z); return MIR.r + (fbm(x / 120 + 51, z / 120 + 18, 3) - 0.5) * 90 * smooth(180, 380, R) - R; };
function base(x: number, z: number) {
  const c = coast(x, z); if (c < 0) return Math.max(-46, c * 0.17 - 0.3) - smooth(0, 200, -c) * 3 * noise(x / 50, z / 50);
  const d = desert(x, z); let rise = 0.16, h = 8 + 6 * smooth(60, 220, c) + (fbm(x / 90 + 16, z / 90 + 2, 3) - 0.5) * 16; h = lerp(h, 10 + 6 * Math.pow(0.5 + 0.5 * Math.sin(x / 19 + Math.sin(z / 31) * 1.6), 2) * noise(x / 60, z / 60 + 5), d);
  /* the ridge that carries the long wall */ { const w = wallDist(x, z); if (w < 90) { h += (17 + 15 * noise(x / 46 + 3, z / 46)) * Math.pow(1 - smooth(0, 90, w), 1.3); rise = Math.max(rise, 0.75 * (1 - smooth(20, 80, w))); } }
  h = flatten(PADS, x, z, h, 0.6);
  /* the mere, then the crag above it */ { const m = mereAt(x, z); if (m < 1.9) h = m < 1 ? Math.min(h, MERE.y - 0.25 - MERE.deep * smooth(1, 0.35, m)) : lerp(MERE.y + 0.7, h, smooth(1.12, 1.9, m)); }
  { const q = Math.hypot(x - CRAG.x, z - CRAG.z) - CRAG.r + (noise(x / 13, z / 13) - 0.5) * 12; if (q < 34) { h = q < 0 ? CRAG.h : lerp(CRAG.h, h, smooth(0, 34, q) * 0.72 + 0.28 * smooth(0, 9, q)); rise = 3; } if (Math.hypot(x - CRAG.x, z - CRAG.z) < CRAG.r - 7) h = CRAG.h; }
  /* the mesa: sheer on its western side */ { const q = Math.max(Math.abs(x - MESA.x) - MESA.hx - (x > MESA.x ? (noise(z / 14, 3) - 0.5) * 12 : 0), Math.abs(z - MESA.z) - MESA.hz + (noise(x / 14, 8) - 0.5) * 12); if (q < 16) { const f = lerp(MESA.foot, h, smooth(4, 16, q)); h = q < 0 ? MESA.h + (noise(x / 16, z / 16) - 0.5) * 9 : lerp(MESA.h, f, x < MESA.x - MESA.hx + 6 ? smooth(0, 2, q) : smooth(0, 13, q)); rise = 3; } const court = Math.hypot((x - 268) / 28, (z - MESA.z) / 26); if (court < 1.5 && x < 295) h = lerp(MESA.foot, h, smooth(1, 1.5, court)); }
  return Math.min(h, 0.1 + c * rise);
}
export const PATHS: P2[][] = [
  [[0, 400], [0, 366], [0, 330], [0, 290], [0, 252]], [[0, 262], [-52, 252], [-84, 220], [-94, 185], [-80, 142], [-46, 114], [0, 106], [46, 114], [80, 142], [94, 185], [84, 220], [52, 252], [0, 262]], [[-84, 220], [-130, 226], [-176, 210], [-206, 200]], [[0, 330], [-44, 326], [-92, 302]],
  [[94, 185], [126, 168], [160, 140], [188, 124]], [[126, 168], [146, 96], [168, 24], [206, -44], [256, -84]], [[-94, 185], [-150, 124], [-206, 66], [-268, 30]], [[-206, 66], [-222, 4], [-270, -46], [-328, -62]], [[0, 106], [40, 66], [88, 0], [122, -80], [138, -160], [128, -222], [104, -252], [66, -266], [44, -268]], [[0, 330], [70, 332], [130, 336], [180, 330], [208, 322]], [[0, 366], [-40, 370]], [[40, 66], [0, 16], [-40, -20], [-52, -70]],
];
/** Height of the castle road: a steady climb that ends level with the gate. */
const climb = (w: Way) => { const near = (x: number, z: number) => { let b = 0, d = 1e9; w.p.forEach((p, i) => { const q = Math.hypot(p.x - x, p.z - z); if (q < d) { d = q; b = i; } }); return b; }, a = near(134, -132), e = near(90, -259), y0 = w.p[a].y; w.p.forEach((p, i) => { if (i > a) p.y = i >= e ? CRAG.h : lerp(y0, CRAG.h, (i - a) / (e - a)); }); return w; };
const paths = PATHS.map((l, i) => new Way(l, 40 + l.length * 12, i === 8 ? 900 : 220, base, i < 2 ? 4.2 : i === 8 ? 3.6 : 2.6)).map((w, i) => (i === 8 ? climb(w) : w));
export const onPath = (x: number, z: number, m = 0) => paths.some((w) => !!w.near(x, z, w.half + m));
export function mirGround(x: number, z: number) { const q = pave(paths, x, z, base(x, z), 10); const m = mereAt(x, z); if (m < 1) { q.h = Math.min(q.h, MERE.y - 0.25 - MERE.deep * smooth(1, 0.35, m)); q.s = 0; } return q; }
export const mirHeight = (x: number, z: number) => mirGround(x, z).h;
export const mirWater = (x: number, z: number) => (mereAt(x, z) < 1.1 ? MERE.y : null);
/** The glass sphere floats off the south-east shore, at the end of its bridge. */
export const DEW = (() => { const dx = 0.55, dz = 0.835; let d = 300; while (mirHeight(dx * d, dz * d) > 0.7 && d < 480) d += 2; const s = { x: dx * d, z: dz * d }; return { x: s.x + dx * 58, z: s.z + dz * 58, r: 25, y: 1.9, yaw: Math.atan2(dx, dz), shore: s }; })();
/** How the top of the long wall runs. */
export const RAMPART = new Way(WALL, 150, 60, (x, z) => mirHeight(x, z), 2.6);
export function mirRegion(x: number, z: number) {
  if (Math.hypot(x - DEW.x, z - DEW.z) < 34) return 'The Dewdrop'; if (mirHeight(x, z) < -7) return 'Open Sea'; const at = (p: { x: number; z: number }, r: number) => Math.hypot(x - p.x, z - p.z) < r; if (at(ARENA, 76)) return 'The Grand Arena'; if (at(TWINE, 48)) return 'The Twine'; if (at(LOOP, 48)) return 'The Loop'; if (at(PYRAMID, 84)) return 'Pyramid of the Sun King'; if (at(STEPPED, 50)) return 'Temple of the Feathered Serpent'; if (at({ x: 280, z: MESA.z }, 44)) return 'The Rose Treasury'; if (at(PHAROS, 28)) return 'The Great Light'; if (at(CRAG, 76)) return 'Thornwick Castle'; if (at(HOLD, 14)) return 'Skyhold'; if (mereAt(x, z) < 1.2) return 'Thornwick Mere'; if (wallDist(x, z) < 12) return 'The Long Wall'; if (darkwood(x, z) > 0.5) return 'Hollow Wood'; return desert(x, z) > 0.5 ? 'Sunfall Desert' : jungle(x, z) > 0.5 ? 'Serpent Jungle' : MIR.name;
}
export function mirColor(wx: number, wz: number, h: number, slope: number): RGB1 {
  const x = wx - MIR.x, z = wz - MIR.z, w = noise(x / 15, z / 15), d = desert(x, z), sand: RGB1 = mix([0.86, 0.71, 0.48], [0.8, 0.62, 0.4], fbm(x / 30, z / 30, 3)); let c = mix([0.38, 0.6, 0.24], [0.48, 0.66, 0.29], smooth(0.35, 0.65, fbm(x / 60 + 3, z / 60, 3)));
  c = mix(c, [0.22, 0.45, 0.17], jungle(x, z) * 0.9); c = mix(c, mix([0.16, 0.28, 0.16], [0.26, 0.38, 0.19], w), darkwood(x, z) * 0.9); c = mix(c, sand, d); const red = Math.max(Math.abs(x - MESA.x) - MESA.hx, Math.abs(z - MESA.z) - MESA.hz) < 17; c = mix(c, red ? mix([0.72, 0.38, 0.28], [0.82, 0.52, 0.38], 0.5 + 0.5 * Math.sin(h * 0.9 + w * 3)) : [0.42, 0.42, 0.42], red ? smooth(15, 21, h) : smooth(0.7, 1.2, slope));
  c = mix(c, [0.92, 0.85, 0.67], 1 - smooth(1.7, 3, h + noise(x / 9, z / 9) * 1.2)); if (h < 0.3) c = mix(c, [0.5, 0.6, 0.52], smooth(0, -10, h)); const m = mereAt(x, z); if (m < 1.2) c = mix(c, [0.3, 0.33, 0.26], smooth(1.2, 1.02, m)); if (mirGround(x, z).s) c = mix(c, d > 0.4 ? [0.84, 0.72, 0.54] : darkwood(x, z) > 0.4 ? [0.42, 0.38, 0.33] : [0.76, 0.71, 0.62], 0.88);
  const n = 0.94 + noise(x / 5, z / 5) * 0.12; return [clamp(c[0] * n, 0, 1), clamp(c[1] * n, 0, 1), clamp(c[2] * n, 0, 1)];
}
export const built = (x: number, z: number, m = 0) => { const at = (p: { x: number; z: number }, r: number) => Math.hypot(x - p.x, z - p.z) < r + m; return at(ARENA, 70) || at(TWINE, 34) || at(LOOP, 34) || Math.max(Math.abs(x - PYRAMID.x), Math.abs(z - PYRAMID.z)) < 60 + m || Math.max(Math.abs(x - STEPPED.x), Math.abs(z - STEPPED.z)) < 34 + m || at(PHAROS, 13) || at(DOCK, 14) || at(CRAG, 66) || at(HOLD, 9) || at(WEAVER, 15) || wallDist(x, z) < 5 + m || (Math.abs(x - 275) < 26 + m && Math.abs(z - MESA.z) < 26 + m); };
export function mirGrass(x: number, z: number, r: () => number): { cell: number; h: number } | null { if (coast(x, z) < 14 || built(x, z, 1) || desert(x, z) > 0.4 || mirGround(x, z).s || mereAt(x, z) < 1.1) return null; const k = r(), n = noise(x / 13 + 7, z / 13); return n > 0.66 && k < 0.4 ? { cell: 28, h: 0.5 } : k < 0.5 ? { cell: 4, h: 0.38 } : k < 0.6 ? { cell: 27, h: 0.5 } : null; }
const HP = Math.PI / 2;
export const MSPOTS: Spot[] = [
  { id: 'dock', name: 'Mirabilia harbour', about: 'Boats and the ferry home, under the Great Light.', x: 0, z: 392, yaw: Math.PI, icon: 'boat', color: '#7fe0d0' }, { id: 'arena', name: 'The Grand Arena', about: 'A stone ring for fifty thousand people. Walk out on the sand.', x: 0, z: 256, yaw: Math.PI, icon: 'flag', color: '#ffd9a0' },
  { id: 'twine', name: 'The Twine', about: 'A hotel of two towers wound round each other. Take the lift to the top.', x: -190, z: 206, yaw: -HP - 0.3, icon: 'bed', color: '#7fd8ff' }, { id: 'loop', name: 'The Loop', about: 'Offices inside a golden ring that stands on its edge.', x: -78, z: 310, yaw: -HP, icon: 'tower', color: '#ffd36b' },
  { id: 'dew', name: 'The Dewdrop', about: 'A shop inside a glass sphere on the sea.', x: 196, z: 326, yaw: 0.6, icon: 'cart', color: '#9fe8ff' }, { id: 'pyramid', name: 'Pyramid of the Sun King', about: 'Four thousand years of stone, and a way up.', x: 178, z: 122, yaw: HP, icon: 'eye', color: '#ffc94d' },
  { id: 'rose', name: 'The Rose Treasury', about: 'A temple cut into a red cliff.', x: 252, z: -84, yaw: HP, icon: 'gem', color: '#ff9f8a' }, { id: 'serpent', name: 'Temple of the Feathered Serpent', about: 'Climb the great stairs above the jungle.', x: -262, z: 28, yaw: -HP, icon: 'eye', color: '#a8f07f' }, { id: 'wall', name: 'The Long Wall', about: 'Towers and battlements over the hills.', x: -316, z: -59, yaw: -2.6, icon: 'eye', color: '#d8c8a8' },
  { id: 'castle', name: 'Thornwick Castle', about: 'A school for wizards on its crag, and the creatures that live round it.', x: 86, z: -262, yaw: -HP - 0.2, icon: 'home', color: '#c9a0ff' }, { id: 'hold', name: 'Skyhold', about: 'A headquarters that never touches the ground. Step into the light.', x: 72, z: 66, yaw: HP - 0.3, icon: 'tower', color: '#7fd8ff' },
];
export const MIRABEL: Land = { id: 'mir', name: MIR.name, x: MIR.x, z: MIR.z, half: MIR.half, grid: MIR.grid, reach: 1000, dry: 430, ground: mirGround, color: mirColor, region: mirRegion, water: mirWater, ponds: MPONDS, grass: mirGrass, spots: MSPOTS, about: 'The Isle of Wonders' };
