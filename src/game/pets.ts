import type { Game } from './game';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { Color3, Quaternion, StandardMaterial, Vector3, type InstancedMesh } from '../gfx/babylon';
import { Surface } from '../gfx/surface';
import type { Strike } from '../entities/rig';
import { Animated, RigSet } from '../entities/animated';
import { live, newLife, swell, swing, type Life } from '../dino/alive';
import { GROUPS } from '../physics/physics';
import { heightAt } from '../world/terrain';
import { DOORSTEPS } from '../world/doorsteps';
import { PENS } from '../world/shopRooms';
import { row, type Bulk } from '../entities/solid';
import { clamp, damp, dist2, wrapAngle, type V3 } from '../core/math';
import { CATS, DOGS, LEVELS, MOST_PETS, PET_DEFS, PAMPER, TELLS, TREATS, TRICKS, ballAt, care, freeNames, gaitOf, heel, knows, level, pace, react, turnTo, type Care, type Mood, type Pet, type PetDef, type PetKind, type Trick } from './petRules';
import type { Ped } from './peds';
const rnd = Math.random;

type Rest = 'idle' | 'sit' | 'lie' | 'bow' | 'eat';
interface Bones { neck: number[]; head: number[]; tail: number[]; chest: number; ears: number[] }
/** One animal on the ground. */
class Beastie {
  a: Animated; d: PetDef; life: Life; x = 0; y = 0; z = 0; yaw = 0; v = 0; rest: Rest = 'idle'; t = 0; bend = 0; bendT = 0; sense = rnd(); pitch = 0; turned = 0; faced = 0; joy = 0; on = true; wet = false; /** What it does after being spoilt. */ mood: { k: Mood; t: number } | null = null; /** How often you were kind to it. */ trust = 0;
  constructor(private g: Game, rig: RigSet, mat: StandardMaterial, kind: PetKind, B: Bones, readonly scale = 1) {
    const d = (this.d = PET_DEFS[kind]), L = d.long; this.life = newLife(rnd()); this.a = new Animated(rig, rig.body(kind, '', undefined, mat), kind, scale, g.cast.shadow); this.a.mesh.setBoundingInfo(new BoundingInfo(new Vector3(-L, -0.3, -L), new Vector3(L, d.tall * 1.4, L))); this.a.addFar(rig.body(kind + '/lo', '', undefined, mat)); const last = rig.data.n * 16, l = this.life;
    this.a.layer = (p) => { const still = this.v < 0.15 && this.rest !== 'idle'; swing(p, B.neck, l.look * 0.45, l.nod); swing(p, B.head, l.look * 0.45, l.nod * 0.6); /* the faster the tail, the happier the dog; a cat's only curls */ const fast = d.cat ? 1.3 : 3 + this.joy * 13, wide = d.cat ? 0.13 : 0.1 + this.joy * 0.2; if (!still || this.joy > 0.3) for (let q = 0; q < B.tail.length; q++) swing(p, B.tail.slice(q), Math.sin(this.wag * fast - q * 0.7) * wide, 0); for (const e of B.ears) swing(p, [e], Math.sin(l.t * 1.7 + e) > 0.95 ? 0.3 : 0); };
    this.a.after = (m, j) => { const b = Math.sin(l.breath) * 0.014; swell(m, j, B.chest, 1 + b, 1 + b * 0.6); m[last] = 1 - l.shut; };
  }
  private wag = rnd() * 6;
  put(x: number, y: number, z: number, yaw = this.yaw) { this.x = x; this.y = y; this.z = z; this.yaw = this.faced = yaw; this.v = 0; }
  show(on: boolean) { if (on !== this.on) { this.on = on; this.a.setVisible(on); } }
  /** Goes towards a place, round what stands in the way. True once there. */
  go(x: number, z: number, want: number, dt: number, near = 0.3) {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz), there = d < near; if (there) want = 0; this.bendT -= dt; this.sense -= dt; if (want > 0.3 && this.sense <= 0) { this.sense = 0.2; this.probe(d); } if (want > 0 && d > 0.05) { const a = Math.atan2(dx, dz) + (this.bendT > 0 ? this.bend : 0); this.yaw = turnTo(this.yaw, a, (3.2 + want) * dt); if (Math.abs(wrapAngle(a - this.yaw)) > 1.2) want *= 0.45; } this.step(want, dt, d); return there;
  }
  private step(want: number, dt: number, most = 9) { this.v += (want - this.v) * damp(want > this.v ? 4 : 7, dt); if (this.v < 0.02) this.v = 0; const k = Math.min(this.v * dt, most); this.x += Math.sin(this.yaw) * k; this.z += Math.cos(this.yaw) * k; }
  stay(dt: number, face?: number) { if (face != null) { const off = Math.abs(wrapAngle(face - this.yaw)); if (off > 0.5 || this.turning) { this.turning = off > 0.12; this.yaw = turnTo(this.yaw, face, 2.6 * dt); } } this.step(0, dt); }
  private turning = false;
  private probe(d: number) { const r = Math.min(d, 0.9 + this.d.long * 0.5 + this.v * 0.3), from = { x: this.x, y: this.y + this.d.tall * 0.5, z: this.z }, free = (a: number) => this.g.phys.ray(from, { x: Math.sin(a), y: 0, z: Math.cos(a) }, r, GROUPS.hitSolid) == null; const to = this.yaw; if (free(to)) return; for (const k of [0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) if (free(to + k)) { this.bend = k; this.bendT = 0.5; return; } this.bend = 2.8; this.bendT = 0.6; }
  /** Height of what it stands on. In the sea it paddles with its back out. */
  private floor() { const top = this.y + 0.9, d = this.g.phys.ray({ x: this.x, y: top, z: this.z }, { x: 0, y: -1, z: 0 }, 4, GROUPS.hitWorld), h = this.g.inside ? -99 : heightAt(this.x, this.z), y = d == null ? (h > -90 ? h : this.y) : Math.max(h, top - d), sea = -0.62 * this.d.tall * this.scale; this.wet = !this.g.inside && y < sea; return this.wet ? sea : y; }
  draw(dt: number, look: number | null, sleepy = false) {
    const { a, d } = this, cam = dist2(this.x, this.z, this.g.camera.eye.x, this.g.camera.eye.z); this.t += dt; const y = this.floor(); this.y += clamp(y - this.y, -6 * dt, 5 * dt); if (Math.abs(y - this.y) > 2.5) this.y = y; a.detail(cam < 14); const [clip, rate] = gaitOf(d, this.v / this.scale); this.joy = Math.max(0, this.joy - dt * 0.12); this.wag += dt;
    if (this.wet && this.v < 0.3) a.play('walk', 0.9); else if (clip !== 'idle') a.play(clip, rate); else a.play(this.rest, this.rest === 'bow' ? 1.6 : 1); this.turned += (wrapAngle(this.yaw - this.faced) / Math.max(dt, 0.001) - this.turned) * damp(6, dt); this.faced = this.yaw; live(this.life, dt, d.tall, clamp(this.v / 5, 0, 1), look == null ? null : wrapAngle(look - this.yaw), this.turned, sleepy);
    const L = d.long * 0.3, sx = Math.sin(this.yaw) * L, sz = Math.cos(this.yaw) * L, slope = this.g.inside || Math.abs(this.y - heightAt(this.x, this.z)) > 0.3 ? 0 : -Math.atan2(heightAt(this.x + sx, this.z + sz) - heightAt(this.x - sx, this.z - sz), L * 2); this.pitch += (slope - this.pitch) * damp(6, dt); a.lazy = cam < 25 ? 1 : this.g.inView(this.x, this.z) ? 3 : 8; a.update(dt); a.root.position.set(this.x, this.y, this.z); Quaternion.RotationYawPitchRollToRef(this.yaw, this.pitch, 0, a.root.rotationQuaternion!);
  }
  get head(): V3 { return { x: this.x + Math.sin(this.yaw) * this.d.long * 0.35, y: this.y + this.d.tall * (this.rest === 'lie' ? 0.75 : 1.1), z: this.z + Math.cos(this.yaw) * this.d.long * 0.35 }; }
  dispose() { this.a.dispose(); }
}
const P = (o: Partial<Strike>): Strike => ({ hips: [0.5, 0], lean: 0.5, hand: [[0.2, 0.5, 0.3], [-0.12, 0.5, 0.55]], foot: [[0.14, 0.06, 0.28], [-0.14, 0.08, -0.34]], toe: 0, look: [0, 0.35], ...o });
type Task = { k: 'fetch'; t: number; from: V3; v: V3; floor: number; got: boolean } | { k: 'trick'; id: Trick; t: number } | { k: 'eat'; t: number } | { k: 'pet'; t: number };
interface Local { b: Beastie; key: string; ped?: Ped; home?: V3; petted: number; /** Seconds it still trots after you. */ pal?: number }

