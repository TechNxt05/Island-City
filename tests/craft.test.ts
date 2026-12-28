import { beforeAll, describe, expect, it } from 'vitest';
import { Physics, STEP } from '../src/physics/physics';
import { CarBody } from '../src/physics/car';
import { CraftBody } from '../src/physics/craft';
import { DEF_LIST, DEFS } from '../src/entities/vehicleDefs';
import { rotate } from '../src/core/math';
import { waveHeight } from '../src/world/waves';

beforeAll(async () => { await Physics.create(); });
function sim(id: string, water: boolean, y = 0.5) {
  const p = new Physics(); let t = 0; if (!water) p.box(0, -1, 0, 5000, 1, 5000); else p.box(0, -41, 0, 5000, 1, 5000);
  const c = new CraftBody(p, DEFS[id].craft!, { water: (x, z) => (water ? waveHeight(x, z, t) : -99), ground: () => (water ? -40 : 0) }, { x: 0, y, z: 0 }); c.running = true; p.onBefore((dt) => { t += dt; c.step(dt); });
  return { c, run: (s: number, f?: () => void) => { for (let i = 0; i < s / STEP; i++) { f?.(); p.step(); } }, y: () => c.body.translation().y, up: () => rotate(c.body.rotation(), { x: 0, y: 1, z: 0 }).y };
}
describe('every road vehicle', () => {
  it('drives, corners upright and stops', () => {
    for (const d of DEF_LIST.filter((q) => q.handling)) {
      const p = new Physics(); p.box(0, -1, 0, 5000, 1, 5000); const bike = d.cls === 'bike', r = bike ? 0.34 : 0.43;
      const c = new CarBody(p, { ...d.handling!, half: bike ? { x: 0.3, y: 0.5, z: 0.95 } : { x: 1.05, y: 0.55, z: 2.2 }, cy: 0.95, wheelR: r, track: bike ? 0.22 : 0.8, front: bike ? 0.72 : 1.3, rear: bike ? -0.72 : -1.3, bike }, { x: 0, y: 0.5, z: 0 }); p.onBefore((dt) => c.step(dt));
      const run = (s: number, f?: () => void) => { for (let i = 0; i < s / STEP; i++) { f?.(); p.step(); } }; let up = 1; const chk = () => { up = Math.min(up, rotate(c.body.rotation(), { x: 0, y: 1, z: 0 }).y); };
      run(1); c.controls.throttle = 1; run(12, chk); const top = c.speed; c.controls.steer = 1; run(2, chk); c.controls.steer = -1; run(2, chk); c.controls.steer = 0; c.controls.throttle = -1; let stop = 99, t = 0; run(9, () => { t += STEP; if (c.speed < 0.5) stop = Math.min(stop, t); chk(); });
      console.log(d.id.padEnd(11), 'top', (top * 3.6).toFixed(0), 'km/h stop', stop.toFixed(1), 's minUp', up.toFixed(2)); expect(top, d.id).toBeGreaterThan(d.handling!.top * 0.75); expect(up, d.id).toBeGreaterThan(0.8); expect(stop, d.id).toBeLessThan(7);
    }
  });
});
describe('craft', () => {
  it('boats float level, plane along and turn', () => { for (const id of ['speedboat', 'raceboat', 'fishing', 'jetski']) { const s = sim(id, true); s.run(5); const rest = s.y(); expect(Math.abs(rest), id).toBeLessThan(1.2); s.c.controls.throttle = 1; let up = 1; s.run(10, () => { up = Math.min(up, s.up()); }); const v = s.c.speed; s.c.controls.steer = 1; s.run(3, () => { up = Math.min(up, s.up()); }); console.log(id, 'rest y', rest.toFixed(2), 'speed', v.toFixed(1), 'minUp', up.toFixed(2)); expect(v, id).toBeGreaterThan(DEFS[id].craft!.top * 0.55); expect(up, id).toBeGreaterThan(0.75); } });
  it('helicopter takes off, hovers, flies and lands', () => { const s = sim('heli', false); s.run(3); s.c.controls.lift = 1; s.run(4); const h = s.y(); s.c.controls.lift = 0; s.run(3); const hov = s.y(); s.run(3); console.log('heli', h.toFixed(1), 'hover drift', (s.y() - hov).toFixed(2)); expect(h).toBeGreaterThan(15); expect(Math.abs(s.y() - hov)).toBeLessThan(1); s.c.controls.throttle = 1; s.run(5); expect(s.c.speed).toBeGreaterThan(25); s.c.controls.throttle = 0; s.c.controls.lift = -1; s.run(12); expect(s.y()).toBeLessThan(0.6); expect(s.up()).toBeGreaterThan(0.95); });
  it('planes need speed to fly, climb, turn and land on their belly line', () => { for (const id of ['prop', 'jet']) { const s = sim(id, false); s.run(3); s.c.controls.throttle = 1; s.c.controls.lift = 1; let off = 0, t = 0; s.run(14, () => { t += STEP; if (!off && s.y() > 3) off = s.c.body.translation().z; }); console.log(id, 'takeoff run', off.toFixed(0), 'm, height', s.y().toFixed(0), 'speed', s.c.speed.toFixed(0)); expect(off, id).toBeGreaterThan(30); expect(off, id).toBeLessThan(420); expect(s.y()).toBeGreaterThan(40); s.c.controls.lift = 0; s.c.controls.throttle = 0; s.run(3); const y0 = s.y(); s.run(5); expect(Math.abs(s.y() - y0), id).toBeLessThan(9); s.c.controls.lift = -0.35; s.c.controls.throttle = -0.4; s.run(75); console.log("  landed y", s.y().toFixed(2), 'up', s.up().toFixed(2)); expect(s.y()).toBeLessThan(1); expect(s.up()).toBeGreaterThan(0.9); } });
  it('submarine dives, holds and surfaces', () => { const s = sim('sub', true, -1); s.run(3); s.c.controls.lift = -1; s.run(4); const d = s.y(); s.c.controls.lift = 0; s.run(4); console.log('sub depth', d.toFixed(1), 'held', s.y().toFixed(1)); expect(d).toBeLessThan(-12); expect(Math.abs(s.y() - d)).toBeLessThan(4); s.c.controls.lift = 1; s.run(12); expect(s.y()).toBeGreaterThan(-3); expect(s.y()).toBeLessThan(0.5); });
});
