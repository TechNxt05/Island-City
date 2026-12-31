import { describe, expect, it } from 'vitest';
import { HOLLOW, KOPJE, PEAKS, PONDS, SNOW, SPOTS, STEPS, SYL, TRAILS, onTrail, pondAt, sylGround, sylHeight, sylRegion, sylWater } from '../src/lands/sylvara';
import { LANDS, LAND_PLACES, landPool } from '../src/lands/lands';
import { VEY } from '../src/veyra/plan';
import { HAL } from '../src/resort/isleplan';
import { DINO } from '../src/dino/layout';
import { ALL_PLACES, HALF, poolAt, regionAt } from '../src/world/layout';
import { beyond, homeward, openSea } from '../src/world/edge';

describe('Sylvara', () => {
  it('overlaps no other island and lies inside the sea border', () => {
    const all = [{ x: 0, z: 0, half: HALF }, VEY, HAL, DINO, ...LANDS]; for (const l of LANDS) for (const o of all) if (o.x !== l.x) expect(Math.max(Math.abs(o.x - l.x), Math.abs(o.z - l.z)), l.id).toBeGreaterThanOrEqual(o.half + l.half - 130);
    for (const l of LANDS) { for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) expect(beyond(l.x + x * l.half, l.z + z * l.half)).toBeLessThan(0); expect(openSea(l.x, l.z)).toBe(0); }
    expect(Math.abs(Math.atan2(Math.sin(homeward(SYL.x - 1200, SYL.z) - Math.PI / 2), Math.cos(homeward(SYL.x - 1200, SYL.z) - Math.PI / 2)))).toBeLessThan(0.01);
  });
  it('ends in deep water on every side', () => { for (let a = -512; a <= 512; a += 32) for (const [x, z] of [[a, -512], [a, 512], [-512, a], [512, a]]) expect(sylHeight(x, z), `${x},${z}`).toBeLessThan(-1.5); });
  it('lets the great falls drop a long way into a deep pool', () => { const x = HOLLOW.x + Math.sin(HOLLOW.fall) * (HOLLOW.r + 12), z = HOLLOW.z + Math.cos(HOLLOW.fall) * (HOLLOW.r + 12); expect(sylHeight(x, z)).toBeGreaterThan(55); expect(sylHeight(HOLLOW.x, HOLLOW.z)).toBeLessThan(PONDS[0].y - 3); });
  it('leads the stream downhill from pool to pool', () => { for (const s of STEPS) { expect(s.top).toBeGreaterThan(s.foot + 1.5); expect(s.gap).toBeGreaterThan(2); expect(sylHeight(s.x, s.z)).toBeLessThan(s.top + 0.3); } });
  it('fills every pond to a level its banks can hold', () => { for (const p of PONDS) { expect(sylWater(p.x, p.z)).toBe(p.y); expect(sylHeight(p.x, p.z)).toBeLessThan(p.y - 1); expect(landPool(SYL.x + p.x, p.y, SYL.z + p.z)).toBe(p.y); expect(poolAt(SYL.x + p.x, p.y, SYL.z + p.z)).toBe(p.y); for (let i = 0; i < 24; i++) { const a = i * 0.2618, x = p.x + Math.cos(a) * p.rx * 1.18, z = p.z + Math.sin(a) * p.rz * 1.18; if (STEPS.some((s) => Math.hypot(x - s.x, z - s.z) < 14) || PONDS.some((q) => q !== p && pondAt(q, x, z) < 1.3)) continue; expect(sylHeight(x, z), `${p.id} ${i}`).toBeGreaterThan(p.y - 0.1); } } });
  it('has snowy peaks above the downs', () => { expect(Math.max(...PEAKS.map((p) => sylHeight(p.x, p.z)))).toBeGreaterThan(SNOW + 20); });
  it('puts every place on dry, level ground', () => { expect(new Set(ALL_PLACES.map((p) => p.id)).size).toBe(ALL_PLACES.length); expect(LAND_PLACES.length).toBeGreaterThanOrEqual(SPOTS.length); for (const p of SPOTS) { const h = sylHeight(p.x, p.z); expect(h, p.id).toBeGreaterThan(1.2); expect(sylWater(p.x, p.z), p.id).toBeNull(); for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) expect(Math.abs(sylHeight(p.x + a, p.z + b) - h), p.id).toBeLessThan(1.3); } expect(regionAt(SYL.x + HOLLOW.x, SYL.z + HOLLOW.z)).toBe('Emerald Hollow'); expect(sylRegion(KOPJE.x, KOPJE.z)).toBe('Wildheart Sanctuary'); });
  it('has trails gentle enough to walk', () => { for (const l of TRAILS) for (let i = 1; i < l.length; i++) for (let k = 0; k < 10; k++) { const t = k / 10, x = l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, z = l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t; if (!onTrail(x, z)) continue; const e = 1.5, g = Math.hypot(sylGround(x + e, z).h - sylGround(x - e, z).h, sylGround(x, z + e).h - sylGround(x, z - e).h) / (2 * e); expect(g, `${x.toFixed()},${z.toFixed()}`).toBeLessThan(0.95); } });
});
