/** Compact skeletal animation. Every pose is one rotation per bone, measured from the rest pose, plus the hip position. No engine code, so it can be tested alone. */
export interface Outfit { skel: string; /** How much taller high heels make this body, in metres. */ up?: number; v: number; t: number; pos: number; nor: number; col: number; bone: number; weight: number; idx: number; scale?: number; /** Place on the standard body, for shading. */ canon?: number; /** Positions, places and corners are stored as differences. */ packed?: number; /** Pictures: skin, head, clothes, relief of the clothes. */ tex?: string[]; /** Eye centres, jaw hinge and how far the lids travel in degrees, in the head's rest place. */ face?: Face; /** Made in the browser: whole numbers side by side, long corner list. */ big?: number }
export interface Face { l: number[]; r: number[]; jaw: number[]; shut: number }
/** What a face is doing: lids 0 open to 1 shut, jaw in radians, where the eyes look, brows raised in metres. */
export interface Mood { shut: number; jaw: number; look: [number, number]; brow: number }
/** Turns eyelids, jaw, eyes and brows after the head. Their matrices follow the twenty bones. */
export function pull(out: Float32Array, head: number, at: number, f: Face, m: Mood) {
  const H = head * 16, put = (i: number, c: number[], a: number, b: number, up = 0) => { const o = (at + i) * 16, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), L = [cb, 0, -sb, sb * sa, ca, cb * sa, sb * ca, -sa, cb * ca], t = [0, 1, 2].map((r) => c[r] - (L[r] * c[0] + L[3 + r] * c[1] + L[6 + r] * c[2]) + (r === 1 ? up : 0)); for (let q = 0; q < 3; q++) for (let r = 0; r < 3; r++) out[o + q * 4 + r] = out[H + r] * L[q * 3] + out[H + 4 + r] * L[q * 3 + 1] + out[H + 8 + r] * L[q * 3 + 2]; for (let r = 0; r < 3; r++) out[o + 12 + r] = out[H + r] * t[0] + out[H + 4 + r] * t[1] + out[H + 8 + r] * t[2] + out[H + 12 + r]; out[o + 3] = out[o + 7] = out[o + 11] = 0; out[o + 15] = 1; };
  const k = (f.shut * Math.PI) / 180, c = [0, f.l[1], f.l[2]]; put(0, c, k * (m.shut * 0.92 + m.look[1] * 0.3 * (1 - m.shut)), 0); put(1, c, -k * 0.12 * m.shut, 0); put(2, f.jaw, m.jaw, 0); put(3, f.l, m.look[1], m.look[0]); put(4, f.r, m.look[1], m.look[0]); put(5, c, 0, 0, m.brow);
}
/** Undoes pack() in tools/people/bake.py: n rows of k whole numbers, with room for an empty fourth when wide is 4. */
export function unpack(bin: ArrayBuffer, at: number, n: number, k: number, wide = k) { const b = new Uint8Array(bin, at, n * k * 2), out = new Int16Array(n * wide), hi = n * k; for (let c = 0, j = 0; c < k; c++) for (let i = 0, v = 0; i < n; i++, j++) { v = (v + b[j] + b[hi + j] * 256) & 65535; out[i * wide + c] = v; } return out; }
export interface RigFile { bones: string[]; parent: number[]; fps: number; clips: Record<string, [number, number]>; skeletons: Record<string, { rest: number[][]; quat: number; hips: number; /** Own clip table, and a position for every bone when lengths are not fixed. */ clips?: Record<string, [number, number]>; pos?: number; posScale?: number }>; outfits: Record<string, Outfit> }
export class RigData {
  n: number; parent: number[]; private skel: Record<string, { rest: Float32Array; off: Float32Array; quat: Int16Array; hips: Float32Array; clips: Record<string, [number, number]>; pos: Int16Array | null; ps: number }> = {};
  constructor(public file: RigFile, public bin: ArrayBuffer) {
    this.n = file.bones.length; this.parent = file.parent;
    for (const [k, s] of Object.entries(file.skeletons)) { const clips = s.clips ?? file.clips; let total = 0; for (const c of Object.values(clips)) total = Math.max(total, c[0] + c[1]); const rest = new Float32Array(s.rest.flat()), off = rest.slice(); for (let b = this.n - 1; b > 0; b--) for (let a = 0; a < 3; a++) if (this.parent[b] >= 0) off[b * 3 + a] -= rest[this.parent[b] * 3 + a]; this.skel[k] = { rest, off, quat: new Int16Array(bin, s.quat, total * this.n * 4), hips: s.pos == null ? new Float32Array(bin, s.hips, total * 3) : new Float32Array(0), clips, pos: s.pos == null ? null : new Int16Array(bin, s.pos, total * this.n * 3), ps: s.posScale ?? 1 }; }
  }
  get(k: string) { return this.skel[k]; }
  has(clip: string, skel?: string) { return clip in (skel ? this.skel[skel].clips : this.file.clips); }
  length(clip: string, skel?: string) { const c = (skel ? this.skel[skel].clips : this.file.clips)[clip]; return c ? (c[1] - 1) / this.file.fps : 0; }
  bone(name: string) { return this.file.bones.indexOf(name); }
}
export class Pose { q: Float32Array; h = new Float32Array(3); /** Joint positions, for skeletons that store them. */ p: Float32Array | null = null; constructor(n: number, full = false) { if (full) this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 4); for (let i = 0; i < n; i++) this.q[i * 4 + 3] = 1; } copy(p: Pose) { this.q.set(p.q); this.h.set(p.h); if (this.p && p.p) this.p.set(p.p); } }

