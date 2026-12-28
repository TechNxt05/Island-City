import type { Geo, RGB } from '../gfx/geo';
import { FACE, type FacadeGeo } from '../gfx/facade';
import { SURF } from '../gfx/surface';
import { clamp, rng } from '../core/math';

/** Where a building stands: centre of its base, half width and depth, height and heading. The front faces +z before turning. */
export interface Plot { x: number; y: number; z: number; hx: number; hz: number; h: number; yaw: number }
type P2 = { x: number; z: number };
const STONE: RGB = [206, 200, 188], TAR: RGB = [64, 65, 70], STEEL: RGB = [150, 154, 158], DARK: RGB = [46, 48, 54], GLASSY: RGB[] = [[96, 108, 118], [70, 76, 84], [150, 156, 160], [58, 72, 80]], BRICKS: RGB[] = [[136, 82, 66], [150, 102, 82], [112, 72, 62], [166, 130, 106]], ROOFS: RGB[] = [[122, 62, 48], [72, 74, 82], [96, 72, 58], [84, 92, 88]], AWN: RGB[] = [[176, 48, 42], [36, 92, 74], [42, 74, 122], [214, 156, 56], [66, 62, 66]];
const lum = (c: RGB, k: number): RGB => [clamp(c[0] * k, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k, 0, 255)];

