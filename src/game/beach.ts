import { Quaternion, type InstancedMesh } from '../gfx/babylon';
import type { Geo, RGB } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import { RAPIER, GROUPS } from '../physics/physics';
import type { Character } from '../entities/character';
import type { Strike } from '../entities/rig';
import { heightAt, normalAt } from '../world/terrain';
import { sandy } from '../world/ground';
import { row, type Bulk } from '../entities/solid';
import { LOUNGERS, NETS } from '../world/shore';
import { HAL, inHal } from '../resort/isleplan';
import { veyRegion } from '../veyra/plan';
import { BALL, POSE, batModel, flow } from './matches';
import { CELL, OVER, ROOM, dice, lob, nextTouch, smack, streak, wishes, type BeachKind, type Site } from './beachRules';
import { clamp, damp, dist2, lerp, wrapAngle, type V3 } from '../core/math';
import type { Game } from './game';

const rnd = Math.random, CLOTH: RGB[] = [[240, 96, 84], [56, 150, 196], [250, 196, 72], [72, 176, 156], [238, 140, 172], [236, 236, 230]], TEAK: RGB = [168, 116, 70];
const LOOK = ['leo', 'nadia', 'diego', 'mei', 'rafe', 'freya', 'bram', 'elena', 'juno'];
const P = (o: Partial<Strike> & Pick<Strike, 'hips' | 'hand' | 'foot'>): Strike => ({ lean: 0, toe: 0, look: [0, 0], ...o });
const POSES = {
  /* propped up on a lounger, feet towards the sea */ lounge: P({ hips: [0.5, -0.3], lean: -0.62, hand: [[0.24, 0.62, 0.06], [-0.24, 0.62, 0.06]], foot: [[0.12, 0.5, 0.58], [-0.12, 0.5, 0.58]], toe: -0.5, look: [0, 0.25], elbow: [0.8, -0.3, -0.2], knee: [0.1, 1, 0.1] }),
  read: P({ hips: [0.5, -0.3], lean: -0.5, hand: [[0.1, 0.98, 0.16], [-0.1, 0.98, 0.16]], foot: [[0.12, 0.5, 0.58], [-0.12, 0.62, 0.3]], toe: -0.4, look: [0, 0.45], elbow: [0.9, -0.5, 0], knee: [0.1, 1, 0.1] }),
  lie: P({ hips: [0.95, 0], hand: [[0.34, 1.0, 0.02], [-0.16, 1.72, -0.06]], foot: [[0.14, 0.06, 0], [-0.14, 0.06, 0]], toe: 0.5, elbow: [1, 0.2, 0] }),
  sit: P({ hips: [0.13, -0.1], lean: -0.22, hand: [[0.26, 0.06, -0.42], [-0.26, 0.06, -0.42]], foot: [[0.14, 0.06, 0.56], [-0.14, 0.06, 0.62]], toe: -0.1, elbow: [0.7, 0, -0.7], knee: [0.15, 1, 0.3] }),
  dig: P({ hips: [0.2, -0.12], lean: 0.42, hand: [[0.16, 0.24, 0.42], [-0.16, 0.24, 0.42]], foot: [[0.2, 0.06, 0.3], [-0.24, 0.06, 0.24]], toe: 0, look: [0, 0.3], knee: [0.5, 1, 0.3] }),
  pat: P({ hips: [0.2, -0.1], lean: 0.5, hand: [[0.1, 0.42, 0.5], [-0.18, 0.3, 0.44]], foot: [[0.2, 0.06, 0.3], [-0.24, 0.06, 0.24]], toe: 0, look: [0, 0.3], knee: [0.5, 1, 0.3] }),
  toss: P({ hips: [0.9, 0.04], lean: 0.16, hand: [[0.34, 1.0, -0.1], [-0.3, 1.2, 0.6]], foot: [[0.16, 0.06, 0.24], [-0.16, 0.06, -0.16]] }), wind: P({ hips: [0.88, -0.04], lean: 0.08, hand: [[0.3, 1, 0.2], [0.18, 1.05, 0.28]], foot: [[0.16, 0.06, 0.2], [-0.16, 0.06, -0.16]], look: [0.3, 0] }),
};
const VOLLEY = (g: Geo) => { g.ball(0, 0, 0, 0.12, 0.12, 0.12, [248, 246, 236], { seg: 14 }); for (const [x, y, z, c] of [[1, 0, 0, 0], [-1, 0, 0, 0], [0, 1, 0, 1], [0, -1, 0, 1]] as const) g.ball(x * 0.05, y * 0.05, z * 0.05, 0.085, 0.085, 0.085, c ? [250, 200, 60] : [60, 130, 210], { seg: 10 }); };
const DISC = (g: Geo) => { g.cyl(0, 0, 0, 0.14, 0.125, 0.025, [255, 92, 70], { seg: 18 }); g.cyl(0, 0.02, 0, 0.07, 0.07, 0.01, [255, 240, 200], { seg: 12 }); };
const NET = (g: Geo) => { for (const e of [-4.4, 4.4]) { g.surf = SURF.bark; g.cyl(0, -0.3, e, 0.06, 0.055, 2.8, TEAK, { seg: 7 }); } g.surf = 0; for (let i = 0; i < 6; i++) g.box(0, 1.45 + i * 0.19, 0, 0.01, i % 5 ? 0.008 : 0.03, 4.36, i % 5 ? [226, 214, 186] : [250, 210, 70]); for (let i = 0; i < 44; i++) g.box(0, 1.92, -4.3 + i * 0.2, 0.008, 0.47, 0.006, [226, 214, 186]); };
const GOAL = (g: Geo) => { g.surf = SURF.bark; for (const e of [-1.5, 1.5]) g.cyl(0, -0.2, e, 0.045, 0.04, 1.5, TEAK, { seg: 7 }); g.box(0, 1.28, 0, 0.035, 0.035, 1.55, TEAK); g.surf = 0; };
const STUMPS = (g: Geo) => { for (const e of [-0.11, 0, 0.11]) g.cyl(0, -0.1, e, 0.019, 0.019, 0.82, [232, 204, 150], { seg: 6 }); g.box(0, 0.73, 0, 0.012, 0.012, 0.13, [232, 204, 150]); };
const PARASOL = (n: number) => (g: Geo) => { const a = CLOTH[n], W: RGB = [250, 248, 242]; g.cyl(0, -0.3, 0, 0.028, 0.026, 2.6, [236, 232, 224], { seg: 6 }); g.surf = SURF.cloth; for (let i = 0; i < 8; i++) { const t = ((i + 0.5) / 8) * 6.2832, q = { x: 0, y: Math.sin(t / 2), z: 0, w: Math.cos(t / 2) }; g.box(Math.sin(t) * 0.62, 2.16, Math.cos(t) * 0.62, 0.5, 0.012, 0.64, i % 2 ? W : a, { q: { x: 0.2 * q.w, y: q.y * 0.98, z: -0.2 * q.y, w: q.w * 0.98 } }); } g.surf = 0; g.ball(0, 2.34, 0, 0.05, 0.05, 0.05, a, { seg: 6 }); };
const TOWEL = (n: number) => (g: Geo) => { g.surf = SURF.cloth; g.box(0, 0.015, 0, 0.42, 0.012, 0.98, CLOTH[n]); for (const e of [-0.7, -0.5, 0.5, 0.7]) g.box(0, 0.018, e, 0.421, 0.012, 0.05, [250, 248, 242]); g.surf = 0; };
const BASKET = (g: Geo) => { g.surf = SURF.planks; g.box(0, 0.15, 0, 0.24, 0.15, 0.16, [196, 150, 92]); g.surf = 0; g.box(0, 0.31, 0, 0.25, 0.02, 0.17, [230, 90, 80]); g.cyl(0.42, 0, 0.05, 0.05, 0.04, 0.24, [120, 200, 220], { seg: 8 }); };
const CASTLE = (g: Geo) => { const S: RGB = [222, 194, 140], D: RGB = [206, 176, 122]; g.box(0, 0.1, 0, 0.55, 0.16, 0.55, D); for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) { g.cyl(a, 0, b, 0.17, 0.14, 0.46, S, { seg: 10 }); g.cyl(a, 0.46, b, 0.16, 0.01, 0.2, D, { seg: 10 }); } g.cyl(0, 0.2, 0, 0.24, 0.19, 0.5, S, { seg: 12 }); g.cyl(0, 0.7, 0, 0.21, 0.01, 0.26, D, { seg: 12 }); g.cyl(0, 0.9, 0, 0.008, 0.008, 0.26, TEAK, { seg: 5 }); g.box(0.08, 1.1, 0, 0.08, 0.045, 0.006, [240, 80, 70]); g.cyl(0.95, 0, 0.3, 0.1, 0.13, 0.22, [60, 150, 220], { seg: 10 }); };
const RING = (g: Geo) => { for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.2832; g.ball(Math.sin(a) * 0.46, 0, Math.cos(a) * 0.46, 0.15, 0.13, 0.15, (i / 3) % 2 < 1 ? [255, 110, 130] : [255, 250, 244], { seg: 8 }); } };
const SPOT = (g: Geo) => { for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832; g.box(Math.sin(a) * 0.9, 0.03, Math.cos(a) * 0.9, 0.06, 0.012, 0.03, [255, 214, 80], { q: { x: 0, y: Math.sin((a + 1.5708) / 2), z: 0, w: Math.cos((a + 1.5708) / 2) }, flag: 252 }); } };

