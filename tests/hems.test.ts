import { describe, expect, it } from 'vitest';
import { trimHems } from '../src/entities/hems';

/** A tube of rings round the body: slot, bottom, top and radius. */
const tube = (parts: [number, number, number, number][]) => { const p: number[] = [], c: number[] = [], t: number[] = []; for (const [slot, y0, y1, r] of parts) { const base = p.length / 3, N = 72, M = Math.round((y1 - y0) / 0.02); for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; p.push(Math.sin(a) * r, y0 + ((y1 - y0) * j) / M, Math.cos(a) * r); c.push(0, 0, 0, 128 + 16 * slot); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = base + j * N + i, b = base + j * N + ((i + 1) % N); t.push(a, a + N, b, b, a + N, b + N); } } return { P: new Float32Array(p), C: new Uint8Array(c), idx: new Uint16Array(t) }; };
const highest = (m: ReturnType<typeof tube>, idx: Uint16Array, slot: number) => { let y = 0; for (const i of idx) if (((m.C[i * 4 + 3] >> 4) & 7) === slot) y = Math.max(y, m.P[i * 3 + 1]); return y; };
describe('hems', () => {
  it('leaves out trousers under a loose top, and never the top', () => { const m = tube([[2, 0.1, 1.05, 0.16], [1, 0.9, 1.4, 0.17]]), out = trimHems(m.P, m.C, m.idx); expect(highest(m, out, 2)).toBeLessThan(0.96); expect(highest(m, out, 2)).toBeGreaterThan(0.89); expect(highest(m, out, 1)).toBeCloseTo(1.4); });
  it('keeps the whole waist when the shirt is tucked in, and leaves dresses alone', () => { const m = tube([[2, 0.1, 1.05, 0.16], [1, 1.04, 1.4, 0.15]]), out = trimHems(m.P, m.C, m.idx); expect(highest(m, out, 2)).toBeCloseTo(1.05); const d = tube([[4, 0.4, 1.4, 0.16]]); expect(trimHems(d.P, d.C, d.idx)).toBe(d.idx); });
});
