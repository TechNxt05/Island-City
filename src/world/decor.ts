import { Mesh, StandardMaterial, Texture, VertexBuffer, type Scene } from '../gfx/babylon';
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray';
import { Color3 } from '../gfx/babylon';
import { download, downloadJson } from '../core/download';
import { rotate, type Q4 } from '../core/math';
import { unzip } from '../gfx/models';
import { Surface } from '../gfx/surface';
import type { RGB } from '../gfx/geo';
import { dressBank } from './bankRoom';

/** Tiling finishes: layers of the photo strips, in the order of tools/decor/bake.py. */
export const LAYERS = { plain: 0, cream: 1, black: 2, walnut: 3, metal: 4, carpet: 5 } as const;
/** A finish: its layer, metres covered by one copy of the picture, tint, how metallic it is, whether the grain stands upright, and whether it shines by itself. */
export interface Finish { l: number; m: number; c: RGB; metal?: number; up?: boolean; glow?: boolean }
interface Rec { n: number; t: number; min: number[]; max: number[]; uv: number[]; p: number; m: number; u: number; l: number; k: number; g: number; i: number }
export interface DecorPack { layers: string[]; size: number; models: Record<string, Rec>; bin: ArrayBuffer }
export interface Spot { x: number; y: number; z: number; yaw?: number; s?: number; q?: Q4 }

