import { beforeAll, expect, it } from 'vitest';
import { GROUPS, Physics, RAPIER } from '../src/physics/physics';
import { CarBody } from '../src/physics/car';
import { DEFS } from '../src/entities/vehicleDefs';

beforeAll(async () => { await RAPIER.init(); });
/** A car placed on a hillside once lost its physics for good on the very first step. */
it('drives off after being placed on a slope at any height', () => {
  const h = DEFS.suv.handling!, spec = { ...h, half: { x: 0.85, y: 0.6, z: 2.2 }, cy: 1, wheelR: 0.4, track: 0.8, front: 1.35, rear: -1.35 };
  for (const deg of [4, 9, 15]) for (const lift of [0, 0.1, 0.25, 0.5]) {
    const p = new Physics(), a = (deg * Math.PI) / 360; p.world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0).setRotation({ x: Math.sin(a), y: 0, z: 0, w: Math.cos(a) }).setCollisionGroups(GROUPS.static));
    p.step(); // the ground can only be felt after a step
    const c = new CarBody(p, spec, { x: 0, y: lift, z: 0 }, Math.PI / 2); p.onBefore((dt) => c.step(dt)); for (let i = 0; i < 60; i++) p.step(); expect(c.body.isEnabled()).toBe(true); expect(Number.isFinite(c.pos.x + c.pos.y + c.pos.z)).toBe(true);
    c.controls.throttle = 1; const x = c.pos.x; for (let i = 0; i < 120; i++) p.step(); expect(Math.abs(c.pos.x - x), `${deg} degrees, ${lift} m`).toBeGreaterThan(5);
  }
});
