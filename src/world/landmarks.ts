import { hex, type RGB } from '../gfx/geo';
import { rng, yawQuat, type V3 } from '../core/math';
import { CIRCUIT_WIDTH, DECKS, JUMPS, ISLET, NODES, RUNWAY, WRECK } from './layout';
import { circuitLine } from './roads';
import { heightAt } from './terrain';
import { lamps, stack } from './city';
import type { Statics } from './statics';

const WHITE: RGB = [240, 241, 245], GREY: RGB = [120, 122, 134], DARK: RGB = [66, 68, 78], RED: RGB = [214, 66, 58], BLUE: RGB = [70, 120, 200];
const tilt = (rx: number, rz: number) => { const l = Math.hypot(1, rx, rz); return { x: rx / l, y: 0, z: rz / l, w: 1 / l }; };

function hangar(s: Statics, x: number, z: number, y: number, col: RGB) {
  // Open toward the runway (-x).
  const L = 16, W = 15, H = 9;
  s.solid(x + L, y + H / 2, z, 0.4, H / 2, W, WHITE); for (const k of [-1, 1]) s.solid(x, y + H / 2, z + k * W, L, H / 2, 0.4, WHITE);
  s.solid(x, y + H + 0.4, z, L + 0.6, 0.4, W + 0.6, col, { top: col }); s.both(x, z, (g) => { g.box(x, y + H + 1.5, z, L, 0.9, W * 0.6, col); g.box(x, y + H + 2.8, z, L, 0.6, W * 0.3, col); });
}

