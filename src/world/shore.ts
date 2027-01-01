import type { Geo, RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import { fbm, rng } from '../core/math';
import { JUMPS, PADS, PARTY, PLACES, onDrive } from './layout';
import { onParade } from './roads';
import { onBridge } from './bridge';
import { onSpan } from './crossings';
import { heightAt, surfaceAt } from './terrain';
import { Spacing } from './spacing';
import { sandy } from './ground';
import type { Statics } from './statics';

const WHITE: RGB = [248, 246, 240], TEAK: RGB = [168, 116, 70], RED: RGB = [214, 58, 52], STRAW: RGB = [206, 172, 108], STRAW2: RGB = [176, 140, 84], ROPE: RGB = [226, 214, 186];
const CLOTH: RGB[] = [[240, 96, 84], [56, 150, 196], [250, 196, 72], [72, 176, 156], [236, 236, 230], [238, 140, 172]];
type Put = (a: number, h: number, b: number) => { x: number; y: number; z: number };
/** Places things on the sand in their own axes: `b` points out to sea when the heading is 0. */
const frame = (x: number, z: number, yaw: number): Put => { const c = Math.cos(yaw), q = Math.sin(yaw), y = heightAt(x, z); return (a, h, b) => ({ x: x + a * c + b * q, y: y + h, z: z - a * q + b * c }); };
const post = (g: Geo, P: Put, a: number, h: number, b: number, r: number, H: number, c: RGB) => { const p = P(a, h, b); g.cyl(p.x, p.y, p.z, r, r * 0.9, H, c, { seg: 7 }); };
/** Two loungers under a palm-leaf shade, with towels. */
function shade(g: Geo, x: number, z: number, yaw: number, n: number) {
  const P = frame(x, z, yaw), box = (a: number, h: number, b: number, hx: number, hy: number, hz: number, c: RGB, q = 0) => { const p = P(a, h, b); g.box(p.x, p.y, p.z, hx, hy, hz, c, { q: { x: Math.sin(q / 2) * Math.cos(yaw / 2), y: Math.sin(yaw / 2) * Math.cos(q / 2), z: -Math.sin(q / 2) * Math.sin(yaw / 2), w: Math.cos(q / 2) * Math.cos(yaw / 2) } }); };
  g.surf = SURF.bark; post(g, P, 0, -0.3, 0, 0.055, 2.75, TEAK); g.surf = SURF.cloth; for (const [h, r0, r1, t, c] of [[2.12, 1.62, 1.02, 0.34, STRAW2], [2.34, 1.28, 0.05, 0.62, STRAW]] as const) { const p = P(0, h, 0); g.cyl(p.x, p.y, p.z, r0, r1, t, c, { seg: 16 }); } g.surf = 0;
  for (const s of [-1, 1]) { const a = s * 1.05, c = CLOTH[(n + (s > 0 ? 2 : 0)) % CLOTH.length]; g.surf = SURF.planks; box(a, 0.3, 0.25, 0.34, 0.035, 0.68, TEAK); for (const e of [-0.28, 0.28]) for (const b of [-0.3, 0.8]) box(a + e, 0.13, b, 0.03, 0.17, 0.03, TEAK); g.surf = SURF.cloth; box(a, 0.365, 0.25, 0.31, 0.035, 0.66, WHITE); box(a, 0.405, 0.3, 0.24, 0.008, 0.5, c); box(a, 0.6, -0.66, 0.31, 0.035, 0.38, WHITE, 0.75); g.ball(P(a, 0.72, -0.72).x, P(a, 0.74, -0.72).y, P(a, 0.72, -0.72).z, 0.2, 0.07, 0.12, c, { seg: 8, yaw }); g.surf = 0; }
}
/** The lifeguard's lookout: a pale hut on legs with a ramp, a flag and a ring. */
function lookout(s: Statics, x: number, z: number) {
  const y = heightAt(x, z), g = s.near(x, z), c: RGB = [124, 202, 206]; s.solid(x, y + 1.05, z, 1.7, 0.1, 1.7, TEAK); g.surf = SURF.planks; for (const a of [-1.4, 1.4]) for (const b of [-1.4, 1.4]) g.box(x + a, y + 0.3, z + b, 0.09, 0.9, 0.09, TEAK);
  s.both(x, z, (q) => { q.surf = SURF.planks; q.box(x, y + 2, z - 0.35, 1.1, 0.9, 1, c); q.box(x, y + 3.02, z - 0.1, 1.75, 0.07, 1.7, WHITE); q.surf = 0; }); g.surf = 0; g.box(x, y + 2.25, z + 0.67, 0.85, 0.42, 0.03, [44, 70, 92]); g.surf = SURF.planks; for (const a of [-1.6, 1.6]) { g.box(x + a, y + 2, z + 1.6, 0.04, 0.95, 0.04, WHITE); g.box(x + a, y + 1.75, z, 0.03, 0.04, 1.6, WHITE); } g.box(x, y + 1.75, z + 1.6, 1.6, 0.04, 0.03, WHITE); g.surf = 0;
  g.cyl(x + 1.5, y + 3, z - 1.5, 0.035, 0.03, 2.4, WHITE, { seg: 6 }); g.box(x + 1.5, y + 5.05, z - 1.12, 0.012, 0.28, 0.36, [250, 200, 60]); g.box(x + 1.5, y + 4.72, z - 1.12, 0.012, 0.06, 0.36, RED); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.ball(x - 1.12, y + 2 + Math.sin(a) * 0.3, z - 0.35 + Math.cos(a) * 0.3, 0.06, 0.1, 0.1, i % 3 ? WHITE : RED, { seg: 6 }); }
}
function net(g: Geo, x: number, z: number) { const P = frame(x, z, 0); g.surf = SURF.bark; for (const e of [-4.4, 4.4]) post(g, P, e, -0.2, 0, 0.06, 2.7, TEAK); g.surf = 0; const h = P(0, 0, 0); for (let i = 0; i < 6; i++) g.box(h.x, h.y + 1.45 + i * 0.19, h.z, 4.36, i % 5 ? 0.008 : 0.03, 0.01, i % 5 ? ROPE : [250, 210, 70]); for (let i = 0; i < 44; i++) g.box(h.x - 4.3 + i * 0.2, h.y + 1.92, h.z, 0.006, 0.47, 0.008, ROPE); for (const e of [-4.4, 4.4]) for (const b of [-7, 7]) { const p = P(e, 0.03, b); g.box(p.x, p.y, p.z, 0.3, 0.02, 0.03, RED); } const b = P(1.6, 0.13, 3); g.ball(b.x, b.y, b.z, 0.12, 0.12, 0.12, [250, 226, 120], { seg: 12 }); }
function boat(g: Geo, x: number, z: number, yaw: number, c: RGB) { const P = frame(x, z, yaw), N = 12, at = (i: number, s: number, k: number) => { const t = i / N, b = (t - 0.5) * 4.6, w = Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.9)) * 0.86, up = 0.62 + Math.pow(Math.abs(t - 0.45) * 2, 2.4) * 0.34; return P(s * w * (k ? 1 : 0.42), k ? up : 0.06 + Math.pow(Math.abs(t - 0.45) * 2, 3) * 0.2, b); }; g.surf = SURF.planks; for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const a = at(i, s, 0), b = at(i + 1, s, 0), d = at(i + 1, s, 1), e = at(i, s, 1); g.quad(a, b, d, e, c); g.quad(e, d, b, a, [226, 206, 172]); } for (let i = 0; i < N; i++) { const a = at(i, -1, 0), b = at(i, 1, 0), d = at(i + 1, 1, 0), e = at(i + 1, -1, 0); g.quad(a, e, d, b, [196, 170, 132]); } for (const b of [-0.9, 0.5]) { const p = P(0, 0.48, b); g.box(p.x, p.y, p.z, 0.72, 0.025, 0.14, TEAK, { yaw }); } g.surf = 0; }
function board(g: Geo, x: number, z: number, n: number) { const y = heightAt(x, z), c = CLOTH[n % CLOTH.length]; g.ball(x, y + 0.95, z, 0.27, 1.15, 0.04, c, { seg: 14 }); g.ball(x, y + 0.95, z + 0.012, 0.05, 1.1, 0.04, WHITE, { seg: 10 }); }

