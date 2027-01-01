import type { Game } from './game';
import type { Character } from '../entities/character';
import type { Strike } from '../entities/rig';
import type { InstancedMesh } from '../gfx/babylon';
import type { Geo, RGB } from '../gfx/geo';
import { env } from '../gfx/env';
import { PEOPLE, readLook } from './looks';
import { DATES, DATE_IDS, MESSAGES, PARTNERS, RING, WORDS, propose, answer, chat, closer, feeling, freshHeart, gift, isAround, shared, went, type Close, type DateId, type Heart, type Partner } from './romanceRules';
import { asPartner, keep, type Met } from './met';
import type { Who } from './partners';
import { couple, DANCES, DANCE_IDS, type DanceId } from './couple';
import { REAL, readRecipe } from './recipe';
import { Stroll } from './stroll';
import { PICNIC, BOAT, EMBERS, FLOATS, LIGHTS, METEOR, OAR, ACTS, heads } from './dateset';
import { Fireworks } from '../resort/fireworks';
import { blossoms } from '../world/flora';
import { inSeason } from '../world/sky';
import { ALL_PLACES, ICE, LAKE, ROOF, VIEWS, placeById } from '../world/layout';
import { heightAt } from '../world/terrain';
import { clamp, dist2, lerp, smooth, type V3 } from '../core/math';

