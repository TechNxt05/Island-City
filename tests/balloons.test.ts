import { describe, expect, it } from 'vitest';
import { LIFT, SITES, SKINS, climb, girth, windAt } from '../src/game/balloons';
import { buildTerrain, heightAt } from '../src/world/terrain';
import { LANDS } from '../src/lands/lands';
import { shoreAway, chart } from '../src/world/shores';
buildTerrain();
const ground = (x: number, z: number) => { const l = LANDS.find((q) => Math.abs(x - q.x) < q.half && Math.abs(z - q.z) < q.half); return l ? l.ground(x - l.x, z - l.z).h : heightAt(x, z); };
describe('hot air balloons', () => {
  it('have the shape of a balloon: narrow mouth, widest above the middle, closed on top', () => { const r = Array.from({ length: 101 }, (_, i) => girth(i / 100)), top = r.indexOf(Math.max(...r)); expect(r[0]).toBeLessThan(1.1); expect(top).toBeGreaterThan(55); expect(top).toBeLessThan(72); expect(r[100]).toBeLessThan(0.1); for (let i = 1; i < 101; i++) expect(Math.abs(r[i] - r[i - 1])).toBeLessThan(1.6); for (const s of SKINS) for (let g = 0; g < 20; g++) for (let j = 0; j < 10; j++) expect(s(g, j)).toHaveLength(3); });
  it('rise slowly on heat, sink on vented air and hang in between', () => { let v = 0; for (let i = 0; i < 60; i++) v = climb(v, 1, 1 / 60); expect(v).toBeGreaterThan(0.8); expect(v).toBeLessThan(LIFT.up); for (let i = 0; i < 1200; i++) v = climb(v, 0, 1 / 60); expect(Math.abs(v)).toBeLessThan(0.1); for (let i = 0; i < 600; i++) v = climb(v, -1, 1 / 60); expect(v).toBeLessThan(-3); });
  it('meet another wind at another height', () => { const a = windAt(5, 0), b = windAt(120, 0); expect(Math.hypot(b.x, b.z)).toBeGreaterThan(Math.hypot(a.x, a.z)); expect(a.x * b.x + a.z * b.z).toBeLessThan(Math.hypot(a.x, a.z) * Math.hypot(b.x, b.z) * 0.5); });
  it('stand on level, dry meadows inside the reach of the wind', () => { while (!chart(40)); for (const s of SITES) { const y = ground(s.x, s.z); expect(y, s.id).toBeGreaterThan(2.5); for (let k = 0; k < 8; k++) expect(Math.abs(ground(s.x + Math.sin(k * 0.785) * 2.5, s.z + Math.cos(k * 0.785) * 2.5) - y), s.id).toBeLessThan(0.55); expect(shoreAway(s.x, s.z)).toBeLessThan(200); } });
});
