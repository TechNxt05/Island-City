import { describe, expect, it } from 'vitest';
import { COASTER_PTS, DIVE_PTS, FALLS_PTS, HAL, HAL_PLACES, PARKS, POOLS, SLIDES, along, halGround, halRegion, inHal, inLoop, inPool, paved, tiled, track } from '../src/resort/isleplan';
import { CABINS, GANGWAY, SHIP, SHIP_POOL, beam, onShip } from '../src/resort/plan';
import { MASCOTS } from '../src/resort/mascots';
import { VISITORS } from '../src/resort/halcyon';
import { SAILORS } from '../src/resort/voyage';
import { ALL_PLACES, DECKS, poolAt } from '../src/world/layout';
import { beyond } from '../src/world/edge';
import { State } from '../src/game/state';

describe('the cruise ship', () => {
  it('lies clear of the pier with a gangway that lands on it', () => { const d = DECKS.find((q) => q.id === 'cruise')!; expect(Math.abs(GANGWAY.x - d.x)).toBeLessThan(d.hx); expect(Math.abs(GANGWAY.z - d.z)).toBeLessThan(d.hz + 0.1); for (let u = -SHIP.len; u <= SHIP.len; u += 5) expect(SHIP.z - beam(u)).toBeGreaterThan(d.z + d.hz); });
  it('has cabins and people on board', () => { expect(CABINS).toHaveLength(12); for (const p of SAILORS) expect(onShip(p.x, p.z), p.skin).toBe(true); });
  it('has a pool that can be swum in only from its own deck', () => { const x = SHIP.x - SHIP_POOL.u, z = SHIP.z; expect(poolAt(x, SHIP.top + 1, z)).toBeCloseTo(SHIP_POOL.top - 0.18); expect(poolAt(x, SHIP.deck, z)).toBeNull(); });
});
describe('Halcyon Isle', () => {
  it('can be reached: it is inside the sea border', () => { for (const [x, z] of [[-280, -280], [280, -280], [-280, 280], [280, 280]]) expect(beyond(HAL.x + x, HAL.z + z)).toBeLessThan(0); });
  it('has a place for the ferry and for every park, on firm ground', () => { expect(HAL_PLACES).toHaveLength(PARKS.length + 1); for (const p of PARKS) { const q = ALL_PLACES.find((e) => e.id === 'hal' + p.id)!; expect(inHal(q.x, q.z)).toBe(true); expect(halGround(p.x, p.z).h).toBeGreaterThan(3); } });
  it('names each park where it lies', () => { for (const p of PARKS) expect(halRegion(HAL.x + p.x + Math.sign(p.x) * 20, HAL.z + p.z + Math.sign(p.z) * 10)).toBe(p.name); });
  it('keeps paths out of the pools and pools under the ground around them', () => { for (const p of POOLS) { expect(paved(p.x, p.z), p.id).toBe(false); expect(p.top).toBeLessThan(HAL.y); expect(halGround(p.x, p.z).h).toBeLessThan(p.floor); expect(poolAt(HAL.x + p.x, HAL.y, HAL.z + p.z)).toBeCloseTo(p.top); } });
  it('stands its visitors on land, not in water', () => { for (const v of VISITORS) for (const [x, z] of v.way ?? [[v.x, v.z]]) { expect(inPool(x - HAL.x, z - HAL.z), v.skin).toBeNull(); expect(tiled(x - HAL.x, z - HAL.z) || halGround(x - HAL.x, z - HAL.z).h > 3, `${x - HAL.x},${z - HAL.z}`).toBe(true); } });
});
describe('the rides', () => {
  const unit = (v: { x: number; y: number; z: number }) => Math.hypot(v.x, v.y, v.z);
  it('keeps riders upright everywhere but in the loop', () => { const t = track(COASTER_PTS, true, 4, inLoop); let turned = false; t.pts.forEach((p, i) => { expect(unit(t.up[i])).toBeCloseTo(1, 3); if (t.up[i].y < 0) { turned = true; expect(p.x).toBeGreaterThan(-146); expect(p.x).toBeLessThan(-104); expect(p.y).toBeGreaterThan(8); } }); expect(turned).toBe(true); });
  it('gives the coaster enough height for the loop and clear ground below', () => { const t = track(COASTER_PTS, true, 4, inLoop); expect(Math.max(...t.pts.map((p) => p.y))).toBeGreaterThan(40); expect(Math.min(...t.pts.map((p) => p.y))).toBeGreaterThan(2.5); for (const p of t.pts) if (paved(p.x, p.z) && p.x > -218) expect(p.y, `${p.x.toFixed(0)},${p.z.toFixed(0)}`).toBeGreaterThan(3.4); });
  it('ends every slide in the splash pool, above the water', () => { for (const s of SLIDES) { const t = track(s.pts, false, 5), e = t.pts[t.pts.length - 1]; expect(inPool(e.x, e.z)?.id).toBe('splash'); for (const u of t.up) expect(u.y, s.id).toBeGreaterThan(0.2); } });
  it('keeps the dive off the bottom and the flume above ground', () => { for (const p of track(DIVE_PTS, true, 3).pts) expect(p.y - halGround(p.x, p.z).h, `${p.x.toFixed(0)},${p.z.toFixed(0)}`).toBeGreaterThan(0.8); for (const p of track(FALLS_PTS, true, 3).pts) expect(p.y, `${p.x.toFixed(0)},${p.z.toFixed(0)}`).toBeGreaterThan(Math.max(0, halGround(p.x, p.z).h) + 0.1); });
  it('moves along a track evenly', () => { const t = track(COASTER_PTS, true, 4, inLoop); for (let d = 0; d < t.len; d += 7) { const a = along(t, d).p, b = along(t, d + 1).p, L = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); expect(L).toBeGreaterThan(0.85); expect(L).toBeLessThan(1.05); } });
});
describe('the characters', () => {
  it('are six, each with something to say and dry feet', () => { expect(new Set(MASCOTS.map((m) => m.name)).size).toBe(6); for (const m of MASCOTS) { expect(m.lines.length).toBeGreaterThan(2); for (const [x, z] of m.way) { expect(inPool(x, z), m.name).toBeNull(); expect(halGround(x, z).h, `${m.name} ${x},${z}`).toBeGreaterThan(3); } } });
  it('are remembered in the save, and old saves still load', () => { expect(State.repair({ money: 5 } as never).fun).toEqual([]); expect(State.repair({ fun: ['meet:fenn', 4, 'ride:wheel'] } as never).fun).toEqual(['meet:fenn', 'ride:wheel']); });
});