/** Your dog or cat at your side, the ones waiting at home, the pet shop's, and those of the neighbours. */
export class Pets {
  private rig: RigSet | null = null; private ready = false; private mat!: StandardMaterial; private bones!: Bones; me: Beastie | null = null; private who: Pet | null = null; private task: Task | null = null; private stayAt: V3 | null = null; private still = 0; private ball: InstancedMesh | null = null; private room: { b: Beastie; x: number; z: number; r: number; p?: Pet; t: number; goal: { x: number; z: number } }[] = []; private roomId = ''; private locals: Local[] = []; private scan = 2; private bark = 6; private kneel = 0;
  constructor(private g: Game) { g.bus.on('crime', ({ type }) => { if (type === 'shots' && this.me?.on && rnd() < 0.3) this.voice(this.me, 2); }); }
  private get own() { return this.g.state.d.pets; }
  async load() {
    if (this.rig) return; const g = this.g, m = (this.mat = new StandardMaterial('pet', g.scene)); m.specularColor = Color3.Black(); m.sideOrientation = 1; new Surface(m, 'scaly', 260); this.rig = new RigSet(g.scene, m); this.rig.keepAlpha = true;
    try { await this.rig.load('pets'); } catch { this.rig = null; return; } const B = this.rig.data.file.bones, ix = (r: RegExp) => B.flatMap((b, i) => (r.test(b) ? [i] : [])); this.bones = { neck: ix(/^(Neck\d?|Head|Ear\..|Snout2?)$/), head: ix(/^(Head|Ear\..|Snout2?)$/), tail: ix(/^Tail/), chest: B.indexOf('Torso'), ears: ix(/^Ear/) }; this.ready = true;
  }
  private make(k: PetKind, s = 1) { return new Beastie(this.g, this.rig!, this.mat, k, this.bones, s * (k === 'retriever' ? 0.82 : 1)); }
  voice(b: Beastie, n = 1) { this.g.audio.pet(b, b.d.cat, b.d.voice, n); }

