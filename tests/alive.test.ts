import { describe, expect, it } from 'vitest';
import { Pose } from '../src/entities/rig';
import { DINOS, SIZE, type Kind } from '../src/dino/brain';
import { live, newLife, partsOf, swing } from '../src/dino/alive';

describe('living dinosaurs', () => {
  it('tower over a person, and reach grows with them', () => { expect(DINOS.rex.tall).toBeGreaterThan(8); expect(DINOS.apato.long).toBeGreaterThan(35); for (const k of Object.keys(DINOS) as Kind[]) { expect(DINOS[k].size).toBe(SIZE[k]); expect(DINOS[k].tall).toBeGreaterThan(2); if (DINOS[k].reach) expect(DINOS[k].reach / DINOS[k].long).toBeGreaterThan(0.4); } });
  it('turns a chain without stretching it', () => {
    const p = new Pose(4, true); p.p!.set([0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 3]); swing(p, [1, 2, 3], Math.PI / 2); const P = p.p!; expect([P[3], P[4], P[5]]).toEqual([0, 1, 0]); expect(P[6]).toBeCloseTo(1); expect(P[8]).toBeCloseTo(0); expect(P[9]).toBeCloseTo(3); expect(Math.hypot(p.q[4], p.q[5], p.q[6], p.q[7])).toBeCloseTo(1); expect(p.q[3]).toBe(1);
    const u = new Pose(2, true); u.p!.set([0, 0, 0, 0, 0, 2]); swing(u, [0, 1], 0, -0.5); expect(u.p![4]).toBeGreaterThan(0.5); expect(Math.hypot(u.p![3], u.p![4], u.p![5])).toBeCloseTo(2);
  });
  it('blinks now and then, looks where it should, and closes its eyes asleep', () => {
    const l = newLife(0.3); let shut = 0, n = 0; for (let i = 0; i < 60 * 40; i++) { live(l, 1 / 60, 8, 0, 0.6, 0, false, () => 0.5); if (l.shut > 0.5) shut++; n++; } expect(shut).toBeGreaterThan(20); expect(shut / n).toBeLessThan(0.15); expect(l.look).toBeCloseTo(0.6, 1); for (let i = 0; i < 120; i++) live(l, 1 / 60, 8, 0, null, 0, true); expect(l.shut).toBe(1);
  });
  it('finds its bones', () => { const p = partsOf(['root', 'Tail1', 'Tail2', 'Torso', 'Neck', 'Head']); expect(p).toEqual({ tail: [1, 2], neck: [4, 5], head: [5], chest: [3] }); });
});
