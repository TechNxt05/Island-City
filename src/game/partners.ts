import type { Game } from './game';
import type { Character } from '../entities/character';
import { mixStrike, type Strike } from '../entities/rig';
import { lean } from '../sea/frame';
import { couple, DANCES, DANCE_IDS, type DanceId } from './couple';
import { again, asPartner, danced, keep, meet, slowly, willing, type Met } from './met';
import { feeling, type Heart, type Partner } from './romanceRules';
import { readLook } from './looks';
import { clamp, damp, smooth, wrapAngle, type V3 } from '../core/math';

/** How far apart two people dance, and how long a song is. */
const APART = 1.15, SONG = 18;
/** Standing face to face, before the hands meet. */
const STAND: Strike = { hips: [0.93, 0], lean: 0.01, hand: [[0.24, 0.86, 0.06], [-0.24, 0.86, 0.06]], foot: [[0.1, 0.085, 0.02], [-0.1, 0.085, -0.02]], toe: 0, look: [0, 0], elbow: [0.8, -0.5, -0.1], knee: [0.12, 0, 1] };
const YES = ['I thought you would never ask!', 'Sure, one song.', 'Yes! I love this one.', 'Why not? Come on.'], NO = ['No, thank you. I am here with friends.', 'Not now, but thank you for asking.', 'Sorry, my feet are killing me.', 'I would rather dance on my own.'], OFFER = ['Dance with me?', 'You move well. One song?'];
const one = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export interface Who { p: Partner; h: Heart; name: string; met: Met | null; /** Somebody who really lives: no love stories. */ real: boolean }
interface Pair { c: Character; p: Partner; h: Heart; name: string; met: Met | null; real: boolean; from: V3 & { yaw: number }; at: V3; yaw: number; t: number; k: number; /** The dance asked for, and the one under way. Null is everybody on their own feet. */ kind: DanceId | null; now: DanceId | null; /** Room to move, from 0 to 1, and the way the pair faced at first. */ room: number; way: number; beat: number; songs: number; state: 'come' | 'dance' | 'back'; still: number }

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
  /** Who somebody is. The same person stays the same, wherever you meet them. */
  who(c: Character): Who {
    const g = this.g, look = readLook(c.who.skin), p = look && g.romance.known(look.who.id); if (p) return { p, h: g.romance.heart(p.id), name: look.who.name, met: null, real: false };
    const l = g.state.d.life, met = this.known.get(c) ?? l.met.find((m) => m.skin === c.who.skin && m.v === c.who.v) ?? meet(Math.random, c.who.skin, c.who.v, look ? look.who.sex === 'women' : c.who.her, l.met.map((m) => m.name)); this.known.set(c, met); return { p: asPartner(met), h: met.heart, name: look?.who.name ?? met.name, met, real: !!look?.who.real };
  }
  /** The dances to choose from. Close ones are for two people who like each other. */
  choices(w: Who, run: (k: DanceId | null) => void, now?: DanceId | null) {
    const shy = this.g.romance.shy || w.real, no = (k: DanceId) => (DANCES[k].near ? slowly(w.p, w.h) : null);
    return [...(now === null ? [] : [{ name: 'Just dance', note: 'Everybody in their own way.', run: () => run(null) }]), ...DANCE_IDS.filter((k) => k !== now && !(shy && DANCES[k].near)).map((k) => ({ name: DANCES[k].name, note: DANCES[k].note, run: () => { const n = no(k); if (n) this.say(w.name, n); else run(k); } }))];
  }
  /** Asks anybody, anywhere, for a dance. */
  invite(c: Character) {
    const g = this.g; if (this.pair || c.mesh.isDisposed()) return; if (this.no.has(c)) return this.say(this.who(c).name, 'Not today. But it was kind of you to ask.'); const w = this.who(c);
    g.menus.choose('Which dance?', this.choices(w, (k) => { if (w.h.fond < 6 && !willing(Math.random())) { this.no.add(c); return this.say(w.name, one(NO)); } this.say(w.name, one(YES)); this.begin(c, k); }));
  }
  private begin(c: Character, kind: DanceId | null = null) {
    const g = this.g, d = g.player.deck, w = c.root.position, home = d ? d.in(w) : { x: w.x, y: w.y, z: w.z }, q = c.root.rotationQuaternion!, yaw = 2 * Math.atan2(q.y, q.w) - (d?.turn ?? 0); if (c.mesh.isDisposed()) return;
    c.busy = true; c.regard = null; c.posing = null; this.offer = null; this.pair = { c, ...this.who(c), from: { ...home, yaw }, at: { ...home }, yaw, t: 0, k: 0, kind, now: kind, room: 1, way: 0, beat: 0, songs: 0, state: 'come', still: 0 }; g.life.dancing = !kind;
  }
  /** How much room there is around the pair, from 0 to 1. */
  private space(at: V3) { const g = this.g; let m = 2.3; for (let i = 0; i < 8; i++) { const a = i * 0.785, r = g.phys.ray({ x: at.x, y: at.y + 0.8, z: at.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 2.3); if (r != null) m = Math.min(m, r); if (g.player.deck) continue; for (const k of [0.8, 1.4]) if (Math.abs(g.groundY({ x: at.x + Math.sin(a) * k, y: at.y + 0.4, z: at.z + Math.cos(a) * k }) - at.y) > 0.3) m = Math.min(m, k); } return clamp((m - 0.9) / 1.1, 0, 1); }
  /** What can be said between two songs. The friendly answers come first, the others only if they are wanted. */
  private menu() {
    const g = this.g, q = this.pair; if (!q || q.state === 'back') return; const { p, h } = q, kept = !q.met || g.state.d.life.met.some((m) => m.id === q.p.id), fond = !g.romance.shy && !q.real; q.t = 0; q.beat = 0;
    g.menus.choose(`${q.name}, ${p.age}${kept ? ': ' + feeling(h) : ''}`, [{ name: 'Another song', note: q.kind ? `${DANCES[q.kind].name} again.` : 'The same again.', run: () => {} },
      { name: 'Change the dance', note: 'Waltz, salsa, swing, and closer ones if they like you.', run: () => g.menus.choose('Which dance?', this.choices(q, (k) => { q.kind = k; this.say(q.name, k ? one(['I would like that.', `${DANCES[k].name}? Lead the way.`]) : 'Back to the beat!'); }, q.kind)) },
      { name: 'Talk about the music', note: 'Just good company.', run: () => { h.fond = Math.min(100, h.fond + (q.songs ? 1 : 0)); this.say(q.name, one(['I come for this DJ. Do not tell anyone, but I practise at home.', 'My brother plays the drums. I got the feet.', 'Best floor on the island, this one.', 'I only know three moves. You have seen them all.'])); } },
      ...(h.friends && kept ? [] : [{ name: 'Say you would like to be friends', note: 'Swap numbers and stay in touch.', run: () => { h.friends = true; this.hold(q); this.say(q.name, 'Friends, then! Call me when there is music.'); } }]),
      ...(fond && !(kept && !h.friends && q.met) && !h.friends && q.met ? [{ name: 'Say you would like to see them again', note: 'As more than friends, if they feel it too.', run: () => { const no = again(p, h); if (no) return this.say(q.name, no); h.friends = false; this.hold(q); this.say(q.name, 'I was hoping you would say that. Here is my number.'); } }] : []),
      { name: 'Thank them for the dance', note: '', run: () => { this.say(q.name, q.kind ? 'Thank you. That was lovely.' : 'Thanks, that was fun!'); this.end(); } }]);
  }
  private hold(q: Pair) { const g = this.g, l = g.state.d.life; if (!q.met) return; if (!l.met.some((m) => m.id === q.met!.id)) g.toast(`${q.name} is now under People on your phone`, 'good'); l.met = keep(l.met, q.met); void g.save(); }
  private end() { const q = this.pair, g = this.g; if (!q) return; q.state = 'back'; q.t = 0; q.c.posing = null; g.player.char.posing = null; if (g.player.stage === this.stage) g.player.stage = null; g.life.dancing = false; }
  /** Lets everybody go at once, for example when the place is left. */
  reset() { const q = this.pair; if (q) { this.end(); q.c.busy = false; this.pair = null; } this.offer = null; this.pick = null; }
  update(dt: number) {
    const g = this.g, pl = g.player, q = this.pair, bad = pl.dead || !!pl.vehicle || g.police.wanted.stars > 0 || g.combat.current !== 'fists';
    if (!q) {
      if (!g.life.dancing || bad) { this.pick = null; this.offer = null; return; } if ((this.lookT -= dt) <= 0) { this.lookT = 0.25; const was = this.pick; this.pick = this.find(); if (was && was !== this.pick && !was.mesh.isDisposed()) was.regard = null; } const c = this.pick; if (c && !c.mesh.isDisposed()) c.regard = { x: pl.pos.x, y: pl.pos.y + 1.6, z: pl.pos.z };
      if (this.offer && ((this.offer.t -= dt) <= 0 || this.offer.c.mesh.isDisposed())) this.offer = null; /* now and then, but rarely, it is the other who asks */ if (!this.offer && (this.askT -= dt) <= 0) { this.askT = 20 + Math.random() * 15; if (c && Math.random() < 0.12) { this.offer = { c, t: 10 }; this.say('Dancer', one(OFFER)); } } return;
    }
    const c = q.c, d = pl.deck, turn = d?.turn ?? 0, here = pl.here; if (c.mesh.isDisposed() || !c.root.isEnabled() || g.peds.list.some((p) => p.c === c && p.down > 0)) return this.reset(); const m = g.input.axes; q.still = Math.hypot(m.x, m.y) > 0.4 ? q.still + dt : 0; if (q.state !== 'back' && (bad || q.still > 0.15 || Math.hypot(q.at.x - here.x, q.at.z - here.z) > 9)) this.end();
    const to = (x: number, z: number, speed: number) => { const dx = x - q.at.x, dz = z - q.at.z, far = Math.hypot(dx, dz); if (far < 0.06) return true; const s = Math.min(far, speed * dt); q.at.x += (dx / far) * s; q.at.z += (dz / far) * s; q.yaw += wrapAngle(Math.atan2(dx, dz) - q.yaw) * damp(8, dt); c.play('walk', speed / 1.5); return false; };
    if (q.state === 'back') { q.t += dt; if (to(q.from.x, q.from.z, 1.5) || q.t > 9) { c.busy = false; c.root.rotationQuaternion && c.place(...this.world(q.from, d), q.from.yaw + turn); this.pair = null; return; } }
    else {
      const mine = pl.yaw - turn; if (q.state === 'come') { const a = Math.atan2(q.at.x - here.x, q.at.z - here.z); pl.yaw += wrapAngle(a + turn - pl.yaw) * damp(6, dt); if (to(here.x + Math.sin(a) * APART, here.z + Math.cos(a) * APART, 1.6)) { q.state = 'dance'; q.t = 0; } }
      else {
        /* one dance fades out before the next begins */ q.t += dt; if (q.k <= 0 && q.now !== q.kind) q.now = q.kind; const on = !!q.now && q.now === q.kind; if (on && q.k <= 0) { q.way = mine; q.beat = 0; q.room = this.space(d ? pl.pos : here); } q.k = clamp(q.k + (on ? dt : -dt) / 0.9, 0, 1); const me = pl.char; g.life.dancing = q.k <= 0; q.at = { x: here.x + Math.sin(mine) * APART, y: here.y, z: here.z + Math.cos(mine) * APART }; let to = mine + Math.PI;
        if (q.k > 0 && q.now) {
          const k = smooth(0, 1, q.k), D = DANCES[q.now]; if (q.k >= 1) q.beat += (dt * D.bpm) / 60; const e = couple(q.now, q.beat, q.room, this.eyes(me), this.eyes(c)), s = Math.sin(q.way), w = Math.cos(q.way), mid = { x: here.x + s * 0.3, z: here.z + w * 0.3 }, put = (p: { x: number; z: number }) => ({ x: mid.x + w * p.x + s * p.z, z: mid.z - s * p.x + w * p.z }), pa = put(e.a), pb = put(e.b), y = (p: { x: number; z: number }) => (d ? here.y : g.groundY({ x: p.x, y: here.y + 0.3, z: p.z }));
          me.posing = k < 1 ? mixStrike(STAND, e.sa, k) : e.sa; c.posing = k < 1 ? mixStrike(STAND, e.sb, k) : e.sb; c.play('idle'); this.mine = { x: here.x + (pa.x - here.x) * k, y: y(pa), z: here.z + (pa.z - here.z) * k, yaw: q.way + wrapAngle(e.a.yaw) * k }; if (!pl.stage) pl.stage = this.stage; q.at = { x: q.at.x + (pb.x - q.at.x) * k, y: y(pb), z: q.at.z + (pb.z - q.at.z) * k }; to = q.way + e.b.yaw; if (k >= 1) q.yaw = to;
        } else { if (pl.stage === this.stage) pl.stage = null; me.posing = c.posing = null; c.play('dance'); }
        q.yaw += wrapAngle(to - q.yaw) * damp(9, dt); if (q.t > (q.now ? SONG * 1.7 : SONG)) { q.songs++; danced(q.h, !!q.now && DANCES[q.now].near, q.songs); this.menu(); }
      } pl.planted = 0.2; c.regard = q.k > 0 ? null : { x: pl.pos.x, y: pl.pos.y + 1.6, z: pl.pos.z };
    }
    const [x, y, z] = this.world(q.at, d); c.place(x, y + (c.posing ? c.heels : 0), z, q.yaw + turn); if (d) lean(c.root, d, q.yaw + turn); c.lazy = 1; c.update(dt);
  }
  /** Where the player's own body stands while the two hold each other. */
  private mine = { x: 0, y: 0, z: 0, yaw: 0 }; private stage = () => { const pl = this.g.player, d = pl.deck, m = this.mine, [x, y, z] = this.world(m, d), yaw = m.yaw + (d?.turn ?? 0); pl.char.place(x, y + pl.char.heels, z, yaw); if (d) lean(pl.char.root, d, yaw); };
  /** The tune for the dance under way, or null where music plays already. */
  get tune() { const q = this.pair, g = this.g; return q && q.state === 'dance' && q.now && q.now === q.kind && !g.life.dancers.length && !g.homes.dancers.length ? q.now : null; }
  private world(p: V3, d: Game['player']['deck']): [number, number, number] { const w = d ? d.out(p) : p; return [w.x, w.y, w.z]; }
  private eyes(c: Character) { return (c.who.her || c.sex === 'women' ? 1.57 : 1.66) * c.root.scaling.x + c.heels; }
}
