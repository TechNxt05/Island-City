import type { V3 } from '../core/math';
import { HAND_MAP } from './handMap';

/** Joints of the left hand on the standard MakeHuman body (CC0), in its own units: thumb first, then index to little finger, from the knuckle to the tip. The right hand mirrors them. */
const JOINTS: [number, number, number][][] = [
  [[4.195, 2.306, 2.134], [4.095, 2.256, 2.373], [3.984, 2.11, 2.682], [3.917, 2.0, 2.876]],
  [[4.496, 2.03, 2.644], [4.532, 1.895, 2.854], [4.534, 1.745, 3.024], [4.53, 1.589, 3.194]],
  [[4.608, 1.886, 2.479], [4.712, 1.672, 2.691], [4.747, 1.488, 2.856], [4.784, 1.303, 3.015]],
  [[4.696, 1.825, 2.309], [4.811, 1.617, 2.461], [4.859, 1.426, 2.592], [4.915, 1.223, 2.717]],
  [[4.745, 1.764, 2.124], [4.807, 1.582, 2.221], [4.83, 1.455, 2.281], [4.857, 1.289, 2.353]],
];
/** What the third number list of a body means, see bake.py. */
const UNIT = 8.9 / (511 * 64), WIDE = 32767;
let table: Int16Array | null = null;
/** Skin with a photograph stores its place in the picture. This finds the place on the standard body again. */
function onBody(u: number, v: number, h: number): number[] | null {
  if (!table) { const s = atob(HAND_MAP), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); const raw = new Int16Array(b.buffer), m = raw.length / 10; table = new Int16Array(raw.length); /* in order of the first number, so that only a few need looking at */ for (let q = 0; q < 2; q++) Array.from({ length: m }, (_, i) => (q * m + i) * 5).sort((i, j) => raw[i] - raw[j]).forEach((from, i) => table!.set(raw.subarray(from, from + 5), (q * m + i) * 5)); }
  const n = table.length / 10, at = h * n * 5, D = [1e12, 1e12, 1e12], I = [0, 0, 0]; let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (table[at + m * 5] < u) lo = m + 1; else hi = m; }
  for (let way = 1; way >= -1; way -= 2) for (let i = way > 0 ? lo : lo - 1; i >= 0 && i < n; i += way) { const o = at + i * 5, du = table[o] - u; if (du * du >= D[2]) break; const dv = table[o + 1] - v, d = du * du + dv * dv; if (d < D[2]) { const k = d < D[0] ? 0 : d < D[1] ? 1 : 2; for (let j = 2; j > k; j--) { D[j] = D[j - 1]; I[j] = I[j - 1]; } D[k] = d; I[k] = o; } }
  if (D[0] > (0.03 * WIDE) ** 2) return null; const T = table, p = (o: number) => [T[o + 2], T[o + 3], T[o + 4]].map((q) => (q / WIDE) * 8.9), a = p(I[0]); let w = 1 / (D[0] + 30), s = w; const r = a.map((q) => q * w); for (let k = 1; k < 3; k++) { const b = p(I[k]); /* not across a seam of the picture */ if (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) > 0.16) continue; w = 1 / (D[k] + 30); s += w; for (let j = 0; j < 3; j++) r[j] += b[j] * w; } return r.map((q) => q / s);
}
/** Hands seen before, for bodies whose hands are wholly inside gloves. */
const known = new Map<string, Float32Array>();
/** Extra bones for one hand: three for the thumb, two for the index finger and two for the other three together. */
export const DIGITS = 7;
/** Where each extra bone turns, for both hands, in the body's rest place. */
export interface Fingers { at: V3[]; axis: V3[] }
const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }), cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }), dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z, unit = (a: V3): V3 => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; }, smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How far along a finger a point lies, and how far from it. Before the knuckle the way is negative. */
const spot = { off: 0, way: 0 };
function along(c: number[], J: number[][]) {
  let best = 1e9, way = 0, sum = 0; const x = c[0], y = c[1], z = c[2];
  for (let i = 0; i < 3; i++) { const a = J[i], b = J[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], q = dx * dx + dy * dy + dz * dz, L = Math.sqrt(q), u = Math.max(i ? 0 : -1.5, Math.min(i < 2 ? 1 : 1.6, (px * dx + py * dy + pz * dz) / q)), ex = px - dx * u, ey = py - dy * u, ez = pz - dz * u, e = ex * ex + ey * ey + ez * ez; if (e < best) { best = e; way = sum + u * L; } sum += L; }
  spot.off = Math.sqrt(best); spot.way = way;
}
function nearest(list: Float32Array, x: number, y: number, z: number) { let b = 1e9, at = 0; for (let q = 0; q < list.length; q += 6) { const dx = list[q] - x, dy = list[q + 1] - y, dz = list[q + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < b) { b = d; at = q; } } return at; }
/** The points that follow a hand, and how much. */
function pointsOf(bone: Uint8Array, weight: Uint8Array, hand: number) { const out: number[] = []; for (let i = 0; i < bone.length; i += 4) { const w = (bone[i] === hand ? weight[i] : 0) + (bone[i + 1] === hand ? weight[i + 1] : 0) + (bone[i + 2] === hand ? weight[i + 2] : 0) + (bone[i + 3] === hand ? weight[i + 3] : 0); if (w > 40) out.push(i >> 2, w); } return out; }
/** Solves four equations at once. */
function solve(A: number[][]) { const n = 4; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c < A[r].length; c++) A[r][c] -= f * A[i][c]; } } return A.map((r, i) => [r[4] / r[i], r[5] / r[i], r[6] / r[i]]); }
/** Finds the hands in a body and shares their points out between the finger bones, which start at `first`. Returns fresh bone and weight lists, or null for a body without fingers. */
export function findFingers(P: Float32Array, canon: Int16Array, bone: Uint8Array, weight: Uint8Array, hands: [number, number], first: number, /** What each point is made of, as every fourth number. */ made: Uint8Array | null = null, skel = ''): { bone: Uint8Array; weight: Uint8Array; fingers: Fingers } | null {
  const at: V3[] = [], axis: V3[] = [], B = bone.slice(), W = weight.slice();
  for (let h = 0; h < 2; h++) {
    const own: { i: number; w: number; c: number[] }[] = [], s = h ? -1 : 1; const list = pointsOf(bone, weight, hands[h]); for (let q = 0; q < list.length; q += 2) { const i = list[q], w = list[q + 1], tag = made ? made[i * 4 + 3] : 0, c = tag < 128 ? [canon[i * 4] * UNIT * s, canon[i * 4 + 1] * UNIT, canon[i * 4 + 2] * UNIT] : tag & 7 ? null : onBody(canon[i * 4], canon[i * 4 + 1], h); own.push({ i, w, c: c ?? [] }); } if (own.length < 60) return null;
    /* gloves, cuffs and rings go along with the skin beneath them */ { let skin = 0; for (const o of own) if (o.c.length) skin++; const key = skel + h, bare = skin > 150; let from = known.get(key);
      if (bare && (skin < own.length || !from)) { const step = Math.ceil(skin / 260); from = new Float32Array(Math.ceil(skin / step) * 6); let k = 0, q = 0; for (const o of own) if (o.c.length && k++ % step === 0) { from[q++] = P[o.i * 3]; from[q++] = P[o.i * 3 + 1]; from[q++] = P[o.i * 3 + 2]; from[q++] = o.c[0]; from[q++] = o.c[1]; from[q++] = o.c[2]; } if (!known.has(key)) known.set(key, from); }
      if (!from) return null; if (skin < own.length || !bare) for (const o of own) if (!o.c.length || !bare) { const q = nearest(from, P[o.i * 3], P[o.i * 3 + 1], P[o.i * 3 + 2]); o.c = [from[q + 3], from[q + 4], from[q + 5]]; } }
    /* a joint of this very hand: how the nearby skin moved from the standard body tells where it went */ let thin = false; const joint = (j: number[]): V3 => { const M = Array.from({ length: 4 }, () => new Array(7).fill(0)); let m = 0; for (const { i, c } of own) { const dx = c[0] - j[0], dy = c[1] - j[1], dz = c[2] - j[2], e = dx * dx + dy * dy + dz * dz; if (e > 0.11) continue; const k = Math.exp(-e / 0.018); m += k; const r = [1, dx, dy, dz], q = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; for (let a = 0; a < 4; a++) { for (let b = 0; b < 4; b++) M[a][b] += k * r[a] * r[b]; for (let b = 0; b < 3; b++) M[a][4 + b] += k * r[a] * q[b]; } } if (m < 0.5) thin = true; for (let a = 1; a < 4; a++) M[a][a] += m * 1e-4 + 1e-9; const o = solve(M)[0]; return { x: o[0], y: o[1], z: o[2] }; };
    const J = JOINTS.map((f) => f.map(joint)); if (thin) return null; const curl = (a: V3, b: V3) => { const ax = unit(sub(b, a)), u = sub(J[2][1], J[2][0]), v = sub(J[2][2], J[2][1]); return dot(cross(u, v), ax) < 0 ? { x: -ax.x, y: -ax.y, z: -ax.z } : ax; }, K = curl(J[1][0], J[4][0]);
    /* the thumb closes over the middle of the bent fingers */ const mid = (a: V3, b: V3): V3 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }), over = mid(J[1][2], J[2][2]), T = J[0], close = (a: V3) => unit(cross(sub(T[3], a), sub(over, T[3])));
    at.push(T[0], T[1], T[2], J[1][0], J[1][1], J[2][0], J[2][1]); axis.push(close(T[0]), close(T[1]), close(T[1]), K, curl(J[1][1], J[2][1]), K, curl(J[2][1], J[4][1]));
    const len = JOINTS.map((f) => f.map((q, k) => (k ? Math.hypot(q[0] - f[k - 1][0], q[1] - f[k - 1][1], q[2] - f[k - 1][2]) : 0)));
    for (const { i, w, c } of own) {
      let f = 0, off = 1e9, y = 0; for (let k = 0; k < 5; k++) { along(c, JOINTS[k]); if (spot.off < off) { off = spot.off; y = spot.way; f = k; } } if (off >= 0.34) continue; const near = 1 - smooth(0.17, 0.34, off); let parts: [number, number][]; const base = first + h * DIGITS;
      if (!f) { const p = smooth(-0.1, 0.16, y) * near, q = smooth(len[0][1] - 0.07, len[0][1] + 0.07, y) * near, r = smooth(len[0][1] + len[0][2] - 0.06, len[0][1] + len[0][2] + 0.06, y) * near; parts = [[base, p - q], [base + 1, q - r], [base + 2, r], [hands[h], 1 - p]]; }
      else { const p = smooth(-0.07, 0.06, y) * near, q = smooth(len[f][1] - 0.05, len[f][1] + 0.05, y) * near, b = base + (f === 1 ? 3 : 5); parts = [[b, p - q], [b + 1, q], [hands[h], 1 - p]]; }
      if (parts[parts.length - 1][1] > 0.995) continue; for (let k = 0; k < 4; k++) if (bone[i * 4 + k] !== hands[h] && weight[i * 4 + k]) parts.push([bone[i * 4 + k], weight[i * 4 + k] / w]); const top = parts.filter((q) => q[1] > 0.002).sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((q, p) => q + p[1], 0); let left = 255; for (let k = 0; k < 4; k++) { const v = k < top.length ? (k ? Math.floor((top[k][1] / sum) * 255) : 0) : 0; B[i * 4 + k] = top[k]?.[0] ?? 0; W[i * 4 + k] = v; left -= v; } W[i * 4] = left;
    }
  }
  return { bone: B, weight: W, fingers: { at, axis } };
}
/** How far each of the seven bones is bent from a relaxed hand, in radians. */
export type Grip = readonly number[];
export const GRIPS = {
  /** Hanging loosely, as the bodies are made. */ rest: [0, 0, 0, 0, 0, 0, 0],
  /** Round a steering wheel, handlebars or a stick. */ hold: [0.35, 0.3, 0.4, 0.42, 0.5, 0.45, 0.52],
  /** Round the rim of a steering wheel, thumb closed over it. */ wheel: [0.75, 0.55, 0.6, 0.42, 0.45, 0.45, 0.5],
  fist: [0.42, 0.4, 0.55, 0.66, 0.66, 0.68, 0.68],
  /** Round a pistol grip with the finger by the trigger. */ gun: [0.3, 0.3, 0.3, 0.15, 0.25, 0.7, 0.8],
  /** Flat, for waving and swimming. */ open: [-0.2, -0.1, -0.1, -0.54, -0.86, -0.55, -0.88],
  /** Reaching out to take a hand, then closing round it. */ offer: [-0.3, -0.1, -0.1, -0.36, -0.6, -0.36, -0.62], shake: [0.1, 0.15, 0.2, -0.05, 0.05, 0, 0.1],
  /** Loosely closed while running. */ run: [0.3, 0.25, 0.35, 0.4, 0.45, 0.45, 0.5],
  thumbsUp: [-0.45, -0.3, -0.25, 0.66, 0.66, 0.68, 0.68],
} as const satisfies Record<string, Grip>;
export type GripName = keyof typeof GRIPS;
const T = new Float32Array(16);
/** out[o] = m[a] turned about an axis through a point, all in the body's rest place. */
function bend(m: Float32Array, a: number, o: number, p: V3, n: V3, w: number) {
  const s = Math.sin(w), c = Math.cos(w), t = 1 - c, R = [t * n.x * n.x + c, t * n.x * n.y + s * n.z, t * n.x * n.z - s * n.y, t * n.x * n.y - s * n.z, t * n.y * n.y + c, t * n.y * n.z + s * n.x, t * n.x * n.z + s * n.y, t * n.y * n.z - s * n.x, t * n.z * n.z + c], q = [p.x - (R[0] * p.x + R[3] * p.y + R[6] * p.z), p.y - (R[1] * p.x + R[4] * p.y + R[7] * p.z), p.z - (R[2] * p.x + R[5] * p.y + R[8] * p.z)];
  for (let j = 0; j < 4; j++) { const x = j < 3 ? R[j * 3] : q[0], y = j < 3 ? R[j * 3 + 1] : q[1], z = j < 3 ? R[j * 3 + 2] : q[2]; for (let i = 0; i < 3; i++) T[j * 4 + i] = m[a + i] * x + m[a + 4 + i] * y + m[a + 8 + i] * z + (j === 3 ? m[a + 12 + i] : 0); T[j * 4 + 3] = j === 3 ? 1 : 0; } m.set(T, o);
}
/** Works out the finger bones from the hand bones. `now` holds seven angles for the left hand, then seven for the right. */
export function flex(m: Float32Array, hands: [number, number], first: number, f: Fingers, now: ArrayLike<number>) {
  for (let h = 0; h < 2; h++) { const H = hands[h] * 16, b = h * DIGITS, o = (k: number) => (first + b + k) * 16; bend(m, H, o(0), f.at[b], f.axis[b], now[b]); bend(m, o(0), o(1), f.at[b + 1], f.axis[b + 1], now[b + 1]); bend(m, o(1), o(2), f.at[b + 2], f.axis[b + 2], now[b + 2]); bend(m, H, o(3), f.at[b + 3], f.axis[b + 3], now[b + 3]); bend(m, o(3), o(4), f.at[b + 4], f.axis[b + 4], now[b + 4]); bend(m, H, o(5), f.at[b + 5], f.axis[b + 5], now[b + 5]); bend(m, o(5), o(6), f.at[b + 6], f.axis[b + 6], now[b + 6]); }
}
