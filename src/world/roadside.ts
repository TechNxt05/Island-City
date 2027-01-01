import type { Geo, RGB } from '../gfx/geo';
import type { Statics } from './statics';
import { ALL_PLACES, ALPS, BRIDGE, CABLE, CIRCUIT_WIDTH, LAKE, PADS, VIEWS } from './layout';
import { heightAt } from './terrain';
import { circuitLine, nearestRoad, roads, type Road } from './roads';
import { bar } from '../resort/kit';
import { dist2, lerp, type V3 } from '../core/math';
/** What stands beside the mountain roads: poles with wires, warning signs, and stakes that show the edge under snow. */
export const WIRED = ['track>ne', 'ne>pass', 'pass>forest', 'forest>west'], STAKED = ['pass>summit'];
const WOOD: RGB = [98, 76, 58], IRON: RGB = [70, 74, 80], WIRE: RGB = [34, 36, 40], GLASS: RGB = [92, 130, 116], STEEL: RGB = [150, 156, 162], GOLD: RGB = [248, 196, 40], BLACK: RGB = [24, 24, 26], RED: RGB = [206, 40, 42], WHITE: RGB = [244, 244, 242];
export interface Post { x: number; z: number; yaw: number; /** Metres along its road. */ s: number; turn: number }
/** Open ground: nothing built here, no other road, no track, no water. */
export function open(x: number, z: number, own: Road, room: number): boolean {
  if (heightAt(x, z) < 1 || ALL_PLACES.some((p) => dist2(p.x, p.z, x, z) < 14) || VIEWS.some((v) => dist2(v.x, v.z, x, z) < 14) || ALPS.some(([a, b]) => dist2(a, b, x, z) < 14) || Math.hypot((x - LAKE.x) / (LAKE.rx + 6), (z - LAKE.z) / (LAKE.rz + 6)) < 1 || PADS.some((p) => Math.abs(x - p.x) < p.hx + 4 && Math.abs(z - p.z) < p.hz + 4)) return false;
  if (dist2(x, z, CABLE.base.x, CABLE.base.z) < 20 || dist2(x, z, BRIDGE.a.x, BRIDGE.a.z) < 20 || circuitLine.some((p) => dist2(p.x, p.z, x, z) < CIRCUIT_WIDTH / 2 + 7)) return false; const n = nearestRoad(x, z, true); if (n.d < n.road.width / 2 + room - 0.6) return false; return roads.every((r) => r === own || r.pts.every((p) => dist2(p.x, p.z, x, z) > r.width / 2 + room));
}
/** Places along one side of a road, `gap` metres apart and `off` metres from its edge. */
export function posts(r: Road, gap: number, off: number, side: number, from = gap): Post[] {
  const out: Post[] = []; let s = 0, next = from; for (let i = 1; i < r.pts.length - 1; i++) { const a = r.pts[i - 1], b = r.pts[i], c = r.pts[Math.min(r.pts.length - 1, i + 4)]; s += dist2(a.x, a.z, b.x, b.z); if (s < next || r.length - s < 14) continue; next = s + gap; const yaw = Math.atan2(b.x - a.x, b.z - a.z), q = (r.width / 2 + off) * side, x = b.x + Math.cos(yaw) * q, z = b.z - Math.sin(yaw) * q; if (!open(x, z, r, off)) continue; const t = Math.atan2(c.x - b.x, c.z - b.z) - yaw; out.push({ x, z, yaw, s, turn: Math.atan2(Math.sin(t), Math.cos(t)) }); } return out;
}
const ARMS = [[-1, 8.6], [1, 8.6], [0, 9.35]] as const;
const top = (p: Post, a: number, h: number): V3 => ({ x: p.x + Math.cos(p.yaw) * a, y: heightAt(p.x, p.z) + h, z: p.z - Math.sin(p.yaw) * a });
function pole(s: Statics, p: Post) {
  const y = heightAt(p.x, p.z), A = (a: number, h: number) => top(p, a, h); s.solid(p.x, y + 4.4, p.z, 0.13, 4.6, 0.13, WOOD, { collide: true }); const g = s.near(p.x, p.z); g.cyl(p.x, y - 0.3, p.z, 0.2, 0.13, 9.5, WOOD, { seg: 8 }); bar(g, A(-1.25, 8.35), A(1.25, 8.35), 0.075, WOOD, 6); for (const k of [-1, 1]) bar(g, A(k * 0.75, 8.3), A(0, 7.6), 0.03, IRON, 5); for (const [a, h] of ARMS) { const q = A(a, h - 0.22); g.cyl(q.x, q.y, q.z, 0.05, 0.035, 0.22, GLASS, { seg: 7 }); }
  if (Math.round(p.s / 40) % 5 === 2) { const q = A(0.34, 6.4); g.cyl(q.x, q.y, q.z, 0.26, 0.26, 0.85, STEEL, { seg: 12 }); g.cyl(q.x, q.y + 0.85, q.z, 0.27, 0.1, 0.08, IRON, { seg: 12 }); }
}
function wires(s: Statics, a: Post, b: Post) { for (const [k, h] of ARMS) { const A = top(a, k, h), B = top(b, k, h), n = 7, at = (i: number): V3 => { const t = i / n; return { x: lerp(A.x, B.x, t), y: lerp(A.y, B.y, t) - Math.sin(Math.PI * t) * 0.9, z: lerp(A.z, B.z, t) }; }; for (let i = 0; i < n; i++) { const p = at(i), q = at(i + 1); bar(s.near(p.x, p.z), p, q, 0.022, WIRE, 4); } } }
/** A yellow diamond on a post, with a bend, a snowflake or a deer on it. */
function sign(s: Statics, p: Post, kind: 'bend' | 'snow' | 'deer') {
  const y = heightAt(p.x, p.z), g = s.near(p.x, p.z), face = p.yaw + Math.PI, c = Math.cos(face), q = Math.sin(face), P = (a: number, h: number, d: number): V3 => ({ x: p.x + a * c + d * q, y: y + 2.15 + h, z: p.z - a * q + d * c }); g.cyl(p.x, y - 0.2, p.z, 0.045, 0.045, 2.5, STEEL, { seg: 7 });
  const dia = (r: number, d: number, col: RGB) => { const v = [P(-r, 0, d), P(0, -r, d), P(r, 0, d), P(0, r, d)] as const; g.quad(v[0], v[1], v[2], v[3], col); g.quad(v[3], v[2], v[1], v[0], col); }; dia(0.56, 0.05, BLACK); dia(0.52, 0.058, GOLD); dia(0.56, 0.044, STEEL); const line = (a: [number, number], b: [number, number], w = 0.035) => bar(g, P(a[0], a[1], 0.07), P(b[0], b[1], 0.07), w, BLACK, 5);
  if (kind === 'snow') for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, e: [number, number] = [Math.sin(a) * 0.27, Math.cos(a) * 0.27], m: [number, number] = [e[0] * 0.6, e[1] * 0.6]; line([0, 0], e, 0.02); for (const k of [-0.6, 0.6]) line(m, [m[0] + Math.sin(a + k) * 0.1, m[1] + Math.cos(a + k) * 0.1], 0.016); }
  else if (kind === 'bend') { const k = Math.sign(p.turn) || 1; line([-0.05 * k, -0.28], [-0.05 * k, 0.02]); line([-0.05 * k, 0.02], [0.14 * k, 0.19]); line([0.14 * k, 0.19], [0.02 * k, 0.21], 0.03); line([0.14 * k, 0.19], [0.14 * k, 0.07], 0.03); }
  else { line([-0.17, 0.02], [0.1, 0.05], 0.06); for (const [a, e] of [[-0.17, -0.24], [-0.12, -0.2], [0.05, -0.2], [0.12, -0.24]]) line([a * 0.9, 0], [a, e], 0.016); line([0.1, 0.05], [0.17, 0.18], 0.035); line([0.17, 0.18], [0.24, 0.16], 0.03); line([0.16, 0.2], [0.08, 0.31], 0.012); line([0.17, 0.2], [0.2, 0.32], 0.012); }
}
const stake = (g: Geo, x: number, z: number) => { const y = heightAt(x, z); for (let i = 0; i < 5; i++) g.cyl(x, y - 0.15 + i * 0.36, z, 0.035, 0.035, 0.36, i % 2 ? WHITE : RED, { seg: 6 }); };
export function buildRoadside(s: Statics) {
  for (const id of WIRED) { const r = roads.find((q) => q.id === id)!, P = posts(r, 40, 4.6, 1, 24); P.forEach((p, i) => { pole(s, p); const b = P[i + 1]; if (b && b.s - p.s < 62) wires(s, p, b); }); posts(r, 170, 2.2, -1, 60).forEach((p, i) => sign(s, p, Math.abs(p.turn) > 0.16 ? 'bend' : i % 2 ? 'deer' : 'snow')); }
  for (const id of STAKED) { const r = roads.find((q) => q.id === id)!; for (const k of [-1, 1]) for (const p of posts(r, 18, 0.9, k, 20)) stake(s.near(p.x, p.z), p.x, p.z); posts(r, 150, 2, -1, 45).forEach((p, i) => sign(s, p, Math.abs(p.turn) > 0.16 ? 'bend' : i % 3 ? 'snow' : 'deer')); }
}
