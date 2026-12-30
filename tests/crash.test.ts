import { describe, expect, it } from 'vitest';
import { lampWorks } from '../src/entities/lamps';
import { fall, type Bit } from '../src/gfx/bits';

describe('crashes', () => {
  it('breaks one lamp first, then both, and only at the end that was hit', () => {
    const on = (d: number[], front = true) => [1, -1].filter((s) => lampWorks(d, front, s, 4)).length;
    expect(on([0, 0, 0, 0])).toBe(2); expect(on([0.5, 0, 0, 0])).toBe(2); expect(on([0.7, 0, 0, 0])).toBe(1); expect(on([1, 0, 0, 0])).toBe(0); expect(on([1, 0, 0, 0], false)).toBe(2); expect(on([0, 0, 1, 1])).toBe(2);
  });
  it('lets loose pieces come to rest on the ground', () => {
    const b: Bit = { x: 0, y: 1, z: 0, vx: 3, vy: 3, vz: 0, a: 1, b: 1, va: 9, vb: 9, w: 0.1, l: 0.2, floor: 0, life: 15, rgb: [1, 1, 1] };
    for (let t = 0; t < 5; t += 1 / 60) { fall(b, 1 / 60); expect(b.y).toBeGreaterThanOrEqual(0); } const x = b.x; expect(b.y).toBe(0); expect(b.vx).toBe(0); fall(b, 1 / 60); expect(b.x).toBe(x); expect(b.life).toBeLessThan(10.1);
  });
});
