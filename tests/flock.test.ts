import { expect, test } from 'vitest';
import { COUNT, Flock } from '../src/world/flock';
import { rng } from '../src/core/math';

const run = (f: Flock, s: number, scare: { x: number; y: number; z: number } | null = null, floor = 0) => { for (let i = 0; i < s * 60; i++) f.step(1 / 60, i / 60, floor, scare); };
test('birds stay together near home, off the ground, and never pile up', () => {
  const f = new Flock({ x: 100, y: 30, z: -50 }, rng(3)); run(f, 60); expect(f.birds.length).toBe(COUNT); let near = 0;
  for (const b of f.birds) { expect(Number.isFinite(b.x + b.y + b.z)).toBe(true); expect(Math.hypot(b.x - 100, b.z + 50)).toBeLessThan(200); expect(b.y).toBeGreaterThan(2); const v = Math.hypot(b.vx, b.vy, b.vz); expect(v).toBeGreaterThan(3); expect(v).toBeLessThan(15); if (f.birds.some((o) => o !== b && Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z) < 9)) near++; }
  expect(near).toBeGreaterThan(COUNT * 0.8); let gap = 0; for (const b of f.birds) gap += Math.min(...f.birds.filter((o) => o !== b).map((o) => Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z))); expect(gap / COUNT).toBeGreaterThan(0.7);
});
test('birds scatter from something flying through them', () => { const f = new Flock({ x: 0, y: 30, z: 0 }, rng(4)); run(f, 10); const c = f.birds.reduce((a, b) => ({ x: a.x + b.x / COUNT, y: a.y + b.y / COUNT, z: a.z + b.z / COUNT }), { x: 0, y: 0, z: 0 }), mean = () => f.birds.reduce((s, b) => s + Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z), 0) / COUNT, was = mean(); run(f, 2, c); expect(mean()).toBeGreaterThan(was + 3); });
