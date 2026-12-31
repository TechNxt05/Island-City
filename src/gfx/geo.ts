import { Mesh, VertexBuffer, type Scene, type StandardMaterial } from './babylon';
import { rotate, type Q4, type V3 } from '../core/math';

export type RGB = readonly [number, number, number];
export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const GLASS = 254, PAINT = 253, /** Neon and bulbs, lit day and night. */ GLOW = 252;

/** One baked model part: positions, normals, colours with a flag in alpha. */
export interface Part { pos: Float32Array; nor: Int8Array; col: Uint8Array; idx: Uint16Array; min: number[]; max: number[]; pivot: number[] }

export interface Place3 { x: number; y: number; z: number; yaw?: number; s?: number | [number, number, number]; q?: Q4 }

/** Collects geometry into one compact vertex-coloured mesh. */
/** Groups the glass of a model into separate panes, so each window is evenly lit or dark. */
const paneCache = new WeakMap<Part, { id: Uint16Array; tall: Uint8Array }>();
function panesOf(p: Part) {
  let r = paneCache.get(p); if (r) return r; const n = p.pos.length / 3, up = Int32Array.from({ length: n }, (_, i) => i), find = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = new Map<string, number>();
  for (let i = 0; i < n; i++) if (p.col[i * 4 + 3] === GLASS) { const k = [0, 1, 2].map((a) => Math.round(p.pos[i * 3 + a] * 200)).join(), o = seen.get(k); if (o == null) seen.set(k, i); else up[find(i)] = find(o); }
  for (let t = 0; t < p.idx.length; t += 3) if (p.col[p.idx[t] * 4 + 3] === GLASS) { up[find(p.idx[t + 1])] = find(p.idx[t]); up[find(p.idx[t + 2])] = find(p.idx[t]); }
  const lo = new Float32Array(n).fill(1e9), hi = new Float32Array(n).fill(-1e9), id = new Uint16Array(n), tall = new Uint8Array(n); for (let i = 0; i < n; i++) { const k = (id[i] = find(i)), y = p.pos[i * 3 + 1]; lo[k] = Math.min(lo[k], y); hi[k] = Math.max(hi[k], y); }
  const H = p.max[1] - p.min[1]; for (let i = 0; i < n; i++) tall[i] = hi[id[i]] - lo[id[i]] > H * 0.3 ? 1 : 0; r = { id, tall }; paneCache.set(p, r); return r;
}
export class Geo {
  pos = new Float32Array(3 * 1024); nor = new Int8Array(4 * 1024); col = new Uint8Array(4 * 1024); uv = new Uint8Array(4 * 1024);
  idx = new Uint32Array(3 * 1024);
  n = 0; t = 0;
  /** Default material of what is added next (see SURF in surface.ts), and the one for recolourable walls. */
  surf = 0; wallSurf = 2;
  private room(v: number, i: number) {
    if ((this.n + v) * 3 > this.pos.length) {
      const c = Math.max(this.n + v, (this.pos.length / 3) * 2);
      const g = <T extends Float32Array | Int8Array | Uint8Array>(a: T, k: number): T => { const b = new (a.constructor as new (n: number) => T)(c * k); b.set(a); return b; };
      this.pos = g(this.pos, 3); this.nor = g(this.nor, 4); this.col = g(this.col, 4); this.uv = g(this.uv, 4);
    }
    if (this.t + i > this.idx.length) { const b = new Uint32Array(Math.max(this.t + i, this.idx.length * 2)); b.set(this.idx); this.idx = b; }
  }
  private vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, g: number, b: number, flag = 255, cell = -1) {
    const i = this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.nor[i * 4] = nx * 127; this.nor[i * 4 + 1] = ny * 127; this.nor[i * 4 + 2] = nz * 127;
    this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = 255;
    // Glass picks a cell of the night-light texture; everything else reads the black cell.
    if (cell >= 0) this.uv[i * 4] = cell; else if (flag === GLASS) { const h = Math.imul(Math.floor(y / 3.1) * 7 + Math.floor((x + 5000) / 4) * 131 + Math.floor((z + 5000) / 4) * 17, 2654435761) >>> 0; this.uv[i * 4] = 8 + (h % 240); } else this.uv[i * 4] = 0;
    this.uv[i * 4 + 1] = flag === GLASS ? 1 : flag === GLOW ? 25 /* SURF.glow */ : flag === PAINT ? this.wallSurf : flag > 239 && flag < 250 ? 255 - flag /* vehicle parts, see tools/cars/kit.py */ : this.surf;
    return i;
  }

  /** Adds triangles as they are, with softly shaded edges. */
  raw(p: ArrayLike<number>, idx: ArrayLike<number>, k: number, col: RGB, surf = 0) {
    const n = p.length / 3, N = new Float32Array(n * 3), was = this.surf, base = this.n; this.room(n, idx.length); this.surf = surf; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } }
    for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; this.vert(p[i * 3] * k, p[i * 3 + 1] * k, p[i * 3 + 2] * k, N[i * 3] / l, N[i * 3 + 1] / l, N[i * 3 + 2] / l, ...col); } for (let i = 0; i < idx.length; i++) this.idx[this.t++] = base + idx[i]; this.surf = was; return this;
  }
  /** Adds a baked part. `wall` recolours paintable surfaces. */
  part(p: Part, at: Place3, wall?: RGB, tint?: RGB) {
    const vn = p.pos.length / 3; this.room(vn, p.idx.length);
    const s = at.s ?? 1, [sx, sy, sz] = typeof s === 'number' ? [s, s, s] : s;
    const panes = panesOf(p), seed = Math.floor(at.x * 3 + at.z * 7), q = at.q, c = Math.cos(at.yaw ?? 0), d = Math.sin(at.yaw ?? 0), base = this.n;
    for (let i = 0; i < vn; i++) {
      const lx = p.pos[i * 3] * sx, ly = p.pos[i * 3 + 1] * sy, lz = p.pos[i * 3 + 2] * sz, a = p.nor[i * 3] / 127, b = p.nor[i * 3 + 1] / 127, e = p.nor[i * 3 + 2] / 127;
      let x, y, z, nx, ny, nz;
      if (q) { const v = rotate(q, { x: lx, y: ly, z: lz }), m = rotate(q, { x: a, y: b, z: e }); x = v.x; y = v.y; z = v.z; nx = m.x; ny = m.y; nz = m.z; }
      else { x = lx * c + lz * d; y = ly; z = lz * c - lx * d; nx = a * c + e * d; ny = b; nz = e * c - a * d; }
      let r = p.col[i * 4], g = p.col[i * 4 + 1], u = p.col[i * 4 + 2]; const f = p.col[i * 4 + 3];
      if (wall && f === PAINT) { const l = Math.max(r, g, u) / 246; r = Math.min(255, wall[0] * l); g = Math.min(255, wall[1] * l); u = Math.min(255, wall[2] * l); }
      else if (tint) { r = (r * tint[0]) / 255; g = (g * tint[1]) / 255; u = (u * tint[2]) / 255; }
      this.vert(at.x + x, at.y + y, at.z + z, nx, ny, nz, r, g, u, tint && f < 250 ? 255 : f, f !== GLASS ? -1 : panes.tall[i] ? 1 + ((panes.id[i] + seed) & 3) : 8 + (((Math.imul((panes.id[i] + 1) ^ Math.imul(seed + 77, 40503), 2654435761) >>> 0) >>> 9) % 240));
    }
    for (let i = 0; i < p.idx.length; i++) this.idx[this.t++] = base + p.idx[i];
  }

  /** Flat polygon with corners in counter-clockwise order seen from its front. */
  quad(a: V3, b: V3, c: V3, d: V3, col: RGB, flag = 255) {
    this.room(4, 6);
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = d.x - a.x, vy = d.y - a.y, vz = d.z - a.z;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    const i = this.n, cell = flag === GLASS ? 8 + (((Math.imul(Math.round(a.x * 5) ^ Math.imul(Math.round(a.y * 5), 7919) ^ Math.imul(Math.round(a.z * 5), 104729), 2654435761) >>> 0) >>> 9) % 240) : -1; for (const p of [a, b, c, d]) this.vert(p.x, p.y, p.z, nx, ny, nz, col[0], col[1], col[2], flag, cell);
    this.idx.set([i, i + 1, i + 2, i, i + 2, i + 3], this.t); this.t += 6;
  }
  /** Box centred at (x,y,z) with half sizes. */
  box(x: number, y: number, z: number, hx: number, hy: number, hz: number, col: RGB, o: { yaw?: number; q?: Q4; flag?: number; top?: RGB; taper?: number } = {}) {
    const q = o.q ?? { x: 0, y: Math.sin((o.yaw ?? 0) / 2), z: 0, w: Math.cos((o.yaw ?? 0) / 2) }, k = o.taper ?? 1;
    const P = (a: number, b: number, c: number) => { const f = b > 0 ? k : 1, v = rotate(q, { x: a * hx * f, y: b * hy, z: c * hz * f }); return { x: x + v.x, y: y + v.y, z: z + v.z }; };
    const f = o.flag ?? 255;
    this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), col, f); this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), col, f);
    this.quad(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), col, f); this.quad(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), col, f);
    this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), o.top ?? col, f); this.quad(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), col, f);
  }
  /** Tapered cylinder along local Y, from the base point. */
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, col: RGB, o: { seg?: number; q?: Q4; caps?: boolean; flag?: number } = {}) {
    const seg = o.seg ?? 8, q = o.q, f = o.flag ?? 255, sl = (r0 - r1) / (h || 1), nl = Math.hypot(1, sl);
    this.room((seg + 1) * 2 + seg * 2 + 2, seg * 12);
    const add = (lx: number, ly: number, lz: number, a: number, b: number, c: number) => {
      if (q) { const v = rotate(q, { x: lx, y: ly, z: lz }), m = rotate(q, { x: a, y: b, z: c }); return this.vert(x + v.x, y + v.y, z + v.z, m.x, m.y, m.z, col[0], col[1], col[2], f); }
      return this.vert(x + lx, y + ly, z + lz, a, b, c, col[0], col[1], col[2], f);
    };
    const s0 = this.n;
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); add(c * r0, 0, s * r0, c / nl, sl / nl, s / nl); add(c * r1, h, s * r1, c / nl, sl / nl, s / nl); }
    for (let i = 0; i < seg; i++) { const a = s0 + i * 2; this.idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], this.t); this.t += 6; }
    if (o.caps !== false) for (const [r, yy, up] of [[r1, h, 1], [r0, 0, -1]] as const) {
      if (r < 0.001) continue;
      const c0 = add(0, yy, 0, 0, up, 0), b = this.n;
      for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; add(Math.cos(a) * r, yy, Math.sin(a) * r, 0, up, 0); }
      for (let i = 0; i < seg; i++) { const p = b + i, n = b + ((i + 1) % seg); this.idx.set(up > 0 ? [c0, n, p] : [c0, p, n], this.t); this.t += 3; }
    }
  }
  /** Low-poly ellipsoid. */
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, col: RGB, o: { seg?: number; flag?: number; yaw?: number } = {}) {
    const yc = Math.cos(o.yaw ?? 0), yd = Math.sin(o.yaw ?? 0), S = o.seg ?? 10, R = Math.max(4, Math.round(S * 0.6)), s0 = this.n; this.room((S + 1) * (R + 1), S * R * 6);
    for (let j = 0; j <= R; j++) for (let i = 0; i <= S; i++) { const p = (j / R) * Math.PI, t = (i / S) * Math.PI * 2, a = Math.sin(p) * Math.cos(t), b = Math.cos(p), c = Math.sin(p) * Math.sin(t), nl = Math.hypot(a / rx, b / ry, c / rz); const px = a * rx, pz = c * rz, nx = a / rx / nl, nz = c / rz / nl; this.vert(x + px * yc + pz * yd, y + b * ry, z + pz * yc - px * yd, nx * yc + nz * yd, b / ry / nl, nz * yc - nx * yd, col[0], col[1], col[2], o.flag ?? 255); }
    for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const a = s0 + j * (S + 1) + i, b = a + S + 1; this.idx.set([a, a + 1, b, b, a + 1, b + 1], this.t); this.t += 6; }
  }

  /** A smooth curved sheet of nu by nv squares. `at` gives the point for u and v from 0 to 1, `paint` its colour. The front is the side from which u runs right and v runs down. */
  sheet(nu: number, nv: number, at: (u: number, v: number) => V3, paint: (p: V3, n: V3) => RGB, surf = 0, wrap = false) {
    const W = nu + 1, P: V3[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(at(wrap && i === nu ? 0 : i / nu, j / nv)); this.room(W * (nv + 1), nu * nv * 6); const s0 = this.n, was = this.surf; this.surf = surf;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const l = P[j * W + (i ? i - 1 : wrap ? nu - 1 : 0)], r = P[j * W + (i < nu ? i + 1 : wrap ? 1 : nu)], u = P[Math.max(0, j - 1) * W + i], d = P[Math.min(nv, j + 1) * W + i], ax = r.x - l.x, ay = r.y - l.y, az = r.z - l.z, bx = u.x - d.x, by = u.y - d.y, bz = u.z - d.z; let n = { x: ay * bz - az * by, y: az * bx - ax * bz, z: ax * by - ay * bx }; const L = Math.hypot(n.x, n.y, n.z); n = L > 1e-9 ? { x: n.x / L, y: n.y / L, z: n.z / L } : { x: 0, y: j ? -1 : 1, z: 0 }; const p = P[j * W + i], c = paint(p, n); this.vert(p.x, p.y, p.z, n.x, n.y, n.z, c[0], c[1], c[2]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = s0 + j * W + i, b = a + W; this.idx.set([a, b, a + 1, a + 1, b, b + 1], this.t); this.t += 6; } this.surf = was;
  }
  mesh(name: string, scene: Scene, mat: StandardMaterial): Mesh {
    const m = new Mesh(name, scene), e = scene.getEngine(), n = this.n;
    const vb = (d: Float32Array | Int8Array | Uint8Array, kind: string, stride: number, size: number, type: number, norm: boolean) => m.setVerticesBuffer(new VertexBuffer(e, d, kind, false, false, stride, false, 0, size, type, norm, true), false);
    m.setVerticesBuffer(new VertexBuffer(e, this.pos.slice(0, n * 3), VertexBuffer.PositionKind, false), true, n);
    vb(this.nor.slice(0, n * 4), VertexBuffer.NormalKind, 4, 3, VertexBuffer.BYTE, true);
    vb(this.col.slice(0, n * 4), VertexBuffer.ColorKind, 4, 4, VertexBuffer.UNSIGNED_BYTE, true);
    vb(this.uv.slice(0, n * 4), VertexBuffer.UVKind, 4, 2, VertexBuffer.UNSIGNED_BYTE, true);
    m.setIndices(n > 65535 ? this.idx.slice(0, this.t) : new Uint16Array(this.idx.subarray(0, this.t)), n);
    m.material = mat; m.hasVertexAlpha = false; m.isPickable = false; m.refreshBoundingInfo();
    return m;
  }
}
