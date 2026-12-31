import { describe, expect, it } from 'vitest';
import { atWheel } from '../src/game/cabin';

describe('hands in first person', () => {
  const eye = { x: 0.35, y: 1.2, z: 0.2 };
  const grip = { y: eye.y - 0.36, z: eye.z + 0.43, r: 0.185, rake: 0.42, hold: 'wheel' as const };
  it('hold the wheel on both sides and stay on it while it turns', () => { for (const t of [-1.1, 0, 1.1]) { const s = atWheel(eye, t, grip), [l, r] = s.hand; expect(l[0]).toBeGreaterThan(r[0]); for (const h of s.hand) { expect(Math.abs(h[0])).toBeLessThan(0.23); expect(h[1]).toBeLessThan(eye.y - 0.1); expect(h[2]).toBeGreaterThan(eye.z + 0.2); expect(Math.hypot(h[0], h[1] - eye.y + 0.25, h[2] - eye.z)).toBeLessThan(0.75); } } });
  it('lifts the left hand when the wheel turns to the right side up', () => { const s = atWheel(eye, -0.8, grip), z = atWheel(eye, 0, grip); expect(s.hand[0][1]).toBeLessThan(z.hand[0][1]); expect(atWheel(eye, 0.8, grip).hand[0][1]).toBeGreaterThan(z.hand[0][1]); });
});
