import type { Game } from '../game/game';
import type { Extra } from './crowd';
import { CABINS, SHIP, SHIP_POOL, aboard, local, near, onShip } from './plan';

type Option = { text: string; run: () => void };
const D = SHIP.deck + 0.03, T = SHIP.top + 0.03, HP = Math.PI / 2;
/** `yaw` is measured on the ship: 0 looks to the bow, a quarter turn looks to port. */
const E = (u: number, v: number, y: number, yaw: number, skin: string, o: Partial<Extra> = {}): Extra => ({ ...aboard(u, v), y, yaw: yaw - HP + (yaw === 0 ? 0 : 0), skin, ...o });
const way = (...p: [number, number][]) => p.map(([u, v]): [number, number] => { const q = aboard(u, v); return [q.x, q.z]; });
/** The people on board. */
export const SAILORS: Extra[] = [
  E(1.6, 10.8, D, Math.PI, 'men/Waistcoat', { name: 'Steward', line: 'Welcome aboard the Aurelia. The pool is up the stairs.' }), E(8.4, -6, D, Math.PI, 'women/Smart', { v: 2, name: 'Purser', line: 'Your cabin is ready. Any door on the corridor behind you.' }), E(38.2, 1, T, 0, 'men/Suit', { name: 'Captain Maren Holt', line: 'Take the wheel, if you like. Calm seas today.' }), E(38.4, -4.6, T, 0, 'men/Waistcoat', { v: 1 }), E(33.4, 6.4, T, Math.PI / 2 + Math.PI, 'women/Suit', { v: 1, talk: true, name: 'Navigator', line: 'Two lighthouses, one reef and a very good lunch ahead.' }),
  E(28, -0.8, D, 1, 'female-b', { v: 2, clip: 'dance' }), E(26.8, 0.9, D, 4, 'male-c', { v: 1, clip: 'dance' }), E(29.2, 1.6, D, 3, 'female-c', { v: 3, clip: 'dance' }), E(34, 8.1, D, -HP, 'men/Waistcoat', { v: 2, name: 'Barkeeper', line: 'The house special is mango and lime.' }), E(33, 5.6, D, HP, 'women/Formal', { v: 1, talk: true }), E(39.9, -3, D + 0.6, Math.PI, 'women/Formal', { v: 3, clip: 'dance', name: 'Singer', line: 'Any requests? I know at least four songs.' }), E(18.2, -4.4, D, 0.5, 'women/Elder', { talk: true }), E(19.6, -6.6, D, 3.6, 'men/Elder', { talk: true }),
  E(0, 0, T, 0, 'women/Sundress', { v: 1, way: way([-16, 7], [-16, -7], [24, -7], [24, 7]) }), E(0, 0, D, 0, 'men/Polo', { v: 2, way: way([-50, 10.8], [30, 10.8], [30, 10.4], [-50, 10.4]) }), E(-28, 1.2, T, Math.PI, 'men/Shore', { v: 2, talk: true }), E(-30.4, 0, T, 0, 'men/Waistcoat', { v: 3, name: 'Chef', line: 'Everything on this table was swimming or growing this morning.' }), E(-51.5, -2.6, T, 1, 'women/Sport', { v: 1, clip: 'jog' }), E(-52.6, 2.4, T, 4, 'men/Sport', { v: 1, clip: 'jog' }), E(-34, 0, D, 0, 'women/Cardigan', { v: 2, way: way([-55, 0.2], [-13, 0.2]) }), E(22.6, 9.2, T, 3, 'male-e', { v: 2, clip: 'idle', talk: true }), E(23.4, 10.2, T, 5, 'female-e', { v: 2, talk: true }), E(60, 5, D, 0.3, 'women/Denim', { v: 3, name: 'Passenger', line: 'Best seat on the ship, right at the front.' }),
].map((e) => (e.way ? { ...e, x: e.way[0][0], z: e.way[0][1] } : e));
/** Things to do on the ship. */
export class Voyage {
  constructor(private g: Game, private sail: () => void) {}
  board() { const g = this.g; void g.hud.fade('', SHIP.name, 'Cruise ship', () => { const p = aboard(1, 9.9); if (g.player.vehicle) g.toggleVehicle(); g.player.teleport({ ...p, y: D + 0.05 }, Math.PI); g.camera.yaw = Math.PI; g.camera.cut(); }, 500); }
  menu(): void { const g = this.g; g.menus.choose(`The ${SHIP.name}`, [{ name: 'Go aboard', note: 'Lobby, lounge, twelve cabins, pool deck and the bridge.', run: () => this.board() }, { name: 'Sail to Halcyon Isle', note: 'Four parks on one island. Free for passengers.', run: this.sail }, { name: 'Sunset cruise', note: 'Watch the sun go down from the bow.', run: () => this.sunset() }]); }
  private sunset() { const g = this.g; void g.hud.fade('', 'Sunset cruise', 'The whole ship comes out on deck.', () => { if (g.sky.hour < 17 || g.sky.hour > 19.2) { g.life.pass((17.6 - g.sky.hour + 24) % 24); g.sky.hour = 17.6; } g.sky.weather = 'clear'; g.sky.wet = 0; g.holdWeather(240); if (g.player.vehicle) g.toggleVehicle(); const p = aboard(74, 0); g.player.teleport({ ...p, y: D + 0.05 }, -HP); g.camera.yaw = -HP; g.camera.cut(); g.player.stamina = 1; }, 900); }
  private fed(n: number, msg: string) { const g = this.g; g.player.health = Math.min(100, g.player.health + n); g.player.stamina = 1; g.audio.check(); g.toast(msg, 'good'); }
  option(): Option | null {
    const g = this.g, p = g.player.pos; if (g.player.vehicle || g.inside || !onShip(p.x, p.z) || p.y < 3) return null; const { u, v } = local(p.x, p.z), top = p.y > SHIP.top - 0.6, at = (a: number, b: number, r: number) => Math.hypot(u - a, v - b) < r;
    if (top) {
      if (at(38.6, 0, 1.8)) return { text: 'Take the wheel', run: () => g.menus.choose('Where to?', [{ name: 'Halcyon Isle', note: 'Four parks on one island.', run: this.sail }, { name: 'Out to the sunset', note: 'From the bow, with everyone on deck.', run: () => this.sunset() }, { name: 'Sound the horn', note: 'They will hear it in the city.', run: () => g.audio.shipHorn() }]) };
      if (at(-28, 0, 3.6)) return { text: 'Eat at the grill', run: () => this.fed(100, 'Grilled prawns, mango and a view') }; if (Math.abs(Math.abs(v) - 8.3) < 1.5 && u > -1 && u < 25) return { text: 'Lie in the sun', run: () => void g.hud.fade('', 'An hour in the sun', 'Somebody brings you a cold drink.', () => { g.life.pass(1); g.sky.hour = (g.sky.hour + 1) % 24; g.player.health = 100; g.player.stamina = 1; }, 900) };
      return Math.abs(u - SHIP_POOL.u) < 9 && Math.abs(v) < 5.4 ? null : null;
    }
    if (at(38.9, -1.6, 1.9)) return { text: 'Play the piano', run: () => g.audio.piano() }; if (Math.abs(u - 27.5) < 3.2 && Math.abs(v) < 3.2) return { text: 'Dance', run: () => g.life.dance() }; if (at(34, 5.7, 1) || (Math.abs(u - 34) < 3.6 && v > 5 && v < 6.8)) return { text: 'Order at the bar', run: () => this.fed(20, 'Mango and lime, on the house') };
    for (const c of CABINS) if (at(c.u + 0.6, c.side * 4.4, 2.6)) return { text: 'Rest in your cabin', run: () => g.sleep() };
    if (at(0, 11.8, 1.6)) return { text: 'Go ashore', run: () => void g.hud.fade('', 'Marina', '', () => { g.player.teleport({ x: SHIP.x, y: 1.7, z: 951 }, Math.PI); g.camera.yaw = Math.PI; g.camera.cut(); }, 400) }; return null;
  }
  near(r: number) { const f = this.g.focus; return near(f.x, f.z, r); }
}
