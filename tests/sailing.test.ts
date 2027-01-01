import { beforeAll, describe, expect, it } from 'vitest';
import { buildTerrain } from '../src/world/terrain';
import { Frame, spin } from '../src/sea/frame';
import { airfield, into } from '../src/world/airfields';
import { RUNWAY } from '../src/world/layout';
import { Flight, JetFlight, landAt, round, sail } from '../src/sea/course';
import { ISLES } from '../src/world/trip';
import { SHIP } from '../src/resort/plan';

beforeAll(() => { buildTerrain(); });
describe('a deck that travels', () => {
  it('carries people without moving them on board', () => { const f = new Frame({ x: 100, y: 2, z: -50, yaw: 0 }); f.set({ x: 900, y: 40, z: 300, yaw: 1.1, pitch: 0.1, roll: -0.05 }); const p = { x: 103, y: 4, z: -44 }, q = f.in(f.out(p)); expect(q.x).toBeCloseTo(p.x, 4); expect(q.y).toBeCloseTo(p.y, 4); expect(q.z).toBeCloseTo(p.z, 4); });
  it('points its bow where it is heading, whichever way it lay at home', () => { for (const yaw of [0, -Math.PI / 2]) { const f = new Frame({ x: 0, y: 0, z: 0, yaw }); f.set({ x: 0, y: 0, z: 0, yaw: 0.7, pitch: 0, roll: 0 }); const b = f.out({ x: Math.sin(yaw) * 10, y: 0, z: Math.cos(yaw) * 10 }); expect(Math.atan2(b.x, b.z)).toBeCloseTo(0.7, 4); const v = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }; spin(v, f.turn); expect(Math.atan2(v.x, v.z)).toBeCloseTo(0.7, 4); } });
  it('lifts the bow when it climbs', () => { const f = new Frame({ x: 0, y: 0, z: 0, yaw: 0 }); f.set({ x: 0, y: 0, z: 0, yaw: 2, pitch: 0.2, roll: 0 }); expect(f.out({ x: 0, y: 0, z: 10 }).y).toBeGreaterThan(1.5); });
});
const pairs = ISLES.slice(1).flatMap((q) => [['main', q.id], [q.id, 'main']] as const);
describe('crossings', () => {
  it('ferries never touch land', () => { for (const [a, b] of pairs) { const c = sail(a, b); expect(c.length, `${a}-${b}`).toBeGreaterThan(200); for (let s = 0; s < c.length; s += 15) { const p = c.at(s); expect(landAt(p.x, p.z), `${a}-${b} at ${s | 0}`).toBeLessThan(-1.2); } } }, 60000);
  it('airliners fly from runway to runway, climb gently and clear the land', () => { for (const [a, b] of pairs.filter((p) => p.includes('main'))) { const c = JetFlight.between(a, b), A = airfield(a), B = airfield(b), p0 = into(A, c.at(0).x, c.at(0).z), p1 = into(B, c.at(c.length).x, c.at(c.length).z), t = into(B, c.at(c.touch).x, c.at(c.touch).z); for (const q of [p0, p1, t]) { expect(Math.abs(q.x - RUNWAY.x), `${a}-${b}`).toBeLessThan(3); expect(q.z).toBeGreaterThan(RUNWAY.z0); expect(q.z).toBeLessThan(RUNWAY.z1); } expect(c.height(0)).toBeCloseTo(A.top + 0.05); expect(c.height(c.length)).toBeCloseTo(B.top + 0.05); expect(c.length, `${a}-${b}`).toBeLessThan(6500);
    for (let s = 0; s <= c.length; s += 10) { const p = c.at(s), h = c.height(s); expect(h - landAt(p.x, p.z), `${a}-${b} at ${s} of ${c.length | 0}`).toBeGreaterThan(s < 640 || s > c.touch - 260 ? -0.05 : s > c.touch - 400 ? 6 : 9); expect(Math.abs(Math.atan2(c.height(s + 10) - c.height(s - 10), 20)), `${a}-${b} ${s}`).toBeLessThan(0.27); expect(Math.abs(c.bend(s)), `${a}-${b} turns ${s}`).toBeLessThan(0.006); } } });
  it('seaplanes start and land on water and clear every hill', () => { for (const [a, b] of pairs) { const c = Flight.between(a, b); expect(c.height(0)).toBeLessThan(0.5); expect(c.height(c.length)).toBeLessThan(0.5); let top = 0; for (let s = 0; s < c.length; s += 10) { const p = c.at(s), g = landAt(p.x, p.z), h = c.height(s); top = Math.max(top, h); expect(Math.abs(c.slope(s)), `${a}-${b} slope`).toBeLessThan(0.62); expect(h - g, `${a}-${b} at ${s | 0} of ${c.length | 0}`).toBeGreaterThan(g > 0 ? 9 : 0.9); } expect(top).toBeGreaterThan(60); } }, 60000);
  it('the cruise ship keeps well clear of every shore', () => { for (const c of [sail('main', 'hal', true), round(['hal', 'vey']), round(['lan', 'syl', 'mir']), round(['dino'])]) { expect(c.length).toBeGreaterThan(150); for (let s = 0; s < c.length; s += 20) { const p = c.at(s), y = c.yaw(s, 60); for (const u of [-1, 0, 1]) expect(landAt(p.x + Math.sin(y) * SHIP.len * u, p.z + Math.cos(y) * SHIP.len * u), `${s | 0} of ${c.length | 0}`).toBeLessThan(-1.5); } } }, 60000);
});
