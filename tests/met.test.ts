import { describe, expect, it } from 'vitest';
import { HER, HIS, MOST, again, asPartner, danced, keep, meet, repairMet, slowly, willing, type Met } from '../src/game/met';
import { answer, closer, freshHeart } from '../src/game/romanceRules';
import { repairLife } from '../src/game/underworld';
import { FIRST_IN, FIRST_OUT } from '../src/game/manners';

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647, some = (n: number) => { const r = dice(77); return Array.from({ length: n }, (_, i) => meet(r, 'women/Formal', i % 5, i % 2 === 0, [])); };
describe('people met by chance', () => {
  it('are adults with a name of their own', () => { const known: string[] = [], r = dice(5); for (let i = 0; i < 12; i++) { const m = meet(r, 'men/Suit', 1, i % 2 === 0, known); expect(known).not.toContain(m.name); known.push(m.name); expect(m.age).toBeGreaterThanOrEqual(23); expect((m.her ? HER : HIS).includes(m.name)).toBe(true); } });
  it('want different things: love, friendship or just a dance', () => { const all = some(600), n = (w: Met['wish']) => all.filter((m) => m.wish === w).length; expect(n('love')).toBeGreaterThan(280); expect(n('friends')).toBeGreaterThan(60); expect(n('taken')).toBeGreaterThan(60); });
  it('sometimes say no to a dance', () => { const r = dice(9), yes = Array.from({ length: 2000 }, () => willing(r())).filter(Boolean).length / 2000; expect(yes).toBeGreaterThan(0.65); expect(yes).toBeLessThan(0.85); });
  it('dance fast before they dance slowly, and a no stays a no', () => {
    const all = some(200), love = all.find((m) => m.wish === 'love')!, p = asPartner(love), h = freshHeart(); expect(slowly(p, h)).toMatch(/quick song/); danced(h, false, 1); expect(slowly(p, h)).toBeNull(); expect(again(p, h)).toMatch(/hardly/); danced(h, true, 2); expect(again(p, h)).toBeNull();
    for (const w of ['friends', 'taken'] as const) { const q = asPartner(all.find((m) => m.wish === w)!), k = { ...freshHeart(), fond: 100 }; expect(slowly(q, k)).not.toBeNull(); expect(again(q, k)).not.toBeNull(); expect(answer(q, k, 'beach', 50)).not.toBeNull(); expect(closer(q, k, 'kiss')).not.toBeNull(); }
    const f = { ...freshHeart(), fond: 90, friends: true }; expect(slowly(p, f)).toMatch(/friends/); expect(again(p, f)).toMatch(/friends/);
  });
  it('do not fall for somebody in a single long night', () => { const h = freshHeart(); for (let i = 1; i < 30; i++) danced(h, true, i); expect(h.fond).toBeLessThan(65); });
  it('fit in the phone, and the closest ones stay', () => { let l: Met[] = []; const r = dice(3); for (let i = 0; i < 20; i++) { const m = meet(r, 'men/Suit', 0, i % 2 === 0, l.map((q) => q.name)); m.heart.fond = i === 0 ? 99 : i; l = keep(l, m); } expect(l.length).toBe(MOST); expect(Math.max(...l.map((q) => q.heart.fond))).toBe(99); expect(new Set(l.map((q) => q.id)).size).toBe(MOST); });
  it('survive a save, and damaged ones', () => { const l = some(4).filter((m, i, a) => a.findIndex((q) => q.id === m.id) === i); expect(repairMet(JSON.parse(JSON.stringify(l)))).toEqual(l); for (const bad of [null, 4, 'x', {}, [null, 3, { name: 'Nobody', skin: 'x' }, { name: 'Mira', skin: '<b>' }]]) expect(repairMet(bad)).toEqual([]); expect(repairLife({}).met).toEqual([]); });
  it('speak first one time in seven', () => { expect(FIRST_OUT).toBeLessThan(0.2); expect(FIRST_IN).toBeLessThan(0.15); });
});
