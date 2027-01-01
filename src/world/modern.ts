import type { RGB } from '../gfx/geo';
import { FACE } from '../gfx/facade';
import { SURF } from '../gfx/surface';
import { pick, rng } from '../core/math';
import { GLASS, GLOW, Kit } from '../resort/kit';
import { BEACH_HOTEL } from './country';
import { PLACES } from './layout';
import { outlines } from './quarters';
import type { Statics } from './statics';
import { heightAt } from './terrain';

const WHITE: RGB = [248, 246, 240], SHADE: RGB = [226, 222, 212], PANE: RGB = [58, 80, 94], SAND: RGB = [232, 214, 184], CORAL: RGB = [226, 116, 92], TEAK: RGB = [160, 112, 72], INK: RGB = [40, 46, 54], STEEL: RGB = [190, 196, 200], GRAVEL: RGB = [150, 146, 138];
type P3 = [number, number, number];
/** A sheet seen from both sides. */
const twoFaced = (k: Kit, p: P3[], col: RGB, under: RGB = col, o: { surf?: number; fine?: boolean } = {}) => { k.quad(p, col, o); k.quad([...p].reverse(), under, o); };

function lounger(k: Kit, a: number, b: number, e: number, turn: number, col: RGB) { const q = k.sub(a, b, e, turn); q.box(0, 0.3, 0, 0.36, 0.05, 0.95, WHITE, { fine: true }); q.box(0, 0.38, 0.1, 0.33, 0.05, 0.82, col, { fine: true }); q.quad([[-0.33, 0.4, -0.7], [0.33, 0.4, -0.7], [0.33, 0.8, -1.15], [-0.33, 0.8, -1.15]], col, { fine: true }); for (const s of [-0.3, 0.3]) for (const t of [-0.7, 0.75]) q.box(s, 0.13, t, 0.03, 0.14, 0.03, WHITE, { fine: true }); }
function parasol(k: Kit, a: number, b: number, e: number, col: RGB) { k.cyl(a, b, e, 0.035, 0.035, 2.5, WHITE, { seg: 6 }); k.cyl(a, b + 2.1, e, 1.45, 0.05, 0.5, col, { seg: 12 }); }
const palm = (k: Kit, a: number, b: number, e: number, H: number) => { const p = k.at(a, b, e); k.s.grow('palm', p.x, p.y, p.z, H); };

