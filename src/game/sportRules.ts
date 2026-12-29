import { clamp, damp, lerp, smooth } from '../core/math';

/** Flying, surfing and scoring for the adventure sports. No engine code, so it can be tested alone. */
export type SportId = 'sky' | 'para' | 'surf' | 'dive' | 'ski';
export interface Stick { x: number; y: number }
export interface Flight { yaw: number; vx: number; vy: number; vz: number; /** Forward speed through the air. */ v: number; /** Lean into the turn, positive to the left. */ bank: number; /** Head-down angle of a falling body, 0 flat to 1 straight down. */ dive: number }
export const flight = (yaw: number, v = 0, vy = 0): Flight => ({ yaw, vx: Math.sin(yaw) * v, vy, vz: Math.cos(yaw) * v, v, bank: 0, dive: 0 });
const along = (f: Flight) => { f.vx = Math.sin(f.yaw) * f.v; f.vz = Math.cos(f.yaw) * f.v; };

/** Free fall. Forward dives and tracks, back flattens out and slows down. */
export function fall(f: Flight, s: Stick, dt: number) {
  f.dive += (clamp(s.y, 0, 1) - f.dive) * damp(2.2, dt); f.bank += (-s.x * 0.5 - f.bank) * damp(4, dt); f.yaw -= s.x * 1.5 * dt; const back = clamp(-s.y, 0, 1);
  const down = 46 + 24 * f.dive - 7 * back, fwd = 3 + 21 * f.dive - 7 * back; f.vy = Math.max(-down, f.vy - 9.8 * dt) + Math.max(0, -down - f.vy) * damp(0.9, dt); f.v += (fwd - f.v) * damp(1.3, dt); along(f);
}
export interface Wing { v: number; fast: number; slow: number; sink: number; fastSink: number; slowSink: number; turn: number }
export const WINGS: Record<'chute' | 'glider', Wing> = { chute: { v: 9.5, fast: 13.5, slow: 4.5, sink: 4.4, fastSink: 7.5, slowSink: 2.2, turn: 1.15 }, glider: { v: 10.5, fast: 15.5, slow: 7.6, sink: 1.15, fastSink: 2.7, slowSink: 1, turn: 0.8 } };
/** Flying under a wing. Forward speeds up, back brakes, turns cost height, and `air` is the lift of the air around it. */
export function wing(f: Flight, s: Stick, dt: number, w: Wing, air = 0) {
  const y = clamp(s.y, -1, 1), v = y > 0 ? lerp(w.v, w.fast, y) : lerp(w.v, w.slow, -y), sink = (y > 0 ? lerp(w.sink, w.fastSink, y) : lerp(w.sink, w.slowSink, -y)) + Math.abs(f.bank) * w.sink * 0.7;
  f.bank += (-s.x * 0.62 - f.bank) * damp(2.4, dt); f.yaw += (f.bank / 0.62) * w.turn * dt; f.v += (v - f.v) * damp(1.2, dt); f.vy += (air - sink - f.vy) * damp(f.vy < -20 ? 2.2 : 1.8, dt); f.dive = 0; along(f);
}
/** Damage from touching down. Braking makes it soft. */
export const landing = (vy: number) => Math.max(0, (-vy - 8.5) * 9);

