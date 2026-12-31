import type { IsleId } from '../world/trip';
import type { Game } from '../game/game';
import type { Geo, RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import { groundCells } from '../world/ground';
import { CELL } from '../world/layout';
import { fields, rapierHeights, type Field } from '../world/terrain';
import { GROUPS, RAPIER } from '../physics/physics';
import { noise, type V3 } from '../core/math';
import type { Statics } from '../world/statics';
import type { Kit } from '../resort/kit';
import type { Land, Pond } from './ways';

/** Builds the ground of a far island in small steps, with something solid to stand on. */
export function* raise(g: Game, l: Land): Generator<null> {
  const n = l.grid, f: Field = { cx: l.x, cz: l.z, half: l.half, grid: n, heights: new Float32Array(n * n), surface: new Uint8Array(n * n) };
  for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) { const q = l.ground(i * CELL - l.half, j * CELL - l.half); f.heights[j * n + i] = q.h; f.surface[j * n + i] = q.s; } yield null; }
  yield* g.map.drawTile(l.id as IsleId); fields.push(f); yield null; g.phys.world.createCollider(RAPIER.ColliderDesc.heightfield(n - 1, n - 1, rapierHeights(f), { x: f.half * 2, y: 1, z: f.half * 2 }).setTranslation(f.cx, 0, f.cz).setCollisionGroups(GROUPS.static).setFriction(0.9)); yield null;
  for (const m of groundCells(g.scene, g.mats, g.preset.ground, f, l.color)) { if (m) g.addCells([m]); yield null; }
}
export function* finish(g: Game, s: Statics): Generator<null> { for (const m of s.pieces(g.scene, g.mats, g.preset.near)) { g.addCells([m], true); yield null; } }
export type P3 = [number, number, number];
const MOSS: RGB = [94, 132, 48], MOSS2: RGB = [58, 98, 38];
export const tint = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Rock that is bare on its sides and mossy on top. */
export const mossy = (rock: RGB, amount = 1) => (p: V3, n: V3): RGB => { const k = Math.max(0, Math.min(1, (n.y * 1.5 - 0.35 + (noise(p.x * 0.7 + p.y, p.z * 0.7 + p.y * 0.6) - 0.5) * 1.5) * amount)), d = 0.72 + noise(p.x * 0.4 + p.y * 0.9, p.z * 0.4) * 0.5; return tint([rock[0] * d, rock[1] * d, rock[2] * d], tint(MOSS2, MOSS, noise(p.x * 1.3, p.z * 1.3 + p.y)), k); };
/** A round, uneven boulder. */
export function boulder(s: Statics, x: number, y: number, z: number, rx: number, ry: number, rz: number, col: (p: V3, n: V3) => RGB, seed: number, solid = true) {
  const at = (u: number, v: number): V3 => { const t = -u * Math.PI * 2, p = v * Math.PI, a = Math.sin(p) * Math.cos(t), b = Math.cos(p), c = Math.sin(p) * Math.sin(t), k = 0.84 + 0.34 * noise(a * 1.9 + seed * 3.1, b * 1.7 + c * 1.9 + seed) + 0.1 * noise(a * 5 + seed, c * 5 + b * 4); return { x: x + a * rx * k, y: y + b * ry * k, z: z + c * rz * k }; };
  s.near(x, z).sheet(16, 9, at, col, SURF.rock, true); s.far(x, z).sheet(8, 5, at, col, SURF.rock, true); if (solid) s.phys.ellipsoid(x, y, z, rx * 0.96, ry * 0.96, rz * 0.96);
}
/** Still water: a flat sheet a little larger than its bed. */
export function water(k: Kit, p: Pond, col: RGB, reach = 1.13) { const at = k.at(p.x, 0, p.z), N = 40, q = (i: number, r: number) => ({ x: at.x + Math.cos((i / N) * 6.2832) * p.rx * r, y: p.y, z: at.z + Math.sin((i / N) * 6.2832) * p.rz * r }); k.s.both(at.x, at.z, (g) => { g.surf = SURF.lake; for (let i = 0; i < N; i++) g.quad(q(i, 0), q(i + 1, 0), q(i + 1, reach), q(i, reach), col); g.surf = 0; }); }
/** Flat strips, folded along a line, that carry water over an edge. `line` gives the middle of each row. */
export function sheetOf(g: Geo, line: V3[], half: (t: number) => number, side: { x: number; z: number }, col: RGB, surf: number) { g.surf = surf; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], u = half((i - 1) / (line.length - 1)), w = half(i / (line.length - 1)), P = (p: V3, r: number): V3 => ({ x: p.x + side.x * r, y: p.y, z: p.z + side.z * r }); g.quad(P(a, -u), P(b, -w), P(b, w), P(a, u), col); } g.surf = 0; }
