import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BEASTS, CHASE, HERDS, headStart, next, notice, prowl, temper, temperOf, type Act, type Around } from '../src/lands/beasts';
import { barred } from '../src/lands/sylive';
import { sylHeight } from '../src/lands/sylvara';
import { CLINICS, clinicId } from '../src/world/clinicPlan';
import { placeById } from '../src/world/layout';
import { ISLES, isleOf, nearestIsle } from '../src/world/trip';
import { buildTerrain } from '../src/world/terrain';
import { inSeason, seasonAt, forecast } from '../src/world/sky';

buildTerrain();
const far: Around = { dist: 90, speed: 0, crouch: false, vehicle: false, loud: false, off: false };
describe('animals of Sylvara', () => {
  it('has a baked body, a simple body and matching feet for every kind', () => { const f = JSON.parse(readFileSync('public/assets/animals.json', 'utf8')), s = JSON.stringify(f); for (const b of Object.values(BEASTS)) { expect(s, b.id).toContain(`"${b.id}"`); expect(s, b.id).toContain(`"${b.id}/lo"`); expect(b.run).toBeGreaterThan(b.walk); } /* camels live on Qadira */ expect(new Set(HERDS.map((h) => h[0])).size).toBe(Object.keys(BEASTS).length - 1); });
  it('puts every herd on gentle, dry ground', () => { for (const [k, , x, z] of HERDS) { expect(barred(x, z), `${k} ${x} ${z}`).toBe(false); expect(Math.hypot(sylHeight(x + 3, z) - sylHeight(x - 3, z), sylHeight(x, z + 3) - sylHeight(x, z - 3)) / 6, `${k} ${x} ${z}`).toBeLessThan(0.62); } });
  it('grazes when nobody is near and runs only when it is shy', () => { expect(next(BEASTS.deer, 'graze', 5, far)).toBe('graze'); expect(next(BEASTS.deer, 'graze', 5, { ...far, dist: 5, speed: 5 })).toBe('flee'); expect(next(BEASTS.elephant, 'graze', 5, { ...far, dist: 4, speed: 5 })).not.toBe('flee'); });
  it('lets a careful visitor come closer', () => { expect(notice(BEASTS.deer, { ...far, crouch: true })).toBeLessThan(notice(BEASTS.deer, far) * 0.6); expect(next(BEASTS.deer, 'graze', 5, { ...far, dist: 9, crouch: true })).toBe('graze'); });
  it('warns before it charges, and then calms down', () => { const a = { ...far, dist: 3 }; expect(next(BEASTS.lion, 'graze', 9, a)).toBe('alert'); expect(next(BEASTS.lion, 'alert', 0.5, a)).toBe('alert'); expect(next(BEASTS.lion, 'alert', 2, a)).toBe('warn'); expect(next(BEASTS.lion, 'warn', 4, a)).toBe('alert'); expect(next(BEASTS.lion, 'alert', 4, far)).toBe('graze'); });
});
describe('dangerous animals', () => {
  const near = (dist: number, o: Partial<Around> = {}): Around => ({ ...far, dist, ...o }), T = BEASTS.tiger, E = BEASTS.elephant;
  it('lets hunters stalk, chase and give up', () => { expect(prowl(T, 'graze', 5, near(40), 0, 0)).toBeNull(); expect(prowl(T, 'graze', 5, near(12), 0, 0)).toBe('stalk'); expect(prowl(T, 'stalk', 1, near(12), 0, 0)).toBe('stalk'); expect(prowl(T, 'stalk', 3, near(12), 0, 0)).toBe('hunt'); expect(prowl(T, 'hunt', 3, near(20), 0, 0)).toBe('hunt'); expect(prowl(T, 'hunt', CHASE.time + 1, near(20), 0, 0)).toBe('tired'); expect(prowl(T, 'hunt', 3, near(20), CHASE.roam + 1, 0)).toBe('tired'); });
  it('keeps people in a jeep safe, and fears shots', () => { expect(prowl(T, 'graze', 5, near(6, { vehicle: true }), 0, 0)).toBeNull(); expect(prowl(T, 'hunt', 2, near(6, { vehicle: true }), 0, 0)).toBe('tired'); expect(prowl(T, 'hunt', 2, near(6, { loud: true }), 0, 0)).toBe('flee'); });
  it('catches runners who are near, and tires before those with a good start', () => { const run = (v: number, from: number) => { let d = from; for (let t = 0; t < CHASE.time; t += 0.1) { d += (v - (t < CHASE.wind ? T.run : CHASE.tired)) * 0.1; if (d < 2) return false; } return true; }; expect(run(7.6, CHASE.range)).toBe(false); expect(run(7.6, headStart(T, 7.6) + 3)).toBe(true); });
  it('backs off from somebody who stands and faces it, and goes after a runner', () => { const calm = { facing: true, speed: 0 }; expect(prowl(T, 'stalk', 3, near(8, calm), 0, 0)).toBe('stalk'); expect(prowl(T, 'stalk', CHASE.nerve + 1, near(8, calm), 0, 0)).toBe('tired'); expect(prowl(T, 'stalk', 0.5, near(12, { facing: true, speed: 7 }), 0, 0)).toBe('hunt'); expect(prowl(T, 'stalk', 1, near(2, calm), 0, 0)).toBe('hunt'); });
  it('has the real order of speed: people are slow', () => { for (const b of Object.values(BEASTS)) if (b.id !== 'panda') expect(b.run, b.id).toBeGreaterThan(7.6); expect(BEASTS.zebra.run).toBeGreaterThan(BEASTS.lion.run); expect(BEASTS.horse.run).toBeGreaterThan(BEASTS.rhino.run); expect(BEASTS.elephant.run).toBeLessThan(BEASTS.rhino.run); });
  it('makes wild animals that fear people run', () => { for (const b of ['deer', 'stag', 'zebra', 'fox', 'wolf'] as const) expect(next(BEASTS[b], 'alert', 3, near(6, { speed: 3.4 })), b).toBe('flee'); });
  it('tries the patience of proud animals before they charge', () => { const wait = (a: Around) => { let q = 0, t = 0; while (q < 1 && t < 60) { q = Math.max(0, q + temper(E, a) * 0.25); t += 0.25; } return t; }; expect(wait(near(12))).toBe(60); const close = wait(near(3)); expect(close).toBeGreaterThan(2); expect(close).toBeLessThan(6); expect(wait(near(3, { crouch: true }))).toBeGreaterThan(close * 2); expect(prowl(E, 'graze', 5, near(3), 0, 0.3)).toBeNull(); expect(prowl(E, 'graze', 5, near(3), 0, 0.6)).toBe('warn'); expect(prowl(E, 'warn', 1, near(3), 0, 1)).toBe('charge'); });
  it('leaves gentle animals gentle', () => { for (const b of ['panda', 'sheep', 'deer', 'fox', 'alpaca', 'zebra'] as const) { expect(temperOf(b)).toBe('gentle'); for (const m of ['graze', 'alert'] as Act[]) expect(prowl(BEASTS[b], m, 5, near(1), 0, 1)).toBeNull(); } });
});
describe('island hospitals', () => {
  it('stand on every far island, off the paths', () => { for (const q of ISLES) { const p = placeById(clinicId(q.id)); expect(p, q.id).toBeTruthy(); expect(isleOf(p.x, p.z)?.id).toBe(q.id); expect(nearestIsle(p)).toBe(q.id); } for (const c of CLINICS) { const q = ISLES.find((o) => o.id === c.id)!; for (let a = -7; a <= 7; a++) for (let b = -6; b <= 6; b++) expect(q.ground(c.x - q.x + a * Math.cos(c.yaw) + b * Math.sin(c.yaw), c.z - q.z - a * Math.sin(c.yaw) + b * Math.cos(c.yaw)).s, c.id).toBe(0); } });
});
describe('seasons', () => {
  it('starts in spring and goes round in eight days', () => { expect(seasonAt(0)).toBe(0); expect(seasonAt(24 * 2)).toBe(1); expect(seasonAt(24 * 4)).toBe(2); expect(seasonAt(24 * 6)).toBe(3); expect(seasonAt(24 * 8)).toBe(0); });
  it('slides from one season to the next', () => { for (let h = 0; h < 400; h++) { const a = seasonAt(h), b = seasonAt(h + 1), d = Math.abs(((b - a + 6) % 4) - 2); expect(d).toBeLessThan(0.16); expect(inSeason(a, 0) + inSeason(a, 1) + inSeason(a, 2) + inSeason(a, 3)).toBeCloseTo(1); } });
  it('snows more in winter only', () => { const count = (w: number) => Array.from({ length: 1000 }, (_, i) => forecast(i / 1000, w)).filter((x) => x === 'snow').length; expect(count(1)).toBeGreaterThan(count(0) * 2); });
});