  // ---- What you can do ---------------------------------------------------
  /** Spots of the shop. */
  spot(id: string, text: string) {
    const g = this.g, st = g.state; if (id === 'pettreat') return { text: `${text} · you have ${st.d.treats}`, run: () => { if (!st.spend(TREATS.price)) return g.toast('Not enough money', 'bad'); st.d.treats = Math.min(99, st.d.treats + TREATS.n); g.audio.cash(); g.toast(`${TREATS.n} treats in your pocket`, 'good'); } };
    const ids = id === 'petcats' ? CATS : DOGS; return { text, run: () => g.menus.choose(id === 'petcats' ? 'Cats looking for a home' : 'Dogs looking for a home', ids.map((k) => ({ name: PET_DEFS[k].name, note: `$${PET_DEFS[k].price}. ${PET_DEFS[k].note}`, run: () => this.adopt(k) }))) };
  }
  private adopt(k: PetKind) {
    const g = this.g, d = PET_DEFS[k], st = g.state; if (this.own.length >= MOST_PETS) return g.toast(`${MOST_PETS} pets is a full house`, 'info'); if (st.money < d.price) return g.toast(`You need $${d.price}`, 'bad'); const names = freeNames(k, this.own);
    g.menus.choose(`Name your ${d.name.toLowerCase()}`, (names.length ? names : [d.names[0] + ' II']).map((name) => ({ name, note: 'It already looks up at the sound.', run: () => { if (!st.spend(d.price)) return; this.own.push({ kind: k, name, bond: 5, last: {} }); g.audio.cash(); g.audio.win(); this.call(this.own.length - 1); g.toast(`${name} is yours. Stand still beside ${name} and press E to play`, 'good'); void g.save(); } })));
  }
  /** Takes one of them along, or nobody. */
  call(i: number) { this.g.state.d.heel = i; this.drop(); this.roomId = ''; }
  private drop() { this.me?.dispose(); this.me = null; this.who = null; this.task = null; this.stayAt = null; if (this.ball) { this.g.bank.release(this.ball); this.ball = null; } }
  option() {
    const g = this.g, pl = g.player; if (!this.ready || pl.vehicle || pl.dead || pl.swimming || pl.speed > 0.5 || this.task || this.kneel > 0) return null; const ok = (b: Beastie, r: number) => b.on && Math.abs(b.y - pl.pos.y) < 1.2 && dist2(b.x, b.z, pl.pos.x, pl.pos.z) < r;
    const me = this.me, p = this.who; if (me && p && this.still > 0.7 && ok(me, 2.6)) return { text: `${p.name} · play, treat or trick`, run: () => this.menu() }; const r = this.room.find((q) => q.p && ok(q.b, 1.9)); if (r) return { text: `Stroke ${r.p!.name}, or take ${r.p!.name} along`, run: () => this.homeMenu(r.b, r.p!) };
    const l = this.locals.find((q) => ok(q.b, 1.9)) ?? this.room.find((q) => !q.p && ok(q.b, 1.9)); return l ? { text: `Pamper the ${l.b.d.cat ? 'cat' : 'dog'}`, run: () => this.spoil(l.b, null) } : null;
  }
  private homeMenu(b: Beastie, p: Pet) { this.g.menus.choose(`${p.name}, ${LEVELS[level(p)][1].toLowerCase()}`, [...this.ways(b, p), { name: 'Take along', note: 'Walks at your side from now on.', run: () => { this.call(this.own.indexOf(p)); } }]); }
  menu() {
    const g = this.g, me = this.me!, p = this.who!, st = g.state.d, cat = me.d.cat, I = (name: string, note: string, run: () => void) => ({ name, note, run }); g.menus.choose(`${p.name}, ${LEVELS[level(p)][1].toLowerCase()} · ${Math.round(p.bond)}%`, [
      I('Pamper', 'Stroke, brush, hug, rub the belly.', () => this.spoil(me, p)), ...(g.inside ? [] : [I(cat ? 'Roll a ball of wool' : 'Throw the ball', cat ? 'Hunted down without mercy.' : 'Brought back every time.', () => this.throwBall())]), I('Give a treat', st.treats ? `${st.treats} left` : 'None left. The pet shop sells them.', () => this.treat()),
      ...(Object.keys(TRICKS) as Trick[]).map((t) => I(TRICKS[t].name, knows(p, t) ? 'A trick it knows.' : `Learnt at “${LEVELS[TRICKS[t].at][1]}”.`, () => (knows(p, t) ? this.trick(t) : g.toast(`${p.name} tilts its head. Spend more time together first`, 'info')))),
      I(this.stayAt ? 'Come along' : 'Wait here', this.stayAt ? 'Back to your side.' : 'Stays until you call or go far away.', () => { this.stayAt = this.stayAt ? null : { x: me.x, y: me.y, z: me.z }; }), I('Go home', 'Waits for you there.', () => { this.call(-1); g.toast(`${p.name} trots home`, 'info'); void g.save(); }), ...(this.own.length > 1 ? [I('Swap', 'Take another one along.', () => g.menus.choose('Who comes along?', this.own.map((q, i) => I(q.name, `${PET_DEFS[q.kind].name}, ${LEVELS[level(q)][1].toLowerCase()}`, () => this.call(i)))))] : []),
    ]);
  }
  private love(p: Pet | null, c: Care, b: Beastie) { b.joy = 1; if (!p) { this.g.hearts.burst(b.head, 3); return; } const was = level(p), up = care(p, c, this.g.state.d.stats.playtime ?? this.g.time); this.g.hearts.burst(b.head, up ? 5 : 2); if (level(p) > was) { this.g.audio.win(); const t = Object.values(TRICKS).find((q) => q.at === level(p)); this.g.toast(`${p.name} and you: ${LEVELS[level(p)][1].toLowerCase()}${t ? `. New trick: ${t.name.toLowerCase()}` : ''}`, 'good'); } }
  /** Everything kind you can do with your hands. */
  private ways(b: Beastie, p: Pet | null) { return PAMPER.map((q) => ({ name: q.name, note: q.note, run: () => this.stroke(b, p, q.id) })); }
  private spoil(b: Beastie, p: Pet | null) {
    const g = this.g, st = g.state.d, kind = b.d.cat ? 'cat' : 'dog'; if (!p) b.mood = null; g.menus.choose(p ? `Pamper ${p.name}` : `A friendly ${kind}`, [...this.ways(b, p), ...(p ? [] : [{ name: 'Give a treat', note: st.treats ? `${st.treats} left` : 'None left. The pet shop sells them.', run: () => { if (!st.treats) return g.toast('No treats left. The pet shop sells them', 'info'); st.treats--; g.player.char.act('interact', 1.2); b.rest = 'eat'; b.trust += 2; b.mood = { k: 'bow', t: -2.6 }; this.love(null, 'treat', b); this.follows(b); } }])]);
  }
  /** After enough kindness a street animal trots along for a while. */
  private follows(b: Beastie) { const l = this.locals.find((q) => q.b === b); if (!l || l.ped || b.trust < 3 || (l.pal ?? 0) > 0) return; l.pal = 75; this.g.toast(`The ${b.d.cat ? 'cat' : 'dog'} has decided to come with you for a bit`, 'good'); }
  private feel(b: Beastie, dt: number, face: number) {
    const m = b.mood!, pl = this.g.player.pos; m.t += dt; if (m.t < 0) { b.stay(dt, face); return; } b.joy = m.k === 'enough' ? 0.2 : 1; if (m.k === 'spin') { b.rest = 'idle'; b.v = 1.6; b.yaw += dt * 5.2; b.x += Math.sin(b.yaw) * 1.6 * dt; b.z += Math.cos(b.yaw) * 1.6 * dt; if (m.t > 2.6) b.mood = null; }
    else if (m.k === 'rub') { b.rest = 'idle'; const a = Math.atan2(b.x - pl.x, b.z - pl.z) + 0.9, r = 0.55 + b.d.long * 0.2; b.go(pl.x + Math.sin(a) * r, pl.z + Math.cos(a) * r, b.d.cat ? 0.9 : 1.2, dt, 0.08); if (m.t > 6) b.mood = null; } else if (m.k === 'enough') { b.rest = 'idle'; if (m.t < 1.4) b.go(b.x - Math.sin(face) * 3, b.z - Math.cos(face) * 3, 2.6, dt); else { b.stay(dt, face); b.rest = 'sit'; if (m.t > 4) b.mood = null; } } else { b.stay(dt, face); b.rest = m.k; if (m.t > (m.k === 'lie' ? 7 : 3.4)) { b.mood = null; b.rest = 'idle'; } }
  }
  private stroke(b: Beastie, p: Pet | null, how: Exclude<Care, 'treat' | 'play'> = 'stroke') { const pl = this.g.player, to = Math.atan2(b.x - pl.pos.x, b.z - pl.pos.z), d = dist2(b.x, b.z, pl.pos.x, pl.pos.z); pl.yaw = to; if (b === this.me) this.task = { k: 'pet', t: 0 }; /* it steps close enough for the hand to reach */ this.reach = { b, d: how === 'hug' ? 0.56 : Math.max(0.62, Math.min(d, 0.75)), how }; this.kneel = how === 'brush' ? 4.4 : 3.2; b.rest = how === 'belly' ? 'lie' : b.d.cat && how !== 'brush' ? 'idle' : 'sit'; if (how === 'sweet') this.g.manners.say(pl.char, ['Who is the best? You are!', 'What a lovely face you have.', 'Good boy? Good girl? Good everything!'][Math.floor(rnd() * 3)]); this.love(p, how, b); const k = react(b.d.cat, how, p ? level(p) : b.trust, rnd()); b.trust++; b.mood = { k, t: -this.kneel }; setTimeout(() => this.g.audio.pet(b, b.d.cat, b.d.voice, 0), 500); setTimeout(() => { if (b.mood?.k !== k) return; if (k !== 'enough') { this.voice(b, b.d.cat ? 0 : 2); this.g.hearts.burst(b.head, 3); } const own = this.locals.find((l) => l.b === b)?.ped; this.g.toast(`${p?.name ?? (b.d.cat ? 'The cat' : 'The dog')} ${TELLS[k][b.d.cat ? 1 : 0]}`, k === 'enough' ? 'info' : 'good'); if (own && !own.c.busy) this.g.manners.say(own.c, k === 'enough' ? 'Sorry! A little shy today.' : ['Aww, somebody has a new friend!', 'You have just made two of us happy.', 'That never happens with strangers!'][Math.floor(rnd() * 3)]); this.follows(b); }, this.kneel * 1000); }
  private reach: { b: Beastie; d: number; how: Care } | null = null;
  private treat() { const d = this.g.state.d, me = this.me, p = this.who; if (!me || !p) return; if (!d.treats) return this.g.toast('No treats left. The pet shop sells them', 'info'); d.treats--; this.g.player.char.act('interact', 1.2); this.task = { k: 'eat', t: 0 }; this.love(p, 'treat', me); }
  private trick(id: Trick) { if (!this.me) return; this.g.player.char.act('interact', 1.3); this.task = { k: 'trick', id, t: 0 }; }
  private throwBall() { const g = this.g, pl = g.player, me = this.me; if (!me) return; const a = g.camera.yaw, from = { x: pl.pos.x + Math.sin(a) * 0.5, y: pl.pos.y + 1.6, z: pl.pos.z + Math.cos(a) * 0.5 }, s = me.d.cat ? 4 : 11, v = { x: Math.sin(a) * s, y: me.d.cat ? 1.5 : 5.5, z: Math.cos(a) * s }, wall = g.phys.ray(from, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 30, GROUPS.hitWorld); if (wall != null && wall < 26) { const k = Math.max(0.12, (wall - 1.2) / (me.d.cat ? 9 : 26)); v.x *= Math.min(1, k); v.z *= Math.min(1, k); } pl.yaw = a; pl.char.act('swing', 1.3); g.audio.whoosh(false); const end = ballAt(from, v, 20, pl.pos.y), floor = Math.max(-0.05, g.groundY({ x: end.x, y: pl.pos.y + 1, z: end.z })); this.ball ??= g.bank.instance(me.d.cat ? 'woolball' : 'petball', (q) => { if (me.d.cat) { q.ball(0, 0, 0, 0.075, 0.075, 0.075, [214, 90, 140], { seg: 12 }); for (let i = 0; i < 4; i++) q.ball(0, (i - 1.5) * 0.03, 0, 0.078 - Math.abs(i - 1.5) * 0.008, 0.01, 0.078 - Math.abs(i - 1.5) * 0.008, [236, 130, 172], { seg: 12 }); } else q.ball(0, 0, 0, 0.07, 0.07, 0.07, [214, 236, 60], { seg: 12 }); }); this.task = { k: 'fetch', t: -0.35, from, v, floor, got: false }; }