/** The big seaside hotel: a balcony for every room, a colonnade towards the sea, and gardens on its roofs. */
function seaside(s: Statics) {
  const Z = BEACH_HOTEL, y = heightAt(Z.hotel.x, Z.hotel.z) - 0.4, k = new Kit(s, Z.hotel.x, y, Z.hotel.z), r = rng(694), W = 34, D = 8, F = 3.4, G = 1;
  k.block(0, 9, 0, W, 9, D); k.block(0, 21, 0, 20, 3, D);
  k.box(0, 9, 0, W - 0.1, 9, D - 0.1, WHITE, { surf: SURF.wall }); k.box(0, 21.2, 0, 19.9, 3.2, D - 1.6, WHITE, { surf: SURF.wall }); k.box(0, -0.8, 0, W + 0.3, 1, D + 0.3, [176, 168, 156], { surf: SURF.rock });
  const bays = 15, bw = (W * 2 - 2.4) / bays, X = (i: number) => (i - (bays - 1) / 2) * bw;
  for (let f = 0; f < 5; f++) { const b = G + f * F; for (let i = 0; i < bays; i++) { const a = X(i), hw = bw / 2;
    /* sea side: glass doors, a deep balcony with a glass rail, fins between neighbours */ if (f) {
      k.box(a, b + 1.35, D - 0.06, hw - 0.42, 1.25, 0.05, WHITE); k.box(a, b + 1.33, D, hw - 0.52, 1.17, 0.04, PANE, { flag: GLASS }); k.box(a, b + 1.33, D + 0.05, 0.04, 1.17, 0.02, WHITE, { fine: true }); k.box(a + hw, b + 1.5, D + 0.8, 0.09, 1.72, 0.95, WHITE, { surf: SURF.wall });
      k.quad([[a - hw + 0.1, b + 0.12, D + 1.72], [a + hw - 0.1, b + 0.12, D + 1.72], [a + hw - 0.1, b + 1, D + 1.72], [a - hw + 0.1, b + 1, D + 1.72]], [158, 196, 206], { surf: SURF.glass, fine: true }); k.box(a, b + 1.04, D + 1.72, hw - 0.08, 0.035, 0.045, STEEL, { fine: true });
      if (r() < 0.5) { k.box(a - 0.8, b + 0.36, D + 1, 0.28, 0.05, 0.28, TEAK, { fine: true }); k.box(a - 0.8, b + 0.62, D + 0.74, 0.28, 0.24, 0.03, TEAK, { fine: true }); } if (r() < 0.3) k.box(a + 0.7, b + 1.02, D + 1.76, 0.4, 0.28, 0.03, pick(r, [[236, 120, 100], [90, 170, 180], [244, 206, 110]] as RGB[]), { fine: true }); if (r() < 0.25) { const p = k.at(a + 0.9, b + 0.1, D + 1.2); s.grow('hibiscus', p.x, p.y, p.z, 0.7); }
    } else { k.box(a, 1.75, D - 0.05, hw - 0.2, 1.7, 0.05, SHADE); k.box(a, 1.75, D, hw - 0.3, 1.6, 0.04, PANE, { flag: GLASS }); k.box(a, 2.6, D + 0.05, hw - 0.3, 0.03, 0.02, WHITE, { fine: true }); if (i % 2 === 0) k.cyl(a + hw, 0, D + 2.4, 0.24, 0.2, 4.1, WHITE, { seg: 12, solid: true }); }
    /* road side: framed windows with little sun shades */ if (f || Math.abs(i - 7) > 1) { k.box(a, b + 1.5, -D + 0.06, 1.25, 0.95, 0.06, SHADE); k.box(a, b + 1.5, -D, 1.13, 0.83, 0.04, PANE, { flag: GLASS }); k.box(a, b + 1.5, -D - 0.05, 0.035, 0.83, 0.02, WHITE, { fine: true }); k.box(a, b + 2.52, -D - 0.28, 1.35, 0.05, 0.36, f % 2 ? CORAL : WHITE); }
  } if (f) { k.box(0, b, D + 0.85, W - 1, 0.12, 0.98, WHITE); k.box(0, b - 0.1, D + 1.8, W - 1, 0.2, 0.05, SAND); } }
  k.box(0, 4.24, D + 1.6, W - 1, 0.14, 1.8, WHITE); k.box(0, 0.06, D + 1.8, W, 0.08, 1.9, [214, 198, 176], { surf: SURF.paving, solid: true });
  for (const q of [-1, 1]) { /* ends: a tall coral blade and slit windows */ k.box(q * 20, 12.6, D * 0.55, 0.55, 12.6, D * 0.5 + 1.2, CORAL, { surf: SURF.wall }); k.box(q * (W + 0.1), 9.2, 0, 0.16, 9.4, 1.4, CORAL, { surf: SURF.wall }); for (let f = 0; f < 5; f++) for (const e of [-5, 5]) { k.box(q * W, G + f * F + 1.5, e, 0.08, 1, 1.1, SHADE); k.box(q * (W + 0.05), G + f * F + 1.5, e, 0.06, 0.88, 0.98, PANE, { flag: GLASS }); } }
  // The top floor, all glass, under a floating roof.
  for (let i = 0; i < 9; i++) for (const d of [-1, 1]) { const a = (i - 4) * 4.2; k.box(a, 20.7, d * (D - 1.58), 1.9, 1.9, 0.05, PANE, { flag: GLASS }); k.box(a + 2.1, 20.7, d * (D - 1.55), 0.1, 2.2, 0.08, WHITE); } k.box(0, 24.5, 0, 21.4, 0.22, D + 0.9, WHITE, { top: GRAVEL }); k.box(0, 24.2, 0, 21, 0.1, D + 0.5, TEAK); for (const q of [-1, 1]) for (const e of [-1, 1]) k.cyl(q * 20.4, 18, e * (D - 0.2), 0.16, 0.16, 6.3, WHITE, { seg: 10 });
  k.box(-6, 25.5, -1, 3.2, 0.9, 2.2, SHADE, { surf: SURF.wall, top: GRAVEL }); for (let i = 0; i < 4; i++) k.box(3 + i * 3.2, 25.3, -1.5 + (i % 2) * 2.4, 1, 0.55, 0.7, [198, 200, 200], { top: [120, 124, 128] });
  // Roof gardens on both wings.
  for (const q of [-1, 1]) { const c = q * 27; k.box(c, 18.05, 0, 7, 0.06, D - 0.1, TEAK, { surf: SURF.planks }); for (const d of [-1, 1]) { k.box(c, 18.5, d * (D - 0.15), 7, 0.5, 0.15, WHITE); k.box(c, 18.55, d * (D - 1), 5.6, 0.5, 0.55, SHADE); k.box(c, 19.15, d * (D - 1), 5.5, 0.25, 0.5, [70, 112, 52], { surf: SURF.leaf }); } k.box(q * (W - 0.15), 18.5, 0, 0.15, 0.5, D, WHITE); for (const e of [-4.4, 4.4]) palm(k, c + q * 4.6, 18.1, e, 3.6); for (let i = 0; i < 4; i++) { lounger(k, c - 4 + i * 1.5, 18.1, 2.4, 0, i % 2 ? CORAL : [240, 232, 214]); } parasol(k, c - 2.4, 18.1, 1.2, CORAL); parasol(k, c + 1.6, 18.1, -2.4, WHITE); k.box(c + 1.6, 18.55, -2.4, 0.6, 0.42, 0.6, WHITE, { fine: true }); }
  // The way in from the road: a wide canopy on slim columns, glass doors, planters.
  k.box(0, 4.3, -D - 3, 7, 0.18, 3.2, WHITE); k.box(0, 4.3, -D - 6.22, 7, 0.24, 0.06, CORAL); k.box(0, 4.08, -D - 3, 6.8, 0.05, 3, TEAK); for (const q of [-1, 1]) for (const e of [-2.2, -5.6]) k.cyl(q * 6.2, -0.4, -D + e, 0.17, 0.17, 4.6, WHITE, { seg: 12, solid: true }); for (const a of [-4, -1.35, 1.35, 4]) { k.box(a, 1.7, -D, 1.24, 1.65, 0.07, PANE, { flag: GLASS }); k.box(a + 1.3, 1.7, -D - 0.04, 0.06, 1.7, 0.06, WHITE); } for (const q of [-3.4, 0, 3.4]) k.cyl(q, 4.0, -D - 3, 0.2, 0.2, 0.03, [255, 236, 200], { flag: GLOW, fine: true });
  for (let i = -6; i <= 6; i++) { if (Math.abs(i) < 2) continue; const p = k.at(i * 5, 0, -D - 1.6), q = heightAt(p.x, p.z); s.grow(i % 2 ? 'hibiscus' : 'shrub', p.x, q, p.z, 1.1); }
  // The pool garden.
  const pz = Z.hotel.z + 24, py = heightAt(Z.hotel.x, pz) + 0.25, q = new Kit(s, Z.hotel.x, py, pz); q.box(0, -0.4, 0, 21, 0.5, 9.5, [228, 214, 192], { surf: SURF.paving, solid: true });
  q.box(0, 0.12, 0, 12.4, 0.05, 5.9, WHITE); s.both(Z.hotel.x, pz, (g) => { const was = g.surf; g.surf = SURF.pool; g.quad({ x: q.x - 12, y: py + 0.19, z: pz + 5.5 }, { x: q.x + 12, y: py + 0.19, z: pz + 5.5 }, { x: q.x + 12, y: py + 0.19, z: pz - 5.5 }, { x: q.x - 12, y: py + 0.19, z: pz - 5.5 }, [92, 196, 214]); g.surf = was; });
  for (const d of [-1, 1]) for (let i = 0; i < 8; i++) { lounger(q, -12 + i * 3.4, 0.1, d * 7.8, d > 0 ? Math.PI : 0, i % 2 ? CORAL : [244, 240, 228]); if (i % 2 === 0) parasol(q, -10.3 + i * 3.4, 0.1, d * 8, i % 4 ? WHITE : CORAL); }
  for (const a of [-19.5, 19.5]) for (const e of [-8.4, 0, 8.4]) palm(q, a, 0, e, 6 + r() * 1.6); q.box(16.4, 0.65, 0, 1, 0.55, 2.4, WHITE, { solid: true }); q.box(16.4, 1.24, 0, 1.25, 0.05, 2.7, TEAK); for (const [a, e] of [[15, -2.8], [15, 2.8], [18, -2.8], [18, 2.8]]) q.rod([a, 0, e], [a, 2.7, e], 0.06, TEAK); for (let i = 0; i <= 8; i++) q.box(16.5, 2.75, -3 + i * 0.75, 2, 0.05, 0.12, TEAK); k.box(0, 0.0, D + 9, 2.2, 0.1, 6, [214, 198, 176], { surf: SURF.paving });
}