interface Mate { c: Character; x: number; z: number; yaw: number; /** Place in the group's own axes: along the shore and towards the sea. */ a: number; b: number; side: number; t: number; i: number; moving: number }
interface Flight { from: V3; to: V3; t: number; T: number; h: number; who: number; /** Meant for the player. */ you?: boolean }
/** One party on the sand, in the water or on the loungers. */
class Party {
  mates: Mate[] = []; props: InstancedMesh[] = []; ball: InstancedMesh | null = null; at: V3 = { x: 0, y: 0, z: 0 }; fly: Flight | null = null; holder = 0; t = 1 + rnd(); touches = 0; phase = 0; joined = false; run = 0; private spin = 0; private mark: InstancedMesh | null = null; private missed = 0; gone = false; made = 0; private sy: number; private cy: number;
  constructor(private g: Game, readonly s: Site) {
    this.sy = Math.sin(s.yaw); this.cy = Math.cos(s.yaw); const n = Math.floor(dice(s.x | 0, s.z | 0, 7) * 6), k = s.kind;
    if (k === 'volley') { if (!s.net) this.prop('beach-net', NET, 0, 0); } else if (k === 'football') for (const e of [-1, 1]) this.prop('beach-goal', GOAL, e * 10, 0); else if (k === 'cricket') { this.prop('beach-stumps', STUMPS, 7, 0); this.prop('beach-stumps', STUMPS, -7, 0); }
    else if (k === 'sun') { this.prop('parasol' + (n % 5), PARASOL(n % 5), 0, -0.6); for (const [i, a] of [-1.3, 0.1, 1.5].entries()) this.prop('towel' + ((n + i) % 6), TOWEL((n + i) % 6), a, 0.3 + (i % 2) * 0.35, (i - 1) * 0.12); this.prop('basket', BASKET, 2.5, -0.5); } else if (k === 'castle') this.prop('sandcastle', CASTLE, 0, 0); else if (k === 'float') this.prop('swimring', RING, 0, 0);
    if (k === 'volley') this.ball = g.bank.instance('beach-volley', VOLLEY); else if (k === 'football') this.ball = g.bank.instance('beach-foot', BALL.football); else if (k === 'cricket') this.ball = g.bank.instance('beach-tennis', BALL.tennis); else if (k === 'frisbee') this.ball = g.bank.instance('beach-disc', DISC);
    if (this.ball) { this.ball.rotationQuaternion = new Quaternion(); const p = this.world(k === 'volley' ? -5 : k === 'cricket' ? -8 : -1, 0); this.at = { ...p, y: p.y + 0.12 }; }
  }
  get want() { return this.s.n ?? ROOM[this.s.kind][2]; }
  world(a: number, b: number): V3 { const x = this.s.x + a * this.cy + b * this.sy, z = this.s.z - a * this.sy + b * this.cy; return { x, y: heightAt(x, z), z }; }
  private local(x: number, z: number) { const dx = x - this.s.x, dz = z - this.s.z; return { a: dx * this.cy - dz * this.sy, b: dx * this.sy + dz * this.cy }; }
  private prop(key: string, f: (g: Geo) => void, a: number, b: number, turn = 0) { const m = this.g.bank.instance(key, f), p = this.world(a, b); m.position.set(p.x, p.y, p.z); m.rotationQuaternion = Quaternion.RotationYawPitchRoll(this.s.yaw + turn, 0, 0); this.props.push(m); return m; }
  /** Brings one more person; they come one at a time so that nothing stutters. */
  fill(): boolean {
    if (this.made >= this.want || this.gone) return false; const g = this.g, i = this.made, look = LOOK[(Math.floor(dice(this.s.x | 0, this.s.z | 0, 3) * 9) + i * (i % 2 ? 1 : 2)) % LOOK.length], skin = `${look}/beach/${Math.floor(dice(this.s.x | 0, this.s.z | 0, 20 + i) * 7)}`; if (!g.cast.ready(skin)) { /* nobody comes to the beach in a suit: wait for the right clothes */ void g.cast.want(skin); return false; } const c = g.cast.make(skin, false, 1 + (i % 4));
    const k = this.s.kind, [a, b, side] = k === 'volley' ? [(i % 2 ? 1 : -1) * 3.6, i < 2 ? -1.9 : 1.9, i % 2 ? 1 : -1] : k === 'football' ? [(i % 2 ? 1 : -1) * (2.5 + (i >> 1) * 2.6), ((i >> 1) - 1) * 3.4, i % 2 ? 1 : -1] : k === 'cricket' ? ([[-11.5, 0.5, 0], [6, 0.35, 0], [9.6, 0, 0], [-3, 5, 0], [-9, -5, 0], [3, -5, 0]] as const)[i] : k === 'frisbee' ? [i ? 5.5 : -5.5, 0, 0] : k === 'sun' ? [[-1.3, 0.1, 1.5][i], 0.3 + (i % 2) * 0.35, 0] : k === 'castle' ? [i ? 0.95 : -0.98, i ? -0.2 : 0.25, 0] : k === 'lounge' ? [i ? 1.05 : -1.05, 0.25, 0] : [0, i * 2, 0];
    const p = this.world(a, b); this.mates.push({ c, x: p.x, z: p.z, yaw: this.s.yaw + (k === 'castle' ? (i ? -1.5708 : 1.5708) : 0), a, b, side, t: rnd() * 5, i, moving: 0 }); if (k === 'cricket' && i === 1) { const m = g.bank.instance('gear-bat', batModel); m.parent = c.grip('Hand.R'); this.props.push(m); } this.made++; return true;
  }
  clear() { for (const m of this.mates) m.c.dispose(); for (const p of this.props) this.g.bank.release(p); if (this.ball) this.g.bank.release(this.ball); if (this.mark) this.g.bank.release(this.mark); this.mates = []; this.props = []; this.ball = this.mark = null; this.gone = true; }
  /** Everybody drops what they are doing and runs. */
  scatter() { for (const m of this.mates) { m.c.posing = null; if (m.c.busy) continue; const p = this.g.peds.join(m.c, { x: m.x, y: heightAt(m.x, m.z), z: m.z }, m.yaw); p.t = 10; } this.mates = this.mates.filter((m) => m.c.busy); this.joined = false; this.fly = null; this.mark?.setEnabled(false); this.gone = true; }