/** Draws one building. `near` holds small parts that vanish with distance, `far` the shapes seen from anywhere. */
class Draft {
  private c: number; private s: number;
  constructor(public p: Plot, private near: Geo, private far: Geo, private walls: FacadeGeo) { this.c = Math.cos(p.yaw); this.s = Math.sin(p.yaw); }
  at(x: number, z: number): P2 { return { x: this.p.x + x * this.c + z * this.s, z: this.p.z + z * this.c - x * this.s }; }
  /** Small part, drawn only nearby. */
  bit(x: number, y: number, z: number, hx: number, hy: number, hz: number, col: RGB, o: { top?: RGB; turn?: number; taper?: number } = {}) { const q = this.at(x, z); this.near.box(q.x, this.p.y + y, q.z, hx, hy, hz, col, { yaw: this.p.yaw + (o.turn ?? 0), top: o.top, taper: o.taper }); }
  /** Large part, drawn at every distance. */
  mass(x: number, y: number, z: number, hx: number, hy: number, hz: number, col: RGB, o: { top?: RGB; taper?: number } = {}) { const q = this.at(x, z); for (const g of [this.near, this.far]) g.box(q.x, this.p.y + y, q.z, hx, hy, hz, col, { yaw: this.p.yaw, ...o }); }
  pipe(x: number, y: number, z: number, r: number, h: number, col: RGB, seg = 8) { const q = this.at(x, z); this.near.cyl(q.x, this.p.y + y, q.z, r, r, h, col, { seg }); }
  poly(v: [number, number, number][], col: RGB, surf = 0, both = true) { const w = v.map(([x, y, z]) => { const q = this.at(x, z); return { x: q.x, y: this.p.y + y, z: q.z }; }), d = w[3] ?? w[2]; for (const g of both ? [this.near, this.far] : [this.near]) { const was = g.surf; g.surf = surf; g.quad(w[0], w[1], w[2], d, col); g.surf = was; } }
  /** Stretch of wall between two points of the plan, seen from outside with a on the left. */
  wall(a: [number, number], b: [number, number], y0: number, y1: number, col: RGB, style: number, bay: number, floor: number, seed: number, brick = false) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); this.walls.wall(this.at(...a), this.at(...b), this.p.y + y0, this.p.y + y1, col, { style, bays: Math.max(1, Math.round(L / bay)), floors: Math.max(1, Math.round((y1 - y0) / floor)), seed, brick }); }
  /** Four walls around a rectangle. */
  ring(x: number, z: number, hx: number, hz: number, y0: number, y1: number, col: RGB, style: number | [number, number, number, number], bay: number, floor: number, seed: number, brick = false) {
    const k = typeof style === 'number' ? [style, style, style, style] : style, c: [number, number][] = [[x - hx, z + hz], [x + hx, z + hz], [x + hx, z - hz], [x - hx, z - hz]]; for (let i = 0; i < 4; i++) this.wall(c[i], c[(i + 1) % 4], y0, y1, col, k[i], bay, floor, seed + i, brick);
  }
  /** Flat roof with a raised edge. */
  roof(x: number, z: number, hx: number, hz: number, y: number, edge: RGB, up = 0.9) { this.poly([[x - hx, y, z + hz], [x + hx, y, z + hz], [x + hx, y, z - hz], [x - hx, y, z - hz]], TAR); const t = 0.16; for (const [a, b, c, d] of [[0, hz, hx + t, t], [0, -hz, hx + t, t], [hx, 0, t, hz], [-hx, 0, t, hz]]) this.mass(x + a, y + up / 2 - 0.12, z + b, c, up / 2 + 0.12, d, edge); }
  /** Air conditioning, vents, a stair hut and sometimes a water tank or aerial. */
  plant(x: number, z: number, hx: number, hz: number, y: number, r: () => number, tall: boolean) {
    if (Math.min(hx, hz) < 2.6) return; const sx = x + (r() - 0.5) * hx * 0.7, sz = z - hz * 0.45; this.mass(sx, y + 1.2, sz, 1.5, 1.2, 1.3, [178, 172, 162], { top: TAR }); this.bit(sx, y + 0.95, sz + 1.32, 0.45, 0.95, 0.04, DARK);
    const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const a = x + (r() - 0.5) * hx * 1.3, b = z + r() * hz * 0.7; this.bit(a, y + 0.65, b, 0.9, 0.5, 0.65, [196, 198, 198], { top: [120, 124, 128] }); this.pipe(a - 0.35, y + 1.15, b, 0.32, 0.12, DARK, 10); this.pipe(a + 0.4, y + 1.15, b, 0.32, 0.12, DARK, 10); this.bit(a, y + 0.08, b, 0.8, 0.08, 0.5, DARK); }
    for (let i = 0; i < 2; i++) this.pipe(x + (r() - 0.5) * hx * 1.5, y, z + (r() - 0.5) * hz * 1.4, 0.14, 0.7 + r() * 0.6, STEEL, 6);
    if (r() < 0.35) { const a = x + hx * 0.45, b = z - hz * 0.4; for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) this.bit(a + i * 0.8, y + 1, b + j * 0.8, 0.07, 1, 0.07, DARK); this.pipe(a, y + 2, b, 1.25, 2.2, [122, 88, 62], 14); const q = this.at(a, b); for (const g of [this.near, this.far]) g.cyl(q.x, this.p.y + y + 4.2, q.z, 1.35, 0.05, 0.8, [84, 66, 54], { seg: 14 }); }
    if (tall) { const q = this.at(sx, sz); for (const g of [this.near, this.far]) g.cyl(q.x, this.p.y + y + 2.4, q.z, 0.14, 0.04, 7 + r() * 5, STEEL, { seg: 5 }); }
  }
  /** Sloping canvas over a shop window. */
  awning(x: number, y: number, z: number, w: number, col: RGB) { const n = Math.max(3, Math.round(w / 0.45)); for (let i = 0; i < n; i++) { const a = x - w / 2 + (i * w) / n, b = a + w / n, c: RGB = i % 2 ? [240, 236, 226] : col; this.poly([[a, y - 0.55, z + 1.25], [b, y - 0.55, z + 1.25], [b, y, z + 0.02], [a, y, z + 0.02]], c, 0, false); this.poly([[a, y - 0.78, z + 1.25], [b, y - 0.78, z + 1.25], [b, y - 0.55, z + 1.25], [a, y - 0.55, z + 1.25]], c, 0, false); this.poly([[a, y - 0.02, z], [b, y - 0.02, z], [b, y - 0.57, z + 1.24], [a, y - 0.57, z + 1.24]], lum(c, 0.55), 0, false); } }
  balcony(x: number, y: number, z: number, w: number) { this.bit(x, y, z + 0.55, w, 0.07, 0.6, STONE); this.bit(x, y + 1, z + 1.12, w, 0.03, 0.03, DARK); for (const k of [-1, 1]) this.bit(x + k * w, y + 1, z + 0.58, 0.03, 0.03, 0.55, DARK); const n = Math.round(w / 0.16); for (let i = 0; i <= n; i++) this.bit(x - w + (i * 2 * w) / n, y + 0.52, z + 1.12, 0.015, 0.46, 0.015, DARK); }
}