/** The airport terminal: a long glass hall under a roof like a wave. */
function terminal(s: Statics) {
  const X = -545, Z = 215, Y = 7, k = new Kit(s, X, Y, Z), HX = 13.4, HZ = 38; k.block(0, 5, 0, 14, 5, HZ); k.block(0, 10.6, 0, 15, 0.6, HZ + 1);
  k.box(0, 0.15, 0, 14.6, 0.2, HZ + 0.6, [188, 188, 186], { surf: SURF.paving }); k.box(0, 4.9, 0, HX - 0.3, 4.9, HZ - 0.3, [206, 212, 214]);
  s.faces(X, Z, HX, HZ, Y + 0.2, Y + 4.7, [120, 138, 146], [FACE.lobby, FACE.lobby, FACE.lobby, FACE.lobby], 3.8, 4.5, 21); s.faces(X, Z, HX, HZ, Y + 4.7, Y + 9.9, [96, 122, 134], [FACE.curtain, FACE.curtain, FACE.curtain, FACE.curtain], 1.9, 2.6, 23); k.box(0, 4.7, 0, HX + 0.12, 0.16, HZ + 0.12, WHITE);
  const N = 24, A = 5, L = HZ + 4.5, roof = (a: number, e: number) => 10.4 + 1.5 * Math.cos((e / L) * Math.PI * 3) + 1.5 * (1 - (a / 18) ** 2);
  for (let j = 0; j < N; j++) { const e0 = -L + (2 * L * j) / N, e1 = -L + (2 * L * (j + 1)) / N; for (let i = 0; i < A; i++) { const a0 = -18 + (36 * i) / A, a1 = -18 + (36 * (i + 1)) / A, glassy = i === 2 && j % 3 === 1, P = (a: number, e: number, d = 0): P3 => [a, roof(a, e) - d, e]; k.quad([P(a0, e1), P(a1, e1), P(a1, e0), P(a0, e0)], glassy ? [150, 184, 196] : WHITE, { surf: glassy ? SURF.glass : SURF.plain }); k.quad([P(a0, e0, 0.35), P(a1, e0, 0.35), P(a1, e1, 0.35), P(a0, e1, 0.35)], [214, 196, 168]); }
    for (const q of [-1, 1]) twoFaced(k, [[q * 18, roof(18, e1) - 0.35, e1], [q * 18, roof(18, e0) - 0.35, e0], [q * 18, roof(18, e0), e0], [q * 18, roof(18, e1), e1]], [70, 120, 176]); }
  for (const e of [-L, L]) for (let i = 0; i < A; i++) { const a0 = -18 + (36 * i) / A, a1 = -18 + (36 * (i + 1)) / A; twoFaced(k, [[a0, roof(a0, e) - 0.35, e], [a1, roof(a1, e) - 0.35, e], [a1, roof(a1, e), e], [a0, roof(a0, e), e]], WHITE); }
  for (const q of [-1, 1]) for (let i = -4; i <= 4; i++) { const e = i * 9; k.cyl(q * 16, 0, e, 0.24, 0.2, 5.6, WHITE, { seg: 10, solid: true }); for (const t of [-2.4, 2.4]) k.rod([q * 16, 5.5, e], [q * 16.6, roof(16.6, e + t) - 0.35, e + t], 0.11, WHITE); }
  /* kerbside: benches, planters and lit bollards */ for (let i = -3; i <= 3; i++) { const e = i * 10.5 + 4.5; if (Math.abs(e) > 34) continue; k.box(17.6, 0.45, e, 0.5, 0.42, 1.7, [198, 196, 190], { solid: true }); const p = k.at(17.6, 0.85, e); s.grow(i % 2 ? 'hibiscus' : 'fern', p.x, p.y, p.z, 0.9); s.grow('shrub', p.x, p.y, p.z + 0.9, 0.7); } for (let i = -7; i <= 7; i++) k.cyl(14.8, 0.1, i * 4.8, 0.06, 0.06, 0.02, [255, 240, 210], { flag: GLOW, fine: true });
}

