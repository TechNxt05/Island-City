import { inOldTown, outlines } from './quarters';
import { Geo, type Place3, type RGB } from '../gfx/geo';
import { part, size } from '../gfx/models';
import type { Mesh, Scene } from '../gfx/babylon';
import type { Mats } from '../gfx/materials';
import { SURF } from '../gfx/surface';
import { FACE, FacadeGeo, type Face } from '../gfx/facade';
import { building } from './buildings';
import { LeafGeo } from '../gfx/leaves';
import { onRoad } from './airfields';
import { grow, plant, vine, type Grown } from './flora';
import { rng } from '../core/math';
import { GROUPS, RAPIER, type Physics } from '../physics/physics';

/** Distance at which a tree turns into its picture. */
export const TREE_LOD = (near: number) => 25 + near * 0.38;
const CELL = 128, wallGeo = () => { const g = new Geo(); g.wallSurf = SURF.wall; return g; };
/** Collects everything that never moves, merged into one mesh per map cell with a cheap far version. */
export class Statics {
  private cells = new Map<string, { near: Geo; far: Geo; leaf: LeafGeo }>();
  constructor(public phys: Physics) {}
  private cell(x: number, z: number) { const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; let c = this.cells.get(k); if (!c) this.cells.set(k, (c = { near: wallGeo(), far: wallGeo(), leaf: new LeafGeo() })); return c; }
  /** Window walls are only a few triangles, so they are merged into much larger tiles. */
  private faceCells = new Map<string, FacadeGeo>();
  private walls(x: number, z: number) { const k = `${Math.floor((x + 330) / 660)},${Math.floor((z + 140) / 600)}`; let c = this.faceCells.get(k); if (!c) this.faceCells.set(k, (c = new FacadeGeo())); return c; }
  /** Pictures of whole trees for the distance. The shader hides the ones close to you. */
  private farCells = new Map<string, LeafGeo>();
  private woods(x: number, z: number) { const k = `${Math.floor((x + 330) / 660)},${Math.floor((z + 140) / 600)}`; let c = this.farCells.get(k); if (!c) this.farCells.set(k, (c = new LeafGeo())); return c; }
  /** Grows a plant, H metres tall. Trunks can stop people and cars. */
  grow(kind: Grown, x: number, y: number, z: number, H: number, trunk = 0) { if (onRoad(x, z)) return; const c = this.cell(x, z); grow(kind, x, y, z, H, c.near, c.leaf, this.woods(x, z), rng(Math.abs(Math.round(x * 7) * 31 + Math.round(z * 7) * 17) + 1)); if (trunk) this.phys.cylinder(x, y + 2, z, 2.4, trunk); }
  vine(x: number, y: number, z: number, w: number, len: number, nx: number, nz: number, r: () => number) { vine(this.cell(x, z).leaf, x, y, z, w, len, nx, nz, r); }
  near(x: number, z: number) { return this.cell(x, z).near; } far(x: number, z: number) { return this.cell(x, z).far; }
  /** Draws the same shape near and far. */
  both(x: number, z: number, f: (g: Geo) => void) { const c = this.cell(x, z); f(c.near); f(c.far); }

