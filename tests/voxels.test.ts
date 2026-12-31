import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DecorGeo, STEP, solidsOf, type DecorIndex } from '../src/world/decorGeo';
import { DRESSED } from '../src/world/decor';
import { ROOM } from '../src/world/dresses';
import { buildRoom } from '../src/world/packed';
import { ROOMS } from '../src/world/interiors';
import { SQUARE, boxes, squares } from '../src/world/voxels';

const DIR = 'public/assets/decor/', index = JSON.parse(readFileSync(DIR + 'index.json', 'utf8')) as DecorIndex, bins = new Map(Object.keys(index.models).map((n) => { const r = gunzipSync(readFileSync(`${DIR}${n}.bin`)); return [n, r.buffer.slice(r.byteOffset, r.byteOffset + r.byteLength) as ArrayBuffer]; }));
const C = 0.125, R = 0.35;
describe('solid furniture', () => {
  it('finds a table, forgets a rug and a lamp above, and joins squares', () => {
    const quad = (x0: number, z0: number, x1: number, z1: number, y: number) => [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1], pos = [...quad(0, 0, 2, 1, 0.75), ...quad(4, 0, 6, 1, 0.02), ...quad(8, 0, 9, 1, 2.3)], sq = squares(pos, pos.map((_, i) => i).slice(0, pos.length / 3), () => 0), b = boxes(sq, () => 0);
    expect(b.length).toBeLessThan(4); const all = b.reduce((n, q) => n + q.hx * q.hz * 4, 0); expect(all).toBeGreaterThan(1.8); expect(all).toBeLessThan(2.8); for (let k = 0; k < sq.length; k += 3) expect(sq[k]).toBeLessThan(2 + SQUARE); expect(b[0].hy * 2).toBeCloseTo(0.75, 1);
  });
  for (const id of DRESSED) it(`leaves room to walk in ${id}`, () => {
    const d = ROOM[id], r = ROOMS[id], scan = new DecorGeo({ index, bins: null }); d.build(scan); const parts = buildRoom({ id, index, bins, names: [...scan.used] }), tall = !!r.floors, hx = tall ? 14 : r.hx!, hz = tall ? 10 : r.hz!, hole = (d as { hole?: { f: number; r: number[] } }).hole, own = solidsOf(d), wrong: string[] = [];
    for (let f = 0; f < (r.floors?.length ?? 1); f++) {
      const nx = Math.ceil((hx * 2) / C), nz = Math.ceil((hz * 2) / C), full = new Uint8Array(nx * nz), n = Math.ceil(R / C), mark = (x: number, z: number, ex: number, ez: number) => { for (let i = Math.max(0, Math.floor((x - ex + hx) / C)); i <= Math.min(nx - 1, (x + ex + hx) / C); i++) for (let j = Math.max(0, Math.floor((z - ez + hz) / C)); j <= Math.min(nz - 1, (z + ez + hz) / C); j++) full[j * nx + i] = 1; }; void n;
      const sq = parts['f' + f]?.bulk ?? new Float32Array(0); for (let k = 0; k < sq.length; k += 3) if (sq[k + 2] - f * STEP > 0.44) mark(sq[k], sq[k + 1], R - 0.02, R - 0.02); for (const s of own) if (s.f === f && s.y < 1.7 && s.h > 0.44) mark(s.x, s.z, s.hx + R - 0.02, s.hz + R - 0.02); if (tall) mark(-12.2, -7.3, 1.9 + R, 3.1 + R - 0.1); if (hole?.f === f) mark((hole.r[0] + hole.r[2]) / 2, (hole.r[1] + hole.r[3]) / 2, (hole.r[2] - hole.r[0]) / 2 + R, (hole.r[3] - hole.r[1]) / 2 + R); for (const s of [-1, 1]) { mark(s * hx, 0, 0.2 + R, hz); mark(0, s * hz, hx, 0.2 + R); }
      const seen = new Uint8Array(nx * nz), sx = tall ? -8.6 : id === 'jail' ? r.x : r.exit.x, sz = tall ? -7.6 : r.exit.z - 2, reach = (x: number, z: number, far: number) => { for (let k = 0; k < seen.length; k++) if (seen[k] && Math.hypot(((k % nx) + 0.5) * C - hx - x, (Math.floor(k / nx) + 0.5) * C - hz - z) < far) return true; return false; }; let start = -1, best = 9; for (let k = 0; k < full.length; k++) if (!full[k]) { const e = Math.hypot(((k % nx) + 0.5) * C - hx - (tall ? sx : sx - r.x), (Math.floor(k / nx) + 0.5) * C - hz - (sz - (tall ? 0 : r.z))); if (e < best) { best = e; start = k; } }
      if (best > 0.7) wrong.push(`${f}: start ${best.toFixed(2)}`); const q = [start]; while (q.length) { const k = q.pop()!; if (k < 0 || seen[k] || full[k]) continue; seen[k] = 1; q.push(k + 1, k - 1, k + nx, k - nx); }
      if (id === 'jail') continue; if (!f && !reach(r.exit.x - r.x, r.exit.z - r.z, 1.4)) wrong.push('front door'); if (tall && !reach(-11.5, -3.6, 1.3)) wrong.push(`${f}: stairs`); for (const s of r.spots) if ((s.f ?? 0) === f && !reach(s.x - r.x, s.z - r.z, 1.9)) wrong.push(`${f}: ${s.id} ${[2.2, 2.6, 3, 4, 5].find((q) => reach(s.x - r.x, s.z - r.z, q))}`); let open = 0, sees = 0; for (let k = 0; k < full.length; k++) { if (!full[k]) open++; if (seen[k]) sees++; } if (sees < open * 0.6) wrong.push(`${f}: only ${Math.round((sees / open) * 100)}% can be reached`);
    }
    expect(wrong).toEqual([]);
  }, 30000);
});