/** An aircraft shed with a curved ribbed roof, open towards the runway (-x). */
function hangar(s: Statics, z: number, col: RGB) {
  const k = new Kit(s, -545, 7, z), L = 16, W = 15, H = 8.6, R = 4.6, WALL: RGB = [222, 226, 226], LOW: RGB = [col[0] * 0.72, col[1] * 0.72, col[2] * 0.72], N = 12, up = (e: number) => H + R * Math.sqrt(Math.max(0, 1 - (e / (W + 0.6)) ** 2));
  k.block(L, H / 2, 0, 0.4, H / 2, W); for (const q of [-1, 1]) k.block(0, H / 2, q * W, L, H / 2, 0.4); k.block(0, H + 1.6, 0, L + 0.6, 1.6, W * 0.75);
  k.box(0, 0.04, 0, L, 0.03, W, [146, 148, 150]); k.box(L, H / 2, 0, 0.3, H / 2, W, WALL); k.box(L + 0.04, 1.1, 0, 0.32, 1.1, W + 0.05, LOW); for (const q of [-1, 1]) { k.box(0, H / 2, q * W, L, H / 2, 0.3, WALL); k.box(0, 1.1, q * W, L + 0.05, 1.1, 0.34, LOW); for (let i = -5; i <= 5; i++) { k.box(i * 2.9, H / 2, q * (W + 0.36), 0.09, H / 2, 0.08, [196, 202, 204], { fine: true }); if (i < 5) { k.box(i * 2.9 + 1.45, 6.4, q * (W + 0.31), 1.1, 0.7, 0.04, PANE, { flag: GLASS }); } } }
  for (let i = 0; i < N; i++) { const a0 = -Math.PI / 2 + (Math.PI * i) / N, a1 = -Math.PI / 2 + (Math.PI * (i + 1)) / N, e0 = Math.sin(a0) * (W + 0.6), e1 = Math.sin(a1) * (W + 0.6), y0 = up(e0), y1 = up(e1); const X = L + 0.9; k.quad([[-X, y1, e1], [X, y1, e1], [X, y0, e0], [-X, y0, e0]], i === 3 || i === 8 ? [176, 200, 206] : col, { surf: i === 3 || i === 8 ? SURF.glass : SURF.plain }); k.quad([[-X, y0 - 0.2, e0], [X, y0 - 0.2, e0], [X, y1 - 0.2, e1], [-X, y1 - 0.2, e1]], [170, 174, 176]);
    twoFaced(k, [[-X, y0 - 0.45, e0], [-X, y0 + 0.05, e0], [-X, y1 + 0.05, e1], [-X, y1 - 0.45, e1]], WHITE); /* the far gable is closed, the near one glazed above the doors */ twoFaced(k, [[L, H - 0.05, e0], [L, H - 0.05, e1], [L, y1, e1], [L, y0, e0]], WALL); twoFaced(k, [[-L, H - 0.05, e0], [-L, H - 0.05, e1], [-L, y1, e1], [-L, y0, e0]], [150, 176, 186], [120, 140, 148], { surf: SURF.glass }); }
  for (let i = -4; i <= 4; i++) for (let j = 0; j < 8; j++) { const e = (t: number) => -W + (2 * W * t) / 8; k.rod([i * 3.9, up(e(j)) + 0.03, e(j)], [i * 3.9, up(e(j + 1)) + 0.03, e(j + 1)], 0.07, [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8], { fine: true, seg: 4 }); }
  k.box(-L, H - 0.3, 0, 0.25, 0.4, W, LOW); for (const q of [-1, 1]) for (let i = 0; i < 2; i++) k.box(-L - 0.25 - i * 0.22, H / 2 - 0.3, q * (W - 1.6 - i * 0.5), 0.08, H / 2 - 0.4, 1.6, i ? WHITE : WALL); for (let i = -2; i <= 2; i++) { k.cyl(i * 6, H - 0.5, 0, 0.5, 0.3, 0.3, INK, { seg: 10, fine: true }); k.cyl(i * 6, H - 0.53, 0, 0.42, 0.42, 0.03, [255, 246, 224], { flag: GLOW, seg: 10, fine: true }); }
  /* tools and crates along the back */ k.box(L - 1.4, 0.55, -8, 0.6, 0.55, 2.4, [176, 52, 44], { solid: true }); k.box(L - 1.4, 0.5, 6, 0.9, 0.5, 0.9, TEAK, { solid: true }); k.box(L - 1.5, 1.4, 6.1, 0.7, 0.4, 0.7, TEAK, { fine: true }); for (let i = 0; i < 4; i++) k.cyl(L - 1.3, 0, 9 + i * 0.9, 0.36, 0.36, 1, i % 2 ? [40, 90, 150] : [60, 120, 80], { seg: 12, fine: true });
}
export function buildModern(s: Statics) { seaside(s); airportHalls(s); }
/** The terminal and the three hangars. */
export function airportHalls(s: Statics) { terminal(s); hangar(s, 40, [70, 116, 176]); hangar(s, 2, [186, 62, 54]); hangar(s, -36, [78, 146, 104]); }

