import { describe, expect, it } from 'vitest';
import { gearOf, nextTurn, spoken } from '../src/ui/gps';
import { ease } from '../src/core/settings';
import { choose, type Blip } from '../src/ui/map';
import { CATS, catOf, kindOf } from '../src/ui/mapKey';
import { ALL_PLACES } from '../src/world/layout';
import { GROUPS, happening, stopAt } from '../src/game/goto';
import { coming } from '../src/game/fixtures';
import { ICON } from '../src/ui/icons';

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
  const at = (x: number, z: number, id: string, kind: string): Blip => ({ x, z, color: '#fff', id, kind, name: id, icon: 'cart' }), many = [at(0, 0, 'store1', 'store'), at(9, 0, 'marina', 'marina'), at(0, 9, 'bank', 'bank'), at(500, 0, 'home', 'home')], ids = (b: Blip[]) => b.map((q) => q.id).sort();
  it('shows the main places from far out and the rest as you zoom in', () => { expect(ids(choose(many, 0.22))).toEqual(['home', 'marina']); expect(ids(choose(many, 4))).toEqual(['bank', 'home', 'marina', 'store1']); expect(choose(many, 0.1)).toEqual([]); });
  it('gives the space to the more important place when two would overlap', () => { expect(ids(choose(many, 0.8))).toEqual(['home', 'marina']); });
  it('shows only one kind when it is picked', () => { expect(ids(choose(many, 0.3, 'work'))).toEqual(['bank']); });
  it('never hides you, your goal or the police', () => { const live: Blip[] = [{ x: 1, z: 1, color: '#fff', kind: 'you' }, { x: 2, z: 1, color: '#fff', kind: 'goal' }, { x: 1, z: 2, color: '#fff', kind: 'police' }]; for (const s of [0.05, 0.3, 2]) for (const l of live) expect(choose([...many, ...live], s, 'fun')).toContain(l); });
  it('every place belongs to a kind that has a button', () => { for (const p of ALL_PLACES) expect(CATS.some((c) => c.id === catOf(kindOf(p.id)))).toBe(true); });
  it('every shortcut leads to real places, with a picture', () => { for (const h of [3, 9, 12, 15, 18, 21]) for (const a of [...GROUPS.flatMap((q) => q.aims), ...happening(h)]) { expect(ICON[a.icon], a.name).toBeTruthy(); for (const s of a.stops) expect(stopAt(s).name).toBeTruthy(); } });
  it('tells which matches are on and which come next', () => { expect(coming(11)[0].wait).toBe(0); expect(coming(9)[0]).toMatchObject({ wait: 1 }); expect(coming(23)).toHaveLength(0); expect(coming(23, 24)[0].f.id).toBe('cricket'); });
});
describe('keeping it smooth', () => {
  const run = (fps: number, secs: number, soft = true) => { let n = { rest: 0, slow: 0 }; for (let t = 0; t < secs; t += 0.05) n = ease(n, 0.05, fps, soft); return n.rest; };
  it('rests one extra at a time, only when it stays slow and the picture is already softened', () => { expect(run(25, 3)).toBe(0); expect(run(25, 5)).toBe(1); expect(run(25, 9.5)).toBe(2); expect(run(60, 60)).toBe(0); expect(run(25, 60, false)).toBe(0); });
  it('ignores a short dip', () => { let n = { rest: 0, slow: 0 }; for (let k = 0; k < 20; k++) { for (let t = 0; t < 2; t += 0.05) n = ease(n, 0.05, 20, true); for (let t = 0; t < 2; t += 0.05) n = ease(n, 0.05, 60, true); } expect(n.rest).toBe(0); });
});
