import { gunzipSync } from 'node:zlib';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DecorGeo, solidsOf, type DecorIndex, type DecorPack, type Dress } from '../src/world/decorGeo';
import { BANK_SOLID, dressBank } from '../src/world/bankRoom';
import { DOORS, DRESSED } from '../src/world/decor';
import { COTTAGES } from '../src/world/cottageRooms';
import { ISLES } from '../src/world/isleRooms';
import { doorAt } from '../src/world/parade';
import { STOREYED } from '../src/world/floors';
import { FURNISHED, ROOMS } from '../src/world/interiors';

const DIR = 'public/assets/decor/', index = JSON.parse(readFileSync(DIR + 'index.json', 'utf8')) as DecorIndex, bins = new Map(Object.keys(index.models).map((n) => { const r = gunzipSync(readFileSync(`${DIR}${n}.bin`)); return [n, r.buffer.slice(r.byteOffset, r.byteOffset + r.byteLength) as ArrayBuffer]; })), pack: DecorPack = { index, bins };
const built = (d: Dress) => { const scan = new DecorGeo({ index, bins: null }); d.build(scan); const g = new DecorGeo(pack); g.used = [...scan.used]; d.build(g); return { g, scan }; };
/** Checks one furnished room: nothing missing, nothing outside, light enough to draw. */
function check(id: string, d: Dress, hx: number, hz: number, h: number) {
  const { g, scan } = built(d); expect(g.used, id).toEqual(scan.used); for (const l of g.used) if (l !== 'plain' && l !== 'print') expect(existsSync(`${DIR}${l}-c.webp`) && existsSync(`${DIR}${l}-n.jpg`), `${id}: ${l}`).toBe(true); for (const m of g.models) expect(index.models[m], `${id}: ${m}`).toBeTruthy(); let tris = 0;
  for (const [k, o] of Object.entries(g.parts)) { let out = '', bad = 0; const f = Number(k.slice(1)); for (let i = 0; i < o.n; i++) { const [x, y, z] = [o.pos[i * 3], o.pos[i * 3 + 1], o.pos[i * 3 + 2]]; if (/^f\d/.test(k) && (Math.abs(x) > hx || Math.abs(z) > hz || y < f * 3.9 - 0.4 || y > f * 3.9 + h + (x < -10 ? 0.95 : 0))) out ||= `${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`; if (!Number.isFinite(x + y + z + o.uv[i * 2] + o.uv[i * 2 + 1])) bad++; } expect(out, `${id} ${k}`).toBe(''); expect(bad, `${id} ${k}`).toBe(0); expect(o.idx.reduce((m, q) => Math.max(m, q), 0), `${id} ${k}`).toBeLessThan(Math.max(1, o.n)); expect(o.idx.length / 3, `${id} ${k}`).toBeLessThan(230000); tris += o.idx.length / 3; }
  expect(tris, id).toBeLessThan(560000);
}
/** Where you can get to on foot from a starting point, on a grid of quarter metres. */
const walk = (free: (x: number, z: number) => boolean, x: number, z: number) => { const seen = new Set<string>(), q: [number, number][] = [[Math.round(x * 4), Math.round(z * 4)]], out: [number, number][] = []; while (q.length) { const [i, j] = q.pop()!, k = `${i},${j}`; if (seen.has(k) || !free(i / 4, j / 4)) continue; seen.add(k); out.push([i / 4, j / 4]); q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); } return out; };
describe('furnished rooms', () => {
  it('the bank is complete, stays inside its walls and is light enough for a browser', () => check('bank', dressBank, 11.05, 8.05, 5.25));
  for (const v of STOREYED) it(`${v.id} is complete, stays inside its walls and is light enough for a browser`, () => check(v.id, v, 14.35, 10.35, 3.95), 30000);
  for (const [id, d] of Object.entries(FURNISHED)) {
    const r = ROOMS[id], hx = r.hx!, hz = r.hz!; it(`${id} is complete, stays inside its walls and is light enough for a browser`, () => check(id, d, hx + 0.35, hz + 0.35, r.h! * 2 + 0.2), 30000);
    it(`in ${id} you can walk from the door to every spot`, () => { const own = solidsOf(d).filter((s) => s.y < 1.7 && s.h > 0.3), free = (x: number, z: number, m = 0.33) => Math.abs(x) < hx - 0.2 - m && Math.abs(z) < hz - 0.2 - m && !own.some((s) => Math.abs(x - s.x) < s.hx + m && Math.abs(z - s.z) < s.hz + m), seen = walk(free, id === 'jail' ? 0 : r.exit.x - r.x, r.exit.z - r.z - (id === 'jail' ? 3.8 : 2)), wrong = r.spots.filter((s) => !seen.some(([x, z]) => Math.hypot(x - (s.x - r.x), z - s.z) < 0.7)).map((s) => s.id); const out = (from: [number, number][]) => from.some(([x, z]) => Math.hypot(x - (r.exit.x - r.x), z - r.exit.z) < 0.8); /* the cell is shut until its lock is picked, which puts you outside the bars */ if (id === 'jail' ? out(seen) || !out(walk(free, -2.6, 3.6)) : !out(seen)) wrong.push('front door'); for (const p of r.people ?? []) if (p.clip !== 'sit' && !free(p.x, p.z, 0.12)) wrong.push(`person ${p.x},${p.z}`); expect(wrong).toEqual([]); });
  }
  it('every furnished room has a door on the map', () => { for (const id of DRESSED) if (!(id in COTTAGES) && !(id in ISLES)) /* those are in cottages.test.ts, and on the Lantern Isles */ expect(DOORS.some((d) => d[0] === id), id).toBe(true); for (const [, at] of DOORS) expect(doorAt(at), at).toBeTruthy(); });
  it('boxes face outwards', () => { const g = new DecorGeo(pack); g.box(0, 2, 0, 1, 1, 1, { l: 'plain', m: 1, c: [255, 255, 255] }); const o = g.parts.f0; for (let t = 0; t < o.idx.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => o.pos.slice(o.idx[t + k] * 3, o.idx[t + k] * 3 + 3)), u = b.map((p, i) => p - a[i]), w = c.map((p, i) => p - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], m = o.nor.slice(o.idx[t] * 4, o.idx[t] * 4 + 3); expect(n[0] * m[0] + n[1] * m[1] + n[2] * m[2]).toBeGreaterThan(0); } });
  it('in the bank you can walk from the door to every spot, and nobody stands in the furniture', () => { const bank = ROOMS.bank, free = (x: number, z: number, r = 0.35) => Math.abs(x) < bank.hx! - 0.2 - r && Math.abs(z) < bank.hz! - 0.2 - r && ![...BANK_SOLID, [0, -3, 6, 0.4, 1]].some(([a, b, c, d]) => Math.abs(x - a) < c + r && Math.abs(z - b) < d + r), seen = walk(free, 0, 5); for (const s of bank.spots) expect(seen.some(([x, z]) => Math.hypot(x - (s.x - bank.x), z - s.z) < 0.6), s.id).toBe(true); for (const p of bank.people!) expect(free(p.x, p.z, 0.2), `${p.x},${p.z}`).toBe(true); });
  for (const v of STOREYED) it(`in ${v.id} you can walk to every spot, and nobody stands in the furniture`, () => {
    const solids = solidsOf(v), r = ROOMS[v.id], wrong: string[] = []; for (let f = 0; f < v.floors.length; f++) {
      const own = solids.filter((s) => s.f === f && s.y < 1.7 && s.h > 0.12), hole = v.hole?.f === f ? v.hole.r : null, free = (x: number, z: number, m = 0.33) => Math.abs(x) < 13.8 - m && Math.abs(z) < 9.8 - m && !(x < -10.3 + m && z < -4.2 + m) && !(hole && x > hole[0] - m && x < hole[2] + m && z > hole[1] - m && z < hole[3] + m) && !own.some((s) => Math.abs(x - s.x) < s.hx + m && Math.abs(z - s.z) < s.hz + m), seen = walk(free, -8.6, -7.6);
      const stairs = seen.some(([x, z]) => Math.hypot(x + 11.5, z + 3.6) < 0.8); if (!stairs) wrong.push(`${f}: stairs`); if (!f && !seen.some(([x, z]) => Math.hypot(x, z - 7) < 0.7)) wrong.push('front door'); for (const s of r.spots) if ((s.f ?? 0) === f && !seen.some(([x, z]) => Math.hypot(x - (s.x - r.x), z - s.z) < 0.7)) wrong.push(`${f}: ${s.id}`); for (const p of r.people ?? []) if ((p.f ?? 0) === f && !(p as { clip?: string }).clip && !free(p.x, p.z, 0.12)) wrong.push(`${f}: person ${p.x},${p.z}`);
    } expect(wrong).toEqual([]);
  });
});
