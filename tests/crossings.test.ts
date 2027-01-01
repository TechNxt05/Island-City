import { beforeAll, describe, expect, it } from 'vitest';
import { buildTerrain, heightAt } from '../src/world/terrain';
import { CROSSINGS, MOUTHS, SPANS, TUBE, inTube, onSpan, roadWay, spanOf } from '../src/world/crossings';
import { isleById, lengthOf, plan } from '../src/world/trip';
import { landAt } from '../src/sea/course';
import { BOATS, boatAt, boatRound } from '../src/world/timetable';
import { AIRFIELDS, onField } from '../src/world/airfields';
import { poolAt } from '../src/world/layout';

beforeAll(() => buildTerrain());
describe('the crossings between the islands', () => {
  it('start and end on the ground of their islands', () => { const bad: string[] = []; for (const q of SPANS) for (const [s, id] of [[0, q.c.from], [q.L, q.c.to]] as const) { const p = q.at(s), i = isleById(id), h = i.id === 'main' ? heightAt(p.x, p.z) : i.ground(p.x - i.x, p.z - i.z).h; if (Math.abs(p.y - h) > 0.45) bad.push(`${q.c.id} ${id} ${Math.round(p.x)},${Math.round(p.z)}: road ${p.y.toFixed(2)} ground ${h.toFixed(2)}`); } expect(bad).toEqual([]); });
  it('climb gently, and never run below the bed of the sea', () => { const bad: string[] = []; for (const q of SPANS) for (let s = 0; s < q.L; s += 4) { const a = q.at(s), b = q.at(s + 4), h = landAt(a.x, a.z); if (Math.abs(b.y - a.y) / 4 > 0.16) bad.push(`${q.c.id} steep at ${s}: ${((b.y - a.y) / 4).toFixed(2)}`); if (s > 8 && s < q.L - 8 && a.y < h + 0.04) bad.push(`${q.c.id} buried at ${s}: ${a.y.toFixed(1)} under ${h.toFixed(1)}`); } expect(bad.slice(0, 12)).toEqual([]); });
  it('keep off the airports', () => { for (const q of SPANS) for (let s = 0; s < q.L; s += 10) { const p = q.at(s); expect(onField(p.x, p.z)).toBeNull(); } expect(AIRFIELDS.length).toBeGreaterThan(4); });
  it('leave the ferries a way through under the middle', () => { const bad: string[] = []; for (const b of BOATS) for (let t = 0; t < boatRound(b); t += 0.5) { const p = boatAt(b, t); for (const q of SPANS) { if (!q.c.gate) continue; const e = q.into(p.x, p.z); if (Math.abs(e.o) > 22 || e.s < 0 || e.s > q.L) continue; if (e.s < q.c.gate[0] + 17 || e.s > q.c.gate[1] - 17 || q.deck(e.s) < 15) bad.push(`${b.id} ${q.c.id} at ${e.s.toFixed(0)}`); } } expect([...new Set(bad)].slice(0, 8)).toEqual([]); });
  it('are dry inside the glass and wet outside', () => { const q = spanOf('glasswater'), p = q.at(q.L / 2); expect(p.y).toBeLessThan(-15); expect(inTube(p.x, p.y + 1, p.z)).toBe(true); expect(poolAt(p.x, p.y + 1, p.z)).toBe(-99); const o = q.at(q.L / 2, TUBE.r + 2); expect(inTube(o.x, o.y + 1, o.z)).toBe(false); expect(MOUTHS).toHaveLength(2); for (const m of MOUTHS) { expect(m.a.y).toBeGreaterThan(3); expect(m.b.y).toBeLessThan(-3); } });
  it('lead a driver from island to island', () => { const mid = { x: 0, z: 0 }; for (const c of CROSSINGS) { const q = isleById(c.to), to = { x: c.b.x + (q.x - c.b.x) * 0.3, z: c.b.z + (q.z - c.b.z) * 0.3 }, p = plan(mid, to, 'car', 'road'); expect(p.legs).toHaveLength(1); expect(p.then).toContain(c.name); expect(lengthOf(p.legs[0].pts)).toBeLessThan(4200); const s = spanOf(c.id), h = s.at(s.L / 2); expect(onSpan(h.x, h.z)?.c.id).toBe(c.id); const on = plan(h, to, 'car', 'road'); expect(on.legs).toHaveLength(1); } expect(roadWay('syl', 'vey')).toHaveLength(2); expect(roadWay('main', 'dino')).toBeNull(); });
});
