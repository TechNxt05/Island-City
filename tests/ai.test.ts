import { beforeAll, describe, expect, it } from 'vitest';
import { GROUPS, Physics, RAPIER, STEP } from '../src/physics/physics';
import { CarBody } from '../src/physics/car';
import { DEFS } from '../src/entities/vehicleDefs';
import { GRID, HALF } from '../src/world/layout';
import { buildTerrain, heightAt, rapierHeights } from '../src/world/terrain';
import { PathFollower } from '../src/game/driver';
import { raceById } from '../src/game/raceDefs';
import { yawOf } from '../src/core/math';
import type { Vehicle } from '../src/entities/vehicle';
let H: Float32Array; beforeAll(async () => { await Physics.create(); buildTerrain(); H = rapierHeights(); });
/** Races one AI car round a line on the real terrain. */
function lap(race: string, id: string, pace: number, max = 260) {
  const p = new Physics(); p.world.createCollider(RAPIER.ColliderDesc.heightfield(GRID - 1, GRID - 1, H, { x: HALF * 2, y: 1, z: HALF * 2 }).setCollisionGroups(GROUPS.static).setFriction(0.9)); const d = raceById(race), n = d.line.length, a = d.line[d.start], b = d.line[(d.start + 1) % n], h = DEFS[id].handling!;
  const c = new CarBody(p, { ...h, half: { x: 1, y: 0.5, z: 2.1 }, cy: 0.95, wheelR: 0.42, track: 0.8, front: 1.25, rear: -1.25 }, { x: a.x, y: heightAt(a.x, a.z) + 0.6, z: a.z }, Math.atan2(b.x - a.x, b.z - a.z)); const v = { get pos() { return c.pos; }, get speed() { return c.speed; }, get yaw() { return yawOf(c.rot); }, phys: c } as unknown as Vehicle;
  const f = new PathFollower(d.line, d.loop); f.i = d.start; let prog = 0, last = d.start, t = 0, off = 0, resets = 0; p.onBefore((dt) => c.step(dt));
  while (t < max) { f.drive(v, Math.min(f.cornerSpeed(16, h.grip * 7.4) * pace, h.top * pace), STEP, 7); p.step(); t += STEP; const e = f.advance(c.pos); off = Math.max(off, e); let k = f.i - last; if (d.loop) { if (k < -n / 2) k += n; if (k > n / 2) k -= n; } prog += k; last = f.i; if (f.reverse > 1.4) resets++; if (prog >= (d.loop ? n : n - 3)) break; } return { t, off, resets, done: prog >= (d.loop ? n : n - 3) };
}
describe('AI drivers', () => {
  for (const [race, id, pace, width] of [['trial', 'hatch', 0.86, 13], ['trial', 'sports', 1, 13], ['trial', 'formula', 0.96, 14], ['downtown', 'sports', 0.88, 9], ['coast', 'sports', 0.9, 14], ['hill', 'suv', 0.85, 9], ['hill', 'pickup', 0.8, 9]] as const) it(`${id} completes ${race}`, () => { const r = lap(race, id, pace); console.log(race.padEnd(9), id.padEnd(8), r.t.toFixed(1), 's, widest', r.off.toFixed(1), 'm, stuck', r.resets); expect(r.done).toBe(true); expect(r.off).toBeLessThan(width); expect(r.resets).toBe(0); }, 30000);
});
