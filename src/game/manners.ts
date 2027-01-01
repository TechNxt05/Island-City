import type { Game } from './game';
import type { Character } from '../entities/character';
import { damp, dist2, wrapAngle } from '../core/math';
import { FRONT } from '../world/parade';
import { HOMESTEADS as COTS } from '../world/homesteads';
import { PORTERS } from '../world/station';
import type { Ped } from './peds';
import { GROUPS } from './goto';
import { JOBS, JOKES, LATER, LAUGH, LOVES, WARMTH, own, type Topic } from './chatter';
import { Crowd, type Live } from '../resort/crowd';

/* How people greet: a wave, a nod, a handshake, a word. Only some people do; the rest mind their own business. */
export type Gesture = 'wave' | 'nod' | 'bow' | 'shake' | 'thumb';
export const LASTS: Record<Gesture, number> = { thumb: 1.9, wave: 2.1, nod: 0.9, bow: 1.7, shake: 2.6 };
/** How far apart two people stand while they shake hands. */
export const GAP = 0.76;
const ease = (k: number) => { const q = Math.max(0, Math.min(1, k)); return q * q * (3 - 2 * q); };
/** What the body does at a moment of a gesture: the right wrist in metres from the feet, how much it counts, and a bend of head and back in radians. */
export function gesture(kind: Gesture, t: number, tall = 1): { at: [number, number, number]; k: number; nod: number; bow: number; roll: number } {
  const L = LASTS[kind], k = ease(t / 0.34) * ease((L - t) / 0.42);
  if (kind === 'wave') return { at: [-0.44 - Math.sin((t - 0.3) * 11) * 0.09, 1.52 * tall, 0.13], k, nod: 0.05 * k, bow: 0, roll: 1.35 };
  if (kind === 'shake') { const up = t > 0.6 && t < L - 0.6 ? Math.sin((t - 0.6) * 10.5) * 0.035 : 0; return { at: [-0.022, 1.02 + up, GAP / 2 - 0.03], k: ease(t / 0.55) * ease((L - t) / 0.5), nod: 0.1 * k, bow: 0.05 * k, roll: 0 }; }
  if (kind === 'thumb') return { at: [-0.2, 1.2 * tall, 0.4], k, nod: 0.12 * Math.sin(Math.PI * Math.min(1, t / L)), bow: 0, roll: 1.4 };
  const n = Math.sin(Math.PI * Math.min(1, t / L)); return { at: [0, 0, 0], k: 0, nod: kind === 'bow' ? n * 0.22 : n * 0.3, bow: kind === 'bow' ? n * 0.3 : 0, roll: 0 };
}
/** Whether this one of many is the friendly sort: about `share` of them, always the same ones. */
export const friendly = (n: number, share: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v) < share; };
/** The greeting that suits the hour. */
export const hail = (hour: number) => (hour < 4 || hour >= 18 ? 'Good evening' : hour < 12 ? 'Good morning' : 'Good afternoon');

