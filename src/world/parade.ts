import type { Statics } from './statics';
import type { RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import { rng, type V3 } from '../core/math';
import { GLASS, GLOW, Kit } from '../resort/kit';
import { heightAt } from './terrain';
import { onDrive, placeById } from './layout';
import { paradeZ } from './roads';
import { parking } from './city';
import { PARADE } from './quarters';

/** A lit name: four corners, anticlockwise from the lower left as seen, and which cell of the sign sheet it shows. */
export interface Placard { v: [V3, V3, V3, V3]; cell: number; tall: boolean }
export const placards: Placard[] = [];
/** Neon tubes on the hotels, and the lamps whose light falls on the pavement. */
export const tubes: { v: [V3, V3, V3, V3]; c: RGB }[] = [], glows: { p: V3; r: number; c: RGB; k: number }[] = [];
const NEONS: RGB[] = [[255, 90, 170], [90, 240, 220], [255, 140, 70], [90, 190, 255], [255, 220, 90], [255, 110, 120], [190, 120, 255], [80, 200, 255]];
/** Invented hotels, each with its wall, trim and accent colours, floors above the ground and its manner. */
const WHITE: RGB = [250, 246, 238], INK: RGB = [34, 40, 48], PANE: RGB = [58, 78, 92];
export const HOTELS: { name: string; wall: RGB; trim: RGB; tint: string; floors: number; w: number; style: 0 | 1 | 2 }[] = [
  { name: 'CORALINO', wall: [250, 244, 240], trim: [232, 108, 150], tint: '#8c1f4e', floors: 4, w: 10.5, style: 0 }, { name: 'SEAGLASS', wall: [176, 222, 208], trim: [250, 250, 244], tint: '#0f5a55', floors: 3, w: 8.6, style: 1 },
  { name: 'MIRAVELA', wall: [250, 214, 170], trim: [226, 104, 76], tint: '#8a3018', floors: 5, w: 9.4, style: 2 }, { name: 'STARWAVE', wall: [168, 204, 232], trim: [252, 250, 244], tint: '#1b3f7a', floors: 3, w: 11, style: 0 },
  { name: 'LUMARA', wall: [246, 234, 176], trim: [60, 160, 158], tint: '#0d5560', floors: 4, w: 8.8, style: 1 }, { name: 'SUNDRIFT', wall: [246, 186, 176], trim: [252, 246, 238], tint: '#8c2f2a', floors: 3, w: 10, style: 2 },
  { name: 'MARISOLE', wall: [214, 196, 232], trim: [122, 88, 176], tint: '#432474', floors: 5, w: 9, style: 0 }, { name: 'TIDEWELL', wall: [248, 246, 240], trim: [58, 142, 186], tint: '#12466a', floors: 4, w: 10, style: 1 },
];

/** Middle of each hotel along the road: its place in the list, where it starts and its centre. */
export const SITES = (() => { const out: { i: number; x: number; c: number }[] = [], { x0, x1 } = PARADE; let x = x0 + 2; for (let i = 0; i < HOTELS.length; i++) { const w = HOTELS[i].w; while (x < x1 && [0, 0.5, 1].some((t) => onDrive(x + t * 2 * w, paradeZ(x + t * 2 * w) - 16, 5))) x += 1; if (x + 2 * w > x1) break; out.push({ i, x, c: x + w }); x += 2 * w + 3.4; } return out; })();
/** A step in front of each hotel's door. */
export const FRONT = SITES.map(({ i, c }) => { const m = (paradeZ(c + 1) - paradeZ(c - 1)) / 2, L = Math.hypot(1, m), d = -13.7, n = HOTELS[i].name; return { id: n.toLowerCase(), name: n[0] + n.slice(1).toLowerCase() + ' Hotel', x: c - (m / L) * d, z: paradeZ(c) + d / L, yaw: -Math.atan(m) }; });
/** Where the door to a furnished room is: a hotel of the parade, or a place on the map. */
export const doorAt = (id: string): { name: string; x: number; z: number } => FRONT.find((q) => q.id === id) ?? placeById(id);

function terrace(k: Kit, W: number, trim: RGB, r: () => number) {
  k.box(0, -0.6, 1.9, W, 0.62, 1.9, [224, 206, 190], { surf: SURF.paving, solid: true });
  k.box(0, -0.45, 3.98, 2, 0.32, 0.2, [206, 190, 176], { surf: SURF.paving, solid: true });
  for (const q of [-1, 1]) { const c = q * (W / 2 + 1.1), h = W / 2 - 1.2; k.box(c, 0.3, 3.45, h, 0.3, 0.32, WHITE, { solid: true }); k.box(c, 0.72, 3.45, h - 0.08, 0.2, 0.3, [66, 104, 46], { surf: SURF.leaf }); for (let u = -h + 0.6; u < h; u += 1.5) { const p = k.at(c + u, 0.55, 3.45); k.s.grow(r() < 0.6 ? 'hibiscus' : 'fern', p.x, p.y, p.z, 0.75); } }
  for (let a = 3.6; a < W - 0.9; a += 3.1) for (const q of [-1, 1]) {
    const u = q * a, e = 1.65; k.cyl(u, 0.02, e, 0.28, 0.24, 0.08, INK, { fine: true }); k.cyl(u, 0, e, 0.035, 0.035, 2.75, WHITE, { seg: 6 }); k.cyl(u, 2.36, e, 1.5, 0.05, 0.52, trim, { seg: 12 }); k.cyl(u, 2.2, e, 1.5, 1.5, 0.17, WHITE, { seg: 12 });
    k.cyl(u, 0.72, e, 0.46, 0.46, 0.04, WHITE, { seg: 14, fine: true }); k.cyl(u, 0.76, e + 0.16, 0.035, 0.05, 0.13, [240, 150, 90], { seg: 6, fine: true }); k.cyl(u, 0.76, e - 0.2, 0.035, 0.05, 0.13, [150, 210, 190], { seg: 6, fine: true });
    for (const s of [-1, 1]) { const c = u + s * 0.86; k.box(c, 0.44, e, 0.22, 0.03, 0.22, WHITE, { fine: true }); k.box(c + s * 0.21, 0.72, e, 0.025, 0.24, 0.21, trim, { fine: true }); for (const x of [-0.18, 0.18]) for (const z of [-0.18, 0.18]) k.box(c + x, 0.21, e + z, 0.018, 0.21, 0.018, INK, { fine: true }); }
  }
}
/** One hotel. The frame stands at the middle of its front wall, looking at the sea. */
function hotel(k: Kit, i: number, r: () => number) {
  const T = HOTELS[i], W = T.w, D = 12, F = 3.35, G = 4.5, h = G + T.floors * F, R = T.style === 1 ? 0 : 1.7, fin = T.style === 2 ? -W + 3.4 : 0, wall = { surf: SURF.wall };
  k.box(0, -1.6, -D / 2, W + 0.12, 1.7, D / 2 + 0.12, [150, 142, 134], { surf: SURF.rock });
  k.box(0, h / 2, -(D + R) / 2, W, h / 2, (D - R) / 2, T.wall, wall); if (R) { k.box(0, h / 2, -R / 2, W - R, h / 2, R / 2, T.wall, wall); for (const q of [-1, 1]) k.cyl(q * (W - R), 0, -R, R, R, h, T.wall, { seg: 24, ...wall }); } k.block(0, h / 2, -D / 2, W, h / 2, D / 2);
  // ground floor: tall glass between round columns, a door under a canopy, and three racing stripes above
  for (let a = 3.3; a < W - R - 0.6; a += 2.9) for (const q of [-1, 1]) { k.box(q * a, 1.75, 0.02, 1.24, 1.45, 0.05, WHITE); k.box(q * a, 1.75, 0.06, 1.14, 1.35, 0.04, PANE, { flag: GLASS }); k.box(q * a, 2.4, 0.11, 1.14, 0.03, 0.02, WHITE, { fine: true }); k.box(q * a, 1.75, 0.11, 0.03, 1.35, 0.02, WHITE, { fine: true }); }
  k.box(0, 1.5, 0.03, 1.55, 1.5, 0.06, T.trim); for (const q of [-1, 1]) { k.box(q * 0.68, 1.42, 0.09, 0.62, 1.34, 0.04, PANE, { flag: GLASS }); k.rod([q * 0.14, 0.8, 0.17], [q * 0.14, 1.7, 0.17], 0.025, [220, 190, 120], { surf: SURF.chrome, fine: true }); k.cyl(q * 2, 0, 3, 0.17, 0.17, 3.2, WHITE, { seg: 14, solid: true }); }
  k.box(0, 3.32, 1.7, 2.5, 0.13, 1.7, WHITE); k.box(0, 3.32, 3.42, 2.5, 0.07, 0.04, T.trim); for (const q of [-1, 1]) for (const e of [0.9, 2.4]) k.cyl(q * 1.1, 3.17, e, 0.13, 0.13, 0.03, [255, 236, 200], { flag: GLOW, fine: true });
  for (let n = 0; n < 3; n++) { k.box(0, 3.78 + n * 0.22, 0.03, W - R, 0.045, 0.06, T.trim); if (R) for (const q of [-1, 1]) k.cyl(q * (W - R), 3.735 + n * 0.22, -R, R + 0.07, R + 0.07, 0.09, T.trim, { seg: 24 }); }
  // rooms: framed windows under a sunshade ledge that runs right round the corners
  for (let f = 0; f < T.floors; f++) {
    const y = G + f * F + 1.75, n = Math.floor((W - R - 1.5) / 2.5);
    k.box(0, y + 1.12, 0.24, W - R, 0.075, 0.36, T.trim); if (R) for (const q of [-1, 1]) { k.cyl(q * (W - R), y + 1.045, -R, R + 0.58, R + 0.58, 0.15, T.trim, { seg: 24 }); k.cyl(q * (W - R), y - 0.78, -R, R + 0.03, R + 0.03, 1.56, [44, 60, 74], { seg: 24, surf: SURF.chrome }); for (const t of [0.35, 0.95]) k.box(q * (W - R + Math.sin(t) * (R + 0.04)), y, -R + Math.cos(t) * (R + 0.04), 0.035, 0.78, 0.035, WHITE, { fine: true }); }
    for (let j = 0; j < n; j++) for (const q of [-1, 1]) { const a = q * (2.35 + j * 2.5); if (Math.abs(a - fin) < 1.7 || Math.abs(a) > W - R - 0.9) continue; k.box(a, y, 0.02, 0.98, 0.86, 0.06, WHITE); k.box(a, y, 0.06, 0.88, 0.76, 0.04, PANE, { flag: GLASS }); k.box(a, y, 0.11, 0.03, 0.76, 0.02, WHITE, { fine: true }); for (const b of [-0.25, 0.25]) k.box(a, y + b, 0.11, 0.88, 0.02, 0.02, WHITE, { fine: true }); k.box(a, y - 0.92, 0.12, 1.05, 0.06, 0.16, WHITE);
      if (T.style === 2 && (j + f) % 2 === 0) { k.box(a, y - 1.22, 0.7, 1.25, 0.08, 0.7, WHITE); for (let u = -1.2; u <= 1.21; u += 0.3) k.box(a + u, y - 0.72, 1.36, 0.018, 0.44, 0.018, T.trim, { fine: true }); k.box(a, y - 0.27, 1.36, 1.25, 0.035, 0.035, T.trim); for (const u of [-1.22, 1.22]) k.box(a + u, y - 0.27, 0.7, 0.03, 0.035, 0.68, T.trim); }
      else if (r() < 0.3) k.box(a + 0.3, y - 0.55, 0.26, 0.34, 0.22, 0.22, [206, 206, 200], { fine: true }); }
    for (const q of [-1, 1]) for (const e of [-4, -7, -10]) { k.box(q * (W + 0.02), y, e, 0.06, 0.8, 0.75, WHITE); k.box(q * (W + 0.06), y, e, 0.04, 0.7, 0.65, PANE, { flag: GLASS }); }
  }
  // the fin with the name on both its sides
  const top = h + 2.9, L = top - 5.2; k.box(fin, 4.9 + L / 2, 0.75, 0.32, L / 2, 1.05, T.style === 1 ? T.trim : WHITE, wall); for (const e of [0.35, 0.75, 1.15]) k.box(fin, top + 0.02 - Math.abs(e - 0.75) * 0.9, e, 0.4, 0.5, 0.16, T.trim); const s = Math.min(L - 1, 6.4), w = s / 3.2, y0 = 4.9 + (L - s) / 2;
  for (const q of [-1, 1]) { const a = fin + q * 0.36, p = (e: number, y: number) => k.at(a, y, e), l = 0.78 - w / 2, m = 0.78 + w / 2; k.box(fin + q * 0.33, y0 + s / 2, 0.78, 0.02, s / 2 + 0.08, w / 2 + 0.08, INK); placards.push({ v: q > 0 ? [p(m, y0), p(l, y0), p(l, y0 + s), p(m, y0 + s)] : [p(l, y0), p(m, y0), p(m, y0 + s), p(l, y0 + s)], cell: i, tall: true }); }
  { const p = (a: number, y: number) => k.at(a, y, 3.3); k.box(0, 3.94, 3.2, 2.2, 0.48, 0.07, INK); placards.push({ v: [p(-2.1, 3.52), p(2.1, 3.52), p(2.1, 4.36), p(-2.1, 4.36)], cell: i, tall: false }); }
  { const c = NEONS[i], strip = (a0: number, a1: number, y: number, e: number, h = 0.045) => tubes.push({ v: [k.at(a0, y - h, e), k.at(a1, y - h, e), k.at(a1, y + h, e), k.at(a0, y + h, e)], c }); strip(-W + R, W - R, h - 0.12, 0.08); strip(-W + R, W - R, 4.5, 0.12); strip(-2.5, 2.5, 3.18, 3.44); for (const q of [-1, 1]) strip(fin + q * 0.3 - 0.04, fin + q * 0.3 + 0.04, 4.9 + L / 2, 1.83, L / 2 - 0.2); glows.push({ p: k.at(0, 0.07, 1.9), r: W * 0.9, c, k: 0.42 }, { p: k.at(0, -0.24, 3.4), r: 4.5, c, k: 0.2 }); }
  // stepped roof line, plant and a stair house
  k.box(0, h + 0.3, -(D + R) / 2, W + 0.05, 0.34, (D - R) / 2 + 0.05, WHITE, { top: [150, 146, 140] }); if (R) { k.box(0, h + 0.3, -R / 2, W - R, 0.34, R / 2 + 0.05, WHITE, { top: [150, 146, 140] }); for (const q of [-1, 1]) k.cyl(q * (W - R), h - 0.04, -R, R + 0.05, R + 0.05, 0.68, WHITE, { seg: 24 }); }
  for (const [u, b, t] of [[4.2, 0.5, 0.9], [2.9, 1.35, 0.4], [1.7, 2, 0.3]] as const) if (T.style !== 2) k.box(0, h + 0.6 + b - 0.4, -0.35, u, t, 0.4, T.wall, wall); k.box(-W * 0.4, h + 1.5, -D * 0.68, 1.8, 1.2, 1.6, T.wall, wall); for (let n = 0; n < 4; n++) k.box(W * 0.1 + n * 1.9, h + 1.05, -D * 0.62 + (n % 2) * 1.4, 0.6, 0.42, 0.45, [196, 198, 198]); k.rod([W * 0.6, h + 0.6, -3], [W * 0.6, h + 5.2, -3], 0.05, WHITE); k.quad([[W * 0.6, h + 4.1, -3], [W * 0.6 + 1.5, h + 4.05, -2.8], [W * 0.6 + 1.5, h + 4.95, -2.8], [W * 0.6, h + 5, -3]], T.trim); k.quad([[W * 0.6, h + 5, -3], [W * 0.6 + 1.5, h + 4.95, -2.8], [W * 0.6 + 1.5, h + 4.05, -2.8], [W * 0.6, h + 4.1, -3]], T.trim);
  terrace(k, W, T.style === 1 ? [240, 120, 160] : T.trim === HOTELS[0].trim ? T.trim : i % 2 ? [240, 120, 160] : T.trim, r);
}
/** Flamingo Parade: pastel hotels along the beach road, a pink pavement on each side, a planted sea wall and tall palms. */
export function buildParade(s: Statics) {
  const r = rng(608), { x0, x1 } = PARADE, frame = (x: number, d: number, y: number) => { const m = (paradeZ(x + 1) - paradeZ(x - 1)) / 2, L = Math.hypot(1, m); return new Kit(s, x - (m / L) * d, y, paradeZ(x) + d / L, -Math.atan(m)); };
  const road = (x: number) => heightAt(x, paradeZ(x)) + 0.06, PINK: RGB = [222, 176, 164], STEP = 4;
  for (let x = x0; x < x1; x += STEP) { const c = x + STEP / 2, y = road(c), open = onDrive(c, paradeZ(c) - 10, 4); for (const d of [-1, 1]) { const k = frame(c, 0, y), w = d < 0 ? 2.35 : 2.6; if (d < 0 && open) continue; k.box(0, -0.4, d * (6.25 + w), STEP / 2 + 0.03, 0.55, w, PINK, { surf: SURF.paving, solid: true }); k.box(0, -0.4, d * 6.14, STEP / 2 + 0.03, 0.565, 0.13, Math.floor(x / 12) % 3 === 0 ? [236, 190, 62] : [198, 194, 186], { surf: SURF.kerb }); } }
  for (const { i, x, c } of SITES) { const w = HOTELS[i].w; hotel(frame(c, -14.9, Math.max(road(c), road(x), road(x + 2 * w)) + 0.42), i, r); }
  // palms, lamps, benches, bins and the sea wall
  for (let x = x0 + 3, n = 0; x < x1 - 2; x += 9.5, n++) for (const d of [-7.3, 7.4]) { if (d < 0 && onDrive(x, paradeZ(x) - 8, 4)) continue; const k = frame(x, d, road(x) + 0.15); if (n % 3 === 2) { k.cyl(0, 0, 0, 0.09, 0.055, 6.2, WHITE, { seg: 8, solid: true }); k.cyl(0, 0, 0, 0.18, 0.12, 0.6, WHITE, { seg: 10 }); for (const e of [-1, 1]) { k.rod([0, 6, 0], [0, 6.5, e * 0.8], 0.035, WHITE); k.ball(0, 6.42, e * 0.85, 0.22, 0.22, 0.22, [255, 238, 206], { flag: GLOW }); } glows.push({ p: k.at(0, 0.03, 0), r: 2.6, c: [255, 206, 140], k: 0.5 }, { p: k.at(0, -0.11, 0), r: 8, c: [255, 206, 140], k: 0.6 }); continue; } k.box(0, 0.01, 0, 0.8, 0.02, 0.8, [92, 74, 56]); const p = k.at(0, 0, 0); s.grow('palm', p.x, p.y, p.z, 9.5 + r() * 3.5, 0.24); }
  for (let x = x0 + 4; x < x1 - 4; x += 4) { const k = frame(x, 11.6, road(x) + 0.1), n = Math.round((x - x0) / 4); if (n % 8 === 0) continue; k.box(0, 0.15, 0, 2.02, 0.5, 0.2, WHITE, { surf: SURF.wall, solid: true }); k.box(0, 0.68, 0, 2.02, 0.06, 0.27, [232, 122, 156]); for (const [a, e] of [[-1.3, 1.1], [0.2, 1.5], [1.5, 1]]) { const p = k.at(a, 0, e); s.grow(r() < 0.55 ? 'hibiscus' : r() < 0.6 ? 'fern' : 'paradise', p.x, heightAt(p.x, p.z), p.z, 0.9 + r() * 0.7); }
    if (n % 4 === 2) { for (const [b, e, hb, he] of [[0.45, -1.1, 0.03, 0.24], [0.78, -0.86, 0.2, 0.03]]) k.box(0, b, e, 0.9, hb, he, [172, 118, 74], { surf: SURF.planks, fine: true }); for (const a of [-0.75, 0.75]) k.box(a, 0.24, -1.1, 0.04, 0.22, 0.2, INK, { fine: true }); k.cyl(1.7, 0.05, -1, 0.24, 0.27, 0.85, [40, 118, 150], { seg: 12, fine: true }); } }
  for (let x = x0 + 8; x < x1 - 6; x += 7.2) for (const d of [-1, 1]) if (r() < 0.55 && !(d < 0 && onDrive(x, paradeZ(x) - 8, 7))) { const p = frame(x, d * 4.85, 0); parking.push({ x: p.x, z: p.z, yaw: p.yaw + (d > 0 ? Math.PI / 2 : -Math.PI / 2), zone: 'city' }); }
}
