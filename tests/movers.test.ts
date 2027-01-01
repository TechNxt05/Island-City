import { describe, expect, it } from 'vitest';
import { LOOPS } from '../src/resort/movers';
import { HAL, HAL_CARS, KEEP, along, halGround, paved, track } from '../src/resort/isleplan';
import { DEFS } from '../src/entities/vehicleDefs';
import { FACES } from '../src/entities/funCars';
import { BUILT } from '../src/entities/craftModels';
describe('vehicles of Halcyon Isle', () => {
  it('the bus and the train keep to the paved ways, without sharp turns', () => { for (const k of ['elephant', 'train'] as const) { const t = track(LOOPS[k], true, 0); let last = along(t, 0).f; expect(t.len).toBeGreaterThan(500); for (let s = 0; s < t.len; s += 1) { const q = along(t, s), rx = q.f.z, rz = -q.f.x; for (const w of [-1.1, 0, 1.1]) expect(paved(q.p.x + rx * w, q.p.z + rz * w, 0.6), `${k} ${q.p.x.toFixed(0)},${q.p.z.toFixed(0)}`).toBe(true); expect(Math.acos(Math.min(1, q.f.x * last.x + q.f.z * last.z))).toBeLessThan(0.3); last = q.f; } } });
  it('cars and bicycles wait on firm ground, apart from each other and the braziers', () => { HAL_CARS.forEach((c, i) => { expect(DEFS[c.def]).toBeTruthy(); const x = c.x - HAL.x, z = c.z - HAL.z; expect(halGround(x, z).h).toBeGreaterThan(3); expect(paved(x, z, 1), `${c.def} ${x},${z}`).toBe(true); for (const [a, b] of KEEP.braziers) expect(Math.hypot(a - x, b - z)).toBeGreaterThan(c.def === 'cycle' ? 1.5 : 4); HAL_CARS.forEach((d, j) => { if (j > i) expect(Math.hypot(c.x - d.x, c.z - d.z)).toBeGreaterThan(c.def === 'cycle' && d.def === 'cycle' ? 1.3 : 3); }); }); });
  it('animal cars have a face, and the bicycle no engine', () => { for (const k of ['ladybird', 'bumble', 'hopper', 'tabby']) expect(FACES[k]).toBeTruthy(); expect(DEFS.cycle.engine).toBe('cycle'); expect(BUILT.cycle.wheels!.r).toBeCloseTo(0.35); expect(DEFS.cycle.handling!.top).toBeLessThan(12); });
});