  /** Walks or runs somebody towards a place. True once they are there. */
  private go(m: Mate, x: number, z: number, v: number, dt: number, look?: number) {
    const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz); m.c.posing = null; if (d < 0.12) { m.moving = 0; if (look != null) m.yaw += wrapAngle(look - m.yaw) * damp(8, dt); m.c.play('idle'); return true; }
    const s = Math.min(v, d * 3.5 + 0.4); m.yaw += wrapAngle(Math.atan2(dx, dz) - m.yaw) * damp(11, dt); m.x += (dx / d) * Math.min(d, s * dt); m.z += (dz / d) * Math.min(d, s * dt); m.moving = s; m.c.play(s > 2.2 ? 'jog' : 'walk', s > 2.2 ? s / 3.4 : Math.max(0.6, s / 1.45)); return false;
  }
  private face(m: Mate, p: { x: number; z: number }, dt: number) { m.yaw += wrapAngle(Math.atan2(p.x - m.x, p.z - m.z) - m.yaw) * damp(9, dt); }
  private send(to: V3, T: number, h: number, who: number, you = false) { this.fly = { from: { ...this.at }, to, t: 0, T, h, who, you }; if (you) { this.mark ??= this.g.bank.instance('beach-spot', SPOT); this.mark.setEnabled(true); this.mark.position.set(to.x, heightAt(to.x, to.z), to.z); } }
  /** A throw for the player lands a few steps from where they stand, inside the group's room. */
  private forYou(reach: number): V3 { const p = this.g.player.pos, a = rnd() * 6.283, r = 1 + rnd() * reach, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; return { x, y: heightAt(x, z) + 1.5, z }; }
  /** Whether the player got there in time. */
  private caught(f: Flight): boolean { const g = this.g, p = g.player.pos; this.mark?.setEnabled(false); if (dist2(p.x, p.z, f.to.x, f.to.z) < 1.9 && !g.player.vehicle) { this.run++; this.missed = 0; g.player.char.act(this.s.kind === 'football' ? 'kick' : 'swing', 1.7); g.audio.thud(p, 2); const s = streak(this.run); if (s) { g.toast(s, 'good'); this.cheer(); } return true; } if (this.run > 1) g.toast(`${this.run} in a row. Have another go!`, 'info'); this.run = 0; this.missed++; if (this.missed > 3) this.leave(); return false; }
  cheer() { for (const m of this.mates) if (!m.c.busy && rnd() < 0.7) { m.c.posing = null; m.c.act('jump', 1.1); m.t = 1.1; } }
  join() { this.joined = true; this.run = this.missed = 0; this.g.toast('You are in. Run to the yellow ring when the ball comes your way.', 'good'); } leave() { if (!this.joined) return; this.joined = false; this.mark?.setEnabled(false); this.g.toast('Thanks for the game!', 'info'); }

  update(dt: number) {
    const g = this.g, k = this.s.kind, f = g.focus; this.t -= dt; for (const m of this.mates) m.t -= dt; const full = this.mates.length >= Math.min(this.want, 2);
    if (this.joined && dist2(f.x, f.z, this.s.x, this.s.z) > 24) this.leave(); if (full) { if (k === 'volley') this.volley(dt); else if (k === 'football') this.football(dt); else if (k === 'cricket') this.cricket(dt); else if (k === 'frisbee') this.frisbee(dt); } if (!this.ball || !full) for (const m of this.mates) this.rest(m, dt);
    for (const m of this.mates) { if (m.c.busy) { const q = m.c.root.position; m.x = q.x; m.z = q.z; continue; } m.c.lazy = dist2(m.x, m.z, f.x, f.z) > 45 ? 2 : 1; m.c.update(dt); this.put(m); }
    if (this.ball) { this.spin += dt * (this.fly ? 9 : 0); this.ball.position.set(this.at.x, this.at.y, this.at.z); Quaternion.RotationYawPitchRollToRef(this.spin * (k === 'frisbee' ? 2 : 0.3), k === 'frisbee' ? 0.1 : this.spin, 0, this.ball.rotationQuaternion!); }
  }
  private put(m: Mate) {
    const k = this.s.kind, y = heightAt(m.x, m.z); if (k === 'swim' || k === 'float') { const w = this.g.water.heightAt(m.x, m.z); m.c.place(m.x, w - (k === 'float' ? 1.12 : m.moving ? 1.62 : 1.5), m.z, m.yaw); if (k === 'float') this.props[0].position.set(m.x, w + 0.04, m.z); return; }
    m.c.place(m.x, y, m.z, m.yaw); if (k === 'sun' && m.i !== 1 && !m.c.busy) { Quaternion.RotationYawPitchRollToRef(m.yaw, -Math.PI / 2 + 0.03, 0, m.c.root.rotationQuaternion!); m.c.root.position.set(m.x + this.sy * 0.85, y + 0.14, m.z + this.cy * 0.85); }
  }
  /** Those who came to do very little. */
  private rest(m: Mate, dt: number) {
    const k = this.s.kind, c = m.c; if (c.busy) return; if (this.ball) { c.play('idle'); return; }
    if (k === 'lounge') c.posing = m.i % 2 ? POSES.read : POSES.lounge; else if (k === 'sun') { if (m.i === 1) c.posing = POSES.sit; else { c.posing = POSES.lie; m.yaw = this.s.yaw + (m.i - 1) * 0.12; } }
    else if (k === 'castle') { const q = Math.sin(m.t * 1.9 + m.i * 2); c.posing = flow(q + 1, [[0, POSES.dig], [2, POSES.pat]]); }
    else if (k === 'float') { c.play('tread', 0.6); m.yaw += dt * 0.15; const a = m.t * 0.12; const p = this.world(Math.sin(a) * 1.6, Math.cos(a * 0.8) * 1.2); m.x = p.x; m.z = p.z; }
    else { /* lengths along the shore, with a breather at each end */ const end = m.a ? 6.5 : -6.5, p = this.world(end, m.b - 1); if (m.t > 0) { m.moving = 0; c.play('tread', 1); return; } const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz); if (d < 0.4) { m.a = m.a ? 0 : 1; m.t = 2 + rnd() * 5; return; } m.yaw += wrapAngle(Math.atan2(dx, dz) - m.yaw) * damp(2.4, dt); m.x += Math.sin(m.yaw) * 1.15 * dt; m.z += Math.cos(m.yaw) * 1.15 * dt; m.moving = 1.15; c.play('swim', 0.9); }
  }

  /* ------------------------------------------------------------- volleyball */
  private volley(dt: number) {
    const l = this.mates, f = this.fly; if (f) {
      f.t += dt; const k = clamp(f.t / f.T, 0, 1); this.at = lob(f.from, f.to, f.h, k); const to = f.you ? null : l[f.who];
      for (const m of l) { if (m.c.busy || m.c.acting) continue; if (m === to) { const there = this.go(m, f.to.x, f.to.z, 4.4, dt); if (k > 0.62 && dist2(m.x, m.z, f.to.x, f.to.z) < 1) { this.face(m, f.from, dt); m.c.posing = flow((k - 0.62) / 0.38, [[0, POSE.ready], [0.9, POSE.stretch]]); } void there; } else { const h = this.world(m.a + (this.at.x === 0 ? 0 : 0), m.b); this.go(m, h.x, h.z, 2.6, dt); if (!m.moving) { this.face(m, this.at, dt); m.c.posing = POSE.ready; } } }
      if (k < 1) return; this.fly = null; const ok = f.you ? this.caught(f) : to && !to.c.busy && dist2(to.x, to.z, f.to.x, f.to.z) < 1.15 && rnd() > 0.045; if (!ok) { this.at.y = heightAt(this.at.x, this.at.z) + 0.12; this.t = 1.7; this.phase = 0; const s = this.local(this.at.x, this.at.z).a > 0 ? 1 : -1; for (const m of l) if (m.side !== s && !m.c.busy) { m.c.posing = null; m.c.act('jump', 1.1); } this.holder = l.findIndex((m) => m.side === s); return; }
      if (f.you) { const o = this.local(this.g.player.pos.x, this.g.player.pos.z).a > 0 ? 1 : -1, far = l.findIndex((m) => m.side !== o); this.touches = 1; return this.play(far < 0 ? 0 : far, 3.1); } this.g.audio.thud(this.at, 1); const was = l[f.who].side, n = nextTouch(l.map((m) => m.side), f.who, this.touches, rnd()); this.touches = n.over ? 1 : this.touches + 1; void was; if (this.joined && rnd() < 0.4) return this.send(this.forYou(1.6), 1.5, 3, 0, true); return this.play(n.to, n.over ? 2.6 : 2.1);
    }
    /* the ball is down: somebody fetches it and serves */ const m = l[Math.max(0, this.holder)]; for (const q of l) if (q !== m && !q.c.busy && !q.c.acting) { const h = this.world(q.a, q.b); if (this.go(q, h.x, h.z, 2, dt)) this.face(q, this.at, dt); } if (!m || m.c.busy || this.t > 0) return;
    if (this.phase === 0) { if (!m.c.acting && this.go(m, this.at.x, this.at.z, 2.4, dt)) { m.c.act('pickup', 1.4); this.phase = 1; this.t = 0.5; } } else if (this.phase === 1) { const h = this.world(m.side * 7, m.b * 0.4); this.at = { x: m.x + Math.sin(m.yaw) * 0.3, y: heightAt(m.x, m.z) + 1.05, z: m.z + Math.cos(m.yaw) * 0.3 }; if (!m.c.acting && this.go(m, h.x, h.z, 2.2, dt)) { this.phase = 2; this.t = 0.9; } }
    else { this.face(m, this.s, dt); m.c.act('swing', 1.5); this.at.y += 0.9; this.touches = 1; const o = l.map((q, i) => ({ q, i })).filter(({ q }) => q.side !== m.side); this.phase = 0; this.play(o.length ? o[Math.floor(rnd() * o.length)].i : 0, 2.8); }
  }
  private play(to: number, h: number) { const m = this.mates[to], p = this.world(m.side * (1.6 + rnd() * 3.6), clamp(m.b + (rnd() - 0.5) * 3, -3.6, 3.6)); this.send({ x: p.x, y: p.y + 2.05, z: p.z }, 1.15 + h * 0.12, h * 0.75, to); }

  /* --------------------------------------------------------------- football */
  private football(dt: number) {
    const l = this.mates, g = this.g, f = this.fly, pl = g.player; const here = this.local(this.at.x, this.at.z), h = l[this.holder] ?? l[0];
    for (const m of l) { if (m.c.busy || m.c.acting) continue; if (f && !f.you && m === l[f.who]) { this.go(m, f.to.x, f.to.z, 4.6, dt); continue; } if (!f && m === h) continue; /* keep a shape round the ball, a little towards the goal one is playing for */ const p = this.world(clamp(here.a * 0.55 + m.a * 0.7 + (h?.side === m.side ? -m.side * 2.5 : m.side * 1.5), -9, 9), clamp(here.b * 0.35 + m.b, -5.8, 5.8)); if (this.go(m, p.x, p.z, 3.1, dt)) this.face(m, this.at, dt); }
    /* anybody may run into the ball */ if (!pl.vehicle && dist2(pl.pos.x, pl.pos.z, this.at.x, this.at.z) < 0.75 && pl.speed > 0.8 && (!f || f.t > 0.25) && this.at.y - pl.pos.y < 0.9) { const v = 4 + pl.speed * 1.7, x = this.at.x + Math.sin(pl.yaw) * v, z = this.at.z + Math.cos(pl.yaw) * v; if (this.net({ x, z }, pl.yaw)) return; g.audio.thud(pl.pos, 2); this.at.y = heightAt(this.at.x, this.at.z) + 0.13; let to = 0, bd = 99; l.forEach((m, i) => { const d = dist2(m.x, m.z, x, z); if (d < bd) { bd = d; to = i; } }); return this.send({ x, y: heightAt(x, z) + 0.13, z }, 0.35 + v / 9, 0.3 + pl.speed * 0.08, to); }
    if (f) { f.t += dt; const k = clamp(f.t / f.T, 0, 1); this.at = lob(f.from, f.to, f.h, 1 - (1 - k) ** 1.5); if (k < 1) return; this.fly = null; if (this.phase === 2) { /* in the net */ this.phase = 0; this.cheer(); g.audio.thud(this.at, 3); this.t = 2; const p = this.world(0, 0); this.at = { ...p, y: p.y + 0.13 }; this.holder = Math.floor(rnd() * l.length); return; } if (f.you) { if (!this.caught(f)) { this.holder = 0; return; } return this.pass(l.findIndex(() => rnd() < 0.5)); } this.holder = f.who; this.t = 0.5 + rnd() * 1.1; return; }
    if (!h || h.c.busy) { this.holder = (this.holder + 1) % l.length; return; } if (h.c.acting) return; if (dist2(h.x, h.z, this.at.x, this.at.z) > 0.8) { this.go(h, this.at.x, this.at.z, 4, dt); return; }
    /* dribbling */ const goal = this.world(-h.side * 10, 0), d = dist2(h.x, h.z, goal.x, goal.z); this.go(h, goal.x, goal.z + 0, 2.7, dt); this.at = { x: h.x + Math.sin(h.yaw) * (0.5 + Math.abs(Math.sin(this.t * 7)) * 0.16), z: h.z + Math.cos(h.yaw) * (0.5 + Math.abs(Math.sin(this.t * 7)) * 0.16), y: 0 }; this.at.y = heightAt(this.at.x, this.at.z) + 0.13; this.spin += dt * 9;
    if (d < 6.5) { h.c.act('kick', 1.5); const w = rnd() < 0.62 ? (rnd() - 0.5) * 2.2 : (rnd() < 0.5 ? -1 : 1) * 2.6, p = this.world(-h.side * 10.6, w); if (Math.abs(w) < 1.3) this.phase = 2; return this.send({ ...p, y: p.y + 0.2 + rnd() * 0.5 }, 0.55, 0.3, l.findIndex((m) => m.side !== h.side)); } if (this.t <= 0) { h.c.act('kick', 1.7); if (this.joined && rnd() < 0.45) { const p = this.forYou(1.4); return this.send({ ...p, y: p.y - 1.37 }, 1, 0.25, 0, true); } this.pass(this.holder); }
  }
  private pass(from: number) { const l = this.mates, h = l[Math.max(0, from)], mine = l.map((m, i) => ({ m, i })).filter(({ m }) => m !== h && (rnd() < 0.24 ? m.side !== h.side : m.side === h.side)), to = mine.length ? mine[Math.floor(rnd() * mine.length)].i : (Math.max(0, from) + 1) % l.length, m = l[to], x = m.x + Math.sin(m.yaw) * 0.6, z = m.z + Math.cos(m.yaw) * 0.6; this.send({ x, y: heightAt(x, z) + 0.13, z }, 0.3 + dist2(x, z, this.at.x, this.at.z) / 10, 0.1, to); }
  /** A goal by the player. */
  private net(to: { x: number; z: number }, yaw: number): boolean { const A = this.local(this.at.x, this.at.z), B = this.local(to.x, to.z); for (const e of [-10, 10]) if ((A.a - e) * (B.a - e) < 0) { const k = (e - A.a) / (B.a - A.a), b = A.b + (B.b - A.b) * k; if (Math.abs(b) < 1.45) { const p = this.world(e * 1.07, b); this.phase = 2; this.send({ ...p, y: p.y + 0.3 }, 0.5, 0.3, 0); this.g.toast('Goal!', 'good'); this.g.audio.thud(this.g.player.pos, 3); void yaw; return true; } } return false; }

  /* ---------------------------------------------------------------- cricket */
  private cricket(dt: number) {
    const l = this.mates, [bowler, batter] = l, g = this.g; if (!bowler || !batter || bowler.c.busy || batter.c.busy) return; const home = (m: Mate, v = 2) => { const p = this.world(m.a, m.b); if (this.go(m, p.x, p.z, v, dt)) { this.face(m, this.at, dt); m.c.posing = POSE.court; } };
    { /* the batter waits side on */ const p = this.world(batter.a, batter.b); batter.x = p.x; batter.z = p.z; batter.yaw = this.s.yaw - Math.PI / 2; }
    for (const m of l.slice(2)) if (!m.c.busy && !m.c.acting && !(this.phase === 2 && l[this.holder] === m)) home(m); const rest = () => { batter.c.posing = POSE.guard; };
    if (this.phase === 0) { rest(); if (this.t > 0) { home(bowler); this.at = this.hand(bowler); return; } const t = -this.t, p = this.world(lerp(-11.5, -7.4, clamp(t / OVER.run, 0, 1)), 0.5); bowler.x = p.x; bowler.z = p.z; bowler.yaw = this.s.yaw + Math.PI / 2; const u = t - OVER.run; bowler.c.posing = u > -0.45 ? flow(u, [[-0.45, POSE.bowlUp], [-0.02, POSE.bowlTop]]) : null; bowler.c.play('jog'); this.at = { ...this.hand(bowler), y: p.y + (u > -0.3 ? 2 : 1.1) }; if (u >= 0) { const b = this.world(4.6, 0.1); this.send({ ...b, y: b.y + 0.62 }, OVER.air, 0, 1); this.phase = 1; this.t = 0; } return; }
    if (this.phase === 1) { const f = this.fly!; f.t += dt; const k = clamp(f.t / f.T, 0, 1), bounce = 0.66; this.at = lob(f.from, f.to, 0, k); const gr = heightAt(this.at.x, this.at.z) + 0.07; this.at.y = k < bounce ? lerp(f.from.y, gr, (k / bounce) ** 1.4) : gr + Math.sin(((k - bounce) / (1 - bounce)) * 1.5708) * 0.56; bowler.c.posing = flow(f.t, [[0, POSE.bowlTop], [0.22, POSE.bowlEnd], [0.7, POSE.ready]]); batter.c.posing = flow(f.t, [[0, POSE.guard], [0.5, POSE.back], [OVER.air - 0.07, POSE.back], [OVER.air, POSE.hit]]); if (k < 1) return; g.audio.thud(this.at, 2); const q = smack(rnd(), rnd()), you = this.joined && rnd() < 0.8, p = you ? this.forYou(2) : this.world(batter.a + q.a, q.b); let to = 2, bd = 99; if (!you) l.forEach((m, i) => { const d = dist2(m.x, m.z, p.x, p.z); if (i !== 1 && d < bd) { bd = d; to = i; } }); this.holder = to; this.send(you ? p : { ...p, y: p.y + 0.08 }, OVER.hit, q.h, to, you); this.phase = 2; return; }
    if (this.phase === 2) { const f = this.fly; batter.c.posing = flow(f ? f.t : 2, [[0, POSE.hit], [0.25, POSE.through], [1.2, POSE.guard]]); const m = l[this.holder]; if (f) { f.t += dt; const k = clamp(f.t / f.T, 0, 1); this.at = lob(f.from, f.to, f.h, k); if (!f.you && m && !m.c.busy) this.go(m, f.to.x, f.to.z, 5, dt); if (k < 1) return; this.fly = null; if (f.you) { const ok = this.caught(f); if (ok) { g.manners.say(batter.c, 'What a catch!'); } else this.at.y = heightAt(this.at.x, this.at.z) + 0.08; } this.t = OVER.pick; return; } if (m && !m.c.busy && !m.c.acting && this.t > 0.2 && dist2(m.x, m.z, this.at.x, this.at.z) > 0.5) { this.go(m, this.at.x, this.at.z, 5, dt); this.t = OVER.pick; return; } if (m && this.t > 0.55 && !m.c.acting) m.c.act('pickup', 1.5); if (this.t > 0) return; if (m) m.c.act('swing', 1.6); const b = this.world(bowler.a, bowler.b); this.at.y = Math.max(this.at.y, heightAt(this.at.x, this.at.z) + 1.5); this.send({ ...b, y: b.y + 1.2 }, OVER.back, 1.6, 0); this.phase = 3; return; }
    const f = this.fly!; rest(); home(bowler, 3); f.t += dt; const k = clamp(f.t / f.T, 0, 1); this.at = lob(f.from, f.to, f.h, k); if (k > 0.7 && !bowler.moving) bowler.c.posing = POSE.ready; if (k >= 1) { this.fly = null; this.phase = 0; this.t = OVER.rest; }
  }
  private hand(m: Mate): V3 { return { x: m.x - this.cy * 0.25 * Math.cos(m.yaw - this.s.yaw), y: heightAt(m.x, m.z) + 0.95, z: m.z + this.sy * 0.25 }; }

  /* ---------------------------------------------------------------- frisbee */
  private frisbee(dt: number) {
    const l = this.mates, f = this.fly; if (f) { f.t += dt; const k = clamp(f.t / f.T, 0, 1), c = Math.sin(k * 3.1416) * 1.1; this.at = lob(f.from, f.to, f.h, k); this.at.x += this.sy * c; this.at.z += this.cy * c; for (const m of l) { if (m.c.busy || m.c.acting) continue; if (!f.you && m === l[f.who]) { this.go(m, f.to.x, f.to.z, 4.4, dt); if (k > 0.75 && dist2(m.x, m.z, f.to.x, f.to.z) < 0.7) { this.face(m, f.from, dt); m.c.posing = POSE.ready; } } else { const p = this.world(m.a, m.b); if (this.go(m, p.x, p.z, 1.6, dt)) this.face(m, this.at, dt); } } if (k < 1) return; this.fly = null; if (f.you) { if (this.caught(f)) return this.throwTo(Math.floor(rnd() * l.length), 1.5); this.at.y = heightAt(this.at.x, this.at.z) + 0.05; let bd = 99; l.forEach((m, i) => { const d = dist2(m.x, m.z, this.at.x, this.at.z); if (d < bd) { bd = d; this.holder = i; } }); this.t = 0.6; return; } this.holder = f.who; this.t = 0.9 + rnd() * 1.4; return; }
    const m = l[this.holder] ?? l[0]; for (const q of l) if (q !== m && !q.c.busy && !q.c.acting) { const p = this.world(q.a, q.b); if (this.go(q, p.x, p.z, 1.6, dt)) this.face(q, m, dt); } if (!m || m.c.busy) { this.holder = (this.holder + 1) % l.length; return; } if (dist2(m.x, m.z, this.at.x, this.at.z) > 0.9) { this.go(m, this.at.x, this.at.z, 3.2, dt); return; } const o = l[(this.holder + 1) % l.length]; this.face(m, o, dt); m.c.play('idle'); m.c.posing = flow(0.5 - this.t, [[0, POSES.wind], [0.42, POSES.toss]]); this.at = { x: m.x + Math.sin(m.yaw) * 0.42, y: heightAt(m.x, m.z) + 1.08, z: m.z + Math.cos(m.yaw) * 0.42 }; if (this.t > 0) return; if (this.joined && rnd() < 0.5) return this.send(this.forYou(2.2), 1.7, 0.9, 0, true); this.throwTo((this.holder + 1) % l.length, 1.5);
  }
  private throwTo(i: number, T: number) { const m = this.mates[i], p = this.world(m.a + (rnd() - 0.5) * 2, m.b + (rnd() - 0.5) * 3.4); this.at.y = Math.max(this.at.y, p.y + 1); this.send({ ...p, y: p.y + 1.1 }, T, 0.7, i); }
}

