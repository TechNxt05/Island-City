import { describe, expect, it } from 'vitest';
import { THEMES, themeOf } from '../src/entities/themes';
import { DEF_LIST } from '../src/entities/vehicleDefs';
import { cast } from '../src/entities/fit';
import { furnish, refit, steering, type Room } from '../src/entities/interiors';
import { stepOf } from '../src/ui/gauges';
import { Geo, type Part } from '../src/gfx/geo';
import { SURF } from '../src/gfx/surface';

const eye = { x: 0.36, y: 1.34, z: 0.32 }, room: Room = { eye, w: 0.75, cowl: { y: 1.04, z: 1.2 }, floor: 0.4, roof: 1.6, back: -0.9, sill: 0.95, glass: 0.8, face: 0.87, wheel: { y: 0.97, z: 0.75, r: 0.185 } };
describe('cabin themes', () => {
  it('give every car, truck, aircraft and boat its own', () => { const need = DEF_LIST.filter((d) => d.cls !== 'bike' && d.id !== 'jetski' && !['dunequad', 'sandbug'].includes(d.id) /* open to the sky, with their own wheel */ && !('rider' in d)).map((d) => d.id), missing = need.filter((id) => !themeOf(id)); expect(missing).toEqual([]); });
  it('have different names and colours', () => { const all = Object.values(THEMES), look = all.map((t) => [t.top, t.seat, t.trim, t.wheel].join('|')); expect(new Set(all.map((t) => t.name)).size).toBe(all.length); expect(new Set(look).size).toBe(all.length); });
  it('keep the road in view and build a wheel for everyone who needs one', () => {
    for (const [id, t] of Object.entries(THEMES)) { const g = new Geo(), lit = furnish(g, room, t), n = g.n; expect(n, id).toBeGreaterThan(50); expect(lit.some((p) => p.use === 'cluster'), id).toBe(true); let bad = 0; for (let i = 0; i < n * 3; i++) if (!Number.isFinite(g.pos[i])) bad++; expect(bad, id).toBe(0);
      const idx = Array.from(g.idx.subarray(0, g.t)), part = { pos: g.pos, idx: Uint16Array.from(idx) } as unknown as Part; expect(cast(part, eye, { x: 0, y: -0.02, z: 1 }, 5), id).toBe(Infinity); const w = new Geo(); steering(w, t, 0.185); expect(w.n > 0, id).toBe(t.wheel !== 'none'); }
  });
});
describe('emptying a cabin', () => {
  it('takes out the plain dashboard and leaves the seats, lining and bodywork', () => {
    const g = new Geo(); g.surf = SURF.cabin; g.box(0, 0.85, 0.9, 0.7, 0.1, 0.2, [30, 30, 33], { flag: 244 }); const dash = g.t; g.box(0.36, 0.7, -0.1, 0.25, 0.3, 0.1, [46, 44, 44], { flag: 244 }); g.surf = SURF.plain; g.box(0, 0.5, 2, 0.8, 0.2, 0.5, [30, 30, 33]); const n = g.n; for (let i = 0; i < n; i++) g.col[i * 4 + 3] = i < 48 ? 244 : 255; const p: Part = { pos: g.pos.slice(0, n * 3), nor: new Int8Array(n * 3), col: g.col.slice(0, n * 4), idx: Uint16Array.from(g.idx.subarray(0, g.t)), min: [], max: [], pivot: [] };
    const r = refit(p, eye, THEMES.limo); expect(r.idx.length).toBe(g.t - dash); expect(Array.from(r.col.slice(24 * 4, 24 * 4 + 3))).toEqual(THEMES.limo.seat); expect(p.col[24 * 4]).toBe(46);
  });
});
describe('dials', () => { it('choose round steps with a readable number of marks', () => { for (const m of [8, 80, 140, 260, 320, 500]) { const n = m / stepOf(m); expect(n).toBeGreaterThanOrEqual(3); expect(n).toBeLessThanOrEqual(9); } }); });
