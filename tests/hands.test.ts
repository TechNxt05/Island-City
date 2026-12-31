import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Pose, RigData, palette, rest, sample } from '../src/entities/rig';

const file = JSON.parse(readFileSync('public/assets/people.json', 'utf8')), raw = readFileSync('public/assets/people.bin'), d = new RigData(file, raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
const joints = (p: Pose) => { const j = new Float32Array(d.n * 3); palette(d, 'men', p, new Float32Array(d.n * 16), j); return j; };
const bend = (p: Pose, s: string) => { const a = d.bone('LowerArm.' + s) * 4, b = d.bone('Hand.' + s) * 4; let k = 0; for (let i = 0; i < 4; i++) k += p.q[a + i] * p.q[b + i]; return 2 * Math.acos(Math.min(1, Math.abs(k))); };

describe('hands at rest', () => {
  it('straightens the wrists without moving any joint', () => {
    for (const clip of ['idle', 'walk']) for (const t of [0, 0.3, 0.8]) {
      const p = new Pose(d.n); sample(d, 'men', clip, t, true, p); const before = joints(p), was = [bend(p, 'L'), bend(p, 'R')]; rest(d, 'men', p, 0, 0.85); const after = joints(p);
      for (let i = 0; i < before.length; i++) expect(Math.abs(after[i] - before[i])).toBeLessThan(1e-4);
      ['L', 'R'].forEach((s, i) => expect(bend(p, s)).toBeLessThan(was[i] * 0.4 + 0.01));
    }
  });
  it('keeps every rotation whole', () => { const p = new Pose(d.n); sample(d, 'men', 'idle', 0.5, true, p); rest(d, 'men', p, -0.15, 0.85); for (let b = 0; b < d.n; b++) expect(Math.hypot(...p.q.slice(b * 4, b * 4 + 4))).toBeCloseTo(1, 3); });
});
