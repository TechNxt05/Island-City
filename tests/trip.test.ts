import { describe, expect, it } from 'vitest';
import { ISLES, atSea, footWay, isleOf, landWay, lengthOf, plan, seaWay, walls } from '../src/world/trip';
import { ALL_PLACES, placeById } from '../src/world/layout';
import { buildTerrain } from '../src/world/terrain';
buildTerrain();
const P = (id: string) => { const p = placeById(id); return { x: p.x, z: p.z }; };
const ground = (x: number, z: number) => Math.max(-30, ...ISLES.filter((q) => Math.abs(x - q.x) < q.half && Math.abs(z - q.z) < q.half).map((q) => q.ground(x - q.x, z - q.z).h));
const along = (p: { x: number; z: number }[], f: (x: number, z: number) => void) => { for (let i = 1; i < p.length; i++) { const n = Math.ceil(Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z) / 10); for (let k = 0; k <= n; k++) f(p[i - 1].x + ((p[i].x - p[i - 1].x) * k) / n, p[i - 1].z + ((p[i].z - p[i - 1].z) * k) / n); } };
describe('trips', () => {
  it('knows which island every place is on', () => { for (const p of ALL_PLACES) expect(isleOf(p.x, p.z)?.id, p.id).toBe(p.id.startsWith('hal') ? 'hal' : p.id.startsWith('vey') ? 'vey' : p.id.includes(':') ? p.id.split(':')[0] : p.id.startsWith('dino') || p.id.startsWith('mono') ? 'dino' : 'main'); });
  it('keeps to dry land between any two places of a far island', () => {
    const bad: string[] = []; for (const q of ISLES.slice(1)) for (const p of ALL_PLACES) if (isleOf(p.x, p.z) === q && p.id !== q.dock) { const w = landWay(q, q.pier, p); let wet = 0, n = 0; along(w, (x, z) => { n++; if (q.ground(x - q.x, z - q.z).h < -0.8) wet++; }); if (wet / n > 0.08) bad.push(`${p.id} ${wet}/${n}`); if (w.length < 3 && lengthOf(w) > 150) bad.push(`${p.id} straight`); } expect(bad).toEqual([]);
  });
  it('sails round the islands, not over them', () => { const bad: string[] = []; for (const a of ISLES) for (const b of ISLES) if (a !== b) { const w = seaWay(a.pier, b.pier), end = [a.pier, b.pier]; let dry = 0; along(w, (x, z) => { if (ground(x, z) > -0.5 && !end.some((e) => Math.hypot(e.x - x, e.z - z) < 260)) dry++; }); if (dry || w.length < 3) bad.push(`${a.id}-${b.id} ${dry} ${w.length}`); } expect(bad).toEqual([]); });
  it('leads to the harbour first, then over the sea, then on foot', () => { const p = plan(P('home'), P('halfair'), undefined, 'ferry'); expect(p.legs.map((l) => l.how)).toEqual(['land', 'sea', 'land']); const e = p.legs[0].pts.at(-1)!; expect(e).toMatchObject(P('marina')); expect(p.board).toEqual({ by: 'ferry', to: 'hal' }); });
  it('leads to the airfield for a flight, and to a boat or helicopter to go yourself', () => {
    const f = plan(P('home'), P('syl:lodge'), 'car', 'flight'); expect(f.legs[0].pts.at(-1)).toMatchObject(P('airfield')); expect(f.board!.by).toBe('flight'); const b = plan(P('home'), P('syl:lodge'), 'car', 'boat'); expect(b.board).toBeNull(); expect(b.then).toContain('sail'); expect(b.legs.map((l) => l.how)).toEqual(['land', 'sea', 'land']); const h = plan(P('home'), P('syl:lodge'), 'car', 'fly'); expect(h.then).toContain('helicopter'); expect(h.legs[1].how).toBe('air');
  });
  it('changes at Island City between two far islands', () => { const p = plan(P('veypeak'), P('mir:rose'), undefined, 'ferry'); expect(p.board!.to).toBe('main'); expect(p.legs.map((l) => l.how)).toEqual(['land', 'sea', 'sea', 'land']); });
  it('stays on the island for places there, and goes straight in the air', () => { expect(plan(P('home'), P('bank'), 'car', 'ferry').legs).toHaveLength(1); expect(plan(P('home'), P('halfair'), 'heli', 'ferry').legs).toHaveLength(1); });
  it('sails to a pier and walks on from there', () => { const p = plan({ x: -190, z: 1000 }, P('veyvillage'), 'boat', 'ferry'); expect(p.legs.map((l) => l.how)).toEqual(['sea', 'land']); });
  it('stops at the shore for a spot in the water, and says how to go on', () => { const to = { x: -190, z: 1150 }, p = plan(P('home'), to, 'car', 'ferry'); expect(p.legs.map((l) => l.how)).toEqual(['land', 'sea']); let wet = 0; along(p.legs[0].pts, (x, z) => { if (ground(x, z) < -1.5) wet++; }); expect(wet).toBeLessThan(3); expect(p.then).not.toBe(''); });
  it('marks where a way leaves the road', () => { const p = plan(P('home'), { x: -430, z: -560 }, 'car', 'ferry').legs[0].pts as { off?: boolean }[]; expect(p.some((q) => q.off)).toBe(true); expect(p.some((q) => q.off === false)).toBe(true); });
  it('goes round walls', () => { const A = P('syl:lodge'), B = P('syl:wild'), q = ISLES.find((o) => o.id === 'syl')!, mid = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 }; walls.room = (x, _h, z, id) => id !== 'syl' || Math.hypot(x - mid.x, z - mid.z) > 30; const w = footWay(q, A, B); walls.room = null; let in30 = 0; along(w, (x, z) => { if (Math.hypot(x - mid.x, z - mid.z) < 24) in30++; }); expect(w.length).toBeGreaterThan(2); expect(in30).toBe(0); });
  it('tells water from land', () => { expect(atSea({ x: 1300, z: 700 })).toBe(true); expect(atSea(P('bank'))).toBe(false); expect(atSea(P('mir:rose'))).toBe(false); });
  it('is quick once warm', () => { const t = performance.now(); for (let i = 0; i < 5; i++) plan(P('veypeak'), P('mir:rose'), undefined, 'ferry'); expect((performance.now() - t) / 5).toBeLessThan(120); });
});
