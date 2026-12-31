import type { Part } from '../gfx/geo';
import type { V3 } from '../core/math';

/** Room around the driver, measured from the body: all in the vehicle's own directions. */
export interface Fit { eye: V3; /** Half width at elbow height. */ w: number; /** Where the windscreen meets the body: height and distance forward. */ cowl: { y: number; z: number }; floor: number; roof: number; /** The wall or rear window behind. */ back: number }
/** Distance along a ray to the nearest triangle, or infinity. */
export function cast(p: Pick<Part, 'pos' | 'idx'>, o: V3, d: V3, max = 1e9): number {
  let best = max; const P = p.pos, I = p.idx; for (let i = 0; i < I.length; i += 3) {
    const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3; /* rays along an axis miss most triangles, which is quick to see */ if (!d.x && (P[a] < o.x ? P[b] < o.x && P[c] < o.x : P[b] > o.x && P[c] > o.x && P[a] > o.x)) continue; if (!d.y && (P[a + 1] < o.y ? P[b + 1] < o.y && P[c + 1] < o.y : P[b + 1] > o.y && P[c + 1] > o.y && P[a + 1] > o.y)) continue; if (!d.z && (P[a + 2] < o.z ? P[b + 2] < o.z && P[c + 2] < o.z : P[b + 2] > o.z && P[c + 2] > o.z && P[a + 2] > o.z)) continue;
    const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2], hx = d.y * e2z - d.z * e2y, hy = d.z * e2x - d.x * e2z, hz = d.x * e2y - d.y * e2x, det = e1x * hx + e1y * hy + e1z * hz; if (Math.abs(det) < 1e-9) continue;
    const f = 1 / det, sx = o.x - P[a], sy = o.y - P[a + 1], sz = o.z - P[a + 2], u = f * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) continue; const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = f * (d.x * qx + d.y * qy + d.z * qz); if (v < 0 || u + v > 1) continue; const t = f * (e2x * qx + e2y * qy + e2z * qz); if (t > 0.02 && t < best) best = t;
  } return best === max ? Infinity : best;
}
export function measure(body: Pick<Part, 'pos' | 'idx'>, eye: V3): Fit {
  const near = (o: V3, d: V3, lo: number, hi: number, miss: number) => { const t = cast(body, o, d, 6); return Math.max(lo, Math.min(hi, Number.isFinite(t) ? t : miss)); }, down = { x: 0, y: -1, z: 0 };
  let z = eye.z + 0.45, y = eye.y - 0.32; for (let k = 0; k < 40; k++) { const q = eye.z + 0.35 + k * 0.03, h = eye.y - cast(body, { x: eye.x * 0.6, y: eye.y - 0.02, z: q }, down, 6); if (h > eye.y - 0.62) { z = q; y = h; break; } }
  return { eye, w: Math.min(near({ x: 0, y: eye.y - 0.32, z: eye.z + 0.15 }, { x: 1, y: 0, z: 0 }, 0.45, 1.3, 0.75), near({ x: 0, y: eye.y - 0.45, z: eye.z + 0.3 }, { x: 1, y: 0, z: 0 }, 0.45, 1.3, 0.75)), cowl: { y, z }, floor: eye.y - near({ x: eye.x, y: eye.y - 0.3, z: eye.z + 0.2 }, down, 0.5, 1.2, 0.8) - 0.3, roof: eye.y + near(eye, { x: 0, y: 1, z: 0 }, 0.08, 1, 0.25), back: eye.z - near({ x: 0, y: eye.y - 0.1, z: eye.z }, { x: 0, y: 0, z: -1 }, 0.3, 4, 1.2) };
}
