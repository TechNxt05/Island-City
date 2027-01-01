import { beforeAll, describe, expect, it } from 'vitest';
import { buildTerrain } from '../src/world/terrain';
import { landAt, tourOf } from '../src/sea/course';
import { ISLES } from '../src/world/trip';
import { OFFSHORE, offshore } from '../src/game/sealife';
import { CRUISES } from '../src/sea/sailing';

beforeAll(() => { buildTerrain(); });
describe('big animals at sea', () => {
  it('have room to live, but never near a beach', () => {
    for (const o of [OFFSHORE.dolphin, OFFSHORE.whale]) { let n = 0; for (let i = 0; i < 900; i++) { const a = i * 2.4, r = 850 + ((i * 7) % 430), x = Math.cos(a) * r, z = Math.sin(a) * r; if (!offshore(x, z, o.clear, o.deep)) continue; n++; for (let k = 0; k < 16; k++) { const b = (k / 16) * 6.2832; expect(landAt(x + Math.cos(b) * o.clear * 0.95, z + Math.sin(b) * o.clear * 0.95)).toBeLessThan(0); } } expect(n).toBeGreaterThan(5); }
  });
});
describe('cruises', () => { it('end beside the island they promise, not where they began', () => { for (const c of CRUISES) { const t = tourOf(c.past), e = t.at(t.length), q = ISLES.find((i) => i.id === c.past[c.past.length - 1])!, d = (p: { x: number; z: number }) => Math.hypot(e.x - p.x, e.z - p.z); expect(d(q.pier)).toBeLessThan(d(ISLES[0].pier)); expect(d(q.pier)).toBeLessThan(700); } }); });
