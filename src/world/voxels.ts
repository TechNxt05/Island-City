/* Works out where a drawn thing takes up room, so that nobody can walk into it. The room is cut into small squares seen from above. */
export const SQUARE = 0.125;
/** Heights above the floor that a walking person bumps into. */
export const BAND = [0.32, 1.5] as const;
export interface Cube { x: number; y: number; z: number; hx: number; hy: number; hz: number }
/** Squares in use with the top of what stands there, as x, z, top (above the floor), one after the other. Loose bits such as single leaves are left out. */
export function squares(pos: ArrayLike<number>, idx: ArrayLike<number>, floor: (x: number, z: number) => number | null, size = SQUARE): Float32Array {
  const got = new Map<number, number>(), K = (i: number, j: number) => (i + 32768) * 65536 + j + 32768, [lo, hi] = BAND, put = (x: number, y: number, z: number) => { const i = Math.floor(x / size), j = Math.floor(z / size), k = K(i, j), was = got.get(k); if (was !== undefined && was >= y) return; const f = floor(x, z); if (f == null || y < f + lo || y > f + hi) return; got.set(k, y); };
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ax = pos[a], ay = pos[a + 1], az = pos[a + 2], ux = pos[b] - ax, uy = pos[b + 1] - ay, uz = pos[b + 2] - az, vx = pos[c] - ax, vy = pos[c + 1] - ay, vz = pos[c + 2] - az, f = floor(ax, az); if (f == null) continue;
    if (Math.max(ay, ay + uy, ay + vy) < f + lo - 0.6 || Math.min(ay, ay + uy, ay + vy) > f + hi + 0.6) continue; const step = size * 0.45, n = Math.min(900, Math.ceil(Math.hypot(ux, uy, uz) / step)), m = Math.min(900, Math.ceil(Math.hypot(vx, vy, vz) / step));
    for (let i = 0; i <= n; i++) { const p = n ? i / n : 0, most = Math.ceil(m * (1 - p)); for (let j = 0; j <= most; j++) { const q = m ? Math.min(1 - p, j / m) : 0; put(ax + ux * p + vx * q, ay + uy * p + vy * q, az + uz * p + vz * q); } }
  }
  const out: number[] = []; for (const [k, y] of got) { const i = Math.floor(k / 65536), j = k % 65536; let n = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (got.has((i + a) * 65536 + j + b)) n++; if (n < 2) continue; const x = (i - 32768 + 0.5) * size, z = (j - 32768 + 0.5) * size; out.push(x, z, y); } return new Float32Array(out);
}
/** Joins shapes that touch into one where that adds little room that was free. */
export function tidy(l: Cube[], waste = 0.3): Cube[] {
  const out = [...l]; for (let go = true, n = 0; go && n < 12; n++) { go = false; for (let i = 0; i < out.length; i++) for (let j = out.length - 1; j > i; j--) { const a = out[i], b = out[j]; if (Math.abs(a.x - b.x) > a.hx + b.hx + 0.02 || Math.abs(a.z - b.z) > a.hz + b.hz + 0.02 || Math.abs(a.y - a.hy - b.y + b.hy) > 0.35) continue; const x0 = Math.min(a.x - a.hx, b.x - b.hx), x1 = Math.max(a.x + a.hx, b.x + b.hx), z0 = Math.min(a.z - a.hz, b.z - b.hz), z1 = Math.max(a.z + a.hz, b.z + b.hz), all = (x1 - x0) * (z1 - z0), own = (a.hx * a.hz + b.hx * b.hz) * 4; if (all - own > Math.max(0.13, own * waste)) continue; const lo = Math.min(a.y - a.hy, b.y - b.hy), hi = Math.max(a.y + a.hy, b.y + b.hy); out[i] = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: (lo + hi) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, hy: (hi - lo) / 2 }; out.splice(j, 1); go = true; } } return out;
}
/** Joins squares into as few upright boxes as is easy. `base` is the floor under a square. */
export function boxes(sq: ArrayLike<number>, base: (x: number, z: number) => number, size = SQUARE): Cube[] {
  const at = new Map<string, { i: number; j: number; top: number; low: number }>(); for (let k = 0; k < sq.length; k += 3) { const i = Math.round(sq[k] / size - 0.5), j = Math.round(sq[k + 1] / size - 0.5); at.set(i + ',' + j, { i, j, top: sq[k + 2], low: base(sq[k], sq[k + 1]) }); }
  const out: Cube[] = [], list = [...at.values()].sort((a, b) => a.j - b.j || a.i - b.i), done = new Set<string>(), same = (a: { top: number; low: number }, i: number, j: number) => { const k = i + ',' + j, b = at.get(k); return b && !done.has(k) && Math.abs(b.top - a.top) < 0.3 && Math.abs(b.low - a.low) < 0.3 ? b : null; };
  for (const c of list) { if (done.has(c.i + ',' + c.j)) continue; let w = 1, d = 1, top = c.top; while (w < 400 && same(c, c.i + w, c.j)) w++; grow: for (; d < 400; d++) for (let q = 0; q < w; q++) if (!same(c, c.i + q, c.j + d)) break grow; for (let q = 0; q < w; q++) for (let e = 0; e < d; e++) { done.add(c.i + q + ',' + (c.j + e)); top = Math.max(top, at.get(c.i + q + ',' + (c.j + e))!.top); } out.push({ x: (c.i + w / 2) * size, z: (c.j + d / 2) * size, y: (c.low + top) / 2, hx: (w * size) / 2, hz: (d * size) / 2, hy: (top - c.low) / 2 }); }
  return out;
}
