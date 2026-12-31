import { Mesh, StandardMaterial, Texture, TransformNode, VertexBuffer, type Scene } from '../gfx/babylon';
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray';
import { Color3 } from '../gfx/babylon';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { download, downloadJson } from '../core/download';
import { unzip } from '../gfx/models';
import { Surface } from '../gfx/surface';
import { env } from '../gfx/env';
import { DecorGeo, type DecorIndex } from './decorGeo';
import { ROOM } from './dresses';
import { COTTAGES } from './cottageRooms';
import { SQUARE, boxes, type Cube } from './voxels';
import { STEP } from './decorGeo';
import { GROUPS, type Physics } from '../physics/physics';
import { buildRoom, type Order, type Packed } from './packed';

function mesh(o: Packed, name: string, scene: Scene, mat: StandardMaterial) {
  const m = new Mesh(name, scene), e = scene.getEngine(), vb = (d: Float32Array | Int8Array | Uint8Array, kind: string, stride: number, size: number, type: number, norm: boolean) => m.setVerticesBuffer(new VertexBuffer(e, d, kind, false, false, stride, false, 0, size, type, norm, true), false);
  m.setVerticesBuffer(new VertexBuffer(e, o.pos, VertexBuffer.PositionKind, false), true, o.n); vb(o.nor, VertexBuffer.NormalKind, 4, 3, VertexBuffer.BYTE, true); vb(o.col, VertexBuffer.ColorKind, 4, 4, VertexBuffer.UNSIGNED_BYTE, true); vb(o.deco, 'deco', 4, 4, VertexBuffer.UNSIGNED_BYTE, true); m.setVerticesBuffer(new VertexBuffer(e, o.uv, VertexBuffer.UVKind, false), false);
  m.setIndices(o.idx, o.n); m.material = mat; m.hasVertexAlpha = false; m.isPickable = false; m.setBoundingInfo(new BoundingInfo(Vector3.FromArray(o.min), Vector3.FromArray(o.max))); return m;
}

export const DRESSED = Object.keys(ROOM);
/** Doors that lead to furnished rooms: the room, the place on the map, and what to call it. The village cottages share their rooms: see doorsteps.ts. */
export const DOORS: [string, string, string?][] = [...DRESSED.filter((id) => !['suite', 'showroom', 'store', 'jail'].includes(id) && !(id in COTTAGES)).map((id): [string, string] => [id, id]), ['showroom', 'home', 'Your garage'], ['showroom', 'garage', 'Your garage'], ['suite', 'hotel', 'Bayview penthouse'], ...['store1', 'store2', 'store3'].map((at): [string, string, string] => ['store', at, 'Corner Store']), ['jail', 'police', 'Police cells']];
interface Ready { root: TransformNode; storeys: Mesh[]; movers: [Mesh, NonNullable<Packed['spin']>][]; mat: StandardMaterial; pics: Texture[]; /** Where each storey takes up room, and the shapes made from that. */ bulk: Float32Array[]; cubes: Cube[] | null }