export function buildLandmarks(s: Statics) {
  const r = rng(9);
  // Airport: terminal, tower, hangars.
  const A = 7;
  s.solid(-545, A + 5, 215, 14, 5, 38, WHITE, { top: GREY }); s.solid(-545, A + 10.4, 215, 15, 0.5, 39, BLUE, { collide: false });
  for (let k = -8; k <= 8; k++) for (const x of [-559.1, -530.9]) s.near(x, 215).box(x, A + 4.5, 215 + k * 4.4, 0.12, 2.8, 1.7, [120, 180, 238], { flag: 254 });
  s.both(-540, 120, (g) => { g.cyl(-540, A, 120, 3.4, 2.6, 24, WHITE, { seg: 10 }); g.cyl(-540, A + 24, 120, 3, 5.4, 2, GREY, { seg: 10 }); g.cyl(-540, A + 26, 120, 5.2, 5.6, 3.4, [110, 170, 230], { seg: 10, flag: 254 }); g.cyl(-540, A + 29.4, 120, 6, 5, 0.9, RED, { seg: 10 }); g.cyl(-540, A + 30, 120, 0.15, 0.05, 7, DARK); }); s.phys.cylinder(-540, A + 12, 120, 12, 3.4);
  hangar(s, -545, 40, A, BLUE); hangar(s, -545, 2, A, RED); hangar(s, -545, -36, A, [92, 170, 120]);
  for (const [x, z] of [[-590, -80], [-590, 330]]) s.both(x, z, (g) => { g.cyl(x, A + 0.05, z, 11, 11, 0.06, [104, 106, 116], { seg: 24 }); g.box(x - 2.4, A + 0.14, z, 0.5, 0.02, 4, WHITE); g.box(x + 2.4, A + 0.14, z, 0.5, 0.02, 4, WHITE); g.box(x, A + 0.14, z, 2.4, 0.02, 0.5, WHITE); });
  s.model('racing/radarEquipment', { x: -500, y: A, z: 330, s: 9 }, { far: 'none', collide: true });
  for (let z = RUNWAY.z0; z <= RUNWAY.z1; z += 34) for (const k of [-1, 1]) { const x = RUNWAY.x + k * (RUNWAY.w / 2 + 1.5); s.near(x, z).box(x, A + 0.2, z, 0.18, 0.2, 0.18, [255, 226, 140], { flag: 254 }); }

  circuit(s);

  // Decks over the water.
  for (const d of DECKS) {
    const top: RGB = d.wood ? [176, 132, 88] : [150, 151, 158], side: RGB = d.wood ? [120, 86, 56] : [112, 113, 122];
    s.phys.box(d.x, d.y - 0.5, d.z, d.hx, 0.5, d.hz);
    const nx = Math.max(1, Math.round(d.hx / 30)), nz = Math.max(1, Math.round(d.hz / 30));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const hx = d.hx / nx, hz = d.hz / nz, x = d.x - d.hx + hx * (2 * i + 1), z = d.z - d.hz + hz * (2 * j + 1); s.both(x, z, (g) => g.box(x, d.y - 0.5, z, hx, 0.5, hz, side, { top })); }
    const stepX = d.hx > d.hz ? 12 : d.hx * 1.7, stepZ = d.hx > d.hz ? d.hz * 1.7 : 12;
    for (let x = d.x - d.hx + 0.6; x <= d.x + d.hx; x += stepX) for (let z = d.z - d.hz + 0.6; z <= d.z + d.hz; z += stepZ) { const g = heightAt(x, z); if (g < d.y - 1) s.near(x, z).cyl(x, g, z, 0.45, 0.45, d.y - g - 0.8, side, { seg: 6 }); }
  }
  for (const [x, z] of [[850, 318], [900, 318], [950, 318], [860, 342], [920, 342]]) stack(s, x, z, 4, r);
  for (const x of [880, 965]) crane(s, x, 330, 4);
  s.model('water/ship-cargo-a', { x: 905, y: -1.4, z: 375, yaw: Math.PI / 2, s: 7 }, { far: 'same', collide: true }); s.model('water/ship-cargo-b', { x: 1058, y: -1.4, z: 280, s: 7 }, { far: 'same', collide: true });
  s.model('water/ship-ocean-liner-small', { x: 330, y: -1.8, z: 1040, yaw: 0.5, s: 6 }, { far: 'same', collide: true });
  s.model('water/boat-house-a', { x: -240, y: 0.2, z: 905, s: 3 }, { far: 'same', collide: true }); s.model('water/boat-house-d', { x: -262, y: 0.2, z: 905, s: 3 }, { far: 'same', collide: true });
  for (const [n, x, z, w] of [['boat-sail-a', -232, 938, 0], ['boat-sail-b', -222, 938, 0], ['boat-fishing-small', -178, 938, 0], ['boat-tug-a', -166, 960, 3]] as const) s.model('water/' + n, { x, y: -0.3, z, yaw: w, s: 2.4 }, { far: 'same', collide: true });

  beach(s, r);

  // Summit mast and viewpoint.
  const p = NODES.summit, y = heightAt(p.x, p.z);
  s.both(p.x, p.z, (g) => { for (let k = 0; k < 5; k++) g.cyl(p.x - 14, y + k * 8 - 1, p.z - 6, 1.4 - k * 0.25, 1.15 - k * 0.25, 8, k % 2 ? WHITE : RED, { seg: 5 }); g.ball(p.x - 14, y + 26, p.z - 5, 1.6, 1.6, 0.6, WHITE); }); s.phys.cylinder(p.x - 14, y + 5, p.z - 6, 6, 1.4);
  s.model('nature/sign', { x: p.x + 5, y, z: p.z + 5, s: 5 }, { far: 'none' });
  // Forest camp.
  const cx = -640, cz = -420, cy = heightAt(cx, cz); s.model('nature/campfire_logs', { x: cx, y: cy, z: cz, s: 4 }, { far: 'none' });
  for (const [a, n] of [[0, 'tent_detailedOpen'], [2.1, 'tent_smallOpen'], [4.2, 'tent_detailedClosed']] as const) { const x = cx + Math.cos(a) * 9, z = cz + Math.sin(a) * 9; s.model('nature/' + n, { x, y: heightAt(x, z), z, yaw: Math.atan2(cx - x, cz - z), s: 5 }, { far: 'none', collide: true }); }
  // Lighthouse islet.
  const ly = heightAt(ISLET.x, ISLET.z) - 0.6;
  s.both(ISLET.x, ISLET.z, (g) => { for (let k = 0; k < 5; k++) g.cyl(ISLET.x, ly + k * 6, ISLET.z, 4.4 - k * 0.45, 3.95 - k * 0.45, 6, k % 2 ? RED : WHITE, { seg: 12 }); g.cyl(ISLET.x, ly + 30, ISLET.z, 3.2, 3.2, 0.6, DARK, { seg: 12 }); g.cyl(ISLET.x, ly + 30.6, ISLET.z, 1.9, 1.9, 3, [150, 190, 240], { seg: 10, flag: 254 }); g.cyl(ISLET.x, ly + 33.6, ISLET.z, 2.6, 0.2, 2, RED, { seg: 12 }); }); s.phys.cylinder(ISLET.x, ly + 15, ISLET.z, 15, 4.2);
  // Shipwreck and ruins on the sea floor.
  const wy = heightAt(WRECK.x, WRECK.z); s.model('water/ship-small-ghost', { x: WRECK.x, y: wy - 1, z: WRECK.z, q: { ...tilt(0.12, 0.3) }, s: 3.4 }, { far: 'same', tint: [150, 170, 160] });
  s.phys.box(WRECK.x, wy + 3, WRECK.z, 6, 4, 16);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28, x = 700 + Math.cos(a) * 22, z = 1050 + Math.sin(a) * 22; s.model(i % 3 ? 'nature/statue_columnDamaged' : 'nature/statue_obelisk', { x, y: heightAt(x, z) - 0.5, z, yaw: a, s: 7 }, { far: 'none', collide: true }); }
  // Farm windmills and billboards.
  for (const [x, z] of [[-420, 560], [405, 430], [420, 660], [-560, 620]]) s.model('ind/windmill', { x, y: heightAt(x, z) - 0.3, z, yaw: 0.6, s: 8 }, { far: 'same', collide: true });
  for (const [x, z, w] of [[-395, 180, 1.57], [352, 146, -1.57], [310, -300, 0], [-100, 520, 0.4], [-485, 380, 1.4]]) s.model('racing/billboard', { x, y: heightAt(x, z) - 0.2, z, yaw: w, s: 9 }, { far: 'same', collide: true });
}

