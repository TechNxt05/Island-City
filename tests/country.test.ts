import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { country, covers, inPlot, plotAt, type Plot } from '../src/world/country';
import { circuitLine, roads } from '../src/world/roads';
import { buildTerrain, heightAt } from '../src/world/terrain';
import { cityLine, nearLine } from '../src/world/lines';
import { PLACES } from '../src/world/layout';

let all: Plot[] = [];
beforeAll(() => { buildTerrain(); const t = performance.now(), c = country(); console.log('country ms', (performance.now() - t).toFixed(0), 'cottages', c.cottages.length, 'fields', c.parcels.length, 'barns', c.barns.length, [...c.parcels.reduce((m, p) => m.set(p.crop, (m.get(p.crop) ?? 0) + 1), new Map<string, number>())].join(' ')); all = [...c.cottages, ...c.parcels, ...c.barns]; });

describe('countryside', () => {
  it('has villages, farms and every kind of field', () => { const c = country(); expect(c.cottages.length).toBeGreaterThan(50); expect(c.parcels.length).toBeGreaterThan(40); expect(c.barns.length).toBeGreaterThan(5); expect(new Set(c.parcels.map((p) => p.crop)).size).toBe(8); });
  it('keeps every road, the circuit and the railway clear', () => {
    for (const r of roads) for (const p of r.pts) expect(plotAt(p.x, p.z, Math.min(8, r.width / 2 + 1)), r.id).toBeNull();
    for (const p of circuitLine) expect(plotAt(p.x, p.z, 8)).toBeNull(); const l = cityLine(heightAt); for (const p of all) expect(nearLine(l, p.x, p.z, 12)).toBe(false);
  });
  it('never overlaps', () => { for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) { const a = all[i], b = all[j]; if (Math.hypot(a.x - b.x, a.z - b.z) > 90) continue; for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, -0.5, 0, 0.5, 1]) { const q = inPlot(a, u * a.hx, v * a.hz); expect(covers(b, q.x, q.z)).toBe(false); } } });
  it('leaves room round every place, and every spot named in the game', () => {
    const solid = [...country().cottages, ...country().barns]; for (const p of PLACES) expect(solid.find((q) => covers(q, p.x, p.z, 8)), p.id).toBeUndefined();
    const bad: string[] = []; for (const f of readdirSync('src/game')) for (const m of readFileSync('src/game/' + f, 'utf8').matchAll(/(?:x: (-?\d+(?:\.\d+)?), (?:y: [^,]+, )?z: (-?\d+(?:\.\d+)?))|\[(-?\d{2,3}), (-?\d{2,3})\]/g)) { const x = +(m[1] ?? m[3]), z = +(m[2] ?? m[4]); if (Math.hypot(x, z) > 60 && solid.some((q) => covers(q, x, z, 5))) bad.push(`${f} ${x},${z}`); } expect(bad).toEqual([]);
  });
});