function shops(d: Draft, r: () => number, h: number, wall: RGB, seed: number, brick: boolean) {
  const { hx, hz } = d.p, bay = 3.9, n = Math.max(1, Math.round((hx * 2) / bay)), w = (hx * 2) / n; d.ring(0, 0, hx, hz, 0, h, wall, [FACE.shop, FACE.blank, FACE.blank, FACE.blank], bay, h, seed, brick); d.mass(0, h + 0.05, 0, hx + 0.22, 0.13, hz + 0.22, lum(STONE, 0.95));
  const col = AWN[seed % AWN.length]; if (seed % 3) for (let i = 0; i < n; i++) if (i !== Math.floor(n / 2)) d.awning(-hx + (i + 0.5) * w, h - 1.12, hz, w * 0.88, col); for (let i = 0; i <= n; i++) d.bit(-hx + i * w * 0.998, (h - 1) / 2, hz + 0.05, 0.14, (h - 1) / 2, 0.1, i % n ? DARK : STONE); d.bit(0, 0.05, hz + 0.5, 1.1, 0.08, 0.5, STONE);
  d.bit(hx + 0.05, 1.1, -hz * 0.4, 0.05, 1.1, 0.55, [92, 98, 104]); if (r() < 0.6) d.bit(hx + 0.6, 0.65, -hz * 0.4 - 1.9, 0.5, 0.65, 0.9, [46, 92, 70], { top: [32, 60, 48] });
}
function midrise(d: Draft, r: () => number, wall: RGB, seed: number) {
  const { hx, hz, h } = d.p, brick = r() < 0.42, col = brick ? BRICKS[seed % 4] : wall, g = 4.35; shops(d, r, g, lum(col, 0.92), seed, brick); const top = h - 0.7, floors = Math.max(1, Math.round((top - g) / 3.3)), fh = (top - g) / floors, bay = 2.6 + (seed % 3) * 0.35, style = seed % 7 === 0 ? FACE.ribbon : FACE.masonry;
  d.ring(0, 0, hx, hz, g, top, col, style, bay, fh, seed + 5, brick); d.mass(0, top + 0.02, 0, hx + 0.34, 0.16, hz + 0.34, STONE); d.mass(0, top - 0.24, 0, hx + 0.17, 0.12, hz + 0.17, lum(STONE, 0.9)); if (brick) for (let x = -hx + 0.3; x < hx; x += 0.62) d.bit(x, top - 0.42, hz + 0.1, 0.09, 0.12, 0.14, STONE);
  d.roof(0, 0, hx, hz, top + 0.22, lum(col, 0.9)); d.plant(0, 0, hx, hz, top + 0.22, r, false);
  const n = Math.max(1, Math.round((hx * 2) / bay)), w = (hx * 2) / n; if (style === FACE.masonry) for (let i = 0; i < n; i++) { const open = r() < 0.32; for (let f = 0; f < floors; f++) { const x = -hx + (i + 0.5) * w, y = g + f * fh; if (open) d.balcony(x, y + 0.42, hz, w * 0.42); else if (r() < 0.13) { d.bit(x, y + fh * 0.5 - fh * 0.31 + 0.2, hz + 0.2, 0.38, 0.24, 0.26, [206, 208, 206], { top: [150, 152, 152] }); } } }
  d.pipe(hx - 0.25, 0, hz + 0.1, 0.06, top, STEEL, 6); if (brick && h > 13) escape(d, floors, fh, g, bay);
}
/** Iron stairs down one side. */
function escape(d: Draft, floors: number, fh: number, g: number, bay: number) {
  const { hx, hz } = d.p, x = hx + 0.6, w = Math.min(hz * 0.8, bay * 1.1); for (let f = 0; f < floors; f++) { const y = g + f * fh + 0.3; d.bit(x, y, 0, 0.55, 0.04, w, DARK); d.bit(x + 0.55, y + 1, 0, 0.025, 0.025, w, DARK); for (let k = -4; k <= 4; k++) d.bit(x + 0.55, y + 0.5, (k / 4) * w, 0.018, 0.5, 0.018, DARK); if (f) { const s = f % 2 ? 1 : -1; for (let k = 0; k < 9; k++) d.bit(x + 0.1, y - (k / 9) * fh, s * w * (0.75 - (k / 9) * 1.4), 0.24, 0.025, 0.12, DARK); } }
}
function tower(d: Draft, r: () => number, wall: RGB, seed: number) {
  const { hx, hz, h } = d.p, kind = seed % 4, base = 5.6, col = kind === 0 ? GLASSY[seed % 3] : kind === 3 ? GLASSY[(seed >> 2) % 4] : wall, stone = lum(kind === 1 ? wall : STONE, 0.92);
  d.ring(0, 0, hx, hz, 0, base, stone, [seed % 2 ? FACE.lobby : FACE.shop, FACE.lobby, FACE.blank, FACE.lobby], 4.2, base, seed); d.mass(0, base + 0.1, 0, hx + 0.3, 0.25, hz + 0.3, stone); d.mass(0, base - 1.35, hz + 1.1, Math.min(4, hx * 0.5), 0.12, 1.3, DARK); for (const k of [-1, 1]) d.bit(k * Math.min(3.6, hx * 0.45), (base - 1.4) / 2, hz + 2.1, 0.12, (base - 1.4) / 2, 0.12, STEEL);
  const fh = 3.6, lift = base + 0.35;
  if (kind === 0) { // glass shaft with a set-back crown
    const t = h * 0.86; d.ring(0, 0, hx * 0.96, hz * 0.96, lift, t, col, FACE.curtain, 1.9, fh, seed); d.roof(0, 0, hx * 0.96, hz * 0.96, t, col); d.ring(0, 0, hx * 0.7, hz * 0.7, t, h, col, FACE.curtain, 1.9, fh, seed + 9); d.roof(0, 0, hx * 0.7, hz * 0.7, h, lum(col, 1.2)); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) d.mass(a * hx * 0.96, (lift + t) / 2 + 0.6, b * hz * 0.96, 0.22, (t - lift) / 2 + 0.6, 0.22, lum(col, 1.25)); d.plant(0, 0, hx * 0.7, hz * 0.7, h, r, true);
  } else if (kind === 1) { // stone piers, stepping in twice
    let y = lift; [[1, 0.66], [0.82, 0.88], [0.58, 1]].forEach(([k, e], i) => { const X = hx * k, Z = hz * k, t = h * e, n = Math.max(2, Math.round((X * 2) / 2.8)), m = Math.max(2, Math.round((Z * 2) / 2.8)); d.ring(0, 0, X, Z, y, t, col, FACE.masonry, 2.8, fh, seed + i); for (let q = 0; q <= n; q++) for (const s of [1, -1]) d.mass(-X + (q * 2 * X) / n, (y + t) / 2 + 0.5, s * Z, 0.24, (t - y) / 2 + 0.5, 0.26, lum(col, 1.06)); for (let q = 1; q < m; q++) for (const s of [1, -1]) d.mass(s * X, (y + t) / 2 + 0.5, -Z + (q * 2 * Z) / m, 0.26, (t - y) / 2 + 0.5, 0.24, lum(col, 1.06)); d.roof(0, 0, X, Z, t, lum(col, 0.95)); y = t; }); d.plant(0, 0, hx * 0.58, hz * 0.58, h, r, true);
  } else if (kind === 2) { // concrete bands
    d.ring(0, 0, hx, hz, lift, h, col, FACE.ribbon, 3.2, fh, seed); const n = Math.round((h - lift) / fh); for (let i = 0; i <= n; i++) d.mass(0, lift + (i * (h - lift)) / n, 0, hx + 0.2, 0.12, hz + 0.2, lum(col, 1.05)); d.roof(0, 0, hx, hz, h, col, 1.2); d.plant(0, 0, hx, hz, h, r, true);
  } else { // glass with pale fins
    d.ring(0, 0, hx * 0.94, hz * 0.94, lift, h - 2, col, FACE.curtain, 2.4, fh, seed); const F: RGB = [226, 226, 222]; for (const [w, o, side] of [[hx, hz, 0], [hz, hx, 1]] as const) { const n = Math.round((w * 1.88) / 4.8); for (let i = 0; i <= n; i++) for (const s of [1, -1]) { const u = -w * 0.94 + (i * 2 * w * 0.94) / n; if (side) d.mass(s * o * 0.97, (lift + h) / 2, u, 0.42, (h - lift) / 2, 0.13, F); else d.mass(u, (lift + h) / 2, s * o * 0.97, 0.13, (h - lift) / 2, 0.42, F); } } d.roof(0, 0, hx * 0.94, hz * 0.94, h - 2, F); d.plant(0, 0, hx * 0.94, hz * 0.94, h - 2, r, true);
  }
}
/** Pitched roof with its gable ends. `long` runs the ridge along x. */
function gable(d: Draft, x: number, z: number, hx: number, hz: number, y: number, rise: number, tile: RGB, wall: RGB, long: boolean) {
  const o = 0.5, g = 0.3, t = 0.14, W = long ? hz : hx, L = long ? hx : hz, k = rise / W, m = (a: number, yy: number, b: number): [number, number, number] => (long ? [x + b, yy, z + a] : [x + a, yy, z - b]), E = W + o, ye = y - o * k, top = y + rise;
  for (const s of [1, -1]) { const a = m(s * E, ye + t, -s * (L + g)), b = m(s * E, ye + t, s * (L + g)), c = m(0, top + t, s * (L + g)), e = m(0, top + t, -s * (L + g)); d.poly([a, b, c, e], tile, SURF.tile); d.poly([m(s * E, ye, s * (L + g)), m(s * E, ye, -s * (L + g)), m(0, top, -s * (L + g)), m(0, top, s * (L + g))], [222, 216, 206], 0, false); d.poly([m(s * E, ye - 0.06, -s * (L + g)), m(s * E, ye - 0.06, s * (L + g)), b, a], [236, 234, 228]); }
  for (const s of [1, -1]) { d.poly([m(-s * W, y - 0.02, s * L), m(s * W, y - 0.02, s * L), m(0, top, s * L)].reverse() as [number, number, number][], wall, 0); d.poly([m(-s * W, y - 0.02, s * L), m(s * W, y - 0.02, s * L), m(0, top, s * L)], wall, 0); for (const q of [1, -1]) { const v: [number, number, number][] = [m(q * E, ye - 0.06, s * (L + g)), m(q * E, ye + t, s * (L + g)), m(0, top + t, s * (L + g)), m(0, top - 0.06, s * (L + g))]; d.poly(v, [236, 234, 228], 0, false); d.poly([...v].reverse(), [236, 234, 228], 0, false); } }
}
function house(d: Draft, r: () => number, wall: RGB, seed: number) {
  const { hx, hz, h } = d.p, tile = ROOFS[seed % 4], brick = r() < 0.3, col = brick ? BRICKS[(seed >> 3) % 4] : lum(wall, 0.96), two = h > 9, garage = hx > 6.6, gw = garage ? 2.9 : 0, W = hx - gw - 0.2, cx = -hx + W + 0.2, D = hz - 0.9, cz = -0.7, fh = 2.95, base = 0.45, y1 = base + fh * (two ? 2 : 1), rise = Math.min(h - y1 - 0.2, Math.min(W, D) * 0.85), long = W >= D, side = seed % 2 ? 1 : -1;
  d.mass(cx, base / 2, cz, W + 0.08, base / 2, D + 0.08, [142, 138, 132]); const f = cz + D, mid = cx, gap = 1.15; d.ring(cx, cz, W, D, base, y1, col, FACE.home, 3, fh, seed, brick); gable(d, cx, cz, W, D, y1, Math.max(1.6, rise), tile, col, long); if (!long) d.bit(cx, y1 + rise * 0.35, f + 0.04, 0.5, 0.5, 0.05, [240, 238, 232]);
  // Porch and front door.
  const door: RGB = ([[122, 40, 36], [38, 66, 92], [52, 84, 62], [94, 62, 42]] as RGB[])[seed % 4]; d.bit(mid, base + 1.3, f + 0.04, gap, 1.35, 0.06, lum(col, 0.97)); d.bit(mid, base + 1.1, f + 0.1, 0.62, 1.16, 0.05, [240, 238, 232]); d.bit(mid, base + 1.05, f + 0.14, 0.48, 1.05, 0.05, door); d.bit(mid, base + 1.62, f + 0.17, 0.3, 0.26, 0.03, [120, 150, 164]); d.bit(mid + 0.36, base + 1, f + 0.21, 0.04, 0.04, 0.04, [214, 176, 92]); const pw = Math.min(W * 0.72, 2.6); d.bit(mid, base - 0.06, f + 0.85, pw, 0.08, 0.95, [150, 124, 98]); d.bit(mid, 0.13, f + 2.05, 0.95, 0.13, 0.3, [160, 156, 150]);
  for (const k of [-1, 1]) { d.bit(mid + k * (pw - 0.15), base + 1.2, f + 1.65, 0.09, 1.25, 0.09, [240, 238, 232]); for (let q = 0; q < 6; q++) d.bit(mid + k * (pw - 0.3 - q * 0.24), base + 0.45, f + 1.7, 0.025, 0.4, 0.025, [240, 238, 232]); d.bit(mid + k * (pw - 0.85), base + 0.87, f + 1.7, 0.72, 0.035, 0.05, [240, 238, 232]); } d.poly([[mid - pw - 0.25, base + 2.45, f + 2], [mid + pw + 0.25, base + 2.45, f + 2], [mid + pw + 0.25, base + 2.95, f], [mid - pw - 0.25, base + 2.95, f]], tile, SURF.tile); d.mass(mid, base + 2.42, f + 0.98, pw + 0.22, 0.05, 1, [236, 234, 228]);
  if (garage) { const x = hx - gw, z = cz + 0.4, dz = D * 0.72; d.ring(x, z, gw, dz, 0, 2.9, col, [FACE.shutter, FACE.home, FACE.blank, FACE.blank], 5.6, 2.9, seed + 7, brick); d.bit(x, 2.72, z + dz + 0.03, gw, 0.18, 0.06, [240, 238, 232]); for (const k of [-1, 1]) d.bit(x + k * (gw - 0.15), 1.4, z + dz + 0.03, 0.18, 1.4, 0.06, lum(col, 1)); gable(d, x, z, gw, dz, 2.9, 1.5, tile, col, false); }
  const q = side * W * 0.55; d.mass(cx + q, y1 + rise * 0.6 + 0.5, cz - D * 0.3, 0.42, rise * 0.6 + 0.9, 0.42, BRICKS[seed % 4]); d.mass(cx + q, y1 + rise * 1.2 + 1.45, cz - D * 0.3, 0.5, 0.08, 0.5, STONE); d.bit(cx + W + 0.06, base + 0.5, cz - D * 0.4, 0.06, 0.35, 0.22, STEEL);
}
function works(d: Draft, r: () => number, wall: RGB, seed: number) {
  const { hx, hz, h } = d.p, brick = r() < 0.86, col: RGB = brick ? BRICKS[seed % 4] : lum(wall, 0.82), t = h > 12 ? h * 0.72 : h - 1.6; d.ring(0, 0, hx, hz, 0, t, col, FACE.works, 3.6, Math.max(4.2, t / Math.max(1, Math.round(t / 5))), seed, brick); d.mass(0, t, 0, hx + 0.12, 0.2, hz + 0.12, lum(STONE, 0.8));
  const n = Math.max(1, Math.round(hx / 3.4)), w = (hx * 2) / n; if (seed % 3) { d.poly([[-hx, t + 0.1, hz], [hx, t + 0.1, hz], [hx, t + 0.1, -hz], [-hx, t + 0.1, -hz]], TAR); for (let i = 0; i < n; i++) { const a = -hx + i * w, b = a + w, y = t + 0.1, H = 1.9; d.poly([[a, y, hz], [a, y, -hz], [a, y + H, -hz], [a, y + H, hz]].reverse() as [number, number, number][], [126, 156, 170], SURF.glass); d.poly([[a, y + H, hz], [b, y, hz], [b, y, -hz], [a, y + H, -hz]], [116, 118, 120]); for (const s of [1, -1]) { const v: [number, number, number][] = [[a, y, s * hz], [b, y, s * hz], [a, y + H, s * hz]]; d.poly(v, col); d.poly([...v].reverse(), col); } } }
  else { d.roof(0, 0, hx, hz, t + 0.1, lum(col, 0.9)); d.plant(0, 0, hx, hz, t + 0.1, r, false); }
  const doors = Math.max(1, Math.floor(hx / 5)); for (let i = 0; i < doors; i++) { const x = (i - (doors - 1) / 2) * 6.2; for (let k = 0; k < 8; k++) d.bit(x, 0.25 + k * 0.46, hz + 0.06, 1.75, 0.22, 0.05, k % 2 ? [148, 152, 154] : [160, 164, 166]); for (const k of [-1, 1]) { d.bit(x + k * 1.9, 1.9, hz + 0.08, 0.14, 1.95, 0.1, DARK); d.bit(x + k * 2.15, 0.45, hz + 0.6, 0.12, 0.45, 0.12, [226, 184, 40]); } d.bit(x, 3.98, hz + 0.6, 2.2, 0.08, 0.7, DARK); }
  if (h > 12) for (let i = 0; i < 2; i++) { const q = d.at(-hx * 0.5 + i * hx * 0.45, -hz * 0.5); for (let k = 0; k < 4; k++) d.mass(-hx * 0.5 + i * hx * 0.45, t + ((h - t) * (k + 0.5)) / 4 + 0.6, -hz * 0.5, 0.75 - k * 0.07, (h - t) / 8 + 0.2, 0.75 - k * 0.07, k === 3 ? [70, 60, 56] : BRICKS[0]); void q; }
  for (let i = 0; i < 3; i++) d.pipe(hx + 0.22, 0, -hz * 0.6 + i * 0.5, 0.13, t - 0.5 - i * 0.6, i ? STEEL : [176, 96, 60], 8);
}
/** Draws the building named by an old model on the same plot. */
export function building(name: string, p: Plot, wall: RGB, near: Geo, far: Geo, walls: FacadeGeo) {
  const seed = Math.abs(Math.imul(Math.round(p.x * 3), 73856093) ^ Math.imul(Math.round(p.z * 3), 19349663)) % 9973, r = rng(seed + 1), d = new Draft(p, near, far, walls), was = [near.surf, near.wallSurf, far.surf, far.wallSurf]; near.surf = far.surf = 0;
  if (name.startsWith('sub/')) house(d, r, wall, seed); else if (name.startsWith('ind/')) works(d, r, wall, seed); else if (p.h > 23) tower(d, r, wall, seed); else midrise(d, r, wall, seed); [near.surf, near.wallSurf, far.surf, far.wallSurf] = was;
}