  model(name: string, at: Place3, o: { wall?: RGB; tint?: RGB; far?: 'same' | 'box' | 'none'; farColor?: RGB; collide?: boolean | 'trunk'; shrink?: number } = {}) {
    if (name.startsWith('nature/') && onRoad(at.x, at.z)) return; const p = part(name), far = o.far ?? 'box';
    if (name.startsWith('racing/')) { // this pack is modelled from a corner; centre it
      const k = typeof at.s === 'number' ? at.s : 1, a = ((p.min[0] + p.max[0]) / 2) * k, b = ((p.min[2] + p.max[2]) / 2) * k, w = at.yaw ?? 0; at = { ...at, x: at.x - a * Math.cos(w) - b * Math.sin(w), z: at.z - b * Math.cos(w) + a * Math.sin(w) };
    }
    const c = this.cell(at.x, at.z), kind = name.slice(0, name.indexOf('/')), base = kind === 'nature' ? (/rock|stone|statue|cliff/.test(name) ? SURF.rock : /tent|sign|campfire|log|fence|bridge/.test(name) ? SURF.plain : SURF.leaf) : SURF.plain;
    if (/^nature\/(tree_|plant_|flower_|grass|crops_|mushroom)/.test(name) && !(o.tint && o.tint[0] > o.tint[1])) {
      const k = typeof at.s === 'number' ? at.s : 1; plant(name, at.x, at.y, at.z, size(name)[1] * k, c.near, c.leaf, this.woods(at.x, at.z), rng(Math.abs(Math.round(at.x * 7) * 31 + Math.round(at.z * 7) * 17) + 1)); if (o.collide) this.phys.cylinder(at.x, at.y + 2, at.z, 2, 0.32); return;
    }
    if (/^(com|sub|ind)\/building/.test(name)) {
      const s = at.s ?? 1, [sx, sy, sz] = typeof s === 'number' ? [s, s, s] : s, [w, h, d] = size(name), yaw = at.yaw ?? 0, mx = ((p.min[0] + p.max[0]) / 2) * sx, mz = ((p.min[2] + p.max[2]) / 2) * sz, plot = { x: at.x + mx * Math.cos(yaw) + mz * Math.sin(yaw), y: at.y, z: at.z + mz * Math.cos(yaw) - mx * Math.sin(yaw), hx: (w * sx * 0.94) / 2, hz: (d * sz * 0.94) / 2, h: h * sy, yaw }; if (kind === 'com' && inOldTown(plot.x, plot.z)) plot.h = Math.max(15.6, Math.min(22, plot.h + 3)); if (kind === 'com') { const c = Math.abs(Math.cos(yaw)), n = Math.abs(Math.sin(yaw)); outlines.push({ x: plot.x, z: plot.z, ex: plot.hx * c + plot.hz * n, ez: plot.hx * n + plot.hz * c, y: plot.y, h: plot.h }); }
      building(name, plot, o.wall ?? o.tint ?? [214, 208, 198], c.near, c.far, this.walls(plot.x, plot.z)); if (o.collide) this.phys.box(plot.x, plot.y + plot.h / 2, plot.z, plot.hx, plot.h / 2, plot.hz, yaw); return;
    }
    // Warm-coloured buildings read as brick, the rest as plaster.
    const w0 = o.wall, wall = w0 && w0[0] - w0[2] > 55 && w0[0] < 235 ? SURF.brick : SURF.wall; for (const g of [c.near, c.far]) { g.surf = base; g.wallSurf = wall; }
    c.near.part(p, at, o.wall, o.tint);
    if (far === 'same') c.far.part(p, at, o.wall, o.tint);
    const s = at.s ?? 1, [sx, sy, sz] = typeof s === 'number' ? [s, s, s] : s, [w, h, d] = size(name), yaw = at.yaw ?? 0;
    const mx = ((p.min[0] + p.max[0]) / 2) * sx, mz = ((p.min[2] + p.max[2]) / 2) * sz, cx = at.x + mx * Math.cos(yaw) + mz * Math.sin(yaw), cz = at.z + mz * Math.cos(yaw) - mx * Math.sin(yaw), k = o.shrink ?? 0.94;
    if (far === 'box') c.far.box(cx, at.y + (h * sy) / 2, cz, (w * sx * k) / 2, (h * sy) / 2, (d * sz * k) / 2, o.farColor ?? o.wall ?? [225, 226, 234], { yaw, top: [88, 90, 104] });
    for (const g of [c.near, c.far]) { g.surf = SURF.plain; g.wallSurf = SURF.wall; }
    if (o.collide === 'trunk') this.phys.cylinder(at.x, at.y + 2, at.z, 2, 0.32);
    else if (o.collide) this.phys.box(cx, at.y + (h * sy) / 2, cz, (w * sx * k) / 2, (h * sy) / 2, (d * sz * k) / 2, yaw);
  }
  /** Four window walls around an upright box: front (+z), right, back, left. */
  faces(x: number, z: number, hx: number, hz: number, y0: number, y1: number, col: RGB, styles: [number, number, number, number], bay: number, floor: number, seed: number) {
    const w = this.walls(x, z), c = [{ x: x - hx, z: z + hz }, { x: x + hx, z: z + hz }, { x: x + hx, z: z - hz }, { x: x - hx, z: z - hz }]; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], L = Math.hypot(b.x - a.x, b.z - a.z); w.wall(a, b, y0, y1, col, { style: styles[i], bays: Math.max(1, Math.round(L / bay)), floors: Math.max(1, Math.round((y1 - y0) / floor)), seed: seed + i }); }
  }
  /** One window wall between two points, kept with the tile that holds (x, z). */
  wall(a: { x: number; z: number }, b: { x: number; z: number }, y0: number, y1: number, col: RGB, f: Face, x: number, z: number) { this.walls(x, z).wall(a, b, y0, y1, col, f); }
  /** Signboard centred at a point, facing `yaw`, written on both sides if asked. Row is one of BOARD. */
  board(x: number, y: number, z: number, yaw: number, w: number, h: number, row: number, back = false) { const c = (Math.cos(yaw) * w) / 2, s = (Math.sin(yaw) * w) / 2, n = 0.13; for (const k of back ? [1, -1] : [1]) { const ox = Math.sin(yaw) * n * k, oz = Math.cos(yaw) * n * k; this.walls(x, z).wall({ x: x - c * k + ox, z: z + s * k + oz }, { x: x + c * k + ox, z: z - s * k + oz }, y - h / 2, y + h / 2, [255, 255, 255], { style: FACE.board, bays: 1, floors: 1, seed: row }); } this.both(x, z, (g) => g.box(x, y, z, w / 2 + 0.12, h / 2 + 0.12, 0.1, [60, 52, 46], { yaw })); }
  /** Stunt ramp: a wedge that rises along yaw, with a matching collider. */
  ramp(x: number, y: number, z: number, yaw: number) {
    const W = 3.2, L = 7, T = 2.7, c = Math.cos(yaw), d = Math.sin(yaw), P = (a: number, b: number, e: number) => ({ x: x + a * c + e * d, y: y + b, z: z + e * c - a * d }), v = [P(-W, -1, -L), P(W, -1, -L), P(W, 0, -L), P(-W, 0, -L), P(-W, -1, L), P(W, -1, L), P(W, T, L), P(-W, T, L)], O: RGB = [255, 122, 69], K: RGB = [250, 246, 236];
    this.both(x, z, (g) => { for (let k = 0; k < 7; k++) { const a = k / 7, b = (k + 1) / 7, col = k % 2 ? K : O; g.quad(P(W, T * a, -L + 2 * L * a), P(-W, T * a, -L + 2 * L * a), P(-W, T * b, -L + 2 * L * b), P(W, T * b, -L + 2 * L * b), col); } g.quad(v[4], v[5], v[6], v[7], [70, 72, 84]); g.quad(v[5], v[1], v[2], v[6], [92, 94, 106]); g.quad(v[0], v[4], v[7], v[3], [92, 94, 106]); });
    const h = RAPIER.ColliderDesc.convexHull(new Float32Array(v.flatMap((q) => [q.x, q.y, q.z]))); if (h) this.phys.world.createCollider(h.setCollisionGroups(GROUPS.static).setFriction(0.7));
  }
  /** Solid coloured box, drawn and collidable. */
  solid(x: number, y: number, z: number, hx: number, hy: number, hz: number, col: RGB, o: { yaw?: number; flag?: number; top?: RGB; collide?: boolean } = {}) {
    this.both(x, z, (g) => g.box(x, y, z, hx, hy, hz, col, o));
    if (o.collide !== false) this.phys.box(x, y, z, hx, hy, hz, o.yaw ?? 0);
  }

  build(scene: Scene, mats: Mats, nearDist: number) { return [...this.pieces(scene, mats, nearDist)]; }
  /** Uploads one map cell at a time. */
  *pieces(scene: Scene, mats: Mats, nearDist: number): Generator<Mesh> {
    for (const [k, c] of this.cells) {
      if (c.leaf.n) { const l = c.leaf.mesh('l' + k, scene, mats.leaf); l.freezeWorldMatrix(); l.receiveShadows = true; l.addLODLevel(TREE_LOD(nearDist) + 95, null); yield l; }
      if (!c.near.n) continue;
      const m = c.near.mesh('s' + k, scene, mats.world); m.freezeWorldMatrix(); m.receiveShadows = true;
      if (c.far.n) { const f = c.far.mesh('f' + k, scene, mats.world); f.freezeWorldMatrix(); m.addLODLevel(nearDist, f); } else m.addLODLevel(nearDist, null);
      yield m;
    }
    for (const [k, c] of this.faceCells) { const w = c.mesh('w' + k, scene, mats.facade); w.freezeWorldMatrix(); w.receiveShadows = true; yield w; }
    for (const [k, c] of this.farCells) if (c.n) { const w = c.mesh('lf' + k, scene, mats.farleaf); w.freezeWorldMatrix(); yield w; }
    this.cells.clear(); this.faceCells.clear(); this.farCells.clear();
  }
}