/** Sends pictures to the graphics card one layer at a time; -1 finishes with the smaller copies used at a distance. */
function layers(scene: Scene, t: RawTexture2DArray) {
  const e = scene.getEngine() as unknown as { _gl: WebGL2RenderingContext; _bindTextureDirectly(target: number, tex: unknown, forUse?: boolean, force?: boolean): void; updateTextureSamplingMode(mode: number, tex: unknown, mips?: boolean): void }, gl = e._gl, T = gl.TEXTURE_2D_ARRAY, tex = t.getInternalTexture()!;
  return (i: number, px?: Uint8ClampedArray, S = 0) => { e._bindTextureDirectly(T, tex, true, true); if (px) { (e as unknown as { _unpackFlipY(v: boolean): void })._unpackFlipY(false); gl.texSubImage3D(T, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(px.buffer)); } else gl.generateMipmap(T); e._bindTextureDirectly(T, null); if (!px) e.updateTextureSamplingMode(Texture.TRILINEAR_SAMPLINGMODE, tex, true); };
}
/** Furnishes rooms with photographed materials. A room is fetched when somebody comes near its door, and only the last few are kept. */
export class Decor {
  private index: Promise<DecorIndex> | null = null; private rooms = new Map<string, Ready>(); private coming = new Map<string, Promise<void>>(); private now = ''; private at = { x: 0, y: 0, z: 0 }; private pane: StandardMaterial | null = null; private t = 0; private level = 0; private stairs = false;
  constructor(private scene: Scene, /** Smaller pictures for slower machines. */ private small: boolean, private phys: Physics | null = null) {}
  private hard: ReturnType<Physics['box']>[] = []; private hardOf: Ready | null = null;
  /** Makes the furniture solid wherever the plain shapes of the room leave a gap. */
  private harden(r: Ready | null) {
    const P = this.phys, o = this.at; if (!P || (r === this.hardOf && r?.cubes)) return; this.hardOf = r; for (const c of this.hard) P.world.removeCollider(c, false); this.hard = []; if (!r) return;
    r.cubes ??= r.bulk.flatMap((sq, f) => { const low = f * STEP, open: number[] = [], h = SQUARE * 0.4; for (let k = 0; k < sq.length; k += 3) { const x = sq[k], z = sq[k + 1], t = sq[k + 2]; let gap = false; for (const [a, b] of [[0, 0], [h, h], [-h, -h], [h, -h], [-h, h]]) { const d = P.ray({ x: o.x + x + a, y: o.y + low + 2.1, z: o.z + z + b }, { x: 0, y: -1, z: 0 }, 2.2, GROUPS.hitWorld); if (2.1 - (d ?? 2.1) < t - low - 0.14) { gap = true; break; } } if (gap) open.push(x, z, t); } return boxes(open, () => low); });
    this.hard = r.cubes.map((c) => P.box(o.x + c.x, o.y + c.y, o.z + c.z, c.hx, c.hy, c.hz, 0, 0.2));
  }
  /** Fetches a room, if it is one of ours and not here yet. Never fails: without a connection the room is plain, and tried again next time. */
  want(id: string): Promise<void> { if (!ROOM[id] || this.rooms.has(id)) return Promise.resolve(); let p = this.coming.get(id); if (!p) { p = this.make(id).catch((e) => console.warn('Room furnishing did not load', id, e)).finally(() => { this.coming.delete(id); if (this.now === id) this.show(id); }); this.coming.set(id, p); } return p; }
  has(id: string) { return this.rooms.has(id); }
  private async make(id: string) {
    const d = ROOM[id], index = await (this.index ??= downloadJson<DecorIndex>('decor/index.json').catch((e) => { this.index = null; throw e; })), scan = new DecorGeo({ index, bins: null }); d.build(scan);
    const bins = new Map<string, ArrayBuffer>(), names = scan.used, S = this.small ? index.size / 2 : index.size, L = names.length, load = async (n: string, type: string) => createImageBitmap(new Blob([await download(`decor/${n}`)], { type })); await document.fonts?.load('700 40px "Barlow Condensed"').catch(() => {});
    const files = Promise.all(names.map((n) => (n === 'plain' || n === 'print' ? null : Promise.all([load(n + '-c.webp', 'image/webp'), load(n + '-n.jpg', 'image/jpeg')])))); files.catch(() => {}); await Promise.all([...scan.models].filter((n) => index.models[n]).map(async (n) => { bins.set(n, await unzip(await download(`decor/${n}.bin`))); })); const pic = await files;
    const v = document.createElement('canvas'); v.width = v.height = S; const x = v.getContext('2d', { willReadFrequently: true })!, wait = () => new Promise((r) => setTimeout(r)), pics: Texture[] = [];
    /* one picture at a time, with a pause between, so the game never stutters */
    for (const k of [0, 1]) { const t = RawTexture2DArray.CreateRGBATexture(null as unknown as Uint8Array, S, S, L, this.scene, false, false, Texture.TRILINEAR_SAMPLINGMODE), put = layers(this.scene, t); for (let i = 0; i < L; i++) { x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = k ? 'rgb(128,128,90)' : '#fff'; x.fillRect(0, 0, S, S); const q = pic[i]; if (q) { x.drawImage(q[k], 0, 0, S, S); q[k].close(); } else if (!k && names[i] === 'print') d.paint(x, S); put(i, x.getImageData(0, 0, S, S).data, S); await wait(); }
      put(-1); t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = this.small ? 2 : 8; pics.push(t as unknown as Texture); await wait(); }
    const m = new StandardMaterial('decor-' + id, this.scene); m.specularColor = Color3.Black(); m.maxSimultaneousLights = 3; m.sideOrientation = 1; m.backFaceCulling = false; new Surface(m, 'decor').pics = pics;
    const parts = await this.build({ id, index, bins, names: [...names] }); const root = new TransformNode('decor-' + id, this.scene), r: Ready = { root, storeys: [], movers: [], mat: m, pics, bulk: [], cubes: null }; root.setEnabled(false);
    for (const [k, o] of Object.entries(parts)) { const q = mesh(o, `decor-${id}-${k}`, this.scene, m); q.parent = root; if (o.spin) { q.position.set(o.spin.x, o.spin.y, o.spin.z); r.movers.push([q, o.spin]); } else if (k !== 'view') { r.storeys[Number(k.slice(1))] = q; r.bulk[Number(k.slice(1))] = o.bulk; } if (k === 'view' || o.spin) q.alwaysSelectAsActiveMesh = true; if (o.glass.length) { const w = new Mesh(q.name + '-glass', this.scene), n = o.glass.length / 12, idx: number[] = []; for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); w.setVerticesData(VertexBuffer.PositionKind, o.glass); w.setIndices(idx); w.material = this.pane ??= this.clear(); w.isPickable = false; w.parent = q; } await wait(); }
    if (r.storeys[0]) await m.forceCompilationAsync(r.storeys[0]).catch(() => {});
    for (const [k, q] of this.rooms) if (this.rooms.size > 1 && k !== this.now) { q.root.dispose(false); q.mat.dispose(); for (const t of q.pics) t.dispose(); this.rooms.delete(k); }
    this.rooms.set(id, r);
  }
  private crew: Worker | null | undefined;
  /** Builds a room in the background, or here if the browser cannot. */
  private build(o: Order): Promise<Record<string, Packed>> {
    if (this.crew === undefined) try { this.crew = new Worker(new URL('./roomWorker.ts', import.meta.url), { type: 'module' }); } catch { this.crew = null; }
    const w = this.crew; if (!w) return Promise.resolve(buildRoom(o));
    return new Promise((done) => {
      const end = (r: Record<string, Packed> | null) => { clearTimeout(late); w.removeEventListener('message', got); w.removeEventListener('error', bad); if (!r) { w.terminate(); if (this.crew === w) this.crew = null; r = buildRoom(o); } done(r); };
      const got = (e: MessageEvent<{ id: string; parts?: Record<string, Packed> }>) => { if (e.data.id === o.id) end(e.data.parts ?? null); }, bad = () => end(null), late = setTimeout(bad, 8000); w.addEventListener('message', got); w.addEventListener('error', bad); w.postMessage(o);
    });
  }
  private clear() { const m = new StandardMaterial('decor-pane', this.scene); m.disableLighting = true; m.emissiveColor = new Color3(0.72, 0.86, 0.92); m.alpha = 0.1; m.backFaceCulling = false; return m; }
  /** Shows the furnishing of one room, or none. */
  show(id: string, at?: { x: number; y: number; z: number }) { this.now = id; if (at) this.at = { x: at.x, y: at.y, z: at.z }; for (const [k, r] of this.rooms) if (k !== id) r.root.setEnabled(false); if (!id) return this.harden(null); const r = this.rooms.get(id), v = ROOM[id]?.view; env.vec('eView', ...(v ?? [0, 0, 0, 0])); if (!r) { this.harden(null); void this.want(id); return; } r.root.position.set(this.at.x, this.at.y, this.at.z); r.root.setEnabled(true); this.sight(); this.harden(r); }
  /** Only the storey you are on is drawn, and its neighbours where you can see them. */
  private sight() { const r = this.rooms.get(this.now), open = this.stairs || !!ROOM[this.now]?.open; r?.storeys.forEach((m, f) => m.setEnabled(f === this.level || (open && Math.abs(f - this.level) < 2))); }
  /** Keeps up with the player: storey, whether they are on the stairs, and what moves outside. */
  update(dt: number, level: number, stairs: boolean) { if (!this.now) return; if (level !== this.level || stairs !== this.stairs) { this.level = level; this.stairs = stairs; this.sight(); } this.t += dt; const r = this.rooms.get(this.now); if (r) for (const [m, s] of r.movers) { m.rotation.y = this.t * s.w; m.position.y = s.y + Math.sin(this.t * 0.4 + s.x) * s.bob; } }
}
