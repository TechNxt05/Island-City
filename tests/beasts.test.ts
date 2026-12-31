import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BEASTS, HERDS, next, notice, type Around } from '../src/lands/beasts';
import { barred } from '../src/lands/sylive';
import { sylHeight } from '../src/lands/sylvara';
import { inSeason, seasonAt, forecast } from '../src/world/sky';

const far: Around = { dist: 90, speed: 0, crouch: false, vehicle: false, loud: false, off: false };
describe('animals of Sylvara', () => {
  it('has a baked body, a simple body and matching feet for every kind', () => { const f = JSON.parse(readFileSync('public/assets/animals.json', 'utf8')), s = JSON.stringify(f); for (const b of Object.values(BEASTS)) { expect(s, b.id).toContain(`"${b.id}"`); expect(s, b.id).toContain(`"${b.id}/lo"`); expect(b.run).toBeGreaterThan(b.walk); } expect(new Set(HERDS.map((h) => h[0])).size).toBe(Object.keys(BEASTS).length); });
  it('puts every herd on gentle, dry ground', () => { for (const [k, , x, z] of HERDS) { expect(barred(x, z), `${k} ${x} ${z}`).toBe(false); expect(Math.hypot(sylHeight(x + 3, z) - sylHeight(x - 3, z), sylHeight(x, z + 3) - sylHeight(x, z - 3)) / 6, `${k} ${x} ${z}`).toBeLessThan(0.62); } });
  it('grazes when nobody is near and runs only when it is shy', () => { expect(next(BEASTS.deer, 'graze', 5, far)).toBe('graze'); expect(next(BEASTS.deer, 'graze', 5, { ...far, dist: 5, speed: 5 })).toBe('flee'); expect(next(BEASTS.elephant, 'graze', 5, { ...far, dist: 4, speed: 5 })).not.toBe('flee'); });
  it('lets a careful visitor come closer', () => { expect(notice(BEASTS.deer, { ...far, crouch: true })).toBeLessThan(notice(BEASTS.deer, far) * 0.6); expect(next(BEASTS.deer, 'graze', 5, { ...far, dist: 9, crouch: true })).toBe('graze'); });
  it('warns before it charges, and then calms down', () => { const a = { ...far, dist: 3 }; expect(next(BEASTS.lion, 'graze', 9, a)).toBe('alert'); expect(next(BEASTS.lion, 'alert', 0.5, a)).toBe('alert'); expect(next(BEASTS.lion, 'alert', 2, a)).toBe('warn'); expect(next(BEASTS.lion, 'warn', 4, a)).toBe('alert'); expect(next(BEASTS.lion, 'alert', 4, far)).toBe('graze'); });
});
describe('seasons', () => {
  it('starts in spring and goes round in eight days', () => { expect(seasonAt(0)).toBe(0); expect(seasonAt(24 * 2)).toBe(1); expect(seasonAt(24 * 4)).toBe(2); expect(seasonAt(24 * 6)).toBe(3); expect(seasonAt(24 * 8)).toBe(0); });
  it('slides from one season to the next', () => { for (let h = 0; h < 400; h++) { const a = seasonAt(h), b = seasonAt(h + 1), d = Math.abs(((b - a + 6) % 4) - 2); expect(d).toBeLessThan(0.16); expect(inSeason(a, 0) + inSeason(a, 1) + inSeason(a, 2) + inSeason(a, 3)).toBeCloseTo(1); } });
  it('snows more in winter only', () => { const count = (w: number) => Array.from({ length: 1000 }, (_, i) => forecast(i / 1000, w)).filter((x) => x === 'snow').length; expect(count(1)).toBeGreaterThan(count(0) * 2); });
});
