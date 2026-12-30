import { describe, expect, it } from 'vitest';
import { EYES_FOV, ON_FOOT, RIDING, VIEWS, asView, calmed, nextView, quarter, viewsFor } from '../src/game/views';

describe('camera views', () => {
  it('goes through every view and returns to the first', () => {
    for (const list of [ON_FOOT, RIDING]) { let v = list[0]; const seen = new Set([v]); for (let i = 1; i < list.length; i++) seen.add((v = nextView(v, list))); expect(seen.size).toBe(list.length); expect(nextView(v, list)).toBe(list[0]); for (const k of list) expect(VIEWS[k].name).toBeTruthy(); }
  });
  it('starts again from the first view when the present one does not fit', () => { expect(nextView('bonnet', viewsFor(true, false))).toBe('free'); expect(nextView('shoulder', RIDING)).toBe('free'); });
  it('ignores a stored view that does not exist or does not fit', () => { expect(asView('sideways', true)).toBe('free'); expect(asView(undefined, false)).toBe('free'); expect(asView('bonnet', false)).toBe('free'); expect(asView('eyes', false)).toBe('eyes'); });
  it('never lets the half turn look further than sideways, also across the back', () => {
    for (let ahead = -3; ahead <= 3; ahead += 0.5) for (let y = -3.1; y <= 3.1; y += 0.3) { const o = quarter(y, ahead), d = Math.atan2(Math.sin(o - ahead), Math.cos(o - ahead)); expect(Math.abs(d)).toBeLessThanOrEqual(Math.PI / 2 + 1e-6); }
    expect(quarter(0.4, 0)).toBeCloseTo(0.4);
  });
  it('turns off all movement of the picture with the steady camera', () => {
    const c = { steady: true, shake: 1, tilt: true, centre: true, bob: true, width: 1.1 }; expect(calmed(c)).toEqual({ steady: true, shake: 0, tilt: false, centre: true, bob: false, width: 1.1 }); expect(calmed({ ...c, steady: false }).shake).toBe(1);
  });
  it('shows 103 degrees across a wide screen in first person', () => { const h = 2 * Math.atan(Math.tan(EYES_FOV / 2) * (16 / 9)); expect((h * 180) / Math.PI).toBeCloseTo(103, 3); });
});
