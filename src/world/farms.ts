import type { Geo, RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import { pick, rng } from '../core/math';
import { parking } from './city';
import { country, inPlot, type Barn, type Cottage, type Parcel, type Plot } from './country';
import type { Statics } from './statics';
import { heightAt } from './terrain';
import { part, size } from '../gfx/models';
import { DOORSTEPS, doorstep } from './doorsteps';

const HOUSES = 'abcdefghijklmnopqrstu'.split('').map((c) => `sub/building-type-${c}`);
const WALLS: RGB[] = [[244, 238, 226], [236, 214, 186], [214, 226, 224], [240, 206, 190], [250, 248, 242], [226, 222, 200], [206, 214, 226], [232, 196, 160]];
const HEDGE: RGB[] = [[62, 96, 44], [72, 104, 48], [56, 88, 46]], STONE: RGB = [172, 164, 152], GRAVEL: RGB = [178, 168, 150];
/** Two shades of each crop, in stripes. */
const TONE: Record<Parcel['crop'], [RGB, RGB]> = { wheat: [[206, 172, 92], [190, 154, 78]], corn: [[92, 128, 52], [74, 108, 46]], lavender: [[138, 118, 158], [112, 122, 82]], rape: [[214, 188, 52], [196, 174, 50]], plough: [[128, 96, 70], [106, 78, 56]], pasture: [[116, 146, 72], [108, 138, 68]], orchard: [[112, 138, 70], [102, 128, 64]], vines: [[142, 124, 88], [92, 118, 54]] };

/** A strip of a plot laid over the ground, `u0..u1` wide and running along v. */
function strip(s: Statics, p: Plot, u0: number, u1: number, v0: number, v1: number, lift: number, col: RGB, surf: number = SURF.plain) {
  const n = Math.max(1, Math.ceil((v1 - v0) / 7)), P = (u: number, v: number, up: number) => { const q = inPlot(p, u, v); return { x: q.x, y: heightAt(q.x, q.z) + up, z: q.z }; };
  for (let i = 0; i < n; i++) { const a = v0 + ((v1 - v0) * i) / n, b = v0 + ((v1 - v0) * (i + 1)) / n, m = inPlot(p, (u0 + u1) / 2, (a + b) / 2);
    /* the far version floats a little higher, as the land itself is drawn more coarsely there */ for (const [g, up] of [[s.near(m.x, m.z), lift], [s.far(m.x, m.z), lift + 0.7]] as [Geo, number][]) { const was = g.surf; g.surf = surf; g.quad(P(u0, b, up), P(u1, b, up), P(u1, a, up), P(u0, a, up), col); g.surf = was; } }
}
/** A clipped hedge between two points of a plot. */
function hedge(s: Statics, p: Plot, u0: number, v0: number, u1: number, v1: number, h: number, r: () => number) {
  const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(L / 6)), yaw = p.yaw + Math.atan2(u1 - u0, v1 - v0);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, q = inPlot(p, u0 + (u1 - u0) * t, v0 + (v1 - v0) * t), y = heightAt(q.x, q.z), H = h * (0.9 + r() * 0.25), c = pick(r, HEDGE); s.both(q.x, q.z, (g) => { const was = g.surf; g.surf = SURF.leaf; g.box(q.x, y + H / 2 - 0.25, q.z, 0.42 + r() * 0.1, H / 2 + 0.25, L / n / 2 + 0.15, c, { yaw }); g.surf = was; }); }
}

