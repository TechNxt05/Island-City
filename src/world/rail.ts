import type { Game } from '../game/game';
import type { InstancedMesh } from '../gfx/babylon';
import { GLOW, type Geo, type RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import { clamp, dist2, smooth, wrapAngle, type V3 } from '../core/math';
import { beam, drawBeam, hull, tube } from './parts';
import { DWELL, beside, foot, pose, wait, whereIs, type Line, type Stop } from './lines';
import { lamps } from './city';
import type { Statics } from './statics';
import { Passengers } from './passengers';
import { CLOCKS, buildStation } from './station';

/** Old iron, painted park green. */
const STEEL: RGB = [58, 104, 82], RUST: RGB = [104, 72, 56], RAIL: RGB = [156, 160, 164], TIE: RGB = [84, 68, 54], STONE: RGB = [186, 184, 176], WHITE: RGB = [236, 238, 236], DARK: RGB = [46, 50, 56], LIT: RGB = [255, 240, 206];
type Ground = (x: number, z: number) => number;

/** Draws the track, its supports and its stations. `skip` keeps supports out of junctions, rivers and paths. */
export function buildLine(s: Statics, l: Line, ground: Ground, skip: (x: number, z: number) => boolean, board: (i: number) => number) {
  const n = l.pts.length, P = (i: number) => l.pts[((i % n) + n) % n];
  for (let i = 0; i < n; i += 2) {
    const a = P(i), b = P(Math.min(i + 2, n)), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }, near = s.near(m.x, m.z);
    if (l.mono) s.both(m.x, m.z, (g) => { drawBeam(g, beam(a, b, 0.42, -1.15, 0), STONE); });
    else {
      s.both(m.x, m.z, (g) => { drawBeam(g, beam(a, b, 1.75, -0.32, -0.2), DARK, { top: TIE }); for (const k of [-1.55, 1.55]) drawBeam(g, beam(a, b, 0.16, -1.35, -0.1, k), STEEL); });
      for (const k of [-0.72, 0.72]) drawBeam(near, beam(a, b, 0.05, -0.2, 0, k), RAIL); for (let k = 0; k < 6; k++) { const t = (k + 0.5) / 6, c = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; near.box(c.x, a.y + (b.y - a.y) * t - 0.17, c.z, 1.3, 0.05, 0.14, TIE, { yaw: Math.atan2(b.x - a.x, b.z - a.z) }); }
      const q = pose(l, (i + 1) * l.step); for (const k of [-1, 1]) { const o = beside(q, 1, 0, 1.62 * k); near.box(o.x, q.y - 0.72, o.z, 0.02, 0.5, 0.09, RUST, { yaw: q.yaw }); }
      /* lattice along both sides, like an old iron viaduct */ for (const k of [-1.78, 1.78]) { s.both(m.x, m.z, (g) => drawBeam(g, beam(a, b, 0.07, 0.86, 0.98, k), STEEL)); const w = Math.atan2(b.x - a.x, b.z - a.z), L = Math.hypot(b.x - a.x, b.z - a.z), c = Math.cos(w), d = Math.sin(w), at = (t: number, y: number) => ({ x: a.x + (b.x - a.x) * t + c * k, y: a.y + (b.y - a.y) * t + y, z: a.z + (b.z - a.z) * t - d * k }), parts = Math.max(1, Math.round(L / 1.5)); for (let e = 0; e < parts; e++) { tube(near, at(e / parts, -0.15), at((e + 1) / parts, 0.9), 0.035, STEEL, 4); tube(near, at(e / parts, 0.9), at((e + 1) / parts, -0.15), 0.035, STEEL, 4); } }
    }
  }
  for (let i = 0; i < n; i += 4) hull(s.phys, beam(P(i), P(Math.min(i + 4, n)), l.mono ? 0.42 : 1.75, l.mono ? -1.15 : -1.35, l.mono ? 0 : -0.2));
  // Supports.
  const every = l.mono ? 24 : 16, count = Math.round(l.len / every); for (let i = 0; i < count; i++) {
    const p = pose(l, (i * l.len) / count); if (skip(p.x, p.z)) continue; const y0 = ground(p.x, p.z);
    if (l.mono) { s.both(p.x, p.z, (g) => { g.surf = SURF.rock; g.cyl(p.x, y0 - 3, p.z, 0.85, 0.55, p.y - y0 + 1.4, STONE, { seg: 8, caps: false }); g.surf = 0; g.box(p.x, p.y - 1.45, p.z, 1.1, 0.32, 0.6, STONE, { yaw: p.yaw }); }); s.phys.cylinder(p.x, (y0 + p.y) / 2 - 1, p.z, Math.max(1, (p.y - y0) / 2), 0.75); continue; }
    const legs = [-1, 1].map((k) => beside(p, k, 0, 7.7));
    for (const q of legs) { s.both(q.x, q.z, (g) => { g.box(q.x, (y0 + p.y) / 2 - 0.7, q.z, 0.28, (p.y - y0) / 2 - 0.7, 0.28, STEEL, { yaw: p.yaw }); }); const g = s.near(q.x, q.z); g.box(q.x, y0 + 0.4, q.z, 0.55, 0.45, 0.55, STONE, { yaw: p.yaw }); s.phys.box(q.x, (y0 + p.y) / 2, q.z, 0.3, (p.y - y0) / 2, 0.3, p.yaw); }
    s.both(p.x, p.z, (g) => { const [a, b] = legs; g.box(p.x, p.y - 1.75, p.z, 8, 0.4, 0.3, STEEL, { yaw: p.yaw }); for (const [q, r] of [[a, b], [b, a]]) { const t = 0.22; tube(g, { x: q.x, y: p.y - 4.6, z: q.z }, { x: q.x + (r.x - q.x) * t, y: p.y - 2, z: q.z + (r.z - q.z) * t }, 0.13, STEEL, 4); } });
  }
  l.stops.forEach((q, i) => { station(s, l, q, ground, board(i)); if (l.id === 'rail') buildStation(s, l, q, ground, board(i), q.name === 'Harbour Road' ? 1 : 0); });
}
function station(s: Statics, l: Line, q: Stop, ground: Ground, row: number) {
  const p = pose(l, q.s), top = p.y + l.floor, edge = l.mono ? 1.55 : 1.6, wide = l.stairs - 1.2, H = 15, at = (a: number, o: number, y = 0) => { const v = beside(p, q.side, a, o); return { x: v.x, y: top + y, z: v.z }; }, box = (a: number, o: number, y: number, ha: number, hy: number, ho: number, col: RGB, both = true) => { const v = at(a, o); (both ? (f: (g: Geo) => void) => s.both(v.x, v.z, f) : (f: (g: Geo) => void) => f(s.near(v.x, v.z)))((g) => g.box(v.x, top + y, v.z, ho, hy, ha, col, { yaw: p.yaw })); }, solid = (a: number, o: number, y0: number, y1: number, ha: number, ho: number) => hull(s.phys, beam(at(a - ha, o), at(a + ha, o), ho, y0, y1));
  const mid = (edge + wide) / 2, half = (wide - edge) / 2, wood: RGB = l.mono ? [150, 112, 76] : [150, 148, 144], trim: RGB = l.mono ? [64, 112, 74] : [126, 58, 44];
  // Platform, with a yellow line along the edge.
  for (let k = 0; k < 4; k++) box(-H + (k + 0.5) * (H / 2), mid, -0.2, H / 4, 0.2, half, wood); solid(0, mid, -0.4, 0, H, half); box(0, edge + 0.35, 0.012, H, 0.012, 0.12, [236, 190, 60], false); for (const a of [-12, -4, 4, 12]) for (const o of [edge + 0.3, wide - 0.4]) { const v = at(a, o); if (!l.mono && o < 6.2) continue; const y0 = ground(v.x, v.z); s.both(v.x, v.z, (g) => g.box(v.x, (y0 + top) / 2 - 0.2, v.z, 0.2, (top - y0) / 2 - 0.2, 0.2, STEEL, { yaw: p.yaw })); s.phys.box(v.x, (y0 + top) / 2 - 0.3, v.z, 0.22, (top - y0) / 2 - 0.3, 0.22, p.yaw); }
  if (!l.mono) for (const a of [-12, -4, 4, 12]) box(a, wide / 2 + 0.4, -0.62, 0.18, 0.24, wide / 2, STEEL);
  // Canopy, benches, lights and the name board.
  for (const a of [-11, -3.6, 3.6, 11]) { box(a, wide - 1.6, 1.6, 0.09, 1.6, 0.09, trim, false); const v = at(a, wide - 2.6, 2.85); s.near(v.x, v.z).box(v.x, v.y, v.z, 0.12, 0.05, 1, LIT, { yaw: p.yaw, flag: GLOW }); lamps.push({ x: v.x, y: v.y, z: v.z }); } box(0, mid + 0.35, 3.25, 12.4, 0.1, half + 0.35, trim); box(0, mid + 0.35, 3.05, 12.5, 0.12, half + 0.5, WHITE, false);
  for (const a of [-7.2, 0]) { box(a, wide - 1.5, 0.46, 1.1, 0.05, 0.28, [140, 98, 62], false); box(a, wide - 1.2, 0.8, 1.1, 0.22, 0.04, [140, 98, 62], false); box(a, wide - 1.5, 0.22, 0.9, 0.22, 0.05, DARK, false); solid(a, wide - 1.45, 0, 0.5, 1.1, 0.3); } const b = at(-3.6, wide - 1.6, 2.55), face = Math.atan2(p.x - b.x, p.z - b.z); s.board(b.x, b.y, b.z, face, 5.6, 0.72, row, true);
  // Railing along the back, open where the stairs begin.
  const L0 = 10.6, L1 = 14.6, rail = (a0: number, a1: number, o: number) => { const u = at(a0, o), v = at(a1, o), g = s.near((u.x + v.x) / 2, (u.z + v.z) / 2); for (const y of [0.55, 1.05]) tube(g, { ...u, y: u.y + y }, { ...v, y: v.y + y }, 0.035, DARK, 5); for (let k = 0, m = Math.max(1, Math.round(Math.abs(a1 - a0) / 1.6)); k <= m; k++) { const w = at(a0 + ((a1 - a0) * k) / m, o); g.box(w.x, w.y + 0.53, w.z, 0.035, 0.53, 0.035, DARK, { yaw: p.yaw }); } solid((a0 + a1) / 2, o, 0, 1.1, Math.abs(a1 - a0) / 2, 0.05); };
  rail(-H, L0, wide - 0.08); rail(L1, H, wide - 0.08); for (const a of [-H + 0.1, H - 0.1]) { const v = at(a, mid); s.near(v.x, v.z).box(v.x, v.y + 0.55, v.z, half, 0.55, 0.05, DARK, { yaw: p.yaw }); s.phys.box(v.x, v.y + 0.55, v.z, half, 0.55, 0.05, p.yaw); }
  // Landing and stairs down to the ground.
  const w = 1.15, f = foot(l, q, ground), rise = top - f.y, S = l.stairs; box((L0 + L1) / 2, S, -0.15, 2, 0.15, w, wood); solid((L0 + L1) / 2, S, -0.3, 0, 2, w + 0.1); rail(L0, L1, S + w); { const u = at(L1, S - w), v = at(L1, S + w), g = s.near(u.x, u.z); for (const y of [0.55, 1.05]) tube(g, { ...u, y: u.y + y }, { ...v, y: v.y + y }, 0.035, DARK, 5); const c = at(L1, S); s.phys.box(c.x, c.y + 0.55, c.z, w, 0.55, 0.05, p.yaw); }
  const run = L0 - f.a, steps = Math.ceil(rise / 0.19); for (let k = 0; k < steps; k++) box(L0 - ((k + 0.5) * run) / steps, S, -((k + 0.5) * rise) / steps - 0.03, run / steps / 2 + 0.02, 0.035, w, k % 2 ? wood : [wood[0] * 0.93, wood[1] * 0.93, wood[2] * 0.93], false);
  const A = at(L0, S), B = { ...at(f.a, S), y: f.y }; { const g = s.near((A.x + B.x) / 2, (A.z + B.z) / 2); s.both((A.x + B.x) / 2, (A.z + B.z) / 2, (e) => { for (const o of [-w, w]) drawBeam(e, beam(A, B, 0.05, -0.42, -0.02, o), STEEL, { ends: true }); }); for (const o of [-w, w]) { drawBeam(g, beam(A, B, 0.03, 0.95, 1.02, o), DARK, { ends: true }); drawBeam(g, beam(A, B, 0.02, 0.48, 0.52, o), DARK, { ends: true }); hull(s.phys, beam(A, B, 0.05, -0.3, 1, o)); } } hull(s.phys, beam(A, { ...B, y: B.y - 0.02 }, w, -0.3, 0.02));
  if (rise > 6) { const c = at((L0 + f.a) / 2 + 1, S), y0 = ground(c.x, c.z), y1 = top - rise * 0.42; for (const o of [-1, 1]) { const v = at((L0 + f.a) / 2 + 1, S + o); s.near(v.x, v.z).box(v.x, (y0 + y1) / 2, v.z, 0.12, (y1 - y0) / 2, 0.12, STEEL, { yaw: p.yaw }); } } for (const o of [-w, w]) { const v = at(L1 - 0.2, S + o), y0 = ground(v.x, v.z); s.both(v.x, v.z, (g) => g.box(v.x, (y0 + top) / 2 - 0.15, v.z, 0.16, (top - y0) / 2 - 0.15, 0.16, STEEL, { yaw: p.yaw })); s.phys.box(v.x, (y0 + top) / 2 - 0.3, v.z, 0.16, (top - y0) / 2 - 0.3, 0.16, p.yaw); }
  const e = beside(p, q.side, f.a - 1.3, S - w - 0.5), sy = f.y + 3.1; s.near(e.x, e.z).cyl(e.x, f.y - 0.2, e.z, 0.07, 0.07, 3.2, DARK, { seg: 6 }); s.board(e.x, sy, e.z, p.yaw, 3.4, 0.5, row, true);
}

