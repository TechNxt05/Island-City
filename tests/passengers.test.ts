import { describe, expect, it } from 'vitest';
import { cityLine, foot, pose } from '../src/world/lines';
import { down, edge, follow, offset, out, spots } from '../src/world/seats';
import { heightAt } from '../src/world/terrain';

const l = cityLine(heightAt);
describe('train passengers', () => {
  it('has places that do not overlap and face the aisle', () => { for (const mono of [false, true]) { const s = spots(mono); s.forEach((a, i) => { expect(Math.abs(a.x)).toBeLessThan(mono ? 1.25 : 1.4); expect(Math.abs(a.z)).toBeLessThan(4.95); if (a.sit) expect(Math.sin(a.yaw) * a.x).toBeLessThan(0); s.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.5)); }); } });
  it('leaves through a door, never through the side of the carriage', () => {
    for (const side of [1, -1]) for (let c = 0; c < l.cars; c++) for (const s of spots(false)) { const way = out(l, c, side, s, 0.2), p = { ...way[0], i: 1 }; for (let k = 0; k < 400; k++) { const was = p.o, end = follow(p, way, 0.05); if (was < 1.4 && p.o >= 1.4) { const z = p.a - offset(l, c); expect(Math.abs(z)).toBeGreaterThan(1.8); expect(Math.abs(z)).toBeLessThan(3.2); } if (end) break; } expect(p.o).toBeGreaterThan(edge(l)); }
  });
  it('gets from the seat to the platform before the train leaves', () => { for (const s of spots(false)) { const way = out(l, 0, 1, s, 0), p = { ...way[0], i: 1 }; let t = 1.2; while (!follow(p, way, 1.25 / 60) && t < 30) t += 1 / 60; expect(t).toBeLessThan(10); } });
  it('ends the stairs on the ground', () => { l.stops.forEach((q) => { const f = foot(l, q, heightAt), top = pose(l, q.s).y + l.floor, w = down(l, { a: f.a, drop: top - f.y }, 0); expect(top + w[w.length - 1].y).toBeCloseTo(f.y, 5); }); });
});
