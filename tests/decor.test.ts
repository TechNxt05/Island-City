import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DecorGeo, LAYERS, type DecorPack } from '../src/world/decor';
import { BANK_SOLID, dressBank } from '../src/world/bankRoom';
import { ROOMS } from '../src/world/interiors';

const raw = gunzipSync(readFileSync('public/assets/decor.bin')), pack = { ...JSON.parse(readFileSync('public/assets/decor.json', 'utf8')), bin: raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) } as DecorPack;
const bank = ROOMS.bank, free = (x: number, z: number, r = 0.35) => Math.abs(x) < bank.hx! - 0.2 - r && Math.abs(z) < bank.hz! - 0.2 - r && ![...BANK_SOLID, [0, -3, 6, 0.4, 1]].some(([a, b, c, d]) => Math.abs(x - a) < c + r && Math.abs(z - b) < d + r);
describe('furnished rooms', () => {
  it('the pack holds every finish in the expected layer', () => { const want = { plain: 'plain', cream: 'Marble014', black: 'Marble016', walnut: 'Wood027', metal: 'Metal009', carpet: 'Carpet012' }; for (const [k, i] of Object.entries(LAYERS)) expect(pack.layers[i]).toBe(want[k as keyof typeof want]); });
  it('the bank is complete, stays inside its walls and is light enough for a browser', () => { const g = new DecorGeo(pack); dressBank.build(g); expect(g.idx.length / 3).toBeLessThan(140000); expect(Math.max(...g.idx.slice(-9000))).toBeLessThan(g.n); let out = 0, bad = 0; for (let i = 0; i < g.n; i++) { if (Math.abs(g.pos[i * 3]) > 11.05 || Math.abs(g.pos[i * 3 + 2]) > 8.05 || g.pos[i * 3 + 1] < -0.02 || g.pos[i * 3 + 1] > 5.25) out++; if (!Number.isFinite(g.pos[i * 3] + g.uv[i * 2]) || g.deco[i * 4] > pack.layers.length) bad++; } expect(out).toBe(0); expect(bad).toBe(0); });
  it('boxes face outwards', () => { const g = new DecorGeo(pack); g.box(0, 2, 0, 1, 1, 1, { l: 0, m: 1, c: [255, 255, 255] }); for (let t = 0; t < g.idx.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => g.pos.slice(g.idx[t + k] * 3, g.idx[t + k] * 3 + 3)), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], m = g.nor.slice(g.idx[t] * 4, g.idx[t] * 4 + 3); expect(n[0] * m[0] + n[1] * m[1] + n[2] * m[2]).toBeGreaterThan(0); } });
  it('you can walk from the door to every spot, and nobody stands in the furniture', () => { const key = (x: number, z: number) => `${x},${z}`, seen = new Set<string>(), q: [number, number][] = [[0, 20]]; while (q.length) { const [i, j] = q.pop()!; if (seen.has(key(i, j)) || !free(i / 4, j / 4)) continue; seen.add(key(i, j)); q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); } for (const s of bank.spots) expect([...seen].some((k) => { const [i, j] = k.split(',').map(Number); return Math.hypot(i / 4 - (s.x - bank.x), j / 4 - s.z) < 0.6; }), s.id).toBe(true); for (const p of bank.people!) expect(free(p.x, p.z, 0.2), `${p.x},${p.z}`).toBe(true); });
});
