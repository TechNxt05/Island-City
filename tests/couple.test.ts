import { describe, expect, it } from 'vitest';
import { couple, DANCES, DANCE_IDS, foot, partnerOf } from '../src/game/couple';
import { TUNES } from '../src/core/tunes';
import { JOBS, LOVES, WARMTH, own } from '../src/game/chatter';

const H = [[1.66, 1.57], [1.6, 1.72]];
describe.each(DANCE_IDS)('%s', (id) => {
  const d = DANCES[id], span = d.phrase * 2;
  it('has an even number of steps in order, each ending before the same foot moves again', () => { expect(d.steps.length % 2).toBe(0); d.steps.forEach(([a, l], i) => { const n = d.steps[i + 1] ?? [d.steps[0][0] + d.phrase, 0]; expect(a + l).toBeLessThanOrEqual(n[0] + 1e-6); }); });
  it('moves smoothly, also when it starts again', () => { let was = couple(id, 0, 1, 1.66, 1.57); for (let b = 0.02; b < span; b += 0.02) { const now = couple(id, b, 1, 1.66, 1.57); for (const k of ['a', 'b'] as const) { expect(Math.hypot(now[k].x - was[k].x, now[k].z - was[k].z), `${k} at ${b}`).toBeLessThan(0.04); expect(Math.abs(Math.atan2(Math.sin(now[k].yaw - was[k].yaw), Math.cos(now[k].yaw - was[k].yaw)))).toBeLessThan(0.16); } was = now; } });
  it('keeps both on a small floor and never inside each other', () => { for (let b = 0; b < span; b += 0.1) { const q = couple(id, b, 1, 1.66, 1.57); expect(Math.hypot(q.a.x, q.a.z)).toBeLessThan(1.4); expect(Math.hypot(q.b.x, q.b.z)).toBeLessThan(1.4); expect(Math.hypot(q.a.x - q.b.x, q.a.z - q.b.z)).toBeGreaterThan(0.33); } });
  it('has hands that reach and joined hands that meet', () => { for (const [ha, hb] of H) for (let b = 0; b < d.phrase; b += 0.1) { const q = couple(id, b, 1, ha, hb); for (const s of [q.sa, q.sb]) for (const h of s.hand) { expect(Math.hypot(h[0], h[2]), `hand at ${b}`).toBeLessThan(0.66); expect(Number.isFinite(h[1])).toBe(true); } const w = (p: typeof q.a, h: number[]) => [p.x + Math.cos(p.yaw) * h[0] + Math.sin(p.yaw) * h[2], h[1], p.z - Math.sin(p.yaw) * h[0] + Math.cos(p.yaw) * h[2]]; if (id === 'slow') continue; const l = w(q.a, q.sa.hand[0]), r = w(q.b, q.sb.hand[1]); expect(Math.hypot(l[0] - r[0], l[1] - r[1], l[2] - r[2]), `joined at ${b}`).toBeLessThan(0.2); } });
  it('has feet that stand still on the floor between steps', () => { for (const [at, first] of [[(q: number) => d.lead(q, 1), true], [(q: number) => partnerOf(d, q, 1), false]] as const) for (const left of [true, false]) { let was = foot(d, at, 0, left, first), up = false; for (let b = 0.01; b < span; b += 0.01) { const f = foot(d, at, b, left, first); if (!f.y && !was.y) expect(Math.hypot(f.x - was.x, f.z - was.z)).toBeLessThan(0.002); else expect(Math.hypot(f.x - was.x, f.z - was.z)).toBeLessThan(0.05); up ||= f.y > 0; was = f; } expect(up).toBe(true); } });
  it('needs no impossible steps', () => { let far = 0, n = 0; for (let b = 0; b < d.phrase; b += 0.05) { const q = couple(id, b, 1, 1.66, 1.57); for (const s of [q.sa, q.sb]) for (const f of s.foot) { n++; if (Math.hypot(f[0], f[2]) > 0.47) far++; } } expect(far / n).toBeLessThan(0.05); });
});
describe('tunes and talk', () => {
  it('fit their bars and the speed of the dance', () => { for (const [k, t] of Object.entries(TUNES)) { expect(t.bpm).toBe(DANCES[k as 'waltz'].bpm); for (const l of [t.bass, t.comp, t.tick, t.drum, ...t.top]) expect(l.length, k).toBe(t.bar); for (const n of [...t.chords, ...t.top].flat()) expect(n === 0 || (n > 30 && n < 100)).toBe(true); } });
  it('only close dances need somebody to like you first', () => { expect(DANCE_IDS.filter((k) => DANCES[k].near).sort()).toEqual(['rumba', 'slow', 'tango']); });
  it('people keep their own answers, and a good talk is enough for a first date', () => { expect(own(JOBS, 'a')).toBe(own(JOBS, 'a')); expect(new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((q) => own(LOVES, q))).size).toBeGreaterThan(3); expect(Object.values(WARMTH).reduce((a, b) => a + b)).toBeGreaterThan(15); });
});