/** One carriage, travelling towards +z, with its floor at y = 0. Open sides, so passengers can be seen. */
function carriage(g: Geo, mono: boolean, end: number) {
  const body: RGB = mono ? [238, 240, 236] : [178, 184, 188], band: RGB = mono ? [52, 128, 84] : [206, 92, 44], W = mono ? 1.25 : 1.4, L = 4.95, roof = 2.45;
  g.box(0, -0.1, 0, W, 0.1, L, [92, 94, 98]); for (const k of [-1, 1]) { for (const [a, b] of [[-L, -3.2], [-1.8, 1.8], [3.2, L]]) { const c = (a + b) / 2, h = (b - a) / 2; g.box(k * W, 0.42, c, 0.05, 0.42, h, body); g.box(k * (W + 0.02), 0.62, c, 0.045, 0.1, h, band); g.box(k * W, roof - 0.18, c, 0.05, 0.2, h, body); } for (const z of [-L, -3.2, -1.8, 0, 1.8, 3.2, L]) g.box(k * W, 1.4, z, 0.06, 1.05, 0.07, body); for (const z of [-2.5, 2.5]) g.box(k * W, roof - 0.1, z, 0.05, 0.12, 0.7, band); for (const z of [-4, 0, 4]) { g.box(k * (W - 0.36), 0.46, z, 0.28, 0.06, z ? 0.7 : 1.6, band); g.box(k * (W - 0.36), 0.2, z, 0.2, 0.2, z ? 0.6 : 1.4, DARK); g.box(k * (W - 0.1), 0.82, z, 0.05, 0.3, z ? 0.7 : 1.6, band); } }
  for (const z of [-3.2, -1.2, 1.2, 3.2]) g.cyl(0, 0, z, 0.025, 0.025, roof, [214, 190, 90], { seg: 6 }); g.surf = SURF.smooth; g.box(0, roof + 0.08, 0, W + 0.05, 0.1, L + 0.05, body, { taper: 0.92 }); g.box(0, roof + 0.26, 0, W * 0.72, 0.09, L * 0.94, [198, 202, 204], { taper: 0.9 }); g.surf = 0; g.box(0, roof - 0.06, 0, 0.12, 0.03, L * 0.8, LIT, { flag: GLOW });
  for (const e of [-1, 1]) { const nose = e === end; g.box(0, 0.45, e * L, W, 0.45, 0.05, body); for (const k of [-0.82, 0.82]) g.box(k * W, 1.6, e * L, 0.18 * W, 0.9, 0.05, body); g.box(0, roof - 0.14, e * L, W, 0.16, 0.05, body); if (!nose) continue; const z = e * (L + 0.55); g.box(0, 0.3, z, W * 0.94, 0.42, 0.55, body); g.box(0, 0.62, z + e * 0.02, W * 0.95, 0.1, 0.56, band); g.box(0, 1.55, e * (L + 0.2), W * 0.66, 0.72, 0.04, [70, 92, 104], { flag: 254 }); g.box(0, roof - 0.02, z - e * 0.2, W * 0.9, 0.12, 0.4, body); for (const k of [-0.7, 0.7]) g.box(k * W, 0.34, e * (L + 1.12), 0.17, 0.1, 0.04, e > 0 ? [255, 246, 220] : [220, 40, 30], { flag: GLOW }); }
  if (mono) { for (const k of [-1, 1]) g.box(k * 0.72, -0.62, 0, 0.2, 0.62, L * 0.9, [210, 214, 212]); g.box(0, -0.16, 0, 0.6, 0.1, L * 0.94, DARK); }
  else for (const z of [-3.4, 3.4]) { g.box(0, -0.42, z, 1, 0.24, 1.15, DARK); for (const a of [-0.75, 0.75]) for (const k of [-0.74, 0.74]) g.cyl(k - 0.06, -0.68, z + a, 0.38, 0.38, 0.12, [84, 84, 88], { seg: 12, q: { x: 0, y: 0, z: -0.7071, w: 0.7071 } }); }
}

