import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Pose, RigData, mixPose, palette, sample, tilt } from '../src/entities/rig';

const raw = readFileSync('public/assets/people.bin'), d = new RigData(JSON.parse(readFileSync('public/assets/people.json', 'utf8')), raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), out = new Float32Array(d.n * 16), j = new Float32Array(d.n * 3), at = (b: string) => { const i = d.bone(b) * 3; return [j[i], j[i + 1], j[i + 2]]; };
const pose = (skel: string, clip: string, t: number) => { const p = new Pose(d.n); sample(d, skel, clip, t, true, p); palette(d, skel, p, out, j); return p; };
describe('people', () => {
  for (const skel of ['men', 'women']) it(`${skel} stand upright and touch the ground in every standing clip`, () => { for (const c of ['idle', 'walk', 'jog', 'pistol', 'aim', 'talk']) { const low: number[] = []; for (let t = 0; t < d.length(c); t += 1 / 30) { pose(skel, c, t); expect(at('Head')[1], c).toBeGreaterThan(1.2); low.push(Math.min(at('Foot.L')[1], at('Foot.R')[1])); } if (process.env.SHOW) console.log(skel, c, low.map((v) => v.toFixed(2)).join(' ')); expect(Math.min(...low), c).toBeGreaterThan(-0.12); expect(Math.min(...low), c).toBeLessThan(0.2); /* a jog leaves the ground briefly, the rest never do */ expect(Math.max(...low), c).toBeLessThan(c === 'jog' ? 0.45 : 0.3); } });
  it('looping clips join up without a jump', () => { for (const c of ['idle', 'walk', 'jog', 'sprint', 'swim']) { pose('men', c, 0); const a = at('Hand.R'); pose('men', c, d.length(c) - 0.001); const b = at('Hand.R'); expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), c).toBeLessThan(0.08); } });
  it('aiming points the gun hand forward, and tilting raises it', () => { const p = pose('men', 'aim', 0), h = at('Hand.R'); expect(h[2]).toBeGreaterThan(0.25); const m = Uint8Array.from(d.file.bones, (b) => (/Hips|Abdomen|Leg|Foot/.test(b) ? 0 : 1)); tilt(p, -0.5, m); palette(d, 'men', p, out, j); expect(at('Hand.R')[1]).toBeGreaterThan(h[1] + 0.1); });
  it('blending keeps rotations valid', () => { const a = pose('men', 'sprint', 0.2), b = pose('men', 'die', 1); mixPose(a, b, 0.5); for (let i = 0; i < a.q.length; i += 4) expect(Math.hypot(a.q[i], a.q[i + 1], a.q[i + 2], a.q[i + 3])).toBeCloseTo(1, 4); });
});
