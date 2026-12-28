import { beforeAll, describe, expect, it } from 'vitest';
import { ALL_PLACES, BRIDGE, ROOF, poolAt } from '../src/world/layout';
import { DWELL, beside, cityLine, foot, pose, roundTrip, wait, whereIs, type Line } from '../src/world/lines';
import { buildTerrain, heightAt } from '../src/world/terrain';
import { DINO, LAGOON, TRACKS, isleGround, lineDist } from '../src/dino/layout';
import { isleHeight, monoLine } from '../src/dino/mono';

let lines: [Line, (x: number, z: number) => number, string][];
beforeAll(() => { buildTerrain(); lines = [[cityLine(heightAt), heightAt, 'rail'], [monoLine(), isleHeight, 'mono']]; });
describe('railways', () => {
  it('clear the ground and climb gently', () => { for (const [l, g] of lines) for (let i = 0; i < l.pts.length; i++) { const p = l.pts[i], q = l.pts[(i + 1) % l.pts.length]; expect(p.y - Math.max(0, g(p.x, p.z)), `${l.id} ${i}`).toBeGreaterThan(5.5); expect(Math.abs(q.y - p.y) / l.step, `${l.id} ${i} ${p.x.toFixed(0)},${p.z.toFixed(0)}`).toBeLessThan(0.13); } });
  it('bend gently enough for a carriage', () => { for (const [l] of lines) for (let s = 0; s < l.len; s += 3) { const a = pose(l, s).yaw, b = pose(l, s + 6).yaw, d = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); expect(d, `${l.id} ${s}`).toBeLessThan(0.62); } });
  it('trains never jump, stop at every station, and never share a stretch of track', () => { for (const [l] of lines) { const T = roundTrip(l), seen = new Set<number>(); let last = whereIs(l, 0, 0).s; for (let t = 0; t < T; t += 0.1) { const w = whereIs(l, 0, t), d = (((w.s - last) % l.len) + l.len) % l.len; expect(Math.min(d, l.len - d), `${l.id} ${t}`).toBeLessThan(l.top * 0.1 + 0.05); last = w.s; if (w.at >= 0) seen.add(w.at); const o = whereIs(l, 1, t), gap = Math.abs(o.s - w.s) % l.len; expect(Math.min(gap, l.len - gap)).toBeGreaterThan(l.cars * l.gap); } expect(seen.size).toBe(l.stops.length); } });
  it('tells the right waiting time', () => { for (const [l] of lines) for (let i = 0; i < l.stops.length; i++) for (const t of [3, 40, 77]) { const w = wait(l, i, t); expect(w).toBeLessThan(roundTrip(l)); expect([0, 1].some((k) => whereIs(l, k, t + w + 0.2).at === i), `${l.id} ${i} ${t}`).toBe(true); } expect(DWELL).toBeGreaterThan(8); });
  it('puts the map symbols at the foot of the stairs', () => { for (const [l, g, id] of lines) for (const q of l.stops) { const f = foot(l, q, g), near = ALL_PLACES.filter((p) => p.id.startsWith(id)).map((p) => Math.hypot(p.x - f.x, p.z - f.z)); console.log(l.id, q.name, 'foot', (f.x - (id === 'mono' ? DINO.x : 0)).toFixed(1), (f.z - (id === 'mono' ? DINO.z : 0)).toFixed(1), 'len', l.len.toFixed(0), 'trip', roundTrip(l).toFixed(0)); expect.soft(Math.min(...near), q.name).toBeLessThan(4.5); expect(f.y).toBeGreaterThan(2); expect(pose(l, q.s).y + l.floor - f.y).toBeGreaterThan(3); void beside; } });
});
describe('new places', () => {
  it('the bridge starts and ends on land and crosses water', () => { const { a, b } = BRIDGE; expect(heightAt(a.x, a.z)).toBeGreaterThan(3); expect(heightAt(b.x, b.z)).toBeGreaterThan(3); expect(heightAt((a.x + b.x) / 2 + 30, (a.z + b.z) / 2 + 17)).toBeLessThan(-5); });
  it('the rooftop pool holds water only inside its edges', () => { const { x, z, y, pool } = ROOF; expect(poolAt(x + pool.x, y, z + pool.z)).toBeGreaterThan(y - 0.5); expect(poolAt(x + pool.x + pool.hx + 0.1, y, z + pool.z)).toBeNull(); expect(poolAt(x + pool.x, 6, z + pool.z)).toBeNull(); });
  it('the lagoon is deep water away from the tracks', () => { expect(isleGround(LAGOON.x, LAGOON.z).h).toBeLessThan(-3.5); for (const t of TRACKS) expect(lineDist(LAGOON.x, LAGOON.z, t).d).toBeGreaterThan(70); });
});
