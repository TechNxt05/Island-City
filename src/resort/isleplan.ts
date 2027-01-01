import { clamp, noise, smooth, type V3 } from '../core/math';

/** Halcyon Isle, south of the beach. Places are written relative to its middle; x runs east and z south. */
export const HAL = { x: -40, z: 1620, half: 320, grid: 161, r: 262, y: 3.2, name: 'Halcyon Isle' };
export const hal = (x: number, z: number) => ({ x: HAL.x + x, z: HAL.z + z });
export const inHal = (x: number, z: number) => Math.abs(x - HAL.x) < HAL.half && Math.abs(z - HAL.z) < HAL.half;
/** The harbour water, open to the sea in the south east. */
export const HARBOUR = { x: 128, z: 128, rx: 66, rz: 56 };
/** Morrowlight Castle on its own rock at the end of the avenue: middle, wall, the outside of the moat, where the bridge starts, the boat landing, the dragon's nest and the three braziers. */
export const KEEP = { x: 0, z: 254, r: 44, moat: 57, bridge: 196, dock: [18, 200] as [number, number], nest: [-30, 170] as [number, number], braziers: [[13, 166], [-13, 166], [8, 191]] as [number, number][] };
/** The ballroom inside it, in the castle's own directions: right and forward from the middle, radius, the lift and the height of the balcony. */
export const HALL = { a: 0, e: -8, r: 17, lift: [13.2, 2.5] as [number, number], top: 62 };
/** The same place in the island's directions. */
export const inKeep = (a: number, e: number) => ({ x: KEEP.x - a, z: KEEP.z - e });
/** Mount Cinderwake, the hollow mountain on the harbour's east side, and its radius at a height. */
export const CONE = { x: 204, z: 36, r: 38, top: 42 };
export const CONE_R = (y: number) => 9 + 29 * Math.pow(Math.max(0, 1 - Math.max(0, y) / CONE.top), 1.55);
/** Nacre Palace on the harbour floor: middle, floor level, radius of the dry hall, its lift, and the bell on the dive dock. */
export const NACRE = { x: 136, z: 132, y: -14.6, r: 7, lift: [0, 5.1] as [number, number], top: [60.6, 113.4] as [number, number] };
/** Inside the glass of the palace, where there is air to breathe. Takes world places. */
export const inNacre = (x: number, y: number, z: number) => Math.hypot(x - HAL.x - NACRE.x, z - HAL.z - NACRE.z, Math.max(0, y - HAL.y - NACRE.y)) < NACRE.r + 0.3 && y < HAL.y + NACRE.y + NACRE.r;
export interface Pool { id: string; x: number; z: number; hx: number; hz: number; /** Water level and floor above the sea. */ top: number; floor: number }
const HP = Math.PI / 2, G = HAL.y, W = G - 0.16;
export const LAZY = { x: 112, z: -65, hx: 44, hz: 29, w: 3 };
export const POOLS: Pool[] = [
  { id: 'splash', x: 112, z: -158, hx: 16, hz: 26, top: W, floor: W - 2 }, { id: 'waves', x: 112, z: -65, hx: 28, hz: 17, top: W, floor: W - 1.9 },
  ...([[0, -1], [0, 1]] as const).map(([, s], i) => ({ id: 'lazy' + i, x: LAZY.x, z: LAZY.z + s * LAZY.hz, hx: LAZY.hx + LAZY.w, hz: LAZY.w, top: W, floor: W - 1.55 })), ...[-1, 1].map((s, i) => ({ id: 'lazy' + (i + 2), x: LAZY.x + s * LAZY.hx, z: LAZY.z, hx: LAZY.w, hz: LAZY.hz - LAZY.w, top: W, floor: W - 1.55 })),
];
/** Tiled floors round the pools: x from, x to, z from, z to. */
export const TILED = [[84, 140, -194, -120], [58, 166, -104, -25.2]] as const;
export const tiled = (x: number, z: number) => TILED.some(([a, b, c, d]) => x > a && x < b && z > c && z < d) && !inPool(x, z);
/** The clock the waves run by. */
export const tide = { t: 0 };
/** One of three waves: where its crest is and how high. They rise at the far wall and fade before the shallow side. */
export function swell(i: number, t: number) { const k = ((t / 11 + i / 3) % 1 + 1) % 1; return { x: 136 - k * 48, h: 0.85 * smooth(0, 0.16, k) * (1 - smooth(0.62, 1, k)) }; }
/** How far the waves lift the water of the wave pool. */
export const lifted = (x: number, z: number) => { const p = POOLS[1]; if (Math.abs(x - p.x) >= p.hx || Math.abs(z - p.z) >= p.hz) return 0; let h = 0; for (let i = 0; i < 3; i++) { const w = swell(i, tide.t), d = Math.abs(x - w.x) / 3.4; if (d < 1) h = Math.max(h, w.h * Math.cos(d * Math.PI * 0.5) ** 2); } return h; };
const into = (x: number, z: number, p: Pool) => Math.max(Math.abs(x - p.x) - p.hx, Math.abs(z - p.z) - p.hz);
export const inPool = (x: number, z: number, m = 0) => POOLS.find((p) => into(x, z, p) < m) ?? null;
/** Straight paved ways: from, to and half width. */
export const PATHS: [number, number, number, number, number][] = [[0, -232, 0, 197, 6], [-219, -20, 214, -20, 5], [-168, -20, -168, 190, 4], [-100, 62, -100, 124, 5], [-100, 112, -52, 112, 3], [-62, 112, -62, 170, 3], [-120, 60, 44, 60, 4], [44, 56, 150, 56, 4], [150, 56, 149, 44, 4], [0, -170, 84, -170, 4], [60, -198, 60, -6, 4], [60, -198, 204, -198, 4], [-196, -92, 0, -92, 4], [44, 40, 44, 206, 5], [44, 206, 150, 206, 4], [0, 188, -168, 188, 4], [204, -198, 204, -20, 4], [60, -110, 204, -110, 3.4], /* up from the tunnel */ [80, -230, 80, -170, 5], /* and from the bridge with shops */ [-110, 188, -110, 234, 5]];
export const PLAZAS: [number, number, number][] = [[0, -190, 24], [0, -20, 26], [-118, -60, 24], [-112, 62, 20], [30, 60, 14], [-60, -56, 16], [0, 174, 18], [112, -110, 10]];
export function paved(x: number, z: number, m = 0): boolean {
  for (const [a, b, r] of PLAZAS) if (Math.hypot(x - a, z - b) < r + m) return true; for (const [a, b, c, d, w] of PATHS) { const L = Math.hypot(c - a, d - b), t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / (L * L), 0, 1); if (Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t) < w + m) return true; } return false;
}
const lagoon = (x: number, z: number) => { const a = Math.hypot((x - HARBOUR.x) / HARBOUR.rx, (z - HARBOUR.z) / HARBOUR.rz), t = clamp(((x - 150) * 110 + (z - 150) * 110) / 24200, 0, 1), ch = Math.hypot(x - 150 - 110 * t, z - 150 - 110 * t) / 22; return Math.min(a, ch); };
/** Ground height, and whether it is paved. */
export function halGround(x: number, z: number): { h: number; s: number } {
  const r = Math.pow(x ** 4 + z ** 4, 0.25), coast = HAL.r + (noise(x / 60 + 3, z / 60 + 8) - 0.5) * 26 - r; let h = coast > 0 ? Math.min(G, -0.4 + coast * 0.15) : Math.max(-34, coast * 0.2 - 0.4); const l = lagoon(x, z); if (l < 1.16) h = Math.min(h, h + (-13 - h) * smooth(1.12, 0.8, l));
  const kd = Math.hypot(x - KEEP.x, z - KEEP.z); if (kd < 63) { const low = Math.min(h, -3.2), cut = low + (h - low) * smooth(KEEP.moat, 62, kd); h = kd < 41 ? G : G + (cut - G) * smooth(41, 45, kd); }
  const p = inPool(x, z, 3); if (p) h = Math.min(h, p.floor - 0.4); return { h, s: h > G - 0.1 && (paved(x, z) || kd < 41) ? 1 : 0 };
}
export const PARKS = [
  { id: 'fair', name: 'Comet Fair', about: 'Coaster, big wheel, drop tower, carousel and swings.', x: -100, z: -92, yaw: -Math.PI / 2, color: '#ffd84a' }, { id: 'water', name: 'Blue Canyon Water Park', about: 'Three slides, a wave pool and a lazy river.', x: 66, z: -170, yaw: Math.PI / 2, color: '#6fd0ff' },
  { id: 'tale', name: 'Emberwood Vale', about: 'A copper-roofed castle, a village and lantern balloons.', x: -100, z: 60, yaw: -Math.PI / 2, color: '#ffb46a' }, { id: 'sea', name: 'Tideglass Harbour', about: 'A smoking mountain with a train inside, a palace under the water and a tall ship.', x: 44, z: 70, yaw: Math.PI / 2, color: '#7fe0d0' },
] as const;
/** Animal cars and bicycles that wait for guests: by the gate, in front of the castle and in the west. */
export const HAL_CARS: { def: string; x: number; z: number; yaw: number; paint: string }[] = [
  ...([['ladybird', -17, -192, '#e0303a'], ['hopper', -19, -186, '#4fae4a'], ['bumble', 17, -192, '#f6c02c'], ['tabby', 19, -186, '#ee9242'], ['hopper', -15.5, 176, '#35a7a0'], ['ladybird', 15.5, 176, '#f07a2e'], ['tabby', -164, 92, '#8f9bb0'], ['bumble', -164, 100, '#ffd75a']] as const).map(([def, x, z, paint]) => ({ def, ...hal(x, z), yaw: x < -100 ? -HP : x < 0 ? HP : -HP, paint })),
  ...([[-9.5, -206], [-8, -206.6], [-6.5, -207], [6.5, -207], [8, -206.6], [13.5, 181], [14.6, 180], [-164.6, 80], [-164.6, 82]] as const).map(([x, z], i) => ({ def: 'cycle', ...hal(x, z), yaw: 0.2 * (i % 3) - 0.2, paint: ['#e2566e', '#3fa7b8', '#f0b429', '#6c9a4a', '#8a6cc8'][i % 5] })),
];
export const CASTLE = 'Morrowlight Castle';
export const HAL_PLACES = [
  { id: 'haldock', name: 'Halcyon Isle ferry', ...hal(0, -262), yaw: Math.PI, icon: 'boat' }, ...PARKS.map((p) => ({ id: 'hal' + p.id, name: p.name, ...hal(p.x, p.z), yaw: p.yaw, icon: 'flag' })),
  { id: 'halcastle', name: CASTLE, ...hal(KEEP.x, KEEP.bridge - 12), yaw: 0, icon: 'home' },
];
export function halRegion(x: number, z: number) { const a = x - HAL.x, b = z - HAL.z; if (Math.hypot(a, b) > 330) return 'Open Sea'; if (b < -205) return HAL.name; if (a > 14 && b < -20) return PARKS[1].name; if (a < -14 && b < -20) return PARKS[0].name; if (Math.hypot(a - KEEP.x, b - KEEP.z) < 62) return CASTLE; if (a < 0 && b > 20) return PARKS[2].name; if (a > 20 && b > 20) return PARKS[3].name; return HAL.name; }

