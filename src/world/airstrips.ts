import type { Game } from '../game/game';
import type { Mesh } from '../gfx/babylon';
import type { RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import { GROUPS, RAPIER, type Physics } from '../physics/physics';
import { AIRFIELDS, CORE, PLATE, ROAD, airfield, into, offField, outOf, type Airfield } from './airfields';
import { airside, buildAirport } from './airport';
import { Strip, airportGround } from './ground';
import { airportHalls } from './modern';
import { Statics } from './statics';
import { soil } from './trip';

type Shape = (p: Physics, f: Airfield) => void;
const LAWN: RGB[] = [[112, 142, 78], [113, 144, 79], [111, 141, 78]], STONE: RGB = [132, 128, 120], PALE: RGB = [206, 204, 196], STEEL: RGB = [150, 156, 162], WARM: RGB = [255, 226, 160];
/** Writes down the solid shapes instead of making them, so that they can be put up at every airport. */
function notes() {
  const list: Shape[] = [], lift = (f: Airfield, y: number) => y - CORE.y + f.top, rec = {
    box: (x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw = 0, friction = 0.8) => { list.push((p, f) => { const o = outOf(f, x, z); p.box(o.x, lift(f, y), o.z, hx, hy, hz, yaw + f.yaw, friction); }); },
    cylinder: (x: number, y: number, z: number, hh: number, r: number) => { list.push((p, f) => { const o = outOf(f, x, z); p.cylinder(o.x, lift(f, y), o.z, hh, r); }); },
    ellipsoid: (x: number, y: number, z: number, a: number, b: number, c: number) => { list.push((p, f) => { const o = outOf(f, x, z); p.ellipsoid(o.x, lift(f, y), o.z, a, b, c); }); },
  }; return { list, phys: rec as unknown as Physics };
}
/** Lawns on top of a wall of rocks that goes down into the sea. */
function plate(s: Statics) {
  const { x0, x1, z0, z1 } = PLATE, Y = CORE.y, N = 47; s.phys.box((x0 + x1) / 2, Y - 8, (z0 + z1) / 2, (x1 - x0) / 2, 8, (z1 - z0) / 2);
  for (let i = 0; x0 + i * N < x1 - 1; i++) for (let j = 0; z0 + j * N < z1 - 1; j++) { const a = x0 + i * N, b = Math.min(x1, a + N), c = z0 + j * N, d = Math.min(z1, c + N); s.both((a + b) / 2, (c + d) / 2, (g) => { g.surf = SURF.plain; g.quad({ x: a, y: Y, z: d }, { x: b, y: Y, z: d }, { x: b, y: Y, z: c }, { x: a, y: Y, z: c }, LAWN[(i * 2 + j) % 3]); }); }
  /* the edge: a kerb, sloping rocks down to the water, then straight down */ const side = (ax: number, az: number, bx: number, bz: number) => { const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 24), ux = (bx - ax) / L, uz = (bz - az) / L, ox = -uz, oz = ux; for (let i = 0; i < n; i++) { const at = (t: number, out: number, y: number) => ({ x: ax + ux * t + ox * out, y, z: az + uz * t + oz * out }), t0 = (L * i) / n, t1 = (L * (i + 1)) / n, m = at((t0 + t1) / 2, 0, 0); s.both(m.x, m.z, (g) => { g.surf = SURF.rock; g.quad(at(t1, 0, Y), at(t1, 6, Y - 6), at(t0, 6, Y - 6), at(t0, 0, Y), STONE); g.quad(at(t1, 6, Y - 6), at(t1, 8, Y - 40), at(t0, 8, Y - 40), at(t0, 6, Y - 6), [96, 96, 92]); g.surf = SURF.plain; g.box(m.x, Y + 0.14, m.z, Math.abs(ux) * L / n / 2 + 0.25, 0.14, Math.abs(uz) * L / n / 2 + 0.25, PALE); });
    for (let k = 0; k < 7; k++) { const q = at(t0 + ((k + 0.5 + Math.sin(k * 9 + i * 5) * 0.4) * (t1 - t0)) / 7, 2.6 + Math.sin(k * 7 + i * 3) * 2, Y - 3 - Math.sin(k * 7 + i * 3) * 2), r = 0.7 + Math.abs(Math.sin(k * 3 + i)) * 0.7, g = s.near(m.x, m.z); g.surf = SURF.rock; g.ball(q.x, q.y, q.z, r * 1.3, r, r * 1.1, [STONE[0] + k * 3, STONE[1] + k * 3, STONE[2] + k * 2], { seg: 7 }); g.surf = SURF.plain; } } };
  side(x1, z0, x1, z1); side(x0, z1, x0, z0); side(x1, z1, x0, z1); side(x0, z0, x1, z0);
}
/** The road over the water to the island, with rails and lamps. */
function causeway(s: Statics, f: Airfield) {
  const L = f.reach + 1, H = ROAD.half, end = outOf(f, PLATE.x1 + L, ROAD.z), y1 = soil(f.id, end.x, end.z) + 0.08, y0 = f.top + 0.02, n = Math.ceil(L / 8), yaw = f.yaw, P = (a: number, b: number, y: number) => { const o = outOf(f, PLATE.x1 + a, ROAD.z + b); return { x: o.x, y, z: o.z }; }, high = (a: number) => y0 + (y1 - y0) * (a / L);
  { const m = P(L / 2 - 0.5, 0, (y0 + y1) / 2 - 0.5), t = Math.atan2(y1 - y0, L) / 2, c = Math.cos(yaw / 2), d = Math.sin(yaw / 2); s.phys.world.createCollider(RAPIER.ColliderDesc.cuboid(L / 2 + 0.6, 0.5, H).setTranslation(m.x, m.y, m.z).setRotation({ x: d * Math.sin(t), y: d * Math.cos(t), z: c * Math.sin(t), w: c * Math.cos(t) }).setCollisionGroups(GROUPS.static)); }
  for (let i = 0; i < n; i++) { const a = (L * i) / n, b = (L * (i + 1)) / n, m = P((a + b) / 2, 0, 0), ya = high(a), yb = high(b); s.both(m.x, m.z, (g) => {
    g.surf = SURF.plain; g.quad(P(a, H, ya), P(b, H, yb), P(b, -H, yb), P(a, -H, ya), [136, 136, 134]); for (const q of [-1, 1]) { const w = [P(a, q * H, ya), P(a, q * H, ya - 1), P(b, q * H, yb - 1), P(b, q * H, yb)]; if (q > 0) g.quad(w[0], w[1], w[2], w[3], PALE); else g.quad(w[3], w[2], w[1], w[0], PALE); g.quad(P(a, q * 4.3 + 0.1, ya + 0.02), P(b, q * 4.3 + 0.1, yb + 0.02), P(b, q * 4.3 - 0.1, yb + 0.02), P(a, q * 4.3 - 0.1, ya + 0.02), [240, 240, 236]); }
    if (i % 2 === 0) g.quad(P(a, 0.12, ya + 0.02), P(b, 0.12, yb + 0.02), P(b, -0.12, yb + 0.02), P(a, -0.12, ya + 0.02), [240, 240, 236]); });
    for (const q of [-1, 1]) { const o = P((a + b) / 2, q * (H - 0.25), 0), y = (ya + yb) / 2; if (soil(f.id, o.x, o.z) > y - 0.6) continue; s.phys.box(o.x, y + 0.6, o.z, L / n / 2, 0.6, 0.08, yaw); const g = s.near(m.x, m.z); g.surf = SURF.smooth; for (const h of [0.5, 1]) g.box(o.x, y + h, o.z, L / n / 2 + 0.05, 0.035, 0.035, STEEL, { yaw }); const e = P(a + 0.1, q * (H - 0.25), 0); g.cyl(e.x, ya, e.z, 0.05, 0.05, 1.05, STEEL, { seg: 6 }); if (i % 3 === 1) { s.both(m.x, m.z, (w) => w.cyl(e.x, ya, e.z, 0.08, 0.06, 5, STEEL, { seg: 6 })); const l = P(a + 0.1, q * (H - 1), 0); g.box(l.x, ya + 5, l.z, 0.14, 0.06, 0.8, STEEL, { yaw }); g.box(l.x, ya + 4.92, l.z, 0.11, 0.03, 0.5, WARM, { yaw, flag: 254 }); } g.surf = SURF.plain; }
    if (i % 2 === 1) { const h = high(a); s.both(m.x, m.z, (g) => { for (const q of [-1, 1]) { const o = P(a, q * 3.6, 0); g.cyl(o.x, -34, o.z, 0.6, 0.6, 34 + h - 0.9, STONE, { seg: 8 }); } }); } }
}
/** Puts an airport beside each far island when you come near. It is built once, and the others share its shapes. */
export class Airstrips {
  private kit: Promise<{ meshes: Mesh[]; shapes: Shape[] }> | null = null; private up = new Map<string, Promise<void>>(); private done = new Set<string>(); private t = 0;
  constructor(private g: Game) {}
  ready(id: string) { return id === 'main' || this.done.has(id); }
  private make() { return (this.kit ??= (async () => {
    const g = this.g, { list, phys } = notes(), s = new Statics(phys), rest = () => new Promise((r) => setTimeout(r)); for (const part of [plate, airportHalls, airside, buildAirport]) { part(s); await rest(); }
    const mats = { ...g.mats, world: g.mats.deck } as typeof g.mats, meshes: Mesh[] = [], keep = (m: Mesh) => { m.setEnabled(false); for (const l of m.getLODLevels()) l.mesh?.setEnabled(false); meshes.push(m); }; for (const m of s.pieces(g.scene, mats, g.preset.near)) { keep(m); await rest(); }
    const flat = () => CORE.y, plain = new Strip(flat), white = new Strip(flat); airportGround(plain, white, PLATE.x1); keep(plain.mesh('air-plain', g.scene, g.mats.plain)); keep(white.mesh('air-marks', g.scene, g.mats.marks)); return { meshes, shapes: list };
  })()); }
  /** Finishes one airport. It can be called again at no cost. */
  ensure(id: string): Promise<void> {
    if (id === 'main') return Promise.resolve(); const had = this.up.get(id); if (had) return had; const g = this.g, f = airfield(id), go = (async () => {
      const k = await this.make(), c = Math.cos(f.yaw), s = Math.sin(f.yaw), at = { x: f.x - (CORE.x * c + CORE.z * s), y: f.top - CORE.y, z: f.z - (CORE.z * c - CORE.x * s) }, put = (m: Mesh) => { const q = m.clone(`${m.name}-${id}`, null)!; q.unfreezeWorldMatrix(); q.position.set(at.x, at.y, at.z); q.rotation.set(0, f.yaw, 0); q.computeWorldMatrix(true); q.refreshBoundingInfo(); q.freezeWorldMatrix(); q.receiveShadows = true; q.isPickable = false; return q; }, out: Mesh[] = [];
      for (let i = 0; i < k.meshes.length; i++) { const m = k.meshes[i], q = put(m); while (q.getLODLevels().length) q.removeLODLevel(q.getLODLevels()[0].mesh!); for (const l of m.getLODLevels()) { const far = l.mesh ? put(l.mesh) : null; far?.setEnabled(true); q.addLODLevel(l.distanceOrScreenCoverage, far); } out.push(q); if (i % 8 === 7) await new Promise((r) => setTimeout(r)); }
      for (let i = 0; i < k.shapes.length; i++) { k.shapes[i](g.phys, f); if (i % 300 === 299) await new Promise((r) => setTimeout(r)); }
      const w = new Statics(g.phys); causeway(w, f); out.push(...w.build(g.scene, g.mats, g.preset.near)); /* nothing is shown before its surface is ready to be drawn */ const first = new Map(out.map((m) => [m.material, m])); await Promise.race([Promise.all([...first].map(([q, m]) => q?.forceCompilationAsync(m))), new Promise((r) => setTimeout(r, 9000))]).catch(() => {}); g.addCells(out, true); this.done.add(id);
    })(); this.up.set(id, go); go.catch((e) => { console.warn(`${f.name} did not load`, e); this.up.delete(id); }); return go;
  }
  update(dt: number) { const g = this.g; if ((this.t -= dt) > 0 || !g.started || g.inside) return; this.t = 1; const p = g.focus; if (offField(p.x, p.z) > 1500) return; for (const f of AIRFIELDS) { const q = into(f, p.x, p.z); if (!this.up.has(f.id) && Math.hypot(Math.max(0, PLATE.x0 - q.x, q.x - PLATE.x1), Math.max(0, PLATE.z0 - q.z, q.z - PLATE.z1)) < 1100) { void this.ensure(f.id).catch(() => {}); return; } } }
}
