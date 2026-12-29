import { describe, expect, it } from 'vitest';
import { STAR_AT, Wanted, evadeTime, fine } from '../src/game/wanted';
import { GARAGE_SLOTS, State, freshSave } from '../src/game/state';

describe('wanted level', () => {
  it('rises with witnessed crimes and less without witnesses', () => { const a = new Wanted(), b = new Wanted(); a.crime('hitPed'); b.crime('hitPed', false); expect(a.stars).toBe(1); expect(b.stars).toBe(0); for (let i = 0; i < 30; i++) a.crime('hitCop'); expect(a.stars).toBe(5); expect(a.heat).toBeLessThanOrEqual(420); });
  it('is lost only after staying hidden long enough', () => { const w = new Wanted(), at = { x: 1, z: 2 }; w.set(3); let lost = false; for (let t = 0; t < evadeTime(3) - 0.5; t += 0.1) lost ||= w.update(0.1, false, at); expect(lost).toBe(false); w.update(0.1, true, at); expect(w.hidden).toBe(0); expect(w.lastSeen).toEqual(at); for (let t = 0; t < evadeTime(3) + 0.5; t += 0.1) lost ||= w.update(0.1, false, at); expect(lost).toBe(true); expect(w.stars).toBe(0); });
  it('small offences cool down before reaching a star', () => { const w = new Wanted(); w.crime('theft'); for (let i = 0; i < 200; i++) w.update(0.1, false, { x: 0, z: 0 }); expect(w.heat).toBe(0); });
  it('star thresholds and fines are sane', () => { expect([...STAR_AT].sort((a, b) => a - b)).toEqual(STAR_AT); expect(fine(5, 100)).toBe(100); expect(fine(1, 10000)).toBe(650); });
});
describe('economy', () => {
  it('never goes negative or spends what is not there', () => { const s = new State(); expect(s.spend(99999)).toBe(false); expect(s.money).toBe(250); s.earn(100); expect(s.money).toBe(350); expect(s.lose(9999)).toBe(350); expect(s.money).toBe(0); expect(s.spend(-5)).toBe(false); });
  it('buys, upgrades and sells vehicles', () => { const s = new State({ ...freshSave(), money: 30000 }); expect(s.buyVehicle('sedan', null)).toBe('ok'); const o = s.d.garage[0]; expect(s.upgrade(o, 'engine')).toBe(true); expect(s.upgrade(o, 'engine')).toBe(true); expect(s.upgrade(o, 'engine')).toBe(true); expect(s.upgrade(o, 'engine')).toBe(false); expect(s.money).toBe(30000 - 4000 - 8000); expect(s.sell(0)).toBe(2400); expect(s.d.garage.length).toBe(0); expect(s.buyVehicle('jet', null)).toBe('poor'); });
  it('limits garage size', () => { const s = new State({ ...freshSave(), money: 1e6 }); for (let i = 0; i < GARAGE_SLOTS; i++) expect(s.buyVehicle('tractor', null)).toBe('ok'); expect(s.buyVehicle('tractor', null)).toBe('full'); });
  it('keeps best times and best scores', () => { const s = new State(); expect(s.record('lap', 60)).toBe(true); expect(s.record('lap', 61)).toBe(false); expect(s.record('drift', 100, false)).toBe(true); expect(s.record('drift', 200, false)).toBe(true); expect(s.d.best).toEqual({ lap: 60, drift: 200 }); });
  it('repairs broken saves', () => { for (const bad of [null, {}, { money: NaN }, { money: -5, garage: [{ id: 'nope' }, null], skins: 3, best: null, hour: 'x' }] as never[]) { const s = new State(bad); expect(Number.isFinite(s.money)).toBe(true); expect(s.money).toBeGreaterThanOrEqual(0); expect(s.d.garage).toEqual([]); expect(s.d.skins).toContain('casual'); } });
});
