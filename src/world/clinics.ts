import type { Statics } from './statics';
import { SURF } from '../gfx/surface';
import { BOARD } from '../gfx/facade';
import type { RGB } from '../gfx/geo';
import { GLASS, Kit } from '../resort/kit';
import { heightAt } from './terrain';
import { CLINICS } from './clinicPlan';

const GREEN: RGB = [40, 158, 104], WHITE: RGB = [240, 243, 243];
/** The colours each island builds in: walls, band, roof. */
const LOOK: Record<string, [RGB, RGB, RGB]> = { mer: [[236, 226, 206], [92, 124, 150], [172, 96, 72]], qad: [[228, 190, 140], [176, 112, 70], [206, 156, 104]], syl: [[226, 214, 190], [122, 84, 54], [86, 98, 74]], lan: [[232, 178, 142], [188, 104, 74], [214, 190, 160]], mir: [[228, 214, 186], [172, 142, 98], [150, 96, 70]], hal: [[240, 232, 236], [150, 110, 190], [112, 96, 160]], vey: [[238, 242, 246], [110, 84, 66], [222, 230, 240]], dino: [[222, 224, 210], [92, 118, 84], [84, 92, 86]] };
/** The small hospital of an island: one storey on a plinth, glass doors under a canopy, and a green cross. */
export function buildClinic(s: Statics, id: string) {
  const c = CLINICS.find((q) => q.id === id)!, [wall, band, roof] = LOOK[id], o = new Kit(s, c.x, 0, c.z, c.yaw); let hi = -99, lo = 99; for (const a of [-7, 0, 7]) for (const e of [-6, 0, 6]) { const p = o.at(a, 0, e), h = heightAt(p.x, p.z); hi = Math.max(hi, h); lo = Math.min(lo, h); } const k = new Kit(s, c.x, hi + 0.08, c.z, c.yaw), deep = (hi - lo + 1.4) / 2;
  k.box(0, -deep, 0, 7.5, deep, 6.4, [150, 148, 142], { solid: true, surf: SURF.rock }); k.box(0, 2, 0, 7, 2, 5.6, wall, { solid: true, surf: SURF.wall }); k.box(0, 0.35, 0, 7.06, 0.35, 5.66, band, { surf: SURF.wall }); k.box(0, 3.72, 0, 7.05, 0.16, 5.65, GREEN); k.box(0, 4.15, 0, 7.5, 0.18, 6.1, roof, { solid: true }); k.box(0, 4.6, -0.4, 4.6, 0.32, 3.6, roof); k.box(3.4, 4.9, -2.6, 0.7, 0.55, 0.7, [150, 156, 162], { fine: true });
  /* glass doors under a canopy on two posts */ k.box(0, 1.35, 5.62, 1.3, 1.35, 0.05, [96, 150, 190], { flag: GLASS }); k.box(0, 3.05, 6.9, 2.5, 0.12, 1.4, WHITE); k.box(0, 3.05, 8.32, 2.54, 0.17, 0.05, GREEN); for (const a of [-2.25, 2.25]) k.cyl(a, -0.6, 8, 0.07, 0.07, 3.6, [200, 204, 208], { surf: SURF.chrome });
  for (const a of [-4.7, 4.7]) { k.box(a, 2.05, 5.62, 1.45, 0.85, 0.05, [110, 160, 196], { flag: GLASS }); k.box(a, 1.12, 5.68, 1.6, 0.07, 0.12, WHITE, { fine: true }); k.box(a, 2.05, 5.66, 0.04, 0.85, 0.04, WHITE, { fine: true }); k.box(a, 0.28, 6.1, 1.5, 0.28, 0.32, band, { fine: true }); for (let i = -2; i <= 2; i++) k.ball(a + i * 0.56, 0.72, 6.1, 0.3, 0.26, 0.28, i % 2 ? [74, 138, 62] : [226, 120, 148], { fine: true }); }
  for (const e of [-3, 0, 3]) for (const q of [-1, 1]) k.box(q * 7.02, 2.05, e, 0.05, 0.8, 0.9, [110, 160, 196], { flag: GLASS });
  /* the cross stands on the roof, and the name over the doors */ k.box(0, 6.2, 4.6, 0.42, 1.35, 0.16, GREEN); k.box(0, 6.2, 4.6, 1.35, 0.42, 0.155, GREEN); k.box(0, 4.6, 4.6, 0.1, 0.4, 0.1, [180, 184, 188]); { const p = k.at(0, 3.72, 5.74); s.board(p.x, p.y, p.z, c.yaw, 5, 0.44, BOARD.hospital); }
  /* a ramp down to the ground in front */ const f = k.at(0, 0, 10), y = heightAt(f.x, f.z) - k.y; k.box(0, -0.35, 7.3, 2.6, 0.35, 1, [176, 174, 168], { solid: true }); if (y < -0.1) k.steps([0, y - 0.02, 8.3 + Math.min(4, -y * 2.4)], [0, 0, 8.2], 2.6, [176, 174, 168]);
}
