import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { Physics } from '../src/physics/physics';
import { Player } from '../src/entities/player';

/** A tank with its floor at 0 and a rim at `rim`, open from -4 to 4. */
function tank(rim: number) {
  const phys = new Physics(), none = new Proxy({}, { get: () => () => undefined }); phys.box(0, -0.5, 0, 12, 0.5, 12); for (const [x, z, hx, hz] of [[0, 8, 12, 4], [0, -8, 12, 4], [8, 0, 4, 4], [-8, 0, 4, 4]]) phys.box(x, rim / 2, z, hx, rim / 2, hz);
  const pl = new Player(phys, { make: () => none } as never, { x: 0, y: 1, z: 0 }, 'x'); pl.below = (p, max) => phys.ray(p, { x: 0, y: -1, z: 0 }, max); return { phys, pl };
}
const swim = (rim: number, water: number, yaw: number, s: number, o: { jump?: boolean; up?: number } = {}) => { const { phys, pl } = tank(rim); pl.yaw = yaw; for (let i = 0; i < s * 60; i++) { pl.step(1 / 60, { x: 0, y: 1, camYaw: yaw, sprint: false, jump: !!o.jump, up: o.up ?? 0 }, water); phys.world.step(); } return pl; };

describe('swimming', () => {
  beforeAll(async () => { await RAPIER.init(); });
  it('climbs out at every side of a pool, whatever its depth', () => { for (const [rim, water] of [[2, 1.84], [1.66, 1.48], [2.2, 2.02], [3, 2.1]]) for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const pl = swim(rim, water, yaw, 5); expect(pl.pos.y, `rim ${rim} yaw ${yaw}`).toBeGreaterThan(rim - 0.1); expect(pl.swimming).toBe(false); } });
  it('gets up the steps that stand in the water of a house pool', () => { const { phys, pl } = tank(1.66); phys.wedge([-4 + 2.62, 0, -4], [-4, 1.64, 4]); pl.yaw = -Math.PI / 2; for (let i = 0; i < 360 && (pl.pos.x > -4 || pl.hauling); i++) { pl.step(1 / 60, { x: 0, y: 1, camYaw: -Math.PI / 2, sprint: false, jump: false, up: 0 }, 1.48); phys.world.step(); } expect(pl.pos.x).toBeLessThan(-4); expect(pl.pos.y).toBeGreaterThan(1.55); });
  it('cannot climb a harbour wall that is far too high', () => { const pl = swim(5, 2, 0, 4); expect(pl.pos.y).toBeLessThan(2); expect(pl.swimming).toBe(true); });
  it('dives to the floor and floats up again', () => { const { phys, pl } = tank(3); const go = (up: number, s: number) => { for (let i = 0; i < s * 60; i++) { pl.step(1 / 60, { x: 0, y: 0, camYaw: 0, sprint: false, jump: false, up }, 2.9); phys.world.step(); } }; go(0, 2); const top = pl.pos.y; go(-1, 2); expect(pl.pos.y).toBeLessThan(top - 0.9); go(0, 3); expect(pl.pos.y).toBeGreaterThan(top - 0.15); });
});
