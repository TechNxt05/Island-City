import { describe, expect, it } from 'vitest';
import { flash, forecast } from '../src/world/sky';
import { buildTerrain, heightAt, normalAt } from '../src/world/terrain';

describe('weather', () => {
  it('is fair most of the time, and every kind can happen', () => { const n: Record<string, number> = {}; for (let i = 0; i < 1000; i++) { const w = forecast(i / 1000); n[w] = (n[w] ?? 0) + 1; } expect(Object.keys(n).sort()).toEqual(['clear', 'cloudy', 'fog', 'rain', 'snow', 'storm']); expect(n.clear).toBeGreaterThan(500); expect(n.storm).toBeLessThan(80); });
  it('lights the sky at most twice per strike, so it never flickers', () => { let ups = 0, last = 0; for (let t = 0; t < 2; t += 0.005) { const v = flash(t); expect(v).toBeLessThanOrEqual(1); if (v > last + 0.05) ups++; last = v; } expect(ups).toBeLessThanOrEqual(2); expect(flash(3)).toBe(0); expect(flash(-1)).toBe(0); });
});
describe('ground', () => {
  it('knows which way a slope faces', () => { buildTerrain(); for (const [x, z] of [[0, 200], [-160, -700], [420, -700], [100, 760]]) { const n = normalAt(x, z); expect(Math.hypot(n.x, n.y, n.z)).toBeCloseTo(1, 5); expect(n.y).toBeGreaterThan(0); const d = 0.5; expect(Math.abs(n.x * d + n.y * (heightAt(x + d, z) - heightAt(x - d, z)) / 2)).toBeLessThan(0.35); } });
});