const TUB: RGB[] = [[236, 96, 112], [250, 206, 84], [176, 122, 206], [250, 246, 240]];
/** A porch you can walk on, steps up to it, tubs of flowers beside the door, and flagstones across to the drive. Measures follow `house` in buildings.ts; `u0` and `w0` are the door in the plot's own axes. */
function porch(s: Statics, c: Cottage, name: string, i: number) {
  const p = part(name), k0 = 9.5, hx = (p.max[0] - p.min[0]) * k0 * 0.47, hz = (p.max[2] - p.min[2]) * k0 * 0.47, mx = ((p.min[0] + p.max[0]) / 2) * k0, mz = ((p.min[2] + p.max[2]) / 2) * k0 - 2, H = (p.max[1] - p.min[1]) * k0, u0 = mx - (hx > 6.6 ? 2.9 : 0), w0 = mz + hz - 1.6, pw = 2.6, deck = c.y + 0.47;
  const P = (u: number, v: number) => inPlot(c, u0 + u, w0 + v), ground = (u: number, v: number) => { const q = P(u, v); return heightAt(q.x, q.z); }, block = (u: number, v: number, a: number, e: number, top: number, col: RGB) => { const q = P(u, v), low = Math.min(ground(u, v), top) - 0.4; s.solid(q.x, (top + low) / 2, q.z, a, (top - low) / 2, e, col, { yaw: c.yaw }); }, hard = (u: number, v: number, a: number, e: number, y0: number, y1: number) => { const q = P(u, v); s.phys.box(q.x, (y0 + y1) / 2, q.z, a, (y1 - y0) / 2, e, c.yaw); };
  hard(mx - u0, 0.1 - (2 * hz - 1.5) / 2, hx, (2 * hz - 1.5) / 2, c.low, c.y + H); hard(0, 0.9, pw, 0.9, c.low, deck); for (const q of [-1, 1]) hard(q * (pw - 0.78), 1.7, 0.78, 0.09, deck, deck + 0.95);
  let v = 1.96, top = deck - 0.17; for (let k = 0; k < 18 && top > ground(0, v) + 0.03; k++, v += 0.32, top -= 0.17) { block(0, v, 0.95, 0.17, top, k % 2 ? STONE : [184, 176, 164]); for (const q of [-1, 1]) block(q * 1.08, v, 0.13, 0.17, top + 0.16, STONE); }
  for (const q of [-1, 1]) { const w = P(q * 2.05, 0.75), g = s.near(w.x, w.z); g.cyl(w.x, deck, w.z, 0.22, 0.28, 0.4, [150, 104, 74], { seg: 12 }); g.ball(w.x, deck + 0.48, w.z, 0.31, 0.19, 0.31, [74, 116, 52], { seg: 9 }); for (let k = 0; k < 9; k++) { const a = k * 2.4, e = 0.1 + (k % 3) * 0.08; g.ball(w.x + Math.cos(a) * e, deck + 0.65 - e * 0.35, w.z + Math.sin(a) * e, 0.065, 0.05, 0.065, TUB[(i + (k % 4 ? 0 : 3)) % 4], { seg: 5 }); } }
  { const q = P(0, 0.55), g = s.near(q.x, q.z); g.box(q.x, deck + 0.02, q.z, 0.5, 0.015, 0.28, [150, 112, 72], { yaw: c.yaw }); }
  /* each stone lies on the slope of the lawn */ for (let k = 0; k < 11; k++) { const u = k * 0.92, e = v + 0.35 + Math.min(k, 6) * 0.1, t = 0.34 + ((k * 7) % 3) * 0.05; if (u0 + u > 5.1) break; const q = P(u, e), g = s.near(q.x, q.z), at = (a: number, b: number) => { const w = P(u + a, e + b); return { x: w.x, y: heightAt(w.x, w.z) + 0.06, z: w.z }; }; g.quad(at(-t, t), at(t, t * 0.9), at(t * 0.92, -t), at(-t * 0.94, -t * 0.9), k % 2 ? STONE : [186, 180, 168]); }
  const q = P(0, 0.95); DOORSTEPS.push(doorstep(i, { x: q.x, y: deck, z: q.z }, c.yaw));
}
function cottage(s: Statics, c: Cottage, r: () => number, i: number) {
  const small = HOUSES.filter((n) => { const [w, , d] = size(n); return w * 9.5 < 17 && d * 9.5 < 15; }), name = pick(r, small.length ? small : HOUSES), at = inPlot(c, 0, -2);
  porch(s, c, name, i);
  s.both(at.x, at.z, (g) => { const [w, , d] = size(name); g.box(at.x, (c.y + c.low) / 2, at.z, w * 4.75, (c.y - c.low) / 2, d * 4.75, STONE, { yaw: c.yaw }); });
  s.model(name, { x: at.x, y: c.y, z: at.z, yaw: c.yaw, s: 9.5 }, { wall: pick(r, WALLS) });
  strip(s, c, 5, 8.2, 0, c.path + 0.4, 0.07, GRAVEL); hedge(s, c, -11, -12.4, 11, -12.4, 1.3, r); hedge(s, c, -11, -12.4, -11, 11.5, 1.1, r); hedge(s, c, 11, -12.4, 11, 11.5, 1.1, r); hedge(s, c, -11, 12, 3.6, 12, 0.8, r);
  if (r() < 0.45) { const q = inPlot(c, 6.6, 9.5); parking.push({ x: q.x, z: q.z, yaw: c.yaw, zone: 'suburb' }); }
  for (const [u, v] of [[-8.6, 9.4], [8.4, -10.2], [-8.6, -10]]) if (r() < 0.7) { const q = inPlot(c, u + r(), v), y = heightAt(q.x, q.z); s.model(pick(r, ['nature/tree_oak', 'nature/tree_fat', 'nature/tree_detailed']), { x: q.x, y, z: q.z, yaw: r() * 6, s: 3.6 + r() * 1.8 }, { far: 'none', collide: 'trunk' }); }
  for (let k = 0; k < 3; k++) { const q = inPlot(c, -7 + k * 3.4, 10.6); s.model(pick(r, ['nature/flower_redA', 'nature/flower_yellowA', 'nature/flower_purpleA']), { x: q.x, y: heightAt(q.x, q.z), z: q.z, s: 4 }, { far: 'none' }); }
}