function crane(s: Statics, x: number, z: number, y: number) {
  const C: RGB = [236, 170, 58]; for (const a of [-7, 7]) for (const b of [-12, 12]) s.solid(x + a, y + 13, z + b, 0.6, 13, 0.6, C);
  s.both(x, z, (g) => { for (const a of [-7, 7]) g.box(x + a, y + 26, z, 0.7, 0.8, 13, C); g.box(x, y + 27.5, z + 14, 1.4, 1, 32, C); g.box(x, y + 24, z + 6, 2, 1.6, 2, DARK); g.cyl(x, y + 12, z + 32, 0.1, 0.1, 15, DARK, { seg: 4 }); g.box(x, y + 11.5, z + 32, 1.4, 0.4, 3, DARK); });
}

function circuit(s: Statics) {
  const n = circuitLine.length, y = 8, half = CIRCUIT_WIDTH / 2, dir = (i: number): V3 => { const a = circuitLine[(i + n - 1) % n], b = circuitLine[(i + 1) % n], L = Math.hypot(b.x - a.x, b.z - a.z); return { x: (b.x - a.x) / L, y: 0, z: (b.z - a.z) / L }; };
  for (let i = 0; i < n; i++) {
    const p = circuitLine[i], q = circuitLine[(i + 1) % n], d = dir(i), e = dir(i + 1), turn = Math.abs(d.x * e.z - d.z * e.x), g = s.near(p.x, p.z);
    for (const k of [-1, 1]) {
      const at = (o: number, c: V3, f: V3) => ({ x: c.x - f.z * o * k, z: c.z + f.x * o * k });
      if (turn > 0.05) for (let m = 0; m < 3; m++) { // kerbs on corners
        const l = (t: number) => ({ x: p.x + (q.x - p.x) * t, y: 0, z: p.z + (q.z - p.z) * t }), a = at(half, l(m / 3), d), b = at(half + 1.2, l(m / 3), d), c = at(half + 1.2, l((m + 1) / 3), e), f = at(half, l((m + 1) / 3), e), Y = y + 0.09, col = (i * 3 + m) % 2 ? WHITE : RED, v = (w: { x: number; z: number }) => ({ x: w.x, y: Y, z: w.z });
        if (k > 0) g.quad(v(a), v(b), v(c), v(f), col); else g.quad(v(f), v(c), v(b), v(a), col);
      }
      // Tyre walls, left open beside the pits and wherever the track folds back.
      const o = half + 6.5, m = at(o, { x: (p.x + q.x) / 2, y: 0, z: (p.z + q.z) / 2 }, d); if (m.z > -92) continue;
      let near = Infinity; for (const c of circuitLine) near = Math.min(near, Math.hypot(c.x - m.x, c.z - m.z)); if (near < o - 0.8) continue;
      const L = Math.hypot(q.x - p.x, q.z - p.z) / 2 + 0.5, yaw = Math.atan2(d.x, d.z); s.solid(m.x, y + 0.5, m.z, 0.4, 0.5, L, i % 2 ? WHITE : RED, { yaw });
    }
  }
  // Main straight runs east along z ≈ -98. Paddock to the south, stands in the infield.
  for (let k = 0; k < 7; k++) s.model('racing/pitsGarage', { x: 560 + k * 12, y, z: -50, yaw: 0, s: 12 }, { collide: true }); for (const x of [584, 608]) s.model('racing/pitsOffice', { x, y: y - 3.6, z: -50, yaw: 0, s: 12 }, { far: 'same' });
  for (let k = 0; k < 6; k++) s.model('racing/grandStandCovered', { x: 566 + k * 13, y, z: -126, yaw: Math.PI, s: 13 }, { collide: true, farColor: BLUE });
  s.solid(640, y + 0.5, -85.5, 110, 0.5, 0.3, WHITE);
  const gx = 610; for (const z of [-86.5, -108]) s.solid(gx, y + 4, z, 0.4, 4, 0.4, DARK); s.both(gx, -97, (g) => { g.box(gx, y + 8, -97, 0.6, 1, 11.2, RED); g.box(gx - 0.65, y + 8, -97, 0.06, 0.7, 9, WHITE); });
  for (let a = 0; a < 2; a++) for (let b = 0; b < 15; b++) s.near(gx, -97).box(gx - 0.5 + a, y + 0.1, -104 + b, 0.5, 0.01, 0.5, (a + b) % 2 ? WHITE : [30, 30, 34]);
  for (let k = 0; k < 6; k++) s.near(gx, -97).box(gx - 9 - k * 8, y + 0.1, -97 + (k % 2 ? 3 : -3), 0.15, 0.01, 1.5, WHITE);
  for (const [x, z] of [[600, -400], [720, -420], [470, -180]]) s.model('racing/tentLong', { x, y, z, s: 6 }, { far: 'none', collide: true });
  for (let k = 0; k < 10; k++) { const x = 480 + k * 34; s.near(x, -84).cyl(x, y, -84.4, 0.16, 0.12, 11, DARK, { seg: 6 }); s.near(x, -84).box(x, y + 11, -85.4, 1.4, 0.5, 0.3, [255, 250, 226]); lamps.push({ x, y: y + 11, z: -90 }); }
}