export interface Thermal { x: number; z: number; r: number; up: number }
export const liftAt = (l: readonly Thermal[], x: number, z: number) => { let a = 0; for (const t of l) { const d = Math.hypot(x - t.x, z - t.z) / t.r; if (d < 1) a = Math.max(a, t.up * (1 - d * d)); } return a; };
/** Where to land, where the flights begin, and the rings between. */
export const LAND = { sky: { x: -90, z: 812 }, para: { x: -640, z: 60 } };
export interface Ring { x: number; y: number; z: number; r: number }
const A = -0.25, OUT = 560; export const SKY_START = { x: LAND.sky.x - Math.sin(A) * OUT, y: 1100, z: LAND.sky.z - Math.cos(A) * OUT, yaw: A };
export const skyRings = (): Ring[] => ([[0.08, 8, 965], [0.14, -12, 835], [0.2, -28, 705], [0.27, -10, 575], [0.33, 16, 455], [0.39, 4, 345]] as const).map(([k, s, y]) => ({ x: SKY_START.x + Math.sin(A) * OUT * k + Math.cos(A) * s, y, z: SKY_START.z + Math.cos(A) * OUT * k - Math.sin(A) * s, r: 18 }));
/** Rising air by the mountain and over warm ground. */
export const THERMALS: Thermal[] = [{ x: -330, z: -560, r: 70, up: 4.6 }, { x: -420, z: -330, r: 62, up: 4.2 }, { x: -520, z: -130, r: 60, up: 3.8 }];
export const PARA_START = { x: -196, y: 132, z: -706, yaw: Math.atan2(THERMALS[0].x + 196, THERMALS[0].z + 706) };
export const PARA: Ring[] = ([[-262, -636, 122], [-335, -548, 122], [-388, -432, 120], [-428, -318, 118], [-490, -190, 112], [-545, -90, 100]] as const).map(([x, z, y]) => ({ x, y, z, r: 16 }));
/** Buoy gates of the jet ski course, in order, and its ramps: place and heading. */
export const GATES: [number, number][] = [[430, 985], [490, 1010], [550, 975], [610, 1000], [665, 960], [725, 985], [735, 1045], [670, 1075], [605, 1045], [540, 1080], [470, 1060], [425, 1030]];
export const RAMPS: [number, number, number][] = [[580, 987, 1.18], [572, 1062, -1.09]];
/** Points for landing near the middle of the target. */
export const bullseye = (d: number) => (d < 2 ? 500 : d < 5 ? 400 : d < 10 ? 280 : d < 20 ? 150 : d < 45 ? 60 : 0);

/* ------------------------------------------------------------------ surfing */
/** The wave rolls to the shore, towards -z, and breaks from one end to the other, towards +x. Distances: `u` along the crest, `s` in front of it. */
export const WAVE = { high: 3.1, face: 7.5, speed: 5.6, peel: 7.4, from: 1075, to: 925, half: 125, x: -40 };
/** How far the wave has broken at a point: below 0 still smooth, 0 to 1 throwing its lip, above 1 white water. */
export const broken = (u: number, curl: number) => (curl - u) / 9 + 1;
/** Height of the crest along the wave: full near the breaking part, lower on the shoulder and in the white water. */
export function crest(u: number, curl: number, k = 1) { const b = broken(u, curl), ends = smooth(WAVE.half, WAVE.half - 30, Math.abs(u)); return WAVE.high * k * ends * (b < 0 ? lerp(1, 0.42, smooth(0, -5.5, b)) : b > 1 ? lerp(1, 0.34, smooth(1, 2.4, b)) : 1); }
/** Shape of the face in front of the crest: hollow, steep at the top and flat at the bottom. */
export const faceAt = (s: number, hollow = 0) => { const q = clamp(s / WAVE.face, 0, 1); return (1 - q) ** (2 + hollow * 1.4); };

