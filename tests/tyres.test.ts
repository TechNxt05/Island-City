import { beforeAll, describe, expect, it } from 'vitest';
import { Physics, STEP } from '../src/physics/physics';
import { CarBody, PULL, loadGrip, springOf, type CarSpec } from '../src/physics/car';
import { DEF_LIST } from '../src/entities/vehicleDefs';

const base = { half: { x: 0.95, y: 0.5, z: 2.2 }, cy: 0.85, wheelR: 0.36, track: 0.78, front: 1.3, rear: -1.3 };
const drive = (spec: CarSpec) => { const p = new Physics(); p.box(0, -1, 0, 3000, 1, 3000); const c = new CarBody(p, spec, { x: 0, y: 0.2, z: 0 }); p.onBefore((dt) => c.step(dt)); return { c, run: (t: number, f?: () => void) => { for (let i = 0; i < t / STEP; i++) { p.step(); f?.(); } } }; };
const spec = (id: string): CarSpec => ({ ...DEF_LIST.find((d) => d.id === id)!.handling!, ...base });
beforeAll(() => Physics.create());

describe('tyres', () => {
  it('share the weight of a standing car evenly', () => { const { c, run } = drive(spec('sedan')); c.controls.brake = 0.02; run(3); const all = c.tyres.reduce((a, t) => a + t.load, 0); expect(all / (c.spec.mass * PULL)).toBeGreaterThan(0.9); expect(all / (c.spec.mass * PULL)).toBeLessThan(1.1); for (const t of c.tyres) { expect(t.touch).toBe(true); expect(t.load / all).toBeGreaterThan(0.2); } });
  it('take weight at the back when pulling away and at the front when braking', () => { const { c, run } = drive(spec('sports')); run(1); c.controls.throttle = 1; let back = 0; run(1.2, () => { back = Math.max(back, c.tyres[2].load + c.tyres[3].load - c.tyres[0].load - c.tyres[1].load); }); expect(back).toBeGreaterThan(c.spec.mass * 0.5); run(2); c.controls.throttle = 0; c.controls.brake = 1; let front = 0; run(0.6, () => { front = Math.max(front, c.tyres[0].load + c.tyres[1].load - c.tyres[2].load - c.tyres[3].load); }); expect(front).toBeGreaterThan(c.spec.mass * 0.5); expect(c.gAhead).toBeLessThan(-0.5); });
  it('lean on the outside wheels in a corner', () => { const { c, run } = drive(spec('gtr')); run(1); c.controls.throttle = 1; run(2); c.controls.throttle = 0.4; c.controls.steer = 1; run(0.7); const left = c.tyres[0].load + c.tyres[2].load, right = c.tyres[1].load + c.tyres[3].load; /* steering right presses the left side */ expect(left).toBeGreaterThan(right * 1.1); expect(Math.abs(c.gSide)).toBeGreaterThan(0.4); for (const t of c.tyres) { expect(t.used).toBeGreaterThanOrEqual(0); expect(t.used).toBeLessThanOrEqual(1); } });
  it('gain less and less grip as more weight presses on them', () => { expect(loadGrip(1000, 1000)).toBe(1); expect(loadGrip(2000, 1000)).toBeLessThan(1); expect(2000 * loadGrip(2000, 1000)).toBeGreaterThan(1000); expect(loadGrip(200, 1000)).toBeGreaterThan(1); });
  it('sit on harder springs in racing cars than in family cars, and every car still stands still', () => { expect(springOf(spec('formula'))).toBeGreaterThan(springOf(spec('sports'))); expect(springOf(spec('sports'))).toBeGreaterThan(springOf(spec('van'))); for (const id of ['formula', 'hyper', 'sports', 'van']) { const { c, run } = drive(spec(id)); c.controls.brake = 0.02; run(2); let lo = 9, hi = -9; run(2, () => { lo = Math.min(lo, c.pos.y); hi = Math.max(hi, c.pos.y); }); expect(hi - lo).toBeLessThan(0.002); } });
});
