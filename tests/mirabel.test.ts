import { FORMS, MYTHS } from '../src/lands/mythic';
import { FLIGHT, barred } from '../src/lands/mirlive';
import { describe, expect, it } from 'vitest';
import { ARENA, CRAG, DEW, DOCK, LOOP, MERE, MESA, MIR, MIRABEL, MSPOTS, PATHS, PHAROS, PYRAMID, RAMPART, STEPPED, TWINE, built, mirHeight, mirRegion, mirWater, onPath } from '../src/lands/mirabel';
import { LIFTS, LOCALS, WONDERS } from '../src/lands/mirlive';
import { LANDS } from '../src/lands/lands';
import { VEY } from '../src/veyra/plan';
import { HAL } from '../src/resort/isleplan';
import { DINO } from '../src/dino/layout';
import { HALF } from '../src/world/layout';

describe('Mirabilia', () => {
  it('overlaps no other island', () => { for (const [x, z, h] of [[0, 0, HALF], [VEY.x, VEY.z, VEY.half], [HAL.x, HAL.z, HAL.half], [DINO.x, DINO.z, DINO.half], ...LANDS.filter((l) => l !== MIRABEL).map((l) => [l.x, l.z, l.half])]) expect(Math.max(Math.abs(x - MIR.x) - h, Math.abs(z - MIR.z) - h), `${x} ${z}`).toBeGreaterThanOrEqual(MIR.half); });
  it('ends in deep water on every side', () => { for (let a = -512; a <= 512; a += 32) for (const [x, z] of [[a, -512], [a, 512], [-512, a], [512, a]]) expect(mirHeight(x, z), `${x},${z}`).toBeLessThan(-1.5); });
  it('gives every building level ground', () => { for (const [p, r] of [[ARENA, 70], [TWINE, 30], [LOOP, 24], [PYRAMID, 74], [STEPPED, 36], [CRAG, 50], [DOCK, 10], [PHAROS, 9]] as const) for (let i = 0; i < 16; i++) { const a = i * 0.3927, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (p === CRAG && onPath(x, z, 10)) continue; expect(Math.abs(mirHeight(x, z) - p.h), `${p.x},${p.z} at ${a.toFixed(1)}: ${mirHeight(x, z).toFixed(1)}`).toBeLessThan(1.6); } });
  it('cuts the treasury into a sheer cliff over a level court', () => { expect(mirHeight(MESA.face + 6, MESA.z)).toBeGreaterThan(44); for (const x of [252, 264, 276, 286]) expect(Math.abs(mirHeight(x, MESA.z) - MESA.foot), `${x}`).toBeLessThan(0.8); });
  it('floats the glass sphere over deep water within reach of the shore', () => { expect(mirHeight(DEW.x, DEW.z)).toBeLessThan(-3); expect(DEW.r + 34).toBeGreaterThan(Math.hypot(DEW.x - DEW.shore.x, DEW.z - DEW.shore.z) - 1); expect(onPath(DEW.shore.x, DEW.shore.z, 30)).toBe(true); });
  it('has paths gentle enough to walk and clear of the buildings', () => { for (const l of PATHS) for (let i = 1; i < l.length; i++) for (let k = 0; k < 10; k++) { const t = k / 10, x = l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, z = l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t; if (!onPath(x, z)) continue; const e = 1.5, g = Math.hypot(mirHeight(x + e, z) - mirHeight(x - e, z), mirHeight(x, z + e) - mirHeight(x, z - e)) / (2 * e); expect(g, `${x.toFixed()},${z.toFixed()}`).toBeLessThan(0.75); } });
  it('puts every place on dry, level ground', () => { for (const p of MSPOTS) { expect(mirHeight(p.x, p.z), p.id).toBeGreaterThan(1.2); expect(mirWater(p.x, p.z), p.id).toBeNull(); expect(Math.abs(mirHeight(p.x + 2, p.z) - mirHeight(p.x - 2, p.z)), p.id).toBeLessThan(1.4); } for (const p of MSPOTS) for (const q of MSPOTS) if (p !== q) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(14); });
  it('names its places', () => { expect(mirRegion(ARENA.x, ARENA.z)).toBe('The Grand Arena'); expect(mirRegion(MERE.x, MERE.z)).toBe('Thornwick Mere'); expect(mirRegion(480, 480)).toBe('Open Sea'); expect(built(ARENA.x, ARENA.z)).toBe(true); });
  it('pays for wonders that exist, and brings every lift back', () => { const seen = new Set<string>(); for (let x = -440; x <= 440; x += 6) for (let z = -440; z <= 480; z += 6) seen.add(mirRegion(x, z)); for (const w of WONDERS) expect(seen.has(w), w).toBe(true); for (const l of LIFTS) expect(LIFTS.some((q) => q !== l && q.name === l.name && Math.abs(q.y - l.to[2]) < 1)).toBe(true); });
  it('keeps people out of the sea', () => { for (const p of LOCALS) expect(p.y, p.skin).toBeGreaterThan(1.2); });
  it('leads the long wall over the hills without a cliff in it', () => { const p = RAMPART.p; for (let i = 1; i < p.length; i++) { const L = Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); expect(Math.abs(p[i].y - p[i - 1].y) / L, `${p[i].x.toFixed()},${p[i].z.toFixed()}`).toBeLessThan(0.6); } });
  it('gives every herd of creatures room to stand', () => {
    expect(MYTHS.length).toBe(FORMS.length);
    for (const [kind, , x, z, r] of MYTHS) { let ok = 0; for (let i = 0; i < 40; i++) { const a = i * 2.4, d = r * Math.sqrt(i / 40); if (!barred(x + Math.sin(a) * d, z + Math.cos(a) * d)) ok++; } expect(ok, `${kind} at ${x},${z}`).toBeGreaterThan(20); }
  });
  it('flies the broom clear of the ground', () => {
    for (let i = 0; i < FLIGHT.length; i++) { const a = FLIGHT[i], b = FLIGHT[(i + 1) % FLIGHT.length]; for (let j = 0; j < 8; j++) { const t = j / 8, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t; expect(y - mirHeight(x, z), `${x | 0},${z | 0}`).toBeGreaterThan(1); } }
  });
});
