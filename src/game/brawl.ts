import type { Character } from '../entities/character';
import { damp, wrapAngle } from '../core/math';

/** Rules and reactions for fighting up close. The rules have no rendering attached, so they can be tested. */
export type MoveId = 'jab' | 'cross' | 'hook' | 'kick' | 'round' | 'bat' | 'machete';
export interface MoveDef { clip: string; /** Playing speed, and the second within the clip when it lands. */ rate: number; at: number; /** Times the weapon's damage, or plain damage for kicks. */ dmg: number; /** Balance taken from whoever is hit. */ poise: number; /** Speed they are thrown back at. */ push: number; /** Seconds before the next move may start, counted from the start of this one. */ next: number; reach: number; high: boolean; heavy: boolean; limb: string }
export const MOVES: Record<MoveId, MoveDef> = {
  jab: { clip: 'jab', rate: 1.25, at: 0.19, dmg: 0.85, poise: 20, push: 1.6, next: 0.3, reach: 1.9, high: true, heavy: false, limb: 'Hand.L' },
  cross: { clip: 'cross', rate: 1.45, at: 0.27, dmg: 1, poise: 26, push: 2.2, next: 0.34, reach: 1.9, high: true, heavy: false, limb: 'Hand.R' },
  hook: { clip: 'hook', rate: 1.15, at: 0.235, dmg: 1.6, poise: 60, push: 4, next: 0.58, reach: 1.9, high: true, heavy: true, limb: 'Hand.R' },
  kick: { clip: 'kick', rate: 1.2, at: 0.29, dmg: 20, poise: 55, push: 5.5, next: 0.6, reach: 2.2, high: false, heavy: true, limb: 'Foot.R' },
  round: { clip: 'round', rate: 1.35, at: 0.44, dmg: 30, poise: 100, push: 6, next: 0.72, reach: 2.2, high: true, heavy: true, limb: 'Foot.R' },
  bat: { clip: 'swing', rate: 1.6, at: 0.4, dmg: 1, poise: 65, push: 5, next: 0.72, reach: 2.5, high: true, heavy: true, limb: '' },
  machete: { clip: 'swing', rate: 1.95, at: 0.4, dmg: 1, poise: 45, push: 3, next: 0.58, reach: 2.3, high: true, heavy: false, limb: '' },
};
/** Seconds after the last hit during which the next one still belongs to the same combination. */
export const COMBO_GAP = 0.95;
/** Which move comes out: left, right, then a heavy hook. A kick after two punches, or out of a run, is a roundhouse. */
export function choose(kick: boolean, weapon: string, step: number, running: boolean): MoveId {
  if (kick) return step >= 2 || running ? 'round' : 'kick'; if (weapon === 'bat' || weapon === 'machete') return weapon; return step % 3 === 0 ? 'jab' : step % 3 === 1 ? 'cross' : 'hook';
}
export type Outcome = 'block' | 'flinch' | 'stagger' | 'down' | 'ko';
/** What a hit does to someone, from the health and balance they have left. */
export function outcome(hp: number, poise: number, taken: number, guarding: boolean): Outcome { if (guarding && taken < 50) return 'block'; if (hp <= 0) return 'ko'; const left = poise - taken; return left <= 0 ? 'down' : left < 50 || taken >= 45 ? 'stagger' : 'flinch'; }
export const STUN: Record<Outcome, number> = { block: 0.15, flinch: 0.34, stagger: 0.8, down: 0, ko: 0 };
/** Damage that gets through a raised guard. */
export const GUARDED = 0.2;

/** Anybody who can be fought. */
export interface Body { c: Character; x: number; y: number; z: number; yaw: number; vx: number; vz: number }
/** How one person takes punishment and gives it back: balance, stagger, being knocked down and getting up, guard, and the wind-up before their own blows. */
export class Reel {
  poise = 100; stun = 0; private lie = 0; private up = 0; guard = 0; private wind = 0;
  get busy() { return this.stun > 0 || this.lie > 0 || this.up > 0; } get grounded() { return this.lie > 0 || this.up > 0; } get winding() { return this.wind > 0; }
  /** Takes a hit. `dir` is the way the blow travels, its length the speed they are thrown at. */
  take(b: Body, hp: number, poise: number, dir: { x: number; z: number }, high: boolean): Outcome {
    if (this.lie > 0 || this.up > 0) poise = Math.min(poise, 10); const o = outcome(hp, this.poise, poise, this.guard > 0), L = Math.hypot(dir.x, dir.z) || 1, k = o === 'block' ? 0.35 : o === 'down' || o === 'ko' ? 1.15 : 1; b.vx = dir.x * k; b.vz = dir.z * k; this.wind = 0;
    if (o !== 'block') this.poise = o === 'down' ? 100 : Math.max(5, this.poise - poise); const lx = (dir.x * Math.cos(b.yaw) - dir.z * Math.sin(b.yaw)) / L, lz = (dir.x * Math.sin(b.yaw) + dir.z * Math.cos(b.yaw)) / L; b.c.upper('');
    if (o === 'down' || o === 'ko') { b.yaw = Math.atan2(-dir.x, -dir.z); this.stun = 0; this.guard = 0; if (this.lie <= 0 || o === 'ko') b.c.act('fall_back', 1.35); this.up = 0; this.lie = o === 'ko' ? 0 : 1.5; }
    else if (this.lie <= 0 && this.up <= 0) { b.c.flinch(lx, lz, o === 'block' ? 0.35 : o === 'stagger' ? 1.25 : 0.85, high); if (o !== 'block') b.c.act(high ? 'hithead' : 'hit', o === 'stagger' ? 0.75 : 1.2); this.stun = Math.max(this.stun, STUN[o]); }
    return o;
  }
  /** Knocked over by something other than a fist, such as a car, and able to get up again. */
  floor(seconds: number) { this.lie = seconds; this.up = this.stun = this.wind = 0; }
  /** Runs reactions. True while the person cannot act; they are then moved and drawn here. */
  step(dt: number, b: Body, ground: () => number): boolean {
    this.poise = Math.min(100, this.poise + dt * 16); this.guard = Math.max(0, this.guard - dt); if (!this.busy) return false; const k = damp(this.lie > 0 ? 3.2 : 5.5, dt); b.vx -= b.vx * k; b.vz -= b.vz * k; b.x += b.vx * dt; b.z += b.vz * dt; b.y += (ground() - b.y) * damp(14, dt);
    if (this.stun > 0) this.stun -= dt; else if (this.lie > 0) { if ((this.lie -= dt) <= 0) { const s = b.c.shift('rise'); b.x += s.x * Math.cos(b.yaw) + s.z * Math.sin(b.yaw); b.z += s.z * Math.cos(b.yaw) - s.x * Math.sin(b.yaw); const speed = 2.3; b.c.act('rise', speed); this.up = b.c.rigData.length('rise') / speed; } } else this.up -= dt;
    b.c.update(dt); b.c.place(b.x, b.y, b.z, b.yaw); return true;
  }
  /** Draws an arm back. The blow lands `wait` seconds later unless they are hit first. */
  windUp(wait: number) { this.wind = wait; }
  /** True on the frame a blow lands. */
  lands(dt: number) { if (this.wind <= 0) return false; this.wind -= dt; return this.wind <= 0; }
  reset() { this.poise = 100; this.stun = this.lie = this.up = this.guard = this.wind = 0; }
}
/** Turns someone towards a point. */
export const face = (b: Body, x: number, z: number, rate: number, dt: number) => { b.yaw += wrapAngle(Math.atan2(x - b.x, z - b.z) - b.yaw) * damp(rate, dt); };