/** Collects the furnishing of one room into a single mesh. Heights are above the floor, x and z from the middle of the room. */
export class DecorGeo {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; deco: number[] = []; idx: number[] = []; n = 0;
  /** Things that stand on the floor and darken it softly: centre and half sizes. */
  private feet: [number, number, number, number][] = [];
  constructor(private pack: DecorPack, /** Layer that holds the lettering painted for this room. */ public print = pack.layers.length) {}
  private vert(x: number, y: number, z: number, a: number, b: number, c: number, u: number, v: number, f: Finish, shade: number, kind = f.glow ? 1 : 0) { this.pos.push(x, y, z); this.nor.push(Math.round(a * 127), Math.round(b * 127), Math.round(c * 127), 0); this.uv.push(u, v); this.col.push(f.c[0], f.c[1], f.c[2], 255); this.deco.push(f.l, Math.round((f.metal ?? 0) * 255), Math.round(shade * 255), kind); return this.n++; }
  /** Darker close to the floor, where less light arrives. */
  private low(y: number) { return y < 0.5 ? 0.62 + 0.76 * Math.max(0, y) : 1; }
  foot(x: number, z: number, hx: number, hz: number) { this.feet.push([x, z, hx, hz]); }
  /** How much light reaches a point of the floor. */
  floorLight(x: number, z: number) { let k = 1; for (const [a, b, c, d] of this.feet) { const e = Math.hypot(Math.max(0, Math.abs(x - a) - c), Math.max(0, Math.abs(z - b) - d)); if (e < 0.7) k *= 1 - 0.62 * (1 - e / 0.7) ** 2; } return Math.max(0.3, k); }
  /** Box with half sizes; `q` or `yaw` turns it. The picture is laid on in metres, so nothing stretches. */
  box(x: number, y: number, z: number, hx: number, hy: number, hz: number, f: Finish, o: { yaw?: number; q?: Q4; off?: number } = {}) {
    const q = o.q ?? { x: 0, y: Math.sin((o.yaw ?? 0) / 2), z: 0, w: Math.cos((o.yaw ?? 0) / 2) }, h = [hx, hy, hz], off = o.off ?? (x * 0.37 + z * 0.73 + y * 0.21);
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
      const u = a === 0 ? 2 : 0, v = a === 1 ? 2 : 1, nrm = [0, 0, 0]; nrm[a] = s; const N = rotate(q, { x: nrm[0], y: nrm[1], z: nrm[2] }), b = this.n, flip = (a === 0 ? -1 : 1) * (a === 1 ? -1 : 1) * s;
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[a] = s * h[a]; p[u] = i * h[u]; p[v] = j * h[v]; const w = rotate(q, { x: p[0], y: p[1], z: p[2] }); let U = p[u] / f.m + off, V = -p[v] / f.m + off * 0.6; if (f.up) [U, V] = [V, U]; this.vert(x + w.x, y + w.y, z + w.z, N.x, N.y, N.z, U, V, f, this.low(y + w.y)); }
      this.idx.push(...(flip > 0 ? [b, b + 1, b + 2, b, b + 2, b + 3] : [b, b + 2, b + 1, b, b + 3, b + 2]));
    }
  }
  /** Solid of revolution around an upright (or turned) axis: pairs of radius and height. */
  lathe(x: number, y: number, z: number, prof: [number, number][], f: Finish, o: { seg?: number; q?: Q4 } = {}) {
    const S = o.seg ?? 20, q = o.q ?? { x: 0, y: 0, z: 0, w: 1 }; let run = 0;
    for (let i = 0; i + 1 < prof.length; i++) {
      const [r0, h0] = prof[i], [r1, h1] = prof[i + 1], L = Math.hypot(r1 - r0, h1 - h0) || 1, nr = (h1 - h0) / L, ny = (r0 - r1) / L, b = this.n;
      for (let k = 0; k <= S; k++) { const a = (k / S) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), N = rotate(q, { x: c * nr, y: ny, z: d * nr }); for (const [r, h, t] of [[r0, h0, 0], [r1, h1, L]]) { const p = rotate(q, { x: c * r, y: h, z: d * r }), R = Math.max(r0, r1); this.vert(x + p.x, y + p.y, z + p.z, N.x, N.y, N.z, Math.abs(ny) > 0.9 ? (c * r) / f.m : ((k / S) * Math.max(1, Math.round((6.283 * R) / f.m))), Math.abs(ny) > 0.9 ? (d * r) / f.m : (run + t) / f.m, f, this.low(y + p.y)); } }
      for (let k = 0; k < S; k++) { const a = b + k * 2; this.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } run += L;
    }
  }
  /** Flat picture or sign: middle, half sizes, turn, and the part of the layer it shows. */
  sign(x: number, y: number, z: number, hx: number, hy: number, yaw: number, uv: [number, number, number, number], f: Finish) { const c = Math.cos(yaw), d = Math.sin(yaw), b = this.n; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.vert(x + i * hx * c, y + j * hy, z - i * hx * d, d, 0, c, i < 0 ? uv[0] : uv[2], j < 0 ? uv[3] : uv[1], f, 1); this.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  /** Marble floor of large slabs, each cut from another part of the stone, darkened softly around whatever stands on it. Lay it last. */
  floor(x0: number, z0: number, x1: number, z1: number, slab: number, pick: (cx: number, cz: number) => Finish) {
    this.box((x0 + x1) / 2, 0, (z0 + z1) / 2, (x1 - x0) / 2, 0.01, (z1 - z0) / 2, { l: 0, m: 1, c: [96, 86, 74] }); const J = 0.004, nx = Math.round((x1 - x0) / slab), nz = Math.round((z1 - z0) / slab), K = 4, w = (x1 - x0) / nx, d = (z1 - z0) / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const f = pick(x0 + (i + 0.5) * w, z0 + (j + 0.5) * d), h = Math.abs(Math.sin(i * 12.99 + j * 78.23) * 43758.5) % 1, g = (h * 37) % 1, b = this.n, t: Finish = { ...f, c: f.c.map((q) => q * (0.86 + 0.14 * g)) as unknown as RGB }; for (let a = 0; a <= K; a++) for (let e = 0; e <= K; e++) { const x = x0 + i * w + J + (a / K) * (w - 2 * J), z = z0 + j * d + J + (e / K) * (d - 2 * J); this.vert(x, 0.014, z, 0, 1, 0, (x - x0) / f.m + h, (z - z0) / f.m + g, t, this.floorLight(x, z)); } for (let a = 0; a < K; a++) for (let e = 0; e < K; e++) { const q = b + a * (K + 1) + e; this.idx.push(q, q + 1, q + K + 2, q, q + K + 2, q + K + 1); } }
  }
  /** A piece of furniture from the pack. */
  model(name: string, at: Spot, o: { foot?: boolean; tint?: RGB } = {}) {
    const r = this.pack.models[name], B = this.pack.bin, P = new Uint16Array(B, r.p, r.n * 3), M = new Int8Array(B, r.m, r.n * 3), U = new Uint16Array(B, r.u, r.n * 2), L = new Uint8Array(B, r.l, r.n), K = new Uint8Array(B, r.k, r.n), G = new Uint8Array(B, r.g, r.n), s = at.s ?? 1, q = at.q ?? { x: 0, y: Math.sin((at.yaw ?? 0) / 2), z: 0, w: Math.cos((at.yaw ?? 0) / 2) }, b = this.n, f: Finish = { l: 0, m: 1, c: o.tint ?? [255, 255, 255] };
    for (let i = 0; i < r.n; i++) { const v = [0, 1, 2].map((k) => (r.min[k] + (P[i * 3 + k] / 65535) * (r.max[k] - r.min[k])) * s), p = rotate(q, { x: v[0], y: v[1], z: v[2] }), m = rotate(q, { x: M[i * 3] / 127, y: M[i * 3 + 1] / 127, z: M[i * 3 + 2] / 127 }); f.l = L[i]; f.metal = K[i] / 255; f.c = G[i] === 1 ? [255, 226, 176] : o.tint ?? [255, 255, 255]; this.vert(at.x + p.x, at.y + p.y, at.z + p.z, m.x, m.y, m.z, r.uv[0] + (U[i * 2] / 65535) * (r.uv[2] - r.uv[0]), r.uv[1] + (U[i * 2 + 1] / 65535) * (r.uv[3] - r.uv[1]), f, at.y > 0.3 ? 1 : this.low(at.y + p.y), G[i]); }
    for (const i of new Uint16Array(B, r.i, r.t)) this.idx.push(b + i); if (o.foot !== false && at.y < 0.3) { const c = Math.abs(Math.cos(at.yaw ?? 0)), d = Math.abs(Math.sin(at.yaw ?? 0)), hx = ((r.max[0] - r.min[0]) / 2) * s * 0.85, hz = ((r.max[2] - r.min[2]) / 2) * s * 0.85; this.foot(at.x, at.z, hx * c + hz * d, hz * c + hx * d); }
  }
  size(name: string) { const r = this.pack.models[name]; return r.max.map((v, i) => v - r.min[i]); }
  mesh(name: string, scene: Scene, mat: StandardMaterial) {
    const m = new Mesh(name, scene), e = scene.getEngine(), vb = (d: Float32Array | Int8Array | Uint8Array, kind: string, stride: number, size: number, type: number, norm: boolean) => m.setVerticesBuffer(new VertexBuffer(e, d, kind, false, false, stride, false, 0, size, type, norm, true), false);
    m.setVerticesBuffer(new VertexBuffer(e, new Float32Array(this.pos), VertexBuffer.PositionKind, false), true, this.n); vb(new Int8Array(this.nor), VertexBuffer.NormalKind, 4, 3, VertexBuffer.BYTE, true); vb(new Uint8Array(this.col), VertexBuffer.ColorKind, 4, 4, VertexBuffer.UNSIGNED_BYTE, true); vb(new Uint8Array(this.deco), 'deco', 4, 4, VertexBuffer.UNSIGNED_BYTE, true); m.setVerticesBuffer(new VertexBuffer(e, new Float32Array(this.uv), VertexBuffer.UVKind, false), false);
    m.setIndices(new Uint32Array(this.idx), this.n); m.material = mat; m.hasVertexAlpha = false; m.isPickable = false; m.refreshBoundingInfo(); return m;
  }
}

