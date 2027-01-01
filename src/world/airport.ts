import type { Statics } from './statics';
import type { RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import { RUNWAY } from './layout';

const Y = 7, STEEL: RGB = [150, 156, 162], DARK: RGB = [52, 58, 66], WHITE: RGB = [244, 246, 246], RED: RGB = [214, 58, 50], BLUE: RGB = [34, 86, 148], YELLOW: RGB = [246, 196, 48];
/** The one way in by road, on the town side. */
export const ENTRY = { x: -498, z: 160, half: 12 };
/** The line of the fence, from one side of the entrance right round to the other. */
export const FENCE: [number, number][] = [[-498, 148], [-498, -138], [-562, -204], [-772, -204], [-772, 508], [-498, 508], [-498, 172]];
/** A wire fence with leaning tops and warning signs, the entrance with its booth, and lights, signs and a windsock by the runway. */
export function buildAirport(s: Statics) {
  for (let i = 1; i < FENCE.length; i++) {
    const [ax, az] = FENCE[i - 1], [bx, bz] = FENCE[i], L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 6), yaw = Math.atan2(bx - ax, bz - az), ox = Math.cos(yaw), oz = -Math.sin(yaw);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, h = L / n / 2, g = s.near(x, z), px = ax + ((bx - ax) * k) / n, pz = az + ((bz - az) * k) / n; s.phys.box(x, Y + 1.4, z, 0.07, 1.5, h, yaw);
      s.both(x, z, (q) => { q.surf = SURF.smooth; q.cyl(px, Y - 0.2, pz, 0.055, 0.045, 2.85, STEEL, { seg: 6 }); q.box(x, Y + 2.5, z, 0.03, 0.03, h, STEEL, { yaw }); q.surf = 0; }); g.surf = SURF.smooth; g.box(x, Y + 0.12, z, 0.02, 0.02, h, STEEL, { yaw }); /* the mesh: wires up and down and across */ for (let w = 1; w < 7; w++) g.box(x, Y + 0.12 + w * 0.34, z, 0.006, 0.007, h, STEEL, { yaw }); const m = 16; for (let w = 0; w < m; w++) { const u = ((w + 0.5) / m) * 2 - 1, c = x + Math.sin(yaw) * h * u, d = z + Math.cos(yaw) * h * u; g.box(c, Y + 1.3, d, 0.006, 1.2, 0.006, STEEL); } for (const w of [0.12, 0.26, 0.4]) g.box(x + ox * w * 0.8, Y + 2.5 + w, z + oz * w * 0.8, 0.008, 0.008, h, DARK, { yaw }); g.surf = 0;
      if (k % 5 === 2) { g.box(x, Y + 1.55, z, 0.035, 0.34, 0.5, YELLOW, { yaw }); g.box(x, Y + 1.72, z, 0.042, 0.06, 0.4, DARK, { yaw }); g.box(x, Y + 1.5, z, 0.042, 0.035, 0.34, RED, { yaw }); g.box(x, Y + 1.36, z, 0.042, 0.03, 0.4, DARK, { yaw }); } }
  }
  /* entrance: pillars, a name board over the road, a booth between the lanes */ const E = ENTRY; for (const k of [-1, 1]) s.solid(E.x, Y + 2.9, E.z + k * (E.half - 0.5), 0.5, 2.9, 0.5, WHITE); s.both(E.x, E.z, (g) => { g.box(E.x, Y + 6.1, E.z, 0.35, 0.55, E.half, BLUE); for (const q of [-1, 1]) { g.box(E.x + q * 0.37, Y + 6.1, E.z, 0.02, 0.06, E.half - 1, WHITE); /* a plane on the board */ for (const e of [-6, 6]) { const X = E.x + q * 0.4; g.box(X, Y + 6.1, E.z + e, 0.02, 0.09, 0.95, WHITE); g.box(X, Y + 6.1, E.z + e, 0.02, 0.36, 0.14, WHITE); g.box(X, Y + 6.1, E.z + e - 0.8, 0.02, 0.19, 0.09, WHITE); } } });
  s.solid(E.x - 1.5, Y + 1.3, E.z, 1.3, 1.3, 1, WHITE); { const g = s.near(E.x, E.z); g.box(E.x - 1.5, Y + 1.6, E.z, 1.34, 0.5, 1.04, [88, 128, 148], { flag: 254 }); g.box(E.x - 1.5, Y + 2.7, E.z, 1.7, 0.1, 1.4, BLUE); g.box(E.x, Y + 0.12, E.z, 4, 0.12, 1.3, [196, 196, 192]); for (const k of [-1, 1]) { g.box(E.x + 1.6, Y + 0.55, E.z + k * 1.05, 0.16, 0.55, 0.16, YELLOW); } }
  /* runway: threshold lights, distance boards, glide-path lights and a windsock */ const R = RUNWAY; for (const [z, c] of [[R.z0 - 1, [90, 230, 120]], [R.z1 + 1, [90, 230, 120]], [R.z0 + 3, RED], [R.z1 - 3, RED]] as [number, RGB][]) for (let i = -6; i <= 6; i++) s.near(R.x, z).box(R.x + i * 3.2, Y + 0.14, z, 0.14, 0.12, 0.14, c, { flag: 252 });
  for (let i = 0; i < 4; i++) { const x = R.x - R.w / 2 - 9 - i * 3, z = 398; s.solid(x, Y + 0.4, z, 0.6, 0.35, 0.35, DARK); s.near(x, z).box(x, Y + 0.45, z + 0.37, 0.42, 0.18, 0.02, i < 2 ? RED : WHITE, { flag: 252 }); } for (const z of [-90, 60, 210, 360]) { const x = R.x + R.w / 2 + 6; s.solid(x, Y + 0.75, z, 0.12, 0.5, 1.2, DARK); s.near(x, z).box(x - 0.13, Y + 0.8, z, 0.02, 0.3, 0.9, YELLOW); }
  { const x = -668, z = 20, g = s.near(x, z); s.phys.cylinder(x, Y + 3, z, 3, 0.1); s.both(x, z, (q) => q.cyl(x, Y, z, 0.09, 0.06, 6.4, WHITE, { seg: 7 })); for (let i = 0; i < 5; i++) { const c = Math.cos(-1.35 - i * 0.05), n = Math.sin(-1.35 - i * 0.05); g.cyl(x + 0.15 + i * 0.72, Y + 6.2 - i * 0.12, z, 0.42 - i * 0.055, 0.365 - i * 0.055, 0.74, i % 2 ? WHITE : [240, 104, 42], { seg: 10, caps: false, q: { x: 0, y: 0, z: Math.sin(Math.atan2(n, c) / 2), w: Math.cos(Math.atan2(n, c) / 2) } }); } }
}