/** How far the doors stand open, from the seconds since the train stopped and those left. */
export const ajar = (left: number) => clamp(Math.min((DWELL - left - 0.25) / 0.9, (left - 0.35) / 0.9), 0, 1);
/** One sliding half of both doors on one side. `k` is the side, `e` the way it slides. */
function slider(g: Geo, mono: boolean, k: number, e: number) { const W = (mono ? 1.25 : 1.4) * k + 0.015 * k, body: RGB = mono ? [238, 240, 236] : [178, 184, 188], band: RGB = mono ? [52, 128, 84] : [206, 92, 44]; for (const z of [-2.5, 2.5]) { const c = z + e * 0.35; g.surf = SURF.smooth; g.box(W, 0.42, c, 0.03, 0.42, 0.35, body); g.box(W, 0.62, c, 0.034, 0.1, 0.35, band); for (const q of [-1, 1]) g.box(W, 1.55, c + q * 0.31, 0.03, 0.72, 0.04, body); g.box(W, 2.22, c, 0.03, 0.05, 0.35, body); g.surf = SURF.chrome; g.box(W + 0.03 * k, 1, c - e * 0.24, 0.02, 0.22, 0.015, [206, 210, 216]); g.surf = 0; } }
/** Trains that run to a timetable, and riding on them. */
export class Rail {
  /** Sliding doors of each carriage: both halves on the left, then on the right. */ private doors: InstancedMesh[][][] = [];
  private cars: InstancedMesh[][] = []; riding: { train: number; seat: number } | null = null; private hint = 0; private people: Passengers;
  constructor(private g: Game, public line: Line) { for (let t = 0; t < line.trains; t++) this.cars.push(Array.from({ length: line.cars }, (_, c) => { const end = c === 0 ? 1 : c === line.cars - 1 ? -1 : 0, m = g.bank.instance(`${line.id}${end}`, (q) => carriage(q, line.mono, end)); m.setEnabled(false); return m; })); this.doors = this.cars.map((t) => t.map((car) => [1, -1].flatMap((k) => [1, -1].map((e) => { const m = g.bank.instance(`${line.id}door${k}${e}`, (q) => slider(q, line.mono, k, e)); m.parent = car; return m; })))); this.people = new Passengers(g, line); }
  where(t: number) { return whereIs(this.line, t, this.g.time); }
  /** Places the trains, carries the passenger and pushes people off the track. */
  update(view: number, dt: number) {
    const l = this.line, g = this.g, e = g.camera.eye, pl = g.player; if (this.riding && (pl.vehicle || pl.dead || !pl.carried)) this.riding = null;
    for (let t = 0; t < l.trains; t++) { const w = this.where(t); for (let c = 0; c < l.cars; c++) {
      const s = w.s - (c - (l.cars - 1) / 2) * l.gap, p = pose(l, s), m = this.cars[t][c], on = dist2(p.x, p.z, e.x, e.z) < view; if (m.isEnabled() !== on) m.setEnabled(on); if (on) { m.position.set(p.x, p.y + l.floor, p.z); m.rotationQuaternion = null; m.rotation.set(p.pitch, p.yaw, 0); const o = w.at >= 0 ? smooth(0, 1, ajar(w.left)) * 0.64 : 0, side = w.at >= 0 ? l.stops[w.at].side : 0; this.doors[t][c].forEach((q, i) => { q.position.z = (i % 2 ? -1 : 1) * ((i < 2 ? 1 : -1) === side ? o : 0); }); }
      if (this.riding?.train === t && this.riding.seat === c) { const q = beside(p, 1, 0.4, 0.55); pl.ride({ x: q.x, y: p.y + l.floor + 0.02, z: q.z }, p.yaw); g.camera.trail = p.yaw; }
      else if (w.at < 0 && !pl.vehicle && !pl.dead && Math.abs(pl.pos.y - p.y) < 2.4) { const dx = pl.pos.x - p.x, dz = pl.pos.z - p.z, a = dx * p.dx + dz * p.dz, o = dx * p.dz - dz * p.dx; if (Math.abs(a) < 5.6 && Math.abs(o) < 1.55) { pl.shove(p.dx * 7 + p.dz * Math.sign(o || 1) * 6, 4, p.dz * 7 - p.dx * Math.sign(o || 1) * 6, 1); g.hurt(25); } }
    } }
    if (l.id === 'rail') this.clocks(dt); this.people.update(dt, this.cars.map((_, t) => this.where(t)));
    if (!this.riding && g.camera.trail != null && !pl.carried) g.camera.trail = null;
  }
  private hands: [InstancedMesh, InstancedMesh][] = []; private clockT = 0;
  /** Turns the hands of the station clocks. */
  private clocks(dt: number) {
    const g = this.g, e = g.camera.eye; if ((this.clockT -= dt) > 0) return; this.clockT = 0.5; if (!this.hands.length) this.hands = CLOCKS.map(() => [0, 1].map((i) => { const m = g.bank.instance('hand' + i, (q) => { q.box(0, i ? 0.38 : 0.24, 0, i ? 0.03 : 0.045, i ? 0.44 : 0.3, 0.012, DARK); }); m.setEnabled(false); return m; }) as [InstancedMesh, InstancedMesh]);
    const h = g.sky.hour; CLOCKS.forEach((c, k) => { const on = dist2(c.at.x, c.at.z, e.x, e.z) < 260; this.hands[k].forEach((m, i) => { if (m.isEnabled() !== on) m.setEnabled(on); if (!on) return; m.position.set(c.at.x, c.at.y, c.at.z); m.scaling.setAll(c.r); m.rotationQuaternion = null; m.rotation.set(0, c.yaw, -((i ? h % 1 : (h % 12) / 12) * Math.PI * 2)); }); });
  }
  hide() { this.people.clear(); for (const t of this.cars) for (const m of t) m.setEnabled(false); }
  private platform(i: number, a: number, o: number): V3 { const l = this.line, q = l.stops[i]; return beside(pose(l, q.s), q.side, a, o, l.floor + 0.05); }
  /** What E does at a stop or on board. */
  option(): { text: string; run: () => void } | null {
    const l = this.line, g = this.g, f = g.player.pos; if (g.player.vehicle) return null;
    if (this.riding) { const w = this.where(this.riding.train); if (w.at < 0) return { text: `Next stop: ${l.stops[w.next].name}`, run: () => g.toast(`${l.stops[w.next].name} in ${Math.ceil(w.left)} seconds`, 'info') }; return { text: `Get off at ${l.stops[w.at].name}`, run: () => { const q = l.stops[w.at], p = pose(l, q.s), a = ((l.cars - 1) / 2 - this.riding!.seat) * l.gap + 2.5; if (w.left < 1.6 || ajar(w.left) < 0.5) return g.toast(w.left < 1.6 ? 'The doors are closing' : 'One moment, the doors are opening', 'info'); const at = { ...g.player.pos }; this.riding = null; g.camera.trail = null; g.player.teleport(at, p.yaw); g.entry.walk([{ at: beside(p, q.side, a, 0.3, l.floor + 0.05), pace: 2.4 }, { at: this.platform(w.at, a, 2.9), pace: 2.4 }], () => {}); } }; }
    for (let i = 0; i < l.stops.length; i++) { const q = l.stops[i], p = pose(l, q.s), dx = f.x - p.x, dz = f.z - p.z, a = dx * p.dx + dz * p.dz, o = (dx * p.dz - dz * p.dx) * q.side; if (Math.abs(a) > 15 || o < 1 || o > l.stairs + 0.5 || Math.abs(f.y - p.y - l.floor) > 1.2) continue;
      const t = this.cars.findIndex((_, k) => this.where(k).at === i); if (t < 0) { const n = Math.ceil(wait(l, i, g.time)); return { text: `Next train in ${n} s`, run: () => g.toast(`The next train arrives in ${n} seconds`, 'info') }; }
      return { text: 'Board the train', run: () => { const seat = Math.max(0, Math.min(l.cars - 1, Math.round((l.cars - 1) / 2 - a / l.gap))); const w = this.where(t); if (w.left < 2.6) return g.toast('The doors are closing. Wait for the next train', 'info'); g.combat.holster(); const off = ((l.cars - 1) / 2 - seat) * l.gap, door = off + (a - off > 0 ? 2.5 : -2.5); g.entry.walk([{ at: this.platform(i, door, 2.5), pace: 3.6 }, { at: this.platform(i, door, 0.9), pace: 2.6 }, { at: this.platform(i, off + 0.4, 0.55 * q.side), pace: 2.6 }], () => { const now = this.where(t); if (now.at !== i) { g.player.teleport(this.platform(i, door, 2.9), p.yaw); return g.toast('The train has left without you', 'bad'); } this.riding = { train: t, seat }; g.player.carried = true; g.camera.yaw += wrapAngle(p.yaw + 0.5 - g.camera.yaw); if (this.hint++ === 0) g.toast('Press E at any stop to get off', 'info'); }); } };
    } return null;
  }
  /** Straight up the stairs, for those in a hurry. */
  up(i: number) { const p = pose(this.line, this.line.stops[i].s); this.g.player.teleport(this.platform(i, 12, 3), p.yaw + Math.PI); this.g.camera.cut(); }
}
