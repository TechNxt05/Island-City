import { describe, expect, it } from 'vitest';
import { BOARDS, CODE, checkSave, checkScore } from '../api/_rules';
import { GET, POST } from '../api/scores';
import { cleanCode, newCode } from '../src/net/online';
import { RACES } from '../src/game/raceDefs';
import { freshSave } from '../src/game/state';
describe('online checks', () => {
  it('covers every race that has a leaderboard, with room for gold times', () => { for (const r of RACES.filter((q) => q.kind !== 'race' && q.kind !== 'drag')) { const b = BOARDS[r.id]; expect(b, r.id).toBeTruthy(); expect(b.lower).toBe(r.kind !== 'drift'); expect(r.medals![0]).toBeGreaterThan(b.min); expect(r.medals![2]).toBeLessThan(b.max); if (r.time && r.kind !== 'drift') expect(b.max).toBeGreaterThanOrEqual(r.time); } });
  it('rejects impossible or malformed scores', () => { expect(checkScore({ race: 'trial', name: ' Ann ', value: 110.12345 })).toEqual({ race: 'trial', name: 'Ann', value: 110.123 }); for (const b of [null, 1, {}, { race: 'trial', name: 'A', value: 3 }, { race: 'nope', name: 'A', value: 100 }, { race: 'constructor', name: 'A', value: 100 }, { race: 'trial', name: '<b>x</b>', value: 100 }, { race: 'trial', name: '', value: 100 }, { race: 'trial', name: 'A', value: NaN }, { race: 'trial', name: 'x'.repeat(17), value: 100 }]) expect(checkScore(b)).toBeNull(); });
  it('makes valid codes and checks saves', () => { const c = newCode(); expect(c).toMatch(CODE); expect(cleanCode(c.toLowerCase().replace(/(.{5})/g, '$1-'))).toBe(c); expect(checkSave(freshSave())).toBeTruthy(); expect(checkSave({ v: 1, money: 1, junk: 'x'.repeat(30000) })).toBeNull(); expect(checkSave([])).toBeNull(); });
  it('stays switched off without a database', async () => { delete process.env.DATABASE_URL; expect((await GET(new Request('http://x/api/scores?race=trial'))).status).toBe(503); expect((await POST(new Request('http://x/api/scores', { method: 'POST', body: '{}' }))).status).toBe(503); });
});
