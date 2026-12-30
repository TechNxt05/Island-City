import { describe, expect, it } from 'vitest';
import { findPath } from '../src/game/paths';

const long = (p: { x: number; z: number }[]) => { let l = 0, x = 0, z = 0; for (const q of p) { l += Math.hypot(q.x - x, q.z - z); x = q.x; z = q.z; } return l; };
describe('finding a way', () => {
  it('goes straight when nothing is in the way', () => { const p = findPath({ x: 0, z: 0 }, { x: 12, z: 5 }, () => false); expect(p).toHaveLength(1); expect(p[0]).toEqual({ x: 12, z: 5 }); });
  it('walks round a wall without touching it', () => {
    const wall = (x: number, z: number) => Math.abs(x - 6) < 1 && z > -8 && z < 4, p = findPath({ x: 0, z: 0 }, { x: 12, z: 0 }, wall); expect(p[p.length - 1]).toEqual({ x: 12, z: 0 });
    let a = { x: 0, z: 0 }; for (const b of p) { for (let k = 0; k <= 40; k++) expect(wall(a.x + ((b.x - a.x) * k) / 40, a.z + ((b.z - a.z) * k) / 40)).toBe(false); a = b; } expect(long(p)).toBeLessThan(17);
  });
  it('gets as near as it can to somebody shut in, and gives up in time', () => { let n = 0; const p = findPath({ x: 0, z: 0 }, { x: 20, z: 0 }, (x, z) => { n++; return Math.max(Math.abs(x - 20), Math.abs(z)) < 5 && Math.max(Math.abs(x - 20), Math.abs(z)) > 3; }); const e = p[p.length - 1]; expect(Math.hypot(e.x - 20, e.z)).toBeLessThan(6.5); expect(n).toBeLessThan(9000); });
});
