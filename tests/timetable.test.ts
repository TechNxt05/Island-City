import { beforeAll, describe, expect, it } from 'vitest';
import { RUNWAY } from '../src/world/layout';
import { buildTerrain, heightAt, surfaceAt } from '../src/world/terrain';
import { FENCE } from '../src/world/airport';
import { BOATS, GATES, LIE, TURN, boatAt, boatRound, bound, planeAt, sails } from '../src/world/timetable';
import { wrapAngle } from '../src/core/math';

beforeAll(() => { buildTerrain(); }, 60000); const dt = 0.1;
describe('flights', () => {
  it('move without jumps, and never faster than they say', () => { for (let k = 0; k < GATES.length; k++) { let a = planeAt(k, 0); for (let t = dt; t < TURN; t += dt) { const b = planeAt(k, t); if (a.phase !== 'away' && b.phase !== 'away') { expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / dt, `${b.phase} at ${t.toFixed(1)}`).toBeLessThan(110); expect(Math.abs(wrapAngle(b.yaw - a.yaw)) / dt, `${a.phase}>${b.phase} ${t.toFixed(1)}`).toBeLessThan(1.6); expect(b.y).toBeGreaterThan(heightAt(b.x, b.z)); } a = b; } } });
  it('keep well apart on the ground and share the runway one at a time', () => { const on = (p: ReturnType<typeof planeAt>) => p.y < 30 && Math.abs(p.x - RUNWAY.x) < 30 && p.z < 700; for (let t = 0; t < TURN; t += 0.25) { const P = GATES.map((_, k) => planeAt(k, t)); expect(P.filter(on).length, `runway at ${t}`).toBeLessThan(2); for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (P[i].phase !== 'away' && P[j].phase !== 'away') expect(Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y, P[i].z - P[j].z), `${P[i].phase}/${P[j].phase} at ${t}`).toBeGreaterThan(30); } });
  it('always has something at a stand, and something moving most of the time', () => { let moving = 0, n = 0; for (let t = 0; t < TURN; t += 1) { const P = GATES.map((_, k) => planeAt(k, t)); expect(P.some((p) => p.phase === 'gate' || p.phase === 'in')).toBe(true); if (P.some((p) => p.phase !== 'gate' && p.phase !== 'away')) moving++; n++; } expect(moving / n).toBeGreaterThan(0.8); });
  it('lifts off before the end of the runway and lands on it', () => { let off = 0; for (let t = 0; t < TURN; t += dt) { const p = planeAt(0, t); if (p.phase === 'roll') off = p.z; if (p.phase === 'brake') expect(p.z).toBeLessThan(RUNWAY.z1); } expect(off).toBeLessThan(RUNWAY.z1 - 80); });
  it('goes to every island in turn', () => { const S = new Set<string>(); for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) S.add(bound(planeAt(k, i * TURN))); expect(S.size).toBe(8); });
  it('has a fence that crosses no road', () => { for (let i = 1; i < FENCE.length; i++) { const [a, b] = FENCE[i - 1], [c, d] = FENCE[i], L = Math.hypot(c - a, d - b); for (let s = 0; s <= L; s += 2) { const x = a + ((c - a) * s) / L, z = b + ((d - b) * s) / L; expect(surfaceAt(x, z), `${x | 0},${z | 0}`).toBe(0); expect(Math.abs(heightAt(x, z) - 7)).toBeLessThan(0.3); } } });
});
describe('ferries', () => {
  it('sail over water only, without jumps', () => { for (const b of BOATS) { const T = boatRound(b); let a = boatAt(b, 0); for (let t = 0.25; t < T; t += 0.25) { const p = boatAt(b, t); expect(Math.hypot(p.x - a.x, p.z - a.z) * 4, `${b.id} ${t}`).toBeLessThan(30); expect(Math.abs(wrapAngle(p.yaw - a.yaw)) * 4, `${b.id} turns at ${t}`).toBeLessThan(1.6); if (Math.abs(p.x) < 1200 && Math.abs(p.z) < 1200) expect(heightAt(p.x, p.z), `${b.id} ${p.x | 0},${p.z | 0}`).toBeLessThan(-0.5); a = p; } } });
  it('call at the islands and keep to the timetable', () => { for (const b of BOATS) for (const to of b.calls) { const w = sails(b, to, 100), p = boatAt(b, 100 + w - 1); expect(p.at).toBe('main'); expect(p.to).toBe(to); expect(boatAt(b, 100 + w + 1).at).toBe(null); expect(w).toBeLessThanOrEqual(boatRound(b) + LIE); } });
  it('has a berth for each boat, apart from the others', () => { for (const a of BOATS) for (const b of BOATS) if (a !== b) expect(Math.hypot(a.berth.x - b.berth.x, a.berth.z - b.berth.z)).toBeGreaterThan(38); });
});
