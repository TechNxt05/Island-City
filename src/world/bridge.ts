import { GLOW, type RGB } from '../gfx/geo';
import type { V3 } from '../core/math';
import { dist2, lerp } from '../core/math';
import { BRIDGE } from './layout';
import { beam, drawBeam, hull, tube } from './parts';
import { lamps } from './city';
import { heightAt } from './terrain';
import type { Statics } from './statics';

const RED: RGB = [172, 62, 44], DEEP: RGB = [126, 46, 36], ROAD: RGB = [70, 71, 76], WALK: RGB = [150, 148, 144], WHITE: RGB = [228, 228, 222], STONE: RGB = [168, 164, 156];
export const bridgeSpan = () => { const { a, b } = BRIDGE, L = dist2(a.x, a.z, b.x, b.z); return { L, ux: (b.x - a.x) / L, uz: (b.z - a.z) / L }; };
/** Is this spot under the bridge or on its approach? */
export const onBridge = (x: number, z: number, m: number) => { const { L, ux, uz } = bridgeSpan(), dx = x - BRIDGE.a.x, dz = z - BRIDGE.a.z, t = dx * ux + dz * uz; return t > -m && t < L + m && Math.abs(dx * uz - dz * ux) < 8 + m; };
/** Suspension bridge from the south-east shore to the lighthouse islet. */
export function buildBridge(s: Statics) {
  const { a, b } = BRIDGE, { ux, uz } = bridgeSpan(), y0 = heightAt(a.x, a.z) + 0.1, y1 = heightAt(b.x, b.z) + 0.06, deck = (t: number) => lerp(y0, y1, t) + 9.5 * Math.sin(Math.PI * t), P = (t: number, o = 0, y = 0): V3 => ({ x: a.x + (b.x - a.x) * t + uz * o, y: deck(t) + y, z: a.z + (b.z - a.z) * t - ux * o }), N = 48, yaw = Math.atan2(ux, uz), T = [0.3, 0.78], H = 35;
  for (let i = 0; i < N; i++) {
    const p = P(i / N), q = P((i + 1) / N), m = P((i + 0.5) / N), g = s.near(m.x, m.z);
    s.both(m.x, m.z, (e) => { drawBeam(e, beam(p, q, 5.4, -0.5, 0), DEEP, { top: ROAD }); for (const k of [-1, 1]) { drawBeam(e, beam(p, q, 1.2, -0.45, 0.16, k * 6.6), DEEP, { top: WALK }); drawBeam(e, beam(p, q, 0.12, -2.3, -2.05, k * 7.4), RED); drawBeam(e, beam(p, q, 0.14, -0.5, 0.35, k * 7.75), RED); tube(e, { ...P(i / N, k * 7.4), y: p.y - 2.2 }, { ...P((i + 1) / N, k * 7.4), y: q.y - 0.4 }, 0.11, RED, 4); } });
    for (const k of [-1, 1]) { for (const y of [0.8, 1.2]) drawBeam(g, beam(p, q, 0.04, y - 0.04, y + 0.04, k * 7.75), RED); for (let j = 0; j < 4; j++) { const v = P((i + (j + 0.5) / 4) / N, k * 7.75); g.box(v.x, v.y + 0.75, v.z, 0.05, 0.45, 0.05, RED, { yaw }); } drawBeam(g, beam(p, q, 0.09, 0.005, 0.012, k * 5.1), WHITE); hull(s.phys, beam(p, q, 0.12, -0.4, 1.5, k * 7.75)); }
    if (i % 2) drawBeam(g, beam(P((i + 0.1) / N), P((i + 0.75) / N), 0.09, 0.005, 0.012), WHITE);
    hull(s.phys, beam(p, q, 7.8, -0.6, 0)); for (const k of [-1, 1]) hull(s.phys, beam(p, q, 1.2, -0.4, 0.16, k * 6.6));
    if (i % 5 === 2) for (const k of [-1, 1]) { const v = P((i + 0.5) / N, k * 7.5), w = P((i + 0.5) / N, k * 5.9); g.cyl(v.x, v.y, v.z, 0.1, 0.07, 6.4, RED, { seg: 6 }); g.box((v.x + w.x) / 2, v.y + 6.4, (v.z + w.z) / 2, 1, 0.07, 0.09, RED, { yaw }); g.box(w.x, v.y + 6.3, w.z, 0.3, 0.06, 0.3, [255, 240, 208], { yaw, flag: GLOW }); lamps.push({ x: w.x, y: v.y + 6.2, z: w.z }); }
  }
  // Two towers of stepped steel, braced across the road, standing on stone piers.
  for (const t of T) { const m = P(t), g0 = heightAt(m.x, m.z), top = m.y + H; for (const k of [-1, 1]) { const v = P(t, k * 9.4); s.both(v.x, v.z, (g) => { g.box(v.x, (g0 - 3 + m.y - 3) / 2, v.z, 2.4, (m.y - 3 - g0 + 3) / 2, 3.4, STONE, { yaw, taper: 0.88 }); let y = m.y - 3; [[1.25, 1.9, 14], [1.1, 1.6, 12], [0.95, 1.35, 12]].forEach(([hx, hz, h]) => { g.box(v.x, y + h / 2, v.z, hx, h / 2, hz, RED, { yaw }); g.box(v.x, y + h, v.z, hx + 0.14, 0.18, hz + 0.14, DEEP, { yaw }); for (const e of [-1, 1]) g.box(v.x + ux * e * (hz + 0.05), y + h / 2, v.z + uz * e * (hz + 0.05), hx * 0.4, h / 2 - 0.6, 0.08, DEEP, { yaw }); y += h; }); g.box(v.x, top + 0.5, v.z, 1.1, 0.5, 1.6, DEEP, { yaw }); g.ball(v.x, top + 1.5, v.z, 0.45, 0.45, 0.45, [255, 80, 60], { flag: GLOW }); }); s.phys.box(v.x, (g0 + top) / 2, v.z, 1.3, (top - g0) / 2, 1.95, yaw); s.phys.box(v.x, (g0 - 3 + m.y - 3) / 2, v.z, 2.3, Math.max(0.5, (m.y - g0) / 2), 3.2, yaw); }
    s.both(m.x, m.z, (g) => { for (const y of [-3, 9.5, 21, H - 1]) g.box(m.x, m.y + y, m.z, 8.4, y < 0 ? 0.9 : 1.1, 0.8, RED, { yaw }); for (const [lo, hi] of [[10.6, 20], [22, H - 2.2]]) for (const k of [-1, 1]) tube(g, P(t, -8.2 * k, lo), P(t, 8.2 * k, hi), 0.3, RED, 5); }); }
  // Main cables, hangers and a string of lights.
  const [A, B] = T, cable = (t: number) => { if (t < A) { const u = t / A; return lerp(deck(0) + 1, deck(A) + H, u * u * 0.35 + u * 0.65); } if (t > B) { const u = (1 - t) / (1 - B); return lerp(deck(1) + 1, deck(B) + H, u * u * 0.35 + u * 0.65); } const u = (t - A) / (B - A), low = Math.max(deck(A), deck(B)) + 3.4 + 1.2, e = 2 * u - 1; return lerp(low, lerp(deck(A), deck(B), u) + H, e * e); }, C = 60;
  for (const k of [-1, 1]) for (let i = 0; i < C; i++) { const t = i / C, u = (i + 1) / C, p = { ...P(t, k * 8.2), y: cable(t) }, q = { ...P(u, k * 8.2), y: cable(u) }; s.both((p.x + q.x) / 2, (p.z + q.z) / 2, (g) => { tube(g, p, q, 0.24, RED, 6); if (p.y - deck(t) > 1.8) tube(g, { ...p, y: deck(t) }, p, 0.055, DEEP, 4); }); if (i % 2) { const g = s.near(p.x, p.z); g.ball(p.x, p.y + 0.32, p.z, 0.13, 0.13, 0.13, [255, 232, 180], { seg: 6, flag: GLOW }); } }
}
