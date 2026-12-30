import { describe, expect, it } from 'vitest';
import { gearOf, nextTurn, spoken } from '../src/ui/gps';
import { ease } from '../src/core/settings';
import { gather, type Blip } from '../src/ui/map';

const line = (...p: [number, number][]) => { const out: { x: number; z: number }[] = []; for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [c, d] = p[i], n = Math.round(Math.hypot(c - a, d - b) / 6); for (let k = 0; k < n; k++) out.push({ x: a + ((c - a) * k) / n, z: b + ((d - b) * k) / n }); } const l = p[p.length - 1]; out.push({ x: l[0], z: l[1] }); return out; };
describe('directions', () => {
  /* facing +z, your left hand is towards +x */
  it('names the side of the next corner and how far it is', () => { const l = nextTurn({ x: 0, z: 0 }, line([0, 0], [0, 100], [100, 100]), 0)!, r = nextTurn({ x: 0, z: 0 }, line([0, 0], [0, 100], [-100, 100]), 0)!; expect(l.way).toBe('left'); expect(r.way).toBe('right'); expect(Math.abs(l.metres - 100)).toBeLessThan(9); });
  it('counts down as you get closer', () => { const r = line([0, 0], [0, 100], [100, 100]); expect(nextTurn({ x: 0, z: 60 }, r, 0)!.metres).toBeLessThan(50); expect(nextTurn({ x: 30, z: 100 }, r, Math.PI / 2)!.way).toBe('arrive'); });
  it('does not mention gentle curves', () => { const c = Array.from({ length: 60 }, (_, i) => ({ x: 200 - Math.cos(i * 0.02) * 200, z: Math.sin(i * 0.02) * 200 })); expect(nextTurn(c[0], c, 0)!.way).toBe('arrive'); });
  it('asks you to turn round when you face the wrong way', () => { expect(nextTurn({ x: 0, z: 0 }, line([0, 0], [0, 200]), Math.PI)!.way).toBe('back'); expect(nextTurn({ x: 0, z: 0 }, [], 0)).toBeNull(); });
  it('says distances in plain numbers', () => { expect(spoken(243, true)).toBe('240 m'); expect(spoken(1840, true)).toBe('1.8 km'); expect(spoken(1609, false)).toBe('1.0 mi'); });
  it('changes gear up with speed', () => { expect(gearOf(0, 60).gear).toBe('N'); expect(gearOf(-4, 60).gear).toBe('R'); let last = 0; for (let v = 1; v < 66; v++) { const g = gearOf(v, 60); expect(+g.gear).toBeGreaterThanOrEqual(last); expect(g.revs).toBeLessThanOrEqual(1); last = +g.gear; } expect(last).toBe(5); });
});
describe('map symbols', () => {
  const at = (x: number, z: number, id: string, kind = 'shop'): Blip => ({ x, z, color: '#fff', id, kind, name: id, icon: 'cart' }), many = [at(0, 0, 'a'), at(9, 0, 'b'), at(0, 9, 'c', 'bank'), at(500, 0, 'd')];
  it('groups places that would overlap and keeps every one of them', () => { const r = gather(many, 0.35); expect(r).toHaveLength(2); expect(r.find((q) => q.group)!.group).toHaveLength(3); });
  it('takes groups apart when you zoom in, or point at a kind in the key', () => { expect(gather(many, 6).some((q) => q.group)).toBe(false); expect(gather(many, 0.35, 'bank').some((q) => q.id === 'c')).toBe(true); });
  it('never hides you, your goal or the police in a group', () => { const live: Blip[] = [{ x: 1, z: 1, color: '#fff', kind: 'you' }, { x: 2, z: 1, color: '#fff', kind: 'goal' }, { x: 1, z: 2, color: '#fff', kind: 'police' }]; const r = gather([...many, ...live], 0.35); for (const l of live) expect(r).toContain(l); });
});
describe('keeping it smooth', () => {
  const run = (fps: number, secs: number, soft = true) => { let n = { rest: 0, slow: 0 }; for (let t = 0; t < secs; t += 0.05) n = ease(n, 0.05, fps, soft); return n.rest; };
  it('rests one extra at a time, only when it stays slow and the picture is already softened', () => { expect(run(25, 3)).toBe(0); expect(run(25, 5)).toBe(1); expect(run(25, 9.5)).toBe(2); expect(run(60, 60)).toBe(0); expect(run(25, 60, false)).toBe(0); });
  it('ignores a short dip', () => { let n = { rest: 0, slow: 0 }; for (let k = 0; k < 20; k++) { for (let t = 0; t < 2; t += 0.05) n = ease(n, 0.05, 20, true); for (let t = 0; t < 2; t += 0.05) n = ease(n, 0.05, 60, true); } expect(n.rest).toBe(0); });
});