function field(s: Statics, p: Parcel, r: () => number, density: number) {
  const [a, b] = TONE[p.crop], n = Math.round((p.hx * 2 - 3) / 3), w = (p.hx * 2 - 3) / n, lawn = p.crop === 'pasture' || p.crop === 'orchard';
  if (!lawn) for (let i = 0; i < n; i++) { const u = -p.hx + 1.5 + i * w, k = 0.94 + r() * 0.1, c = i % 2 ? b : a; strip(s, p, u, u + w, -p.hz + 1.5, p.hz - 1.5, 0.1, [c[0] * k, c[1] * k, c[2] * k]); }
  /* hedges all round, with a gap for the gate */ hedge(s, p, -p.hx, -p.hz, p.hx, -p.hz, 1.5, r); hedge(s, p, -p.hx, p.hz, -3, p.hz, 1.5, r); hedge(s, p, 3, p.hz, p.hx, p.hz, 1.5, r); hedge(s, p, -p.hx, -p.hz, -p.hx, p.hz, 1.5, r); hedge(s, p, p.hx, -p.hz, p.hx, p.hz, 1.5, r);
  const each = (du: number, dv: number, f: (x: number, y: number, z: number) => void, skip = 0) => { for (let u = -p.hx + 3; u <= p.hx - 3; u += du) for (let v = -p.hz + 3; v <= p.hz - 3; v += dv) { if (r() < skip) continue; const q = inPlot(p, u, v); f(q.x, heightAt(q.x, q.z), q.z); } }, thin = density < 0.6 ? 0.5 : 0.12;
  if (p.crop === 'wheat' || p.crop === 'corn') each(6, 6.3, (x, y, z) => s.model(p.crop === 'wheat' ? 'nature/crops_wheatStageB' : 'nature/crops_cornStageC', { x, y, z, s: 6 }, { far: 'none' }), thin);
  else if (p.crop === 'lavender') each(w * 2, 1.25, (x, y, z) => { for (const k of [-0.5, 0.5]) s.grow('lupin', x + Math.cos(p.yaw) * k, y, z - Math.sin(p.yaw) * k, 0.75); }, thin); else if (p.crop === 'rape') each(3.4, 3.4, (x, y, z) => s.model('nature/flower_yellowA', { x, y, z, s: 4 }, { far: 'none' }), thin);
  else if (p.crop === 'vines') each(w * 2, 2.2, (x, y, z) => s.grow('shrub', x, y, z, 1.3), thin);
  else if (p.crop === 'orchard') each(8, 8, (x, y, z) => s.model('nature/tree_default', { x, y: y - 0.1, z, yaw: x, s: 2.9 }, { far: 'none', collide: 'trunk' }), 0.06);
  else if (p.crop === 'pasture') for (let k = 0; k < 4; k++) { const q = inPlot(p, (r() - 0.5) * p.hx * 1.6, (r() - 0.5) * p.hz * 1.6), y = heightAt(q.x, q.z), turn = r(); s.both(q.x, q.z, (g) => g.cyl(q.x, y, q.z, 0.85, 0.85, 1.25, [206, 178, 104], { seg: 12 })); s.phys.cylinder(q.x, y + 0.6, q.z, 0.6, 0.85); void turn; }
}

