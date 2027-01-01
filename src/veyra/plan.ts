import { clamp, eroded, fbm, lerp, noise, smooth } from '../core/math';

/** Veyra Island: a snow mountain, an alpine meadow, a white beach and a black one below green cliffs. Relative to its centre unless said otherwise. */
export const VEY = { x: 1840, z: -250, half: 512, grid: 257, r: 425, name: 'Veyra Island' };
export const vey = (x: number, z: number) => ({ x: VEY.x + x, z: VEY.z + z });
export const inVey = (x: number, z: number) => Math.abs(x - VEY.x) < VEY.half && Math.abs(z - VEY.z) < VEY.half;
/** Summits: position, radius and height. */
export const PEAKS = [{ x: 20, z: -200, r: 235, h: 268 }, { x: 180, z: -150, r: 150, h: 140 }, { x: -170, z: -225, r: 165, h: 150 }];
export const VILLAGE = { x: -50, z: 70, r: 62, h: 22 };
export const STATION = { x: -72, z: -118, r: 17, h: 118 };
export const LEDGE = { x: 280, z: 128, r: 12, h: 74 };
export const DOCK = { x: -398, z: 60, r: 20, h: 2.6 };
/** The cable car's two ends. */ export const CAR = [VILLAGE.x + 8, VILLAGE.z - 52, STATION.x + 1, STATION.z + 5] as const;
/** Mountain lake beside the village. */
export const TARN = { x: 62, z: 44, rx: 40, rz: 28, y: 20.6 };
/** Pool under the falls. It lies at sea level, so the sea fills it. */
export const PLUNGE = { x: 392, z: 78, r: 15 };
const tarn = (x: number, z: number) => Math.hypot((x - TARN.x) / TARN.rx, (z - TARN.z) / TARN.rz) + (noise(x / 18 + 3, z / 18) - 0.5) * 0.2;
/** 1 inside the green cliffs of the east coast. The inland side is a slope that can be walked. */
const cliff = (x: number, z: number) => smooth(110, 300, x) * (1 - smooth(322, 378, x + (noise(z / 26, 7) - 0.5) * 26)) * smooth(-70, 0, z) * (1 - smooth(150, 235, z));
const shoreOf = (x: number, z: number) => { const r = Math.hypot(x, z); return VEY.r + (fbm(x / 130 + 9, z / 130 + 4, 3) - 0.5) * 100 * smooth(180, 380, r) - r; };
function wild(x: number, z: number) {
  const coast = shoreOf(x, z), south = smooth(170, 280, z) * (1 - smooth(260, 340, Math.abs(x))), east = smooth(330, 380, x) * smooth(-40, 20, z) * (1 - smooth(170, 230, z));
  if (coast < 0) { /* shallow flats off the white beach, deep water elsewhere */ const d = -coast, shelf = -0.022 * d - 5 * smooth(110, 190, d) - 0.17 * Math.max(0, d - 170), steep = -0.2 * d; return Math.max(-46, lerp(steep, shelf, south)) - smooth(0, 200, d) * 3 * noise(x / 50, z / 50); }
  let h = 9 + 15 * smooth(60, 210, coast) + (fbm(x / 120 + 3, z / 120 + 6, 3) - 0.5) * 20 * smooth(60, 200, coast), rise = 0.2;
  for (const p of PEAKS) { const d = Math.hypot(x - p.x, z - p.z) / p.r; if (d > 1.2) continue; h += p.h * Math.pow(Math.max(0, 1 - d / 1.18), 1.75) * (0.6 + 0.95 * eroded(x / 72 + 4, z / 72 + 6)); rise = Math.max(rise, 2 * (1 - smooth(0.7, 1.2, d))); }
  const c = cliff(x, z); if (c > 0) { const flute = Math.abs(Math.sin(z * 0.085 + noise(x / 30, z / 30) * 3)); h = Math.max(h, 8 + c * (54 + 24 * flute)); rise = Math.max(rise, 2.4 * smooth(0, 0.3, c)); }
  return Math.min(h, 0.1 + coast * lerp(lerp(rise, 0.05, south), Math.max(0.07, rise * smooth(0.05, 0.5, c)), east) + 60 * south * smooth(75, 260, coast));
}
const PADS = [VILLAGE, STATION, LEDGE, DOCK];
const pads = (x: number, z: number, h: number) => { for (const p of PADS) { const d = Math.hypot(x - p.x, z - p.z) - p.r; if (d < p.r * 1.3) h = lerp(p.h, h, smooth(0, p.r * 1.3, d)); } return h; };
type P2 = [number, number];
/** Walking trails: the dock road, the way to both beaches and the path up the cliffs. */
export const TRAILS: P2[][] = [
  [[-398, 60], [-340, 78], [-270, 62], [-200, 84], [-130, 72], [-50, 70]], [[-50, 70], [-30, 130], [10, 180], [30, 240], [38, 300], [40, 356]], /* down from the bridge */ [[-376, -50], [-350, 8], [-340, 78]], [[10, 180], [80, 172], [150, 150], [196, 176], [232, 150], [246, 118], [280, 128]], [[80, 172], [170, 215], [260, 250], [330, 215], [378, 150], [392, 104]],
];
/** The sled run from the upper station down to the meadow. */
const SLED: P2[] = [[-88, -122], [-122, -140], [-160, -134], [-182, -104], [-166, -70], [-126, -58], [-106, -30], [-124, 4], [-168, 10], [-196, 36], [-176, 74], [-140, 98]];
interface Way { p: { x: number; z: number; y: number }[] }
/** Points every few metres, with heights eased so that nothing juts out. */
function lay(l: P2[], n: number, ease: number, down: boolean): Way {
  const p: Way['p'] = [], at = (i: number) => l[clamp(i, 0, l.length - 1)]; for (let i = 0; i <= n; i++) { const f = (i / n) * (l.length - 1), k = Math.min(l.length - 2, Math.floor(f)), t = f - k, a = at(k - 1), b = at(k), c = at(k + 1), d = at(k + 2), q = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t), x = q(0), z = q(1); p.push({ x, z, y: pads(x, z, wild(x, z)) }); }
  if (down) for (let i = 1; i <= n; i++) p[i].y = Math.min(p[i].y, p[i - 1].y); for (let s = 0; s < ease; s++) for (let i = 1; i < n; i++) p[i].y = (p[i - 1].y + p[i].y * 2 + p[i + 1].y) / 4; return { p };
}
const trails = TRAILS.map((l) => lay(l, 90, 420, false)), sled = lay(SLED, 150, 260, true);
function nearWay(w: Way, x: number, z: number, reach: number) { let b = reach, y = 0; const p = w.p; for (let i = 1; i < p.length; i++) { const a = p[i - 1], c = p[i], dx = c.x - a.x, dz = c.z - a.z; if (Math.abs(x - a.x) > reach + 12 || Math.abs(z - a.z) > reach + 12) continue; const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t); if (d < b) { b = d; y = a.y + (c.y - a.y) * t; } } return b < reach ? { d: b, y } : null; }
export const onTrail = (x: number, z: number, m = 0) => trails.some((w) => !!nearWay(w, x, z, 2.4 + m));
export const onSled = (x: number, z: number, m = 0) => !!nearWay(sled, x, z, 5 + m);
/** Ground height, and whether it is a trail. */
export function veyGround(x: number, z: number): { h: number; s: number } {
  let h = pads(x, z, wild(x, z)), s = 0;
  for (const w of trails) { const q = nearWay(w, x, z, 16); if (q) { h = lerp(q.y, h, smooth(3, 16, q.d)); if (q.d < 2.6) s = 1; } }
  /* a gully under the cable car */ { const [ax, az, bx, bz] = CAR, dx = bx - ax, dz = bz - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - ax - dx * u, z - az - dz * u); if (d < 40) h = Math.min(h, lerp(VILLAGE.h, STATION.h, u) - 5 * Math.sin(Math.PI * u) + 46 * smooth(6, 40, d)); }
  /* nothing stands in the way of the zip line */ { const ax = LEDGE.x - 5, az = LEDGE.z + 7, dx = 128 - ax, dz = 352 - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - ax - dx * u, z - az - dz * u); if (d < 30 && u > 0.02) h = Math.min(h, LEDGE.h - 1 + 14 * (1 - smooth(0.02, 0.06, u)) - 69 * u - 7 * Math.sin(Math.PI * u) + 60 * smooth(0.4, 0.8, u) + 40 * smooth(8, 30, d)); }
  const r = nearWay(sled, x, z, 26); if (r && r.d < 9) s = 1; if (r) h = lerp(h, lerp(r.y - 0.25 + smooth(2.4, 6, r.d) * 1.3, h, smooth(6, 26, r.d)), smooth(14, 18, Math.hypot(x - STATION.x, z - STATION.z)));
  const t = tarn(x, z); if (t < 1.5) h = t < 1 ? Math.min(h, TARN.y - 5 * smooth(1, 0.45, t)) : Math.max(TARN.y + 0.3 * smooth(1, 1.1, t), lerp(TARN.y + 0.5, h, smooth(1, 1.5, t)));
  const p = Math.hypot(x - PLUNGE.x, z - PLUNGE.z) / PLUNGE.r; if (p < 1.5) h = Math.min(h, lerp(-3.4, h, smooth(0.55, 1.5, p))); return { h, s };
}
export const veyHeight = (x: number, z: number) => veyGround(x, z).h;
export const tarnAt = (x: number, z: number) => (tarn(x, z) < 1.12 ? TARN.y : null);
/** How far out the sea begins from a point, walking along +z or +x. */
export function shore(x: number, z: number, dx: number, dz: number, level = 0.6) { for (let d = 0; d < 400; d += 2) if (veyHeight(x + dx * d, z + dz * d) < level) return { x: x + dx * d, z: z + dz * d }; return { x, z }; }
export const sledPath = (): [number, number, number][] => sled.p.filter((_, i) => i % 5 === 0).map((p) => [p.x, p.y - 0.1, p.z]);
export const VEY_SPOTS = [
  { id: 'dock', name: 'Veyra dock', about: 'Boats and the ferry home.', x: -392, z: 62, yaw: Math.PI / 2, icon: 'boat', color: '#7fe0d0' }, { id: 'village', name: 'Hollen village', about: 'Chalets, a lake and the cable car.', x: -46, z: 84, yaw: Math.PI, icon: 'home', color: '#ffb46a' },
  { id: 'peak', name: 'Mount Serac station', about: 'Snow, a wide view and the sled run.', x: -66, z: -122, yaw: 0.3, icon: 'eye', color: '#dff1ff' }, { id: 'pearl', name: 'Pearl Sands', about: 'White sand, clear shallows and huts over the water.', x: 38, z: 362, yaw: 0, icon: 'flag', color: '#fff0c0' },
  { id: 'ledge', name: 'Fern Ledge', about: 'The top of the green cliffs, and a zip line.', x: 276, z: 124, yaw: 0.6, icon: 'eye', color: '#a8f07f' }, { id: 'cove', name: 'Obsidian Cove', about: 'Black sand and a waterfall you can swim under.', x: 392, z: 112, yaw: Math.PI, icon: 'flag', color: '#b9a8ff' },
] as const;
export const VEY_PLACES = VEY_SPOTS.map((p) => ({ id: 'vey' + p.id, name: p.name, ...vey(p.x, p.z), yaw: p.yaw, icon: p.icon as string }));
export function veyRegion(wx: number, wz: number) { const x = wx - VEY.x, z = wz - VEY.z; if (veyHeight(x, z) < -7) return 'Open Sea'; if (z > 225 && Math.abs(x) < 330) return 'Pearl Sands'; if (x > 340 && z > -40) return 'Obsidian Cove'; if (cliff(x, z) > 0.35) return 'Fern Cliffs'; if (z < -45) return 'Mount Serac'; return Math.hypot(x - 0, z - 60) < 125 ? 'Hollen' : VEY.name; }
type C = [number, number, number];
const mix = (a: C, b: C, t: number): C => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Snow from here up. */ export const SNOW = 92;
export function veyColor(wx: number, wz: number, h: number, slope: number): C {
  const x = wx - VEY.x, z = wz - VEY.z, w = noise(x / 15, z / 15), c0 = cliff(x, z), high = 1 - smooth(-70, 10, z); let c = mix([0.36, 0.62, 0.26], [0.5, 0.69, 0.3], smooth(0.35, 0.65, fbm(x / 60, z / 60, 3)));
  c = mix(c, [0.2, 0.47, 0.19], smooth(0.1, 0.4, c0)); const rocky = c0 > 0.05 || x > 300 ? smooth(1.9, 2.8, slope) : smooth(0.62, 1.05, slope); c = mix(c, [0.45, 0.44, 0.45], Math.max(rocky, high * smooth(58, 88, h + w * 20)));
  const snow = high * smooth(0, 1, (h + w * 26 - SNOW) / 22 - smooth(1.2, 2.3, slope) * 0.8); c = mix(c, [0.95, 0.965, 1], snow); /* blue ice in the hollows */ c = mix(c, [0.7, 0.86, 0.96], snow * smooth(0.62, 0.75, fbm(x / 34 + 8, z / 90 + 2, 3)) * 0.7);
  if (nearWay(sled, x, z, 8.5)) c = mix(c, [0.95, 0.965, 1], 0.96); const black = smooth(326, 350, x) * smooth(-60, -20, z) * (1 - smooth(190, 230, z)), white = smooth(190, 250, z) * (1 - smooth(300, 350, Math.abs(x)));
  const sand = 1 - smooth(2.2 + white * 2.4, 3.4 + white * 3, h + noise(x / 9, z / 9) * 1.2); c = mix(c, mix([0.9, 0.82, 0.62], white > black ? [1, 0.965, 0.815] : [0.17, 0.16, 0.18], Math.max(white, black)), sand); if (h < 0.3) c = mix(c, mix([0.52, 0.6, 0.5], [0.93, 0.93, 0.84], white), smooth(0, -9, h));
  /* the edge fades out over a couple of metres, so the path never breaks up between the points of the ground */ { let d = 9; for (const w of trails) { const q = nearWay(w, x, z, d); if (q) d = q.d; } const way = 1 - smooth(2.2, 4.6, d); if (way) c = mix(c, black > 0.5 ? [0.36, 0.33, 0.32] : [0.72, 0.62, 0.47], 0.85 * way); } const n = 0.94 + noise(x / 5, z / 5) * 0.12; return [clamp(c[0] * n, 0, 1), clamp(c[1] * n, 0, 1), clamp(c[2] * n, 0, 1)];
}
