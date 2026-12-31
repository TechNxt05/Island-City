import { beforeAll, describe, expect, it } from 'vitest';
import { ALBA, ALPS, CABLE, LAKE, brookAt, LANES, VIEWS, onDrive, placeById, poolAt, regionAt } from '../src/world/layout';
import { buildTerrain, heightAt } from '../src/world/terrain';
import { cableAt } from '../src/world/alps';
import { rangeHeight } from '../src/world/range';
import { sunYaw } from '../src/game/scenic';

beforeAll(() => { buildTerrain(); }, 60000);
describe('alpine valley', () => {
  it('has a lake deep enough to swim in, with dry banks', () => { expect(poolAt(LAKE.x, LAKE.y - 1, LAKE.z)).toBe(LAKE.y); expect(LAKE.y - heightAt(LAKE.x, LAKE.z)).toBeGreaterThan(2.5); let gaps = 0; for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832, x = LAKE.x + Math.cos(a) * LAKE.rx * 1.25, z = LAKE.z + Math.sin(a) * LAKE.rz * 1.25; /* the brook leaves the lake through one gap in the bank */ if ((brookAt(x, z)?.d ?? 99) < 13) { gaps++; continue; } expect(heightAt(x, z)).toBeGreaterThan(LAKE.y); } expect(gaps).toBeGreaterThan(0); expect(gaps).toBeLessThan(5); });
  it('has a peak well above everything else on the island', () => { let m = 0; for (let x = ALBA.x - 80; x < ALBA.x + 80; x += 4) for (let z = ALBA.z - 80; z < ALBA.z + 80; z += 4) m = Math.max(m, heightAt(x, z)); expect(m).toBeGreaterThan(200); expect(m).toBeLessThan(290); });
  it('keeps chalets on level ground, off the lake and the lanes', () => { for (const [x, z] of ALPS) { for (const a of [-6, 6]) for (const b of [-7, 7]) expect(Math.abs(heightAt(x + a, z + b) - 9), `${x},${z}`).toBeLessThan(1); expect(Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz)).toBeGreaterThan(1.15); expect(onDrive(x, z, 7), `${x},${z}`).toBe(false); } });
  it('hangs the cable clear of the ground all the way', () => { for (let u = 0.06; u < 0.95; u += 0.02) for (const s of [-1.8, 1.8]) { const p = cableAt(u, s); expect(p.y - 4.4 - heightAt(p.x, p.z), u.toFixed(2)).toBeGreaterThan(0); } expect(Math.abs(cableAt(1).y - CABLE.top.y)).toBeLessThan(0.01); });
  it('puts viewpoints on dry land with a place on the map', () => { for (const v of VIEWS.filter((q) => !q.y)) { expect(placeById(v.id).name).toBe(v.name); expect(heightAt(v.x, v.z)).toBeGreaterThan(2); } expect(regionAt(330, -672)).toBe('Mirror Lake'); });
  it('has lanes that are not too steep', () => { for (const l of LANES) for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], [c, d] = l[i], L = Math.hypot(c - a, d - b); for (let k = 0; k + 4 < L; k += 4) expect(Math.abs(heightAt(a + (c - a) * (k + 4) / L, b + (d - b) * (k + 4) / L) - heightAt(a + (c - a) * k / L, b + (d - b) * k / L)) / 4).toBeLessThan(0.4); } });
  it('looks east at sunrise and west at sunset', () => { expect(Math.sin(sunYaw(6.5))).toBeGreaterThan(0.8); expect(Math.sin(sunYaw(18))).toBeLessThan(-0.8); });
  it('has a far range that tapers to nothing at both ends', () => { expect(rangeHeight(0, 0.5)).toBeCloseTo(0); expect(rangeHeight(1, 0.5)).toBeCloseTo(0); let m = 0; for (let i = 0; i < 200; i++) m = Math.max(m, rangeHeight(i / 200, 0.5)); expect(m).toBeGreaterThan(350); expect(m).toBeLessThan(1300); });
});
