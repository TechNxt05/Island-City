import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Geo, type Part } from '../src/gfx/geo';
import { DEFS } from '../src/entities/vehicleDefs';
import { HOODS, bay, coat, panel, skinOf, split } from '../src/entities/hoods';
import { ENGINES, engine, spinner } from '../src/entities/engines';

vi.mock('../src/core/download', () => ({ downloadJson: async (n: string) => JSON.parse(readFileSync('public/assets/' + n, 'utf8')), download: async (n: string) => { const b = readFileSync('public/assets/' + n), u = n === 'cars.bin' ? gunzipSync(b) : b; return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); } }));
const { loadPack, part } = await import('../src/gfx/models');
const cars = Object.values(DEFS).filter((d) => d.model?.startsWith('auto/')), area = (p: Part) => { let s = 0; for (let k = 0; k < p.idx.length; k += 3) { const [a, b, c] = [0, 1, 2].map((i) => p.idx[k + i] * 3), P = p.pos, u = [0, 1, 2].map((i) => P[b + i] - P[a + i]), v = [0, 1, 2].map((i) => P[c + i] - P[a + i]); s += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return s; };
beforeAll(async () => { await loadPack('cars'); });

describe('engines', () => {
  it('gives every car its own engine and a way in', () => {
    expect(cars.length).toBe(24); for (const d of cars) { expect(ENGINES[d.id], d.id).toBeTruthy(); expect(HOODS[d.model!.slice(5)], d.id).toBeTruthy(); }
    expect(new Set(cars.map((d) => ENGINES[d.id].name)).size).toBe(24); expect(new Set(cars.map((d) => { const { name: _n, about: _a, ...look } = ENGINES[d.id]; return JSON.stringify(look); })).size).toBe(24);
  });
  it.each(cars.map((d) => d.id))('%s: opens cleanly and the engine fits under it', (id) => {
    const p = part(DEFS[id].model!), h = HOODS[DEFS[id].model!.slice(5)], top = skinOf(p, h), { lid, rest } = split(p, h, top);
    expect(area(lid)).toBeGreaterThan(0.4); expect(area(lid) + area(rest)).toBeLessThanOrEqual(area(p) * 1.001); if (h.low) expect(area(lid) + area(rest)).toBeCloseTo(area(p), 1);
    for (const q of [lid, rest]) for (const i of q.idx) if (i >= q.pos.length / 3) throw new Error('bad corner');
    const g = new Geo(); panel(g, lid, h); const b = bay(new Geo(), h, top, coat(lid)), m = new Geo(), spin = engine(m, ENGINES[id], b); expect(b.top - b.floor).toBeGreaterThan(0.1);
    let hi = -9, wide = 0, lo = 9, hz = [9, -9]; for (let i = 0; i < m.n; i++) { const [x, y, z] = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]]; if (!Number.isFinite(x + y + z)) throw new Error('broken point'); hi = Math.max(hi, y); lo = Math.min(lo, y); wide = Math.max(wide, Math.abs(x)); hz = [Math.min(hz[0], z), Math.max(hz[1], z)]; }
    expect(m.n).toBeGreaterThan(2000); expect(m.t / 3).toBeLessThan(60000); expect(lo).toBeGreaterThan(b.floor - 0.15); expect(hi).toBeLessThan(b.top + (b.rise ?? 0) + 0.3); expect(wide).toBeLessThan(b.half + 0.35); expect(hz[0]).toBeGreaterThan(b.z0 - 0.2); expect(hz[1]).toBeLessThan(b.z1 + 0.2);
    for (const s of spin) { const k = new Geo(); spinner(k, s); expect(k.n).toBeGreaterThan(20); expect(s.at.y - s.r).toBeGreaterThan(b.floor - 0.1); }
  });
});
