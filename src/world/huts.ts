import type { Statics } from './statics';
import { placeById } from './layout';
import { heightAt } from './terrain';
import { hex, type RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import { BOARD } from '../gfx/facade';

const WOOD: RGB = [150, 112, 74], DARK: RGB = [58, 50, 46], CREAM: RGB = [250, 243, 226];
/** A hut and some gear at each adventure sport, so they can be found by eye. */
export function buildHuts(s: Statics) {
  for (const [id, main, second] of [['surfshack', '#ff6a3d', '#ffc94d'], ['divecentre', '#1f7fb8', '#ffc94d'], ['jetski', '#e0453a', '#f4f1e8'], ['skydive', '#ff6a3d', '#1d2b4f'], ['paraglide', '#12a5b8', '#ffd36b']] as const) {
    const p = placeById(id), x = p.x, z = p.z - 6.5, y = Math.min(heightAt(x - 3, z), heightAt(x + 3, z), heightAt(x, z - 2)), top = Math.max(heightAt(x - 3, z), heightAt(x + 3, z), heightAt(x, z + 2)) + 0.12, A = hex(main), B = hex(second), g = s.near(x, z), was = g.surf; g.surf = SURF.planks;
    g.box(x, (y + top) / 2 - 0.2, z, 3.6, (top - y) / 2 + 0.3, 2.7, WOOD); g.surf = was; s.phys.box(x, (y + top) / 2 - 0.2, z, 3.6, (top - y) / 2 + 0.3, 2.7);
    s.both(x, z, (q) => { q.box(x, top + 1.25, z - 1.7, 3, 1.25, 0.1, CREAM); for (const k of [-1, 1]) q.box(x + k * 2.95, top + 1.25, z - 0.7, 0.08, 1.25, 1.05, A); for (let i = 0; i < 8; i++) q.box(x - 3.15 + i * 0.9, top + 2.72, z, 0.45, 0.06, 2.6, i % 2 ? CREAM : A, { q: { x: Math.sin(0.06), y: 0, z: 0, w: Math.cos(0.06) } }); q.box(x, top + 3.35, z + 2.2, 2.1, 0.42, 0.07, B); });
    for (const k of [-1, 1]) g.cyl(x + k * 2.9, top, z + 2.1, 0.07, 0.07, 2.6, DARK, { seg: 6 }); g.box(x, top + 0.52, z + 0.35, 2.2, 0.52, 0.3, A); g.box(x, top + 1.08, z + 0.35, 2.35, 0.05, 0.42, WOOD); s.phys.box(x, top + 0.55, z + 0.35, 2.35, 0.58, 0.42); s.phys.box(x, top + 1.3, z - 1.7, 3, 1.3, 0.1); for (const k of [-1, 1]) { s.phys.box(x + k * 2.95, top + 1.25, z - 0.7, 0.08, 1.25, 1.05); g.box(x + k * 1.5, top + 3.35, z + 2.12, 0.05, 0.6, 0.05, DARK); }
    s.board(x, top + 3.35, z + 2.2, 0, 4.1, 0.76, { surfshack: BOARD.surf, divecentre: BOARD.dive, jetski: BOARD.ski, skydive: BOARD.sky, paraglide: BOARD.para }[id]);
    if (id === 'surfshack' || id === 'jetski') { for (let i = 0; i < 5; i++) { const a = x + 4.4 + i * 0.62, h = heightAt(a, z); g.ball(a, h + 1.15, z + 0.2, 0.26, 1.12, 0.05, [A, CREAM, B, hex('#2f9fb0'), CREAM][i], { seg: 12 }); } g.box(x + 5.6, heightAt(x + 5.6, z) + 1.35, z + 0.36, 1.7, 0.05, 0.05, WOOD); for (const k of [0, 3.2]) g.box(x + 4 + k, heightAt(x + 4 + k, z) + 0.7, z + 0.36, 0.05, 0.75, 0.05, WOOD); }
    if (id === 'divecentre') for (let i = 0; i < 6; i++) { const a = x - 2.2 + i * 0.5; g.cyl(a, top, z - 1.2, 0.11, 0.11, 0.62, B, { seg: 10 }); g.ball(a, top + 0.62, z - 1.2, 0.11, 0.09, 0.11, B, { seg: 8 }); g.cyl(a, top + 0.68, z - 1.2, 0.035, 0.035, 0.1, [190, 195, 202], { seg: 6 }); }
    if (id === 'skydive' || id === 'paraglide') { const a = x - 5, h = heightAt(a, z); g.cyl(a, h, z, 0.06, 0.05, 5, [226, 228, 232], { seg: 6 }); for (let i = 0; i < 4; i++) g.cyl(a + 0.1 + i * 0.5, h + 4.8 - i * 0.05, z, 0.34 - i * 0.05, 0.29 - i * 0.05, 0.5, i % 2 ? CREAM : A, { seg: 10, caps: false, q: { x: 0, y: 0, z: Math.sin(-0.82), w: Math.cos(-0.82) } }); for (let i = 0; i < 3; i++) g.box(x - 1.6 + i * 1.6, top + 0.3, z - 1.2, 0.3, 0.3, 0.24, i % 2 ? B : A); }
  }
}