/** Reads a clip at a time in seconds. Looping clips end on the frame they start with. */
export function sample(d: RigData, skel: string, clip: string, t: number, loop: boolean, out: Pose) {
  const s = d.get(skel), c = s.clips[clip], last = c[1] - 1; let f = t * d.file.fps; f = loop ? ((f % last) + last) % last : Math.min(last, Math.max(0, f)); const i = Math.floor(f), k = f - i, a = (c[0] + i) * d.n * 4, b = (c[0] + Math.min(last, i + 1)) * d.n * 4, Q = s.quat, q = out.q;
  for (let j = 0; j < d.n * 4; j += 4) { let x = Q[a + j], y = Q[a + j + 1], z = Q[a + j + 2], w = Q[a + j + 3]; x += (Q[b + j] - x) * k; y += (Q[b + j + 1] - y) * k; z += (Q[b + j + 2] - z) * k; w += (Q[b + j + 3] - w) * k; const L = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1); q[j] = x * L; q[j + 1] = y * L; q[j + 2] = z * L; q[j + 3] = w * L; }
  if (s.pos && out.p) { const P = s.pos, u = (c[0] + i) * d.n * 3, v = (c[0] + Math.min(last, i + 1)) * d.n * 3; for (let j = 0; j < d.n * 3; j++) out.p[j] = (P[u + j] + (P[v + j] - P[u + j]) * k) * s.ps; return; }
  const h0 = (c[0] + i) * 3, h1 = (c[0] + Math.min(last, i + 1)) * 3; for (let j = 0; j < 3; j++) out.h[j] = s.hips[h0 + j] + (s.hips[h1 + j] - s.hips[h0 + j]) * k;
}
/** Moves a pose towards another. With a mask, only bones marked 1 move. */
export function mixPose(a: Pose, b: Pose, k: number, mask?: Uint8Array) {
  const p = a.q, r = b.q; for (let j = 0, i = 0; j < p.length; j += 4, i++) { if (mask && !mask[i]) continue; const s = p[j] * r[j] + p[j + 1] * r[j + 1] + p[j + 2] * r[j + 2] + p[j + 3] * r[j + 3] < 0 ? -k : k, m = 1 - k, x = p[j] * m + r[j] * s, y = p[j + 1] * m + r[j + 1] * s, z = p[j + 2] * m + r[j + 2] * s, w = p[j + 3] * m + r[j + 3] * s, L = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1); p[j] = x * L; p[j + 1] = y * L; p[j + 2] = z * L; p[j + 3] = w * L; }
  if (!mask && a.p && b.p) for (let j = 0; j < a.p.length; j++) a.p[j] += (b.p[j] - a.p[j]) * k;
  if (!mask) for (let j = 0; j < 3; j++) a.h[j] += (b.h[j] - a.h[j]) * k;
}
/** Tilts marked bones about the sideways axis, for aiming up and down. */
export function tilt(p: Pose, angle: number, mask: Uint8Array) { const s = Math.sin(angle / 2), c = Math.cos(angle / 2), q = p.q; for (let i = 0; i < mask.length; i++) if (mask[i]) { const j = i * 4, x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3]; q[j] = c * x + s * w; q[j + 1] = c * y - s * z; q[j + 2] = c * z + s * y; q[j + 3] = c * w - s * x; } }
/** The same, about the front-to-back axis. */
export function sway(p: Pose, angle: number, mask: Uint8Array) { const s = Math.sin(angle / 2), c = Math.cos(angle / 2), q = p.q; for (let i = 0; i < mask.length; i++) if (mask[i]) { const j = i * 4, x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3]; q[j] = c * x - s * y; q[j + 1] = c * y + s * x; q[j + 2] = c * z + s * w; q[j + 3] = c * w - s * z; } }
/** The same, about the upright axis. */
export function twist(p: Pose, angle: number, mask: Uint8Array) { const s = Math.sin(angle / 2), c = Math.cos(angle / 2), q = p.q; for (let i = 0; i < mask.length; i++) if (mask[i]) { const j = i * 4, x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3]; q[j] = c * x + s * z; q[j + 1] = c * y + s * w; q[j + 2] = c * z - s * x; q[j + 3] = c * w - s * y; } }
/** Hip place at the start of a clip. */
export function hipsAt(d: RigData, skel: string, clip: string): [number, number, number] { const s = d.get(skel), i = s.clips[clip][0] * 3; return [s.hips[i], s.hips[i + 1], s.hips[i + 2]]; }
/** Where a rider's body goes, in metres from the vehicle's origin. Hands and feet are given for the left side and mirrored. */
export interface Ride { hips: [number, number]; lean: number; hand: [number, number, number]; foot: [number, number, number] }
type V = [number, number, number]; type Q = [number, number, number, number];
const mul = (a: Q, b: Q): Q => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const turn = (q: Q, v: V): V => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
const len = (v: V) => Math.hypot(v[0], v[1], v[2]), less = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], plus = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Shortest rotation from one direction to another. */
const arc = (a: V, b: V): Q => { const w = len(a) * len(b) + dot(a, b), q: Q = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0], w], L = Math.hypot(...q) || 1; return [q[0] / L, q[1] / L, q[2] / L, q[3] / L]; };
type Off = Float32Array; const offset = (o: Off, b: number): V => [o[b * 3], o[b * 3 + 1], o[b * 3 + 2]], getQ = (p: Pose, b: number): Q => [p.q[b * 4], p.q[b * 4 + 1], p.q[b * 4 + 2], p.q[b * 4 + 3]], setQ = (p: Pose, b: number, q: Q) => p.q.set(q, b * 4), tip = (a: number): Q => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];
const jointAt = (d: RigData, off: Off, p: Pose, b: number): V => { const a = d.parent[b]; return a < 0 ? [p.h[0], p.h[1], p.h[2]] : plus(jointAt(d, off, p, a), turn(getQ(p, a), offset(off, b))); };
/** Bends an arm or leg so its end reaches a goal. The pole is the way the elbow or knee points. */
function limb(d: RigData, off: Off, p: Pose, U: number, L: number, E: number, goal: V, pole: V) {
  const from = jointAt(d, off, p, U), oL = offset(off, L), oE = offset(off, E), a = len(oL), b = len(oE); let dir = less(goal, from); const D = Math.max(Math.abs(a - b) + 0.02, Math.min(len(dir), (a + b) * 0.995)); dir = plus([0, 0, 0], dir, 1 / (len(dir) || 1));
  const side = plus(pole, dir, -dot(pole, dir)), c = (a * a + D * D - b * b) / (2 * D), h = Math.sqrt(Math.max(0, a * a - c * c)), knee = plus(plus(from, dir, c), side, h / (len(side) || 1)), base = getQ(p, d.parent[U]);
  const qu = mul(arc(turn(base, oL), less(knee, from)), base), ql = mul(arc(turn(qu, oE), less(plus(from, dir, D), knee)), qu); setQ(p, U, qu); setQ(p, L, ql); setQ(p, E, ql);
}
/** Sets the feet on uneven ground: the hips sink to the lower foot and each leg bends so its foot meets the ground. dy is how far the ground lies above or below the body's own level, left then right, in the body's units. */
export function plant(d: RigData, skel: string, p: Pose, dy: readonly [number, number]) {
  const off = d.get(skel).off, sink = Math.min(0, dy[0], dy[1]); (['L', 'R'] as const).forEach((s, i) => { const U = d.bone('UpperLeg.' + s), L = d.bone('LowerLeg.' + s), E = d.bone('Foot.' + s), h = jointAt(d, off, p, U), k = jointAt(d, off, p, L), e = jointAt(d, off, p, E), from: V = [h[0], h[1] + sink, h[2]], goal: V = [e[0], e[1] + dy[i], e[2]], a = len(less(k, h)), b = len(less(e, k)); let dir = less(goal, from); const D = Math.max(Math.abs(a - b) + 0.02, Math.min(len(dir), (a + b) * 0.998)); dir = plus([0, 0, 0], dir, 1 / (len(dir) || 1));
    const old = less(e, h), ol = len(old) || 1, od: V = [old[0] / ol, old[1] / ol, old[2] / ol], kn = less(k, h); let side = plus(kn, od, -dot(kn, od)); if (len(side) < 0.01) side = [0, 0, 1]; side = plus(side, dir, -dot(side, dir)); const c = (a * a + D * D - b * b) / (2 * D), q = Math.sqrt(Math.max(0, a * a - c * c)), knee = plus(plus(from, dir, c), side, q / (len(side) || 1));
    setQ(p, U, mul(arc(less(k, h), less(knee, from)), getQ(p, U))); setQ(p, L, mul(arc(less(e, k), less(plus(from, dir, D), knee)), getQ(p, L))); }); p.h[1] += sink;
}
/** Moves one hand to a point in metres from the feet, leaving the rest of the body as it is. */
export function reach(d: RigData, skel: string, p: Pose, side: 'L' | 'R', at: V, scale: number, pole: V = [side === 'L' ? 0.4 : -0.4, -0.5, -0.8]) { limb(d, d.get(skel).off, p, d.bone('UpperArm.' + side), d.bone('LowerArm.' + side), d.bone('Hand.' + side), [at[0] / scale, at[1] / scale, at[2] / scale], pole); }
/** Where a hand is, from the body's own middle. */
export const handAt = (d: RigData, skel: string, p: Pose, side: 'L' | 'R') => jointAt(d, d.get(skel).off, p, d.bone('Hand.' + side));
/** Turns a forearm and hand about their own length, in radians. */
export function rollArm(d: RigData, skel: string, p: Pose, side: 'L' | 'R', a: number) { const H = d.bone('Hand.' + side), L = d.bone('LowerArm.' + side), ax = turn(getQ(p, L), offset(d.get(skel).off, H)), n = len(ax) || 1; for (const [b, w] of [[L, 0.5], [H, 1]] as const) { const q = Math.sin((a * w) / 2) / n; setQ(p, b, mul([ax[0] * q, ax[1] * q, ax[2] * q, Math.cos((a * w) / 2)], getQ(p, b))); } }
/** Straightens the wrists, and rolls both forearms and hands about their own length, so that the palms rest towards the thighs. */
export function rest(d: RigData, skel: string, p: Pose, a: number, straight: number) {
  const off = d.get(skel).off; for (const [s, k] of [['L', 1], ['R', -1]] as const) { const L = d.bone('LowerArm.' + s), H = d.bone('Hand.' + s), ax = turn(getQ(p, L), offset(off, H)), n = len(ax) || 1; { const f = getQ(p, L), h = getQ(p, H), g = f[0] * h[0] + f[1] * h[1] + f[2] * h[2] + f[3] * h[3] < 0 ? -straight : straight, m = 1 - straight, q: Q = [h[0] * m + f[0] * g, h[1] * m + f[1] * g, h[2] * m + f[2] * g, h[3] * m + f[3] * g], l = Math.hypot(...q) || 1; setQ(p, H, [q[0] / l, q[1] / l, q[2] / l, q[3] / l]); } for (const [b, w] of [[L, 0.45], [H, 1]] as const) { const h = (a * k * w) / 2, q = Math.sin(h) / n; setQ(p, b, mul([ax[0] * q, ax[1] * q, ax[2] * q, Math.cos(h)], getQ(p, b))); } }
}
/** Where a foot is, from the body's own middle. */
export const footAt = (d: RigData, skel: string, p: Pose, side: 'L' | 'R') => jointAt(d, d.get(skel).off, p, d.bone('Foot.' + side));
/** Riding pose: leans the back, then bends arms and legs so that hands reach the bars and feet reach the pegs. */
export function ride(d: RigData, skel: string, p: Pose, r: Ride, scale: number) {
  const off = d.get(skel).off; for (let b = 0; b < d.n; b++) { const n = d.file.bones[b]; setQ(p, b, tip(n === 'Hips' ? r.lean * 0.45 : n === 'Abdomen' ? r.lean * 0.8 : n === 'Neck' ? r.lean * 0.55 : n === 'Head' ? r.lean * 0.12 : r.lean * 1.1)); }
  p.h[0] = 0; p.h[1] = r.hips[0] / scale; p.h[2] = r.hips[1] / scale;
  for (const s of ['L', 'R']) { const k = Math.sign(jointAt(d, off, p, d.bone('UpperArm.' + s))[0]) || 1, at = (v: V): V => [(v[0] * k) / scale, v[1] / scale, v[2] / scale]; limb(d, off, p, d.bone('UpperArm.' + s), d.bone('LowerArm.' + s), d.bone('Hand.' + s), at(r.hand), [0.75 * k, -0.65, -0.1]); const f = d.bone('Foot.' + s); limb(d, off, p, d.bone('UpperLeg.' + s), d.bone('LowerLeg.' + s), f, at(r.foot), [0.3 * k, 0.6, 1]); setQ(p, f, tip(0.12)); }
}
/** A whole-body pose in metres from the feet, facing +z with the left at +x. Pairs are left, then right. */
export interface Strike { hips: [number, number]; lean: number; hand: [V, V]; foot: [V, V]; /** Feet pointed, in radians. */ toe: number; /** Head turned to the left, and nodded down. */ look: [number, number]; /** Head tipped to the side. */ roll?: number; elbow?: V; knee?: V }
const mixV = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mixStrike = (a: Strike, b: Strike, k: number): Strike => ({ hips: [mix(a.hips[0], b.hips[0], k), mix(a.hips[1], b.hips[1], k)], lean: mix(a.lean, b.lean, k), hand: [mixV(a.hand[0], b.hand[0], k), mixV(a.hand[1], b.hand[1], k)], foot: [mixV(a.foot[0], b.foot[0], k), mixV(a.foot[1], b.foot[1], k)], toe: mix(a.toe, b.toe, k), look: [mix(a.look[0], b.look[0], k), mix(a.look[1], b.look[1], k)], elbow: k < 0.5 ? a.elbow : b.elbow, knee: k < 0.5 ? a.knee : b.knee });
export function strike(d: RigData, skel: string, p: Pose, r: Strike, scale: number) {
  const off = d.get(skel).off, turned: Q = [0, Math.sin(r.look[0] / 2), 0, Math.cos(r.look[0] / 2)], half: Q = [0, Math.sin(r.look[0] / 4), 0, Math.cos(r.look[0] / 4)]; for (let b = 0; b < d.n; b++) { const n = d.file.bones[b]; setQ(p, b, n === 'Hips' ? tip(r.lean * 0.45) : n === 'Abdomen' ? tip(r.lean * 0.8) : n === 'Neck' ? mul(half, tip(r.lean * 0.5 + r.look[1] * 0.5)) : n === 'Head' ? mul(turned, mul(tip(r.look[1]), [0, 0, Math.sin((r.roll ?? 0) / 2), Math.cos((r.roll ?? 0) / 2)])) : tip(r.lean)); }
  p.h[0] = 0; p.h[1] = r.hips[0] / scale; p.h[2] = r.hips[1] / scale; const at = (v: V): V => [v[0] / scale, v[1] / scale, v[2] / scale], e = r.elbow ?? [0.75, -0.65, -0.1], q = r.knee ?? [0.3, 0.6, 1];
  (['L', 'R'] as const).forEach((s, i) => { const k = i ? -1 : 1; limb(d, off, p, d.bone('UpperArm.' + s), d.bone('LowerArm.' + s), d.bone('Hand.' + s), at(r.hand[i]), [e[0] * k, e[1], e[2]]); const f = d.bone('Foot.' + s); limb(d, off, p, d.bone('UpperLeg.' + s), d.bone('LowerLeg.' + s), f, at(r.foot[i]), [q[0] * k, q[1], q[2]]); setQ(p, f, tip(r.toe)); });
}
/** Two-handed hold. `right` is the right hand from the chest, turned with the aim; `left` is the left hand from the right one, in the right hand's own directions. */
export interface Stance { right: V; left: V | null; /** Set in first person: the eye, in metres from the feet. `right` is then measured from there, so the hands follow the view. */ eye?: V }
export function shoulder(d: RigData, skel: string, p: Pose, s: Stance, pitch: number, k: number) {
  const off = d.get(skel).off, R = d.bone('Hand.R'), L = d.bone('Hand.L'), q = getQ(p, R), now = jointAt(d, off, p, R), want = plus(s.eye ?? jointAt(d, off, p, d.bone('Chest')), turn(tip(-pitch), s.right)), goal = plus(now, less(want, now), k);
  limb(d, off, p, d.bone('UpperArm.R'), d.bone('LowerArm.R'), R, goal, [-0.7, -1, -0.3]); setQ(p, R, q); if (!s.left) return; const from = jointAt(d, off, p, L), to = plus(jointAt(d, off, p, R), turn(q, s.left)); limb(d, off, p, d.bone('UpperArm.L'), d.bone('LowerArm.L'), L, plus(from, less(to, from), k), [0.6, -1, -0.1]);
  const palm = getQ(p, L), axis = turn(palm, offset(off, L)), n = Math.sin(1.05 * k) / (len(axis) || 1); setQ(p, L, mul([axis[0] * n, axis[1] * n, axis[2] * n, Math.cos(1.05 * k)], palm)); // palm up, under the barrel
}
/** Turns a pose into one matrix per bone, and records where each joint ends up. */
export function palette(d: RigData, skel: string, p: Pose, out: Float32Array, joints: Float32Array) {
  const s = d.get(skel), q = p.q;
  for (let b = 0; b < d.n; b++) {
    const j = b * 4, x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3], m = b * 16; const r0 = 1 - 2 * (y * y + z * z), r1 = 2 * (x * y + w * z), r2 = 2 * (x * z - w * y), r3 = 2 * (x * y - w * z), r4 = 1 - 2 * (x * x + z * z), r5 = 2 * (y * z + w * x), r6 = 2 * (x * z + w * y), r7 = 2 * (y * z - w * x), r8 = 1 - 2 * (x * x + y * y);
    out[m] = r0; out[m + 1] = r1; out[m + 2] = r2; out[m + 4] = r3; out[m + 5] = r4; out[m + 6] = r5; out[m + 8] = r6; out[m + 9] = r7; out[m + 10] = r8; out[m + 15] = 1;
    let jx, jy, jz; const a = d.parent[b]; if (p.p) { jx = p.p[b * 3]; jy = p.p[b * 3 + 1]; jz = p.p[b * 3 + 2]; } else if (a < 0) { jx = p.h[0]; jy = p.h[1]; jz = p.h[2]; } else { const P = a * 16, ox = s.off[b * 3], oy = s.off[b * 3 + 1], oz = s.off[b * 3 + 2]; jx = joints[a * 3] + out[P] * ox + out[P + 4] * oy + out[P + 8] * oz; jy = joints[a * 3 + 1] + out[P + 1] * ox + out[P + 5] * oy + out[P + 9] * oz; jz = joints[a * 3 + 2] + out[P + 2] * ox + out[P + 6] * oy + out[P + 10] * oz; }
    joints[b * 3] = jx; joints[b * 3 + 1] = jy; joints[b * 3 + 2] = jz; const rx = s.rest[b * 3], ry = s.rest[b * 3 + 1], rz = s.rest[b * 3 + 2]; out[m + 12] = jx - (r0 * rx + r3 * ry + r6 * rz); out[m + 13] = jy - (r1 * rx + r4 * ry + r7 * rz); out[m + 14] = jz - (r2 * rx + r5 * ry + r8 * rz);
  }
}
