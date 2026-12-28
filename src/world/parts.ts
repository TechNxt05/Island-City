import type { Geo, RGB } from '../gfx/geo';
import type { V3 } from '../core/math';
import { GROUPS, RAPIER, type Physics } from '../physics/physics';

/** Round bar between two points. */
export function tube(g: Geo, a: V3, b: V3, r: number, col: RGB, seg = 5, flag = 255) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz) || 1, h = Math.hypot(dx, dz) / L, half = Math.atan2(h, dy / L) / 2, k = h > 1e-5 ? Math.sin(half) / (h * L) : 0;
  g.cyl(a.x, a.y, a.z, r, r, L, col, { seg, caps: false, flag, q: h > 1e-5 ? { x: dz * k, y: 0, z: -dx * k, w: Math.cos(half) } : { x: dy < 0 ? 1 : 0, y: 0, z: 0, w: dy < 0 ? 0 : 1 } });
}
/** Eight corners of a level-sided beam from a to b: `w` to each side, from `y0` to `y1` above the line, moved `off` to the left of travel. */
export function beam(a: V3, b: V3, w: number, y0: number, y1: number, off = 0): V3[] {
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, nx = dz / L, nz = -dx / L, P = (p: V3, s: number, y: number) => ({ x: p.x + nx * (off + s * w), y: p.y + y, z: p.z + nz * (off + s * w) });
  return [P(a, -1, y0), P(a, 1, y0), P(a, 1, y1), P(a, -1, y1), P(b, -1, y0), P(b, 1, y0), P(b, 1, y1), P(b, -1, y1)];
}
const FACES = [[7, 6, 2, 3], [1, 5, 4, 0], [2, 6, 5, 1], [4, 7, 3, 0], [3, 2, 1, 0], [5, 6, 7, 4]];
/** Draws a beam. Ends are left out unless asked for, since beams usually meet end to end. */
export function drawBeam(g: Geo, c: V3[], col: RGB, o: { top?: RGB; ends?: boolean; flag?: number } = {}) { for (let i = 0; i < (o.ends ? 6 : 4); i++) { const [a, b, d, e] = FACES[i]; g.quad(c[a], c[b], c[d], c[e], i ? col : o.top ?? col, o.flag); } }
/** Solid shape around some corners. `raised` parts hang over streets, so looking for the ground passes through them. */
export function hull(p: Physics, c: V3[], raised = true, friction = 0.9) { const h = RAPIER.ColliderDesc.convexHull(new Float32Array(c.flatMap((q) => [q.x, q.y, q.z]))); if (h) p.world.createCollider(h.setCollisionGroups(raised ? GROUPS.raised : GROUPS.static).setFriction(friction)); }
