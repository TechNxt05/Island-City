import { describe, expect, it } from 'vitest';
import { GUESTS, REAL, readCard, readRecipe, writeCard, writeRecipe } from '../src/game/recipe';
import { ISLE_DOORS, isleDoor, nearestDoor } from '../src/world/doorsteps';
import { HOMESTEADS } from '../src/world/homesteads';
import { ISLES, ISLE_ROOMS } from '../src/world/isleRooms';
import { ROOMS } from '../src/world/interiors';

describe('characters sent as a code', () => {
  it('come out as they went in, also from the middle of a message', () => { for (const m of GUESTS) { expect(writeRecipe(readRecipe(m.look)!)).toBe(m.look); const c = writeCard(m.name, m.look); expect(readCard(c)).toEqual({ name: m.name, look: m.look }); expect(readCard(`Hi! Here she is:\n${c}\nSee you.`)).toEqual({ name: m.name, look: m.look }); expect(readCard(m.look)).toEqual({ name: 'Guest', look: m.look }); expect(REAL).not.toContain(readRecipe(m.look)!.face); } });
  it('cannot bring in anything else', () => { for (const t of [null, '', 'hello', 'me/x=q,f=leo', 'me/x=w,f=leo,s=1', 'x'.repeat(9000)]) expect(readCard(t)).toBeNull(); const c = readCard(`Island City character: <img src=x onerror=1> | ${GUESTS[0].look}`)!; expect(c.name).not.toMatch(/[<>=]/); expect(c.name.length).toBeLessThanOrEqual(14); });
});
describe('houses of the Lantern Isles', () => {
  it('have a room, somebody at home and a place of their own', () => { const all = Object.values(ROOMS); for (const id of Object.keys(ISLES)) { const r = ISLE_ROOMS[id]; expect(ROOMS[id], id).toBe(r); expect(HOMESTEADS.some((h) => h.id === id && h.hello && h.tales.length), id).toBe(true); for (const q of all) if (q !== r && Math.abs(q.y - r.y) < 15) expect(Math.abs(q.x - r.x) > (q.hx ?? 12) + r.hx! || Math.abs(q.z - r.z) > (q.hz ?? 12) + r.hz!, `${id} and ${q.id}`).toBe(true); } });
  it('are found at their own doors', () => { ISLE_DOORS.length = 0; const ids = Object.keys(ISLES).slice(0, 3); for (let i = 0; i < 90; i++) isleDoor('rose', ids, { x: 90000 + i * 10, y: 5, z: 90000 }, 0); expect(new Set(ISLE_DOORS.map((d) => d.name)).size).toBe(90); expect(nearestDoor(90050.5, 90000, 2)?.name).toBe(ISLE_DOORS[5].name); ISLE_DOORS.length = 0; expect(nearestDoor(90050.5, 90000, 2)).toBeNull(); });
});
