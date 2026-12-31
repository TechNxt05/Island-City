import { hex, type RGB } from '../gfx/geo';
import { size } from '../gfx/models';
import { BOARD, FACE } from '../gfx/facade';
import { SURF } from '../gfx/surface';
import { pick, rng } from '../core/math';
import { BLOCKS, CITY_X, CITY_Z, IND_X, IND_Z, SUB_X, SUB_Z, isDowntown } from './layout';
import { halo, meridian, skyline, twist } from './towers';
import type { Statics } from './statics';
import { courtyard, dressWorkshop } from './modern';
import { BEACON, OLD_TOWN, inNeonRow, inOldTown } from './quarters';

const SHOPS = 'abcdefghijkn'.split('').map((c) => `com/building-${c}`);
const TOWERS = ['com/building-l', 'com/building-m', 'com/building-n', ...'abcde'.split('').map((c) => `com/building-skyscraper-${c}`)];
const HOUSES = 'abcdefghijklmnopqrstu'.split('').map((c) => `sub/building-type-${c}`);
const PLANTS = 'abcdefghlmnpqrst'.split('').map((c) => `ind/building-${c}`);
const WALLS = ['#f6f3ec', '#efe4d2', '#e2e8ea', '#ecd9cb', '#dfe5d8', '#f1e8c8', '#e6dbe4', '#dbe2ec', '#f3dfd6', '#ffffff', '#c98f74', '#b9c4cf'].map(hex);
const PAVE: RGB = [176, 176, 182], KERB: RGB = [150, 150, 156], LAWN: RGB = [112, 168, 88], DARK: RGB = [70, 72, 82], TAR: RGB = [82, 84, 92];
export const SLAB = 0.15;
/** Towers with a design of their own, by block. */
const LANDMARK: Record<string, (s: Statics, x: number, z: number, y: number) => void> = { '2,1': meridian, '1,2': twist, '3,2': halo, '2,3': skyline };

/** Side index: 0 south (+z), 1 east (+x), 2 north (-z), 3 west (-x). Models face +z at yaw 0. */
const SIDE = [{ yaw: 0, nx: 0, nz: 1 }, { yaw: Math.PI / 2, nx: 1, nz: 0 }, { yaw: Math.PI, nx: 0, nz: -1 }, { yaw: -Math.PI / 2, nx: -1, nz: 0 }];

export interface Lamp { x: number; z: number; y: number }
export const lamps: Lamp[] = [];
export interface Parking { x: number; z: number; yaw: number; zone: 'city' | 'suburb' | 'industrial' }
export const parking: Parking[] = [];

