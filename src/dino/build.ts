import type { Game } from '../game/game';
import type { RGB } from '../gfx/geo';
import { size } from '../gfx/models';
import { CELL } from '../world/layout';
import { fields, heightAt, rapierHeights, slopeAt, type Field } from '../world/terrain';
import { groundCells } from '../world/ground';
import { Statics } from '../world/statics';
import { BOARD } from '../gfx/facade';
import { size as span } from '../gfx/models';
import { GROUPS, RAPIER } from '../physics/physics';
import { clamp, dist2, fbm, noise, pick, rng, smooth } from '../core/math';
import { BREAKERS, CAVE, DDECKS, DINO, DPADS, EGGS, PEN, RIVER, TRACKS, VOLCANO, at, isleGround, lineDist } from './layout';

type C = [number, number, number];
const mix = (a: C, b: C, t: number): C => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Jungle floor, black volcanic rock, pale sand and brown tracks. */
export function isleColor(f: Field) {
  return (wx: number, wz: number, h: number, slope: number): C => {
    const x = wx - DINO.x, z = wz - DINO.z; let c = mix([0.26, 0.44, 0.2], [0.4, 0.54, 0.24], smooth(0.35, 0.65, fbm(x / 55, z / 55, 3))); const open = 1 - smooth(120, 210, dist2(x, z, 20, 160)); c = mix(c, [0.52, 0.6, 0.3], open * 0.7);
    c = mix(c, [0.9, 0.82, 0.62], 1 - smooth(1.8, 3.4, h + noise(x / 9, z / 9) * 1.2)); if (h < 0.5) c = mix(c, [0.5, 0.57, 0.45], smooth(0, -14, h)); const v = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
    c = mix(c, [0.24, 0.22, 0.23], Math.max(smooth(0.55, 0.9, slope), (1 - smooth(150, 235, v)) * smooth(30, 70, h + noise(x / 14, z / 14) * 16))); if (v < 34) c = mix(c, [1, 0.36, 0.08], 1 - smooth(16, 34, v)); const i = Math.round((wx - f.cx + f.half) / CELL), j = Math.round((wz - f.cz + f.half) / CELL), s = f.surface[j * f.grid + i];
    if (s === 2) c = [0.5, 0.38, 0.25]; else if (s === 1) c = [0.42, 0.42, 0.44]; for (const p of DPADS) if ((p.id === 'centre' || p.id === 'dock' || p.id === 'lab') && Math.abs(x - p.x) < p.hx - 2 && Math.abs(z - p.z) < p.hz - 2) c = [0.62, 0.6, 0.56]; const n = 0.92 + noise(x / 5, z / 5) * 0.16; return [clamp(c[0] * n, 0, 1), clamp(c[1] * n, 0, 1), clamp(c[2] * n, 0, 1)];
  };
}
/** Builds the island in small steps. Each `yield` is a safe place to pause until the next frame. */
export function* buildIsle(g: Game): Generator<null> {
  const n = DINO.grid, f: Field = { cx: DINO.x, cz: DINO.z, half: DINO.half, grid: n, heights: new Float32Array(n * n).fill(-46), surface: new Uint8Array(n * n) };
  for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) { const q = isleGround(i * CELL - DINO.half, j * CELL - DINO.half); f.heights[j * n + i] = q.h; f.surface[j * n + i] = q.s; } if (j % 3 === 2) yield null; }
  yield* g.map.drawIsle(); fields.push(f); yield null; const P = g.preset; g.phys.world.createCollider(RAPIER.ColliderDesc.heightfield(n - 1, n - 1, rapierHeights(f), { x: f.half * 2, y: 1, z: f.half * 2 }).setTranslation(f.cx, 0, f.cz).setCollisionGroups(GROUPS.static).setFriction(0.9)); yield null;
  for (const m of groundCells(g.scene, g.mats, P.ground, f, isleColor(f))) { if (m) g.addCells([m]); yield null; }
  const s = new Statics(g.phys); buildings(s); yield null; for (const _ of plants(s, P.trees)) yield null; for (const m of s.pieces(g.scene, g.mats, P.near)) { g.addCells([m], true); yield null; }
}
const GREY: RGB = [176, 178, 180], WOOD: RGB = [122, 88, 58], ROOF: RGB = [92, 64, 44], DARK: RGB = [52, 56, 62], AMBER: RGB = [240, 176, 52], RED: RGB = [196, 62, 48];
function buildings(s: Statics) {
  const H = (id: string) => DPADS.find((p) => p.id === id)!.h, W = (x: number, z: number) => at(x, z), box = (x: number, y: number, z: number, a: number, b: number, c: number, col: RGB, o: { yaw?: number; flag?: number; collide?: boolean; top?: RGB } = {}) => { const p = W(x, z); s.solid(p.x, y, p.z, a, b, c, col, o); };
  const model = (name: string, x: number, z: number, width: number, yaw = 0, o: { tint?: RGB; sink?: number; far?: 'none' | 'same' } = {}) => { const p = W(x, z), k = width / size(name)[0]; s.model(name, { x: p.x, y: heightAt(p.x, p.z) - (o.sink ?? 0), z: p.z, yaw, s: k }, { tint: o.tint, collide: true, far: o.far ?? 'same', shrink: 0.9 }); };
  const c = H('centre');
  // Visitor centre: a long timber hall with a glass front, thatched roof and two stone columns.
  box(250, c + 3, 38, 24, 3, 9, [214, 200, 172]); box(250, c + 3.1, 47.2, 15, 2.5, 0.15, [120, 160, 176], { flag: 254, collide: false }); for (const k of [-15, -7.5, 0, 7.5, 15]) box(250 + k, c + 3, 47.5, 0.35, 3, 0.35, WOOD, { collide: false }); for (let k = 0; k < 5; k++) box(250, c + 6.5 + k * 1.1, 40, 27 - k * 3.2, 0.6, 13 - k * 2.5, k % 2 ? ROOF : [112, 80, 54], { collide: k === 0 });
  for (const k of [-20, 20]) { box(250 + k, c + 4.5, 52, 1.1, 4.5, 1.1, [150, 142, 128]); box(250 + k, c + 9.6, 52, 0.5, 0.6, 0.5, AMBER, { collide: false }); } box(250, c + 0.12, 60, 5, 0.12, 9, [196, 186, 166], { collide: false }); model('nature/statue_head', 232, 66, 3.2, 0.4); model('nature/statue_head', 268, 66, 3.2, -0.4); box(214, c + 0.05, 40, 8, 0.05, 8, DARK, { collide: false }); for (const k of [-1, 1]) box(214 + k * 2, c + 0.12, 40, 0.5, 0.03, 3, AMBER, { collide: false }); box(214, c + 0.12, 40, 1.8, 0.03, 0.5, AMBER, { collide: false });
  s.board(W(250, 48).x, c + 5.2, W(250, 48).z, 0, 12, 1.1, BOARD.centre);
  // Great timber gate on the road from the dock.
  { const p = W(392, 81), gy = heightAt(p.x, p.z), yaw = Math.PI / 2 + 0.1, ux = Math.cos(yaw), uz = -Math.sin(yaw); for (const k of [-1, 1]) { const x = p.x + ux * k * 8.2, z = p.z + uz * k * 8.2; s.solid(x, gy + 5.5, z, 1.3, 6.5, 1.3, [112, 96, 78], { yaw }); s.solid(x, gy + 12.4, z, 1.7, 0.45, 1.7, [84, 66, 50], { yaw, collide: false }); for (const q of [0.5, 4, 7.5]) s.near(x, z).box(x, gy + q, z, 1.42, 0.2, 1.42, [70, 54, 42], { yaw }); s.both(x, z, (g) => { g.cyl(x, gy + 12.8, z, 0.5, 0.85, 0.7, [48, 46, 46], { seg: 8 }); g.cyl(x, gy + 13.4, z, 0.6, 0.02, 1.5, [255, 170, 60], { seg: 7 }); }); } s.solid(p.x, gy + 10.6, p.z, 8.6, 0.5, 0.7, [96, 74, 54], { yaw, collide: false }); s.board(p.x, gy + 8.7, p.z, yaw, 13, 2.1, BOARD.dino, true); }
  { const q = W(90, -70); s.board(q.x + 9, heightAt(q.x + 9, q.z) + 3, q.z, 0, 8, 0.9, BOARD.raptor, true); }
  // Fern house: a glass dome over tropical plants.
  { const p = W(330, 5), R = 19, gy = heightAt(p.x, p.z) - 0.5, r = rng(5), N = 16, M = 5, P3 = (i: number, j: number) => { const a = (i / N) * 6.2832, e = (j / M) * 1.5708; return { x: p.x + Math.cos(a) * Math.cos(e) * R, y: gy + 1.4 + Math.sin(e) * R * 0.72, z: p.z + Math.sin(a) * Math.cos(e) * R }; };
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = P3(i, j), b = P3(i + 1, j), d = P3(i, j + 1), e = P3(i + 1, j + 1); for (const [u, v] of j < M - 1 ? [[a, b], [a, d], [(i + j) % 2 ? a : b, (i + j) % 2 ? e : d]] : [[a, b], [a, d]]) { const L = Math.hypot(v.x - u.x, v.y - u.y, v.z - u.z), t = { x: (v.x - u.x) / L, y: (v.y - u.y) / L, z: (v.z - u.z) / L }, h = Math.hypot(t.x, t.z), k = h > 1e-4 ? Math.sin(Math.acos(t.y) / 2) / h : 0; s.both(p.x, p.z, (g) => g.cyl(u.x, u.y, u.z, 0.13, 0.13, L, [226, 230, 228], { seg: 5, caps: false, q: { x: t.z * k, y: 0, z: -t.x * k, w: Math.cos(Math.acos(t.y) / 2) } })); } }
    s.both(p.x, p.z, (g) => g.cyl(p.x, gy, p.z, R + 0.5, R + 0.3, 1.4, [150, 146, 138], { seg: N })); s.phys.cylinder(p.x, gy + 5, p.z, 6, R); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 3 + i * 1.5; s.model(i % 3 ? 'nature/tree_palmTall' : 'nature/tree_fat', { x: p.x + Math.cos(a) * d, y: gy + 1.4, z: p.z + Math.sin(a) * d, s: (i % 3 ? 7 : 6.5) / span('nature/tree_palmTall')[1] * (1 - d / 40) }); } for (let i = 0; i < 40; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 17; s.model('nature/plant_bushLarge', { x: p.x + Math.cos(a) * d, y: gy + 1.35, z: p.z + Math.sin(a) * d, s: 4 + r() * 2 }); } const b = p.z + R + 1.1; s.board(p.x, gy + 3.2, b, 0, 6, 0.8, BOARD.fern); for (const k of [-1, 1]) s.near(p.x, b).box(p.x + k * 2.9, gy + 1.5, b, 0.1, 1.6, 0.1, WOOD); }
  // Gate over the road to the pen.
  for (const k of [-1, 1]) box(196 + k * 6.6, c + 4.6, -12 - k * 4.6, 1, 5.4, 1, WOOD); box(196, c + 9.4, -12, 8.6, 0.9, 0.8, ROOF, { yaw: 0.61, collide: false }); 
  for (const d of DDECKS) { box(d.x, d.y - 0.3, d.z, d.hx, 0.3, d.hz, WOOD); const p = W(d.x, d.z); for (let k = -1; k <= 1; k += 0.5) s.both(p.x, p.z, (q) => q.cyl(p.x + (d.hx > d.hz ? k * d.hx * 0.95 : 0), -14, p.z + (d.hz >= d.hx ? k * d.hz * 0.95 : 0), 0.35, 0.35, 15, ROOF, { seg: 6 })); }
  model('ind/building-s', 464, 114, 13, Math.PI); model('ind/shipping-container-a', 446, 98, 2.6, 0.2, { tint: [255, 190, 90] }); model('ind/shipping-container-b', 441, 98, 2.6, 0.1); model('ind/detail-tank-large', 440, 112, 8);
  // Airstrip.
  const y = H('strip'); box(60, y + 0.02, 400, 190, 0.04, 13, [74, 76, 82], { collide: false }); for (let k = -170; k <= 170; k += 20) box(60 + k, y + 0.08, 400, 5, 0.02, 0.35, [236, 236, 230], { collide: false }); model('ind/building-s', 0, 424, 16, Math.PI, {}); model('nature/tent_detailedOpen', 34, 424, 7, 3);
  // Raptor pen: posts and live rails, open at the top.
  const e = H('pen'), px = 90, pz = -110, A = PEN.hx, B = PEN.hz; for (const [x, z, a, b] of [[px, pz - B, A, 0.12], [px, pz + B, A, 0.12], [px - A, pz, 0.12, B], [px + A, pz, 0.12, B]]) { const p = W(x, z); s.phys.box(p.x, e + 3, p.z, a, 3.4, b); for (const r of [1, 2.2, 3.4, 4.6, 5.8]) s.both(p.x, p.z, (q) => q.box(p.x, e + r, p.z, Math.max(a, 0.05), 0.05, Math.max(b, 0.05), DARK)); }
  for (let i = 0; i <= 8; i++) for (const z of [pz - B, pz + B]) { box(px - A + (i * A) / 4, e + 3.2, z, 0.28, 3.4, 0.28, GREY, { collide: false }); box(px - A + (i * A) / 4, e + 6.8, z, 0.18, 0.2, 0.18, AMBER, { collide: false }); } for (let i = 1; i < 7; i++) for (const x of [px - A, px + A]) { box(x, e + 3.2, pz - B + (i * B * 2) / 7, 0.28, 3.4, 0.28, GREY, { collide: false }); box(x, e + 6.8, pz - B + (i * B * 2) / 7, 0.18, 0.2, 0.18, AMBER, { collide: false }); }
  for (const b of BREAKERS) { const bx = b.x - DINO.x, bz = b.z - DINO.z, h = heightAt(b.x, b.z); box(bx, h + 0.9, bz, 0.6, 0.9, 0.35, RED); box(bx, h + 2, bz, 0.12, 0.25, 0.12, AMBER, { collide: false }); }
  model('ind/building-h', -60, -70, 20, 0); model('ind/building-c', -84, -62, 15, Math.PI / 2); model('ind/water-tower', -36, -78, 5); model('ind/detail-tank-large', -40, -48, 9, 0.3);
  // Old sector: the first park, swallowed by the jungle.
  const T: RGB = [150, 176, 132]; model('ind/building-a', -362, 40, 24, 0.25, { tint: T, sink: 1 }); model('ind/building-s', -318, 86, 18, -0.5, { tint: T, sink: 1.4 }); model('ind/chimney-medium', -372, 78, 4, 0, { tint: T }); for (const [x, z, a] of [[-330, 30, 0.8], [-344, 92, 2.1], [-306, 48, 1.2]]) model('ind/shipping-container-c', x, z, 2.6, a, { tint: T, sink: 0.4 }); model('nature/statue_columnDamaged', -300, 70, 2.4); model('nature/statue_ring', -350, 64, 6); model('nature/log_large', -322, 60, 7, 0.7);
  // Sea cave: a ring of rock with a lid, open to the south-east.
  const cy = heightAt(CAVE.x, CAVE.z); EGGS[EGGS.length - 1].y = cy + 2; for (let i = 0; i < 7; i++) { const a = 1.4 + i * 0.72, r = 15; s.model(i % 2 ? 'nature/rock_tallB' : 'nature/rock_tallA', { x: CAVE.x + Math.cos(a) * r, y: cy - 2, z: CAVE.z + Math.sin(a) * r, yaw: i * 1.7, s: 15 }, { far: 'same', collide: true, shrink: 0.75, tint: [120, 150, 150] }); } s.model('nature/rock_largeB', { x: CAVE.x, y: cy + 12, z: CAVE.z, s: [30, 14, 30] }, { far: 'same', collide: true, shrink: 0.8, tint: [120, 150, 150] });
}
const JUNGLE = ['nature/tree_palmTall', 'nature/tree_palmDetailedTall', 'nature/tree_oak_dark', 'nature/tree_fat', 'nature/tree_oak', 'nature/tree_detailed'];
function* plants(s: Statics, density: number): Generator<null> {
  const r = rng(77), clear = (x: number, z: number, m: number) => { for (const p of DPADS) if (Math.abs(x - p.x) < p.hx + m && Math.abs(z - p.z) < p.hz + m) return p.id === 'old' && r() < 0.25; for (const t of TRACKS) if (lineDist(x, z, t).d < 5 + m) return false; return lineDist(x, z, RIVER).d > 16; };
  for (let i = 0; i < 6200 * density; i++) {
    if (i % 40 === 39) yield null; const a = r() * 6.283, q = Math.sqrt(r()) * 560, x = Math.cos(a) * q, z = Math.sin(a) * q, p = at(x, z), h = heightAt(p.x, p.z); if (h < 2 || h > 92 || slopeAt(p.x, p.z) > 0.8) continue; const plain = 1 - smooth(110, 190, dist2(x, z, 20, 160)), k = r(), beach = h < 5; if (k > (beach ? 0.12 : 0.62 * (1 - plain * 0.94)) || !clear(x, z, 4)) continue; if (Math.abs(z - 400) < 70 && Math.abs(x - 60) < 330) continue; // clear flight path
    const name = beach ? pick(r, JUNGLE.slice(0, 2)) : pick(r, JUNGLE), sc = (beach ? 7 : 8.5) + r() * 5; s.model(name, { x: p.x, y: h - 0.2, z: p.z, yaw: r() * 6.28, s: sc }, { far: 'none', collide: 'trunk', tint: [200, 226, 190] });
  }
  for (let i = 0; i < 3000 * density; i++) {
    if (i % 60 === 59) yield null; const a = r() * 6.283, q = Math.sqrt(r()) * 555, x = Math.cos(a) * q, z = Math.sin(a) * q, p = at(x, z), h = heightAt(p.x, p.z); if (h < 2.4 || !clear(x, z, 1)) continue; const k = r(), v = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
    if (v < 230 ? k < 0.5 : k < 0.07) { const sc = 3 + r() * 6; s.model(pick(r, ['nature/rock_largeA', 'nature/rock_largeC', 'nature/rock_tallA', 'nature/rock_tallB']), { x: p.x, y: h - 0.4, z: p.z, yaw: r() * 6, s: sc }, { far: 'none', collide: true, shrink: 0.7, tint: v < 230 ? [140, 134, 134] : undefined }); }
    else if (v > 190) for (let c = 0; c < 2; c++) s.model(k < 0.6 ? pick(r, ['nature/plant_bushLarge', 'nature/plant_bushDetailed']) : pick(r, ['nature/grass_large', 'nature/grass', 'nature/flower_redA', 'nature/flower_yellowA']), { x: p.x + c * 2.2, y: heightAt(p.x + c * 2.2, p.z), z: p.z, yaw: r() * 6, s: 5 + r() * 4 }, { far: 'none', tint: [190, 220, 170] });
  }
}
