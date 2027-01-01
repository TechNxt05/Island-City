import { describe, expect, it } from 'vitest';
import { OVER, ROOM, dice, lob, nextTouch, smack, wishes } from '../src/game/beachRules';

describe('life on the beach', () => {
  it('puts the same things in the same place every time, and leaves some sand empty', () => { let empty = 0, games = 0; for (let i = -20; i < 20; i++) for (let j = -20; j < 20; j++) { const w = wishes(i, j); expect(w).toEqual(wishes(i, j)); if (!w.length) empty++; else if (ROOM[w[0]][2] >= 2 && !['sun', 'castle'].includes(w[0])) games++; expect(dice(i, j)).toBeLessThan(1); } expect(empty).toBeGreaterThan(80); expect(empty).toBeLessThan(400); expect(games).toBeGreaterThan(500); });
  it('volleyball crosses the net within three touches and nobody plays twice running', () => { const side = [-1, 1, -1, 1]; let last = 0, t = 1; for (let n = 0; n < 600; n++) { const q = nextTouch(side, last, t, Math.random()); expect(q.to).not.toBe(last); expect(side[q.to] !== side[last]).toBe(q.over); t = q.over ? 1 : t + 1; expect(t).toBeLessThanOrEqual(3); last = q.to; } });
  it('a throw starts and ends where it should and rises between', () => { const a = { x: 0, y: 1, z: 0 }, b = { x: 4, y: 2, z: -3 }; expect(lob(a, b, 3, 0)).toEqual(a); expect(lob(a, b, 3, 1)).toEqual(b); expect(lob(a, b, 3, 0.5).y).toBeCloseTo(4.5); });
  it('strokes stay on the sand', () => { for (let i = 0; i < 500; i++) { const s = smack(Math.random(), Math.random()); expect(Math.abs(s.b)).toBeLessThanOrEqual(6.5); expect(Math.abs(s.a)).toBeLessThanOrEqual(16); expect(s.h).toBeLessThan(5); } expect(OVER.hit).toBeGreaterThan(1); });
});