function slab(s: Statics, cx: number, cz: number, hx: number, hz: number, h: number, inner: RGB, walk = 5) {
  s.phys.box(cx, h + SLAB - 0.5, cz, hx, 0.5, hz);
  const y = h + SLAB, step = 27; // small tiles so each lands in its own cell
  for (let x = cx - hx; x < cx + hx - 0.1; x += step) for (let z = cz - hz; z < cz + hz - 0.1; z += step) {
    const x1 = Math.min(cx + hx, x + step), z1 = Math.min(cz + hz, z + step), mx = (x + x1) / 2, mz = (z + z1) / 2;
    s.both(mx, mz, (g) => { g.surf = SURF.paving; g.quad({ x, y, z: z1 }, { x: x1, y, z: z1 }, { x: x1, y, z }, { x, y, z }, PAVE); g.surf = 0; });
  }
  for (const [x, z, a, b] of [[cx, cz + hz, hx, 0.15], [cx, cz - hz, hx, 0.15], [cx + hx, cz, 0.15, hz], [cx - hx, cz, 0.15, hz]]) { const g = s.near(x, z); g.surf = SURF.kerb; g.box(x, y - 0.1, z, a, 0.12, b, KERB); g.surf = 0; }
  if (inner !== PAVE) s.both(cx, cz, (g) => { const a = hx - walk, b = hz - walk, Y = y + 0.03; g.quad({ x: cx - a, y: Y, z: cz + b }, { x: cx + a, y: Y, z: cz + b }, { x: cx + a, y: Y, z: cz - b }, { x: cx - a, y: Y, z: cz - b }, inner); });
}
function lamp(s: Statics, x: number, z: number, y: number, nx: number, nz: number) {
  if (inOldTown(x, z)) return oldLamp(s, x, z, y, nx, nz);
  const g = s.near(x, z); g.cyl(x, y, z, 0.11, 0.07, 6.6, DARK, { seg: 6 }); g.box(x + nx * 1.1, y + 6.6, z + nz * 1.1, Math.abs(nx) * 1.2 + 0.09, 0.07, Math.abs(nz) * 1.2 + 0.09, DARK); g.box(x + nx * 2, y + 6.5, z + nz * 2, 0.3, 0.06, 0.3, [255, 244, 214]);
  s.phys.cylinder(x, y + 1.5, z, 1.5, 0.14); lamps.push({ x: x + nx * 2, z: z + nz * 2, y: y + 6.4 });
}
/** Kaleido Row has lanterns where other streets have trees. */
const bare = { model() {} } as unknown as Statics;
/** A cast iron post with two lanterns. */
function oldLamp(s: Statics, x: number, z: number, y: number, nx: number, nz: number) {
  const g = s.near(x, z), I: RGB = [28, 40, 38]; g.cyl(x, y, z, 0.26, 0.2, 0.5, I, { seg: 8 }); g.cyl(x, y + 0.5, z, 0.13, 0.07, 3.6, I, { seg: 8 }); g.ball(x, y + 1.3, z, 0.15, 0.1, 0.15, I, { seg: 8 }); g.ball(x, y + 4.1, z, 0.13, 0.13, 0.13, I, { seg: 8 }); g.box(x, y + 4.15, z, Math.abs(nx) * 0.85 + 0.035, 0.035, Math.abs(nz) * 0.85 + 0.035, I); g.cyl(x, y + 4.1, z, 0.05, 0.02, 1.3, I, { seg: 6 });
  for (const k of [-1, 1]) { const a = x + nx * 0.85 * k, b = z + nz * 0.85 * k; g.cyl(a, y + 4.1, b, 0.13, 0.22, 0.5, [255, 236, 190], { seg: 6, flag: 252 }); g.cyl(a, y + 4.6, b, 0.27, 0.05, 0.24, I, { seg: 6 }); g.cyl(a, y + 4.02, b, 0.06, 0.14, 0.08, I, { seg: 6 }); }
  s.phys.cylinder(x, y + 1.5, z, 1.5, 0.2); lamps.push({ x: x + nx * 0.6, z: z + nz * 0.6, y: y + 4.4 });
}
/** Café tables under parasols and flower tubs along Auberon Avenue. */
export function buildAvenue(s: Statics) {
  const Y = 6 + SLAB, z = OLD_TOWN.street;
  const r = rng(63), IRON: RGB = [30, 34, 36], SUN: RGB[] = [[156, 36, 46], [240, 232, 214], [32, 82, 68]];
  for (const side of [-1, 1]) for (let x = OLD_TOWN.x0 + 24; x < OLD_TOWN.x1 - 20; x += 7.4) { if (Math.abs(x + 180) < 14 || (side > 0 && x > -180) || r() < 0.18) continue; const q = z + side * 10.1, g = s.near(x, q);
    if (r() < 0.62) { g.cyl(x, Y, q, 0.24, 0.2, 0.04, IRON, { seg: 8 }); g.cyl(x, Y, q, 0.03, 0.03, 0.72, IRON, { seg: 6 }); g.cyl(x, Y + 0.72, q, 0.36, 0.36, 0.035, [236, 232, 224], { seg: 14 }); s.phys.cylinder(x, Y + 0.4, q, 0.4, 0.36); for (const k of [-1, 1]) { const c = x + k * 0.68; g.cyl(c, Y + 0.44, q, 0.21, 0.21, 0.04, [170, 122, 78], { seg: 10 }); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.box(c + a * 0.14, Y + 0.22, q + b * 0.14, 0.014, 0.22, 0.014, IRON); g.box(c + k * 0.2, Y + 0.72, q, 0.015, 0.27, 0.18, [170, 122, 78]); } const p = SUN[Math.floor(r() * 3)]; g.cyl(x, Y + 0.75, q, 0.025, 0.025, 1.75, [230, 226, 216], { seg: 6 }); g.cyl(x, Y + 2.12, q, 1.3, 0.05, 0.5, p, { seg: 8 }); g.cyl(x, Y + 0.76, q, 0.06, 0.04, 0.14, [214, 70, 84], { seg: 6 }); }
    else { g.cyl(x, Y, q, 0.3, 0.4, 0.55, [176, 104, 72], { seg: 12 }); s.phys.cylinder(x, Y + 0.4, q, 0.4, 0.4); for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = r() * 0.36, c = 0.08 + r() * 0.07; g.ball(x + Math.cos(a) * d, Y + 0.6 + r() * 0.35, q + Math.sin(a) * d, c, c, c, i % 2 ? ([[222, 56, 84], [246, 150, 176], [250, 244, 236]] as RGB[])[i % 3] : [66, 120, 58], { seg: 5 }); } }
  }
}
/** Bins, hydrants, post boxes, meters, planters, a bus shelter and drains along one side of a block. */
function furniture(s: Statics, cx: number, cz: number, y: number, k: number, r: () => number, busy: boolean) {
  const S = SIDE[k], put = (a: number, o: number) => ({ x: cx + S.nx * o + (k % 2 ? 0 : a), z: cz + S.nz * o + (k % 2 ? a : 0) }), solid = (x: number, z: number, h: number, q: number) => s.phys.cylinder(x, y + h / 2, z, h / 2, q);
  for (const a of [-40, -17, 6, 29]) { if (r() < 0.25) continue; const p = put(a + r() * 3, 52.6), g = s.near(p.x, p.z), t = r();
    if (t < 0.3) { g.cyl(p.x, y, p.z, 0.27, 0.31, 0.95, [44, 62, 54], { seg: 12 }); g.cyl(p.x, y + 0.95, p.z, 0.34, 0.2, 0.14, [34, 48, 42], { seg: 12 }); solid(p.x, p.z, 1, 0.3); }
    else if (t < 0.48) { const c: RGB = [186, 42, 34]; g.cyl(p.x, y, p.z, 0.17, 0.17, 0.08, c, { seg: 10 }); g.cyl(p.x, y + 0.08, p.z, 0.12, 0.12, 0.55, c, { seg: 10 }); g.ball(p.x, y + 0.65, p.z, 0.14, 0.13, 0.14, c, { seg: 10 }); g.box(p.x, y + 0.45, p.z, 0.22, 0.06, 0.06, c); g.box(p.x, y + 0.45, p.z, 0.06, 0.06, 0.2, c); solid(p.x, p.z, 0.8, 0.18); }
    else if (t < 0.62) { g.box(p.x, y + 0.75, p.z, 0.32, 0.55, 0.3, [32, 72, 128], { yaw: S.yaw }); g.ball(p.x, y + 1.28, p.z, 0.32, 0.18, 0.3, [32, 72, 128], { seg: 10 }); g.box(p.x + S.nx * -0.3, y + 1.12, p.z + S.nz * -0.3, 0.2, 0.04, 0.03, [18, 20, 24], { yaw: S.yaw }); for (const q of [-0.22, 0.22]) g.box(p.x + (k % 2 ? 0 : q), y + 0.1, p.z + (k % 2 ? q : 0), 0.04, 0.12, 0.04, DARK); solid(p.x, p.z, 1.3, 0.34); }
    else if (t < 0.8) { for (const d of [0, 6]) { const m = put(a + d, 53.2); g.cyl(m.x, y, m.z, 0.04, 0.04, 1.15, DARK, { seg: 6 }); g.box(m.x, y + 1.28, m.z, 0.1, 0.17, 0.08, [120, 124, 130], { yaw: S.yaw }); g.ball(m.x, y + 1.45, m.z, 0.1, 0.09, 0.08, [120, 124, 130], { seg: 8 }); } }
    else { g.box(p.x, y + 0.3, p.z, 0.95, 0.3, 0.42, [148, 142, 134], { yaw: S.yaw, taper: 1.06, top: [70, 54, 40] }); for (const q of [-0.55, 0, 0.55]) s.model(r() < 0.6 ? 'nature/flower_redA' : 'nature/flower_yellowA', { x: p.x + (k % 2 ? 0 : q), y: y + 0.55, z: p.z + (k % 2 ? q : 0), s: 2 }, { far: 'none' }); s.phys.box(p.x, y + 0.3, p.z, k % 2 ? 0.45 : 1, 0.3, k % 2 ? 1 : 0.45); }
  }
  for (const a of [-48, 48]) { const p = put(a, 54.35), g = s.near(p.x, p.z); g.box(p.x, y - 0.12, p.z, k % 2 ? 0.2 : 0.5, 0.012, k % 2 ? 0.5 : 0.2, [40, 40, 42]); }
  if (busy) { // bus shelter
    const p = put(-28, 51.9), g = s.near(p.x, p.z), at = (a: number, o: number) => put(-28 + a, 51.9 + o), C: RGB = [58, 62, 68]; for (const a of [-1.9, 1.9]) for (const o of [-0.65, 0.55]) { const q = at(a, o); g.box(q.x, y + 1.2, q.z, 0.05, 1.2, 0.05, C); } g.box(p.x, y + 2.45, p.z, k % 2 ? 0.85 : 2.2, 0.06, k % 2 ? 2.2 : 0.85, C); const b = at(0, -0.65); g.box(b.x, y + 1.25, b.z, k % 2 ? 0.02 : 1.85, 0.95, k % 2 ? 1.85 : 0.02, [150, 176, 186], { flag: 254 }); const n = at(0.2, -0.35); g.box(n.x, y + 0.48, n.z, k % 2 ? 0.2 : 1.3, 0.04, k % 2 ? 1.3 : 0.2, [140, 96, 60]); const e = at(-1.9, -0.05); g.box(e.x, y + 1.25, e.z, k % 2 ? 0.5 : 0.05, 0.8, k % 2 ? 0.05 : 0.5, [214, 96, 52]); s.phys.box(b.x, y + 1.2, b.z, k % 2 ? 0.08 : 2, 1.2, k % 2 ? 2 : 0.08);
  }
}
function bench(s: Statics, x: number, z: number, y: number, yaw: number) { const g = s.near(x, z); g.box(x, y + 0.45, z, 0.9, 0.05, 0.25, [150, 104, 66], { yaw }); g.box(x - Math.sin(yaw) * 0.25, y + 0.8, z - Math.cos(yaw) * 0.25, 0.9, 0.22, 0.04, [150, 104, 66], { yaw }); g.box(x, y + 0.22, z, 0.75, 0.22, 0.18, DARK, { yaw }); }

