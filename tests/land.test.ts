import { describe, expect, it } from 'vitest';
import { rng } from '../src/core/math';
import { Spacing } from '../src/world/spacing';

describe('planting', () => {
  it('never puts two things closer than they asked for, and still fills the ground', () => {
    const r = rng(5), s = new Spacing(9), kept: { x: number; z: number; r: number }[] = [];
    for (let i = 0; i < 4000; i++) { const x = (r() * 2 - 1) * 100, z = (r() * 2 - 1) * 100, w = r() < 0.5 ? 4 : 6; if (s.take(x, z, w)) kept.push({ x, z, r: w }); }
    let tight = 0; for (const a of kept) for (const b of kept) if (a !== b && Math.hypot(a.x - b.x, a.z - b.z) < Math.max(a.r, b.r)) tight++; expect(tight).toBe(0);
    expect(kept.length).toBeGreaterThan(700);
  });
});