function beach(s: Statics, r: () => number) {
  for (let i = 0; i < 42; i++) {
    const x = -330 + i * 15 + r() * 6, z = 745 + r() * 40, y = heightAt(x, z); if (Math.abs(x - 180) < 14 || Math.abs(x + 200) < 10 || y < 0.9) continue;
    s.model(i % 2 ? 'com/detail-parasol-a' : 'com/detail-parasol-b', { x, y, z, s: 6 }, { far: 'none', tint: hex(['#ffffff', '#ffb0b0', '#b0d8ff', '#fff0a8'][i % 4]) });
    s.near(x, z).box(x + 1.6, y + 0.3, z, 0.4, 0.06, 1, i % 3 ? WHITE : BLUE, { q: yawQuat(r()) });
  }
  // Resort hotel and pool.
  const hx = -60, hz = 694, y = heightAt(hx, hz) - 0.4; s.solid(hx, y + 9, hz, 34, 9, 8, [250, 232, 204], { top: GREY }); s.solid(hx, y + 21, hz, 20, 3, 8, [250, 232, 204], { top: GREY });
  for (let f = 0; f < 5; f++) for (let k = -7; k <= 7; k++) for (const d of [-8.1, 8.1]) s.near(hx, hz).box(hx + k * 4.4, y + 2.4 + f * 3.4, hz + d, 1.3, 1, 0.12, [118, 184, 236], { flag: 254 });
  const py = heightAt(hx, hz + 24) + 0.25; s.both(hx, hz + 24, (g) => { g.box(hx, py - 0.4, hz + 24, 15, 0.5, 8, [232, 226, 212]); g.box(hx, py + 0.12, hz + 24, 12, 0.03, 5.5, [92, 196, 220]); }); s.phys.box(hx, py - 0.4, hz + 24, 15, 0.5, 8);
  // Pier stalls. The big wheel turns, so it is built separately.
  for (const [x, z, c] of [[160, 975, RED], [160, 995, BLUE], [200, 972, [240, 190, 70]], [200, 1000, [110, 190, 120]]] as [number, number, RGB][]) { s.solid(x, 4.9, z, 3, 1.5, 3, WHITE); s.both(x, z, (g) => g.cyl(x, 6.4, z, 4.4, 0.2, 2.4, c, { seg: 8 })); }
  for (let z = 775; z < 965; z += 24) for (const k of [-1, 1]) { const x = 180 + k * 8.4; s.near(x, z).cyl(x, 3.4, z, 0.1, 0.08, 4, DARK, { seg: 5 }); s.near(x, z).ball(x, 7.5, z, 0.32, 0.32, 0.32, [255, 238, 190], { seg: 6, flag: 254 }); lamps.push({ x, y: 7.4, z }); }
for (const j of JUMPS) s.ramp(j.x, heightAt(j.x - Math.sin(j.yaw) * 7, j.z - Math.cos(j.yaw) * 7) + 0.05, j.z, j.yaw);
}
