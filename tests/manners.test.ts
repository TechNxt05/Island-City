import { beforeAll, describe, expect, it } from 'vitest';
import { FIRST_IN, FIRST_OUT, GAP, LASTS, SWEET, friendly, sweet, gesture, hail, type Gesture } from '../src/game/manners';
import { Physics, GROUPS } from '../src/physics/physics';
import { Statics } from '../src/world/statics';
import { cityLine, pose } from '../src/world/lines';
import { BACK, CLOCKS, FRONT_E, PORTERS, buildStation, frame } from '../src/world/station';
import { heightAt } from '../src/world/terrain';

describe('greetings', () => {
  it('start and end at rest, and never jerk', () => {
    for (const kind of Object.keys(LASTS) as Gesture[]) { const L = LASTS[kind]; for (const t of [0, L]) { const q = gesture(kind, t); expect(q.k, kind).toBeLessThan(0.001); expect(Math.abs(q.nod) + Math.abs(q.bow), kind).toBeLessThan(0.001); } let was = gesture(kind, 0); for (let t = 1 / 60; t < L; t += 1 / 60) { const q = gesture(kind, t); expect(Math.abs(q.k - was.k), kind).toBeLessThan(0.09); expect(Math.hypot(...q.at.map((v, i) => v - was.at[i])), kind).toBeLessThan(0.05); was = q; } }
  });
  it('hands meet in the middle of a handshake', () => { const [x, y, z] = gesture('shake', LASTS.shake / 2).at; expect(Math.abs(x)).toBeLessThan(0.05); expect(y).toBeGreaterThan(0.9); expect(y).toBeLessThan(1.15); expect(Math.abs(z - GAP / 2)).toBeLessThan(0.05); });
  it('come from one person in seven, and one in seven asks you out', () => { expect(FIRST_OUT).toBeCloseTo(1 / 7); expect(SWEET).toBeCloseTo(1 / 7); const N = 20000; let a = 0, b = 0; for (let i = 0; i < N; i++) { const f = friendly(i, FIRST_IN), s = sweet(i); expect(f && s).toBe(false); if (f) a++; if (s) b++; } expect(a / N).toBeCloseTo(1 / 7, 1); expect(Math.abs(b / N - 1 / 7)).toBeLessThan(0.02); });
  it('come from some people only, always the same ones', () => { const n = Array.from({ length: 3000 }, (_, i) => friendly(i, 0.34)); const share = n.filter(Boolean).length / n.length; expect(share).toBeGreaterThan(0.28); expect(share).toBeLessThan(0.4); expect(Array.from({ length: 3000 }, (_, i) => friendly(i, 0.34))).toEqual(n); });
  it('suit the hour', () => { expect([8, 13, 20, 1].map(hail)).toEqual(['Good morning', 'Good afternoon', 'Good evening', 'Good evening']); });
});

describe('city stations', () => {
  let phys: Physics; const line = cityLine(heightAt), kits: ReturnType<typeof frame>[] = [];
  beforeAll(async () => { phys = await Physics.create(); const s = new Statics(phys); line.stops.forEach((q, i) => { buildStation(s, line, q, heightAt, 0, i); kits.push(frame(line, q, heightAt, s)); }); phys.world.step(); }, 40000);
  const ray = (k: ReturnType<typeof frame>, a: number, e0: number, e1: number, y: number) => { const p = k.at(a, y, e0), q = k.at(a, y, e1), L = Math.hypot(q.x - p.x, q.z - p.z); return phys.ray(p, { x: (q.x - p.x) / L, y: 0, z: (q.z - p.z) / L }, L, GROUPS.hitWorld); };
  it('can be walked through from the square to the stairs', () => { for (const k of kits) for (const y of [0.5, 1.1, 1.8]) for (const a of [-0.9, 0, 0.9]) expect(ray(k, a, FRONT_E + 4, BACK - 3, y), `${a} ${y}`).toBeNull(); });
  it('have walls that hold', () => { for (const k of kits) for (const e of [18, 23, 28]) { const p = k.at(0, 1.6, e), q = k.at(14, 1.6, e), L = 14; expect(phys.ray(p, { x: (q.x - p.x) / L, y: 0, z: (q.z - p.z) / L }, L, GROUPS.hitWorld)).not.toBeNull(); } });
  it('stand on level ground beside the line, with a porter and clocks', () => { expect(PORTERS.length).toBe(line.stops.length); expect(CLOCKS.length).toBeGreaterThan(5); kits.forEach((k, i) => { const p = pose(line, line.stops[i].s); for (const a of [-21, 0, 21]) for (const e of [BACK, FRONT_E, 43]) { const q = k.at(a, 0, e); expect(Math.abs(heightAt(q.x, q.z) - k.y), `${a} ${e}`).toBeLessThan(0.3); } const f = k.at(0, 0, FRONT_E); expect(Math.hypot(f.x - p.x, f.z - p.z)).toBeCloseTo(FRONT_E, 1); }); });
});