/** Outings that friends enjoy too. */ const FUN: DateId[] = ['beach', 'sunset', 'wheel', 'picnic', 'fire'];
/** Babylon's own copy wants its own vectors. */ const set = (m: InstancedMesh, p: V3) => m.position.set(p.x, p.y, p.z);
/** How far beside the spot the pair stands afterwards. */ const ASIDE: Partial<Record<DateId | 'here', number>> = { dinner: 1.9, picnic: 1.9, fire: 1.9 };
type P3 = [number, number, number];
interface Scene { p: Partner; id: DateId | 'here'; b: Character; t: number; len: number; act: 'date' | Close | 'ring' | 'bye'; said: number; yes: boolean; glad: number; asked: boolean; at: V3; yaw: number; props: InstancedMesh[]; from: number; to: number; /** Which dance, on a dance floor of their own. */ dance?: DanceId }
const CLOTH: RGB = [246, 242, 234], WOOD: RGB = [104, 72, 48], GOLD: RGB = [214, 184, 116], ROSE: RGB = [196, 44, 62], GREEN: RGB = [58, 112, 62];
const table = (g: Geo) => {
  g.cyl(0, 0, 0, 0.26, 0.2, 0.05, WOOD, { seg: 16 }); g.cyl(0, 0.05, 0, 0.05, 0.05, 0.66, WOOD, { seg: 10 }); g.cyl(0, 0.44, 0, 0.5, 0.46, 0.29, CLOTH, { seg: 24 }); g.cyl(0, 0.73, 0, 0.46, 0.46, 0.012, CLOTH, { seg: 24 });
  for (const s of [-1, 1]) { g.cyl(0, 0.742, s * 0.27, 0.12, 0.13, 0.012, [252, 252, 250], { seg: 18 }); g.cyl(-0.2 * s, 0.742, s * 0.2, 0.03, 0.03, 0.006, [214, 230, 238], { seg: 9 }); g.cyl(-0.2 * s, 0.748, s * 0.2, 0.005, 0.005, 0.09, [214, 230, 238], { seg: 5 }); g.cyl(-0.2 * s, 0.836, s * 0.2, 0.018, 0.036, 0.09, [150, 34, 52], { seg: 9 }); }
  for (const s of [-1, 1]) { g.cyl(s * 0.24, 0.742, 0, 0.035, 0.025, 0.02, GOLD, { seg: 9 }); g.cyl(s * 0.24, 0.76, 0, 0.012, 0.012, 0.15, CLOTH, { seg: 7 }); g.ball(s * 0.24, 0.93, 0, 0.011, 0.022, 0.011, [255, 214, 120], { seg: 6, flag: 254 }); }
  g.cyl(0, 0.742, 0, 0.035, 0.05, 0.11, [206, 224, 230], { seg: 9 }); for (let i = 0; i < 7; i++) { const a = i * 0.898, r = i ? 0.055 : 0; g.ball(Math.cos(a) * r, 0.9 + (i % 3) * 0.018, Math.sin(a) * r, 0.03, 0.027, 0.03, i % 3 ? ROSE : CLOTH, { seg: 7 }); g.box(Math.cos(a) * r * 0.6, 0.86, Math.sin(a) * r * 0.6, 0.004, 0.04, 0.004, GREEN); }
  for (const s of [-1, 1]) { g.box(0, 0.43, s * 0.86, 0.22, 0.025, 0.22, CLOTH); g.box(0, 0.4, s * 0.86, 0.22, 0.015, 0.22, WOOD); for (const x of [-0.19, 0.19]) { g.box(x, 0.2, s * 0.69, 0.018, 0.2, 0.018, WOOD); g.box(x, 0.48, s * 1.06, 0.018, 0.48, 0.018, WOOD); } g.box(0, 0.84, s * 1.06, 0.19, 0.09, 0.014, WOOD); }
};
const lanterns = (g: Geo) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, x = Math.cos(a) * 2.9, z = Math.sin(a) * 2.9; g.box(x, 0.015, z, 0.08, 0.015, 0.08, WOOD); for (const u of [-1, 1]) for (const w of [-1, 1]) g.box(x + u * 0.065, 0.14, z + w * 0.065, 0.008, 0.12, 0.008, WOOD); g.box(x, 0.27, z, 0.08, 0.012, 0.08, WOOD); g.cyl(x, 0.03, z, 0.03, 0.03, 0.11, [255, 206, 128], { seg: 8, flag: 254 }); } };
/** The same point as the other person sees it, when both face each other. */
const across = (v: P3, gap: number): P3 => [-v[0], v[1], gap - v[2]];
const FEET: [P3, P3] = [[0.1, 0.085, 0.02], [-0.1, 0.085, -0.02]];
/** Two people face to face. `k` runs from standing apart to being close. Heights are the two pairs of eyes. */
export function embrace(kind: 'hug' | 'kiss' | 'dance', k: number, t: number, ha: number, hb: number): { gap: number; a: Strike; b: Strike } {
  const gap = kind === 'dance' ? 0.44 : lerp(0.62, kind === 'kiss' ? 0.38 : 0.32, k), breathe = Math.sin(t * 1.5) * 0.004, sa = ha / 1.66, sb = hb / 1.66, nod = clamp(Math.atan2(ha - hb, gap) * 0.55, -0.3, 0.3), beat = t * Math.PI * 0.62, foot = (u: number, s: number): [P3, P3] => (kind !== 'dance' ? [[...FEET[0]], [...FEET[1]]] : [[0.1, 0.085 + Math.max(0, Math.sin(beat) * s) * 0.03, 0.02 * u], [-0.1, 0.085 + Math.max(0, -Math.sin(beat) * s) * 0.03, -0.02 * u]]);
  const arms = (h: P3, l: P3): [P3, P3] => [h, l], rest = (s: number): [P3, P3] => [[0.24, 0.86 * s, 0.06], [-0.24, 0.86 * s, 0.06]], mix = (p: [P3, P3], q: [P3, P3]): [P3, P3] => [0, 1].map((i) => [0, 1, 2].map((j) => lerp(p[i][j], q[i][j], k)) as P3) as [P3, P3];
  // the first holds the other's back; the second reaches up to the shoulders
  let A: [P3, P3], B: [P3, P3]; if (kind === 'dance') { const held: P3 = [0.42, 1.24 * Math.min(sa, sb), 0.2]; A = arms(held, [-0.17, 1.08 * sb, gap - 0.04]); B = arms(across([-0.17, 1.4 * sa, 0.03], gap), across([held[0] + 0.02, held[1], held[2] + 0.03], gap)); } else { A = arms([0.17, 1.08 * sb, gap - 0.04], [-0.17, 1.2 * sb, gap - 0.04]); B = arms(across([-0.13, 1.47 * sa, 0.05], gap), across([0.13, 1.45 * sa, 0.05], gap)); /* wrists, so the hands lie on the back */ }
  const side = kind === 'hug' ? 0.5 * k : 0, roll = kind === 'kiss' ? 0.24 * k : kind === 'hug' ? 0.12 * k : 0.05, lean = (kind === 'kiss' ? 0.12 : kind === 'hug' ? 0.05 : 0.02) * k + breathe;
  const one = (s: number, h: [P3, P3], n: number, u: number): Strike => ({ hips: [0.93 * s - 0.012 * (kind === 'dance' ? Math.abs(Math.sin(beat)) : 0), -0.02 - 0.05 * k * (kind === 'kiss' ? 1 : 0)], lean, hand: kind === 'dance' ? h : mix(rest(s), h), foot: foot(u, u), toe: 0, look: [side, n * (0.4 + 0.6 * k)], roll, elbow: [0.8, -0.5, -0.1], knee: [0.12, 0, 1] });
  return { gap, a: one(sa, A, nod, 1), b: one(sb, B, -nod, -1) };
}
/** Meeting people, getting to know them and going out. Either side can always say no. */
export class Romance {
  private met = new Map<string, { c: Character | null; x: number; y: number; z: number; yaw: number; coming: boolean }>(); private scene: Scene | null = null; private tap = false; private leaving = false; private t = 0; private stroll: Stroll; private party: Fireworks | null = null; private cheer = 0; private textT = 200; private lastShared = -99;
  constructor(private g: Game) { this.stroll = new Stroll(g); addEventListener('pointerdown', () => { this.tap = true; }); }
  /** Out together, and not merely hugging on a pavement: the music plays. */ get dating() { return !!this.scene; }
  /** The tune of a dance under way. */ get tune(): DanceId | null { const s = this.scene; return s?.act === 'date' ? s.dance ?? null : null; }
  /** Blossom on the trees for a picnic. */ get spring() { return this.scene?.id === 'picnic'; }
  /** Who walks with you. */ get beau() { return this.stroll.who; }
  get active() { return !!this.scene || this.leaving; }
  private get now() { return this.g.state.d.life.hours; }
  heart(id: string): Heart { return this.pal(id)?.heart ?? (this.g.state.d.life.love[id] ??= freshHeart()); }
  /** Somebody met by chance, if this is one of them. */ private pal(id: string) { return this.g.state.d.life.met.find((m) => m.id === id); }
  known(id: string) { return PARTNERS.find((p) => p.id === id) ?? null; }
  /** No love stories while you play as somebody who really lives. */ get shy() { return !!readLook(this.g.player.skin)?.who.real || REAL.includes(readRecipe(this.g.player.skin)?.face ?? ''); }
  private name(p: Partner) { return this.pal(p.id)?.name ?? PEOPLE.find((q) => q.id === p.id)!.name; }
  /** Everybody but the one you are playing. */
  private get list() { const me = readLook(this.g.player.skin)?.who.id; return PARTNERS.filter((p) => p.id !== me); }
  // ---- Out and about ---------------------------------------------------
  /** A free spot beside their usual place: level, open and away from other doors. */
  private spot(p: Partner) {
    const g = this.g, q = placeById(p.at), y0 = g.groundAt(q.x, q.z); for (const r of [4, 5, 3.4, 6.5]) for (let i = 0; i < 8; i++) { const a = q.yaw + Math.PI / 2 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.7, x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r, y = g.groundAt(x, z); if (Math.abs(y - y0) > 0.5 || ALL_PLACES.some((o) => dist2(o.x, o.z, x, z) < 3.2)) continue; let clear = true; for (let k = 0; k < 8 && clear; k++) for (const h of [0.5, 1.4]) if (g.phys.ray({ x, y: y + h, z }, { x: Math.sin(k * 0.785), y: 0, z: Math.cos(k * 0.785) }, 0.75) != null) clear = false; const d = Math.hypot(q.x - x, q.z - z), way = g.phys.ray({ x, y: y + 1, z }, { x: (q.x - x) / d, y: 0, z: (q.z - z) / d }, d - 0.6); if (clear && way == null) return { x, y, z, yaw: Math.atan2(q.x - x, q.z - z) }; }
    return { x: q.x + 3, y: g.groundAt(q.x + 3, q.z), z: q.z, yaw: -Math.PI / 2 };
  }
  private near: Partner | null = null;
  /** Brings people out when you come near, once per frame. */
  walk(dt: number) {
    const g = this.g, f = g.focus; this.t -= dt; if (this.t <= 0) { this.t = 0.5; for (const p of PARTNERS) { const q = placeById(p.at), m = this.met.get(p.id), here = !g.inside && !this.scene && this.stroll.who?.id !== p.id && isAround(p, g.sky.hour) && this.list.includes(p) && dist2(q.x, q.z, f.x, f.z) < (m ? 85 : 65); if (!here) { if (m) { m.c?.dispose(); this.met.delete(p.id); } continue; } if (m) continue; const e = { c: null as Character | null, ...this.spot(p), coming: true }, look = p.id + '/' + (PEOPLE.find((w) => w.id === p.id)!.own ?? 'casual'); this.met.set(p.id, e); void g.cast.want(look).then((ok) => { if (!ok || this.met.get(p.id) !== e) return; e.c = g.cast.make(look); e.coming = false; }); } }
    this.cheer = Math.max(0, this.cheer - dt); if (this.party) this.party.update(dt, this.cheer > 0); if (!this.scene && !this.stroll.update(dt)) { const w = this.stroll.who; if (w) { g.toast(`${this.name(w)} went home. Call them later`, 'info'); this.stroll.stop(); } } this.letters(dt);
    this.near = null; for (const p of PARTNERS) { const m = this.met.get(p.id); if (!m?.c) continue; const pl = g.player.pos, d = dist2(pl.x, pl.z, m.x, m.z), see = d < 9 && !g.player.vehicle; m.c.place(m.x, m.y, m.z, m.yaw); m.c.regard = see ? { x: pl.x, y: pl.y + 1.55, z: pl.z } : null; if (m.c.current !== 'talk' || !this.talking) m.c.play('idle'); m.c.ground = d < 20 ? (x, z) => g.groundAt(x, z, m.y) : null; m.c.lazy = d > 30 ? 2 : 1; m.c.update(dt); if (d < 2.4 && !g.player.vehicle) this.near = p; }
  }
  private talking = false;
  /** A kind word on the phone now and then, from somebody who cares. */
  private letters(dt: number) { this.textT -= dt; if (this.textT > 0 || this.scene || this.shy) return; this.textT = 260 + Math.random() * 240; const g = this.g, l = g.state.d.life, c = [...this.list.map((p) => ({ id: p.id, h: l.love[p.id], n: this.name(p) })), ...l.met.map((m) => ({ id: m.id, h: m.heart, n: m.name }))].filter((q) => q.h && !q.h.friends && q.h.fond >= 45 && q.id !== this.stroll.who?.id); if (!c.length || g.story.run || g.police.wanted.stars || g.inside) return; const q = c[Math.floor(Math.random() * c.length)]; g.audio.check(); g.toast(`${q.n}: "${MESSAGES[Math.floor(Math.random() * MESSAGES.length)]}"`, 'info'); }
  /** Hearts over two heads. */
  private glow(p: V3, n: number) { if (!this.shy) this.g.hearts.burst(p, n, false, 0.5); }
  /** Takes somebody along on foot. */
  private along(p: Partner) { const g = this.g, h = this.heart(p.id), m = this.met.get(p.id), c = m?.c ?? null, at = c ? { x: m!.x, y: m!.y, z: m!.z } : null; this.met.delete(p.id); this.stroll.hold = !this.shy && !h.friends && h.fond >= 30; this.stroll.stop(); if (c) this.stroll.take(p, c, at); else { const pal = this.pal(p.id), look = p.id + '/' + (PEOPLE.find((w) => w.id === p.id)?.own ?? 'casual'); void (pal ? Promise.resolve(true) : g.cast.want(look)).then((ok) => { if (ok && !this.stroll.who && !this.scene) this.stroll.take(p, pal ? g.cast.make(pal.skin, false, pal.v) : g.cast.make(look), null); }); } g.toast(`${this.name(p)} walks with you. Stand still and press E for more`, 'good'); }
  /** What you can do with whoever walks beside you. */
  beside(): { text: string; run: () => void } | null { const p = this.stroll.who; if (!p || this.talking || !this.stroll.close || this.g.player.speed > 0.4 || this.g.player.vehicle || this.g.player.swimming) return null; return { text: `With ${this.name(p)}`, run: () => this.moment(p) }; }
  private moment(p: Partner) {
    const g = this.g, h = this.heart(p.id), n = this.name(p), love = !h.friends && !this.shy, out = !g.inside, be = (c: Close) => () => { const no = love ? closer(p, h, c) : null; if (no) return this.say(p, no); if (this.now - this.lastShared >= 2) { this.lastShared = this.now; shared(h, c); } this.here(p, c); };
    g.menus.choose(`${n}: ${feeling(h)}`, [...(out ? [{ name: 'Hug', note: '', run: be('hug') }] : []), ...(out && love ? [{ name: 'Kiss', note: 'If they feel the same.', run: be('kiss') }, { name: 'Dance right here', note: 'No music needed. Well, a little.', run: () => g.menus.choose('Which dance?', [...DANCE_IDS].reverse().map((k) => ({ name: DANCES[k].name, note: DANCES[k].note, run: () => this.here(p, 'date', k) }))) }] : []),
      ...(love && h.fond >= 30 ? [{ name: this.stroll.hold ? 'Let go of their hand' : 'Take their hand', note: '', run: () => { this.stroll.hold = !this.stroll.hold; } }] : []),
      ...(out && love && h.fond >= 60 && !h.ring ? [{ name: 'Ask them to marry you', note: `$${RING.cost.toLocaleString('en-US')} for the ring. Be sure, and let them be sure.`, run: () => { const no = propose(p, h); if (no) return this.say(p, no); if (!g.state.spend(RING.cost)) return g.toast('Not enough money for the ring', 'bad'); this.here(p, 'ring'); } }] : []),
      { name: 'Say goodbye', note: 'They walk home by themselves.', run: () => this.say(p, love && h.fond >= 45 ? 'I miss you already.' : 'That was nice. See you!', () => this.stroll.stop()) }]);
  }
  /** A moment together where you stand, seen from the clearest side. */
  private here(p: Partner, act: Scene['act'], dance?: DanceId) {
    const g = this.g, pl = g.player, b = this.stroll.give(); if (!b) return; g.combat.holster(); const o = pl.pos, at = { x: o.x, y: g.groundY(o), z: o.z }; let yaw = pl.yaw, far = -1; for (let i = 0; i < 8; i++) { const a = pl.yaw + (i * Math.PI) / 4, d = g.phys.ray({ x: at.x, y: at.y + 1.45, z: at.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 4) ?? 4; if (d > far + 0.2) { far = d; yaw = a; } }
    const h = g.sky.hour; pl.carried = true; g.life.dancing = false; this.scene = { p, id: 'here', b, t: 0, len: 18, act, asked: false, at, yaw: act === 'date' ? yaw : yaw + Math.PI, props: [], from: h, to: h, said: 9, yes: false, glad: 0, dance }; if (dance && dance !== 'slow') this.scene.len = 30; if (act === 'ring') this.scene.props.push(g.bank.instance('ringbox', ACTS.box)); pl.stage = (_, dt) => this.pose(dt); this.tap = false; g.hud.cinema(true);
  }
  private say(p: Partner, text: string, then?: () => void, who?: string) { const m = this.met.get(p.id); this.talking = true; m?.c?.play('talk'); this.g.hud.talk([{ who: who ?? this.name(p), text }], () => { this.talking = false; then?.(); }); }
  option(): { text: string; run: () => void } | null { const p = this.near; if (!p || this.talking) return null; return { text: `Talk to ${this.name(p)}`, run: () => this.menu(p) }; }
  private menu(p: Partner) {
    const g = this.g, h = this.heart(p.id), n = this.name(p), new_ = h.chat === -99; if (g.police.wanted.stars) return g.toast('Lose the police first', 'bad'); if (new_ && !g.state.d.seenHelp.includes('love')) g.state.d.seenHelp.push('love');
    g.menus.choose(`${n}, ${p.age}: ${feeling(h)}`, [...(h.fond >= 12 && !this.stroll.who ? [{ name: h.fond >= 30 && !h.friends && !this.shy ? 'Walk hand in hand' : 'Walk with me', note: 'They come along wherever you go on foot.', run: () => this.say(p, 'With you? Gladly.', () => this.along(p)) }] : []), { name: 'Talk', note: new_ ? `"${p.hello}"` : 'Find out more about them.', run: () => g.menus.choose(n, p.topics.map((t, i) => ({ name: t.ask, note: '', run: () => { const was = h.fond, r = chat(p, h, i, this.now); this.say(p, r, () => { if (h.fond > was) g.toast(`${n} enjoyed that`, 'good'); else if (h.fond < was) g.toast(`${n} did not like that`, 'info'); }); } }))) },
      { name: 'Give flowers', note: '$60. A kind thought, not a promise.', run: () => { if (this.now - h.gift < 12) return this.say(p, 'The last ones are still fresh. Keep your money.'); if (!g.state.spend(60)) return g.toast('Not enough money', 'bad'); gift(h, this.now); g.audio.cash(); { const m = this.met.get(p.id); if (m && !h.friends) this.glow({ x: m.x, y: m.y + 1.8, z: m.z }, 3); } this.say(p, 'For me? They are lovely.'); } },
      ...(this.shy ? [] : h.friends ? [{ name: 'Say you would like more', note: 'If they feel the same.', run: () => { if (p.taken) return this.say(p, p.taken); h.friends = false; this.say(p, h.fond >= 35 ? 'I hoped you would say that.' : 'Let us see how it goes.'); } }] : [{ name: 'Ask them out', note: 'They may say yes or no.', run: () => this.invite(p) }, { name: 'Say you would rather be friends', note: 'You can change your mind later.', run: () => { h.friends = true; this.say(p, 'I am glad you told me. Friends, then.'); } }]), { name: 'Say goodbye', note: '', run: () => this.say(p, 'See you around.') }]);
  }
  /** Asking out somebody you have only just met. */
  askOut(m: Met) { const g = this.g, p = asPartner(m), l = g.state.d.life; if (p.taken) return this.say(p, p.taken, undefined, m.name); if (m.heart.fond < 9) return this.say(p, 'I hardly know you! Talk to me a little, or ask me to dance first.', undefined, m.name); if (!l.met.some((q) => q.id === m.id)) { l.met = keep(l.met, m); g.toast(`${m.name} is now under People on your phone`, 'good'); } this.invite(p); }
  /** Somebody walks beside you now. */ get company() { return !!this.stroll.who; }
  /** You are engaged to somebody. */ get promised() { const l = this.g.state.d.life; return Object.values(l.love).some((h) => h.ring && !h.friends) || l.met.some((m) => m.heart.ring && !m.heart.friends); }
  /** Whether the player's own character is a woman. */ get her() { const s = this.g.player.skin, r = readRecipe(s); return (r ? r.sex : readLook(s)?.who.sex) === 'women'; }
  /** Puts somebody among the people on the phone. */
  number(w: Who) { const l = this.g.state.d.life; if (w.met && !l.met.some((q) => q.id === w.met!.id)) { l.met = keep(l.met, w.met); this.g.toast(`${w.name} is now under People on your phone`, 'good'); } }
  /** You said yes to somebody who asked you out. They would go anywhere with you. */
  accept(w: Who) {
    const g = this.g; if (w.met) w.met.wish = 'love'; w.h.friends = false; w.h.fond = Math.max(w.h.fond, 30); this.number(w); const p = w.met ? asPartner(w.met) : w.p; if (g.story.run || g.life.busy) return this.say(p, 'You look busy. Call me when you are free!', undefined, w.name);
    g.menus.choose(`Where would you like to go with ${w.name}?`, DATE_IDS.filter((id) => !this.unfit(id) && DATES[id].need <= 45).map((id) => ({ name: DATES[id].name, note: p.likes === id ? `${DATES[id].note} Their favourite.` : DATES[id].note, run: () => { if (!g.state.spend(DATES[id].cost)) return g.toast('Not enough money', 'bad'); this.say(p, 'You have made my day. Let us go!', () => this.start(p, id), w.name); } })).concat([{ name: 'Just walk with me', note: 'No plan. Side by side.', run: () => this.say(p, 'Lead the way.', () => this.along(p), w.name) }]));
  }
  /** Asking out one of the people from the picker. */ askKnown(p: Partner) { this.invite(p); }
  private invite(p: Partner) {
    const g = this.g; if (g.story.run || g.life.busy) return g.toast('Finish what you are doing first', 'bad'); g.menus.choose(`Where would you take ${this.name(p)}?`, DATE_IDS.map((id) => ({ name: DATES[id].name, note: DATES[id].note, run: () => { const h = this.heart(p.id); { const no = this.unfit(id); if (no) return g.toast(no, 'info'); } if (g.state.money < DATES[id].cost) return g.toast('Not enough money', 'bad'); const no = answer(p, h, id, this.now); if (no) return this.say(p, no); this.say(p, p.likes === id ? 'That is my favourite place. Yes!' : 'I would like that.', () => { if (g.state.spend(DATES[id].cost)) this.start(p, id); }); } })));
  }
  /** Why the time of year is wrong for it. */ private unfit(id: DateId) { return id === 'boat' && ICE.on ? 'Mirror Lake is frozen. Go skating, or wait for spring' : id === 'picnic' && inSeason(this.g.sky.season, 3) > 0.4 ? 'Too cold to sit on the grass. Wait for spring' : null; }
  /** The page on the phone: who is where, and how you get on. */
  people() { const g = this.g; g.menus.choose('People', this.list.map((p) => { const q = placeById(p.at), h = g.state.d.life.love[p.id], out = isAround(p, g.sky.hour); return { name: `${this.name(p)}, ${p.age}`, note: `${h ? feeling(h) : 'You have not met'}. ${out ? 'Now at' : `From ${String(p.from).padStart(2, '0')}:00 at`} ${q.name}.`, run: () => { const go = () => { g.travel.head({ name: q.name, x: q.x, z: q.z }); g.toast(`Waypoint set to ${q.name}`, 'info'); }; if (!h || h.fond < 50 || !out || this.stroll.who || g.player.vehicle || g.inside) return go(); g.menus.choose(this.name(p), [{ name: 'Show the way', note: q.name, run: go }, { name: 'Ask them to come and walk with you', note: 'They know a short cut.', run: () => this.along(p) }]); } }; }).concat(g.state.d.life.met.map((m) => ({ name: `${m.name}, ${m.age}`, note: `${feeling(m.heart)}. You met on a dance floor. Call them.`, run: () => this.call(m) })))); }
  /** A phone call to somebody you met by chance. */
  private call(m: Met) {
    const g = this.g, p = asPartner(m), h = m.heart, l = g.state.d.life; if (g.player.vehicle) return g.toast('Park first, then call', 'info'); const out = (id: DateId) => ({ name: DATES[id].name, note: DATES[id].cost ? `$${DATES[id].cost}. As friends.` : 'Free. As friends.', run: () => { if (this.now - h.out < 3) return this.say(p, 'We have only just been out! Soon, though.'); if (!g.state.spend(DATES[id].cost)) return g.toast('Not enough money', 'bad'); this.say(p, 'Good idea. I will be there!', () => this.start(p, id)); } });
    g.menus.choose(`${m.name}, ${m.age}: ${feeling(h)}`, [...(h.fond >= 12 && !this.stroll.who && !g.inside ? [{ name: 'Ask them to come and walk with you', note: 'They know a short cut.', run: () => this.say(p, 'On my way!', () => this.along(p)) }] : []), { name: 'Talk', note: `"${p.hello}"`, run: () => g.menus.choose(m.name, p.topics.map((t, i) => ({ name: t.ask, note: '', run: () => this.say(p, chat(p, h, i, this.now)) }))) },
      ...(h.friends || this.shy ? [{ name: 'Do something together', note: 'An outing with a friend.', run: () => { if (g.story.run || g.life.busy) return g.toast('Finish what you are doing first', 'bad'); g.menus.choose(`Where would you like to go with ${m.name}?`, FUN.map(out)); } }, ...(this.shy ? [] : [{ name: 'Say you would like more', note: 'If they feel the same.', run: () => { const no = p.taken; if (no) return this.say(p, no); h.friends = false; this.say(p, h.fond >= 35 ? 'I hoped you would say that.' : 'Let us see how it goes.'); } }])] : [{ name: 'Ask them out', note: 'They may say yes or no.', run: () => this.invite(p) }, { name: 'Say you would rather be friends', note: 'You can change your mind later.', run: () => { h.friends = true; this.say(p, 'I am glad you told me. Friends, then.'); } }]),
      { name: 'Remove their number', note: 'You will not hear from each other.', run: () => { l.met = l.met.filter((q) => q !== m); g.toast(`${m.name} is no longer in your phone`, 'info'); } }]);
  }
  // ---- Dates -----------------------------------------------------------
  /** The place, and the way the pair faces. */
  private stage(id: DateId): { at: V3; yaw: number } {
    if (id === 'boat') return { at: { x: LAKE.x - 6, y: LAKE.y - 0.1, z: LAKE.z + 4 }, yaw: 2.12 }; if (id === 'fire') { let z = 700; while (z < 1000 && heightAt(-60, z) > 1.5) z += 0.5; return { at: { x: -60, y: 0, z }, yaw: 0 }; }
    if (id === 'picnic') { /* the fullest tree of the park with level, open grass beside it */ const g = this.g, T = blossoms.filter((b) => Math.hypot(b.x, b.z - 220) < 60).sort((a, b) => Math.abs(a.h - 7) - Math.abs(b.h - 7)); for (const r of [2.2, 3.2]) for (const b of T) for (let i = 0; i < 8; i++) { const a = i * 0.785, x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r, y = g.groundAt(x, z); if (Math.abs(g.groundAt(x + 1.5, z) - y) > 0.25 || Math.abs(g.groundAt(x, z + 1.5) - y) > 0.25 || Math.abs(g.groundY({ x, y, z }) - y) > 0.1) continue; let ok = true; for (let k = 0; k < 8 && ok; k++) for (const h of [0.3, 1.2]) { const d = g.phys.ray({ x, y: y + h, z }, { x: Math.sin(k * 0.785), y: 0, z: Math.cos(k * 0.785) }, 5); if (d != null && d < (Math.cos(k * 0.785 - a) > 0.3 ? 4.9 : 1.9)) ok = false; } if (ok) return { at: { x, y: 0, z }, yaw: a }; } return { at: { x: 0, y: 0, z: 200 }, yaw: 0 }; }
    if (id === 'dance') return { at: { x: ROOF.x + 9, y: ROOF.y + 0.03, z: ROOF.z - 4 }, yaw: 0.6 }; if (id === 'wheel') return { at: { x: 180, y: this.g.groundAt(180, 978, 8), z: 978 }, yaw: Math.PI / 2 }; if (id === 'beach') { let z = 700; while (z < 1000 && heightAt(110, z) > 1.1) z += 0.5; return { at: { x: 110, y: 0, z }, yaw: -Math.PI / 2 }; }
    const v = VIEWS.find((q) => q.id === (id === 'dinner' ? 'viewlake' : 'viewwest'))!, back = id === 'dinner' ? 2.2 : 0; return { at: { x: v.x - Math.sin(v.yaw) * back, y: 0, z: v.z - Math.cos(v.yaw) * back }, yaw: v.yaw };
  }
  private start(p: Partner, id: DateId) {
    const g = this.g, d = DATES[id], look = `${p.id}/${d.wear}`; this.leaving = true; this.stroll.stop(); g.combat.holster(); const load = g.cast.want(look);
    void g.hud.fade('', d.name, `With ${this.name(p)}`, () => {
      this.leaving = false; for (const m of this.met.values()) m.c?.dispose(); this.met.clear(); const s = this.stage(id), pl = g.player; g.life.pass((d.hour[0] - g.sky.hour + 24) % 24); g.sky.hour = d.hour[0]; g.sky.weather = 'clear'; g.sky.wet = 0; g.sky.cloud = 0.25; g.holdWeather(240);
      pl.teleport({ x: s.at.x, y: (s.at.y || g.groundAt(s.at.x, s.at.z)) + 0.05, z: s.at.z }, s.yaw); pl.carried = true; const m = this.pal(p.id), b = m ? g.cast.make(m.skin, false, m.v) : g.cast.make(g.cast.ready(look) ? look : `${p.id}/casual`), props: InstancedMesh[] = []; const put = (key: string, f: (q: Geo) => void) => { const m = g.bank.instance(key, f); m.position.set(s.at.x, s.at.y || g.groundAt(s.at.x, s.at.z), s.at.z); m.rotationQuaternion = null; m.rotation.y = s.yaw; props.push(m); }; if (id === 'dinner') put('date-table', table); if (id === 'dance') put('date-lanterns', lanterns); if (id === 'picnic') put('date-picnic', PICNIC); if (id === 'fire') { put('date-embers', EMBERS); put('date-meteor', METEOR); } if (id === 'boat') { put('date-boat', BOAT); put('date-oar', OAR); put('date-floats', FLOATS); }
      this.scene = { p, id, b, t: 0, len: id === 'wheel' ? 24 : id === 'dance' ? 22 : 20, act: 'date', asked: false, at: s.at, yaw: s.yaw, props, from: d.hour[0], to: d.hour[1], said: 0, yes: false, glad: 0 }; pl.stage = (_, dt) => this.pose(dt); this.tap = false; g.hud.cinema(true); const h = this.heart(p.id); went(p, h, id, this.now);
    }, 700, load.then(() => undefined));
  }
  /** Runs while a date is on; everything else waits. */
  update(_dt: number): boolean {
    const g = this.g, s = this.scene; if (!s) { this.tap = false; return this.leaving; } const i = g.input, skip = this.tap || i.hit('interact') || i.hit('jump') || i.hit('enter'); this.tap = false; if (g.player.dead) { this.end(); return true; }
    g.sky.hour = lerp(s.from, s.to, s.act === 'date' ? clamp(s.t / s.len, 0, 1) : 1);
    if (s.act === 'date' && s.id !== 'here' && !s.asked && !g.hud.talking) { const w = WORDS[s.id], n = s.said; if (n < w.length && s.t > (n ? s.len * 0.55 : 3.2)) { s.said++; g.hud.talk([{ who: this.name(s.p), text: w[n] }], () => {}); } } if (s.act === 'ring') { if (s.t > 12 || (skip && s.t > 8)) this.finish(); return true; }
    if (s.act === 'date') { if (s.asked && !this.talking) this.finish(); else if (!s.asked && (s.t > s.len || (skip && s.t > 1.2))) { s.asked = true; g.hud.hush(); this.ask(); } } else if (s.act !== 'bye' && s.t > (s.act === 'kiss' ? 7.5 : 6.5)) this.finish(); else if (s.act !== 'bye' && skip && s.t > 1.5) this.finish(); return true;
  }
  private ask() {
    const s = this.scene!, g = this.g, h = this.heart(s.p.id), n = this.name(s.p), go = (c: Close) => () => { const no = closer(s.p, h, c); if (no) { this.talking = true; g.hud.talk([{ who: n, text: no }], () => { this.talking = false; }); return; } shared(h, c); this.after(c); };
    if (h.friends || this.shy) return g.menus.choose(`${n} smiles`, [{ name: 'Hug', note: 'As good friends do.', run: () => { shared(h, 'hands'); this.after('hug'); } }, { name: 'Say goodnight', note: 'It was a good evening.', run: () => this.finish() }]);
    g.menus.choose(`${n} looks at you`, [...(s.id === 'beach' || s.id === 'sunset' ? [] : [{ name: 'Hold hands', note: '', run: go('hands') }]), { name: 'Hug', note: '', run: go('hug') }, { name: 'Lean in for a kiss', note: 'They may lean in too, or not.', run: go('kiss') }, { name: 'Say goodnight', note: 'It was a good evening as it is.', run: () => this.finish() }]);
  }
  /** On to the last moment of the evening, on dry land. */
  private after(c: Close) { const s = this.scene!; s.act = c; s.t = 0; s.glad = 0; if (s.id === 'boat') this.ashore(s); this.g.audio.check(); }
  private ashore(s: Scene) { const v = VIEWS.find((q) => q.id === 'viewlake')!; s.at = { x: v.x, y: 0, z: v.z }; s.yaw = v.yaw; }
  private finish() { const s = this.scene, g = this.g; if (!s || s.act === 'bye') return; if (s.id === 'here') return this.end(); s.act = 'bye'; const n = this.name(s.p), h = this.heart(s.p.id); void g.hud.fade('', feeling(h), `You and ${n}`, () => { this.end(); }, 700); }
  private end() { const s = this.scene, g = this.g, pl = g.player; if (!s) return; this.scene = null; env.vec('eKey', 0, 1, 0, 0); const still = s.id === 'here' && !pl.dead; if (!still) s.b.dispose(); else { s.b.posing = null; s.b.closed = 0; s.b.regard = null; } if (s.id === 'boat' && s.act === 'bye' && s.at.y) this.ashore(s); for (const m of s.props) g.bank.release(m); pl.stage = null; pl.carried = false; pl.char.posing = null; pl.char.clasp = null; pl.char.regard = null; pl.char.closed = 0; const y = s.at.y || g.groundAt(s.at.x, s.at.z); pl.teleport({ x: s.at.x + Math.cos(s.yaw) * (ASIDE[s.id] ?? 0), y: y + 0.1, z: s.at.z - Math.sin(s.yaw) * (ASIDE[s.id] ?? 0) }, s.yaw); if (still) this.stroll.take(s.p, s.b, { x: s.at.x - Math.cos(s.yaw) * 0.6, y, z: s.at.z + Math.sin(s.yaw) * 0.6 }); else { pl.stamina = 1; pl.health = 100; } g.hud.cinema(false); g.camera.shot = null; g.camera.yaw = s.yaw; g.camera.cut(); void g.save(); }
  reset() { if (this.scene) this.end(); this.stroll.stop(); for (const m of this.met.values()) m.c?.dispose(); this.met.clear(); this.near = null; this.talking = false; }
  /** Puts both people and the camera where they belong at this moment. */
  private pose(dt: number) {
    const g = this.g, s = this.scene; if (!s) return; s.t += dt; const a = g.player.char, b = s.b, t = s.t, k = clamp(t / s.len, 0, 1), O = { ...s.at }, ha = this.eyes(a), hb = this.eyes(b); let Y = s.yaw; a.setVisible(true); a.closed = b.closed = 0; a.clasp = b.clasp = null; a.regard = b.regard = null;
    let base = s.at.y || null; const G = (x: number, z: number) => base ?? g.groundAt(x, z), W = (l: number, h: number, f: number): V3 => { const x = O.x + Math.cos(Y) * l + Math.sin(Y) * f, z = O.z - Math.sin(Y) * l + Math.cos(Y) * f; return { x, y: mid + h, z }; }; let mid = G(O.x, O.z);
    const put = (c: Character, l: number, f: number, turn: number, lift = 0) => { const p = W(l, 0, f); c.place(p.x, G(p.x, p.z) + lift, p.z, Y + turn); }, shot = (e: P3, at: P3, fov: number) => { g.camera.shot = { eye: W(...e), at: W(...at), fov }; };
    const moment = s.act === 'bye' ? this.last : (this.last = s.act) as 'date' | 'ring' | Close; const paired = (kind: 'hug' | 'kiss' | 'dance', q: number) => { const e = embrace(kind, q, t, ha, hb); a.play('idle'); b.play('idle'); a.posing = e.a; b.posing = e.b; put(a, 0, -e.gap / 2, 0, a.heels); put(b, 0, e.gap / 2, Math.PI, b.heels); };
    if (moment === 'ring') this.vow(s, t, W, put, shot, ha, hb); else if (moment === 'date') {
      a.posing = b.posing = null;
      if (s.id === 'picnic' || s.id === 'fire') {
        const warm = s.id === 'fire', half = warm ? 0.27 : 0.44; a.play('idle'); b.play('idle'); const sit = heads(t, warm && !this.heart(s.p.id).friends && !this.shy ? smooth(0.45, 0.6, k) : 0, warm); a.posing = sit.a; b.posing = sit.b; put(a, half, 0, warm ? -0.04 : -0.4, 0.02); put(b, -half, 0, warm ? 0.04 : 0.4, 0.02);
        if (warm) { const e = W(0, 0.1, 1.75); if ((this.puff -= dt) < 0) { this.puff = 0.06; g.fx.logs(e); } const m = s.props[1], u = ((t + 3) % 8) / 0.9, on = u < 1; m.setEnabled(on); if (on) { set(m, W(lerp(30, -26, u), lerp(46, 30, u), 74)); m.rotation.y = Y; m.rotation.z = 0.28; } if (k < 0.32) shot([lerp(-3, -2, k * 3), 1.1, 3.6], [0, 0.72, 0.3], 0.66); else if (k < 0.66) shot([0.25, 1.35, -2.7], [0, 1.35, 3], 0.9); else shot([lerp(1.5, 1.2, k), 0.95, 1.55], [0, 0.72, 0], 0.55); }
        else { if ((this.puff -= dt) < 0) { this.puff = 0.35; g.fx.petals(W(0, 3.6, 0), 3, 3.4); } if (Math.sin(t * 0.7) > -0.1) a.regard = W(-half, 0.86, 0); if (Math.sin(t * 0.7 + 1) > -0.3) b.regard = W(half, 0.86, 0); if (k < 0.4) shot([lerp(3.2, 1.8, k * 2.5), 1.0, 5.4], [0, 1.75, 0], 0.8); else if (k < 0.72) shot([-1.3, 0.95, 1.5], [0.25, 0.7, 0], 0.55); else shot([1.25, 0.98, 1.5], [-0.25, 0.7, 0], 0.55); }
      } else if (s.id === 'boat') {
        const way = t * 0.28, bob = Math.sin(t * 1.1) * 0.02, st = Math.sin(t * 1.5), dip = Math.cos(t * 1.5); O.x += Math.sin(Y) * way; O.z += Math.cos(Y) * way; mid = base! + bob; base = mid; a.play('sit'); b.play('sit'); put(a, 0, -0.5, 0); put(b, 0, 0.74, Math.PI); a.posing = ACTS.row(st, dip); b.regard = W(0, 1.3, -0.5); if (Math.sin(t * 0.5) > 0) a.regard = W(0, 1.25, 0.74);
        const [hull, oar] = s.props; set(hull, W(0, 0, 0)); hull.rotation.z = Math.sin(t * 0.9) * 0.015; set(oar, W(0, 0.52, 0.02)); oar.rotation.y = Y; oar.rotation.x = -dip * 0.1 - 0.02; const r = s.yaw, c = Math.cos(r), q = Math.sin(r); for (const e of [0, 1]) { const L = LIGHTS[(this.beat + e * 23) % LIGHTS.length], x = s.at.x + L.x * c + L.z * q, z = s.at.z - L.x * q + L.z * c; this.lamp({ x, y: s.at.y + 0.28, z }, 0.3, 1.3); } if (this.beat++ % 20 === 0) { const q = W(0, 1.02, 2.14); this.lamp(q, 0.2, 0.9); }
        if (k < 0.4) shot([lerp(4.6, 3.4, k * 2.5), 1.5, lerp(3.4, 2.2, k * 2.5)], [0, 0.75, 0], 0.72); else if (k < 0.7) shot([0.42, 1.42, -1.5], [-0.04, 0.95, 0.8], 0.6); else shot([-0.5, 1.4, 1.75], [0.04, 0.98, -0.5], 0.58);
      } else
      if (s.id === 'beach' || s.id === 'sunset') {
        const walk = s.id === 'beach', pals = this.heart(s.p.id).friends || this.shy; if (walk) { const d = t * 1.15, x = O.x - d; let z = O.z - 14; while (z < O.z + 30 && heightAt(x, z) > 1.1) z += 0.25; this.edge = this.edge == null || t < 0.1 ? z : this.edge + (z - this.edge) * Math.min(1, dt * 0.8); O.x = x; O.z = this.edge; mid = G(O.x, O.z); }
        const swing = walk ? Math.sin(t * 4.6) * 0.07 : 0, half = pals ? 0.42 : 0.29; for (const [c, q, side] of [[a, 1, 'R'], [b, -1, 'L']] as const) { put(c, half * q, 0, 0); c.clasp = pals ? null : { side, at: [-half * q, 0.84, 0.04 + swing] }; c.play(walk ? 'walk' : 'idle', 1.15 / 1.5); }
        const look = Math.sin(t * 0.55) > 0.1; if (look) b.regard = W(half, ha, 0.0); if (Math.sin(t * 0.55 + 0.6) > 0.35) a.regard = W(-half, hb, 0);
        if (walk) { if (k < 0.5) shot([3.4 - k * 1.2, 1.5, 2.6 - k * 2], [0, 1.15, 0], 0.72); else shot([0.5, 1.75, -3.4 - k], [0, 1.2, 3], 0.72); } else if (k < 0.45) shot([lerp(0.9, -0.3, k * 2), 1.65, -3.3], [0, 1.5, 8], 0.8); else shot([lerp(-1.5, -1.1, k), 1.62, lerp(1.75, 1.5, k)], [0, 1.45, 0], 0.6);
      } else if (s.id === 'dinner') { put(a, 0, -0.86, 0); put(b, 0, 0.86, Math.PI); a.play('sit'); b.play('sit'); a.regard = W(0, 1.62, 0.86); b.regard = W(0, 1.62, -0.86); /* both sit, so level eyes meet */ if (k < 0.4) shot([lerp(3.4, 2.8, k), 1.45, lerp(-1.4, -0.9, k)], [0, 0.85, 0.1], 0.62); else if (k < 0.7) shot([0.5, 1.28, -1.55], [-0.02, 1.08, 0.86], 0.5); else shot([-0.5, 1.28, 1.55], [0.02, 1.1, -0.86], 0.5); }
      else if (s.id === 'wheel') { const p = g.wheel.pod(g.time, 0), up = p.y - 1.72; a.play('sit'); b.play('sit'); a.place(p.x + 0.29, up, p.z - 0.2, 0); b.place(p.x - 0.29, up, p.z - 0.2, 0); a.regard = { x: p.x - 0.29, y: up + 1.6, z: p.z }; if (Math.sin(t * 0.6) > -0.2) b.regard = { x: p.x + 0.29, y: up + 1.6, z: p.z }; const o = Math.sin(t * 0.12) * 0.7; g.camera.shot = k < 0.3 ? { eye: { x: p.x + 9, y: p.y + 1, z: p.z + 13 }, at: { x: p.x, y: p.y - 0.8, z: p.z }, fov: 0.7 } : { eye: { x: p.x + o * 0.5, y: p.y - 0.5, z: p.z + 1.35 }, at: { x: p.x, y: p.y - 0.66, z: p.z - 0.2 }, fov: 0.8 }; }
      else { Y = s.yaw + t * 0.32; if (s.id === 'here' && t > 5 * (s.glad + 1)) { s.glad++; this.glow(W(0, 1.8, 0), 3); } if (s.dance) { const e = couple(s.dance, (t * DANCES[s.dance].bpm) / 60, 1, ha, hb), y = s.yaw; Y = y; for (const [c, q, o] of [[a, e.a, e.sa], [b, e.b, e.sb]] as const) { c.play('idle'); c.posing = o; put(c, q.x, q.z, q.yaw, c.heels); } } else paired('dance', 1); const c = s.yaw - 0.5 + t * 0.06, r = k < 0.35 ? 3.6 : 2.1; g.camera.shot = { eye: { x: O.x + Math.sin(c) * r, y: mid + (k < 0.35 ? 1.5 : 1.62), z: O.z + Math.cos(c) * r }, at: { x: O.x, y: mid + (k < 0.35 ? 1.15 : 1.4), z: O.z }, fov: 0.62 }; }
    } else {
      if (s.id === 'beach') { O.x -= 1.15 * Math.min(s.len, 20); O.z = this.edge ?? O.z; } { const q = ASIDE[s.id] ?? 0; O.x += Math.cos(Y) * q; O.z -= Math.sin(Y) * q; } { /* the heart of it */ const full = moment === 'kiss' ? 3 : 1.9; if (t > full && s.glad < 1) { s.glad = 1; this.glow(W(0, 1.75, 0), moment === 'kiss' ? 9 : 4); if (moment === 'kiss') g.fx.petals(W(0, 3.4, 0), 14, 3.4); } } mid = G(O.x, O.z); Y = s.yaw + Math.PI / 2; const q = smooth(0.3, moment === 'kiss' ? 3.2 : 2, t);
      if (moment === 'hands') { a.posing = b.posing = null; put(a, 0, -0.42, 0); put(b, 0, 0.42, Math.PI); a.play('idle'); b.play('idle'); a.clasp = { side: 'R', at: [-0.12, 1.0, 0.4] }; b.clasp = { side: 'L', at: [0.12, 1.0, 0.44] }; a.regard = W(0, hb, 0.42); b.regard = W(0, ha, -0.42); } else { paired(moment, q); a.closed = b.closed = smooth(moment === 'kiss' ? 2.2 : 1.6, moment === 'kiss' ? 3 : 2.6, t); }
      const c = lerp(0.35, -0.15, clamp(t / 7, 0, 1)), r = moment === 'kiss' ? lerp(1.7, 1.15, smooth(0, 5, t)) : lerp(2.3, 1.8, smooth(0, 5, t)), h = (ha + hb) / 2; shot([Math.cos(c) * r, h + 0.02, Math.sin(c) * r], [0, h - (moment === 'kiss' ? 0.06 : 0.2), 0], 0.6);
    }
    { /* after dark a soft light from the camera's side falls on both faces */ const q = g.camera.shot!, near = s.id === 'fire' && moment === 'date', x = near ? Math.sin(Y) : q.eye.x - q.at.x, z = near ? Math.cos(Y) : q.eye.z - q.at.z, d = Math.hypot(x, z) || 1; env.vec('eKey', ((x - z * 0.5) / d) * 0.75, 0.55, ((z + x * 0.5) / d) * 0.75, s.id === 'fire' ? (moment === 'date' ? 2.75 : 2.5) + Math.sin(t * 11) * 0.05 + Math.sin(t * 6.3) * 0.05 : s.id === 'here' ? 0.4 * g.sky.night : s.id === 'boat' ? 2.5 + Math.sin(t * 5) * 0.02 : s.id === 'dance' || s.id === 'wheel' ? 0.42 : s.id === 'dinner' ? 0.3 : 0); }
    b.update(dt);
  }
  /** A lit lantern: its glow lies just before it as the camera sees it. */
  private lamp(p: V3, r: number, size: number) { const g = this.g, e = g.camera.shot?.eye ?? g.camera.eye, d = Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) || 1, k = r / d, q = { x: p.x + (e.x - p.x) * k, y: p.y + (e.y - p.y) * k, z: p.z + (e.z - p.z) * k }; for (const u of [1, 0.55, 0.4]) g.fx.lamp(q, size * u); }
  private puff = 0; private beat = 0;
  /** The question, on one knee. */
  private vow(s: Scene, t: number, W: (l: number, h: number, f: number) => V3, put: (c: Character, l: number, f: number, turn: number, lift?: number) => void, shot: (e: P3, at: P3, fov: number) => void, ha: number, hb: number) {
    const g = this.g, a = g.player.char, b = s.b, h = this.heart(s.p.id), n = this.name(s.p); a.play('idle'); b.play('idle'); const up = smooth(7.2, 8.4, t); if (up < 0.02) { a.posing = ACTS.kneel(smooth(0.2, 1.5, t), smooth(1.4, 2.3, t)); b.posing = ACTS.moved(smooth(2.2, 3, t), hb); put(a, 0, -0.42, 0); put(b, 0, 0.42, Math.PI, b.heels); b.regard = W(0, 1.2, -0.3); a.regard = W(0, hb, 0.42); }
    else { const e = embrace('hug', up, t, ha, hb); a.posing = e.a; b.posing = e.b; put(a, 0, -e.gap / 2, 0, a.heels); put(b, 0, e.gap / 2, Math.PI, b.heels); a.closed = b.closed = smooth(8.4, 9, t); }
    const box = s.props[0]; box.setEnabled(t > 1.5 && up < 0.02); set(box, W(0, 0.97, -0.03)); box.rotationQuaternion = null; box.rotation.y = s.yaw;
    if (t > 4.2 && !s.yes) { s.yes = true; h.ring = true; h.fond = 100; g.audio.check(); g.hud.talk([{ who: n, text: 'Yes. Yes, of course, yes!' }], () => {}); this.glow(W(0, 1.8, 0.2), 10); const c = W(0, 46, -70); (this.party ??= new Fireworks(g, c)).at = c; this.cheer = 16; } if (t > 8 && s.glad < 1) { s.glad = 1; this.glow(W(0, 1.8, 0), 10); g.fx.petals(W(0, 3.4, 0), 18, 3.4); g.hud.big('Engaged', 4, `You and ${n}`); void g.save(); }
    if (t < 3.6) shot([2.5, 1.2, lerp(-0.9, -0.3, t / 3.6)], [0, 0.98, 0], 0.66); else if (t < 7.2) shot([1.15, 1.25, -1.15], [0, 1.3, 0.3], 0.6); else shot([1.4, 1.35, 3.6], [0, 1.9, 0], 0.85);
  }
  private last: 'date' | 'ring' | Close = 'date'; private edge: number | null = null;
  private eyes(c: Character) { return (c.sex === 'women' || c.who.her ? 1.57 : 1.66) * c.root.scaling.x + c.heels; }
}
