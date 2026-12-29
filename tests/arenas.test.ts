import { beforeAll, describe, expect, it } from 'vitest';
import { CLUB, FIELDS, JUMPS, LANES, PADS, TOWER, TOWER_FLOORS, TREASURE, placeById, poolAt, regionAt } from '../src/world/layout';
import { buildTerrain, heightAt, surfaceAt } from '../src/world/terrain';
import { rng, type Rng } from '../src/core/math';
import { GOALS, bat, delivery, keeper, matchGrade, penalty, returns, stroke } from '../src/game/matchRules';

beforeAll(() => { buildTerrain(); }, 60000);
const NEW = ['cricket', 'football', 'tennis', 'tower', 'beachclub'];
describe('stadiums and tower', () => {
  it('stand on level plots clear of roads, ramps and gems', () => { for (const id of NEW) { const p = PADS.find((q) => q.id === id)!; for (let x = -p.hx; x <= p.hx; x += 6) for (let z = -p.hz; z <= p.hz; z += 6) { expect(Math.abs(heightAt(p.x + x, p.z + z) - p.h), id).toBeLessThan(0.7); expect(surfaceAt(p.x + x, p.z + z), id).toBe(0); } for (const j of [...JUMPS, ...TREASURE]) expect(Math.abs(j.x - p.x) > p.hx + 2 || Math.abs(j.z - p.z) > p.hz + 2, `${id} ${j.x},${j.z}`).toBe(true); } });
  it('do not overlap any other plot', () => { for (const id of NEW) { const p = PADS.find((q) => q.id === id)!; for (const q of PADS) if (q !== p) expect(Math.abs(p.x - q.x) > p.hx + q.hx || Math.abs(p.z - q.z) > p.hz + q.hz, `${id} ${q.id}`).toBe(true); } });
  it('are on the map and named', () => { for (const id of ['cricket', 'football', 'tennis', 'tower']) { const p = placeById(id); expect(regionAt(p.x, p.z), id).toBe(p.name); } expect(FIELDS.cricket.y).toBe(7); expect(LANES.length).toBe(7); });
  it('has a beach club pool to swim in and decks above the city', () => { expect(poolAt(CLUB.x, CLUB.top - 1, CLUB.z)! - CLUB.y).toBeGreaterThan(1.4); expect(TOWER.y + TOWER_FLOORS[2]).toBeGreaterThan(100); });
});
/** Plays many games with a given spread of timing errors, in seconds. */
const gauss = (r: Rng) => (r() + r() + r() + r() - 2) * 1.73;
const share = (n: number, f: (r: Rng) => number, id: keyof typeof GOALS) => { const r = rng(5), g = [0, 0, 0, 0]; for (let i = 0; i < n; i++) g[matchGrade(id, f(r))]++; return g.map((v) => v / n); };
const over = (sd: number) => (r: Rng) => { let s = 0; for (let i = 0; i < 6; i++) { expect(delivery(i, r)).toBeGreaterThan(0.75); const e = gauss(r) * sd, b = bat(e, r() * 2 - 1, r() < 0.5, r); s = Math.max(0, s + b.runs - (b.kind === 'bowled' || b.kind === 'caught' ? 2 : 0)); } return s; };
const kicks = (sd: number) => (r: Rng) => { let s = 0; for (let i = 0; i < 5; i++) { const x = (r() < 0.5 ? -1 : 1) * 0.76 + gauss(r) * sd, y = 0.55 + gauss(r) * sd; if (penalty(x, y, keeper(x, y, i, r)) === 'goal') s++; } return s; };
const match = (sd: number) => (r: Rng) => { let me = 0, it = 0; while (me < 5 && it < 5) { let rally = 0; for (;;) { const s = stroke(gauss(r) * sd, r() * (0.6 + rally * 0.12), r() * 2 - 1, r); if (!s.ok) { it++; break; } rally++; if (!returns(s.x - gauss(r) * 2, s.speed, rally, r)) { me++; break; } } } return me - it; };
describe('stadium games', () => {
  it('reward good timing', () => { const r = rng(1); expect(bat(0, 0.6, true, r).runs).toBe(6); expect(bat(0, 0.27, false, r).runs).toBe(4); expect(['miss', 'bowled']).toContain(bat(0.3, 0, false, r).kind); expect(penalty(0, 0.3, { x: 0, y: 0.3 })).toBe('saved'); expect(penalty(0.9, 0.9, { x: -0.5, y: 0.3 })).toBe('goal'); expect(penalty(1.2, 0.5, { x: 0, y: 0 })).toBe('wide'); expect(stroke(0, 3, 0, r).ok).toBe(false); });
  it.each([['cricket', over, 0.045, 0.1], ['football', kicks, 0.09, 0.22], ['tennis', match, 0.05, 0.12]] as const)('%s is winnable by a good player and not a gift to a poor one', (id, play, good, poor) => { const g = share(3000, play(good), id), p = share(3000, play(poor), id); const note = `${id} good ${g.map((v) => v.toFixed(2))} poor ${p.map((v) => v.toFixed(2))}`; expect(g[3], note).toBeGreaterThan(0.12); expect(g[3], note).toBeLessThan(0.8); expect(g[0], note).toBeLessThan(0.3); expect(p[3], note).toBeLessThan(0.15); expect(p[0], note).toBeGreaterThan(0.15); });
});