export interface Surfer { u: number; s: number; /** Speed over the water. */ v: number; /** Heading: 0 along the wave, positive towards the shore. */ a: number; air: number; vy: number; y: number; spin: number; score: number; tube: number; best: string; say: string; end: '' | 'caught' | 'fell' | 'lost' | 'shore' }
export const surfer = (u: number): Surfer => ({ u, s: 2.2, v: 7.5, a: 0.5, air: 0, vy: 0, y: 0, spin: 0, score: 0, tube: 0, best: '', say: '', end: '' });
/** One step of riding. `curl` is where the lip comes down, `k` the size of the wave now. */
export function surf(q: Surfer, st: Stick, dt: number, curl: number, k: number) {
  if (q.end) return; q.say = ''; const gap = q.u - curl, H = crest(q.u, curl, k);
  if (q.air > 0) { /* off the lip: spin, then land pointing down the face */
    q.air += dt; q.vy -= 9.8 * dt; q.y += q.vy * dt; q.a -= st.x * 5.2 * dt; if (Math.abs(st.x) < 0.1) q.a += Math.atan2(Math.sin(0.6 - q.a), Math.cos(0.6 - q.a)) * 2.6 * dt; /* the nose drops by itself */ q.spin += Math.abs(st.x) * 5.2 * dt; q.u += Math.cos(0.3) * q.v * 0.7 * dt; q.s = Math.min(3, q.s + 1.8 * dt);
    if (q.y <= H * faceAt(q.s, 0.5)) { const turns = Math.round(q.spin / Math.PI) * 180, off = Math.abs(Math.atan2(Math.sin(q.a - 0.6), Math.cos(q.a - 0.6))); if (off > 1.25) { q.end = 'fell'; return; } const pts = Math.round(80 + q.air * 90 + turns * 0.9); q.score += pts; q.say = q.best = turns ? `${turns}° air +${pts}` : `Air +${pts}`; q.a = 0.6; q.air = 0; q.v = Math.max(6, q.v * 0.92); }
    return;
  }
  const steep = ((2 + 0.7) * (1 - clamp(q.s / WAVE.face, 0, 1)) ** 1.7 * H) / WAVE.face; q.a += (-st.x * 2.4 - (st.x ? 0 : (q.a - 0.12) * 0.9)) * dt; q.a = clamp(q.a, -1.5, 1.5);
  const pump = st.y > 0 ? 1.4 : 0, power = clamp(H / WAVE.high, 0, 1), near = clamp(1 - gap / 34, 0, 1); q.v += (Math.sin(q.a) * steep * 9.8 * 0.8 + (4.7 * power * (0.46 + near * 0.8) + pump) * (1 - q.s / (WAVE.face * 1.5)) - q.v * (0.24 + (st.y < 0 ? 0.55 : 0)) - 0.35) * dt; q.v = clamp(q.v, 0, 17);
  const turn = Math.abs(st.x) * q.v; q.u += Math.cos(q.a) * q.v * dt; /* the face keeps rising under the board, so staying level means pointing slightly down */ q.s += (Math.sin(q.a) * q.v * 0.62 - (1 - q.v / 15) * 0.5) * dt;
  const hollow = gap > 0.4 && gap < 7 && q.s > 0.8 && q.s < 5; if (hollow) { q.tube += dt; q.score += 95 * dt; q.best = 'In the barrel'; } else { if (q.tube > 0.9) q.say = `Barrel, ${q.tube.toFixed(1)} s`; q.tube = 0; }
  q.score += (4 + near * 14 + (turn > 7 && near > 0.3 ? 16 : 0)) * dt;
  if (q.s < 0.25) { if (q.a < -0.4 && q.v > 4.6) { q.air = 0.001; q.vy = 2.6 + q.v * 0.33; q.y = H; q.spin = 0; q.s = 0.3; } else { q.s = 0.25; q.a = Math.max(q.a, -0.1); if (q.v < 2.2) q.end = 'lost'; } }
  if (q.s > WAVE.face * 0.96) { q.s = WAVE.face * 0.96; q.v -= 3.5 * dt; } if (gap < -0.6) q.end = 'caught'; else if (gap > 62 || q.v < 1.2) q.end = 'lost';
}

/* ------------------------------------------------------------------ results */
export const MEDALS: Record<'sky' | 'para' | 'surf' | 'ski', [number, number, number]> = { sky: [950, 650, 350], para: [1000, 700, 400], surf: [750, 450, 220], ski: [46, 56, 75] };
/** 3 gold, 2 silver, 1 bronze. The jet ski course is timed, so less is better. */
export const grade = (id: keyof typeof MEDALS, v: number): 0 | 1 | 2 | 3 => { const m = MEDALS[id], ok = (i: number) => (id === 'ski' ? v <= m[i] : v >= m[i]); return ok(0) ? 3 : ok(1) ? 2 : ok(2) ? 1 : 0; };
export const PRIZE = [0, 120, 260, 550];
export const PRICE: Record<SportId, number> = { sky: 40, para: 30, surf: 15, dive: 40, ski: 25 };