/** Where the loungers and the nets ended up, for the people who use them. */
export const LOUNGERS: { x: number; z: number; yaw: number }[] = [], NETS: { x: number; z: number }[] = [];
/** The long beach south of the city: palm groves on the dunes, straw shades and loungers, boats pulled up on the sand, a lookout and a game of volleyball. */
export function buildShore(s: Statics) {
  const r = rng(6161), room = new Spacing(6), busy = [...PLACES.map((p) => ({ x: p.x, z: p.z, r: 9 })), ...JUMPS.map((j) => ({ x: j.x, z: j.z, r: 26 })), { ...PARTY, r: 18 }, { x: 180, z: 790, r: 15 }, { x: -200, z: 800, r: 13 }];
  const free = (x: number, z: number, m: number) => { const y = heightAt(x, z); if (y < 0.9 || !sandy(x, z, y) || onParade(x, z, m + 2) || onBridge(x, z, 9) || onSpan(x, z, 9) || onDrive(x, z, 6) || busy.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + m)) return false; for (const p of PADS) if (Math.abs(x - p.x) < p.hx + m && Math.abs(z - p.z) < p.hz + m) return false; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (surfaceAt(x + a * (m + 2), z + b * (m + 2))) return false; return true; };
  /* palms stand in loose groves and lean towards the water */ for (let i = 0; i < 5200; i++) { const x = -640 + r() * 1230, z = 708 + r() * 160, y = heightAt(x, z), grove = fbm(x / 46 + 70, z / 46, 2); if (y < 2.6 || grove < 0.5 || r() > (y > 4 ? 0.5 : 0.16) || !free(x, z, 2.5) || !room.take(x, z, 4.2)) continue; s.grow('palm', x, y - 0.1, z, 7.5 + r() * 5.5, 0.28); }
  /* dune grass holds the top of the sand */ for (let i = 0; i < 1100; i++) { const x = -640 + r() * 1230, z = 704 + r() * 90, y = heightAt(x, z); if (y < 5.2 || fbm(x / 20, z / 20 + 30, 2) < 0.48 || !free(x, z, 0.5)) continue; s.grow('tussock', x, y, z, 0.5 + r() * 0.5); }
  /* two rows of shades, in step but not in line */ let n = 0; for (const [up, gap] of [[2.1, 9.5], [3.5, 11]] as const) for (let x = -350; x < 560; x += gap + r() * 3) { let z = 720; while (z < 930 && heightAt(x, z) > up) z += 1.5; z += (r() - 0.5) * 2; if (!free(x, z, 2.6) || r() < 0.22 || !room.take(x, z, 4.4)) continue; { const turn = (r() - 0.5) * 0.3; LOUNGERS.push({ x, z, yaw: turn }); shade(s.near(x, z), x, z, turn, n++); } s.phys.cylinder(x, heightAt(x, z) + 1, z, 1.2, 0.1); }
  for (const x of [-120, 250]) { let z = 740; while (z < 930 && heightAt(x, z) > 2.4) z += 1; if (free(x, z, 2)) lookout(s, x, z); }
  for (const x of [-60, 110, 318]) { let z = 740; while (z < 930 && heightAt(x, z) > 4) z += 1; if (free(x, z, 5)) { NETS.push({ x, z }); net(s.near(x, z), x, z); } }
  for (const [x, c] of [[-286, 1], [-276, 0], [-158, 3], [-149, 2], [34, 1], [392, 0], [402, 2], [520, 3]] as const) { let z = 740; while (z < 930 && heightAt(x, z) > 1.5) z += 1; if (free(x, z, 1.5)) { const yaw = (r() - 0.5) * 0.9; boat(s.near(x, z), x, z, yaw, CLOTH[c]); s.phys.box(x, heightAt(x, z) + 0.4, z, 0.8, 0.45, 2.1, yaw); } }
  for (const x0 of [-44, 92, 290]) for (let i = 0; i < 5; i++) { const x = x0 + i * 0.75; let z = 740; while (z < 930 && heightAt(x, z) > 3.1) z += 1; if (free(x, z, 0.6)) board(s.near(x, z), x, z, i + Math.abs(x0)); }
  return n;
}