// ---- Ride paths. Every one is a list of points; the train works out its own speed and lean. ----
export interface Track { pts: V3[]; /** Forward and up at each point. */ f: V3[]; up: V3[]; s: number[]; len: number; loop: boolean }
const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }), dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z, norm = (a: V3): V3 => { const L = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / L, y: a.y / L, z: a.z / L }; };
export const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
/** A smooth line through the points, with the way up that a rider would feel. `v0` is the speed at the highest point, or 0 for a track that stays level. */
export function track(p: [number, number, number][], loop: boolean, v0: number, /** Where the train may turn over; everywhere else riders stay upright. */ over: ((q: V3) => boolean) | null = null, step = 1): Track {
  const n = p.length, at = (i: number) => p[loop ? (i + n) % n : clamp(i, 0, n - 1)], raw: V3[] = [], K = 24; for (let i = 0; i < (loop ? n : n - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), D = (u: number[], v: number[]) => Math.sqrt(Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2])) + 1e-4, t1 = D(a, b), t2 = t1 + D(b, c), t3 = t2 + D(c, d); for (let j = 0; j < K; j++) { const t = t1 + ((t2 - t1) * j) / K, q = [0, 1, 2].map((k) => { const A1 = (a[k] * (t1 - t) + b[k] * t) / t1, A2 = (b[k] * (t2 - t) + c[k] * (t - t1)) / (t2 - t1), A3 = (c[k] * (t3 - t) + d[k] * (t - t2)) / (t3 - t2), B1 = (A1 * (t2 - t) + A2 * t) / t2, B2 = (A2 * (t3 - t) + A3 * (t - t1)) / (t3 - t1); return (B1 * (t2 - t) + B2 * (t - t1)) / (t2 - t1); }); raw.push({ x: q[0], y: q[1], z: q[2] }); } }
  raw.push(loop ? { ...raw[0] } : { x: at(n - 1)[0], y: at(n - 1)[1], z: at(n - 1)[2] }); const s = [0]; for (let i = 1; i < raw.length; i++) { const d = sub(raw[i], raw[i - 1]); s.push(s[i - 1] + Math.hypot(d.x, d.y, d.z)); }
  const len = s[s.length - 1], N = Math.max(8, Math.round(len / step)), pts: V3[] = []; let k = 0; for (let i = 0; i <= N; i++) { const t = (i / N) * len; while (k < s.length - 2 && s[k + 1] < t) k++; const u = clamp((t - s[k]) / (s[k + 1] - s[k] || 1), 0, 1), a = raw[k], b = raw[k + 1]; pts.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u }); }
  const I = (i: number) => (loop ? (i + N) % N : clamp(i, 0, N)), f = pts.map((_, i) => norm(sub(pts[I(i + 1)], pts[I(i - 1)]))), high = Math.max(...pts.map((q) => q.y)); let up = pts.map((q, i) => { const c = sub(f[I(i + 1)], f[I(i - 1)]), v2 = over ? v0 * v0 + 19.6 * (high - q.y) * 0.8 : v0 * v0, h = len / N, a = { x: (c.x / (2 * h)) * v2, y: over?.(q) ? 9.8 + (c.y / (2 * h)) * v2 : 9.8, z: (c.z / (2 * h)) * v2 }, d = dot(a, f[i]); return norm({ x: a.x - f[i].x * d, y: a.y - f[i].y * d, z: a.z - f[i].z * d }); });
  for (let r = 0; r < 7; r++) up = up.map((_, i) => { const a = up[I(i - 1)], b = up[i], c = up[I(i + 1)], m = norm({ x: a.x + b.x * 2 + c.x, y: a.y + b.y * 2 + c.y, z: a.z + b.z * 2 + c.z }), d = dot(m, f[i]); return norm({ x: m.x - f[i].x * d, y: m.y - f[i].y * d, z: m.z - f[i].z * d }); });
  return { pts, f, up, s: pts.map((_, i) => (i / N) * len), len, loop };
}
/** Place, heading and way up, a distance along a track. */
export function along(t: Track, d: number) { const N = t.pts.length - 1, q = (t.loop ? ((d % t.len) + t.len) % t.len : clamp(d, 0, t.len)) / t.len * N, i = Math.min(N - 1, Math.floor(q)), u = q - i, m = (a: V3, b: V3): V3 => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u }); return { p: m(t.pts[i], t.pts[i + 1]), f: norm(m(t.f[i], t.f[i + 1])), up: norm(m(t.up[i], t.up[i + 1])) }; }

