import type { Game } from './game';
import type { Character } from '../entities/character';
import type { InstancedMesh } from '../gfx/babylon';
import type { Geo } from '../gfx/geo';
import { HOMES, HOME_H, type Home } from '../world/layout';
import { dist2, pick, rng, wrapAngle, clamp } from '../core/math';
import { PROPS, ready, waitFor } from './underworld';

interface Guest { c: Character; clip: string; t: number; talk?: boolean; /** Where a waiter walks, one stop after another. */ way?: [number, number][]; i: number; wait: number; x: number; z: number; yaw: number; tray?: InstancedMesh }
const rnd = rng(616), WAY: [number, number][][] = [[[1.6, -7.2], [-5.6, -1.2], [-6.4, 5.4], [-1, 5.4], [-5.4, -3]], [[8.6, -6.6], [10.4, 0.6], [9.6, 5.2], [4.4, 5.2], [5.4, -2]], [[-1, 9.4], [4.4, 9.4], [10.4, 9.2], [4.4, 5.6]]];
const tray = (food: boolean) => (g: Geo) => { g.cyl(0, 0, 0, 0.21, 0.23, 0.016, [214, 190, 120], { seg: 18 }); for (let i = 0; i < 6; i++) { const a = i * 1.05, x = Math.cos(a) * 0.13, z = Math.sin(a) * 0.13; if (food) { g.box(x, 0.032, z, 0.026, 0.014, 0.026, [236, 214, 170]); g.ball(x, 0.058, z, 0.022, 0.018, 0.022, i % 2 ? [226, 70, 60] : [246, 196, 90], { seg: 6 }); } else { g.cyl(x, 0.016, z, 0.024, 0.024, 0.005, [214, 230, 238], { seg: 7 }); g.cyl(x, 0.02, z, 0.004, 0.004, 0.08, [214, 230, 238], { seg: 4 }); g.cyl(x, 0.1, z, 0.014, 0.024, 0.09, [248, 216, 130], { seg: 7 }); } } };
/** The great houses while you are there: the terrace party, its waiters, and going between the rooms, the roof and the garden. */
export class Homes {
  /** Guests who dance, without the DJ. */ get dancers() { return this.guests.filter((q, i) => i && q.clip === 'dance').map((q) => q.c); }
  private guests: Guest[] = []; private at: Home | null = null; private door: Guest | null = null; private look = 0; private fetched = false; private busy = false;
  constructor(private g: Game) {}
  owns(id: string) { return id in this.g.state.d.life.own; }
  find(id: string) { return HOMES.find((h) => h.id === id); }
  /** The menu at the front door. */
  menu(h: Home) {
    const g = this.g, p = PROPS.find((q) => q.id === h.id)!, hot = g.police.wanted.stars > 0, go = (f: () => void) => () => (hot ? g.toast('Lose the police first', 'bad') : f()), mine = this.owns(h.id);
    g.menus.choose(h.name, [{ name: 'Go inside', note: mine ? 'Welcome home.' : 'The house is open to guests today.', run: go(() => g.enterRoom(h.id)) }, { name: 'Roof terrace', note: 'Food, drinks, music and a view.', run: go(() => this.up(h)) }, ...(mine ? [] : [{ name: `Buy it for $${p.price.toLocaleString('en-US')}`, note: `${p.note} Earns $${p.hourly.toLocaleString('en-US')} an hour.`, run: () => this.buy(h) }])]);
  }
  private buy(h: Home) { const g = this.g, p = PROPS.find((q) => q.id === h.id)!; if (!g.state.spend(p.price)) return g.toast(`You need $${p.price.toLocaleString('en-US')}`, 'bad'); g.state.d.life.own[h.id] = g.state.d.life.hours; g.audio.win(); g.hud.big(h.name, 2.6, 'It is yours'); void g.save(); }
  up(h: Home) { this.move('Roof terrace', { x: h.x - 13.2, y: h.y + HOME_H + 0.06, z: h.z - 12 - 5.6 }, 0); }
  down(h: Home) { this.move(h.name, { x: h.x, y: this.g.groundAt(h.x, h.z + 9) + 0.1, z: h.z + (h.id === 'palace' ? 9 : 3.4) }, 0); }
  private move(name: string, p: { x: number; y: number; z: number }, yaw: number) { const g = this.g; if (this.busy) return; this.busy = true; g.audio.click(); void g.hud.fade('', name, '', () => { this.busy = false; g.goOut(p, yaw); }, 400); }
  /** What E does on the terrace. */
  option(): { text: string; run: () => void } | null {
    const g = this.g, p = g.player.pos, h = this.at; if (!h || g.inside || g.player.vehicle || Math.abs(p.y - h.y - HOME_H) > 2) return null; const x = p.x - h.x, z = p.z - h.z + 12, feed = (n: number, msg: string) => { g.player.health = Math.min(100, g.player.health + n); g.audio.check(); g.toast(msg, 'good'); };
    if (Math.hypot(x + 13.2, z + 6.2) < 1.7) return { text: 'Take the lift', run: () => g.menus.choose('Lift', [{ name: 'Into the house', note: h.name, run: () => g.enterRoom(h.id, { x: h.x, y: g.groundAt(h.x, h.z + 9) + 0.1, z: h.z + (h.id === 'palace' ? 9 : 3.4) }) }, { name: 'Garden', note: 'The front door and the pool.', run: () => this.down(h) }]) };
    const w = this.guests.find((q) => q.way && Math.hypot(q.x - p.x, q.z - p.z) < 2); if (w) return { text: w.i % 2 ? 'Take a canapé' : 'Take a glass', run: () => { w.wait = Math.max(w.wait, 1.6); feed(15, w.i % 2 ? 'Delicious' : 'Cheers'); } };
    if (z < -6.6 && z > -9 && x > -1.6 && x < 9.6) return { text: 'Eat from the buffet', run: () => feed(100, pick(rnd, ['The lobster is superb', 'Three layers of cake, gone', 'The best roast on the island'])) };
    if (x > 11 && Math.abs(z - 1.4) < 3.8) return { text: 'Order at the bar', run: () => feed(20, 'On the house') };
    if (Math.abs(x - 1) < 3.4 && Math.abs(z + 1) < 2.8) return { text: 'Dance', run: () => { g.life.dance(); if (ready(g.state.d.life, 'party')) { waitFor(g.state.d.life, 'party', 12); g.life.respect(5); g.toast('Everyone is watching you', 'good'); } } };
    return null;
  }
  /** What E does at a marked spot inside. Null when the spot is not one of ours. */
  spot(room: string, id: string, text: string) {
    const g = this.g, mine = this.owns(room), well = (n: number, msg: string) => () => { g.player.health = Math.min(100, g.player.health + n); g.player.stamina = 1; g.audio.check(); g.toast(msg, 'good'); };
    switch (id) {
      case 'feast': return { text, run: well(100, 'The chef sends you her best dish') };
      case 'pour': return { text, run: well(10, 'Cheers') };
      case 'bath': return { text, run: () => void g.hud.fade('', 'A long hot bath', 'You feel wonderful.', () => { g.player.health = 100; g.player.stamina = 1; }, 1000) };
      case 'royalbed': return mine ? { text: 'Sleep and save', run: () => g.sleep() } : { text, run: () => g.toast('Softest bed on the island. Buy the house to sleep here.', 'info') };
      case 'desk': return mine ? { text: 'Run your businesses', run: () => g.lifeMenus.estate() } : { text, run: () => g.toast('The owner keeps the accounts here', 'info') };
      case 'film': return { text, run: () => void g.hud.fade('', 'The Last Lighthouse', 'Two hours later, there is not a dry eye in the house.', () => { g.life.pass(2); g.sky.hour = (g.sky.hour + 2) % 24; g.player.stamina = 1; }, 1500) };
      case 'throne': return { text, run: () => { g.player.char.act('talk', 1); g.toast(mine ? 'All rise for the ruler of the island' : 'The guards pretend not to see you', 'good'); g.audio.win(); } };
      case 'tank': return { text, run: well(5, 'The clownfish race each other to the surface') };
      case 'falls': return { text, run: well(30, 'The mist is cool on your face') };
      case 'holo': return { text, run: () => { g.audio.check(); const f = PROPS.filter((q) => this.owns(q.id)).length; g.toast(`The globe turns to the island: ${f} of ${PROPS.length} properties are yours`, 'info'); } };
      case 'piano': return { text, run: () => g.audio.piano() };
    } return null;
  }
  private add(skin: string, v: number, x: number, y: number, z: number, yaw: number, clip: string, o: Partial<Guest> = {}): Guest { const c = this.g.cast.make(skin, false, v); c.place(x, y, z, yaw); c.lazy = 2; return { c, clip, t: rnd() * 4, i: 0, wait: 0, x, z, yaw, ...o }; }
  private clear() { for (const q of [...this.guests, ...(this.door ? [this.door] : [])]) { if (q.tray) { q.tray.parent = null; this.g.bank.release(q.tray); } q.c.dispose(); } this.guests = []; this.door = null; }
  private fill(h: Home) {
    const g = this.g, X = h.x, Z = h.z - 12, Y = h.y + HOME_H + 0.03, glam = ['elena/gala/2', 'nadia/sequin', 'diego/star', 'leo/gala', 'mei/sequin/3', 'rafe/velvet'], wear = (i: number) => (g.cast.ready(glam[i % 6]) ? glam[i % 6] : ['female-b', 'women/Smart', 'male-c', 'male-c', 'female-c', 'male-c'][i % 6]), put = (i: number, x: number, z: number, yaw: number, clip: string, o: Partial<Guest> = {}, y = 0) => this.guests.push(this.add(wear(i), 1 + (i % 4), X + x, Y + y, Z + z, yaw, clip, o));
    this.guests.push(this.add('male-e', 2, X + 1, Y, Z - 6.8, 0, 'dance'), this.add('men/Waistcoat', 0, X + 14.4, Y, Z + 1.4, -Math.PI / 2, 'idle')); put(0, -0.2, -1.4, 0.8, 'dance'); put(2, 1.4, -0.6, 3.8, 'dance'); put(1, 2.6, -1.8, 5, 'dance'); put(4, -6, 8.6, 0.7, 'idle', { talk: true }); put(3, -5.2, 9.3, 3.9, 'idle', { talk: true }); put(5, -10.4, 6.1, Math.PI, 'sit'); put(4, 11.4, 4.6, 1.2, 'idle', { talk: true });
    WAY.forEach((way, i) => { const q = this.add('men/Waistcoat', 0, X + way[0][0], Y, Z + way[0][1], 0, 'walk', { way, i }), t = (q.tray = g.bank.instance('tray' + (i % 2), tray(i % 2 === 1))); t.parent = q.c.root; t.position.set(0, 1.19, 0.43); t.rotation.set(0, 0, 0); q.c.upper('drive'); this.guests.push(q); });
  }
  update(dt: number) {
    const g = this.g, f = g.focus; this.look -= dt; if (this.look <= 0) {
      this.look = 0.4; const h = g.inside || g.story.run ? null : HOMES.find((q) => dist2(q.x, q.z, f.x, f.z) < (this.at === q ? 105 : 90)) ?? null; if (h !== this.at) { this.clear(); this.at = h; }
      if (h && !this.fetched) { this.fetched = true; for (const l of ['elena/gala/2', 'diego/star', 'nadia/sequin']) void g.cast.want(l); }
      if (h) { if (!this.door) this.door = this.add('men/Waistcoat', 0, h.x + 2.7, g.groundAt(h.x + 2.7, h.z + 0.9) + 0.02, h.z + 0.9, 0, 'idle'); const high = f.y > h.y + HOME_H - 1.5; if (high && !this.guests.length) this.fill(h); else if (!high && this.guests.length) { const d = this.door; this.door = null; this.clear(); this.door = d; } }
    }
    if (!this.at) return; const Z = this.at.z - 12, Y = this.at.y + HOME_H + 0.03, pl = g.player.pos; if (this.door) { this.door.c.play('idle'); this.door.c.update(dt); }
    for (const q of this.guests) {
      if (q.c.busy) continue; if (q.way) { const [a, b] = q.way[q.i % q.way.length], x = this.at.x + a, z = Z + b, dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz), near = Math.hypot(pl.x - q.x, pl.z - q.z) < 1.5; q.wait -= dt; let sp = 0; if (near || q.wait > 0) { const w = Math.atan2(pl.x - q.x, pl.z - q.z); if (near) q.yaw += clamp(wrapAngle(w - q.yaw), -4 * dt, 4 * dt); } else if (d < 0.3) { q.i++; q.wait = 1.4 + rnd() * 2.6; } else { sp = 1.15; q.yaw += clamp(wrapAngle(Math.atan2(dx, dz) - q.yaw), -5 * dt, 5 * dt); q.x += (dx / d) * sp * dt; q.z += (dz / d) * sp * dt; } q.c.place(q.x, Y, q.z, q.yaw); q.c.play(sp ? 'walk' : 'idle', sp ? 0.85 : 1); }
      else { q.t -= dt; if (q.talk && q.t <= 0 && !q.c.acting) { q.t = 3 + rnd() * 4; q.c.act('talk', 1); } if (!q.c.acting) q.c.play(q.clip); }
      q.c.update(dt);
    }
   
  }
}
