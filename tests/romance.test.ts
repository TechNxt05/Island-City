import { describe, expect, it } from 'vitest';
import { DATES, DATE_IDS, FOND, PARTNERS, answer, chat, closer, freshHeart, gift, isAround, repairHearts, went } from '../src/game/romanceRules';
import { PEOPLE, WEARS } from '../src/game/looks';
import { placeById } from '../src/world/layout';
import { repairLife } from '../src/game/underworld';

describe('romance', () => {
  it('is between adults who exist, live somewhere and are out by day', () => { expect(PARTNERS.map((p) => p.id).sort()).toEqual(PEOPLE.map((p) => p.id).sort()); for (const p of PARTNERS) { expect(p.age).toBeGreaterThanOrEqual(25); expect(placeById(p.at)).toBeTruthy(); expect(isAround(p, 12)).toBe(true); expect(isAround(p, 3)).toBe(false); expect(p.topics.filter((t) => t.good).length).toBe(2); } for (const d of DATE_IDS) expect(WEARS.some((w) => w.id === DATES[d].wear)).toBe(true); });
  it('starts with getting to know each other', () => { const p = PARTNERS[0], h = freshHeart(); expect(answer(p, h, 'beach', 0)).toMatch(/hardly know/); let now = 0; for (let i = 0; i < 2; i++) { now += 7; chat(p, h, 0, now); gift(h, now); } expect(answer(p, h, 'beach', now + 7)).toBeNull(); });
  it('takes no for an answer', () => { const p = PARTNERS[0], h = freshHeart(); answer(p, h, 'dance', 10); h.fond = 100; expect(answer(p, h, 'dance', 11)).toMatch(/not today/); expect(answer(p, h, 'dance', 17)).toBeNull(); const b = PARTNERS.find((q) => q.taken)!, k = { ...freshHeart(), fond: 100 }; for (const d of DATE_IDS) expect(answer(b, k, d, 50)).toBe(b.taken); for (const c of ['hands', 'hug', 'kiss'] as const) expect(closer(b, k, c)).toBeTruthy(); });
  it('lets you stay friends', () => { const h = { ...freshHeart(), fond: 90, friends: true }; expect(answer(PARTNERS[0], h, 'beach', 50)).toMatch(/friends/); expect(closer(PARTNERS[0], h, 'kiss')).toMatch(/Friends/); });
  it('talking on and on does not help', () => { const p = PARTNERS[1], h = freshHeart(); for (let i = 0; i < 20; i++) chat(p, h, 0, 5 + i * 0.01); expect(h.fond).toBe(9); expect(gift(h, 5)).toBe(true); expect(gift(h, 6)).toBe(false); });
  it('a kiss needs more than one evening', () => { for (const p of PARTNERS.filter((q) => !q.taken)) { const h = { ...freshHeart(), fond: DATES[p.likes].need }; went(p, h, p.likes, 10); expect(closer(p, h, 'hands')).toBeNull(); if (DATES[p.likes].need + 20 < FOND.kiss) expect(closer(p, h, 'kiss')).toBeTruthy(); } });
  it('survives damaged saves', () => { for (const bad of [null, 4, 'x', [], { elena: 5 }, { nobody: { fond: 5 } }]) expect(repairHearts(bad)).toEqual({}); const h = repairHearts({ elena: { fond: 1e9, chat: NaN, friends: 'yes', dates: 2.5 } }).elena; expect(h).toEqual({ ...freshHeart(), fond: 100, dates: 2 }); expect(repairLife({ hours: 5, love: { mei: { fond: 40, out: 900 } } }).love.mei.out).toBe(5); });
});