const SAY: Partial<Record<BeachKind, string>> = { volley: 'Join the volleyball', football: 'Join the football', cricket: 'Field for the cricket', frisbee: 'Join the frisbee' };
/** The people on every beach: games, sunbathing, sandcastles and swimmers. Only the nearest groups exist, and they are the same ones every time one comes back. */
export class Beach {
  /** Those who lie or lean back here, who take up more room than somebody standing. */
  lying(out: Bulk[], p: V3) { for (const q of this.list) { if (q.s.kind !== 'sun' && q.s.kind !== 'lounge') continue; for (const m of q.mates) { if (!m.c.posing || !m.c.root.isEnabled() || Math.abs(m.x - p.x) > 4 || Math.abs(m.z - p.z) > 4) continue; const w = m.c.root.position; if (q.s.kind === 'lounge') row(out, m.x, p.y, m.z, m.yaw, -0.75, 0.85, 0.34); else if (m.i === 1) row(out, m.x, p.y, m.z, m.yaw, 0, 0.5, 0.3); else row(out, w.x, p.y, w.z, m.yaw, -1.75, 0.05, 0.24); } } }
  list: Party[] = []; private cells = new Map<string, Site | null>(); private wait = 0; private ban = new Map<string, number>(); private fixed: Site[] | null = null; near = false;
  constructor(private g: Game) { const off = (x: number, z: number, r: number) => { for (const p of this.list) if (!p.gone && dist2(p.s.x, p.s.z, x, z) < r) this.break(p); }; g.bus.on('explode', ({ at }) => off(at.x, at.z, 70)); g.bus.on('crime', ({ type }) => { if (type === 'shots' || type === 'shootPed') off(g.focus.x, g.focus.z, 45); }); }
  private break(p: Party) { p.scatter(); this.ban.set(p.s.key, this.g.time + 90); }
  get most() { const n = this.g.preset.peds; return n < 10 ? 6 : n < 18 ? 14 : n < 26 ? 20 : 26; }
  /** Sand one could lie on. Where the ground is painted by other rules, the beaches are known by name or height. */
  private sand(x: number, z: number, h: number) { if (h < 0.75 || h > 6.5) return false; if (inHal(x, z)) { const r = Math.hypot(x - HAL.x, z - HAL.z); return h < 2.7 && r > 226; } const v = veyRegion(x, z); if (v === 'Pearl Sands') return h < 4.6; return sandy(x, z, h); }
  /** Whether something fits, flat enough and with nothing in the way. */
  private fits(k: BeachKind, x: number, z: number, yaw: number) {
    const [ha, hb] = ROOM[k], c = Math.cos(yaw), q = Math.sin(yaw); let lo = 99, hi = -99; for (const a of [-1, -0.5, 0, 0.5, 1]) for (const b of [-1, 0, 1]) { const X = x + a * ha * c + b * hb * q, Z = z - a * ha * q + b * hb * c, h = heightAt(X, Z); if (!this.sand(X, Z, h)) return false; lo = Math.min(lo, h); hi = Math.max(hi, h); } if (hi - lo > (k === 'sun' || k === 'castle' ? 1 : 2.2)) return false;
    const r = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }; if (this.g.phys.world.intersectionWithShape({ x, y: hi + 1.35, z }, r, new RAPIER.Cuboid(ha, 0.9, hb), undefined, GROUPS.hitWorld)) return false; return ![...NETS, ...LOUNGERS].some((n) => { const dx = n.x - x, dz = n.z - z; return Math.abs(dx * c - dz * q) < ha + 2.2 && Math.abs(dx * q + dz * c) < hb + 2; });
  }
  /** What lives in one square of the map. */
  private cell(i: number, j: number): Site | null {
    const key = i + ',' + j, was = this.cells.get(key); if (was !== undefined) return was; let out: Site | null = null; const wish = wishes(i, j); for (let t = 0; t < 9 && !out; t++) {
      const x = (i + 0.2 + dice(i, j, 30 + t) * 0.6) * CELL, z = (j + 0.2 + dice(i, j, 40 + t) * 0.6) * CELL, h = heightAt(x, z), n = normalAt(x, z, 4), yaw = Math.hypot(n.x, n.z) > 0.004 ? Math.atan2(n.x, n.z) : 0;
      if (h < -1.35 && h > -3.4) { if ([16, 24, 32, 42].some((r) => { const X = x - Math.sin(yaw) * r, Z = z - Math.cos(yaw) * r; return this.sand(X, Z, heightAt(X, Z)); }) && dice(i, j, 2) < 0.62) out = { kind: dice(i, j, 9) < 0.65 ? 'swim' : 'float', x, z, yaw, key }; } else if (h > 0.9 && t < 6) for (const k of wish) if (this.fits(k, x, z, yaw)) { out = { kind: k, x, z, yaw, key }; break; }
    } this.cells.set(key, out); return out;
  }
  private sites(): Site[] {
    const f = this.g.focus, R = 72, l: Site[] = []; this.fixed ??= [...NETS.map((n, i): Site => ({ kind: 'volley', x: n.x, z: n.z, yaw: Math.PI / 2, key: 'net' + i, net: true })), ...LOUNGERS.filter((_, i) => dice(i, 5) < 0.5).map((n, i): Site => ({ kind: 'lounge', x: n.x, z: n.z, yaw: n.yaw, key: 'chair' + i, n: dice(i, 6) < 0.55 ? 2 : 1 }))];
    for (let i = Math.floor((f.x - R) / CELL); i <= Math.floor((f.x + R) / CELL); i++) for (let j = Math.floor((f.z - R) / CELL); j <= Math.floor((f.z + R) / CELL); j++) { const s = this.cell(i, j); if (s) l.push(s); } return [...l, ...this.fixed].filter((s) => dist2(s.x, s.z, f.x, f.z) < R && (this.ban.get(s.key) ?? 0) < this.g.time);
  }
  option() { if (this.g.player.vehicle || this.g.player.swimming) return null; const f = this.g.player.pos; for (const p of this.list) { const t = SAY[p.s.kind]; if (!t || p.gone || p.mates.length < 2 || dist2(p.s.x, p.s.z, f.x, f.z) > ROOM[p.s.kind][0] + 1.5) continue; return p.joined ? { text: 'Stop playing', run: () => p.leave() } : { text: t, run: () => { for (const q of this.list) q.leave(); p.join(); } }; } return null; }
  /** Good weather for the beach. */
  private get fine() { const s = this.g.sky; return s.night < 0.55 && s.wet < 0.3 && s.cold < 0.5; }
  update(dt: number) {
    const g = this.g, f = g.focus; if (!g.cast.arrived) return; this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = 0.22; const low = heightAt(f.x, f.z) < 14 && f.y < 60, want: Site[] = []; let n = 0; if (this.fine && low) for (const s of this.sites().sort((a, b) => this.rank(a) - this.rank(b))) { const k = s.n ?? ROOM[s.kind][2]; if (n + k > this.most) continue; n += k; want.push(s); }
      for (const p of [...this.list]) { const d = dist2(p.s.x, p.s.z, f.x, f.z), keep = !p.gone && want.some((s) => s.key === p.s.key); if (keep || (d < 90 && p.joined)) continue; if (p.mates.some((m) => m.c.busy)) continue; if (d < 60 && (d < 14 || g.inView(p.s.x, p.s.z)) && !(p.gone && !p.mates.length && d > 25)) continue; p.clear(); this.list.splice(this.list.indexOf(p), 1); }
      let here = this.list.reduce((a, p) => a + p.want, 0); for (const s of want) if (!this.list.some((p) => p.s.key === s.key) && here + (s.n ?? ROOM[s.kind][2]) <= this.most + 4) { this.list.push(new Party(g, s)); here += s.n ?? ROOM[s.kind][2]; break; } for (const p of this.list) if (p.fill()) { this.wait = 0.1; break; } this.near = this.list.length > 0;
    }
    /* nobody waits for a car to arrive */ for (const p of this.list) { if (p.gone) continue; for (const v of g.fleet.list) { if (v.dead || v.gone) continue; const q = v.pos; if (Math.abs(q.x - p.s.x) > 16 || Math.abs(q.z - p.s.z) > 16 || Math.abs(v.speed) < 3) continue; if (p.mates.some((m) => dist2(m.x, m.z, q.x, q.z) < 5.5)) { this.break(p); break; } } if (!p.gone) p.update(dt); else for (const m of p.mates) if (!m.c.busy) m.c.update(dt); }
  }
  /** Games first when they are about as near as anything else. */
  private rank(s: Site) { const f = this.g.focus; return dist2(s.x, s.z, f.x, f.z) - (SAY[s.kind] ? 14 : 0); }
  clear() { for (const p of this.list) p.clear(); this.list = []; }
}