/** A timber barn with a gambrel roof, and its silo. */
function barn(s: Statics, b: Barn) {
  const col: RGB = ([[142, 46, 38], [120, 84, 58], [226, 220, 208]] as RGB[])[b.seed % 3], trim: RGB = b.seed % 3 === 2 ? [70, 84, 78] : [238, 234, 224], roof: RGB = b.seed % 2 ? [92, 96, 102] : [104, 78, 62], W = 5.2, D = 7.6, H = 4.2, o = { ...b, ...inPlot(b, -4.5, 0), yaw: b.yaw }, P = (u: number, y: number, v: number) => ({ ...inPlot(o, u, v), y: b.y + y });
  const prof: [number, number][] = [[-W - 0.35, H - 0.25], [-W * 0.62, H + 2.3], [0, H + 3.7], [W * 0.62, H + 2.3], [W + 0.35, H - 0.25]];
  s.both(b.x, b.z, (g) => { const was = [g.surf, g.wallSurf];
    g.box(o.x, (b.y + b.low) / 2, o.z, W + 0.1, (b.y - b.low) / 2 + 0.15, D + 0.1, STONE, { yaw: b.yaw }); g.surf = SURF.plain; g.box(o.x, b.y + H / 2, o.z, W, H / 2, D, col, { yaw: b.yaw });
    for (const e of [1, -1]) for (let i = 0; i < 4; i++) { const [u0, y0] = prof[i], [u1, y1] = prof[i + 1], base = H - 0.05, q = [P(u0 * 0.95, base, D * e), P(u1 * 0.95, base, D * e), P(u1 * 0.95, Math.max(base + 0.05, y1 - 0.12), D * e), P(u0 * 0.95, Math.max(base + 0.05, y0 - 0.12), D * e)]; if (e > 0) g.quad(q[0], q[1], q[2], q[3], col); else g.quad(q[1], q[0], q[3], q[2], col); }
    g.surf = SURF.tile; for (let i = 0; i < 4; i++) { const [u0, y0] = prof[i], [u1, y1] = prof[i + 1], E = D + 0.6; g.quad(P(u0, y0, E), P(u1, y1, E), P(u1, y1, -E), P(u0, y0, -E), roof); g.quad(P(u1, y1 - 0.08, E), P(u0, y0 - 0.08, E), P(u0, y0 - 0.08, -E), P(u1, y1 - 0.08, -E), [70, 58, 48]); }
    [g.surf, g.wallSurf] = was; });
  const g = s.near(b.x, b.z), bit = (u: number, y: number, v: number, a: number, h: number, d: number, c: RGB) => { const q = P(u, y, v); g.box(q.x, q.y, q.z, a, h, d, c, { yaw: b.yaw }); };
  /* big doors with white bracing, a hay loft above, and corner boards */ for (const k of [-1, 1]) { bit(k * 1.3, 1.6, D + 0.05, 1.25, 1.6, 0.05, [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8]); for (const y of [0.12, 1.6, 3.1]) bit(k * 1.3, y, D + 0.12, 1.25, 0.1, 0.03, trim); for (const u of [0.1, 2.5]) bit(k * u, 1.6, D + 0.12, 0.1, 1.6, 0.03, trim); for (const e of [-1, 1]) bit(k * W, H / 2, e * D, 0.14, H / 2, 0.14, trim); for (const v of [-4.4, 0, 4.4]) { bit(k * (W + 0.03), 2.3, v, 0.05, 0.55, 0.6, trim); bit(k * (W + 0.07), 2.3, v, 0.05, 0.43, 0.48, [54, 70, 80]); } } bit(0, H + 1.3, D + 0.03, 0.85, 0.85, 0.05, trim); bit(0, H + 1.3, D + 0.07, 0.7, 0.7, 0.05, [58, 42, 34]);
  const q = inPlot(b, 6.8, -3), y = b.low; s.both(q.x, q.z, (e) => { e.cyl(q.x, y, q.z, 2.1, 2.1, b.y - y + 8.6, [188, 194, 196], { seg: 14 }); e.ball(q.x, b.y + 8.6, q.z, 2.12, 1.4, 2.12, [160, 168, 172], { seg: 14 }); }); for (let k = 1; k < 8; k++) g.cyl(q.x, b.y + k * 1.08, q.z, 2.14, 2.14, 0.07, [150, 156, 160], { seg: 14 });
  s.phys.box(o.x, b.y + 3, o.z, W, 3.4, D, b.yaw); s.phys.cylinder(q.x, b.y + 4, q.z, 4.6, 2.1); strip(s, b, -8, 0, 7.6, 9.4, 0.07, GRAVEL);
}

export function buildCountry(s: Statics, density: number) {
  const c = country(), r = rng(8080); DOORSTEPS.length = 0; c.cottages.forEach((h, i) => cottage(s, h, r, i)); for (const p of c.parcels) field(s, p, r, density); for (const b of c.barns) barn(s, b);
}