/** Glass walls, roof lights and machinery for the respray shop and the car showroom. `y` is the pavement, `w` half its width. */
export function dressWorkshop(s: Statics, cx: number, z: number, y: number, w: number, showroom: boolean) {
  const k = new Kit(s, cx, y, z), col: RGB = showroom ? [66, 122, 196] : [232, 142, 62];
  for (const q of [-1, 1]) { k.box(q * (w + 0.42), 3.4, 0, 0.06, 3.3, 9, showroom ? SHADE : [150, 102, 82], { surf: showroom ? SURF.wall : SURF.brick }); const n = showroom ? 4 : 3; for (let i = 0; i < n; i++) { const e = (i - (n - 1) / 2) * (17 / n); k.box(q * (w + 0.5), showroom ? 3.1 : 4.3, e, 0.05, showroom ? 2.7 : 1.1, 17 / n / 2 - 0.35, WHITE); k.box(q * (w + 0.55), showroom ? 3.1 : 4.3, e, 0.05, showroom ? 2.6 : 1, 17 / n / 2 - 0.45, PANE, { flag: GLASS }); if (!showroom) k.box(q * (w + 0.6), 4.3, e, 0.02, 1, 0.03, WHITE, { fine: true }); } }
  k.box(0, 3.4, 9.05, w + 0.4, 3.3, 0.06, showroom ? SHADE : [150, 102, 82], { surf: showroom ? SURF.wall : SURF.brick }); for (let i = 0; i < 3; i++) { k.box((i - 1) * w * 0.6, 1.9, 9.14, 1.5, 1.85, 0.05, [150, 156, 160]); for (let j = 0; j < 7; j++) k.box((i - 1) * w * 0.6, 0.35 + j * 0.5, 9.2, 1.46, 0.02, 0.02, INK, { fine: true }); }
  k.box(0, 7.52, 0, w + 0.5, 0.03, 9.5, showroom ? [206, 206, 200] : GRAVEL); for (const e of [-9.5, 9.5]) k.box(0, 7.85, e, w + 0.7, 0.4, 0.16, e < 0 ? col : SHADE); for (const q of [-1, 1]) k.box(q * (w + 0.55), 7.85, 0, 0.16, 0.4, 9.5, SHADE);
  const n = showroom ? 4 : 2; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * ((w * 1.7) / n); k.box(a, 7.8, 2, w * 0.55 / n + 0.6, 0.28, 3.6, WHITE); k.box(a, 8.1, 2, w * 0.55 / n + 0.45, 0.04, 3.45, [150, 186, 198], { surf: SURF.glass }); } for (let i = 0; i < 3; i++) { k.box((i - 1) * w * 0.55, 8.05, -5.4, 1.2, 0.5, 0.8, [198, 200, 200], { top: [128, 132, 136] }); k.cyl((i - 1) * w * 0.55, 8.56, -5.4, 0.45, 0.45, 0.1, INK, { seg: 12, fine: true }); }
  if (!showroom) for (const a of [-9, -7.6]) k.cyl(a, 7.5, 7, 0.28, 0.28, 2.6, STEEL, { seg: 10, surf: SURF.chrome });
}