/** The mine railway: out of the station, up round the inside of the mountain, out near the top and down its flank. Heights are above the ground. */
export const EMBER_PTS: [number, number, number][] = [[160, 1.1, 58], [160, 1.1, 46], [160, 1.1, 32], [163, 1.2, 20], [171, 1.5, 13], ...Array.from({ length: 17 }, (_, i): [number, number, number] => { const u = i / 16, a = -2.36 + u * 9.55, y = 2.1 + u * 22, r = CONE_R(y) - 5 - (1 - u) * 2.5; return [CONE.x + Math.cos(a) * r, y, CONE.z + Math.sin(a) * r]; }), [203, 24.6, 51], [193, 21, 61], [182, 12.5, 70], [171, 5, 75], [162.5, 1.9, 70]];
/** The way of the parade: from the gate to the castle, stepping round the brass globe. */
export const PARADE_PTS: [number, number, number][] = [[0, 0, -186], [0, 0, -130], [0, 0, -70], [0, 0, -46], [4, 0, -38], [12, 0, -30], [14.5, 0, -20], [12, 0, -10], [4, 0, -2], [0, 0, 6], [0, 0, 60], [0, 0, 120], [0, 0, 162]];
const ring = (x: number, z: number, y: number, r: number, n: number, a0: number, a1: number, rise = 0): [number, number, number][] => Array.from({ length: n }, (_, i) => { const u = i / (n - 1), a = a0 + (a1 - a0) * u; return [x + Math.cos(a) * r, y + rise * u, z + Math.sin(a) * r]; });
/** Starchaser: station, chain lift, first drop, a loop, hills and a spiral back. Heights are above the ground. */
export const COASTER_PTS: [number, number, number][] = [
  [-228, 3, 6], [-228, 3, -24], [-228, 3.6, -52], [-228, 17, -86], [-228, 31, -120], [-227, 40, -146], [-220, 43, -166], [-203, 41, -182], [-184, 28, -190], [-164, 10, -193], [-146, 4, -193],
  [-128, 4.2, -192], [-116, 9, -191], [-111.5, 17, -190], [-116, 25, -189], [-126, 28.4, -188], [-136, 25, -187], [-140.5, 17, -186], [-136, 9, -185], [-124, 4.2, -184], [-104, 5, -183], [-80, 13, -180], [-56, 19, -170], [-42, 17, -154], [-44, 11, -136], [-60, 6, -126], [-84, 9, -124], [-106, 15, -125], [-128, 8, -127], [-150, 5, -128],
  [-172, 9, -125], [-190, 13, -114], [-198, 12, -98], [-191, 9.6, -84], [-177, 8, -84], [-172, 7.2, -97], [-181, 6.6, -110], [-196, 7, -108], [-208, 8, -90], [-212, 6, -62], [-209, 5, -28], [-207, 4.5, 6], [-209, 4, 28], [-218, 3.4, 36], [-227, 3, 28],
];
/** Water slides, from the tower to the splash pool. */
export const SLIDES: { id: string; name: string; col: [number, number, number]; pts: [number, number, number][] }[] = [
  { id: 'racer', name: 'Lightning Drop', col: [255, 176, 40], pts: [[198, 23.4, -146], [192, 23, -146], [182, 17.5, -146], [172, 13.2, -146], [163, 11.6, -146], [152, 5.8, -146], [142, 2.2, -146], [134, 1, -146], [126, 0.5, -146]] },
  { id: 'twister', name: 'Canyon Twister', col: [40, 170, 210], pts: [[198, 20.5, -158], [190, 20, -158], ...ring(178, -170, 19.3, 12, 15, -HP, -HP - Math.PI * 4, -14.5), [166, 4.2, -164], [152, 2.4, -160], [140, 1.1, -159], [127, 0.5, -159]] },
  { id: 'wide', name: 'Raft Run', col: [226, 70, 110], pts: [[200.5, 17.6, -166], [201.5, 17.2, -174], [199, 15.6, -186], [188, 13, -192], [174, 11, -186], [164, 8.8, -178], [150, 7, -182], [144, 5, -176], [138, 2.4, -172], [127, 0.6, -171]] },
];
/** Below the harbour: down past the reef, through an arch, and back up. Heights here are above the sea. */
export const DIVE_PTS: [number, number, number][] = [[74, -0.6, 104], [84, -1.4, 98], [98, -4, 98], [112, -6.6, 106], [126, -8.2, 112], [143, -8.6, 114], [158, -8, 113], [172, -7.4, 122], [174, -7.6, 138], [161, -8.4, 150], [146, -8.8, 151], [128, -8.6, 148], [114, -8, 149], [102, -6.4, 154], [88, -4.4, 146], [78, -2.4, 130], [72, -0.9, 116]];
/** A boat ride up inside the lighthouse rocks and down into the harbour. */
export const FALLS_PTS: [number, number, number][] = [[58, 4.3, 176], [64, 4.3, 186], [78, 4.4, 191], [92, 5, 193], [104, 9, 193], [118, 14.5, 193], [130, 17.4, 190], [137, 17.5, 183], [137, 16, 176], [133, 7, 167], [130, 0.9, 158], [121, 0.35, 150], [108, 0.35, 148], [94, 0.5, 150], [83, 1.8, 156], [71, 3.9, 162], [61, 4.3, 168]];
/** Once round the moat by boat, under the bridge. Heights here are above the sea. */
export const MOAT_PTS: [number, number, number][] = Array.from({ length: 28 }, (_, i) => { const a = -1.2217 + (i / 28) * Math.PI * 2; return [KEEP.x + Math.cos(a) * 51, -0.12, KEEP.z + Math.sin(a) * 51]; });
/** The dragon's flight: up over the vale, round the crown of the castle and home. */
export const FLIGHT_PTS: [number, number, number][] = [[-30, 1.1, 170], [-29, 2.6, 158], [-22, 10, 142], [-4, 22, 122], [24, 34, 116], [54, 46, 136], [70, 54, 176], [74, 60, 226], [60, 66, 284], [18, 71, 316], [-34, 74, 306], [-58, 77, 262], [-44, 79, 216], [-4, 80, 212], [32, 79, 234], [38, 76, 274], [10, 72, 304], [-36, 66, 300], [-70, 56, 262], [-80, 44, 222], [-68, 32, 202], [-52, 18, 198], [-39, 7, 191], [-32, 2, 180]];
export const inLoop = (q: V3) => q.x > -143 && q.x < -108 && q.z < -181 && q.y > 5.5;
