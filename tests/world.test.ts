import { beforeAll, describe, expect, it } from 'vitest';
import { GROUPS, Physics, RAPIER } from '../src/physics/physics';
import { LAKE, CELL, COAST, DECKS, GRID, HALF, NODES, PADS, PLACES } from '../src/world/layout';
import { circuitLine, navPath, roads, route } from '../src/world/roads';
import { buildTerrain, heightAt, rapierHeights } from '../src/world/terrain';
beforeAll(() => { const t = performance.now(); buildTerrain(); console.log('terrain ms', (performance.now() - t).toFixed(0)); });

describe('island', () => {
  it('has drivable road gradients, all above water', () => {
    const worst: [string, number][] = [];
    for (const r of roads) {
      let g = 0;
      for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i]; g = Math.max(g, Math.abs(heightAt(a.x, a.z) - heightAt(b.x, b.z)) / Math.hypot(a.x - b.x, a.z - b.z)); expect(heightAt(b.x, b.z)).toBeGreaterThan(2.5); }
      worst.push([r.id, g]);
    }
    worst.sort((a, b) => b[1] - a[1]); console.log(worst.slice(0, 6).map(([i, g]) => `${i} ${(g * 100).toFixed(0)}%`).join(', '));
    for (const [id, g] of worst) expect(g, id).toBeLessThan(id.includes('summit') ? 0.45 : 0.24);
  });
  it('keeps pads flat and circuit level', () => {
    const wet = (x: number, z: number) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) < 1.2; // the alpine lake is dug into its pad
    for (const p of PADS) for (const [a, b] of [[0, 0], [0.95, 0.95], [-0.95, 0.9]]) if (!wet(p.x + p.hx * a, p.z + p.hz * b)) expect(Math.abs(heightAt(p.x + p.hx * a, p.z + p.hz * b) - p.h), p.id).toBeLessThan(0.6);
    for (const p of circuitLine) expect(Math.abs(heightAt(p.x, p.z) - 8)).toBeLessThan(0.05);
  });
  it('is an island: sea at the edges, places on land, decks over water', () => {
    for (let a = -1270; a <= 1270; a += 30) for (const [x, z] of [[a, 1270], [a, -1270], [1270, a], [-1270, a]]) expect(heightAt(x, z), `${x},${z}`).toBeLessThan(-15);
    for (const p of PLACES) expect(Math.max(heightAt(p.x, p.z), ...DECKS.filter((d) => Math.abs(p.x - d.x) <= d.hx && Math.abs(p.z - d.z) <= d.hz).map((d) => d.y)), p.id).toBeGreaterThan(1.5);
    for (const d of DECKS) console.log(d.id, 'ends', heightAt(d.x - d.hx, d.z - d.hz).toFixed(1), heightAt(d.x + d.hx, d.z + d.hz).toFixed(1));
    expect(heightAt(NODES.summit.x, NODES.summit.z)).toBeGreaterThan(80); console.log('peak', heightAt(NODES.summit.x, NODES.summit.z).toFixed(0), 'coast', COAST);
  });
  it('matches the physics heightfield', async () => {
    const p = await Physics.create();
    p.world.createCollider(RAPIER.ColliderDesc.heightfield(GRID - 1, GRID - 1, rapierHeights(), { x: HALF * 2, y: 1, z: HALF * 2 }).setCollisionGroups(GROUPS.static)); p.step();
    let err = 0; for (let i = 0; i < 300; i++) { const x = Math.sin(i * 7.3) * 900, z = Math.cos(i * 3.1) * 900, d = p.ray({ x, y: 300, z }, { x: 0, y: -1, z: 0 }, 500)!; err = Math.max(err, Math.abs(300 - d - heightAt(x, z))); }
    console.log('max mismatch', err.toFixed(4), 'cell', CELL); expect(err).toBeLessThan(0.02);
  });
  it('connects every place by road', () => {
    for (const n of Object.keys(NODES)) if (n !== 'c22') expect(route('c22', n).length, n).toBeGreaterThan(0);
    for (const p of PLACES) expect(navPath({ x: 0, z: 40 }, p).length, p.id).toBeGreaterThan(1);
  });
});