/** Lines buildings along the four sides of a block. */
function perimeter(s: Statics, cx: number, cz: number, hx: number, hz: number, y: number, r: () => number, names: string[], scale: (n: string) => number, walk: number, skip: number[] = [], gap = 1.2) {
  for (let k = 0; k < 4; k++) {
    if (skip.includes(k)) continue;
    const S = SIDE[k], along = k % 2 ? hz : hx, out = k % 2 ? hx : hz, corner = k % 2 ? 21 : 0;
    let t = -along + walk + corner; const end = along - walk - corner;
    while (t < end - 7) {
      let n = pick(r, names), sc = scale(n), [w, , d] = size(n).map((v) => v * sc);
      for (let tries = 0; tries < 6 && (t + w > end || d > 24); tries++) { n = pick(r, names); sc = scale(n); [w, , d] = size(n).map((v) => v * sc); }
      if (t + w > end + 1) break;
      const a = t + w / 2, o = out - walk - d / 2 - 0.4, x = cx + S.nx * o + (k % 2 ? 0 : a), z = cz + S.nz * o + (k % 2 ? a : 0);
      s.model(n, { x, y, z, yaw: S.yaw, s: sc }, { wall: pick(r, WALLS), collide: true });
      t += w + gap + r() * 1.5;
    }
  }
}

