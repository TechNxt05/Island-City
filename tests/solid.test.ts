import { beforeAll, describe, expect, it } from 'vitest';
import { Physics, STEP } from '../src/physics/physics';
import { CarBody, type CarSpec } from '../src/physics/car';
import { EFFORT, SHOULDER, rolling, row, sidestep, type Bulk } from '../src/entities/solid';

const spec = (mass: number): CarSpec => ({ mass, half: { x: 0.95, y: 0.5, z: 2.2 }, cy: 0.85, wheelR: 0.42, track: 0.78, front: 1.25, rear: -1.25, accel: 9, top: 42, brake: 22, steer: 0.6, grip: 2.2, drive: 'rear', offroad: 0.3 });
beforeAll(async () => { await Physics.create(); });
/** Metres a parked car moves when leaned on for some seconds. */
function lean(mass: number, x: number, z: number, t: number, handbrake = true) {
  const p = new Physics(); p.box(0, -1, 0, 300, 1, 300); const c = new CarBody(p, spec(mass), { x: 0, y: 0.6, z: 0 }); c.controls.handbrake = handbrake; p.onBefore((dt) => c.step(dt)); for (let i = 0; i < 180; i++) p.step(); const a = { ...c.pos }; for (let i = 0; i < t / STEP; i++) { c.shove = { x, z }; p.step(); } const b = c.pos, v = c.speed; for (let i = 0; i < 180; i++) p.step(); return { moved: Math.hypot(b.x - a.x, b.z - a.z), v, after: Math.abs(c.speed) };
}
describe('pushing cars', () => {
  it('needs real effort, and heavy ones do not move at all', () => {
    expect(lean(1300, 0, EFFORT.walk, 4).moved).toBeLessThan(0.05); const s = lean(1300, 0, EFFORT.run, 4); expect(s.moved).toBeGreaterThan(0.4); expect(s.moved).toBeLessThan(4); expect(s.v).toBeLessThan(1.35); expect(s.after).toBeLessThan(0.1);
    expect(lean(3200, 0, EFFORT.run, 4).moved).toBeLessThan(0.05); expect(lean(1300, EFFORT.run, 0, 4).moved).toBeLessThan(0.08);
  });
  it('moves light things sooner than heavy ones', () => { expect(rolling(700, 400, 1, 0) / 700).toBeGreaterThan(rolling(1500, 400, 1, 0) / 1500); expect(rolling(1300, 620, 1, 1.3)).toBe(0); expect(rolling(1300, 620, -1, 0)).toBeLessThan(0); });
});
describe('solid people', () => {
  const walk = (x: number, t = 3, slack = 0) => { const at = { x, y: 0, z: -2 }, who = [{ x: 0, y: 0, z: 0 }]; let least = 9; for (let i = 0; i < t / STEP; i++) { const d = { x: 0, z: 3.4 * STEP }; sidestep(at, d, who, STEP, slack); at.x += d.x; at.z += d.z; least = Math.min(least, Math.hypot(at.x, at.z)); } return { at, least }; };
  it('cannot be walked through, but walked round', () => { for (const x of [0, 0.1, 0.3, 0.5]) expect(walk(x).least).toBeGreaterThan(SHOULDER - 0.03); expect(walk(0.3).at.z).toBeGreaterThan(1); });
  it('eases somebody out who already overlaps, without a jump', () => { const at = { x: 0.1, y: 0, z: 0 }, d = { x: 0, z: 0 }; sidestep(at, d, [{ x: 0, y: 0, z: 0 }], STEP); expect(d.x).toBeGreaterThan(0); expect(d.x).toBeLessThan(0.06); });
  it('ignores people on another floor', () => { const d = { x: 0, z: 0.05 }; expect(sidestep({ x: 0, y: 3, z: 0 }, d, [{ x: 0, y: 0, z: 0.1 }], STEP)).toBeNull(); expect(d.z).toBe(0.05); });
  it('cannot walk through somebody lying down or a large animal, from any side', () => { for (const [back, front, r] of [[-1.75, 0.05, 0.24], [-1.5, 1.5, 0.8]]) for (let a = 0; a < 6.2; a += 0.5) { const who: Bulk[] = []; row(who, 0, 0, 0, 0.7, back, front, r); const mid = (back + front) / 2, m = { x: Math.sin(0.7) * mid, z: Math.cos(0.7) * mid }, at = { x: m.x + Math.sin(a) * 4, y: 0, z: m.z + Math.cos(a) * 4 }; let least = 9; for (let i = 0; i < 3 / STEP; i++) { const d = { x: -Math.sin(a) * 3.4 * STEP, z: -Math.cos(a) * 3.4 * STEP }; sidestep(at, d, who, STEP); at.x += d.x; at.z += d.z; for (const w of who) least = Math.min(least, Math.hypot(at.x - w.x, at.z - w.z)); } expect(least).toBeGreaterThan(r + 0.2); } });
});
