import { clamp, lerp, smooth, wrapAngle, type V2 } from '../core/math';
import { RUNWAY, TAXI } from './layout';
import { seaWay, isleById, type IsleId } from './trip';
import { Course } from '../sea/course';

/* Planes and ferries run on the clock, as the trains do: where each one is depends only on the time. */
/** Stands beside the terminal. Aircraft park with the nose towards it. */
export const GATES = [{ x: -590, z: 110 }, { x: -590, z: 148 }, { x: -590, z: 186 }];
export const TURN = 360, SLOT = TURN / GATES.length;
export type Phase = 'gate' | 'push' | 'taxi' | 'roll' | 'climb' | 'away' | 'land' | 'brake' | 'in';
export interface PlaneAt { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; phase: Phase; /** Seconds until this phase ends. */ left: number; speed: number; flight: number }
const A = 7.05, R = RUNWAY.x, X = TAXI.x, LINE = -150, EXIT = 60, HP = Math.PI / 2;
/** Where flights go, in turn. */
export const ROUTES: IsleId[] = ['vey', 'hal', 'syl', 'lan', 'dino', 'mir', 'qad', 'mer'];
interface Way { pts: [number, number][]; len: number; cum: number[] }
/** A taxi route with its corners rounded off. */
function way(raw: [number, number][], r = 12): Way { const p: [number, number][] = [raw[0]]; for (let i = 1; i + 1 < raw.length; i++) { const [ax, az] = raw[i - 1], [bx, bz] = raw[i], [cx, cz] = raw[i + 1], d = Math.hypot(ax - bx, az - bz), e = Math.hypot(cx - bx, cz - bz), q = Math.min(r, d / 2, e / 2), s = [bx + ((ax - bx) / d) * q, bz + ((az - bz) / d) * q], f = [bx + ((cx - bx) / e) * q, bz + ((cz - bz) / e) * q]; for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; p.push([u * u * s[0] + 2 * u * t * bx + t * t * f[0], u * u * s[1] + 2 * u * t * bz + t * t * f[1]]); } } p.push(raw[raw.length - 1]); const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { pts: p, cum, len: cum[cum.length - 1] }; }
function along(w: Way, s: number): [number, number] { s = clamp(s, 0, w.len); let i = 1; while (i < w.cum.length - 1 && w.cum[i] < s) i++; const k = (s - w.cum[i - 1]) / (w.cum[i] - w.cum[i - 1] || 1); return [lerp(w.pts[i - 1][0], w.pts[i][0], k), lerp(w.pts[i - 1][1], w.pts[i][1], k)]; }
const facing = (w: Way, s: number) => { const [ax, az] = along(w, s - 5), [bx, bz] = along(w, s + 5); return Math.atan2(bx - ax, bz - az); };
/** Starts and ends standing still. */ const ease = (t: number, a = 0.12) => { const v = 1 / (1 - a); return t < a ? (v * t * t) / (2 * a) : t > 1 - a ? 1 - (v * (1 - t) ** 2) / (2 * a) : v * (t - a / 2); };
const PUSH = 12, OUT = 42, ROLL = 13, CLIMB = 30, LAND = 34, BRAKE = 12, IN = 28;
const outs = GATES.map((g) => way([[X, g.z + 15], [X, LINE], [R, LINE], [R, LINE + 24]], 16)), ins = GATES.map((g) => way([[R, EXIT + 22], [R, EXIT], [X, EXIT], [X, g.z], [g.x, g.z]], 14)), backs = GATES.map((g) => way([[g.x, g.z], [X, g.z], [X, g.z + 15]], 13));
/** Seconds of each flight spent at its stand, before it is pushed back. */
export const STAND = SLOT;
export function planeAt(k: number, time: number): PlaneAt {
  const g = GATES[k], all = time + k * SLOT, flight = Math.floor(all / TURN), t = all - flight * TURN, o = (phase: Phase, left: number, x: number, y: number, z: number, yaw: number, speed = 0, pitch = 0, roll = 0): PlaneAt => ({ x, y, z, yaw, pitch, roll, phase, left, speed, flight: flight * GATES.length + k }); let u = t - STAND;
  if (u < 0) return o('gate', -u, g.x, A, g.z, HP); if (u < PUSH) { const w = backs[k], s = ease(u / PUSH) * w.len, [x, z] = along(w, s), /* tail first */ f = s < 2 ? HP : wrapAngle(facing(w, s) + Math.PI); return o('push', PUSH - u, x, A, z, f, 2.5); } u -= PUSH;
  if (u < OUT) { const w = outs[k], s = ease(u / OUT, 0.08) * w.len, [x, z] = along(w, s); return o('taxi', OUT - u, x, A, z, facing(w, Math.min(s, w.len - 5)), w.len / OUT); } u -= OUT;
  const z0 = LINE + 24, acc = (2 * 300) / (ROLL * ROLL), top = acc * ROLL; if (u < ROLL) return o('roll', ROLL - u, R, A, z0 + (acc * u * u) / 2, 0, acc * u, -0.13 * smooth(ROLL - 2.5, ROLL, u)); u -= ROLL;
  if (u < CLIMB) return o('climb', CLIMB - u, R - smooth(8, CLIMB, u) * 420, A + 11 * u * smooth(0, 5, u) + 0.16 * u * u, z0 + 300 + top * u + 0.6 * u * u, -smooth(8, 16, u) * 0.3, top, -0.13 - 0.1 * smooth(0, 4, u), smooth(7, 11, u) * (1 - smooth(18, 24, u)) * 0.22);
  const end = TURN - (LAND + BRAKE + IN); u = t - end; if (u < 0) return o('away', -u, R - 420, 600, 3200, 0); const zt = 430, v = 62;
  if (u < LAND) { const q = LAND - u, flare = smooth(3.5, 0, q); return o('land', q, R + smooth(20, LAND, q) * 260, A + q * 3.6 * (1 - flare * 0.55) * smooth(0, 1.2, q), zt + v * q, Math.PI + smooth(18, 26, q) * 0.09, v, 0.03 - 0.09 * smooth(6, 0.5, q)); } u -= LAND;
  const far = zt - (EXIT + 22), slow = 9; if (u < BRAKE) { /* from landing speed to a walk, over the length of the runway */ const a = u / BRAKE, s = v * BRAKE * (a - a * a * 0.5) * 0.9 + slow * BRAKE * a * a * 0.5, S = v * BRAKE * 0.5 * 0.9 + slow * BRAKE * 0.5; return o('brake', BRAKE - u, R, A, zt - (s / S) * far, Math.PI, lerp(v, slow, a), -0.05 * (1 - smooth(0, 1.5, u))); } u -= BRAKE;
  const w = ins[k], n = u / IN, s = (n < 0.8 ? n / 0.9 : 1 - (5 * (1 - n) ** 2) / 1.8) * w.len, [x, z] = along(w, s); return o('in', IN - u, x, A, z, facing(w, s) + wrapAngle(HP - facing(w, s)) * smooth(w.len - 16, w.len - 5, s), (w.len / IN / 0.9) * Math.min(1, (1 - n) * 5));
}
/** Where the flight of a stand is going. */
export const bound = (p: PlaneAt): IsleId => ROUTES[p.flight % ROUTES.length], number = (p: PlaneAt) => `IC ${201 + (p.flight % 60)}`;

