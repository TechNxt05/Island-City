import { beforeAll, describe, expect, it } from 'vitest';
import { HOMES, HOME_H, HOME_R, homePool, onDrive, placeById, poolAt, regionAt } from '../src/world/layout';
import { buildTerrain, heightAt } from '../src/world/terrain';
import { nearestRoad } from '../src/world/roads';
import { ROOMS } from '../src/world/interiors';
import { PROPS } from '../src/game/underworld';

beforeAll(() => { buildTerrain(); }, 60000);
describe('great houses', () => {
  it('stand on level ground above the sea', () => { for (const h of HOMES) for (const a of [-34, 0, 34]) for (const b of [-34, 0, 34]) expect(Math.abs(heightAt(h.x + a, h.z + b) - h.y), h.id).toBeLessThan(0.4); });
  it('have a drive that reaches a road and is not too steep', () => { for (const h of HOMES) { const [x, z] = h.drive[h.drive.length - 1], n = nearestRoad(x, z); expect(n.d, h.id).toBeLessThan(14); for (let i = 1; i < h.drive.length; i++) { const [a, b] = h.drive[i - 1], [c, d] = h.drive[i], L = Math.hypot(c - a, d - b); expect(onDrive((a + c) / 2, (b + d) / 2), h.id).toBe(true); for (let k = 0; k < L; k += 4) { const p = k / L, q = Math.min(1, (k + 4) / L); expect(Math.abs(heightAt(a + (c - a) * q, b + (d - b) * q) - heightAt(a + (c - a) * p, b + (d - b) * p)) / 4, h.id).toBeLessThan(0.45); } } } });
  it('have a pool deep enough to swim in, clear of the house', () => { for (const h of HOMES) { const p = homePool(h), w = poolAt(p.x, h.y + 1, p.z)!; expect(w - h.y).toBeGreaterThan(1.4); expect(poolAt(p.x + p.hx + 1, h.y + 1, p.z)).toBeNull(); expect(p.z - p.hz - 2.6).toBeGreaterThan(h.z - 12 + HOME_R.hz); expect(HOME_H).toBeGreaterThan(6); } });
  it('can be found, entered and bought', () => { for (const h of HOMES) { expect(placeById(h.id).name).toBe(h.name); expect(regionAt(h.x, h.z)).toBe(h.name); expect(ROOMS[h.id].floors!.length).toBe(3); expect(PROPS.some((p) => p.id === h.id && p.at === h.id)).toBe(true); } });
});