/** Gardens in the open ground behind the buildings of a block: lawns, paths, trees and flowers. `inner` keeps the middle free. */
export function courtyard(s: Statics, cx: number, cz: number, y: number, inner: [number, number], also: { x: number; z: number; ex: number; ez: number }[] = []) {
  const T = 4.6, N = 9, r = rng(Math.abs(cx * 13 + cz * 7) + 3), walls = [...outlines, ...also].filter((o) => Math.abs(o.x - cx) < 80 && Math.abs(o.z - cz) < 80), places = PLACES.filter((p) => Math.abs(p.x - cx) < 60 && Math.abs(p.z - cz) < 60);
  const free = (x: number, z: number) => Math.abs(x - cx) < 46 && Math.abs(z - cz) < 46 && !(Math.abs(x - cx) < inner[0] + T / 2 && Math.abs(z - cz) < inner[1] + T / 2) && !walls.some((o) => Math.abs(x - o.x) < o.ex + T / 2 + 1.3 && Math.abs(z - o.z) < o.ez + T / 2 + 1.3) && !places.some((p) => Math.hypot(p.x - x, p.z - z) < 9); let lawns = 0;
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { if (i === 0 || j === 0) continue; const x = cx + i * T, z = cz + j * T; if (!free(x, z)) continue; lawns++; const h = T / 2 + 0.01, t = r(), bed = (Math.abs(i) + Math.abs(j) * 3) % 7 === 0;
    s.both(x, z, (g) => { const was = g.surf; g.surf = 0; g.quad({ x: x - h, y: y + 0.07, z: z + h }, { x: x + h, y: y + 0.07, z: z + h }, { x: x + h, y: y + 0.07, z: z - h }, { x: x - h, y: y + 0.07, z: z - h }, bed ? [104, 82, 58] : [102 + r() * 10, 152 + r() * 10, 74]); g.surf = was; });
    const a = x + (r() - 0.5) * 2.4, b = z + (r() - 0.5) * 2.4; if (bed) for (let q = 0; q < 3; q++) s.grow(pick(r, ['hibiscus', 'marigold', 'lupin']), a + (q - 1) * 1.2, y + 0.05, b, 0.8); else if (t < 0.13) s.model(pick(r, ['nature/tree_oak', 'nature/tree_detailed', 'nature/tree_default']), { x: a, y, z: b, yaw: t * 40, s: 3.6 + r() * 1.6 }, { far: 'none', collide: 'trunk' }); else if (t < 0.24) s.grow('shrub', a, y, b, 1.2); else if (t < 0.29) { const g = s.near(a, b); g.box(a, y + 0.45, b, 0.9, 0.05, 0.25, TEAK); g.box(a, y + 0.8, b - 0.25, 0.9, 0.22, 0.04, TEAK); g.box(a, y + 0.22, b, 0.75, 0.22, 0.18, INK); } }
  return lawns;
}
