import { describe, expect, it } from 'vitest';
import { COASTER_PTS, DIVE_PTS, FALLS_PTS, HAL, HAL_PLACES, PARKS, POOLS, SLIDES, along, halGround, halRegion, inHal, inLoop, inPool, paved, tiled, track } from '../src/resort/isleplan';
import { CABINS, GANGWAY, SHIP, SHIP_POOL, beam, onShip } from '../src/resort/plan';
import { MASCOTS } from '../src/resort/mascots';
import { VISITORS } from '../src/resort/halcyon';
import { GUESTS } from '../src/resort/halcyon';
import { COURT } from '../src/resort/court';
import { CONE, CONE_R, EMBER_PTS, FLIGHT_PTS, HALL, KEEP, MOAT_PTS, NACRE, PARADE_PTS, inNacre } from '../src/resort/isleplan';
import { PARADE } from '../src/resort/parade';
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
  it('has a place for the ferry and for every park, on firm ground', () => { expect(HAL_PLACES).toHaveLength(PARKS.length + 2); for (const p of PARKS) { const q = ALL_PLACES.find((e) => e.id === 'hal' + p.id)!; expect(inHal(q.x, q.z)).toBe(true); expect(halGround(p.x, p.z).h).toBeGreaterThan(3); } });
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
describe('Morrowlight Castle', () => {
  const from = (x: number, z: number) => Math.hypot(x - KEEP.x, z - KEEP.z);
  it('stands on dry ground in the middle of a moat', () => { expect(halGround(KEEP.x, KEEP.z).h).toBe(HAL.y); for (let a = 0; a < 6.28; a += 0.2) expect(halGround(KEEP.x + Math.cos(a) * 51, KEEP.z + Math.sin(a) * 51).h).toBeLessThan(-1.5); expect(halGround(0, KEEP.bridge - 4).h).toBeGreaterThan(3); expect(halRegion(HAL.x + KEEP.x, HAL.z + KEEP.z)).toBe('Morrowlight Castle'); });
  it('keeps the boats in deep water, clear of both banks', () => { for (const p of track(MOAT_PTS, true, 0).pts) { expect(from(p.x, p.z)).toBeGreaterThan(KEEP.r + 3); expect(halGround(p.x, p.z).h).toBeLessThan(p.y - 1); } });
  it('flies the dragon round the castle, never through it', () => { const t = track(FLIGHT_PTS, false, 9); let round = 0, last = 0; t.pts.forEach((p, i) => { const d = from(p.x, p.z - 8 + 8); if (d < KEEP.r + 6) expect(p.y, `${p.x.toFixed(0)},${p.z.toFixed(0)}`).toBeGreaterThan(46); expect(from(p.x, p.z - 8)).toBeGreaterThan(19); expect(p.y).toBeGreaterThan(0.6); expect(t.up[i].y).toBeGreaterThan(0.3); if (Math.hypot(p.x + 100, p.z - 142) < 32) expect(p.y).toBeGreaterThan(30); const a = Math.atan2(p.z - KEEP.z, p.x - KEEP.x); if (i) round += Math.atan2(Math.sin(a - last), Math.cos(a - last)); last = a; }); expect(Math.abs(round)).toBeGreaterThan(6.28); });
  it('has four people with a tale each, and every lost thing can be reached', () => { expect(COURT).toHaveLength(4); for (const c of COURT) { expect(c.hello.length).toBeGreaterThan(2); expect(Number(!!c.find) + Number(!!c.riddles) + Number(!!c.light), c.id).toBe(1); for (const r of c.riddles ?? []) expect(r.a[r.right]).toBeTruthy(); for (const [x, y, z] of [c.at, ...(c.find?.at ?? []), ...(c.light ?? [])]) { const g = halGround(x, z).h - HAL.y, dock = Math.hypot(x - KEEP.dock[0], z - KEEP.dock[1]) < 5; expect(inPool(x, z)).toBeNull(); if (y > 40) expect(Math.hypot(x - KEEP.x, z - KEEP.z - 8)).toBeLessThan(8); else if (!dock && Math.abs(x) > 4.5) expect(g, `${c.id} ${x},${z}`).toBeGreaterThan(-0.2); } } expect(HALL.top).toBeGreaterThan(50); });
  it('keeps its guests inside the walls or on land', () => { for (const v of GUESTS) for (const [x, z] of v.way ?? [[v.x, v.z]]) expect(halGround(x - HAL.x, z - HAL.z).h, `${v.skin} ${x - HAL.x},${z - HAL.z}`).toBeGreaterThan(3); });
});
describe('Tideglass Harbour and the parade', () => {
  it('sends the mine train through the mountain and back outside, clear of the ground', () => { const t = track(EMBER_PTS, true, 9), out = (p: { x: number; y: number; z: number }) => Math.hypot(p.x - CONE.x, p.z - CONE.z) - CONE_R(p.y + 1.2); let cross = 0; t.pts.forEach((p, i) => { if (i && out(p) * out(t.pts[i - 1]) < 0) cross++; expect(t.up[i].y, `${p.x.toFixed(0)},${p.z.toFixed(0)}`).toBeGreaterThan(0.45); expect(p.y).toBeGreaterThan(Math.max(0, halGround(p.x, p.z).h - HAL.y) + 0.5); }); expect(cross).toBe(2); expect(Math.max(...t.pts.map((p) => p.y))).toBeGreaterThan(20); });
  it('stands on land, away from paths and the other rides', () => { for (let a = 0; a < 6.28; a += 0.1) { const x = CONE.x + Math.cos(a) * CONE.r, z = CONE.z + Math.sin(a) * CONE.r; expect(paved(x, z), `${x.toFixed(0)},${z.toFixed(0)}`).toBe(false); } for (const pts of [track(FALLS_PTS, true, 3).pts, track(DIVE_PTS, true, 3).pts]) for (const p of pts) expect(Math.hypot(p.x - CONE.x, p.z - CONE.z)).toBeGreaterThan(CONE.r + 4); });
  it('keeps the diving boat clear of the palace, which rests on the harbour floor', () => { for (const p of track(DIVE_PTS, true, 3).pts) expect(Math.hypot(p.x - NACRE.x, p.z - NACRE.z), `${p.x.toFixed(0)},${p.z.toFixed(0)}`).toBeGreaterThan(14); for (let a = 0; a < 6.28; a += 0.3) expect(halGround(NACRE.x + Math.cos(a) * 11, NACRE.z + Math.sin(a) * 11).h).toBeLessThan(HAL.y + NACRE.y); });
  it('has air inside the palace and water outside', () => { const at = (a: number, b: number, e: number) => [HAL.x + NACRE.x + a, HAL.y + NACRE.y + b, HAL.z + NACRE.z + e] as const; expect(inNacre(...at(0, 0.1, 3))).toBe(true); expect(inNacre(...at(6.5, 0.1, 0))).toBe(true); expect(inNacre(...at(9, 0.1, 0))).toBe(false); expect(inNacre(...at(0, 9, 0))).toBe(false); expect(poolAt(...at(0, 0.1, 3))).toBe(-99); });
  it('keeps the parade on the paving, round the globe', () => { for (const p of track(PARADE_PTS, false, 0).pts) { for (const s of [-1.9, 1.9]) expect(paved(p.x + s, p.z), `${p.x.toFixed(0)},${p.z.toFixed(0)}`).toBe(true); expect(Math.hypot(p.x, p.z + 20)).toBeGreaterThan(11.4); } for (const [f, a, e] of PARADE.riders) { expect(f).toBeLessThan(4); expect(Math.abs(a)).toBeLessThan(1.5); expect(Math.abs(e)).toBeLessThan(2.6); } });
});
describe('the characters', () => {
  it('are nine, each with something to say and dry feet', () => { expect(new Set(MASCOTS.map((m) => m.name)).size).toBe(9); for (const m of MASCOTS) { expect(m.lines.length).toBeGreaterThan(2); for (const [x, z] of m.way) { expect(inPool(x, z), m.name).toBeNull(); expect(halGround(x, z).h, `${m.name} ${x},${z}`).toBeGreaterThan(3); } } });
  it('are remembered in the save, and old saves still load', () => { expect(State.repair({ money: 5 } as never).fun).toEqual([]); expect(State.repair({ fun: ['meet:fenn', 4, 'ride:wheel'] } as never).fun).toEqual(['meet:fenn', 'ride:wheel']); });
});
