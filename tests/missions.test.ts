import { describe, expect, it } from 'vitest';
import { MISSIONS, Runner, available, type Sense, type World } from '../src/game/missions';
import { DEFS } from '../src/entities/vehicleDefs';
import { ALL_PLACES } from '../src/world/layout';
import { RACES, medal, raceById } from '../src/game/raceDefs';
import { Progress, clock, ordinal } from '../src/game/races';

function fake() { const v: { id: string; at: { x: number; z: number }; hp: number; alive: boolean }[] = []; const s: Sense = { x: 0, y: 0, z: 0, speed: 0, vehicle: null, cls: null, stars: 0, dead: false }; const w: World = { spawn: (id, at) => v.push({ id, at: { ...at }, hp: 1, alive: true }) - 1, alive: (i) => v[i].alive, health: (i) => v[i].hp, where: (i) => v[i].at, flee: () => {}, say: (_l, d) => d(), stars: (n) => { s.stars = n; }, race: (_r, d) => { s.vehicle = 99; s.cls = "race"; d(true); }, crime: () => {}, collected: () => {} }; return { v, s, w }; }
/** Plays a mission perfectly by jumping to each goal. */
function play(id: string) { const m = MISSIONS.find((q) => q.id === id)!, { v, s, w } = fake(), r = new Runner(m, w); r.start(); let n = 0; while (r.phase === 'running' && n++ < 200) { const q = r.step!; if (q.t === 'board') { s.vehicle = r.vehicle; s.cls = DEFS[v[r.vehicle!].id].cls; } else if (q.t === 'note') q.ids.forEach((d) => r.note(q.kind, d)); else if (q.t === 'escape') s.stars = 0; else if (q.t === 'hunt') v[r.target!].hp = 0.1; else { const g = r.goals()[0]; if (g) { if ('need' in q && q.need === 'foot') s.vehicle = null; s.x = g.p.x; s.z = g.p.z; s.y = g.p.y ?? 0; } } r.tick(0.1, s); } return r; }

describe('missions', () => {
  it('every mission can be completed', () => { for (const m of MISSIONS) expect(play(m.id).phase, m.id).toBe('won'); });
  it('unlock in a chain with no dead ends', () => { const done: string[] = []; for (let i = 0; i < MISSIONS.length; i++) { const a = available(done); expect(a.length, done.join()).toBeGreaterThan(0); done.push(a[0].id); } expect(available(done)).toEqual([]); expect(available([]).map((m) => m.id)).toEqual(['fresh']); });
  it('reference real places, vehicles and races', () => { for (const m of MISSIONS) { expect(ALL_PLACES.some((p) => p.id === m.at), m.id).toBe(true); for (const s of m.steps) { if (s.t === 'board' || s.t === 'hunt') expect(DEFS[s.id], s.id).toBeTruthy(); if (s.t === 'race') expect(raceById(s.race)).toBeTruthy(); } } });
  it('fails on timeout, death and a wrecked vehicle', () => { const m = MISSIONS.find((q) => q.id === 'crates')!; for (const kind of ['time', 'dead', 'wreck']) { const { v, s, w } = fake(), r = new Runner(m, w); r.start(); s.vehicle = r.vehicle; s.cls = 'heavy'; r.tick(0.1, s); expect(r.step!.t).toBe('points'); if (kind === 'time') r.tick(999, s); if (kind === 'dead') { s.dead = true; r.tick(0.1, s); } if (kind === 'wreck') { v[r.vehicle!].alive = false; r.tick(0.1, s); } expect(r.phase, kind).toBe('failed'); } });
  it('a different vehicle does not count', () => { const m = MISSIONS.find((q) => q.id === 'crates')!, { s, w } = fake(), r = new Runner(m, w); r.start(); s.vehicle = r.vehicle; r.tick(0.1, s); const g = r.goals()[0].p; s.vehicle = 77; s.x = g.x; s.z = g.z; r.tick(0.1, s); expect(r.k).toBe(0); expect(r.wrongVehicle(s)).toBe(true); });
});
describe('races', () => {
  it('have sound lines without jumps', () => { for (const r of RACES) { const n = r.line.length; let len = 0; for (let i = 1; i < n; i++) { const d = Math.hypot(r.line[i].x - r.line[i - 1].x, r.line[i].z - r.line[i - 1].z); expect(d, r.id).toBeLessThan(14); len += d; } if (r.loop) expect(Math.hypot(r.line[0].x - r.line[n - 1].x, r.line[0].z - r.line[n - 1].z), r.id).toBeLessThan(16); console.log(r.id, Math.round(len), 'm'); if (r.medals) { expect(medal(r, r.medals[0])).toBe(3); expect(medal(r, r.medals[2])).toBe(1); } } });
  it('count laps, and driving backwards does not cheat', () => { const r = raceById('trial'), n = r.line.length, p = new Progress(r.line, r.start, true); for (let i = 0; i <= n * 2; i += 3) p.update(r.line[(r.start + i) % n]); expect(p.laps).toBeGreaterThanOrEqual(1); const q = new Progress(r.line, r.start, true); for (let i = 0; i < 40; i += 3) q.update(r.line[(r.start - i + n) % n]); for (let i = 40; i > -3; i -= 3) q.update(r.line[(r.start - i + n) % n]); expect(q.laps).toBe(0); });
  it('formats times', () => { expect(clock(65.5)).toBe('1:05.50'); expect(ordinal(2)).toBe('2nd'); expect(ordinal(11)).toBe('11th'); });
});
