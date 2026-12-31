import type { Game } from './game';
import type { Character } from '../entities/character';
import { mixStrike } from '../entities/rig';
import { lean } from '../sea/frame';
import { embrace } from './romance';
import { again, asPartner, danced, keep, meet, slowly, willing, type Met } from './met';
import { feeling, type Heart, type Partner } from './romanceRules';
import { readLook } from './looks';
import { clamp, damp, smooth, wrapAngle, type V3 } from '../core/math';

/** How far apart two people dance, and how long a song is. */
const APART = 1.15, SONG = 18;
const YES = ['I thought you would never ask!', 'Sure, one song.', 'Yes! I love this one.', 'Why not? Come on.'], NO = ['No, thank you. I am here with friends.', 'Not now, but thank you for asking.', 'Sorry, my feet are killing me.', 'I would rather dance on my own.'], OFFER = ['Dance with me?', 'You move well. One song?'];
const one = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
interface Pair { c: Character; p: Partner; h: Heart; name: string; met: Met | null; from: V3 & { yaw: number }; at: V3; yaw: number; t: number; k: number; slow: boolean; songs: number; state: 'come' | 'dance' | 'back'; still: number }

/** Dancing with somebody: asking, a fast or a slow song, and what may come of it. Either side can always say no. */
export class Partners {
  private pair: Pair | null = null; private no = new WeakSet<Character>(); private pick: Character | null = null; private lookT = 0; private askT = 20; private offer: { c: Character; t: number } | null = null; private known = new WeakMap<Character, Met>();
  constructor(private g: Game) {}
  get on() { return !!this.pair && this.pair.state !== 'back'; }
  /** Everybody on the floor here who dances, but not the people at work. */
  private get floor(): Character[] { const g = this.g; return [...g.life.dancers, ...(g.player.deck || g.resort.ship === 'ready' ? g.resort.crew.live.filter((q) => q.e.clip === 'dance').map((q) => q.c) : []), ...g.homes.dancers].filter((c) => !c.mesh.isDisposed() && c.root.isEnabled() && !c.busy); }
  private find(): Character | null { const g = this.g, f = g.player.pos, me = readLook(g.player.skin)?.who.id; let best: Character | null = null, bd = 8; for (const c of this.floor) { if (this.no.has(c) || readLook(c.who.skin)?.who.id === me) continue; const p = c.root.position, d = Math.hypot(p.x - f.x, p.z - f.z), k = d + Math.abs(wrapAngle(Math.atan2(p.x - f.x, p.z - f.z) - g.camera.yaw)) * 1.3; if (Math.abs(p.y - f.y) < 1.2 && d < 6.5 && k < bd) { bd = k; best = c; } } return best; }
  option(): { text: string; run: () => void } | null {
    const g = this.g, q = this.pair; if (g.life.timing || g.hud.talking) return null; if (q) return q.state === 'back' ? null : { text: `Talk to ${q.name}`, run: () => this.menu() }; if (!g.life.dancing) return null;
    if (this.offer) { const c = this.offer.c; return { text: 'Accept the dance', run: () => { this.offer = null; this.begin(c); } }; } const c = this.pick; return c ? { text: 'Ask for a dance', run: () => this.ask(c) } : null;
  }
  private say(who: string, text: string, then: () => void = () => {}) { this.g.hud.talk([{ who, text }], then); }
  private ask(c: Character) { if (c.mesh.isDisposed()) return; const look = readLook(c.who.skin), who = look ? look.who.name : 'Dancer'; if (!willing(Math.random())) { this.no.add(c); this.pick = null; return this.say(who, one(NO)); } this.say(who, one(YES)); this.begin(c); }
  private begin(c: Character) {
    const g = this.g, d = g.player.deck, w = c.root.position, look = readLook(c.who.skin), home = d ? d.in(w) : { x: w.x, y: w.y, z: w.z }, q = c.root.rotationQuaternion!, yaw = 2 * Math.atan2(q.y, q.w) - (d?.turn ?? 0); if (c.mesh.isDisposed()) return; let p: Partner, h: Heart, name: string, met: Met | null = null;
    if (look) { p = g.romance.known(look.who.id)!; h = g.romance.heart(p.id); name = look.who.name; } else { const l = g.state.d.life; met = this.known.get(c) ?? l.met.find((m) => m.skin === c.who.skin && m.v === c.who.v) ?? meet(Math.random, c.who.skin, c.who.v, c.who.her, l.met.map((m) => m.name)); this.known.set(c, met); p = asPartner(met); h = met.heart; name = met.name; }
    c.busy = true; c.regard = null; this.offer = null; this.pair = { c, p, h, name, met, from: { ...home, yaw }, at: { ...home }, yaw, t: 0, k: 0, slow: false, songs: 0, state: 'come', still: 0 }; g.life.dancing = true;
  }
  /** What can be said between two songs. The friendly answers come first, the others only if they are wanted. */
  private menu() {
    const g = this.g, q = this.pair; if (!q || q.state === 'back') return; const { p, h } = q, kept = !q.met || g.state.d.life.met.some((m) => m.id === q.p.id), fond = !g.romance.shy; q.t = 0;
    g.menus.choose(`${q.name}, ${p.age}${kept ? ': ' + feeling(h) : ''}`, [{ name: 'Another song', note: q.slow ? 'Slow, like the last one.' : 'Fast, like the last one.', run: () => {} },
      ...(q.slow ? [{ name: 'Something faster', note: 'Back to the beat.', run: () => { q.slow = false; } }] : fond ? [{ name: 'Ask for a slow dance', note: 'A little closer, if they like.', run: () => { const no = slowly(p, h); if (no) return this.say(q.name, no); q.slow = true; this.say(q.name, 'I would like that.'); } }] : []),
      { name: 'Talk about the music', note: 'Just good company.', run: () => { h.fond = Math.min(100, h.fond + (q.songs ? 1 : 0)); this.say(q.name, one(['I come for this DJ. Do not tell anyone, but I practise at home.', 'My brother plays the drums. I got the feet.', 'Best floor on the island, this one.', 'I only know three moves. You have seen them all.'])); } },
      ...(h.friends && kept ? [] : [{ name: 'Say you would like to be friends', note: 'Swap numbers and stay in touch.', run: () => { h.friends = true; this.hold(q); this.say(q.name, 'Friends, then! Call me when there is music.'); } }]),
      ...(fond && !(kept && !h.friends && q.met) && !h.friends && q.met ? [{ name: 'Say you would like to see them again', note: 'As more than friends, if they feel it too.', run: () => { const no = again(p, h); if (no) return this.say(q.name, no); h.friends = false; this.hold(q); this.say(q.name, 'I was hoping you would say that. Here is my number.'); } }] : []),
      { name: 'Thank them for the dance', note: '', run: () => { this.say(q.name, q.slow ? 'Thank you. That was lovely.' : 'Thanks, that was fun!'); this.end(); } }]);
  }
  private hold(q: Pair) { const g = this.g, l = g.state.d.life; if (!q.met) return; if (!l.met.some((m) => m.id === q.met!.id)) g.toast(`${q.name} is now under People on your phone`, 'good'); l.met = keep(l.met, q.met); void g.save(); }
  private end() { const q = this.pair, g = this.g; if (!q) return; q.state = 'back'; q.t = 0; q.c.posing = null; g.player.char.posing = null; g.player.lift = false; g.life.dancing = false; }
  /** Lets everybody go at once, for example when the place is left. */
  reset() { const q = this.pair; if (q) { this.end(); q.c.busy = false; this.pair = null; } this.offer = null; this.pick = null; }
  update(dt: number) {
    const g = this.g, pl = g.player, q = this.pair, bad = pl.dead || !!pl.vehicle || g.police.wanted.stars > 0 || g.combat.current !== 'fists';
    if (!q) {
      if (!g.life.dancing || bad) { this.pick = null; this.offer = null; return; } if ((this.lookT -= dt) <= 0) { this.lookT = 0.25; const was = this.pick; this.pick = this.find(); if (was && was !== this.pick && !was.mesh.isDisposed()) was.regard = null; } const c = this.pick; if (c && !c.mesh.isDisposed()) c.regard = { x: pl.pos.x, y: pl.pos.y + 1.6, z: pl.pos.z };
      if (this.offer && ((this.offer.t -= dt) <= 0 || this.offer.c.mesh.isDisposed())) this.offer = null; /* now and then, but rarely, it is the other who asks */ if (!this.offer && (this.askT -= dt) <= 0) { this.askT = 20 + Math.random() * 15; if (c && Math.random() < 0.12) { this.offer = { c, t: 10 }; this.say('Dancer', one(OFFER)); } } return;
    }
    const c = q.c, d = pl.deck, turn = d?.turn ?? 0, here = pl.here; if (c.mesh.isDisposed()) { this.end(); this.pair = null; return; } const m = g.input.axes; q.still = Math.hypot(m.x, m.y) > 0.4 ? q.still + dt : 0; if (q.state !== 'back' && (bad || q.still > 0.15 || Math.hypot(q.at.x - here.x, q.at.z - here.z) > 9)) this.end();
    const to = (x: number, z: number, speed: number) => { const dx = x - q.at.x, dz = z - q.at.z, far = Math.hypot(dx, dz); if (far < 0.06) return true; const s = Math.min(far, speed * dt); q.at.x += (dx / far) * s; q.at.z += (dz / far) * s; q.yaw += wrapAngle(Math.atan2(dx, dz) - q.yaw) * damp(8, dt); c.play('walk', speed / 1.5); return false; };
    if (q.state === 'back') { q.t += dt; if (to(q.from.x, q.from.z, 1.5) || q.t > 9) { c.busy = false; c.root.rotationQuaternion && c.place(...this.world(q.from, d), q.from.yaw + turn); this.pair = null; return; } }
    else {
      const mine = pl.yaw - turn; if (q.state === 'come') { const a = Math.atan2(q.at.x - here.x, q.at.z - here.z); pl.yaw += wrapAngle(a + turn - pl.yaw) * damp(6, dt); if (to(here.x + Math.sin(a) * APART, here.z + Math.cos(a) * APART, 1.6)) { q.state = 'dance'; q.t = 0; } }
      else {
        q.t += dt; q.k = clamp(q.k + (q.slow ? dt : -dt) / 1.3, 0, 1); const k = smooth(0, 1, q.k), me = pl.char, ha = this.eyes(me), hb = this.eyes(c), e = embrace('dance', 1, q.t, ha, hb), gap = APART + (e.gap - APART) * k; if (q.k >= 1) pl.yaw += dt * 0.3; g.life.dancing = q.k <= 0; pl.lift = q.k > 0;
        if (q.k > 0) { const o = embrace('hug', 0, q.t, ha, hb); me.posing = mixStrike(o.a, e.a, k); c.posing = mixStrike(o.b, e.b, k); c.play('idle'); } else { me.posing = c.posing = null; c.play('dance'); }
        q.at = { x: here.x + Math.sin(mine) * gap, y: here.y, z: here.z + Math.cos(mine) * gap }; q.yaw += wrapAngle(mine + Math.PI - q.yaw) * damp(9, dt); if (q.t > SONG) { q.songs++; danced(q.h, q.slow, q.songs); g.life.dancing = q.k <= 0; this.menu(); }
      } pl.planted = 0.2; c.regard = q.k > 0 ? null : { x: pl.pos.x, y: pl.pos.y + 1.6, z: pl.pos.z };
    }
    const [x, y, z] = this.world(q.at, d); c.place(x, y + (c.posing ? c.heels : 0), z, q.yaw + turn); if (d) lean(c.root, d, q.yaw + turn); c.lazy = 1; c.update(dt);
  }
  private world(p: V3, d: Game['player']['deck']): [number, number, number] { const w = d ? d.out(p) : p; return [w.x, w.y, w.z]; }
  private eyes(c: Character) { return (c.who.her || c.sex === 'women' ? 1.57 : 1.66) * c.root.scaling.x + c.heels; }
}
