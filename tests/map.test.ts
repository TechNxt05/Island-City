import { expect, test } from 'vitest';
import { KEY, hoursOf, kindOf, lineOf } from '../src/ui/mapKey';
import { ICON } from '../src/ui/icons';
import { ALL_PLACES } from '../src/world/layout';
import { WEAPONS, take, type Weapons } from '../src/game/weapons';

test('every place on the map is explained in the key with the same symbol', () => {
  for (const p of ALL_PLACES) { const l = lineOf(kindOf(p.id)); expect(l, p.id).toBeTruthy(); expect(l!.icon, p.id).toBe(p.icon); }
});
test('key lines are unique, described and drawable', () => {
  const all = KEY.flatMap((g) => g.lines); expect(new Set(all.map((l) => l.kind)).size).toBe(all.length);
  for (const l of all) { expect(l.what.length).toBeGreaterThan(5); if (l.icon) expect(ICON[l.icon], l.kind).toBeTruthy(); }
});
test('opening hours are shown in words', () => {
  expect(hoursOf('club', 23)).toBe('Open now, 20:00 to 05:00'); expect(hoursOf('club', 12)).toMatch(/^Closed now/); expect(hoursOf('home', 12)).toBe('');
});
test('weapons picked up from the ground', () => {
  const w: Weapons = {}; expect(take(w, 'pistol', 15)).toBe('new'); expect(w.pistol).toEqual({ mag: 12, ammo: 3 }); expect(take(w, 'pistol', 10)).toBe(10); expect(w.pistol!.ammo).toBe(13);
  w.pistol!.ammo = WEAPONS.pistol.ammo * 6; expect(take(w, 'pistol', 10)).toBe('full'); expect(take(w, 'bat', 0)).toBe('new'); expect(take(w, 'bat', 0)).toBe('full'); expect(take(w, 'fists', 0)).toBe('full');
});
