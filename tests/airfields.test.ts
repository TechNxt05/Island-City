import { beforeAll, describe, expect, it } from 'vitest';
import { AIRFIELDS, CITY, CORE, PLATE, ROAD, arrivals, into, offField, onField, outOf, shoreOf } from '../src/world/airfields';
import { ISLES, isleById, isleOf, landWay, soil } from '../src/world/trip';
import { beyond } from '../src/world/edge';
import { buildTerrain, heightAt } from '../src/world/terrain';
import { GATES, TURN, planeAt } from '../src/world/timetable';
import { landAt } from '../src/sea/course';

beforeAll(() => { buildTerrain(); }, 60000);
describe('island airports', () => {
  it('has one for every far island, apart from each other and inside the border', () => { expect(AIRFIELDS.map((f) => f.id).sort()).toEqual(ISLES.slice(1).map((q) => q.id).sort()); for (const f of AIRFIELDS) { for (const o of AIRFIELDS) if (o !== f) expect(Math.hypot(f.x - o.x, f.z - o.z)).toBeGreaterThan(800); for (const x of [PLATE.x0, PLATE.x1]) for (const z of [PLATE.z0, PLATE.z1]) { const p = outOf(f, x, z); expect(beyond(p.x, p.z), f.id).toBeLessThan(-300); } } });
  it('turns places there and back', () => { for (const f of [CITY, ...AIRFIELDS]) { const p = outOf(f, -590, 333), q = into(f, p.x, p.z); expect(q.x).toBeCloseTo(-590); expect(q.z).toBeCloseTo(333); } expect(outOf(CITY, 5, 6)).toEqual({ x: 5, z: 6 }); expect(CORE.y).toBe(CITY.top); });
  it('lies in the sea, not over the island or its pier', () => { for (const f of AIRFIELDS) for (let x = PLATE.x0; x <= PLATE.x1; x += 12) for (let z = PLATE.z0; z <= PLATE.z1; z += 12) { const p = outOf(f, x, z), h = Math.max(heightAt(p.x, p.z), ...ISLES.slice(1).map((q) => soil(q.id, p.x, p.z))); expect(h, `${f.id} ${p.x | 0},${p.z | 0}`).toBeLessThan(f.top - 1); for (const q of ISLES) expect(Math.hypot(q.pier.x - p.x, q.pier.z - p.z), f.id + q.id).toBeGreaterThan(60); } });
  it('is joined to dry ground by a causeway that is not steep', () => { for (const f of AIRFIELDS) { const e = shoreOf(f), h = soil(f.id, e.x, e.z); expect(h, f.id).toBeGreaterThan(1.5); expect(Math.abs(h - f.top) / f.reach, f.id).toBeLessThan(0.08); const m = outOf(f, PLATE.x1 + f.reach / 2, ROAD.z); expect(onField(m.x, m.z), f.id).toBe(f); expect(isleOf(m.x, m.z)!.id).toBe(f.id); } });
  it('can be reached on foot from the pier', () => { for (const f of AIRFIELDS) { const q = isleById(f.id), w = landWay(q, q.pier, arrivals(f)); expect(w.length, f.id).toBeGreaterThan(4); let wet = 0, n = 0; for (let i = 1; i < w.length; i++) { const L = Math.hypot(w[i].x - w[i - 1].x, w[i].z - w[i - 1].z), k = Math.ceil(L / 8); for (let j = 0; j <= k; j++) { const x = w[i - 1].x + ((w[i].x - w[i - 1].x) * j) / k, z = w[i - 1].z + ((w[i].z - w[i - 1].z) * j) / k; n++; if (!onField(x, z) && soil(f.id, x, z) < -0.8) wet++; } } expect(wet / n, f.id).toBeLessThan(0.08); } });
  it('has airliners that clear the land on their way in and out', () => { for (const f of AIRFIELDS) for (let t = 0; t < TURN; t += 0.5) { const p = planeAt(0, t); if (!['roll', 'climb', 'land', 'brake'].includes(p.phase)) continue; const o = outOf(f, p.x, p.z); expect(p.y - 7 + f.top - landAt(o.x, o.z), `${f.id} ${p.phase} ${o.x | 0},${o.z | 0}`).toBeGreaterThan(-0.05); if (offField(o.x, o.z) > 150) expect(p.y - 7 + f.top - landAt(o.x, o.z), `${f.id} ${p.phase}`).toBeGreaterThan(20); } expect(GATES.length).toBe(3); });
});
