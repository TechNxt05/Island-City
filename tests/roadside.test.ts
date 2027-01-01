import { beforeAll, describe, expect, it } from 'vitest';
import { buildTerrain } from '../src/world/terrain';
import { STAKED, WIRED, posts } from '../src/world/roadside';
import { roads } from '../src/world/roads';
beforeAll(() => { buildTerrain(); });
describe('beside the mountain roads', () => {
  it('poles, signs and stakes stand clear of every road', () => { for (const id of [...WIRED, ...STAKED]) { const r = roads.find((q) => q.id === id)!; expect(r, id).toBeTruthy(); const P = WIRED.includes(id) ? [...posts(r, 40, 4.6, 1, 24), ...posts(r, 170, 2.2, -1, 60)] : [...posts(r, 18, 0.9, 1, 20), ...posts(r, 18, 0.9, -1, 20)]; expect(P.length, id).toBeGreaterThan(5); for (const p of P) for (const q of roads) { let d = 1e9; for (const o of q.pts) d = Math.min(d, Math.hypot(o.x - p.x, o.z - p.z)); expect(d, `${id} by ${q.id}`).toBeGreaterThan(q.width / 2 + 0.2); } } });
  it('wires run on from pole to pole', () => { let n = 0; for (const id of WIRED) { const P = posts(roads.find((q) => q.id === id)!, 40, 4.6, 1, 24); for (let i = 1; i < P.length; i++) if (P[i].s - P[i - 1].s < 62) { n++; expect(Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z)).toBeLessThan(66); } } expect(n).toBeGreaterThan(20); });
});
