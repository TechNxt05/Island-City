import type { Pose } from '../entities/rig';
import { damp, wrapAngle } from '../core/math';

/** Small movements that make an animal look alive, laid over its moves: a swaying tail, breath, a head that turns to look, and eyelids. */
export interface Life { t: number; breath: number; look: number; nod: number; wink: number; shut: number; swing: number }
export const newLife = (seed: number): Life => ({ t: seed * 9, breath: seed * 6, look: 0, nod: 0, wink: 1 + seed * 4, shut: 0, swing: 0 });

/** Turns a chain of bones about the first one, joints included. yaw goes round the upright axis, pitch lifts or lowers. */
export function swing(p: Pose, chain: number[], yaw: number, pitch = 0) {
  const P = p.p; if (!P || !chain.length || Math.abs(yaw) + Math.abs(pitch) < 1e-4) return; const o = chain[0] * 3, ox = P[o], oy = P[o + 1], oz = P[o + 2], q = p.q, a = Math.sin(yaw / 2), b = Math.cos(yaw / 2), c = Math.sin(pitch / 2), d = Math.cos(pitch / 2), rx = b * c, ry = a * d, rz = -a * c, rw = b * d;
  for (const k of chain) {
    const j = k * 4, x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3]; q[j] = rw * x + rx * w + ry * z - rz * y; q[j + 1] = rw * y - rx * z + ry * w + rz * x; q[j + 2] = rw * z + rx * y - ry * x + rz * w; q[j + 3] = rw * w - rx * x - ry * y - rz * z;
    const i = k * 3, vx = P[i] - ox, vy = P[i + 1] - oy, vz = P[i + 2] - oz, tx = 2 * (ry * vz - rz * vy), ty = 2 * (rz * vx - rx * vz), tz = 2 * (rx * vy - ry * vx); P[i] = ox + vx + rw * tx + ry * tz - rz * ty; P[i + 1] = oy + vy + rw * ty + rz * tx - rx * tz; P[i + 2] = oz + vz + rw * tz + rx * ty - ry * tx;
  }
}
/** Swells a bone's part of the body about its joint. */
export function swell(out: Float32Array, joints: Float32Array, bone: number, sx: number, sy: number) { const m = bone * 16; for (const [r, s] of [[0, sx], [1, sy]]) { const j = joints[bone * 3 + r]; out[m + r] *= s; out[m + 4 + r] *= s; out[m + 8 + r] *= s; out[m + 12 + r] = j + (out[m + 12 + r] - j) * s; } }
export interface Parts { tail: number[]; neck: number[]; head: number[]; chest: number[] }
export function partsOf(bones: string[]): Parts { const on = (r: RegExp) => bones.flatMap((b, i) => (r.test(b) ? [i] : [])); return { tail: on(/^Tail/), neck: on(/^(Neck|Head)$/), head: on(/^Head$/), chest: on(/^(Torso|Shoulders|Back)$/) }; }
/** Advances the small movements. `size` is how tall it is, `effort` runs from 0 at rest to 1 at a run, `to` is where it looks, relative to its body, or null. */
export function live(l: Life, dt: number, size: number, effort: number, to: number | null, turn: number, sleepy: boolean, rnd = Math.random) {
  const pace = 1 / Math.sqrt(Math.max(0.5, size)); l.t += dt * pace * (1.6 + effort * 2.5); l.breath += dt * Math.PI * 2 * pace * (0.42 + effort * 0.9); l.swing += (Math.max(-0.5, Math.min(0.5, -turn * 0.45)) - l.swing) * damp(2.4, dt);
  const want = to == null || Math.abs(to) > 2.2 ? Math.sin(l.t * 0.31) * 0.16 * (1 - effort) : Math.max(-0.75, Math.min(0.75, to)); l.look += wrapAngle(want - l.look) * damp(2.2, dt); l.nod = Math.sin(l.t * 0.47 + 2) * 0.05 * (1 - effort);
  l.wink -= dt; if (l.wink < -0.26) l.wink = rnd() < 0.2 ? 0.2 : 2 + rnd() * 5; l.shut = sleepy ? Math.min(1, l.shut + dt * 1.2) : l.wink < 0 ? Math.sin((-l.wink / 0.26) * Math.PI) : 0;
}
/** Bends the pose: the wave runs down the tail, and the neck carries half of each look. */
export function bend(p: Pose, l: Life, b: Parts, effort: number, long: boolean) {
  for (let i = 0; i < b.tail.length; i++) swing(p, b.tail.slice(i), Math.sin(l.t * 1.25 - i * 0.75) * (0.045 + effort * 0.03) + l.swing * 0.16, Math.sin(l.t * 0.8 - i * 0.6) * 0.014); const n = long ? 0.35 : 0.5; swing(p, b.neck, l.look * n, l.nod); swing(p, b.head, l.look * (1 - n) * 0.8, l.nod * 0.6);
}
