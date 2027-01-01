import type { RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import type { Statics } from '../world/statics';
import { GLOW, Kit } from '../resort/kit';
import type { Extra } from '../resort/crowd';
import type { Seat } from './ferry';

/** Where the cabin of the airliner really stands. The nose points to +z and the wheels would touch the ground at height 0. */
export const JET = { x: 6976, y: 0, z: 6464, yaw: 0 }, FLOOR = 2.5;
const W: RGB = [246, 247, 248], CREAM: RGB = [232, 230, 224], NAVY: RGB = [34, 62, 108], AQUA: RGB = [62, 178, 190], GREY: RGB = [148, 154, 162], DARK: RGB = [44, 48, 56], WARM: RGB = [255, 232, 196];
const ROWS = Array.from({ length: 13 }, (_, i) => 7 - i * 1), MID = 3.55, R = 1.78, BACK = -6.6, FRONT = 9.9;
export const JET_SEATS: Seat[] = ROWS.flatMap((e) => [-1.2, -0.72, 0.72, 1.2].map((a) => ({ a, y: FLOOR, e, yaw: 0, text: Math.abs(a) > 1 ? 'Sit by the window' : 'Sit on the aisle' })));
/** The seat a traveller is shown to: by a window on the left, ahead of the wing. */
export const JET_PLACE = JET_SEATS.findIndex((q) => q.a > 1 && q.e === 6);
/** Angles of the wall panels from the level of the middle upwards. The second strip holds the windows. */
const ARC = [-0.63, -0.12, 0.29, 0.72, 1.15, Math.PI / 2];

/** The inside of the airliner. Its outside is drawn by `liner` in world/liner.ts. */
export function* buildJet(s: Statics): Generator<null> {
  const k = new Kit(s, JET.x, 0, JET.z), P = (q: number, a: number, e: number): [number, number, number] => [q * Math.cos(a) * R, MID + Math.sin(a) * R, e];
  const pane = (q: number, a0: number, a1: number, e0: number, e1: number, col: RGB) => { const p = [P(q, a0, e1), P(q, a1, e1), P(q, a1, e0), P(q, a0, e0)]; k.quad(q > 0 ? p : [p[1], p[0], p[3], p[2]], col, { surf: SURF.smooth }); };
  for (const q of [-1, 1]) {
    for (let i = 0; i < ARC.length - 1; i++) { if (i === 1) continue; for (let e = BACK; e < FRONT - 0.01; e += 3.3) pane(q, ARC[i], ARC[i + 1], e, e + 3.3, i === 0 ? CREAM : W); }
    /* wall between the windows */ let from = BACK; for (const r of [...ROWS].reverse()) { const a = r - 0.02, b = r + 0.46; pane(q, ARC[1], ARC[2], from, a, W); from = b; for (const e of [a, b]) k.rod(P(q, ARC[1], e), P(q, ARC[2], e), 0.03, GREY, { fine: true }); for (const t of [ARC[1], ARC[2]]) k.rod(P(q, t, a), P(q, t, b), 0.025, GREY, { fine: true }); } pane(q, ARC[1], ARC[2], from, FRONT, W);
    /* lockers with a line of light under them */ k.box(q * 1.18, FLOOR + 2.02, 0.7, 0.38, 0.2, 6.7, W, { surf: SURF.smooth, fine: true }); k.box(q * 0.82, FLOOR + 1.8, 0.7, 0.02, 0.018, 6.7, WARM, { flag: GLOW, fine: true }); for (let e = -5; e < 7.5; e += 1.5) k.box(q * 0.795, FLOOR + 2.02, e, 0.004, 0.17, 0.008, GREY, { fine: true }); k.block(q * 1.62, FLOOR + 1, 1.6, 0.14, 1.2, 8.4);
  }
  yield null;
  k.box(0, FLOOR - 0.05, 1.6, 1.52, 0.05, 8.3, GREY, { solid: true }); k.box(0, FLOOR + 0.01, 1.6, 1.5, 0.01, 8.25, [52, 62, 84], { surf: SURF.carpet, fine: true }); k.box(0, FLOOR + 0.022, 1.6, 0.34, 0.004, 8.2, [72, 128, 150], { surf: SURF.carpet, fine: true }); k.box(0, FLOOR + 2.72, 1.6, 0.16, 0.012, 8, WARM, { flag: GLOW, fine: true });
  for (const e of ROWS) for (const q of [-1, 1]) { const r = k.sub(q * 0.96, FLOOR, e); for (const a of [-0.24, 0.24]) { r.box(a, 0.4, 0.02, 0.215, 0.08, 0.24, NAVY, { surf: SURF.cloth, fine: true }); r.box(a, 0.82, -0.25, 0.21, 0.38, 0.055, NAVY, { surf: SURF.cloth, fine: true, taper: 0.92 }); r.box(a, 1.22, -0.25, 0.16, 0.1, 0.05, AQUA, { surf: SURF.cloth, fine: true }); r.box(a, 0.78, -0.315, 0.17, 0.11, 0.012, GREY, { fine: true }); } for (const a of [-0.48, 0, 0.48]) r.box(a, 0.58, 0, 0.022, 0.03, 0.22, GREY, { fine: true }); r.box(0, 0.16, 0, 0.36, 0.16, 0.05, DARK, { fine: true }); r.block(0, 0.6, -0.22, 0.46, 0.6, 0.1); }
  yield null;
  /* galley in front, wash room behind, and the signs over both */ for (const q of [-1, 1]) { k.box(q * 1.05, FLOOR + 1.1, 9.35, 0.5, 1.1, 0.06, CREAM, { solid: true, surf: SURF.smooth, fine: true }); k.box(q * 1.1, FLOOR + 0.5, 9.0, 0.38, 0.5, 0.26, GREY, { solid: true, surf: SURF.smooth, fine: true }); k.box(q * 1.1, FLOOR + 1.02, 9.0, 0.4, 0.02, 0.28, W, { fine: true }); for (let i = 0; i < 3; i++) k.cyl(q * (0.9 + i * 0.16), FLOOR + 1.04, 9.0, 0.035, 0.045, 0.13, i % 2 ? AQUA : W, { seg: 8, fine: true }); k.box(q * 1.05, FLOOR + 1.1, -6.5, 0.5, 1.1, 0.06, CREAM, { solid: true, surf: SURF.smooth, fine: true }); }
  for (const e of [9.84, -6.68]) k.box(0, FLOOR + 2.3, e, 1.25, 0.55, 0.03, CREAM, { surf: SURF.smooth }); k.box(0, FLOOR + 1.1, 9.8, 1.4, 1.35, 0.05, CREAM, { solid: true, surf: SURF.smooth }); k.box(0, FLOOR + 0.98, 9.73, 0.4, 0.95, 0.02, GREY, { surf: SURF.smooth, fine: true }); k.box(0, FLOOR + 1.1, -6.72, 1.4, 1.35, 0.05, CREAM, { solid: true, surf: SURF.smooth }); k.box(0, FLOOR + 0.98, -6.65, 0.4, 0.95, 0.02, W, { surf: SURF.smooth, fine: true }); for (const [e, c] of [[9.68, [90, 220, 140]], [-6.6, [90, 220, 140]]] as [number, RGB][]) k.box(0, FLOOR + 2.1, e, 0.2, 0.06, 0.015, c, { flag: GLOW, fine: true }); yield null;
}
const E = (a: number, e: number, yaw: number, skin: string, o: Partial<Extra> = {}): Extra => ({ x: JET.x + a, y: FLOOR + 0.03, z: JET.z + e + (o.clip === 'sit' ? 0.2 : 0), yaw, skin, ...o });
export const JET_FOLK: Extra[] = [
  E(0, 8.4, Math.PI, 'women/Smart', { v: 1, name: 'Cabin crew', line: 'Welcome aboard Island Air. The best view is ahead of the wing.', way: [[JET.x, JET.z + 8.4], [JET.x, JET.z - 5.2]] }),
  E(-1.2, 5, 0, 'men/Polo', { v: 1, clip: 'sit', name: 'Passenger', line: 'There is the lighthouse. We must be over the bay already.' }), E(-0.72, 3, 0, 'women/Casual', { v: 2, clip: 'sit', name: 'Passenger', line: 'I always ask for a window.' }), E(1.2, 2, 0, 'male-e', { v: 2, clip: 'sit' }), E(0.72, 2, 0, 'female-d', { v: 1, clip: 'sit' }), E(-1.2, 0, 0, 'female-a', { v: 3, clip: 'sit' }), E(1.2, -2, 0, 'men/Suit', { v: 1, clip: 'sit' }),
];
