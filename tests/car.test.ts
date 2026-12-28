import { beforeAll, describe, expect, it } from 'vitest';
import { Physics, STEP } from '../src/physics/physics';
import { CarBody, type CarSpec } from '../src/physics/car';
import { rotate, yawOf } from '../src/core/math';

const sedan: CarSpec = { mass: 1300, half: { x: 0.95, y: 0.5, z: 2.2 }, cy: 0.85, wheelR: 0.42, track: 0.78, front: 1.25, rear: -1.25, accel: 9, top: 42, brake: 22, steer: 0.6, grip: 2.2, drive: 'rear', offroad: 0.3 };
let mk: () => { p: Physics; c: CarBody; run: (t: number, f?: () => void) => void };
beforeAll(async () => {
  await Physics.create();
  mk = () => {
    const p = new Physics(); p.box(0, -1, 0, 3000, 1, 3000);
    const c = new CarBody(p, sedan, { x: 0, y: 0.6, z: 0 });
    p.onBefore((dt) => c.step(dt));
    return { p, c, run: (t, f) => { for (let i = 0; i < t / STEP; i++) { f?.(); p.step(); } } };
  };
});
const upY = (c: CarBody) => rotate(c.rot, { x: 0, y: 1, z: 0 }).y;

describe('car handling', () => {
  it('settles on its wheels and goes to sleep', () => {
    const { c, run } = mk(); run(5);
    console.log('rest y', c.pos.y.toFixed(3), 'grounded', c.grounded);
    expect(Math.abs(c.pos.y)).toBeLessThan(0.12); expect(upY(c)).toBeGreaterThan(0.99); expect(c.body.isSleeping()).toBe(true);
  });
  it('accelerates forward, tops out and brakes', () => {
    const { c, run } = mk(); run(1); c.controls.throttle = 1; let t100 = 0, t = 0;
    run(20, () => { t += STEP; if (!t100 && c.speed > 27.8) t100 = t; });
    const top = c.speed; c.controls.throttle = -1; let z0 = c.pos.z, stop = 0;
    run(8, () => { if (!stop && c.speed < 0.5) stop = c.pos.z - z0; });
    console.log('0-100', t100.toFixed(1), 's top', (top * 3.6).toFixed(0), 'km/h stop', stop.toFixed(0), 'm reverse', c.speed.toFixed(1));
    expect(t100).toBeGreaterThan(2); expect(t100).toBeLessThan(7); expect(top * 3.6).toBeGreaterThan(125); expect(stop).toBeGreaterThan(10); expect(stop).toBeLessThan(70); expect(c.speed).toBeLessThan(-3);
  });
  it('turns right for positive steer without rolling at any speed', () => {
    for (const v of [6, 15, 25, 38]) {
      const { c, run } = mk(); run(1); c.controls.throttle = 1; run(14, () => { c.controls.throttle = c.speed < v ? 1 : 0.2; });
      c.controls.steer = 1; const y0 = yawOf(c.rot); let minUp = 1, turned = 0, last = y0;
      run(2, () => { minUp = Math.min(minUp, upY(c)); const y = yawOf(c.rot); turned += Math.atan2(Math.sin(y - last), Math.cos(y - last)); last = y; });
      console.log('v', v, 'turned', (turned * 57.3).toFixed(0), 'deg in 2 s; speed after', c.speed.toFixed(1), 'slip', c.slip.toFixed(1), 'minUp', minUp.toFixed(2));
      expect(turned).toBeLessThan(-0.35); expect(minUp).toBeGreaterThan(0.85);
    }
  });
  it('handbrake makes the rear slide', () => {
    const { c, run } = mk(); run(1); c.controls.throttle = 1; run(4); c.controls.steer = 1; c.controls.handbrake = true; let slip = 0;
    run(1.2, () => { slip = Math.max(slip, Math.abs(c.slip)); });
    console.log('handbrake slip', slip.toFixed(1)); expect(slip).toBeGreaterThan(3); expect(upY(c)).toBeGreaterThan(0.85);
  });
});

describe('staying upright', () => {
  it('levels out in the air instead of rolling over', () => {
    for (const [x, z] of [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) { const { c, run } = mk(); c.body.setTranslation({ x: 0, y: 25, z: 0 }, true); c.body.setRotation({ x, y: 0, z, w: Math.sqrt(1 - x * x - z * z) }, true); const before = upY(c); run(1.2); expect(upY(c), `${x},${z}`).toBeGreaterThan(before + 0.1); }
  });
  it('recovers from its roof when the driver keeps trying', () => { const { c, run } = mk(); c.body.setTranslation({ x: 0, y: 2, z: 0 }, true); c.body.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true); run(1.5); expect(upY(c)).toBeLessThan(0); c.controls.throttle = 1; run(5); expect(upY(c)).toBeGreaterThan(0.95); });
});
