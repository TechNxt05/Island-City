import { clamp, dist2, fbm, lerp, noise, smooth, type V2 } from '../core/math';
/** Dino Island. Everything here is written relative to the island's centre; `at` converts to world positions. */
export const DINO = { x: -2600, z: -1900, half: 768, grid: 385, r: 560 };
export const at = (x: number, z: number) => ({ x: DINO.x + x, z: DINO.z + z });
export const onIsle = (x: number, z: number) => Math.abs(x - DINO.x) < DINO.half && Math.abs(z - DINO.z) < DINO.half;
const HP = Math.PI / 2;
export interface DPad { id: string; x: number; z: number; hx: number; hz: number; h: number; margin: number }
export const DPADS: DPad[] = [
  { id: 'centre', x: 250, z: 60, hx: 60, hz: 46, h: 9, margin: 34 }, { id: 'dock', x: 470, z: 90, hx: 42, hz: 34, h: 3.2, margin: 30 }, { id: 'strip', x: 60, z: 400, hx: 195, hz: 26, h: 7, margin: 40 },
  { id: 'pen', x: 90, z: -110, hx: 46, hz: 38, h: 11, margin: 30 }, { id: 'lab', x: -60, z: -60, hx: 34, hz: 28, h: 12, margin: 28 }, { id: 'old', x: -340, z: 60, hx: 62, hz: 50, h: 10, margin: 36 },
];
export const TRACKS: V2[][] = ([
  [[470, 90], [420, 78], [360, 84], [310, 70], [250, 60]], [[250, 60], [215, 10], [180, -40], [140, -62], [90, -66]], [[90, -66], [50, -84], [0, -78], [-60, -60]], [[-60, -60], [-120, -30], [-190, 10], [-260, 40], [-340, 60]],
  [[-340, 60], [-335, 140], [-300, 220], [-235, 275], [-190, 340], [-125, 400]], [[245, 400], [300, 350], [318, 260], [296, 160], [250, 60]],
] as [number, number][][]).map((l) => l.map(([x, z]) => ({ x, z })));
export const RIVER: V2[] = ([[-60, 180], [-110, 176], [-165, 200], [-215, 262], [-275, 335], [-330, 410], [-400, 470], [-450, 520]] as [number, number][]).map(([x, z]) => ({ x, z }));
/** Still water below the visitor centre. */
export const LAGOON = { x: 137, z: 166, rx: 50, rz: 42 };
export const lagoonDist = (x: number, z: number) => Math.hypot((x - LAGOON.x) / LAGOON.rx, (z - LAGOON.z) / LAGOON.rz) + (noise(x / 22 + 4, z / 22) - 0.5) * 0.3;
/** Steep jungle peaks. */
export const PEAKS = [{ x: -430, z: -120, r: 118, h: 104 }, { x: 470, z: -112, r: 90, h: 84 }, { x: 60, z: -455, r: 88, h: 82 }, { x: -455, z: 215, r: 86, h: 78 }, { x: 410, z: 255, r: 84, h: 76 }];
export const VOLCANO = { x: -140, z: -300, r: 215, h: 150 };
export const DDECKS = [{ x: 552, z: 90, hx: 66, hz: 4.5, y: 1.8 }, { x: 612, z: 90, hx: 5, hz: 36, y: 1.8 }];
export const DINO_PLACES = [
  { id: 'mono1', name: 'Visitor centre station', ...at(255.5, 104.7), yaw: Math.PI, icon: 'train' }, { id: 'mono2', name: 'Lagoon lookout station', ...at(83, 197), yaw: 0, icon: 'train' }, { id: 'mono3', name: 'Island dock station', ...at(499, 71), yaw: -HP, icon: 'train' },
  { id: 'dinodock', name: 'Island dock', ...at(486, 96), yaw: -HP, icon: 'boat' }, { id: 'dinocentre', name: 'Visitor centre', ...at(250, 84), yaw: 0, icon: 'home' },
];
/** Craft and vehicles left around the island. */
export const DINO_AMBIENT = [
  { def: 'suv', ...at(276, 92), yaw: HP, paint: '#f0b429' }, { def: 'suv', ...at(276, 86), yaw: HP, paint: '#2fa36b' }, { def: 'dirtbike', ...at(222, 92), yaw: HP, paint: '#d8433f' }, { def: 'suv', ...at(458, 72), yaw: -HP, paint: '#f0b429' },
  { def: 'heli', ...at(214, 40), yaw: HP, paint: '#f0b429' }, { def: 'prop', ...at(-60, 418), yaw: HP, paint: '#f4f4f6' }, { def: 'speedboat', ...at(624, 70), yaw: 0 }, { def: 'jetski', ...at(624, 112), yaw: 0, paint: '#d8433f' }, { def: 'sub', ...at(660, 96), yaw: 0 },
];
/** Nests, and one egg in the sea cave. */
export const EGGS: { x: number; z: number; y?: number }[] = [[180, -260], [250, -335], [315, -245], [205, -395], [385, -300], [-385, 5], [-300, 135]].map(([x, z]) => at(x, z)); 
export const CAVE = at(600, -400); EGGS.push({ ...CAVE, y: 1 });
/** Switch boxes used by the fence failure. */
export const BREAKERS = [at(136, -72), at(90, -152), at(44, -72)];
export const PEN = { ...at(90, -110), hx: 40, hz: 32 };
export const SAFE = [{ ...at(250, 60), r: 95 }, { ...at(490, 90), r: 95 }];
export const isSafe = (x: number, z: number) => SAFE.some((s) => dist2(s.x, s.z, x, z) < s.r);