/** The tower, helicopter pads, radar and the lights along the runway. */
export function airside(s: Statics) {
  const A = 7, GREY: RGB = [120, 122, 134], DARK: RGB = [66, 68, 78];
  s.both(-540, 120, (g) => { g.cyl(-540, A, 120, 3.4, 2.6, 24, WHITE, { seg: 10 }); g.cyl(-540, A + 24, 120, 3, 5.4, 2, GREY, { seg: 10 }); g.cyl(-540, A + 26, 120, 5.2, 5.6, 3.4, [110, 170, 230], { seg: 10, flag: 254 }); g.cyl(-540, A + 29.4, 120, 6, 5, 0.9, RED, { seg: 10 }); g.cyl(-540, A + 30, 120, 0.15, 0.05, 7, DARK); }); s.phys.cylinder(-540, A + 12, 120, 12, 3.4);
  for (const [x, z] of [[-590, -80], [-590, 330]]) s.both(x, z, (g) => { g.cyl(x, A + 0.05, z, 11, 11, 0.06, [104, 106, 116], { seg: 24 }); g.box(x - 2.4, A + 0.14, z, 0.5, 0.02, 4, WHITE); g.box(x + 2.4, A + 0.14, z, 0.5, 0.02, 4, WHITE); g.box(x, A + 0.14, z, 2.4, 0.02, 0.5, WHITE); });
  s.model('racing/radarEquipment', { x: -500, y: A, z: 330, s: 9 }, { far: 'none', collide: true });
  for (let z = RUNWAY.z0; z <= RUNWAY.z1; z += 34) for (const k of [-1, 1]) { const x = RUNWAY.x + k * (RUNWAY.w / 2 + 1.5); s.near(x, z).box(x, A + 0.2, z, 0.18, 0.2, 0.18, [255, 226, 140], { flag: 254 }); }
}