  // ---- Every frame -------------------------------------------------------
  update(dt: number) {
    const g = this.g, pl = g.player, d = g.state.d; if (!this.rig && (d.pets.length || g.time > 12 || g.inside?.room.id === 'petshop')) void this.load(); if (!this.ready) return;
    if (this.kneel > 0) { this.kneel -= dt; if (pl.speed > 0.6 || pl.vehicle || this.kneel <= 0) { this.kneel = 0; this.reach = null; pl.char.posing = null; } else { const how = this.reach!.how, s = Math.sin(this.kneel * (how === 'brush' ? 3 : 5)) * (how === 'brush' ? 0.13 : 0.07), low = this.reach!.b.rest === 'lie' ? 0.55 : 1, h = this.reach!.b.d.tall * this.reach!.b.scale * low; pl.char.posing = how === 'hug' ? P({ hips: [h > 0.65 ? 0.6 : 0.46, 0], hand: [[0.13, h * 0.8 + 0.05, 0.52 + s * 0.2], [-0.13, h * 0.72 + 0.05, 0.5]], lean: 0.78, look: [0.4, 0.3], roll: 0.15 }) : P({ hips: [h > 0.65 ? 0.62 : 0.5, 0], hand: [[0.2, 0.5, 0.3], [-0.06, h * 0.92 + 0.03, 0.5 + s]], lean: h > 0.65 ? 0.5 : 0.62 }); } }
    this.follow(dt); this.inRoom(dt); this.neighbours(dt);
  }
  private follow(dt: number) {
    const g = this.g, pl = g.player, d = g.state.d, want = d.pets[d.heel] ?? null; if (this.who !== want) { this.drop(); if (want) { this.me = this.make(want.kind); this.who = want; this.place(); } } const me = this.me; if (!me) return;
    const away = !!pl.vehicle || !!pl.deck || pl.chute || pl.dead || !!pl.carried || !!pl.mover || pl.pos.y - Math.max(0, heightAt(pl.pos.x, pl.pos.z)) > 40 && !g.inside; if (away) { if (me.on) { me.show(false); this.task = null; this.ball?.setEnabled(false); } return; } if (!me.on) { me.show(true); this.place(); }
    const p = pl.pos, gap = Math.hypot(me.x - p.x, me.z - p.z, me.y - p.y); this.still = pl.speed < 0.3 ? this.still + dt : 0; if (this.stayAt && gap > 90) this.stayAt = null; if (!this.stayAt && gap > (g.inside ? 14 : 34) && this.task?.k !== 'fetch' || gap > 120) this.place(); const face = Math.atan2(p.x - me.x, p.z - me.z), t = this.task; if (this.ball && t?.k !== 'fetch') this.ball.setEnabled(false);
    if (t) { t.t += dt; this.act(t, me, dt, face); }
    else if (me.mood && pl.speed < 1.2) this.feel(me, dt, face);
    else if (this.stayAt) { if (me.go(this.stayAt.x, this.stayAt.z, 1, dt)) me.rest = me.t % 60 > 30 ? 'lie' : 'sit'; }
    else if (pl.swimming && me.d.cat) { me.stay(dt, face); me.rest = 'sit'; /* cats wait on the shore */ }
    else { const h = heel(p.x, p.z, pl.yaw), dist = dist2(h.x, h.z, me.x, me.z); if (this.still > 1.2 && gap < 3) { me.stay(dt, face); me.rest = this.still > 22 ? 'lie' : this.still > 4 ? 'sit' : 'idle'; } else { me.rest = 'idle'; me.go(h.x, h.z, pace(dist, pl.speed, me.d.top), dt, 0.3); } }
    if (pl.speed > 4) me.joy = Math.max(me.joy, 0.4); if ((this.bark -= dt) < 0) { this.bark = 25 + rnd() * 50; if (rnd() < 0.5) this.voice(me, 1); } me.draw(dt, this.still > 0.5 || t ? face : null, me.rest === 'lie' && this.still > 45);
    if (t?.k === 'fetch' && t.got && this.ball) { this.ball.position.set(me.x + Math.sin(me.yaw) * me.d.long * 0.5 * me.scale, me.y + me.d.tall * 0.68 * me.scale, me.z + Math.cos(me.yaw) * me.d.long * 0.5 * me.scale); }
  }
  private place() { const g = this.g, pl = g.player, me = this.me!; for (const off of [1, 0.7, 0.4, 0]) { const h = heel(pl.pos.x, pl.pos.z, pl.yaw, off), dx = h.x - pl.pos.x, dz = h.z - pl.pos.z, r = Math.hypot(dx, dz); if (off && g.phys.ray({ x: pl.pos.x, y: pl.pos.y + 0.6, z: pl.pos.z }, { x: dx / r, y: 0, z: dz / r }, r + 0.5, GROUPS.hitSolid) != null) continue; const y = g.groundY({ x: h.x, y: pl.pos.y, z: h.z }); if (off && Math.abs(y - pl.pos.y) > 1) continue; me.put(h.x, y, h.z, pl.yaw); return; } }
  private act(t: Task, me: Beastie, dt: number, face: number) {
    const g = this.g, pl = g.player, done = () => { this.task = null; this.still = 0.8; me.rest = 'idle'; };
    if (t.k === 'pet') { me.v = 0; const r = this.reach; if (r) { const gx = pl.pos.x + Math.sin(pl.yaw) * (r.d + me.d.long * 0.1), gz = pl.pos.z + Math.cos(pl.yaw) * (r.d + me.d.long * 0.1), k = damp(5, dt); me.x += (gx - me.x) * k; me.z += (gz - me.z) * k; } me.stay(dt, face); if (this.kneel <= 0) done(); }
    else if (t.k === 'eat') { me.stay(dt, face); me.rest = 'eat'; if (t.t > 3.2) { done(); this.voice(me, 1); } }
    else if (t.k === 'trick') { if (t.id === 'spin') { me.v = 0; me.rest = 'idle'; me.yaw += dt * 7; if (t.t > 1.8) { done(); me.joy = 1; } } else { me.stay(dt, face); me.rest = t.id; if (t.t > 4.5) { done(); me.joy = 1; } } if (t.t > 0.9 && t.t - dt <= 0.9) this.love(this.who, 'play', me); }
    else { const b = ballAt(t.from, t.v, Math.max(0, t.t), t.floor); this.ball!.setEnabled(t.t > 0); if (!t.got) { this.ball!.position.set(b.x, b.y, b.z); if (t.t < 0) { me.stay(dt, pl.yaw); me.rest = 'bow'; } else { me.rest = 'idle'; if (me.go(b.x, b.z, me.d.top * 0.85, dt, 0.5) && b.y < me.y + me.d.tall) { t.got = true; this.voice(me, 1); } } } else if (me.d.cat ? t.t > 0 : true) { if (me.go(pl.pos.x, pl.pos.z, me.d.top * 0.6, dt, 1.25)) { this.love(this.who, 'play', me); done(); this.ball!.setEnabled(false); } } if (t.t > 26) done(); }
  }
  /** The shop's animals in their pens, or your others at home. */
  private inRoom(dt: number) {
    const g = this.g, r = g.inside?.room, home = !!r && (['home', 'suite', 'nest'].includes(r.id) || !!g.homes.find(r.id)), id = r ? r.id + (home ? this.own.length + ':' + g.state.d.heel : '') : '-'; if (id !== this.roomId) {
      this.roomId = id; for (const q of this.room) q.b.dispose(); this.room = []; if (r?.id === 'petshop') for (const [k, x, z, rad] of PENS) this.add(k as PetKind, r.x + x, r.y, r.z + z, rad, undefined, 0.92);
      if (r && home) { const e = r.exit; this.own.forEach((p, i) => { if (i === g.state.d.heel) return; for (let n = 0; n < 24; n++) { const x = e.x + Math.sin(n * 2.4 + i * 1.7) * (1.2 + n * 0.2), z = e.z - 1.6 - Math.abs(Math.cos(n * 1.9 + i)) * (1 + n * 0.16), y = g.groundY({ x, y: r.y + 0.4, z }); if (Math.abs(y - r.y) < 0.15) { this.add(p.kind, x, r.y, z, 0.5, p); return; } } }); }
    }
    const pl = g.player.pos; for (const q of this.room) { const b = q.b, d = dist2(b.x, b.z, pl.x, pl.z), face = Math.atan2(pl.x - b.x, pl.z - b.z); q.t -= dt; if (this.reach?.b === b) b.stay(dt, face); else if (b.mood) this.feel(b, dt, face); else if (q.goal && q.t < 0 && q.t > -6) { b.rest = 'idle'; if (b.go(q.goal.x, q.goal.z, 0.55, dt, 0.2)) q.t = -6; } else { if (q.t <= -6) { q.t = 5 + rnd() * 12; const a = rnd() * 6.28, m = Math.sqrt(rnd()) * q.r; q.goal = { x: q.x + Math.sin(a) * m, z: q.z + Math.cos(a) * m }; b.rest = (['sit', 'lie', 'idle', b.d.cat ? 'sit' : 'bow'] as Rest[])[Math.floor(rnd() * 4)]; } b.stay(dt, d < 3.4 ? face : undefined); if (d < 3) b.joy = Math.max(b.joy, 0.6); } b.draw(dt, d < 5 ? face : null, b.rest === 'lie' && d > 4); }
    if (this.room.length && (this.bark -= dt) < 0) { this.bark = 7 + rnd() * 14; this.voice(this.room[Math.floor(rnd() * this.room.length)].b, 1); }
  }
  private add(k: PetKind, x: number, y: number, z: number, r: number, p?: Pet, s = 1) { const b = this.make(k, s); b.put(x, y, z, rnd() * 6.28); b.rest = rnd() < 0.5 ? 'sit' : 'idle'; this.room.push({ b, x, z, r, p, t: rnd() * 8, goal: { x, z } }); }
  /** Cats on doorsteps and dogs out with their people. */
  private neighbours(dt: number) {
    const g = this.g, f = g.focus; if (g.inside) { for (const l of this.locals) l.b.show(false); return; }
    if ((this.scan -= dt) <= 0) {
      this.scan = 1.1; this.locals = this.locals.filter((l) => { const gone = l.ped ? !g.peds.list.includes(l.ped) || l.ped.c !== this.ownerOf.get(l) : !((l.pal ?? 0) > 0) && dist2(l.b.x, l.b.z, f.x, f.z) > 85; if (gone) { l.b.dispose(); } return !gone; }); const dogs = this.locals.filter((l) => l.ped).length, cats = this.locals.length - dogs;
      if (cats < 3) { const s = DOORSTEPS.find((q, i) => i % 3 === 1 && dist2(q.x, q.z, f.x, f.z) < 60 && dist2(q.x, q.z, f.x, f.z) > 14 && !this.locals.some((l) => l.key === 'd' + i)); if (s) { const i = DOORSTEPS.indexOf(s), x = s.x + Math.cos(s.yaw) * 1.15 + Math.sin(s.yaw) * 0.5, z = s.z - Math.sin(s.yaw) * 1.15 + Math.cos(s.yaw) * 0.5, b = this.make(CATS[i % 3]); b.put(x, g.groundY({ x, y: s.y, z }), z, s.yaw + 0.3); b.rest = i % 2 ? 'sit' : 'lie'; this.locals.push({ b, key: 'd' + i, petted: 0, home: { x, y: s.y, z } }); return; } }
      if (dogs < 3) { const p = g.peds.list.find((q) => q.mode === 'walk' && !q.down && !q.car && !((q.hail ?? 0) > 0) && Math.floor(q.heed * 997) % 4 === 0 && dist2(q.x, q.z, f.x, f.z) < 75 && dist2(q.x, q.z, f.x, f.z) > 16 && !this.locals.some((l) => l.ped === q)); if (p) { const k = DOGS[Math.floor(p.heed * 7919) % DOGS.length], h = heel(p.x, p.z, p.yaw, 0.8), b = this.make(k); b.put(h.x, g.groundY({ x: h.x, y: p.y, z: h.z }), h.z, p.yaw); const l: Local = { b, key: '', ped: p, petted: 0 }; this.ownerOf.set(l, p.c); this.locals.push(l); } }
    }
    for (const l of this.locals) { const b = l.b, d = dist2(b.x, b.z, f.x, f.z), face = Math.atan2(f.x - b.x, f.z - b.z); b.show(d < 110); if (!b.on) continue; const busy = this.reach?.b === b; if (b.mood && !busy && d < 12) this.feel(b, dt, face); else if ((l.pal ?? 0) > 0 && !busy && !g.player.vehicle) { l.pal! -= dt; const h = heel(f.x, f.z, g.player.yaw, 1.1), gap = dist2(h.x, h.z, b.x, b.z); b.rest = gap < 0.6 ? 'sit' : 'idle'; if (gap > 0.6) b.go(h.x, h.z, pace(gap, g.player.speed, b.d.top), dt, 0.3); else b.stay(dt, face); } else if (l.ped) { const p = l.ped, v = Math.hypot(p.vx, p.vz) || (p.mode === 'flee' ? 5 : 0), h = heel(p.x, p.z, p.yaw, 0.8), gap = dist2(h.x, h.z, b.x, b.z); if (busy) b.stay(dt, face); else if (gap < 1 && v < 0.2) { b.stay(dt, p.yaw); b.rest = 'sit'; } else { b.rest = 'idle'; b.go(h.x, h.z, pace(gap, Math.max(v, gap > 0.6 ? p.speed * 0.9 : 0), b.d.top), dt, 0.35); } } else { const v = g.player.vehicle; if (v && Math.abs(v.speed) > 6 && d < 7) { b.rest = 'idle'; b.go(b.x - Math.sin(face) * 5, b.z - Math.cos(face) * 5, 6, dt); } else if (busy) b.stay(dt, face); else if (b.go(l.home!.x, l.home!.z, 0.8, dt, 0.4)) b.rest = b.t % 50 > 28 ? 'lie' : 'sit'; } b.draw(dt, d < 7 ? face : null, b.rest === 'lie' && d > 9); }
  }
  private ownerOf = new Map<Local, unknown>();
  /** For tests: who is about. */
  /** Every cat and dog about, as solid bodies. Your own gives way at your side. */ solid(out: Bulk[], p: V3) { for (const b of [...(this.me && this.me.v < 0.3 ? [this.me] : []), ...this.room.map((q) => q.b), ...this.locals.map((l) => l.b)]) if (b.on && Math.abs(b.x - p.x) < 3 && Math.abs(b.z - p.z) < 3 && Math.abs(b.y - p.y) < 1.4) { const L = b.d.long * b.scale, w = Math.max(0.1, L * 0.14); row(out, b.x, b.y, b.z, b.yaw, -L * 0.36, L * 0.36, w); } }
  get about() { return { me: this.me && { kind: this.me.d.id, x: this.me.x, y: this.me.y, z: this.me.z, v: this.me.v, rest: this.me.rest, on: this.me.on }, room: this.room.length, locals: this.locals.map((l) => ({ k: l.b.d.id, x: l.b.x, y: l.b.y, z: l.b.z, ped: !!l.ped })), ready: this.ready }; }
}