const HELLO: Record<string, string> = { diner: 'Hello! Sit anywhere you like.', clothes: 'Hi! Tell me if you need another size.', store: 'Hi there.', bank: 'Good day. How may I help you?', jewel: 'Welcome to Tidewater. Do look around.', club: 'Glad you made it!', casino: 'Good luck tonight.', bar: 'Hey. What can I get you?', gym: 'Hi! Ready to train?', hospital: 'Hello. Take a seat, we will see you soon.', office: 'Welcome to Meridian Tower.', mall: 'Welcome to the Galleria!', hotel: 'Welcome! It is good to have you here.', seaside: 'Welcome to the Saltwind!' };
for (const c of COTS) HELLO[c.id] = c.hello;
const BYE: Record<string, string> = { diner: 'Bye! Come back hungry.', store: 'Bye now.', bank: 'Thank you. Goodbye.', gym: 'Good work today. Bye!', bar: 'See you around.', casino: 'Goodbye, and come again.', hospital: 'Goodbye. Look after yourself.' };
for (const c of COTS) BYE[c.id] = c.bye;
const HI = ['Hi!', 'Hello!', 'Hey there.', 'Nice day, isn’t it?', 'How are you?'], WET = ['Hi! Awful rain.', 'Hello. Stay dry!'], ANSWER = ['Hello! Nice to meet you.', 'Hi! Good, thank you.', 'Hey! Having a good day?', 'Oh, hello!'], SHAKEN = ['A pleasure.', 'Nice to meet you.', 'Good to know you.'], PART = ['Bye! Take care.', 'See you!', 'Goodbye!', 'Have a good one.'];
const WELL = ['Very well, thanks. And you?', 'Can’t complain. The sea helps.', 'A bit tired. Good tired.', 'Better now somebody asked!'], WELL_WET = ['Wet! But well.', 'I should have brought an umbrella.'], TIP = ['You have to see this:', 'My favourite?', 'If you have an afternoon:'], KIND = ['Oh! That made my day.', 'How nice of you. Thank you!', 'Ha, thank you. You too!'];
/** One in seven people comes up to talk, and another one in seven asks you out, if they could like you. Everybody answers. */
export const FIRST_OUT = 1 / 7, FIRST_IN = 1 / 7, SWEET = 1 / 7;
/** Whether somebody is one of those who ask for a date. Nobody is both. */
export const sweet = (n: number) => !friendly(n, FIRST_IN) && friendly(n + 4111, SWEET / (1 - FIRST_IN));
const OPEN = ['Hi! Are you new around here?', 'Hello! You look like good company.', 'Hey! Have you seen the view from the hill?', 'Excuse me, lovely day, isn’t it?', 'Hi there! I like your style.'], FLIRT = ['Excuse me... I had to come and say hello. Would you go out with me?', 'Hi. I hope this is not too bold. Can I take you on a date?', 'I saw you from over there. Would you like to do something together tonight?', 'You have a lovely smile. Are you free this evening?'];
const MEET: [string, string][] = [['Hey! Long time.', 'Too long! How are you?'], ['Good to see you!', 'You too!'], ['There you are!', 'Sorry, I am late.'], ['Hi! How is the family?', 'All well, thanks.']];
const one = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

interface Act { c: Character; kind: Gesture; t: number }
interface Word { c: Character; el: HTMLElement; t: number }
interface Meeting { a: Ped; b: Ped; t: number; stage: number; line: [string, string] }
/** Somebody who stands at a door. */
interface Door { id: string; c: Character; x: number; y: number; z: number; yaw: number; name: string; hi: boolean; bye: number }
/** Somebody the player can greet now. */
interface Near { c: Character; x: number; y: number; z: number; key: object; ped?: Ped; /** Somebody who belongs to a place: what they are and what they know. */ local?: { name: string; line?: string }; free: boolean; turn: (yaw: number, dt: number) => void }
interface Shake { n: Near; t: number; x: number; z: number }

export class Manners {
  private acts: Act[] = []; private words: Word[] = []; private meeting: Meeting | null = null; private meetT = 8; private streetT = 0; private door: Door | null = null; private doorT = 0; private talks = new WeakMap<object, { stage: number; t: number }>(); private shake: Shake | null = null; private lookT = 0; private near: Near | null = null;
  private room = ''; private inT = 0; private hi = false; private far = false; private bye = false; private said = new Set<object>();
  constructor(private g: Game) {}
  /** Nobody is polite to somebody with a gun, or with the police after them. */
  private get calm() { const g = this.g; return !g.police.wanted.stars && !g.player.dead && !g.player.vehicle && !g.player.swimming && g.combat.current === 'fists' && !g.combat.fighting && !g.life.timing && !g.romance.active && !g.partners.on; }