const padDist = (x: number, z: number, p: DPad) => Math.hypot(Math.max(0, Math.abs(x - p.x) - p.hx), Math.max(0, Math.abs(z - p.z) - p.hz));
/** Distance to a polyline and how far along it the nearest point lies. */
export function lineDist(x: number, z: number, l: V2[]) { let bd = Infinity, bt = 0; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t); if (d < bd) { bd = d; bt = (i - 1 + t) / (l.length - 1); } } return { d: bd, t: bt }; }
function natural(x: number, z: number) {
  const r = Math.hypot(x, z), wob = (fbm(x / 120 + 7, z / 120 + 31, 3) - 0.5) * 110, coast = DINO.r + wob * smooth(200, 480, r) - r; let h: number;
  if (coast > 0) {
    h = Math.max(4.5, 8 + (fbm(x / 150 + 3, z / 150 + 8, 4) - 0.4) * 46 * smooth(30, 200, coast)); const v = Math.hypot(x - VOLCANO.x, z - VOLCANO.z) / VOLCANO.r;
    if (v < 1.2) { const ridge = 1 - Math.abs(fbm(x / 70 + 2, z / 70 + 9, 3) * 2 - 1); h += VOLCANO.h * (1 - smooth(0.1, 1.12, v)) * (0.8 + 0.25 * ridge) - 46 * (1 - smooth(0.05, 0.17, v)); }
    let steep = 1.2 * (1 - smooth(0.8, 1.25, v)); for (const p of PEAKS) { const d = Math.hypot(x - p.x, z - p.z) / p.r; if (d > 1.25) continue; const ridge = 1 - Math.abs(fbm(x / 34 + 5, z / 34 + 2, 3) * 2 - 1); h += p.h * (1 - smooth(0, 1, d)) ** 1.1 * (0.74 + 0.4 * ridge); steep = Math.max(steep, 1.6 * (1 - smooth(0.85, 1.25, d))); }
    h = Math.min(h, 0.2 + coast * (0.13 + steep));
  } else h = Math.max(-46, coast * 0.17) - smooth(0, -200, coast) * 5 * noise(x / 50, z / 50);
  return h;
}
const river = (x: number, z: number, h: number) => { const q = lineDist(x, z, RIVER), w = lerp(26, 13, smooth(0, 0.2, q.t)) + q.t * 8; return q.d > w + 34 ? h : Math.min(h, lerp(-2.4, h, smooth(w * 0.35, w + 34, q.d))); };
const lagoon = (x: number, z: number, h: number) => { const d = lagoonDist(x, z); return d > 1.5 ? h : Math.min(h, lerp(-5, h, smooth(0.5, 1.5, d))); };
const pads = (x: number, z: number, h: number) => { for (const p of DPADS) { const d = padDist(x, z, p); if (d < p.margin) h = lerp(p.h, h, smooth(0, p.margin, d)); } return h; };
/** Track heights, smoothed once so cars can use them. */
const trackY = TRACKS.map((l) => { const n = 80, y: number[] = []; for (let i = 0; i <= n; i++) { const f = (i / n) * (l.length - 1), k = Math.min(l.length - 2, Math.floor(f)), u = f - k, x = lerp(l[k].x, l[k + 1].x, u), z = lerp(l[k].z, l[k + 1].z, u); y.push(Math.max(3, pads(x, z, natural(x, z)))); } for (let s = 0; s < 60; s++) for (let i = 1; i < n; i++) y[i] = (y[i - 1] + y[i] * 2 + y[i + 1]) / 4; return y; });
/** Ground height and surface kind at a point relative to the island's centre. */
export function isleGround(x: number, z: number): { h: number; s: number } {
  let h = pads(x, z, lagoon(x, z, river(x, z, natural(x, z)))), s = 0; let best = 1e9, by = 0; for (let i = 0; i < TRACKS.length; i++) { const q = lineDist(x, z, TRACKS[i]); if (q.d < best) { best = q.d; const f = q.t * 80, k = Math.min(79, Math.floor(f)); by = lerp(trackY[i][k], trackY[i][k + 1], f - k); } }
  if (best < 20) { h = lerp(by, h, smooth(6, 20, best)); if (best < 5) s = 2; } const st = DPADS[2]; if (Math.abs(x - st.x) < st.hx && Math.abs(z - st.z) < 14) s = 1; return { h, s };
}
/** Stone courts on the island, where nothing grows. World coordinates. */
export const islePaved = (x: number, z: number) => DPADS.some((p) => (p.id === 'centre' || p.id === 'dock' || p.id === 'lab') && Math.abs(x - DINO.x - p.x) < p.hx - 1 && Math.abs(z - DINO.z - p.z) < p.hz - 1);
export function isleRegion(x: number, z: number) { const a = x - DINO.x, b = z - DINO.z; if (Math.hypot(a, b) > 590) return 'Open Sea'; if (Math.hypot(a - VOLCANO.x, b - VOLCANO.z) < 170) return 'Mount Tarn'; if (lagoonDist(a, b) < 1.3) return 'Turtle Lagoon'; for (const [p, n] of [['centre', 'Visitor Centre'], ['dock', 'Island Dock'], ['strip', 'Jungle Airstrip'], ['pen', 'Raptor Pen'], ['lab', 'Field Lab']] as const) if (padDist(a, b, DPADS.find((q) => q.id === p)!) < 24) return n; if (a < -230 && b > -120 && b < 220) return 'Old Sector'; if (a > 120 && b < -170) return 'Raptor Jungle'; return 'Dino Island'; }
