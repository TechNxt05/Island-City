import { beforeAll, describe, expect, it } from 'vitest';
import { buildTerrain } from '../src/world/terrain';
import { landAt, tourOf } from '../src/sea/course';
import { ISLES } from '../src/world/trip';
import { FAR_OUT, OFFSHORE, SHARK, offshore } from '../src/game/sealife';
import { CHART, chart, shoreAway } from '../src/world/shores';
import { beyond } from '../src/world/edge';
import { CRUISES } from '../src/sea/sailing';

beforeAll(() => { buildTerrain(); while (!chart(8)); });
describe('big animals at sea', () => {
  it('live at least a kilometre from every shore, in water a boat can reach', () => {
    expect(FAR_OUT).toBe(1000); for (const o of [OFFSHORE.dolphin, OFFSHORE.whale, SHARK]) { let n = 0; for (let x = CHART.x0 + 50; x < -CHART.x0; x += 130) for (let z = CHART.z0 + 50; z < -CHART.z0; z += 130) { if (beyond(x, z) > -60 || !offshore(x, z, o.clear, o.deep)) continue; n++; if (n % 7 === 0) for (let r = 100; r <= 1000; r += 100) for (let k = 0; k < 24; k++) expect(landAt(x + Math.cos(k * 0.2618) * r, z + Math.sin(k * 0.2618) * r)).toBeLessThan(0); } console.log('open spots', n); expect(n).toBeGreaterThan(5); }
  });
  it('are never beside a beach', () => { for (const q of ISLES) { expect(shoreAway(q.x, q.z)).toBe(0); expect(shoreAway(q.pier.x, q.pier.z)).toBeLessThan(200); } });
});
describe('cruises', () => { it('end beside the island they promise, not where they began', () => { for (const c of CRUISES) { const t = tourOf(c.past), e = t.at(t.length), q = ISLES.find((i) => i.id === c.past[c.past.length - 1])!, d = (p: { x: number; z: number }) => Math.hypot(e.x - p.x, e.z - p.z); expect(d(q.pier)).toBeLessThan(d(ISLES[0].pier)); expect(d(q.pier)).toBeLessThan(700); } }); });