export function buildCity(s: Statics) {
  const r = rng(77), H = 6, Y = H + SLAB;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
    const cx = (CITY_X[i] + CITY_X[i + 1]) / 2, cz = (CITY_Z[j] + CITY_Z[j + 1]) / 2, kind = BLOCKS[`${i},${j}`], hx = 54, hz = 54, W = 5;
    slab(s, cx, cz, hx, hz, H, kind === 'park' ? LAWN : kind === 'parking' ? TAR : PAVE, W);
    // Street furniture along the kerb.
    for (let k = 0; k < 4; k++) { const S = SIDE[k]; for (const a of [-36, 0, 36]) { const x = cx + S.nx * 52.8 + (k % 2 ? 0 : a), z = cz + S.nz * 52.8 + (k % 2 ? a : 0); lamp(s, x, z, Y, S.nx, S.nz); }
      furniture(s, cx, cz, Y, k, rng(i * 97 + j * 31 + k * 7 + 5), (i + j * 2 + k) % 5 === 0);
      for (const a of [-45, -24, -12, 12, 24, 45]) { const x = cx + S.nx * 52 + (k % 2 ? 0 : a), z = cz + S.nz * 52 + (k % 2 ? a : 0); if (r() < 0.62) (inNeonRow(x, z) || (Math.abs(x - BEACON.x) < 74 && Math.abs(z - BEACON.z) < 74 && Math.min(Math.abs(x - BEACON.x), Math.abs(z - BEACON.z)) < 20) ? bare : s).model(pick(r, ['nature/tree_default', 'nature/tree_oak', 'nature/tree_detailed']), { x, y: Y, z, yaw: r() * 6, s: 3.4 + r() * 1.2 }, { far: 'none', collide: 'trunk' }); }
      for (const a of [-30, 18, 30]) if (r() < 0.55) parking.push({ x: cx + S.nx * 55.2 + (k % 2 ? 0 : a), z: cz + S.nz * 55.2 + (k % 2 ? a : 0), yaw: k % 2 ? (S.nx > 0 ? 0 : Math.PI) : S.nz > 0 ? -Math.PI / 2 : Math.PI / 2, zone: 'city' });
    }
    if (kind === 'park') { park(s, cx, cz, Y, r); continue; }
    if (kind === 'parking') { lot(s, cx, cz, Y); continue; }
    if (kind === 'police' || kind === 'hospital') { civic(s, cx, cz, Y, kind); perimeter(s, cx, cz, hx, hz, Y, r, SHOPS, () => 11, W, [2]); courtyard(s, cx, cz, Y, [0, 0], [{ x: cx, z: cz - 34, ex: 27, ez: 14 }]); continue; }
    if (kind === 'garage' || kind === 'dealer') { workshop(s, cx, cz, Y, kind); perimeter(s, cx, cz, hx, hz, Y, r, SHOPS, () => 11, W, [2]); courtyard(s, cx, cz, Y, [0, 0], [{ x: cx, z: cz - 38, ex: kind === 'garage' ? 16 : 25, ez: 19 }]); continue; }
    const down = isDowntown(i, j);
    perimeter(s, cx, cz, hx, hz, Y, r, down ? [...TOWERS, ...TOWERS, ...SHOPS] : SHOPS, (n) => (/skyscraper/.test(n) ? 13.5 : 11), W);
    if (down) { const name = pick(r, TOWERS.slice(3)), wall = pick(r, WALLS), own = LANDMARK[`${i},${j}`]; if (own) own(s, cx, cz, Y); else s.model(name, { x: cx, y: Y, z: cz, yaw: 0, s: 15 }, { wall, collide: true }); }
    else yard(s, cx, cz, Y, r); courtyard(s, cx, cz, Y, down ? [21, 21] : [19, 15]);
  }

  // Suburb: lawns, houses on both sides of each street.
  const SY = 9;
  for (let i = 0; i < SUB_X.length - 1; i++) {
    const cx = (SUB_X[i] + SUB_X[i + 1]) / 2, cz = (SUB_Z[0] + SUB_Z[1]) / 2;
    slab(s, cx, cz, 54, 54, SY, LAWN, 3);
    houses(s, cx, cz, 54, 54, SY + SLAB, r, [0, 1, 2, 3], i === 0);
    for (let k = 0; k < 4; k++) lamp(s, cx + SIDE[k].nx * 53 + (k % 2 ? 0 : 20), cz + SIDE[k].nz * 53 + (k % 2 ? 20 : 0), SY + SLAB, SIDE[k].nx, SIDE[k].nz);
  }
  for (let i = 0; i < SUB_X.length - 1; i++) { const cx = (SUB_X[i] + SUB_X[i + 1]) / 2; for (const a of [-34, -8, 18]) house(s, cx + a, SUB_Z[1] - 18, SY, 0, r); }

  // Industrial yards.
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const cx = (IND_X[i] + IND_X[i + 1]) / 2, cz = (IND_Z[j] + IND_Z[j + 1]) / 2, hx = 63, hz = 58;
    slab(s, cx, cz, hx, hz, 4, [140, 140, 146], 3);
    perimeter(s, cx, cz, hx, hz, 4 + SLAB, r, PLANTS, () => 11.5, 8, i === 0 && j === 0 ? [1] : [], 3);
    for (let k = 0; k < 9; k++) stack(s, cx - 16 + (k % 3) * 14, cz - 10 + Math.floor(k / 3) * 11, 4 + SLAB, r);
    for (const [a, b] of [[-61, -30], [61, 30], [-61, 34], [61, -34]]) lamp(s, cx + a, cz + b, 4 + SLAB, Math.sign(a), 0);
    for (const a of [-30, 0, 30]) parking.push({ x: cx + 58, z: cz + a, yaw: 0, zone: 'industrial' });
  }
  s.model('ind/chimney-large', { x: 806, y: 4, z: 240, s: 15 }, { far: 'same', collide: true }); s.model('ind/chimney-large', { x: 806, y: 4, z: 262, s: 13 }, { far: 'same', collide: true });
  s.model('ind/detail-tank-large', { x: 806, y: 4, z: 420, s: 13 }, { collide: true }); s.model('ind/water-tower', { x: 484, y: 4, z: 400, s: 11 }, { far: 'same', collide: true });
}
/** Fills the middle of a block: a small car park, bins and trees. */
function yard(s: Statics, cx: number, cz: number, y: number, r: () => number) {
  s.both(cx, cz, (g) => g.box(cx, y + 0.03, cz, 17, 0.02, 13, TAR)); for (let k = -2; k <= 2; k++) for (const z of [-10, 10]) s.near(cx, cz).box(cx + k * 6, y + 0.06, cz + z, 0.08, 0.01, 2.8, [225, 225, 225]);
  for (let k = 0; k < 2; k++) if (r() < 0.7) parking.push({ x: cx - 9 + k * 12, z: cz + 9.5, yaw: 0, zone: 'city' });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.28 + r(), x = cx + Math.cos(a) * 21, z = cz + Math.sin(a) * 18; s.model(pick(r, ['nature/tree_oak', 'nature/tree_default', 'nature/tree_fat']), { x, y, z, yaw: a, s: 4 + r() * 2 }, { far: 'none', collide: 'trunk' }); }
}
export function stack(s: Statics, x: number, z: number, y: number, r: () => number) {
  const n = 1 + Math.floor(r() * 3); for (let q = 0; q < n; q++) s.model(pick(r, ['ind/shipping-container-a', 'ind/shipping-container-b', 'ind/shipping-container-c']), { x, y: y + q * 2.62, z, yaw: Math.PI / 2, s: 7.5 }, { tint: pick(r, ['#ffffff', '#ffd9b0', '#c8e6ff', '#d8ffd0'].map(hex)), collide: true, farColor: ([[190, 88, 56], [58, 122, 96], [74, 96, 150], [178, 150, 84]] as RGB[])[Math.abs(Math.round(x * 3 + z * 5 + q * 7)) % 4] });
}
function house(s: Statics, x: number, z: number, y: number, yaw: number, r: () => number, name = pick(r, HOUSES)) {
  s.model(name, { x, y, z, yaw, s: 9.5 }, { wall: pick(r, WALLS), collide: true, farColor: [98, 178, 128] });
}
function houses(s: Statics, cx: number, cz: number, hx: number, hz: number, y: number, r: () => number, sides: number[], home: boolean) {
  for (const k of sides) {
    const S = SIDE[k], spots = k % 2 ? [-14, 12] : [-38, -13, 13, 38], out = (k % 2 ? hx : hz) - 13;
    for (const a of spots) {
      const x = cx + S.nx * out + (k % 2 ? 0 : a), z = cz + S.nz * out + (k % 2 ? a : 0), mine = home && k === 0 && a === -13;
      house(s, x, z, y, S.yaw, r, mine ? 'sub/building-type-n' : undefined);
      const dx = x + S.nx * 10 + (k % 2 ? 0 : 7), dz = z + S.nz * 10 + (k % 2 ? 7 : 0);
      s.near(dx, dz).box(dx, y + 0.04, dz, k % 2 ? 4 : 1.7, 0.03, k % 2 ? 1.7 : 4, [168, 164, 158]);
      if (r() < 0.6) parking.push({ x: dx, z: dz, yaw: S.yaw, zone: 'suburb' });
      if (r() < 0.8) s.model(pick(r, ['nature/tree_oak', 'nature/tree_fat', 'nature/tree_detailed', 'nature/tree_default']), { x: x - S.nx * 14 + r() * 5, y, z: z - S.nz * 14 + r() * 5, yaw: r() * 6, s: 4.5 + r() * 2 }, { far: 'none', collide: 'trunk' });
      s.model('nature/plant_bushDetailed', { x: x + S.nx * 8 - (k % 2 ? 0 : 5), y, z: z + S.nz * 8 - (k % 2 ? 5 : 0), s: 3.5 }, { far: 'none' });
    }
  }
}
function park(s: Statics, cx: number, cz: number, y: number, r: () => number) {
  const g = s.near(cx, cz); for (const [a, b] of [[44, 2], [2, 44]]) s.both(cx, cz, (q) => q.box(cx, y + 0.05, cz, a, 0.03, b, [205, 190, 158]));
  s.both(cx, cz, (q) => q.cyl(cx, y, cz, 9, 9, 0.5, [190, 190, 196], { seg: 20 })); g.cyl(cx, y + 0.5, cz, 8.2, 8.2, 0.04, [84, 160, 196], { seg: 20 }); s.phys.cylinder(cx, y + 0.3, cz, 0.3, 9);
  s.model('nature/statue_obelisk', { x: cx, y: y + 0.5, z: cz, s: 9 }, { far: 'same', collide: true });
  for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = 15 + r() * 30, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (Math.abs(x - cx) < 4 || Math.abs(z - cz) < 4) continue; if (i < 30) s.model(pick(r, ['nature/tree_oak', 'nature/tree_detailed', 'nature/tree_fat', 'nature/tree_default']), { x, y, z, yaw: a, s: 4.5 + r() * 2.5 }, { far: 'none', collide: 'trunk' }); else s.model(pick(r, ['nature/flower_redA', 'nature/flower_yellowA', 'nature/flower_purpleA']), { x, y, z, s: 4 }, { far: 'none' }); }
  for (const [a, b, w] of [[14, 4, Math.PI], [-14, 4, Math.PI], [14, -4, 0], [-14, -4, 0], [30, 4, Math.PI], [-30, -4, 0]]) bench(s, cx + a, cz + b, y, w);
}
function lot(s: Statics, cx: number, cz: number, y: number) {
  for (const z of [-34, -8, 8, 34]) for (let x = -42; x <= 42; x += 6) { const g = s.near(cx + x, cz + z); g.box(cx + x, y + 0.05, cz + z, 0.08, 0.02, 3, [225, 225, 225]); if (x < 42 && (x * 7 + z) % 4 === 0) parking.push({ x: cx + x + 3, z: cz + z, yaw: z > 0 ? 0 : Math.PI, zone: 'city' }); }
}
function civic(s: Statics, cx: number, cz: number, y: number, kind: 'police' | 'hospital') {
  // North side of the block, facing the street at -z.
  const z = cz - 34, pol = kind === 'police', main: RGB = pol ? [198, 208, 226] : [244, 246, 248], trim: RGB = pol ? [44, 72, 140] : [214, 62, 62];
  s.solid(cx, y + 6.5, z, 26, 6.5, 11, main, { top: [96, 98, 110] }); s.solid(cx, y + 13.6, z, 26.4, 0.6, 11.4, trim, { collide: false });
  const g = s.near(cx, z); s.faces(cx, z, 26.04, 11.04, y, y + 4, main, [FACE.lobby, FACE.masonry, FACE.lobby, FACE.masonry], 4.4, 4, pol ? 41 : 44); s.faces(cx, z, 26.04, 11.04, y + 4, y + 13, main, pol ? [FACE.masonry, FACE.masonry, FACE.masonry, FACE.masonry] : [FACE.ribbon, FACE.ribbon, FACE.ribbon, FACE.ribbon], 3, 4.5, pol ? 61 : 65);
  g.box(cx, y + 1.7, z - 11.1, 3, 1.7, 0.15, [90, 140, 200], { flag: 254 }); s.solid(cx, y + 3.8, z - 13, 5, 0.25, 2.4, trim, { collide: false });
  s.board(cx, y + 4.9, z - 15.3, Math.PI, 11, 0.95, pol ? BOARD.police : BOARD.hospital); if (pol) { g.cyl(cx + 20, y + 14, z, 0.1, 0.05, 9, DARK); for (const a of [-20, -14, 14, 20]) parking.push({ x: cx + a, z: cz - 50.5, yaw: Math.PI / 2, zone: 'city' }); }
  else { s.both(cx, z, (q) => { q.box(cx, y + 17, z - 9, 1, 3, 0.4, trim); q.box(cx, y + 17, z - 9, 3, 1, 0.4, trim); }); s.near(cx, z).cyl(cx + 16, y + 14.2, z, 7, 7, 0.12, [90, 92, 104], { seg: 18 }); }
}
function workshop(s: Statics, cx: number, cz: number, y: number, kind: 'garage' | 'dealer') {
  const z = cz - 32, col: RGB = kind === 'garage' ? [232, 142, 62] : [66, 122, 196], w = kind === 'garage' ? 13 : 22;
  s.solid(cx, y + 3.4, z + 8.6, w, 3.4, 0.4, [226, 226, 230]); for (const a of [-1, 1]) s.solid(cx + a * w, y + 3.4, z, 0.4, 3.4, 9, [226, 226, 230]);
  s.solid(cx, y + 7.1, z, w + 0.6, 0.4, 9.6, [84, 86, 98], { top: [84, 86, 98] }); s.solid(cx, y + 6.2, z - 9.2, w + 0.6, 1, 0.4, col, { collide: false });
  s.near(cx, z).box(cx, y + 0.06, z, w, 0.03, 8.8, kind === 'garage' ? [104, 106, 114] : [214, 214, 220]);
  dressWorkshop(s, cx, z, y, w, kind === 'dealer'); s.board(cx, y + 6.2, z - 9.7, Math.PI, 14, 1.15, kind === 'garage' ? BOARD.works : BOARD.motors); if (kind === 'dealer') for (const a of [-14, 0, 14]) s.near(cx, z).cyl(cx + a, y + 0.06, z + 1, 3.4, 3.4, 0.16, [160, 162, 172], { seg: 18 });
  else { s.model('car/box', { x: cx + 10, y, z: z + 6, s: 1.6 }, { far: 'none' }); s.model('car/box', { x: cx + 8, y, z: z + 7, s: 1.6, yaw: 0.5 }, { far: 'none' }); }
}
