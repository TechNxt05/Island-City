import { describe, expect, it } from 'vitest';
import { LEDGE, PEAKS, SNOW, STATION, TARN, VEY, VEY_PLACES, VEY_SPOTS, inVey, onTrail, shore, sledPath, tarnAt, veyGround, veyHeight, veyRegion } from '../src/veyra/plan';
import { CABLE, ZIP, cableY } from '../src/veyra/lines';
import { LOCALS } from '../src/veyra/veyra';
import { HAL } from '../src/resort/isleplan';
import { DINO } from '../src/dino/layout';
import { ALL_PLACES, HALF, poolAt, regionAt } from '../src/world/layout';
import { beyond, homeward, openSea } from '../src/world/edge';

const U = Array.from({ length: 41 }, (_, i) => i / 40);
describe('Veyra Island', () => {
  it('lies clear of the other islands and inside the sea border', () => {
    expect(VEY.x - VEY.half).toBeGreaterThan(HALF); expect(Math.abs(VEY.z - HAL.z)).toBeGreaterThan(VEY.half + HAL.half); expect(Math.hypot(VEY.x - DINO.x, VEY.z - DINO.z)).toBeGreaterThan(2000);
    for (const [x, z] of [[-512, -512], [512, -512], [-512, 512], [512, 512]]) expect(beyond(VEY.x + x, VEY.z + z)).toBeLessThan(0); expect(openSea(VEY.x, VEY.z)).toBe(0); expect(homeward(VEY.x + 1300, VEY.z)).toBeCloseTo(-Math.PI / 2, 3);
  });
  it('ends in deep water on every side', () => { for (let a = -512; a <= 512; a += 32) for (const [x, z] of [[a, -512], [a, 512], [-512, a], [512, a]]) expect(veyHeight(x, z), `${x},${z}`).toBeLessThan(-1.5); });
  it('has a snowy mountain, a lake, a wide shallow beach and high cliffs', () => {
    expect(Math.max(...PEAKS.map((p) => veyHeight(p.x, p.z)))).toBeGreaterThan(170); expect(STATION.h).toBeGreaterThan(SNOW); expect(tarnAt(TARN.x, TARN.z)).toBe(TARN.y); expect(veyHeight(TARN.x, TARN.z)).toBeLessThan(TARN.y - 3); expect(poolAt(VEY.x + TARN.x, TARN.y, VEY.z + TARN.z)).toBe(TARN.y); expect(poolAt(VEY.x + 60, 2, VEY.z + 430)).toBeNull();
    const s = shore(40, 340, 0, 1); for (let d = 10; d < 60; d += 10) { const h = veyHeight(40, s.z + d); expect(h).toBeLessThan(0.6); expect(h).toBeGreaterThan(-4); } expect(veyHeight(LEDGE.x, LEDGE.z)).toBeGreaterThan(65);
  });
  it('puts every place on dry, level ground with its own name', () => { expect(new Set(ALL_PLACES.map((p) => p.id)).size).toBe(ALL_PLACES.length); expect(VEY_PLACES).toHaveLength(VEY_SPOTS.length); for (const p of VEY_SPOTS) { const h = veyHeight(p.x, p.z); expect(h, p.id).toBeGreaterThan(1.2); for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) expect(Math.abs(veyHeight(p.x + a, p.z + b) - h), p.id).toBeLessThan(1); } expect(regionAt(VEY.x + 38, VEY.z + 362)).toBe('Pearl Sands'); expect(veyRegion(VEY.x - 46, VEY.z + 84)).toBe('Hollen'); expect(veyRegion(VEY.x + 392, VEY.z + 112)).toBe('Obsidian Cove'); });
  it('keeps the cable car and the zip line clear of the ground', () => { for (const u of U) { const c = cableY(u); expect(c[1] - veyHeight(c[0], c[2]), `cable ${u}`).toBeGreaterThan(3.6); const z = ZIP.at(u); expect(z[1] - veyHeight(z[0], z[2]), `zip ${u}`).toBeGreaterThan(2.1); } expect(CABLE.top[1] - CABLE.base[1]).toBeGreaterThan(80); });
  it('runs the sled downhill on the snow it was cut into', () => { const p = sledPath(); for (let i = 1; i < p.length; i++) expect(p[i][1]).toBeLessThanOrEqual(p[i - 1][1] + 0.01); for (const q of p) { const d = q[1] - veyHeight(q[0], q[2]); expect(Math.abs(d)).toBeLessThan(0.6); expect(veyGround(q[0], q[2]).s).toBe(1); } expect(p[0][1] - p[p.length - 1][1]).toBeGreaterThan(80); });
  it('has trails that can be walked, from the dock to both beaches and the cliffs', () => { for (const [x, z] of [[-398, 60], [-50, 70], [40, 340], [276, 128]]) expect(onTrail(x, z, 2), `${x},${z}`).toBe(true); });
  it('stands its people on land', () => { for (const p of LOCALS) { expect(inVey(p.x, p.z)).toBe(true); expect(veyHeight(p.x - VEY.x, p.z - VEY.z), p.skin).toBeGreaterThan(0.8); } });
});
