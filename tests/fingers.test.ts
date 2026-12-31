import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { DIGITS, GRIPS, findFingers, flex } from '../src/entities/fingers';
import { unpack, type Outfit } from '../src/entities/rig';

const open = (f: string) => { const b = gunzipSync(readFileSync('public/assets/cast/' + f)), all = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, n = new DataView(all).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(all, 4, n))) as Record<string, Outfit>, bin = all.slice(4 + n), o = Object.values(list)[0], P = Float32Array.from(unpack(bin, o.pos, o.v, 3), (v) => v * (o.scale ?? 1 / 8192)); return { o, P, bone: new Uint8Array(bin, o.bone, o.v * 4), weight: new Uint8Array(bin, o.weight, o.v * 4), f: findFingers(P, unpack(bin, o.canon!, o.v, 3, 4), new Uint8Array(bin, o.bone, o.v * 4), new Uint8Array(bin, o.weight, o.v * 4), [9, 13], 26, new Uint8Array(bin, o.col, o.v * 4), o.skel) }; };
const files = readdirSync('public/assets/cast').filter((f) => f.endsWith('.bin') && readFileSync('public/assets/cast/' + f)[0] === 31), some = ['bram-casual.bin', ...files.filter((f) => f.startsWith('street-')), ...files.filter((f) => !f.startsWith('street-')).filter((_, i) => i % 23 === 0)];
describe('fingers', () => {
  it('are found on everybody', () => { const none: string[] = []; for (const f of some) if (!open(f).f) none.push(f); expect(none).toEqual([]); });
  it('sit where fingers are, and share every point out whole', () => {
    const { P, f, weight } = open('bram-casual.bin'), F = f!.fingers; expect(F.at.length).toBe(DIGITS * 2); for (const h of [0, 1]) { const a = F.at.slice(h * DIGITS, h * DIGITS + DIGITS), len = (i: number, j: number) => Math.hypot(a[i].x - a[j].x, a[i].y - a[j].y, a[i].z - a[j].z); expect(len(0, 1)).toBeGreaterThan(0.012); expect(len(1, 2)).toBeGreaterThan(0.018); expect(len(3, 4)).toBeGreaterThan(0.02); expect(len(3, 4)).toBeLessThan(0.07); expect(len(5, 6)).toBeGreaterThan(0.025); expect(len(3, 5)).toBeLessThan(0.04); }
    const n = P.length / 3; for (let i = 0; i < n; i++) { const s = f!.weight[i * 4] + f!.weight[i * 4 + 1] + f!.weight[i * 4 + 2] + f!.weight[i * 4 + 3]; if (weight[i * 4] && s !== 255) throw new Error('point ' + i + ' weighs ' + s); }
  });
  it('a fist brings every fingertip towards the palm, and an open hand takes it away', () => {
    const { P, f } = open('bram-casual.bin'), F = f!, m = new Float32Array(41 * 16); for (let i = 0; i < 41; i++) for (const k of [0, 5, 10, 15]) m[i * 16 + k] = 1; const n = P.length / 3;
    const span = (g: readonly number[], h: number, bone: number) => { flex(m, [9, 13], 26, F.fingers, [...g, ...g]); const k = F.fingers.at[h * DIGITS + 5], b = 26 + h * DIGITS + bone; let far = 0; for (let i = 0; i < n; i++) if (F.bone[i * 4] === b && F.weight[i * 4] > 240) { const q = [0, 1, 2].map((r) => m[b * 16 + r] * P[i * 3] + m[b * 16 + 4 + r] * P[i * 3 + 1] + m[b * 16 + 8 + r] * P[i * 3 + 2] + m[b * 16 + 12 + r]); far = Math.max(far, Math.hypot(q[0] - k.x, q[1] - k.y, q[2] - k.z)); } return far; };
    for (const h of [0, 1]) for (const b of [4, 6]) { const rest = span(GRIPS.rest, h, b); expect(rest).toBeGreaterThan(0.03); expect(span(GRIPS.fist, h, b)).toBeLessThan(rest * 0.92); expect(span(GRIPS.open, h, b)).toBeGreaterThan(rest); } for (const h of [0, 1]) expect(span(GRIPS.fist, h, 2)).toBeLessThan(span(GRIPS.thumbsUp, h, 2) * 0.85);
  });
});