/** The island ferries: each has its berth at the city and a list of islands it calls at in turn. */
export interface Boat { id: string; name: string; /** Middle of the boat at its berth, lying with the bow to the east. */ berth: V2; /** Which side the quay is on: 1 left, the north. */ calls: IsleId[] }
export const BOATS: Boat[] = [{ id: 'tern', name: 'Tern', berth: { x: -226, z: 960.2 }, calls: ['hal', 'mer'] }, { id: 'heron', name: 'Heron', berth: { x: -182, z: 960.2 }, calls: ['syl', 'dino'] }, { id: 'osprey', name: 'Osprey', berth: { x: 180, z: 1014.6 }, calls: ['vey', 'lan', 'mir', 'qad'] }];
export const LIE = 34, SLIDE = 8, CALL = 24, TOP = 22, SHY = 30;
export interface BoatAt { x: number; z: number; yaw: number; speed: number; at: IsleId | null; /** The island it goes to, or has just left. */ to: IsleId; /** Seconds until it leaves, or until it arrives. */ left: number; home: boolean }
interface Trip { to: IsleId; c: Course; run: number; len: number; all: number }
const trips = new Map<string, { list: Trip[]; all: number }>(), ACC = 1.1, runTime = (d: number) => d / TOP + TOP / ACC, gone = (d: number, t: number) => { const T = runTime(d), ta = TOP / ACC; return t < ta ? (ACC * t * t) / 2 : t > T - ta ? d - (ACC * (T - t) ** 2) / 2 : (TOP * ta) / 2 + TOP * (t - ta); };
function plans(b: Boat) { let r = trips.get(b.id); if (r) return r; const off = { x: b.berth.x, z: b.berth.z + 16 }, list = b.calls.map((to): Trip => { const w = seaWay(off, isleById(to).pier), c = new Course([off, { x: off.x + 30, z: off.z + 12 }, ...w.slice(1)], 4), len = Math.max(60, c.length - SHY), run = runTime(len); return { to, c, run, len, all: LIE + SLIDE + run + CALL + run + SLIDE }; }); r = { list, all: list.reduce((a, q) => a + q.all, 0) }; trips.set(b.id, r); return r; }
export const boatRound = (b: Boat) => plans(b).all;
const E = HP; export function boatAt(b: Boat, time: number): BoatAt {
  const p = plans(b); let t = ((time % p.all) + p.all) % p.all, i = 0; while (i < p.list.length - 1 && t >= p.list[i].all) t -= p.list[i++].all; const q = p.list[i], off = 16, o = (x: number, z: number, yaw: number, speed: number, at: IsleId | null, left: number, home: boolean): BoatAt => ({ x, z, yaw, speed, at, to: q.to, left, home }), B = b.berth;
  if (t < LIE) return o(B.x, B.z, E, 0, 'main', LIE - t, false); t -= LIE; if (t < SLIDE) return o(B.x, B.z + off * smooth(0, SLIDE, t), E, 1.5, null, SLIDE - t + q.run, false); t -= SLIDE; const turn = (a: number, c: number, k: number) => a + wrapAngle(c - a) * k;
  if (t < q.run) { const s = gone(q.len, t), c = q.c.at(s); return o(c.x, c.z, turn(E, q.c.yaw(s), smooth(0, 45, s)), (gone(q.len, Math.min(q.run, t + 0.5)) - s) * 2, null, q.run - t, false); } t -= q.run; const e = q.c.at(q.len), ya = q.c.yaw(q.len);
  if (t < CALL) return o(e.x, e.z, ya + Math.PI * smooth(CALL - 10, CALL, t), 0, q.to, CALL - t, false); t -= CALL;
  if (t < q.run) { const s = q.len - gone(q.len, t), c = q.c.at(s); return o(c.x, c.z, q.c.yaw(s) + Math.PI, Math.abs(gone(q.len, Math.min(q.run, t + 0.5)) - gone(q.len, t)) * 2, null, q.run - t + SLIDE, true); } t -= q.run;
  /* it turns on the spot and then slides in sideways */ return o(B.x, B.z + off * (1 - smooth(SLIDE * 0.45, SLIDE, t)), turn(q.c.yaw(0) + Math.PI, E, smooth(0, SLIDE * 0.7, t)), 1.5, null, SLIDE - t, true);
}
/** Seconds until a boat next leaves the city for an island. */
export function sails(b: Boat, to: IsleId, time: number) { const p = plans(b); let t = ((time % p.all) + p.all) % p.all, a = 0; for (const q of p.list) { if (q.to === to) { const w = a + LIE - t; return w < 0 ? w + p.all : w; } a += q.all; } return Infinity; }
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
