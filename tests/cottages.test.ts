import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadModels } from '../src/gfx/models';
import { GROUPS, Physics } from '../src/physics/physics';
import { Statics } from '../src/world/statics';
import { COTS, COT_ROOMS } from '../src/world/cottageRooms';
import { country } from '../src/world/country';
import { DOORSTEPS, nearestDoor } from '../src/world/doorsteps';
import { buildCountry } from '../src/world/farms';
import { ROOMS } from '../src/world/interiors';
import { buildTerrain, heightAt } from '../src/world/terrain';

describe('village cottages', () => {
  let phys: Physics;
  beforeAll(async () => { vi.stubGlobal('fetch', async (u: string) => { const b = readFileSync('public/assets/' + String(u).split('assets/')[1].split('?')[0]); return new Response(b, { headers: { 'content-length': String(b.length) } }); }); buildTerrain(); await loadModels(); phys = await Physics.create(); buildCountry(new Statics(phys), 0.3); phys.world.step(); }, 60000);
  it('every house has a door, a name of its own and somebody at home', () => { expect(DOORSTEPS.length).toBe(country().cottages.length); expect(new Set(DOORSTEPS.map((q) => q.name)).size).toBe(DOORSTEPS.length); for (const c of COTS) { expect(DOORSTEPS.filter((q) => q.id === c.id).length, c.id).toBeGreaterThan(5); const host = c.people[0]; expect(host.clip).toBeUndefined(); expect(c.hello && c.bye).toBeTruthy(); } });
  it('rooms do not stand in each other', () => { const all = Object.values(ROOMS); for (const c of Object.values(COT_ROOMS)) for (const r of all) if (r !== ROOMS[c.id]) expect(Math.abs(r.x - c.x), `${c.id} ${r.id}`).toBeGreaterThan(40); });
  it('steps lead up to every door, none higher than you can climb', () => {
    const c = country().cottages, bad: string[] = []; c.forEach((p, i) => { const q = DOORSTEPS[i]; expect(nearestDoor(q.x, q.z, 2)).toBe(q); let was = heightAt(q.x, q.z), started = false;
      for (let e = 7; e >= 0; e -= 0.1) { const s = Math.sin(p.yaw), k = Math.cos(p.yaw), x = q.x + s * e, z = q.z + k * e, hit = phys.ray({ x, y: q.y + 1.9, z }, { x: 0, y: -1, z: 0 }, 6, GROUPS.hitWorld), y = Math.max(heightAt(x, z), hit != null ? q.y + 1.9 - hit : -99); if (started && y - was > 0.4) bad.push(`${q.name} ${e.toFixed(1)} ${(y - was).toFixed(2)}`); was = y; started = true; } if (Math.abs(was - q.y) > 0.15) bad.push(`${q.name} top ${(was - q.y).toFixed(2)}`); }); expect(bad).toEqual([]);
  });
});
