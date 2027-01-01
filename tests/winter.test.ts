import { beforeAll, describe, expect, it } from 'vitest';
import { ALBA, LAKE, PADS, placeById } from '../src/world/layout';
import { buildTerrain, heightAt, slopeAt } from '../src/world/terrain';
import { FALL, PISTE, alpine, dry, iceAt, melt, pisteAt, snowAt, snowLine } from '../src/world/winter';
import { BALLS, SKIS, SLED, SNOW_GATES, grow, rim, RIM, skate, slide, slider, steerTo } from '../src/game/snowRules';

beforeAll(() => { buildTerrain(); }, 60000); const dt = 1 / 60;
const day = { night: 0, cloud: 0.2, wet: 0, winter: 0, summer: 0 };
function ride(r = SKIS, tuck = 1) { const a = PISTE[0], s = slider(a.x, heightAt(a.x, a.z), a.z, pisteAt(a.x, a.z).yaw); let t = 0, far = 0, top = 0, at = 0; while (t < 240 && at < PISTE.length - 3) { const q = pisteAt(s.x, s.z); at = Math.max(at, q.i); far = Math.max(far, q.d); const v = Math.hypot(s.vx, s.vz), p = PISTE[Math.min(PISTE.length - 1, q.i + 3 + Math.round(v / 5))]; top = Math.max(top, v); slide(s, { x: steerTo(s, p.x, p.z), y: v > 21 ? -0.5 : tuck, jump: false }, r, dt, heightAt, 1); t += dt; } return { t, far, top, at }; }
describe('snow', () => {
  it('covers the floor of the high valley in winter, spring and autumn, but not the coast', () => { for (const s of [0, 2, 3]) expect(snowAt(330, 9, -640, 0, snowLine(s)), `season ${s}`).toBeGreaterThan(0.9); expect(snowAt(330, 9, -640, 0, snowLine(1))).toBeLessThan(0.1); expect(snowAt(0, 9, 0, 0, snowLine(3))).toBe(0); expect(snowAt(ALBA.x, 200, ALBA.z, 0, snowLine(1))).toBe(1); expect(alpine(0, 0)).toBe(0); });
  it('settles in minutes and melts more slowly, fastest in the summer sun', () => { expect(1 / FALL).toBeGreaterThan(45); const noon = melt(day), night = melt({ ...day, night: 1 }), winter = melt({ ...day, winter: 1 }), summer = melt({ ...day, summer: 1 }); expect(noon).toBeLessThan(FALL); expect(1 / noon).toBeGreaterThan(150); expect(night).toBeLessThan(noon / 5); expect(winter).toBeLessThan(noon / 3); expect(summer).toBeGreaterThan(noon * 2); });
  it('dries the ground in the sun and leaves it wet at night', () => { expect(dry(day)).toBeGreaterThan(dry({ ...day, night: 1 }) * 4); });
  it('freezes the lake in winter and spring only', () => { expect([0, 1, 2, 3].map((s) => iceAt(snowLine(s)) > 0.5)).toEqual([true, false, false, true]); });
});
describe('the ski run', () => {
  it('goes down all the way and ends by the village', () => { for (let i = 1; i < PISTE.length; i++) expect(PISTE[i].y).toBeLessThanOrEqual(PISTE[i - 1].y); const e = PISTE[PISTE.length - 1]; expect(Math.hypot(e.x - LAKE.x, e.z - LAKE.z)).toBeLessThan(260); for (const p of PISTE.slice(3)) expect(Math.abs(heightAt(p.x, p.z) - p.y), `${p.x | 0},${p.z | 0}`).toBeLessThan(2.2); });
  it('can be skied and sledged from top to bottom without leaving it', () => { for (const r of [SKIS, SLED]) { const q = ride(r); expect(q.at).toBeGreaterThanOrEqual(PISTE.length - 3); expect(q.far).toBeLessThan(14); expect(q.t).toBeGreaterThan(28); expect(q.t).toBeLessThan(100); expect(q.top).toBeGreaterThan(12); } });
  it('has gates on the groomed snow', () => { expect(SNOW_GATES.length).toBeGreaterThan(9); for (const g of SNOW_GATES) expect(pisteAt(g.x, g.z).d).toBeLessThan(5); });
  it('stops on bare ground', () => { const a = PISTE[60], s = slider(a.x, a.y, a.z, pisteAt(a.x, a.z).yaw); s.vx = Math.sin(s.yaw) * 12; s.vz = Math.cos(s.yaw) * 12; for (let i = 0; i < 300; i++) slide(s, { x: 0, y: 0, jump: false }, SKIS, dt, () => 10, 0); expect(Math.hypot(s.vx, s.vz)).toBeLessThan(0.5); });
});
describe('ice and snowmen', () => {
  it('glides, brakes, and notices the shore', () => { const s = slider(LAKE.x - 30, LAKE.y, LAKE.z, Math.PI / 2); for (let i = 0; i < 120; i++) skate(s, { x: 0, y: 1 }, dt); const v = Math.hypot(s.vx, s.vz); expect(v).toBeGreaterThan(4); for (let i = 0; i < 60; i++) skate(s, { x: 0, y: 0 }, dt); expect(Math.hypot(s.vx, s.vz)).toBeGreaterThan(v * 0.8); for (let i = 0; i < 180; i++) skate(s, { x: 0, y: -1 }, dt); expect(Math.hypot(s.vx, s.vz)).toBeLessThan(1); expect(rim(LAKE.x, LAKE.z)).toBeLessThan(RIM); expect(rim(LAKE.x + LAKE.rx * 1.05, LAKE.z)).toBeGreaterThan(RIM); });
  it('needs a short walk to roll each ball', () => { for (const want of BALLS) { let r = 0.12, d = 0; while (r < want && d < 99) { r = grow(r, 0.1, 1); d += 0.1; } expect(d).toBeGreaterThan(1.5); expect(d).toBeLessThan(16); } });
  it('puts the snow sports hut on dry level ground', () => { const p = placeById('snowhut'); expect(slopeAt(p.x, p.z)).toBeLessThan(0.1); expect(rim(p.x, p.z - 6.5)).toBeGreaterThan(1.2); expect(PADS.length).toBeGreaterThan(0); });
});
