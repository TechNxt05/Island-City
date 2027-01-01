import RAPIER from '@dimforge/rapier3d-compat';
import type { V3 } from '../core/math';

export { RAPIER };
export const STEP = 1 / 60;

/** Collision groups: membership in the high 16 bits, filter in the low 16. */
const G = { STATIC: 1, DYNAMIC: 2, PLAYER: 4, PED: 8, SENSOR: 16, RAISED: 32 };
const grp = (m: number, f: number) => (m << 16) | f;
export const GROUPS = {
  static: grp(G.STATIC, 0xffff),
  /** Bridges, tracks and platforms above other ground. Solid like the map, but `ground` looks past them. */
  raised: grp(G.RAISED, 0xffff),
  dynamic: grp(G.DYNAMIC, 0xffff),
  player: grp(G.PLAYER, G.STATIC | G.RAISED | G.DYNAMIC),
  ped: grp(G.PED, G.STATIC | G.RAISED),
  /** Large animals: solid for vehicles, ignored by people and by shots, which use their own test. */
  beast: grp(G.PED, G.DYNAMIC),
  /** Query filters */
  hitWorld: grp(0xffff, G.STATIC | G.RAISED),
  ground: grp(0xffff, G.STATIC),
  hitSolid: grp(0xffff, G.STATIC | G.RAISED | G.DYNAMIC),
};

export class Physics {
  world: RAPIER.World;
  private acc = 0;
  private before: ((dt: number) => void)[] = [];
  private after: ((dt: number) => void)[] = [];
  /** Fraction between the last two steps, used to interpolate rendering. */
  alpha = 0;
  constructor() { this.world = new RAPIER.World({ x: 0, y: -14, z: 0 }); this.world.timestep = STEP;
    // Rapier re-scans every collider after each step in case a soft body was cut. We have none, and thousands of walls.
    (this.world as unknown as { mapNewSoftBodies(): void }).mapNewSoftBodies = () => {};
  }

  static async create() { await RAPIER.init(); return new Physics(); }
  onBefore(f: (dt: number) => void) { this.before.push(f); }
  onAfter(f: (dt: number) => void) { this.after.push(f); }

  step() { for (const f of this.before) f(STEP); this.world.step(); for (const f of this.after) f(STEP); }
  /** Advances by real time. At most 4 steps, so a slow frame slows the game instead of spiralling. */
  update(dt: number) {
    this.acc = Math.min(this.acc + dt, STEP * 4);
    while (this.acc >= STEP) { this.step(); this.acc -= STEP; }
    this.alpha = this.acc / STEP;
  }

  box(x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw = 0, friction = 0.8) {
    return this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z)
      .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setCollisionGroups(GROUPS.static).setFriction(friction));
  }
  /** A rounded rock. */
  ellipsoid(x: number, y: number, z: number, rx: number, ry: number, rz: number) { const p: number[] = []; for (let j = 0; j <= 4; j++) for (let i = 0; i < (j % 4 ? 8 : 1); i++) { const b = (j / 4) * Math.PI, t = (i / 8) * Math.PI * 2; p.push(x + Math.sin(b) * Math.cos(t) * rx, y + Math.cos(b) * ry, z + Math.sin(b) * Math.sin(t) * rz); } const h = RAPIER.ColliderDesc.convexHull(new Float32Array(p)); if (h) this.world.createCollider(h.setCollisionGroups(GROUPS.static).setFriction(0.8)); }
  /** A rock in the very shape it is drawn in. `at` gives the surface for u round and v from top to bottom, both 0 to 1. */
  hull(at: (u: number, v: number) => V3, round = 12, down = 7) { const p: number[] = []; for (let j = 0; j <= down; j++) for (let i = 0; i < (j % down ? round : 1); i++) { const q = at(i / round, j / down); p.push(q.x, q.y, q.z); } const h = RAPIER.ColliderDesc.convexHull(new Float32Array(p)); if (h) this.world.createCollider(h.setCollisionGroups(GROUPS.static).setFriction(0.8)); }
  /** A bent sheet, such as a cliff, solid exactly where it is drawn. */
  sheet(nu: number, nv: number, at: (u: number, v: number) => V3) { const p: number[] = [], n: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = at(i / nu, j / nv); p.push(q.x, q.y, q.z); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; n.push(a, b, a + 1, a + 1, b, b + 1); } this.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(p), new Uint32Array(n)).setCollisionGroups(GROUPS.static).setFriction(0.8)); }
  /** A solid slope along x: from its foot at `a` up to its head at `b`, as wide as their z apart. */
  wedge(a: [number, number, number], b: [number, number, number]) { const p: number[] = []; for (const z of [a[2], b[2]]) p.push(a[0], a[1], z, b[0], a[1], z, b[0], b[1], z); const h = RAPIER.ColliderDesc.convexHull(new Float32Array(p)); if (h) this.world.createCollider(h.setCollisionGroups(GROUPS.static).setFriction(0.8)); }
  cylinder(x: number, y: number, z: number, hh: number, r: number) {
    return this.world.createCollider(RAPIER.ColliderDesc.cylinder(hh, r).setTranslation(x, y, z).setCollisionGroups(GROUPS.static));
  }
  /** First hit with the body it belongs to, which is null for the map. */
  hit(o: V3, d: V3, max: number, groups = GROUPS.hitSolid): { t: number; body: RAPIER.RigidBody | null; n: V3 } | null { const h = this.world.castRayAndGetNormal(new RAPIER.Ray(o, d), max, true, undefined, groups); return h ? { t: h.timeOfImpact, body: h.collider.parent(), n: h.normal } : null; }
  /** Distance to the first hit, or null. */
  ray(o: V3, d: V3, max: number, groups = GROUPS.hitWorld, exclude?: RAPIER.RigidBody): number | null {
    const h = this.world.castRay(new RAPIER.Ray(o, d), max, true, undefined, groups, undefined, exclude);
    return h ? h.timeOfImpact : null;
  }
}
