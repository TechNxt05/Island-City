import type { Game } from '../game/game';
import type { Geo, RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import { Crowd, type Extra } from '../resort/crowd';
import { HAL, track } from '../resort/isleplan';
import { bar } from '../resort/kit';
import { Rides, TrackRide } from '../resort/rides';
import { buildLantern } from './lanbuild';
import { GONDOLA, LAN, PALACE, QUAY, lanFloor } from './lantern';
import type { Living } from './visit';

const P = (x: number, z: number, yaw: number, skin: string, o: Partial<Extra> = {}, y?: number): Extra => ({ x: LAN.x + x, y: y ?? lanFloor(x, z), z: LAN.z + z, yaw, skin, ...o });
export const LOCALS: Extra[] = [
  P(-144, 110, 2.6, 'men/Waistcoat', { v: 1, name: 'Gondolier', line: 'My boat waits on the landing. Once round the city, under eleven bridges.', talk: true }), P(-168, 94, 0.6, 'women/Smart', { v: 2, talk: true }), P(-167, 95.4, -2.6, 'men/Suit', { v: 2, talk: true }), P(-140, 88, 1.4, 'women/Sundress', { v: 1, name: 'Painter', line: 'I have painted this square forty times. The light never comes back the same.' }), P(-176, 82, 0, 'men/Elder', { v: 2, talk: true }), P(-150, 72, 3.1, 'women/Cardigan', { v: 3 }), P(-136, 100, -1.6, 'men/Polo', { v: 2, talk: true }), P(-186, -102, 1.6, 'women/Denim', { v: 1, name: 'Mask maker', line: 'In Serenella a mask is only polite. Everybody knows who you are anyway.' }),
  P(-150, -96, -1.4, 'men/Cardigan', { v: 3, talk: true }), P(-128, -104, 0.3, 'women/Formal', { v: 2, talk: true }), P(-127, -102.6, 2.8, 'men/Waistcoat', { v: 2, talk: true }), P(-60, -92, 1, 'women/Casual', { v: 2, talk: true }), P(-60, 8, -1, 'men/Denim', { v: 3 }), P(-252, 4, 2, 'women/Elder', { v: 1, name: 'Lace maker', line: 'High water in winter, visitors in summer. I prefer the water.' }), P(-263, -99, 0.4, 'men/Worker', { v: 1 }),
  P(38, -1, -1.4, 'men/Elder', { v: 3, name: 'Gatekeeper', line: 'Welcome to Suvarnagar. The bazaar is straight ahead, and the palace is up the hill.', talk: true }), P(52, 1.4, 1.2, 'women/Formal', { v: 1, talk: true }), P(53.2, 0.4, -1.8, 'women/Sundress', { v: 3, talk: true }), P(64, -3.4, 0.3, 'men/Waistcoat', { v: 3, name: 'Spice seller', line: 'Smell this one. No, closer. Now you will dream in orange.', talk: true }), P(75, 1.6, 2.8, 'women/Smart', { v: 1, talk: true }), P(86, -3.2, 0.1, 'men/Casual', { v: 2, talk: true }), P(97, 1.2, 3, 'women/Casual', { v: 3, name: 'Garland maker', line: 'Four hundred marigolds in every string. I can tie them in my sleep.' }), P(110, -1, 1.5, 'men/Polo', { v: 1 }), P(126, 0.6, -1.4, 'women/Cardigan', { v: 1, talk: true }), P(124.6, 0.9, 1.6, 'women/Formal', { v: 3, talk: true }), P(140, -3, 0.4, 'men/Cardigan', { v: 2, talk: true }),
  P(92, 57.6, 0, 'men/Denim', { v: 2, name: 'Well keeper', line: 'Down there it is ten degrees cooler. My grandmother swam in it every summer.' }), P(230, -98, 0, 'men/Suit', { v: 3, name: 'Palace guide', line: 'Six hundred windows, so the wind can come in and gossip can get out.', talk: true }, PALACE.h + 0.12), P(228, -104, 2.2, 'women/Formal', { v: 1, talk: true }, PALACE.h + 0.12), P(238, -112, -1, 'women/Sundress', { v: 2 }, PALACE.h + 0.12), P(168, 124, 0.3, 'women/Smart', { v: 3, talk: true }), P(167, 125.4, 2.7, 'men/Suit', { v: 1, talk: true }), P(276, 56, 1.5, 'women/Elder', { v: 2, name: 'Lamp seller', line: 'Put a lamp on the water after dark, and the river will remember your wish.' }), P(278, 70, 1.6, 'men/Elder', { v: 1 }), P(277, 34, 1.4, 'men/Casual', { v: 3, talk: true }), P(278, 35.6, 2.6, 'women/Casual', { v: 1, talk: true }),
];
const BLACK: RGB = [32, 30, 36], RED: RGB = [186, 44, 44], GOLD: RGB = [226, 176, 72], IRON: RGB = [206, 210, 216];
/** The boat you ride in, with its rower at the back. */
const boat = (g: Geo) => {
  const N = 12, L = 5, at = (i: number) => { const u = -1 + (2 * i) / N; return { z: u * L, w: 0.76 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 2.3))), y: 0.42 + 0.66 * Math.pow(Math.abs(u), 3.2) }; }; g.surf = SURF.smooth; for (let i = 0; i < N; i++) { const p = at(i), q = at(i + 1); for (const e of [-1, 1]) { const Q = [{ x: e * p.w * 0.6, y: -0.2, z: p.z }, { x: e * q.w * 0.6, y: -0.2, z: q.z }, { x: e * q.w, y: q.y, z: q.z }, { x: e * p.w, y: p.y, z: p.z }], [a, b, c, d] = e > 0 ? [Q[1], Q[0], Q[3], Q[2]] : Q; g.quad(a, b, c, d, BLACK); g.quad(b, a, d, c, [96, 62, 44]); bar(g, Q[3], Q[2], 0.035, GOLD, 5); } g.quad({ x: -p.w * 0.8, y: 0.06, z: p.z }, { x: -q.w * 0.8, y: 0.06, z: q.z }, { x: q.w * 0.8, y: 0.06, z: q.z }, { x: p.w * 0.8, y: 0.06, z: p.z }, [128, 88, 56]); }
  g.surf = SURF.chrome; bar(g, { x: 0, y: 1.02, z: L }, { x: 0, y: 1.68, z: L + 0.14 }, 0.05, IRON, 6); bar(g, { x: 0, y: 1.68, z: L + 0.14 }, { x: 0, y: 1.56, z: L - 0.34 }, 0.05, IRON, 6); for (let i = 0; i < 4; i++) bar(g, { x: 0, y: 1.12 + i * 0.12, z: L }, { x: 0, y: 1.1 + i * 0.12, z: L + 0.36 }, 0.025, IRON, 4); g.surf = SURF.cloth; for (const z of [-0.9, 0.75]) { g.box(0, 0.38, z, 0.54, 0.09, 0.3, RED); g.box(0, 0.7, z - 0.32, 0.54, 0.3, 0.07, RED); }
  /* rower: striped shirt, straw hat, long oar */ const y = 0.5, z = -3.5; g.surf = SURF.planks; g.box(0, y - 0.04, z, 0.42, 0.04, 0.6, [128, 88, 56]); g.surf = SURF.cloth; for (const x of [-0.1, 0.1]) g.cyl(x, y, z, 0.075, 0.09, 0.8, [34, 36, 48], { seg: 7 }); for (let i = 0; i < 6; i++) g.cyl(0, y + 0.78 + i * 0.1, z, 0.165 + i * 0.005, 0.17 + i * 0.005, 0.1, i % 2 ? [44, 84, 150] : [244, 242, 236], { seg: 9 }); bar(g, { x: 0.18, y: y + 1.3, z }, { x: 0.46, y: y + 1.05, z: z + 0.32 }, 0.05, [244, 242, 236], 6); bar(g, { x: -0.18, y: y + 1.3, z }, { x: 0.3, y: y + 1.2, z: z + 0.4 }, 0.05, [244, 242, 236], 6); g.surf = 0; g.ball(0, y + 1.6, z, 0.1, 0.13, 0.11, [206, 152, 120], { seg: 8 }); g.cyl(0, y + 1.67, z, 0.25, 0.25, 0.02, [226, 200, 140], { seg: 12 }); g.cyl(0, y + 1.68, z, 0.12, 0.11, 0.1, [226, 200, 140], { seg: 10 }); g.surf = SURF.planks; bar(g, { x: 0.36, y: y + 1.5, z: z - 0.1 }, { x: 1.1, y: -0.5, z: z + 1.9 }, 0.03, [150, 104, 62], 5); g.surf = 0;
  g.ball(0, 1.24, -4.75, 0.12, 0.16, 0.12, [255, 206, 128], { flag: 252, seg: 7 });
};
class Lantern implements Living {
  crowd: Crowd; rides: Rides; private spark = 0;
  constructor(private g: Game) {
    this.crowd = new Crowd(g, 55); this.crowd.list = LOCALS; const over = (x: number, y: number, z: number): [number, number, number] => [x + LAN.x - HAL.x, y - HAL.y, z + LAN.z - HAL.z], at = over(-150, QUAY, 130), out = over(-150, QUAY, 126);
    this.rides = new Rides(g, [new TrackRide(g, { id: 'gondola', name: 'Serenella gondola', price: 15, note: 'Up the Canal Grande and home by the small canals.', x: at[0], y: at[1], z: at[2], r: 3.4, out: [...out, Math.PI] as [number, number, number, number] }, track(GONDOLA.map(([x, y, z]) => [x + LAN.x - HAL.x, y, z + LAN.z - HAL.z]), true, 0), { cars: 2, gap: 250, body: boat, sea: true, home: 2, seatsPer: [[-0.26, -0.85], [0.26, -0.85]], seatY: 0.12, speed: () => 5.4, own: 'gondolaS' })]);
    this.rides.done = () => { const l = g.state.d.fun; if (!l.includes('lan:gondola')) { l.push('lan:gondola'); g.state.earn(150); g.toast('The gondolier bows. +$150', 'good'); void g.save(); } };
  }
  option() {
    const g = this.g, now = this.rides.now; if (now) return { text: 'Skip to the end', run: () => this.rides.leave(true) }; if (g.player.vehicle) return null; const q = this.crowd.nearest(2); if (q?.e.line) return { text: `Talk to the ${q.e.name!.toLowerCase()}`, run: () => { q.c.act('talk', 1); g.toast(`${q.e.name}: ${q.e.line}`, 'info'); } }; const r = this.rides.near(); return r ? { text: `${r.info.name} ($${r.info.price})`, run: () => this.rides.board(r) } : null;
  }
  update(dt: number) {
    const g = this.g, e = g.camera.eye; this.rides.update(dt); this.crowd.update(dt); this.spark -= dt; if (this.spark <= 0 && g.sky.night > 0.45 && g.sky.wet < 0.3) { this.spark = 0.25; g.fx.glows({ x: e.x, y: e.y + 2, z: e.z }, 1); }
  }
  hide() { this.rides.hide(); this.crowd.clear(); }
}
export async function open(g: Game): Promise<() => Generator<null, Living>> { return function* () { yield* buildLantern(g); return new Lantern(g); }; }