interface Dress { build(g: DecorGeo): void; /** Lettering, painted on a square picture. */ paint(c: CanvasRenderingContext2D, size: number): void }
const ROOM: Record<string, Dress> = { bank: dressBank };
export const DRESSED = Object.keys(ROOM);

/** Furnishes rooms with photographed materials. Loaded after the game has started; until then, or if it fails, rooms show their plain furniture. */
export class Decor {
  private pack: DecorPack | null = null; private mat: StandardMaterial | null = null; private rooms = new Map<string, Mesh>(); private now = '';
  constructor(private scene: Scene, /** Smaller pictures for slower machines. */ private small: boolean) {}
  async load() {
    const [j, b, c, n] = await Promise.all([downloadJson<Omit<DecorPack, 'bin'>>('decor.json'), download('decor.bin').then(unzip), download('decor-c.webp'), download('decor-n.jpg')]); const S = this.small ? j.size / 2 : j.size, own = Object.values(ROOM), L = j.layers.length + own.length;
    await document.fonts?.load('700 40px "Barlow Condensed"').catch(() => {});
    const strip = async (d: ArrayBuffer, type: string, rest: (x: CanvasRenderingContext2D, i: number) => void) => {
      const img = await createImageBitmap(new Blob([d], { type })), v = document.createElement('canvas'); v.width = v.height = S; const x = v.getContext('2d', { willReadFrequently: true })!, px = new Uint8Array(S * S * 4 * L);
      /* one layer at a time, with a pause between, so the game never stutters */
      for (let i = 0; i < L; i++) { x.setTransform(1, 0, 0, 1, 0, 0); if (i < j.layers.length) x.drawImage(img, 0, i * j.size, j.size, j.size, 0, 0, S, S); else rest(x, i - j.layers.length); px.set(x.getImageData(0, 0, S, S).data, i * S * S * 4); await new Promise((r) => setTimeout(r)); }
      img.close(); const t = RawTexture2DArray.CreateRGBATexture(px, S, S, L, this.scene, true, false, Texture.TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = this.small ? 2 : 8; return t;
    };
    const A = await strip(c, 'image/webp', (x, i) => { x.clearRect(0, 0, S, S); own[i].paint(x, S); }), B = await strip(n, 'image/jpeg', (x) => { x.fillStyle = 'rgb(128,128,90)'; x.fillRect(0, 0, S, S); });
    const m = (this.mat = new StandardMaterial('decor', this.scene)); m.specularColor = Color3.Black(); m.maxSimultaneousLights = 3; m.sideOrientation = 1; m.backFaceCulling = false; new Surface(m, 'decor').pics = [A, B];
    this.pack = { ...j, bin: b }; if (this.now) this.show(this.now); else for (const id of DRESSED) { const q = this.make(id); if (q) await m.forceCompilationAsync(q).catch(() => {}); }
  }
  private make(id: string) { const d = ROOM[id]; if (!this.pack || !this.mat || !d) return null; let m = this.rooms.get(id); if (!m) { const g = new DecorGeo(this.pack, this.pack.layers.length + DRESSED.indexOf(id)); d.build(g); m = g.mesh('decor-' + id, this.scene, this.mat); m.setEnabled(false); this.rooms.set(id, m); } return m; }
  /** Shows the furnishing of one room, or none. */
  show(id: string, at?: { x: number; y: number; z: number }) { this.now = id; if (at) this.at = at; for (const [k, m] of this.rooms) if (k !== id) m.setEnabled(false); const m = this.make(id); if (!m) return; m.position.set(this.at.x, this.at.y, this.at.z); m.computeWorldMatrix(true); m.setEnabled(true); }
  private at = { x: 0, y: 0, z: 0 };
}
