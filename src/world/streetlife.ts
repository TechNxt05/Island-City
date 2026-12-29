import type { RGB } from '../gfx/geo';
import type { Statics } from './statics';
import { ATMS, PARTY, PLACES } from './layout';
import { heightAt } from './terrain';
import { SLAB } from './city';
import { GANGS } from '../game/underworld';

const INK: RGB = [34, 38, 48];
const NEON: Record<string, RGB> = { bank: [120, 200, 255], jewel: [150, 230, 255], store1: [110, 220, 140], store2: [110, 220, 140], store3: [110, 220, 140], club: [255, 80, 190], casino: [255, 200, 80], bar: [255, 140, 70], hotel: [140, 210, 230], office: [150, 190, 255], mall: [255, 150, 120], gym: [255, 160, 60], estate: [230, 230, 240], chop: [255, 90, 70] };
/** Cash machines, lit kerbside signs, gang corners and the beach party stage. */
export function buildStreetLife(s: Statics) {
  for (const a of ATMS) { const y = heightAt(a.x, a.z) + SLAB, c = Math.cos(a.yaw), n = Math.sin(a.yaw), g = s.near(a.x, a.z); s.solid(a.x, y + 0.95, a.z, 0.38, 0.95, 0.38, [46, 92, 150]); g.box(a.x + n * 0.39, y + 1.35, a.z + c * 0.39, Math.abs(c) * 0.24 + 0.02, 0.17, Math.abs(n) * 0.24 + 0.02, [150, 225, 255], { flag: 254 }); g.box(a.x, y + 2.05, a.z, 0.42, 0.14, 0.42, [90, 190, 255], { flag: 254 }); }
  for (const p of PLACES) { const col = NEON[p.id]; if (!col) continue; const side = Math.abs(p.yaw) > 1 && Math.abs(p.yaw) < 2, x = p.x + (side ? 0 : 3.2), z = p.z + (side ? 3.2 : 0), y = heightAt(x, z) + SLAB, g = s.near(x, z); g.cyl(x, y, z, 0.09, 0.07, 3.4, INK, { seg: 6 }); s.both(x, z, (q) => q.box(x, y + 3.5, z, side ? 0.12 : 0.85, 0.42, side ? 0.85 : 0.12, INK)); s.both(x, z, (q) => q.box(x, y + 3.5, z, side ? 0.14 : 0.72, 0.3, side ? 0.72 : 0.14, col, { flag: 254 })); s.phys.cylinder(x, y + 1.7, z, 1.7, 0.12); }
  for (const g of Object.values(GANGS)) { const base = heightAt(g.x, g.z), y = base > 3.5 && g.along === 'z' ? base + SLAB : base, q = s.near(g.x, g.z), dx = g.along === 'z' ? 1.6 : 0, dz = g.along === 'z' ? 0 : 1.8, c = [1, 3, 5].map((i) => parseInt(g.color.slice(i, i + 2), 16)) as unknown as RGB; q.cyl(g.x + dx, y, g.z + dz, 0.36, 0.36, 0.9, [90, 70, 60], { seg: 10 }); q.cyl(g.x + dx, y + 0.86, g.z + dz, 0.3, 0.1, 0.35, [255, 150, 50], { seg: 8 }); s.phys.cylinder(g.x + dx, y + 0.5, g.z + dz, 0.5, 0.36); const a = g.along === 'z' ? { x: g.x + 1.2, z: g.z + 5 } : { x: g.x + 5, z: g.z + 1.4 }; q.cyl(a.x, y, a.z, 0.06, 0.05, 3.6, INK, { seg: 6 }); q.box(a.x, y + 3, a.z, g.along === 'z' ? 0.03 : 0.7, 0.45, g.along === 'z' ? 0.7 : 0.03, c); }
  const { x, z } = PARTY, y = heightAt(x, z), g = s.near(x, z); s.both(x, z + 9, (q) => q.box(x, y + 0.2, z + 9, 5, 0.45, 2.2, [120, 86, 58])); s.phys.box(x, y + 0.2, z + 9, 5, 0.45, 2.2); g.box(x, y + 1.15, z + 8.4, 1.4, 0.5, 0.45, INK); for (const k of [-4, 4]) { g.box(x + k, y + 1.7, z + 9, 0.7, 1.1, 0.6, [26, 26, 32]); g.box(x + k, y + 3.2, z + 9, 0.1, 0.8, 0.1, INK); } for (let k = -5; k <= 5; k++) g.box(x + k * 1.1, y + 4 - (25 - k * k) * 0.02, z + 9, 0.08, 0.08, 0.08, k % 2 ? [255, 190, 90] : [255, 110, 170], { flag: 254 });
}