  // ---- Gestures and words ----------------------------------------------
  act(c: Character, kind: Gesture) { this.rest(c); this.acts.push({ c, kind, t: 0 }); }
  private rest(c: Character) { const i = this.acts.findIndex((a) => a.c === c); if (i < 0) return; this.acts.splice(i, 1); c.clasp = null; c.showing = ''; c.claspK = 1; c.nod = c.bow = 0; }
  /** Shows a few words above somebody's head. */
  say(c: Character, text: string) {
    const old = this.words.findIndex((w) => w.c === c); if (old >= 0) this.drop(old); if (this.words.length > 3) this.drop(0); const el = document.createElement('div'); el.className = 'word'; el.textContent = text; el.style.opacity = '0'; this.g.hud.root.append(el); this.words.push({ c, el, t: 1.5 + text.length * 0.055 });
  }
  private drop(i: number) { this.words[i].el.remove(); this.words.splice(i, 1); }
  private play(dt: number) {
    for (const a of [...this.acts]) { a.t += dt; if (a.t >= LASTS[a.kind] || a.c.mesh.isDisposed() || a.c.posing || a.c.riding) { this.rest(a.c); continue; } const q = gesture(a.kind, a.t, a.c.root.scaling.x / 0.97); a.c.nod = q.nod; a.c.bow = q.bow; if (q.k > 0.001) { a.c.clasp = { side: 'R', at: q.at, roll: q.roll, pole: a.kind === 'wave' ? [-0.75, -1, 0.05] : undefined }; a.c.showing = a.kind; a.c.claspK = q.k; } else a.c.clasp = null; }
    const g = this.g, e = g.camera.eye; for (let i = this.words.length - 1; i >= 0; i--) { const w = this.words[i]; w.t -= dt; if (w.t <= 0 || w.c.mesh.isDisposed() || !w.c.root.isEnabled()) { this.drop(i); continue; } const p = w.c.root.position, y = p.y + 1.98 * w.c.root.scaling.y, d = Math.hypot(p.x - e.x, y - e.y, p.z - e.z), s = g.toScreen({ x: p.x, y, z: p.z }), on = !!s && d < 26; w.el.style.opacity = on ? String(Math.min(1, w.t * 4) * Math.min(1, (26 - d) / 5)) : '0'; if (s) w.el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-100%)`; }
  }

  // ---- In the street ----------------------------------------------------
  /** A passer-by with time for a word. True once they have said it. */
  passing(p: Ped, away: number, dt: number) {
    const g = this.g, pl = g.player; void dt; if ((!p.warm && !p.sweet) || p.come || p.meet || p.fare || p.car || (p.hail ?? 0) > 0 || this.streetT > 0 || away > 13 || pl.speed > 4.6 || !this.calm || this.shake || Math.abs(p.y - pl.pos.y) > 0.8 || (p.sweet && !this.fancies(p.c))) return;
    if (g.phys.ray({ x: p.x, y: p.y + 1, z: p.z }, { x: pl.pos.x - p.x, y: 0, z: pl.pos.z - p.z }, 0.95) != null) return; p.come = 11; p.mode = 'walk'; this.streetT = 9;
  }
  /** Still on the way to somebody? They turn back if it is no good time. */
  coming(p: Ped) { return this.calm && !this.shake && this.g.player.speed < 5.2; }
  /** They have come up to you, and say what they came for. */
  arrive(p: Ped) { p.come = 0; p.mode = 'idle'; p.t = 15; p.hail = 240; this.streetT = 12; this.opens(p.c, p, !!p.sweet); }
  /** Could this one ask you out? Not while you play as somebody who really lives, or have company. */
  private fancies(c: Character) { const r = this.g.romance; return !r.shy && !r.company && !r.promised && !c.busy && c.who.her !== r.her; }
  /** Somebody waiting for an answer. */
  private asker: { c: Character; t: number } | null = null;
  private opens(c: Character, key: object, love: boolean) { const g = this.g; this.talks.set(key, { stage: 1, t: 16 }); this.act(c, love || Math.random() < 0.6 ? 'wave' : 'nod'); if (love) { this.asker = { c, t: 16 }; this.say(c, one(FLIRT)); } else this.say(c, Math.random() < 0.25 ? `${hail(g.sky.hour)}!` : g.sky.wet > 0.4 ? one(WET) : one(OPEN)); }
  /** What you can answer. All of it is fine with them. */
  private reply(n: Near) {
    const g = this.g, w = g.partners.who(n.c), c = n.c, hear = (t: string, k: Gesture = 'nod') => { if (n.ped) n.ped.t = 4; this.act(c, k); this.say(c, t); }; this.asker = null; this.named.add(c); const o = c.root.position; if (!g.player.deck) g.player.yaw = Math.atan2(o.x - g.player.pos.x, o.z - g.player.pos.z);
    g.menus.choose(`${w.name} asks you out`, [{ name: 'Yes, with pleasure', note: 'Choose where to go together.', run: () => g.romance.accept(w) }, { name: 'Dance with me first', note: 'Right here.', run: () => { w.h.fond = Math.max(w.h.fond, 14); this.rest(c); g.partners.invite(c); } }, { name: 'Another day. Let us swap numbers', note: `${w.name} will be under People on your phone.`, run: () => { g.romance.number(w); hear('Then I will call you!', 'bow'); } }, { name: 'As friends, gladly', note: '', run: () => { w.h.friends = true; w.h.fond = Math.max(w.h.fond, 15); g.romance.number(w); hear('I would like that too.'); } }, { name: 'No, thank you', note: 'Kindly said.', run: () => hear('That is all right. Have a lovely day!') }]);
  }
  /** People of a place, and guests in a room, who speak first when you come near. */
  private callers(dt: number) {
    const g = this.g, f = g.player.here; if (this.asker && (this.asker.t -= dt) <= 0) this.asker = null; if (this.streetT > 0 || !this.calm || this.shake || g.player.speed > 4.6) return;
    for (const w of Crowd.all) for (const q of w.live) { const d = Math.hypot(q.x - f.x, q.z - f.z); if (d > 7 || q.c.busy || this.spoke.has(q.e) || Math.abs(q.e.y - f.y) > 0.8) continue; const n = Math.round(q.e.x * 3 + q.e.z * 7), love = sweet(n) && this.fancies(q.c); if (!love && !friendly(n, FIRST_OUT)) continue; const free = !q.e.way && (!q.e.clip || q.e.clip === 'idle'); if (d > 2.4 && free && !q.goal) { q.goal = { x: f.x + ((q.x - f.x) / d) * 1.5, z: f.z + ((q.z - f.z) / d) * 1.5, home: false }; continue; } if (d < 2.6) { this.spoke.add(q.e); this.streetT = 10; return this.opens(q.c, q, love); } }
  }
  private spoke = new WeakSet<object>();
  /** Now and then two people who know each other stop, shake hands, talk and go their ways. */
  private meet(dt: number) {
    const g = this.g, m = this.meeting; if (!m) {
      this.meetT -= dt; if (this.meetT > 0 || g.inside || g.player.vehicle) return; this.meetT = 0.4; const f = g.focus, L = g.peds.list.filter((p) => p.mode === 'walk' && !p.down && !p.fare && !p.r.busy && (p.hail ?? 0) <= 0 && dist2(p.x, p.z, f.x, f.z) < 45);
      for (const a of L) if (a.warm) for (const b of L) if (a !== b && dist2(a.x, a.z, b.x, b.z) < 4.5 && Math.abs(a.y - b.y) < 0.5 && g.phys.ray({ x: a.x, y: a.y + 1, z: a.z }, { x: b.x - a.x, y: 0, z: b.z - a.z }, 1) == null) { a.meet = b.meet = true; a.mode = b.mode = 'idle'; a.t = b.t = 30; this.meeting = { a, b, t: 0, stage: 0, line: one(MEET) }; return; } return;
    }
    const { a, b } = m, ok = (p: Ped) => p.mode === 'idle' && !p.down && g.peds.list.includes(p); if (!ok(a) || !ok(b)) return this.part(m, 30); m.t += dt; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, dz);
    a.yaw += wrapAngle(yaw - a.yaw) * damp(7, dt); b.yaw += wrapAngle(yaw + Math.PI - b.yaw) * damp(7, dt); a.c.regard = { x: b.x, y: b.y + 1.6, z: b.z }; b.c.regard = { x: a.x, y: a.y + 1.6, z: a.z };
    if (m.stage === 0) { const s = Math.max(-1, Math.min(1, (d - GAP) * 4)) * dt * 0.55; for (const [p, k] of [[a, 1], [b, -1]] as const) { p.x += (dx / d) * s * k; p.z += (dz / d) * s * k; p.stroll = Math.abs(d - GAP) > 0.1; } if (Math.abs(d - GAP) < 0.03 && m.t > 0.8) { m.stage = 1; m.t = 0; a.stroll = b.stroll = false; this.act(a.c, 'shake'); this.act(b.c, 'shake'); this.say(a.c, m.line[0]); } else if (m.t > 7) this.part(m, 20); }
    else if (m.stage === 1 && m.t > 1.2) { m.stage = 2; this.say(b.c, m.line[1]); }
    else if (m.stage === 2 && m.t > LASTS.shake + 0.3) { m.stage = 3; a.c.act('talk', 1); }
    else if (m.stage === 3 && m.t > LASTS.shake + 3) { m.stage = 4; b.c.act('talk', 1); }
    else if (m.stage === 4 && m.t > LASTS.shake + 6) { m.stage = 5; this.act(a.c, 'wave'); this.act(b.c, 'wave'); this.say(a.c, 'See you!'); }
    else if (m.stage === 5 && m.t > LASTS.shake + 7) { m.stage = 6; this.say(b.c, 'Bye!'); } else if (m.stage === 6 && m.t > LASTS.shake + 8) this.part(m, 60);
  }
  private part(m: Meeting, wait: number) { for (const p of [m.a, m.b]) { p.meet = p.stroll = false; p.hail = wait; if (p.mode === 'idle') { p.mode = 'walk'; p.t = 0; } } this.meeting = null; this.meetT = 14 + Math.random() * 16; }

  // ---- At the door ------------------------------------------------------
  private doors(dt: number) {
    const g = this.g, f = g.player.pos; let d = this.door; if ((this.doorT -= dt) <= 0) { this.doorT = 0.6; const all = [...FRONT.map((q) => ({ id: q.id, name: `the ${q.name.replace(' Hotel', '')}`, x: q.x + Math.cos(q.yaw) * 1.9 + Math.sin(q.yaw) * 0.5, z: q.z - Math.sin(q.yaw) * 1.9 + Math.cos(q.yaw) * 0.5, yaw: q.yaw })), ...PORTERS.map((q) => ({ id: q.name, name: `${q.name} station`, x: q.x, z: q.z, yaw: q.yaw }))].map((q) => ({ ...q, d: dist2(q.x, q.z, f.x, f.z) })).sort((a, b) => a.d - b.d)[0];
      if (d && (g.inside || all.id !== d.id || all.d > 75)) { if (!g.inside || g.inside.room.id !== d.id) { this.rest(d.c); d.c.dispose(); d = this.door = null; } } if (!d && !g.inside && all.d < 62 && g.cast.arrived) { const i = FRONT.findIndex((q) => q.id === all.id), who = i < 0 ? 'men/Waistcoat' : i % 2 ? 'men/Suit' : 'women/Suit'; /* they come out once their uniform is here */ if (!g.cast.crowd.includes(who) && g.time - g.startedAt < 45) return; const c = g.cast.make(who, false, i < 0 ? 0 : i % 4); d = this.door = { id: all.id, c, x: all.x, y: g.groundY({ x: all.x, y: g.groundAt(all.x, all.z) + 0.6, z: all.z }), z: all.z, yaw: all.yaw, name: all.name, hi: false, bye: 0 }; } }
    if (!d || d.c.busy) return; const e = dist2(d.x, d.z, f.x, f.z), at = Math.atan2(f.x - d.x, f.z - d.z), ahead = Math.abs(wrapAngle(at - d.yaw)) < 1.9; d.c.setVisible(!g.inside); if (g.inside) { if (g.inside.room.id === d.id) d.bye = 1; return; }
    if (e > 16) { d.hi = false; if (d.bye !== 1) d.bye = 0; } if (this.calm && this.shake?.n.key !== d) {
      if (d.bye === 1) { if (e < 6) { d.bye = 2; d.hi = true; this.act(d.c, 'wave'); this.say(d.c, 'Goodbye! Enjoy your day.'); } else d.bye = 0; } else if (!d.hi && e < 5.5) { d.hi = true; d.bye = 3; this.act(d.c, 'bow'); this.say(d.c, `${hail(g.sky.hour)}, and welcome to ${d.name}.`); } else if (d.bye === 3 && e > 7.5) { d.bye = 2; this.act(d.c, 'wave'); this.say(d.c, 'Goodbye!'); } }
    const want = e < 6 && ahead ? at : d.yaw, now = this.faced.get(d) ?? d.yaw, turned = now + wrapAngle(want - now) * damp(3, dt); this.faced.set(d, turned); d.c.regard = e < 9 ? { x: f.x, y: f.y + 1.6, z: f.z } : null; d.c.play('idle'); d.c.lazy = e < 22 ? 1 : 4; d.c.update(dt); if (this.shake?.n.key !== d && !d.c.busy) d.c.place(d.x, d.y, d.z, turned);
  }
  private faced = new WeakMap<object, number>();

  // ---- Indoors ----------------------------------------------------------
  /** The one who welcomes people to this storey, and the guests with time for a word. */
  private folk() { const L = this.g.life.folk, host = L.find((p) => p.hp > 0 && p.clip === 'idle' && !p.every) ?? null; return { host, warm: L.filter((p, i) => p !== host && p.hp > 0 && p.clip !== 'crouch' && p.clip !== 'dance' && !p.c.busy && friendly(i + this.room.length * 7 + this.g.level * 13, FIRST_IN)), all: L.filter((p) => p !== host && p.hp > 0 && p.clip !== 'crouch' && p.clip !== 'dance' && !p.c.busy) }; }
  /** Something the host says while you are their guest. */
  tell(text: string) { const { host } = this.folk(); if (host) { this.act(host.c, 'nod'); this.say(host.c, text); } }
  private indoors(dt: number) {
    const g = this.g, r = g.inside?.room, id = r ? r.id + g.level : ''; if (id !== this.room) { this.room = id; this.inT = 0; this.hi = this.far = this.bye = false; this.said.clear(); } if (!r || r.id === 'jail' || !this.calm) return; this.inT += dt; const f = g.player.pos, { host, warm } = this.folk(), up = g.level > 0;
    if (host) { const d = dist2(host.x, host.z, f.x, f.z), see = d < 15; host.c.regard = see ? { x: f.x, y: f.y + 1.6, z: f.z } : null; const inn = FRONT.find((q) => q.id === r.id);
      if (!this.hi && this.inT > 0.9 && d < (up ? 5 : 16)) { this.hi = true; this.act(host.c, d < 5 ? 'bow' : 'wave'); this.say(host.c, up ? `${hail(g.sky.hour)}.` : inn ? `Welcome to the ${inn.name.replace(' Hotel', '')}!` : HELLO[r.id] ?? `${hail(g.sky.hour)}, welcome.`); }
      const out = dist2(r.exit.x, r.exit.z, f.x, f.z); if (out > Math.min(5.5, (r.hz ?? 9) * 0.85)) this.far = true; if (!up && this.hi && this.far && !this.bye && out < 2.9) { this.bye = true; this.act(host.c, 'wave'); this.say(host.c, inn ? 'Goodbye! We hope to see you again.' : BYE[r.id] ?? 'Goodbye! Come back soon.'); } }
    for (const p of warm) { const d = dist2(p.x, p.z, f.x, f.z); p.c.regard = d < 5 ? { x: f.x, y: f.y + 1.6, z: f.z } : null; if (d < 2.6 && !this.said.has(p) && this.streetT <= 0) { this.said.add(p); this.streetT = 6; this.opens(p.c, p, false); } } this.folk().all.forEach((p, i) => { if (dist2(p.x, p.z, f.x, f.z) < 2.6 && !this.said.has(p) && this.streetT <= 0 && sweet(i + this.room.length * 7 + g.level * 13) && this.fancies(p.c)) { this.said.add(p); this.streetT = 10; this.opens(p.c, p, true); } });
  }

  // ---- What the player can do --------------------------------------------
  private find(): Near | null {
    const g = this.g, f = g.player.pos, R = 2.5; let best: Near | null = null, bd = R; const look = (o: { c: Character; x: number; y: number; z: number }, key: object, turn: Near['turn'], free: boolean, more: Partial<Near> = {}) => { if (o.c.busy || o.c.mesh.isDisposed() || !o.c.root.isEnabled()) return; const d = dist2(o.x, o.z, f.x, f.z); if (d < bd && Math.abs(o.y - f.y) < 1 && Math.abs(wrapAngle(Math.atan2(o.x - f.x, o.z - f.z) - g.camera.yaw)) < 1) { bd = d; best = { c: o.c, x: o.x, y: o.y, z: o.z, key, free, turn, ...more }; } }, still = () => {}, at = (c: Character) => ({ c, x: c.root.position.x, y: c.root.position.y, z: c.root.position.z });
    for (const w of Crowd.all) for (const q of w.live) this.crowder(q, look);
    if (g.inside) { const { host } = this.folk(); for (const p of g.life.folk) if (p.hp > 0 && p.clip !== 'crouch') look(p, p, (y, dt) => { if (p.clip === 'idle') p.yaw += wrapAngle(y - p.yaw) * damp(6, dt); }, p.clip === 'idle' && p !== host || p === host); }
    else if (!g.player.deck) { const d = this.door; if (d) look(d, d, (y, dt) => { const w = this.faced.get(d) ?? d.yaw; this.faced.set(d, w + wrapAngle(y - w) * damp(6, dt)); }, true); for (const p of g.peds.list) if (!p.down && !p.meet && !p.fare && (p.mode === 'walk' || p.mode === 'idle')) look(p, p, (y, dt) => { p.yaw += wrapAngle(y - p.yaw) * damp(6, dt); }, true, { ped: p }); for (const b of g.beach.list) for (const m of b.mates) look(at(m.c), m, still, false); }
    for (const c of [...g.life.dancers, ...g.homes.dancers]) look(at(c), c, still, false); return best;
  }
  private crowder(q: Live, look: (o: { c: Character; x: number; y: number; z: number }, key: object, turn: Near['turn'], free: boolean, more?: Partial<Near>) => void) { const p = q.c.root.position; look({ c: q.c, x: p.x, y: p.y, z: p.z }, q, (y, dt) => { if (!q.e.clip || q.e.clip === 'idle') q.yaw += wrapAngle(y - q.yaw) * damp(6, dt); }, !q.e.clip && !q.e.way && !this.g.player.deck, { local: q.e.name ? { name: q.e.name, line: q.e.line } : undefined }); }
  /** Talking to somebody who belongs to a place, whichever way the player looks. */
  local(q: Live) { this.crowder(q, (o, key, turn, free, more) => { this.near = { ...o, key, turn, free, ...more }; }); this.lookT = 0.5; if (this.near) this.talk(this.near); }
  /** Offered when there is nothing else to do: a word with whoever is near. */
  option(): { text: string; run: () => void } | null {
    const n = this.near; if (this.shake) return { text: 'Shaking hands', run: () => {} }; if (!n || n.c.mesh.isDisposed() || !this.calm || (this.talks.get(n.key)?.stage ?? 0) > 2) return null; if (this.asker?.c === n.c) return { text: `Answer ${this.g.partners.who(n.c).name}`, run: () => this.reply(n) }; return { text: n.local ? `Talk to ${/^(Ranger|Captain)/.test(n.local.name) ? n.local.name : 'the ' + n.local.name.toLowerCase()}` : this.named.has(n.c) ? `Talk to ${this.g.partners.who(n.c).name}` : 'Talk', run: () => this.talk(n) };
  }
  /** Whose name you have asked, and what you have talked about. */
  private named = new WeakSet<Character>(); private told = new WeakMap<Character, Set<Topic>>();
  private talk(n: Near) {
    const g = this.g, me = g.player.char, w = g.partners.who(n.c), { p, h } = w, id = p.id + w.name, T = this.talks.get(n.key), first = !T?.stage, set = (stage: number) => this.talks.set(n.key, { stage, t: stage > 2 ? 5 : 22 }), wait = (t: number) => { if (n.ped) { n.ped.mode = 'idle'; n.ped.t = t; n.ped.hail = 80; } }, here = () => !n.c.mesh.isDisposed(), face = () => { const o = n.c.root.position; if (!g.player.deck) g.player.yaw = Math.atan2(o.x - g.player.pos.x, o.z - g.player.pos.z); };
    const kept = (k: Topic) => { const s = this.told.get(n.c) ?? new Set<Topic>(); this.told.set(n.c, s); if (!s.has(k)) { s.add(k); h.fond = Math.min(100, h.fond + WARMTH[k]); } }, hear = (text: string, kind: Gesture = 'nod', k?: Topic) => { set(Math.max(1, T?.stage ?? 1)); wait(12); face(); if (k) kept(k); setTimeout(() => { if (here()) { this.act(n.c, kind); if (kind === 'nod' && !n.c.acting && !n.c.posing) n.c.act('talk', 1); this.say(n.c, text); } }, 450); };
    const back = () => this.talk(n), ask = (name: string, run: () => void) => ({ name, note: '', run }); set(Math.max(1, T?.stage ?? 1)); wait(14); face(); if (first) { this.act(me, 'wave'); this.say(me, one(HI.slice(0, 3))); setTimeout(() => { if (here()) { this.act(n.c, 'nod'); this.say(n.c, one(ANSWER)); } }, 700); }
    const known = this.named.has(n.c) || !!g.state.d.life.met.some((m) => m.id === p.id), love = !g.romance.shy && !w.real, who = known ? w.name : n.local?.name ?? 'Somebody new';
    g.menus.choose(who, [...(n.local?.line ? [{ name: 'Ask about this place', note: 'They know it well.', run: () => { hear(n.local!.line!); g.toast(`${n.local!.name}: ${n.local!.line}`, 'info'); } }] : []),
      { name: 'Ask a question', note: 'Their name, their work, what they love.', run: () => g.menus.choose(who, [...(known ? [] : [ask('What is your name?', () => { this.named.add(n.c); hear(`I am ${w.name}. Nice to meet you!`, 'nod', 'name'); })]), ask('How are you today?', () => hear(one(g.sky.wet > 0.4 ? WELL_WET : WELL), 'nod', 'well')), ask('What do you do?', () => hear(own(JOBS, id), 'nod', 'job')), ask('What do you love doing?', () => hear(own(LOVES, id, 3), 'nod', 'love')), ask('Any plans for later?', () => hear(own(LATER, id, 5), 'nod', 'later')), ask('Do you know a joke?', () => hear(one(JOKES))),
        { name: 'What should I see here?', note: 'They mark it on your map.', run: () => { const a = one(GROUPS.slice(0, 4).flatMap((q) => q.aims)); hear(`${one(TIP)} ${a.name}. ${a.note}.`, 'thumb'); g.travel.aim(a); } }, ask('Never mind', back)]) },
      { name: 'Ask for a dance', note: 'Waltz, salsa, swing and closer ones. Right here.', run: () => { set(1); this.rest(me); this.rest(n.c); g.partners.invite(n.c); } },
      ...(love ? [{ name: 'Ask them out', note: 'A walk, a picnic, dinner. They may say yes or no.', run: () => { set(1); wait(14); if (w.met) g.romance.askOut(w.met); else g.romance.askKnown(p); } }] : []),
      { name: 'Say something kind', note: '', run: () => hear(one(KIND), 'bow', 'kind') }, { name: 'Tell a joke', note: '', run: () => { this.say(me, one(JOKES)); hear(one(LAUGH), 'nod', 'joke'); } },
      ...((T?.stage ?? 1) < 2 && n.free && this.clear(n) ? [{ name: 'Shake hands', note: '', run: () => { set(2); wait(9); this.shake = { n, t: 0, x: n.x, z: n.z }; } }] : []),
      { name: 'Say goodbye', note: '', run: () => { set(3); wait(2); face(); this.act(me, 'wave'); this.say(me, 'Bye!'); setTimeout(() => { if (here()) { this.act(n.c, 'wave'); this.say(n.c, one(PART)); } }, 700); } }]);
  }
  /** The same, but only for somebody the player looks straight at, so that a door close by does not get in the way. */
  first() { const g = this.g, n = this.near, f = g.player.pos; return this.shake || (n && Math.abs(wrapAngle(Math.atan2(n.x - f.x, n.z - f.z) - g.camera.yaw)) < 0.42) ? this.option() : null; }
  /** Nothing between the two, such as a desk. */
  private clear(n: Near) { const f = this.g.player.pos, dx = n.x - f.x, dz = n.z - f.z; return [0.45, 1.0].every((y) => this.g.phys.ray({ x: f.x, y: f.y + y, z: f.z }, { x: dx, y: 0, z: dz }, 0.85) == null); }
  /** Both step up to each other, shake hands, and the other goes back to where they stood. */
  private shaking(dt: number) {
    const s = this.shake; if (!s) return; const g = this.g, pl = g.player, n = s.n, f = pl.pos, m = g.input.axes, stop = !this.calm || n.c.mesh.isDisposed() || (n.ped && (n.ped.mode !== 'idle' || n.ped.down)) || (s.t > 0.3 && Math.hypot(m.x, m.y) > 0.4), back = () => { if (!n.ped && !n.c.mesh.isDisposed()) n.c.place(s.x, n.y, s.z, Math.atan2(f.x - s.x, f.z - s.z)); this.shake = null; };
    if (stop) { this.rest(pl.char); this.rest(n.c); return back(); } const was = s.t; s.t += dt; const dx = s.x - f.x, dz = s.z - f.z, d = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, dz), T = LASTS.shake, near = ease(s.t / 0.6) * (n.ped ? 1 : ease((0.6 + T + 0.7 - s.t) / 0.7)), k = 1 - ((d - GAP) / d) * near, x = f.x + dx * k, z = f.z + dz * k; pl.yaw += wrapAngle(yaw - pl.yaw) * damp(10, dt); pl.planted = 0.2; n.turn(yaw + Math.PI, dt); n.c.regard = { x: f.x, y: f.y + 1.6, z: f.z };
    if (n.ped) { n.ped.x = x; n.ped.z = z; } else n.c.place(x, n.y, z, yaw + Math.PI); if (was < 0.55 && s.t >= 0.55) { this.act(pl.char, 'shake'); this.act(n.c, 'shake'); this.say(n.c, one(SHAKEN)); } if (s.t > 0.6 + T + (n.ped ? 0 : 0.7)) back();
  }

  /** On board a ship, where nobody stands at doors. */
  aboard(dt: number) { this.lookT -= dt; if (this.lookT <= 0) { this.lookT = 0.15; this.near = this.calm ? this.find() : null; } this.streetT -= dt; this.callers(dt); this.play(dt); }
  update(dt: number) {
    this.streetT -= dt; this.lookT -= dt; const T = this.near && this.talks.get(this.near.key); if (T && !this.shake && (T.t -= dt) <= 0) this.talks.delete(this.near!.key); this.doors(dt); this.callers(dt); if (this.g.inside) { this.indoors(dt); if (this.meeting) this.part(this.meeting, 20); } else { this.room = ''; this.meet(dt); }
    if (this.lookT <= 0) { this.lookT = 0.12; this.near = this.calm ? this.find() : null; } this.shaking(dt); this.play(dt);
  }
}
