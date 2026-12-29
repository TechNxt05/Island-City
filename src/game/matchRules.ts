import { clamp, type Rng } from '../core/math';

/** Rules of the three stadium games, kept free of graphics so they can be tested. */
export type MatchId = 'cricket' | 'football' | 'tennis';
/** Gold, silver and bronze: runs in an over, goals out of five, points ahead at the end of the tennis. */
export const GOALS: Record<MatchId, [number, number, number]> = { cricket: [24, 16, 10], football: [5, 4, 3], tennis: [4, 2, 1] };
export const matchGrade = (id: MatchId, v: number): 0 | 1 | 2 | 3 => (v >= GOALS[id][0] ? 3 : v >= GOALS[id][1] ? 2 : v >= GOALS[id][2] ? 1 : 0);
export const MATCH_PRIZE = [0, 150, 350, 800], MATCH_FEE = 25;

/** Fielders by the angle they stand at, seen from the batter: 0 is straight back past the bowler, plus is to the right. */
export const FIELDERS = [-1.25, -0.6, 0.12, 0.7, 1.35];
export interface Shot { kind: 'miss' | 'bowled' | 'caught' | 'hit'; runs: number; ang: number; loft: number }
/** `err` is how late the swing was in seconds (early is minus), `aim` runs from -1 to 1, `loft` hits in the air. */
export function bat(err: number, aim: number, loft: boolean, r: Rng): Shot {
  const a = Math.abs(err), ang = clamp(aim, -1, 1) * 1.15 - clamp(err / 0.17, -1, 1) * 0.3; if (a > 0.17) return { kind: r() < 0.4 ? 'bowled' : 'miss', runs: 0, ang: 0, loft: 0 };
  const near = FIELDERS.some((f) => Math.abs(f - ang) < 0.13), q = a < 0.05 ? 2 : a < 0.1 ? 1 : 0;
  if (loft) return q === 2 ? { kind: 'hit', runs: 6, ang, loft: 1 } : q === 1 ? (near && r() < 0.6 ? { kind: 'caught', runs: 0, ang, loft: 0.9 } : { kind: 'hit', runs: 4, ang, loft: 0.7 }) : r() < 0.6 ? { kind: 'caught', runs: 0, ang, loft: 0.8 } : { kind: 'hit', runs: 1, ang, loft: 0.4 };
  return { kind: 'hit', runs: q === 2 ? (near ? 2 : 4) : q === 1 ? (near ? 1 : 2) : near ? 0 : 1, ang, loft: 0 };
}
/** Seconds from the bowler's hand to the bat. */
export const delivery = (ball: number, r: Rng) => 1.12 - ball * 0.035 + (r() - 0.5) * 0.22;

/** Where the keeper will dive, -1 to 1 across the goal and 0 to 1 up it. Better keepers read more of the shot. */
export const keeper = (x: number, y: number, round: number, r: Rng) => { const read = r() < 0.26 + round * 0.04, side = read ? Math.sign(x || 1) : Math.sign(r() - 0.5) || 1; return { x: side * (read ? clamp(Math.abs(x) * (0.55 + r() * 0.4), 0.1, 0.82) : 0.3 + r() * 0.5), y: clamp(read ? y * (0.6 + r() * 0.5) : r() * 0.7, 0.1, 0.85) }; };
export type Kick = 'goal' | 'saved' | 'wide' | 'post';
export function penalty(x: number, y: number, k: { x: number; y: number }): Kick { if (Math.abs(x) > 1.03 || y > 1.05) return 'wide'; if (Math.abs(x) > 0.97 || y > 0.97) return 'post'; return Math.hypot((x - k.x) * 3.66, (y - k.y) * 2.2) < 0.85 ? 'saved' : 'goal'; }

/** One stroke in a rally. `off` is how far the racket is from the ball in metres. */
export function stroke(err: number, off: number, aim: number, r: Rng): { ok: boolean; x: number; speed: number; why?: string } {
  const a = Math.abs(err); if (off > 1.7) return { ok: false, x: 0, speed: 0, why: 'Out of reach' }; if (a > 0.22) return { ok: false, x: 0, speed: 0, why: err < 0 ? 'Too early' : 'Too late' };
  const x = clamp(aim, -1, 1) * 3.75 + (r() - 0.5) * (1 + a * 23); if (Math.abs(x) > 4.12) return { ok: false, x, speed: 1, why: 'Out' }; return { ok: true, x, speed: 1 + (0.19 - a) * 2 };
}
/** Whether the other player gets the ball back. Wide, fast shots are harder, and so is the end of a long rally. */
export const returns = (dx: number, speed: number, rally: number, r: Rng) => r() < clamp(1.28 - Math.abs(dx) * 0.04 - (speed - 1) * 0.42 - rally * 0.035, 0.2, 0.97);
/** First to five points. */
export const TENNIS_TO = 5;
