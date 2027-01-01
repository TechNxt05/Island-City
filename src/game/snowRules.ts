import { clamp, damp, wrapAngle } from '../core/math';
import { LAKE } from '../world/layout';
import { PISTE } from '../world/winter';

/* Skiing, sledging and skating. No engine code, so it can be tested alone. */
export interface Slider { x: number; y: number; z: number; yaw: number; vx: number; vy: number; vz: number; air: number; /** How hard it leans into a turn. */ edge: number }
export const slider = (x: number, y: number, z: number, yaw: number): Slider => ({ x, y, z, yaw, vx: 0, vy: 0, vz: 0, air: 0, edge: 0 });
export interface Runner { /** Sideways grip of the edges. */ grip: number; turn: number; rub: number; drag: number; push: number; brake: number }
export const SKIS: Runner = { grip: 5.5, turn: 1.9, rub: 0.045, drag: 0.0062, push: 2.6, brake: 8 }, SLED: Runner = { grip: 2.2, turn: 1.25, rub: 0.06, drag: 0.0052, push: 2, brake: 5 };
const G = 9.81;
/** One step on snow. `ground` gives the height, and `cover` is how much snow lies here: bare ground stops the skis. `tuck` is 1 when crouched. */
export function slide(s: Slider, m: { x: number; y: number; jump: boolean }, r: Runner, dt: number, ground: (x: number, z: number) => number, cover: number) {
  const e = 0.8, gx = (ground(s.x + e, s.z) - ground(s.x - e, s.z)) / (2 * e), gz = (ground(s.x, s.z + e) - ground(s.x, s.z - e)) / (2 * e), n2 = 1 + gx * gx + gz * gz, on = s.air <= 0, v = Math.hypot(s.vx, s.vz); let sp = v;
  s.yaw += -m.x * r.turn * (on ? clamp(0.55 + v / 12, 0, 1) * clamp(1.25 - v / 70, 0.6, 1) : 0.7) * dt; s.edge += (-m.x * clamp(v / 11, 0, 1) - s.edge) * damp(7, dt);
  if (on) {
    s.vx -= (gx / n2) * G * dt; s.vz -= (gz / n2) * G * dt; const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw); let along = s.vx * fx + s.vz * fz, side = s.vx * fz - s.vz * fx; /* the edges stop the skis slipping sideways, and keep most of that speed as the turn goes round */ const was = Math.abs(side); side *= Math.exp(-r.grip * dt); along += Math.sign(along || 1) * (was - Math.abs(side)) * 0.45;
    const tuck = m.y > 0.1 ? 1 : 0, rub = (r.rub + (1 - cover) * 0.9) * G + (m.y < -0.1 ? r.brake * -m.y : 0), less = Math.min(Math.abs(along), (rub + r.drag * (tuck ? 0.62 : 1) * along * along) * dt); along -= Math.sign(along) * less; if (tuck && along < 4.5) along += r.push * m.y * dt * (1 + cover); if (along < -3) along = -3; s.vx = fx * along + fz * side; s.vz = fz * along - fx * side; sp = Math.hypot(s.vx, s.vz);
    s.vy = gx * s.vx + gz * s.vz; if (m.jump) { s.vy = Math.max(0, s.vy) + 4.4; s.air = 0.001; }
  } else s.vy -= G * dt;
  s.x += s.vx * dt; s.z += s.vz * dt; const h = ground(s.x, s.z), y = s.y + s.vy * dt; let land = 0;
  if (s.air > 0) { s.air += dt; if (y <= h) { land = s.air; s.air = 0; s.y = h; } else s.y = y; } else if (y - G * dt * dt * 0.5 > h + 0.05 + sp * 0.0015) { s.air = dt; s.y = y; } else s.y = h;
  return land;
}
/** Skating: a push glides for a long time. Returns true at the edge of the ice. */
export function skate(s: Slider, m: { x: number; y: number }, dt: number) {
  const v = Math.hypot(s.vx, s.vz); s.yaw += -m.x * 2.3 * clamp(1.15 - v / 24, 0.5, 1) * dt; s.edge += (-m.x * clamp(v / 7, 0, 1) - s.edge) * damp(6, dt); const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw); let a = s.vx * fx + s.vz * fz, b = (s.vx * fz - s.vz * fx) * Math.exp(-6 * dt); a += (m.y > 0 ? m.y * 3.4 * Math.max(0, 1 - a / 10.5) : m.y * 6.5 * Math.sign(a) * Math.min(1, Math.abs(a))) * dt - a * 0.1 * dt; s.vx = fx * a + fz * b; s.vz = fz * a - fx * b; s.x += s.vx * dt; s.z += s.vz * dt; return rim(s.x, s.z) > RIM;
}
export const RIM = 1.02; export const rim = (x: number, z: number) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
/** Slalom gates down the run: a middle point, and the side to pass. */
export const SNOW_GATES = PISTE.map((p, i) => ({ ...p, i })).filter((_, i) => i > 8 && i < PISTE.length - 8 && i % 11 === 0).map((p, k) => { const a = PISTE[p.i - 1], b = PISTE[p.i + 1], L = Math.hypot(b.x - a.x, b.z - a.z), nx = (b.z - a.z) / L, nz = -(b.x - a.x) / L, o = k % 2 ? 2.2 : -2.2; return { x: p.x + nx * o, z: p.z + nz * o, nx, nz, i: p.i }; });
/** Seconds for gold, silver and bronze, and seconds added for each missed gate. */
export const RUN_MEDALS = [42, 54, 72], MISS = 2, RUN_PRIZE = [0, 90, 180, 350];
export const runGrade = (t: number) => (t <= RUN_MEDALS[0] ? 3 : t <= RUN_MEDALS[1] ? 2 : t <= RUN_MEDALS[2] ? 1 : 0);
/** The three balls of a snowman, big to small. */
export const BALLS = [0.52, 0.37, 0.25];
/** A ball picks up snow as it rolls. */
export const grow = (r: number, went: number, snow: number) => r + went * 0.045 * snow * clamp(0.3 / r, 0.4, 1.4);
/** Points along the run towards which a careful skier looks. */
export const steerTo = (s: Slider, x: number, z: number) => clamp(-wrapAngle(Math.atan2(x - s.x, z - s.z) - s.yaw) * 2, -1, 1);
