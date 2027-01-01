import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PET_DEFS, PET_IDS, ballAt, care, freeNames, gaitOf, heel, knows, level, pace, repairPets, type Pet } from '../src/game/petRules';
import { PENS, SHOP_ROOMS } from '../src/world/shopRooms';
import { State } from '../src/game/state';
const pet = (bond = 0): Pet => ({ kind: 'beagle', name: 'Scout', bond, last: {} });
describe('pets', () => {
  it('have a body, its simple copy and every move in the file', () => { const f = JSON.parse(readFileSync('public/assets/pets.json', 'utf8')); for (const k of PET_IDS) { expect(f.outfits[k], k).toBeTruthy(); expect(f.outfits[k + '/lo'], k).toBeTruthy(); const s = f.skeletons?.[k] ?? f.rigs?.[k] ?? f[k]; if (s?.clips) for (const c of ['idle', 'walk', 'run', 'eat', 'sit', 'lie', 'bow']) expect(s.clips[c], k + ' ' + c).toBeTruthy(); } });
  it('grow fond with care, but not with clicking', () => { const p = pet(); expect(care(p, 'stroke', 100)).toBe(3); expect(care(p, 'stroke', 101)).toBe(0); expect(care(p, 'treat', 101)).toBe(5); expect(care(p, 'stroke', 130)).toBe(3); p.bond = 99; care(p, 'play', 200); expect(p.bond).toBe(100); });
  it('learn tricks with trust', () => { expect(knows(pet(), 'sit')).toBe(true); expect(knows(pet(), 'spin')).toBe(false); expect(knows(pet(60), 'spin')).toBe(true); expect(level(pet(100))).toBe(4); });
  it('keep up with somebody running and stop when there', () => { const d = PET_DEFS.dachshund; let x = 0, me = -3; for (let i = 0; i < 600; i++) { x += 6.5 / 60; me += pace(x - me, 6.5, d.top) / 60; } expect(x - me).toBeLessThan(2); expect(pace(0.2, 0, 9)).toBe(0); expect(gaitOf(d, 0)[0]).toBe('idle'); expect(gaitOf(d, 6)[0]).toBe('run'); const h = heel(0, 0, 0); expect(h.z).toBeLessThan(0); });
  it('a thrown ball bounces and comes to rest', () => { const a = ballAt({ x: 0, y: 1.6, z: 0 }, { x: 0, y: 5, z: 10 }, 20, 0); expect(a.still).toBe(true); expect(a.z).toBeGreaterThan(12); expect(a.y).toBeCloseTo(0.07); for (let t = 0; t < 6; t += 0.05) expect(ballAt({ x: 0, y: 1.6, z: 0 }, { x: 0, y: 5, z: 10 }, t, 0).y).toBeGreaterThan(0.05); });
  it('survive a damaged save', () => { expect(repairPets([{ kind: 'unicorn', name: 'X' }, null, { kind: 'husky', name: 'Yuki', bond: 500 }, 4])).toEqual([{ kind: 'husky', name: 'Yuki', bond: 100, last: {} }]); const s = new State({ pets: 'no' as never, heel: 3, treats: -4 }); expect(s.d.pets).toEqual([]); expect(s.d.treats).toBe(0); expect(freeNames('beagle', [pet()])).not.toContain('Scout'); });
  it('live in the shop, each in its pen', () => { expect(PENS.map((p) => p[0]).sort()).toEqual([...PET_IDS].sort()); for (const [, x, z, r] of PENS) { expect(Math.abs(x) + r).toBeLessThan(7.5); expect(Math.abs(x) - r).toBeGreaterThan(4.6); expect(Math.abs(z)).toBeLessThan(4); } expect(SHOP_ROOMS.petshop.spots.map((s) => s.id)).toEqual(['petdogs', 'petcats', 'pettreat']); });
});
