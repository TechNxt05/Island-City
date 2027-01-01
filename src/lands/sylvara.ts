import { clamp, eroded, fbm, lerp, noise, smooth } from '../core/math';
import { Way, flatten, mix, pave, shoreOf, type Land, type P2, type Pad, type Pond, type RGB1, type Spot } from './ways';

/** Sylvara: a deep green forest with tall falls, an animal sanctuary, a bamboo wood, cherry trees round a pond, and open downs under snowy peaks. Relative to its centre. */
export const SYL = { x: -1920, z: 640, half: 512, grid: 257, r: 425, name: 'Sylvara' };
/** Pools of the forest, from the great falls downhill. Each spills into the next. */
export const PONDS: (Pond & { id: string })[] = [
  { id: 'emerald', x: -170, z: -150, rx: 31, rz: 29, y: 17, deep: 5 }, { id: 'moss1', x: -121, z: -108, rx: 15, rz: 14, y: 11.6, deep: 2.6 }, { id: 'moss2', x: -84, z: -78, rx: 16, rz: 15, y: 7.6, deep: 2.6 }, { id: 'petal', x: -30, z: -34, rx: 33, rz: 25, y: 5.6, deep: 3 },
  { id: 'tamsin', x: 196, z: -186, rx: 88, rz: 52, y: 7, deep: 7 }, { id: 'hole', x: 96, z: 268, rx: 33, rz: 21, y: 6.2, deep: 1.5 },
];
export const pond = (id: string) => PONDS.find((p) => p.id === id)!;
const E = pond('emerald');
/** The hollow: an open ring of cliffs round the first pool. Its mouth looks down the stream. */
export const HOLLOW = { x: E.x, z: E.z, r: 38, rim: 66, mouth: Math.atan2(42, 49), gap: 0.95, /** Where the water comes over, as an angle, and half its width. */ fall: Math.atan2(-29, -16), wide: 7.5 };
/** Smaller falls between the pools: top and foot. */
export const STEPS = [['emerald', 'moss1'], ['moss1', 'moss2'], ['moss2', 'petal']].map(([a, b]) => { const p = pond(a), q = pond(b), L = Math.hypot(q.x - p.x, q.z - p.z), ux = (q.x - p.x) / L, uz = (q.z - p.z) / L, ra = 1 / Math.hypot(ux / p.rx, uz / p.rz), rb = 1 / Math.hypot(ux / q.rx, uz / q.rz), gap = L - ra - rb, m = ra + gap * 0.5; return { a: p, b: q, x: p.x + ux * m, z: p.z + uz * m, yaw: Math.atan2(ux, uz), top: p.y, foot: q.y, gap }; });
export const LODGE: Pad = { x: 70, z: 62, r: 34, h: 10 }, DOCK: Pad = { x: 392, z: 66, r: 20, h: 2.7 }, BAMBOO: Pad = { x: -268, z: 62, r: 58, h: 15 }, WOOLSHED: Pad = { x: 236, z: -62, r: 18, h: 17 }, LOOKOUT: Pad = { x: 20, z: 172, r: 9, h: 13 };
export const PLAIN = { x: 60, z: 262, rx: 262, rz: 124 };
/** Rocks where the lions lie. */ export const KOPJE = { x: -92, z: 262 };
export const PEAKS = [{ x: 150, z: -322, r: 150, h: 172 }, { x: 292, z: -292, r: 118, h: 122 }, { x: 22, z: -330, r: 116, h: 116 }, { x: -300, z: -262, r: 150, h: 128 }];
export const SNOW = 74;
/** 0 at the middle of a pond, 1 at its edge. */
export const pondAt = (p: Pond, x: number, z: number) => Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) + (noise(x / 11 + p.x, z / 11) - 0.5) * 0.16;
/** 1 on the sanctuary's grassland. */
export const plain = (x: number, z: number) => 1 - smooth(0.86, 1.12, Math.hypot((x - PLAIN.x) / PLAIN.rx, (z - PLAIN.z) / PLAIN.rz) + (noise(x / 40, z / 40) - 0.5) * 0.12);
/** 1 on the open downs in the north-east. */
export const downs = (x: number, z: number) => smooth(70, 130, x) * (1 - smooth(-20, 40, z)) * smooth(-300, -240, z);
/** 1 in the deep forest. */
export const woods = (x: number, z: number) => (1 - smooth(-30, 50, x)) * (1 - smooth(120, 175, z + (x + 60) * 0.12));
const angle = (x: number, z: number) => { let a = Math.atan2(x - HOLLOW.x, z - HOLLOW.z) - HOLLOW.mouth; a = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(a); };
/** How closed the ring of cliffs is in this direction, 0 at the mouth. */
export const wall = (x: number, z: number) => smooth(HOLLOW.gap * 0.72, HOLLOW.gap * 1.25, angle(x, z));
function wild(x: number, z: number) {
  const R = Math.hypot(x, z), coast = SYL.r + (fbm(x / 120 + 21, z / 120 + 8, 3) - 0.5) * 110 * smooth(180, 380, R) - R; if (coast < 0) return Math.max(-46, coast * 0.17 - 0.3) - smooth(0, 200, -coast) * 3 * noise(x / 50, z / 50);
  const dn = downs(x, z), wo = woods(x, z), hill = fbm(x / 95 + 6, z / 95 + 2, 3) - 0.5; let h = 8 + 7 * smooth(60, 220, coast) + hill * (14 + 12 * wo), rise = 0.16;
  /* rounded green hills, one behind the other */ if (dn > 0) h = lerp(h, 12 + 15 * Math.pow(0.5 + 0.5 * Math.sin(x / 27 + Math.sin(z / 41) * 1.7), 1.4) * (0.55 + 0.9 * noise(x / 60 + 2, z / 52)) + 5 * Math.sin(z / 23 + x / 61), dn);
  h = lerp(h, 8.2 + (noise(x / 45 + 4, z / 45) - 0.5) * 3.4, plain(x, z));
  for (const p of PEAKS) { const d = Math.hypot(x - p.x, z - p.z) / p.r; if (d > 1.2) continue; h += p.h * Math.pow(Math.max(0, 1 - d / 1.18), 1.65) * (0.6 + 0.95 * eroded(x / 58 + 2, z / 58 + 9)); rise = Math.max(rise, 2 * (1 - smooth(0.7, 1.2, d))); }
  /* the high ground behind the falls */ { const d = Math.hypot(x - HOLLOW.x, z - HOLLOW.z), w = wall(x, z), up = w * smooth(HOLLOW.r - 3, HOLLOW.r + 7, d) * (1 - smooth(82, 150, d)); if (up > 0) { h = Math.max(h, lerp(h, HOLLOW.rim + (noise(x / 14, z / 14) - 0.5) * 7 + smooth(50, 100, d) * 4, up)); rise = Math.max(rise, 1.2 * up); } }
  return Math.min(h, 0.1 + coast * Math.max(0.05, rise));
}
const PADS = [LODGE, DOCK, BAMBOO, WOOLSHED, LOOKOUT];
function wet(x: number, z: number, h: number) {
  for (const p of PONDS) { const d = pondAt(p, x, z); if (d > 1.9) continue; h = d < 1 ? Math.min(h, p.y - 0.25 - p.deep * smooth(1, 0.35, d)) : p.id === 'emerald' && wall(x, z) > 0.5 ? Math.max(h, p.y + 0.3) : lerp(p.y + (p.id === 'hole' ? 0.35 : 0.7), h, smooth(1.15, 1.9, d)); }
  /* the stream bed between the pools */ for (const s of STEPS) { const c = Math.cos(s.yaw), d = Math.sin(s.yaw), a = (x - s.x) * c - (z - s.z) * d, e = (x - s.x) * d + (z - s.z) * c; if (Math.abs(e) < s.gap / 2 + 5 && Math.abs(a) < 11) { const bed = e < 0 ? s.top - 1.1 : s.foot - 1; h = Math.min(h, lerp(bed, h, smooth(3.4, 10, Math.abs(a)))); } }
  return h;
}
const base = (x: number, z: number) => wet(x, z, flatten(PADS, x, z, wild(x, z)));
export const TRAILS: P2[][] = [
  [[392, 66], [330, 84], [260, 66], [180, 78], [118, 60], [70, 62]], [[70, 62], [22, 34], [2, 2], [-6, -4]], [[-6, -4], [-44, 6], [-84, -26], [-106, -56], [-124, -76], [-146, -92], [-140, -106]], [[-44, 6], [-110, 22], [-180, 40], [-232, 52], [-268, 62]],
  [[70, 62], [64, 106], [40, 146], [20, 172]], [[64, 106], [110, 150], [140, 196], [150, 236], [110, 306], [40, 316], [-30, 292], [-30, 232], [16, 206], [70, 190], [110, 150]], [[70, 62], [112, 22], [160, -10], [206, -38], [236, -62]], [[236, -62], [226, -98], [206, -120], [196, -130]],
];
const trails = TRAILS.map((l, i) => new Way(l, 40 + l.length * 12, 260, base, i === 5 ? 3.2 : 2.3));
export const onTrail = (x: number, z: number, m = 0) => trails.some((w) => !!w.near(x, z, w.half + m));
export function sylGround(x: number, z: number) { const q = pave(trails, x, z, base(x, z)); for (const p of PONDS) { const d = pondAt(p, x, z); if (d < 1) { q.h = Math.min(q.h, p.y - 0.25 - p.deep * smooth(1, 0.35, d)); q.s = 0; } } return q; }
export const sylHeight = (x: number, z: number) => sylGround(x, z).h;
/** Level of the pool at a point. */
export const sylWater = (x: number, z: number) => { for (const p of PONDS) if (pondAt(p, x, z) < 1.1) return p.y; return null; };
export const shore = (x: number, z: number, dx: number, dz: number, level = 0.6) => shoreOf(sylHeight, x, z, dx, dz, level);
/** Jeeps that wait at the gate of the sanctuary and at the lodge, free to take. */
export const JEEPS = [[73, 105, 0.3], [79, 113, 0.5], [58, 100, -0.1], [90, 52, 2.2], [18, 178, 0.4]].map(([x, z, yaw], i) => ({ def: 'cruiser', x: SYL.x + x, z: SYL.z + z, yaw, paint: ['#c9b27a', '#6f7f4f', '#c9b27a', '#8a6a44', '#6f7f4f'][i] }));
export const SPOTS: Spot[] = [
  { id: 'dock', name: 'Sylvara dock', about: 'Boats and the ferry home.', x: 388, z: 66, yaw: -Math.PI / 2, icon: 'boat', color: '#7fe0d0' }, { id: 'lodge', name: 'Fernlight Lodge', about: 'Rangers, cabins and every trail.', x: 70, z: 74, yaw: Math.PI, icon: 'home', color: '#ffb46a' },
  { id: 'hollow', name: 'Emerald Hollow', about: 'The great falls and a pool to swim in.', x: -144, z: -99, yaw: -2.6, icon: 'eye', color: '#5fe0a0' }, { id: 'petal', name: 'Petal Pond', about: 'Cherry trees. They bloom in spring.', x: -4, z: -3, yaw: -2.4, icon: 'flag', color: '#ff9fc4' },
  { id: 'wild', name: 'Wildheart Sanctuary', about: 'Elephants, giraffes, zebras, lions and more, all free. Jeeps wait at the gate.', x: 20, z: 168, yaw: 0, icon: 'eye', color: '#ffc94d' }, { id: 'bamboo', name: 'Whisper Bamboo', about: 'Pandas live in this wood.', x: -240, z: 56, yaw: -1.4, icon: 'eye', color: '#a8f07f' },
  { id: 'downs', name: 'Tamsin Downs', about: 'Green hills, sheep, and a lake under snowy peaks.', x: 230, z: -52, yaw: 2.6, icon: 'eye', color: '#c8f0a0' },
];
export function sylRegion(x: number, z: number) {
  if (sylHeight(x, z) < -7) return 'Open Sea'; if (Math.hypot(x - HOLLOW.x, z - HOLLOW.z) < 64) return 'Emerald Hollow'; if (x < -56 && x > -150 && z < -30 && z > -130) return 'Mosswater Steps'; if (Math.hypot(x + 30, z + 34) < 66) return 'Petal Pond'; if (Math.hypot(x - BAMBOO.x, z - BAMBOO.z) < 90) return 'Whisper Bamboo'; if (plain(x, z) > 0.4) return 'Wildheart Sanctuary'; if (Math.hypot(x - LODGE.x, z - LODGE.z) < 60) return 'Fernlight'; if (downs(x, z) > 0.5) return 'Tamsin Downs'; return woods(x, z) > 0.4 ? 'Sylvara Forest' : SYL.name;
}
export function sylColor(wx: number, wz: number, h: number, slope: number): RGB1 {
  const x = wx - SYL.x, z = wz - SYL.z, w = noise(x / 15, z / 15), dn = downs(x, z), wo = woods(x, z), pl = plain(x, z); let c = mix([0.36, 0.6, 0.24], [0.46, 0.67, 0.28], smooth(0.35, 0.65, fbm(x / 60, z / 60, 3)));
  c = mix(c, mix([0.17, 0.37, 0.15], [0.27, 0.47, 0.17], w), wo); c = mix(c, mix([0.36, 0.7, 0.26], [0.5, 0.76, 0.3], fbm(x / 40 + 8, z / 40, 2)), dn); c = mix(c, mix([0.68, 0.62, 0.32], [0.56, 0.6, 0.28], fbm(x / 34 + 3, z / 34, 3)), pl * 0.92);
  const peak = Math.max(...PEAKS.map((p) => 1 - smooth(0.75, 1.15, Math.hypot(x - p.x, z - p.z) / p.r))), hol = Math.hypot(x - HOLLOW.x, z - HOLLOW.z); c = mix(c, [0.44, 0.44, 0.43], Math.max(smooth(0.75, 1.3, slope), peak * smooth(58, 84, h + w * 20)) * (hol < 90 ? 0.75 : 1)); c = mix(c, [0.24, 0.43, 0.17], (1 - smooth(60, 90, hol)) * 0.5);
  c = mix(c, [0.95, 0.965, 1], peak * smooth(0, 1, (h + w * 24 - SNOW) / 20 - smooth(1.2, 2.3, slope) * 0.8)); c = mix(c, [0.9, 0.83, 0.64], 1 - smooth(1.7, 3, h + noise(x / 9, z / 9) * 1.2)); if (h < 0.3) c = mix(c, [0.52, 0.6, 0.5], smooth(0, -10, h));
  for (const p of PONDS) { const d = pondAt(p, x, z); if (d < 1.25) c = mix(c, p.id === 'hole' ? [0.52, 0.42, 0.28] : [0.4, 0.44, 0.34], smooth(1.25, 1.02, d)); } if (sylGround(x, z).s) c = mix(c, pl > 0.4 ? [0.7, 0.53, 0.34] : [0.55, 0.46, 0.34], 0.85); const n = 0.94 + noise(x / 5, z / 5) * 0.12; return [clamp(c[0] * n, 0, 1), clamp(c[1] * n, 0, 1), clamp(c[2] * n, 0, 1)];
}
/** Cells of the leaf texture: 4 tuft, 5 tall, 6 fern, 7 to 9 flowers, 26 lupin, 27 tussock, 29 reed. */
export function sylGrass(x: number, z: number, r: () => number): { cell: number; h: number } | null {
  const k = r(), n = noise(x / 14 + 5, z / 14); for (const p of PONDS) { const d = pondAt(p, x, z); if (d < 1.06) return null; if (d < 1.24) return k < 0.35 ? { cell: 29, h: 1.3 } : k < 0.7 ? { cell: 4, h: 0.4 } : null; }
  if (plain(x, z) > 0.4) return k < 0.5 ? { cell: 27, h: 0.62 + n * 0.3 } : k < 0.62 ? { cell: 5, h: 0.7 } : null; if (downs(x, z) > 0.4) return n > 0.62 && k < 0.34 ? { cell: 26, h: 0.7 + r() * 0.4 } : k < 0.8 ? { cell: 4, h: 0.24 } : k < 0.86 ? { cell: 27, h: 0.5 } : null;
  if (Math.hypot(x + 30, z + 34) < 70) return k < 0.55 ? { cell: 4, h: 0.26 } : k < 0.62 ? { cell: 9, h: 0.4 } : null; if (woods(x, z) > 0.4) return k < 0.3 ? { cell: 6, h: 0.62 + n * 0.3 } : k < 0.62 ? { cell: 4, h: 0.42 } : k < 0.67 ? { cell: 7 + Math.floor(n * 2.99), h: 0.5 } : null;
  return k < 0.6 ? { cell: 4, h: 0.32 } : k < 0.66 ? { cell: 7 + Math.floor(n * 2.99), h: 0.45 } : null;
}
export const SYLVARA: Land = { id: 'syl', name: SYL.name, x: SYL.x, z: SYL.z, half: SYL.half, grid: SYL.grid, reach: 1100, dry: 400, ground: sylGround, color: sylColor, region: sylRegion, water: sylWater, ponds: PONDS, grass: sylGrass, spots: SPOTS, about: 'Forest, falls and the animal sanctuary' };
