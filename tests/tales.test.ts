import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { FLYERS, FOLK } from '../src/resort/tales';
import { HAL, KEEP, CONE, CONE_R, halGround, inPool } from '../src/resort/isleplan';
import { MASCOTS } from '../src/resort/mascots';
import { PARADE } from '../src/resort/parade';
import { readLook } from '../src/game/looks';

describe('people from the old tales', () => {
  it('are eight, each with something to say, a tale and clothes that exist', () => { expect(new Set(FOLK.map((f) => f.id)).size).toBe(8); for (const f of FOLK) { expect(f.hello.length).toBe(3); expect(f.tale.length).toBe(3); expect(readLook(f.skin), f.skin).not.toBeNull(); const [who, wear] = f.skin.split('/'); expect(existsSync(`public/assets/cast/${who}-${wear}.bin`), f.skin).toBe(true); } });
  it('stand on dry ground, out of each other\'s way', () => { for (const f of FOLK) { expect(inPool(f.at[0], f.at[2]), f.name).toBeNull(); if (f.id !== 'mermaid') expect(halGround(f.at[0], f.at[2]).h, f.name).toBeGreaterThan(3); for (const o of FOLK) if (o !== f) expect(Math.hypot(o.at[0] - f.at[0], o.at[2] - f.at[2])).toBeGreaterThan(6); } });
  it('leaves the mermaid within talking distance of the harbour path', () => { const m = FOLK.find((f) => f.id === 'mermaid')!; let near = 99; for (let x = 40; x < 62; x += 0.5) for (let z = 125; z < 150; z += 0.5) if (halGround(x, z).h > 3) near = Math.min(near, Math.hypot(x - m.at[0], z - m.at[2])); expect(near).toBeLessThan(m.reach!); });
  it('has a place on a float for every character', () => expect(PARADE.riders.length).toBe(MASCOTS.length));
});
describe('the dragons', () => {
  it('fly clear of the castle, the mountain and the coaster, and never meet', () => {
    for (let t = 0; t < 400; t += 0.25) { const at = FLYERS.map((f) => f.at(t * f.w + f.lag)); at.forEach((p, i) => { const s = FLYERS[i].s * 8.6; expect(Math.hypot(p.x - KEEP.x, p.z - KEEP.z), FLYERS[i].id).toBeGreaterThan(44 + (p.y < 92 ? s * 0.6 : 0)); expect(p.y).toBeGreaterThan(50); const c = Math.hypot(p.x - CONE.x, p.z - CONE.z); expect(p.y > CONE.top + 5 || c > CONE_R(p.y) + s).toBe(true); expect(Math.hypot(p.x, p.z)).toBeLessThan(HAL.half * 1.25); for (let j = 0; j < i; j++) expect(Math.hypot(p.x - at[j].x, p.y - at[j].y, p.z - at[j].z), `${FLYERS[i].id} and ${FLYERS[j].id} at ${t}`).toBeGreaterThan(20); }); }
  });
});
