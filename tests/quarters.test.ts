import { describe, expect, it } from 'vitest';
import { NEON_ROW, OLD_TOWN, bustle, inNeonRow, inOldTown } from '../src/world/quarters';
import { BROOK, LAKE, PLACES, brookAt, lakeNear, regionAt } from '../src/world/layout';
import { buildTerrain, heightAt, surfaceAt } from '../src/world/terrain';

describe('streets with a character of their own', () => {
  it('are named on the map and never overlap', () => { expect(regionAt(180, 220)).toBe(NEON_ROW.name); expect(regionAt(-240, 40)).toBe(OLD_TOWN.name); for (let x = -330; x < 330; x += 6) for (let z = -90; z < 420; z += 6) expect(inNeonRow(x, z) && inOldTown(x, z)).toBe(false); });
  it('leave the police station as it was', () => { const p = PLACES.find((q) => q.id === 'police')!; expect(inOldTown(p.x, p.z + 20)).toBe(false); });
  it('draw a crowd at the right time of day', () => { expect(bustle(180, 220, 1)).toBeGreaterThan(1.5); expect(bustle(180, 220, 0)).toBe(1); expect(bustle(-240, 40, 0)).toBeGreaterThan(bustle(-240, 40, 1)); expect(bustle(0, 0, 1)).toBe(1); });
});
describe('the brook', () => {
  it('runs downhill from the lake to the sea in a bed below its water, clear of every road', () => {
    buildTerrain(); expect(BROOK[0][2]).toBeLessThanOrEqual(LAKE.y); for (let i = 1; i < BROOK.length; i++) { const [ax, az, ay] = BROOK[i - 1], [bx, bz, by] = BROOK[i]; expect(by).toBeLessThan(ay); if (i < 2 || i > BROOK.length - 2) continue; for (const t of [0.25, 0.5, 0.75]) { const x = ax + (bx - ax) * t, z = az + (bz - az) * t; expect(heightAt(x, z)).toBeLessThan(ay + (by - ay) * t); expect(surfaceAt(x, z)).toBe(0); expect(brookAt(x, z)!.d).toBeLessThan(0.01); } }
  });
  it('leaves the rest of the island alone', () => { expect(brookAt(0, 0)).toBe(null); expect(lakeNear(0, 0)).toBe(0); expect(lakeNear(LAKE.x, LAKE.z)).toBe(LAKE.y); });
});
