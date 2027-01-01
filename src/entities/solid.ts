import type { V3 } from '../core/math';

/* People are solid to the player: nobody can be walked through. */
/** How near two people can come, from middle to middle. */
export const SHOULDER = 0.62;
export interface Bulk { x: number; y: number; z: number; /** Room it takes, when it is not a person. */ r?: number }
/** Changes a step so that it slides round people instead of going through them. `slack` lets somebody squeeze past, from 0 to 1. Returns whoever is being leaned on. */
export function sidestep<T extends Bulk>(at: V3, d: { x: number; z: number }, bodies: Iterable<T>, dt: number, slack = 0): T | null {
  let hit: T | null = null; for (const b of bodies) {
    if (Math.abs(b.y - at.y) > 1.4) continue; const R = (b.r ?? SHOULDER) * (1 - slack * 0.65); let x = at.x + d.x - b.x, z = at.z + d.z - b.z, L = Math.hypot(x, z); if (L >= R) continue;
    if (L < 0.02) { x = at.x - b.x || 0.01; z = at.z - b.z || 0.01; L = Math.hypot(x, z); } x /= L; z /= L; const into = Math.max(0, -(d.x * x + d.z * z)), out = Math.min(R - L, into + 2.4 * dt); d.x += x * out; d.z += z * out; if (into > 0.2 * dt) hit = b;
  }
  return hit;
}

/** Something long, such as an animal or somebody lying down: a row of circles along `yaw`, from `back` to `front` metres of its middle, each with radius `r` to its skin. */
export function row(out: Bulk[], x: number, y: number, z: number, yaw: number, back: number, front: number, r: number) { const n = Math.max(1, Math.ceil((front - back) / Math.max(0.35, r * 0.9))), sx = Math.sin(yaw), sz = Math.cos(yaw); for (let i = 0; i <= n; i++) { const k = back + ((front - back) * i) / n; out.push({ x: x + sx * k, y, z: z + sz * k, r: r + 0.3 }); } }

/** What one person can do to a standing vehicle, in newtons: a stroll against it, or leaning in with everything. */
export const EFFORT = { walk: 190, run: 620 };
/** Speed in m/s at which nobody can push any harder. */
export const SHOVE_TOP = 1.3;
/** Force that sets a rolling vehicle in motion. Tyres only roll ahead and back, so pushing at the side does nothing. */
export function rolling(mass: number, effort: number, along: number, speed: number, resist = 0.21) {
  const f = effort * Math.abs(along), hold = mass * resist; if (Math.abs(along) < 0.5 || f <= hold) return 0; return (f - hold) * Math.sign(along) * Math.max(0, 1 - Math.max(0, speed * Math.sign(along)) / SHOVE_TOP);
}
