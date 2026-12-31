import type { Game } from '../game/game';
import type { Geo, RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import { Crowd, type Extra } from '../resort/crowd';
import { HAL, track } from '../resort/isleplan';
import { bar } from '../resort/kit';
import { Rides, TrackRide, type RideInfo } from '../resort/rides';
import { STATION, VEY, VEY_SPOTS, sledPath, veyHeight } from './plan';
import { CABLE, ZIP, cableY } from './lines';

type P3 = [number, number, number];
type Spot = (typeof VEY_SPOTS)[number];
const FARE = 25, HP = Math.PI / 2, RED: RGB = [206, 58, 52], WHITE: RGB = [246, 244, 238], DARK: RGB = [50, 54, 62], WOOD: RGB = [150, 104, 62];
/** Rides count from the middle of Halcyon Isle, so this island's points are moved over. */
const over = (p: P3): P3 => [p[0] + VEY.x - HAL.x, p[1] - HAL.y, p[2] + VEY.z - HAL.z];
const cabin = (g: Geo) => { g.surf = SURF.smooth; g.box(0, -3.05, 0, 1.25, 0.1, 1.5, DARK); g.box(0, -2.55, 0, 1.28, 0.42, 1.53, RED); g.box(0, -0.75, 0, 1.3, 0.09, 1.55, WHITE); for (const x of [-1.22, 1.22]) for (const z of [-1.46, 1.46]) g.box(x, -1.5, z, 0.05, 0.75, 0.05, DARK); for (const x of [-0.95, 0.95]) g.box(x, -2.55, 0, 0.24, 0.05, 1.2, WOOD); g.box(0, -0.35, 0, 0.07, 0.45, 0.07, DARK); g.box(0, 0.05, 0, 0.12, 0.12, 0.5, DARK); g.surf = 0; };
const sled = (g: Geo) => { g.surf = SURF.planks; for (let i = -2; i <= 2; i++) g.box(i * 0.14, 0.3, 0, 0.055, 0.025, 0.72, WOOD); g.surf = SURF.smooth; for (const x of [-0.32, 0.32]) { bar(g, { x, y: 0.05, z: -0.75 }, { x, y: 0.05, z: 0.7 }, 0.035, RED, 6); bar(g, { x, y: 0.05, z: 0.7 }, { x, y: 0.42, z: 1.02 }, 0.035, RED, 6); for (const z of [-0.45, 0.45]) bar(g, { x, y: 0.05, z }, { x, y: 0.29, z }, 0.03, RED, 5); } bar(g, { x: -0.32, y: 0.42, z: 1.02 }, { x: 0.32, y: 0.42, z: 1.02 }, 0.03, RED, 5); g.surf = 0; };
const seat = (g: Geo) => { g.box(0, 0.02, 0, 0.12, 0.1, 0.22, DARK); for (const x of [-0.28, 0.28]) bar(g, { x: 0, y: -0.05, z: 0 }, { x, y: -1.5, z: 0 }, 0.02, DARK, 4); g.box(0, -1.56, 0, 0.32, 0.04, 0.22, RED); };
function lines(g: Game): TrackRide[] {
  const I = (id: string, name: string, price: number, note: string, at: P3, r: number, out: P3, yaw: number): RideInfo => { const a = over(at), o = over(out); return { id, name, price, note, x: a[0], y: a[1], z: a[2], r, out: [...o, yaw] as [number, number, number, number] }; };
  const c = Math.cos(CABLE.yaw), s = Math.sin(CABLE.yaw), side = (e: number, back: boolean) => Array.from({ length: 13 }, (_, i) => { const p = cableY((back ? 12 - i : i) / 12); return over([p[0] + c * e, p[1], p[2] - s * e]); }), foot = veyHeight(CABLE.base[0], CABLE.base[2]) + 0.3, head = STATION.h + 0.3, car = { cars: 1, gap: 0, body: cabin, home: 0, seatsPer: [[-0.95, 0.5], [0.95, 0.5], [-0.95, -0.6], [0.95, -0.6]] as [number, number][], seatY: -2.94, own: 'gondola', level: true, speed: () => 8 };
  const run = sledPath(), end = run[run.length - 1], z = Array.from({ length: 11 }, (_, i) => over(ZIP.at(i / 10)));
  return [
    new TrackRide(g, I('cableup', 'Serac cable car', 5, 'Up to the snow.', [CABLE.base[0] - c * 1.7, foot, CABLE.base[2] + s * 1.7], 2.6, [STATION.x + 1, head, STATION.z + 9], 0.3), track(side(-1.7, false), false, 5), car),
    new TrackRide(g, I('cabledown', 'Cable car down', 0, 'Back to the village.', [CABLE.top[0] + c * 1.7, head, CABLE.top[2] - s * 1.7], 2.2, [CABLE.base[0] - s * 5.6, foot, CABLE.base[2] - c * 5.6], 0), track(side(1.7, true), false, 5), car),
    new TrackRide(g, I('sled', 'Serac Sled Run', 10, 'From the snow down to the meadow, as fast as you dare.', [run[0][0], run[0][1], run[0][2]], 3.6, [end[0] + 2, veyHeight(end[0] + 2, end[2] + 2) + 0.1, end[2] + 2], 0.9), track(run.map(over), false, 6), { cars: 1, gap: 0, body: sled, home: 0, seatsPer: [[0, -0.1]], seatY: 0.02, slide: true, snow: true, own: 'sled' }),
    new TrackRide(g, I('zip', 'Fern Ledge Zip Line', 10, 'Off the cliff and all the way to Pearl Sands.', [ZIP.top[0], ZIP.top[1] - 4.3, ZIP.top[2]], 3, [ZIP.end[0], veyHeight(ZIP.end[0], ZIP.end[2]) + 0.1, ZIP.end[2]], Math.atan2(ZIP.end[0] - ZIP.top[0], ZIP.end[2] - ZIP.top[2])), track(z, false, 6), { cars: 1, gap: 0, body: seat, home: 0, seatsPer: [[0, 0]], seatY: -1.54, own: 'zipseat', level: true, speed: (d) => Math.min(23, 7 + d * 0.16) }),
  ];
}
const P = (x: number, z: number, yaw: number, skin: string, o: Partial<Extra> = {}, y?: number): Extra => ({ x: VEY.x + x, y: y ?? veyHeight(x, z), z: VEY.z + z, yaw, skin, ...o });
/** People around the island. */
export const LOCALS: Extra[] = [
  P(-44, 78, 2.6, 'women/Cardigan', { v: 1, name: 'Guide', line: 'Take the cable car up and the sled down. Hold on in the third bend.', talk: true }), P(-42.6, 76.6, -0.6, 'men/Denim', { v: 2, talk: true }), P(-58, 60, 1, 'men/Elder', { v: 1, talk: true }), P(-56.8, 61, 3.8, 'women/Smart', { v: 2, talk: true }), P(-30, 84, 0.4, 'female-b', { v: 2, talk: true }), P(18, 44, HP, 'men/Polo', { v: 3 }),
  P(-60, -108, 0.8, 'men/Cardigan', { v: 1, talk: true }, STATION.h), P(-61.2, -106.6, 0.4, 'women/Denim', { v: 3, talk: true }, STATION.h), P(-83, -115, -1, 'male-d', { v: 2, name: 'Sled keeper', line: 'Lean back to go faster. Shout if you like, everybody does.' }, STATION.h), P(-68, -132, 0.4, 'male-c', { v: 1 }, STATION.h),
  P(-14, 362, 0.4, 'women/Shore', { v: 1, talk: true }), P(-13, 363.4, -2.6, 'men/Shore', { v: 2, talk: true }), P(-100, 362, 0, 'men/Shore', { v: 3, name: 'Board maker', line: 'The reef keeps the waves small here. Swim out past the huts for the coral.' }), P(-63, 370, 2.4, 'female-a', { v: 3, talk: true }), P(56, 364, 0.2, 'women/Sundress', { v: 2 }), P(-140, 354, 0, 'men/Shore', { v: 1, talk: true }), P(-138.8, 355, -1.9, 'women/Shore', { v: 3, talk: true }), P(110, 360, 0.3, 'women/Shore', { v: 2 }),
  P(384, 116, 2.9, 'men/Sport', { v: 1, talk: true }), P(383, 114.6, 0.6, 'women/Sport', { v: 1, talk: true }), P(272, 132, HP, 'women/Sport', { v: 2, name: 'Zip line guide', line: 'Sit back, feet up. The beach does the rest.' }), P(-388, 56, HP, 'women/Smart', { v: 3, name: 'Harbour master', line: 'The village road starts right behind me.' }),
];
/** Runs the island while the player is on it. */
export class Veyra {
  rides: Rides; private crowd: Crowd; private flakes = 0; private mist = 0;
  constructor(private g: Game) { this.rides = new Rides(g, lines(g)); this.crowd = new Crowd(g, 60); this.crowd.list = LOCALS; this.rides.done = (r) => { const l = g.state.d.fun, id = 'vey:' + r.info.id; if (l.includes(id) || r.info.id.startsWith('cable')) return; l.push(id); g.toast(`${r.info.name} done`, 'good'); g.save(); }; }
  go(p: Spot) { const g = this.g; if (g.player.vehicle) g.toggleVehicle(); void g.hud.fade('', p.name, p.about, () => { g.player.teleport({ x: VEY.x + p.x, y: g.groundAt(VEY.x + p.x, VEY.z + p.z) + 0.1, z: VEY.z + p.z }, p.yaw); g.camera.yaw = p.yaw; g.camera.cut(); }, 400); }
  menu(p?: Spot) { const g = this.g; g.menus.choose(p?.name ?? VEY.name, [...VEY_SPOTS.filter((q) => q !== p).map((q) => ({ name: q.name, note: q.about, run: () => this.go(q) })), { name: `Ferry to Island City ($${FARE})`, note: 'Lands at the marina.', run: () => { if (!g.state.spend(FARE)) return g.toast('Not enough money', 'bad'); void g.hud.fade('', 'Island City', '', () => { g.player.teleport({ x: -185, y: g.groundAt(-185, 752) + 0.1, z: 752 }, Math.PI); g.camera.yaw = Math.PI; g.camera.cut(); }, 900); } }]); }
  option(): { text: string; run: () => void } | null { const g = this.g, now = this.rides.now; if (now) return now.info.id === 'sled' ? { text: 'Get off', run: () => this.rides.leave(false) } : { text: 'Skip to the end', run: () => this.rides.leave(true) }; if (g.player.vehicle) return null; const r = this.rides.near(); if (r) return { text: `${r.info.id.startsWith('cable') ? 'Take the' : 'Ride the'} ${r.info.name}${r.info.price ? ` ($${r.info.price})` : ''}`, run: () => this.rides.board(r) }; const q = this.crowd.nearest(2); return q?.e.line ? { text: `Talk to the ${q.e.name!.toLowerCase()}`, run: () => { q.c.act('talk', 1); g.toast(`${q.e.name}: ${q.e.line}`, 'info'); } } : null; }
  /** Snow drifts on the mountain, spray hangs under the falls. */
  private air(dt: number) { const g = this.g, e = g.camera.eye, x = e.x - VEY.x, z = e.z - VEY.z; this.flakes -= dt; if (this.flakes <= 0 && e.y > 78 && e.y < 330 && z < 0) { this.flakes = 0.09; g.fx.drift({ x: e.x, y: e.y + 3, z: e.z }); } this.mist -= dt; if (this.mist <= 0 && Math.hypot(x - 388, z - 78) < 110) { this.mist = 0.11; g.fx.splash({ x: VEY.x + 386 + Math.random() * 3, y: 0.1, z: VEY.z + 74 + Math.random() * 8 }, 9); } g.audio.falls(Math.max(0, 1 - Math.hypot(x - 384, z - 78) / 90)); }
  update(dt: number) { this.rides.update(dt); this.crowd.update(dt); this.air(dt); }
  hide() { this.rides.hide(); this.crowd.clear(); this.g.audio.falls(0); }
}
