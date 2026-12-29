import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { DYES, FREE, PEOPLE, START, WEARS, canDye, owns, readLook, repairLooks, writeLook } from '../src/game/looks';
import { MORE } from '../src/entities/character';
import { State } from '../src/game/state';

describe('characters and outfits', () => {
  it('offers the nine chosen people, and a file for every look', () => { expect(PEOPLE.map((p) => p.name).sort()).toEqual(['Bram', 'Diego', 'Elena', 'Freya', 'Juno', 'Leo', 'Mei', 'Nadia', 'Rafe']); for (const p of PEOPLE) for (const w of WEARS) { expect(existsSync(`public/assets/cast/${p.id}-${w.id}.bin`), p.id + w.id).toBe(true); for (let d = 0; d <= DYES.length; d++) { const l = readLook(writeLook({ who: p, wear: w, dye: d }))!; expect(l.who).toBe(p); expect(l.wear).toBe(w); expect(l.dye).toBe(canDye(w, p) ? d : 0); } } });
  it('keeps the clothes of old saves', () => { const a = repairLooks('female-b', ['male-a', 'female-b', 'male-c']); expect(a.skin).toBe('elena/gala'); expect(new Set(a.skins)).toEqual(new Set([...FREE, 'gala', 'suit'])); expect(repairLooks('male-e', ['male-a', 'male-e']).skin).toBe('leo/beach'); });
  it('lets everyone keep the outfit they arrive in, and nobody else', () => { for (const p of PEOPLE.filter((q) => q.own)) { const w = WEARS.find((x) => x.id === p.own)!; expect(owns(p, w, [])).toBe(true); expect(owns(PEOPLE[0], w, [])).toBe(false); expect(owns(PEOPLE[0], w, [w.id])).toBe(true); expect(repairLooks(`${p.id}/${w.id}`, []).skin).toBe(`${p.id}/${w.id}`); expect(repairLooks(`leo/${w.id}`, []).skin).toBe('leo/casual'); } });
  it('hands saves of people who left to somebody who stayed', () => { for (const [a, b] of [['marcus', 'diego'], ['kenji', 'leo'], ['zara', 'nadia'], ['priya', 'mei'], ['rowan', 'leo']]) { expect(repairLooks(`${a}/sport/2`, []).skin).toBe(`${b}/sport/2`); expect(repairLooks(`${a}/gala`, ['gala']).skin).toBe(`${b}/gala`); } expect(repairLooks('rowan/wanderer', []).skin).toBe('leo/wanderer'); });
  it('has a file for everyone in the street', () => { for (const m of MORE) expect(existsSync(`public/assets/cast/street-${m.replace('/', '-').toLowerCase()}.bin`), m).toBe(true); });
  it('survives nonsense, and never wears what is not owned', () => { for (const bad of [null, 3, 'x', 'leo', 'leo/none', 'nobody/casual', {}]) expect(repairLooks(bad, bad).skin).toBe(START); expect(repairLooks('nadia/gala/3', []).skin).toBe('nadia/casual'); expect(repairLooks('nadia/gala/3', ['gala']).skin).toBe('nadia/gala/3'); expect(repairLooks('nadia/gala/99', ['gala']).skin).toBe('nadia/gala'); const s = State.repair(JSON.parse(JSON.stringify(State.repair({ skin: 'mei/sport/2', skins: ['sport'] } as never)))); expect(s.skin).toBe('mei/sport/2'); });
});
