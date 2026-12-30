import { Mesh, StandardMaterial, Texture, TransformNode, VertexBuffer, type Scene } from '../gfx/babylon';
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray';
import { Color3 } from '../gfx/babylon';
import { download, downloadJson } from '../core/download';
import { unzip } from '../gfx/models';
import { Surface } from '../gfx/surface';
import { env } from '../gfx/env';
import { dressBank } from './bankRoom';
import { OWN } from './ownRooms';
import { NIGHT } from './nightRooms';
import { VILLAS } from './villas';
import { GRAND } from './grandRooms';
import { DecorGeo, type DecorIndex, type Dress, type Part } from './decorGeo';

function mesh(o: Part, name: string, scene: Scene, mat: StandardMaterial) {
  const m = new Mesh(name, scene), e = scene.getEngine(), vb = (d: Float32Array | Int8Array | Uint8Array, kind: string, stride: number, size: number, type: number, norm: boolean) => m.setVerticesBuffer(new VertexBuffer(e, d, kind, false, false, stride, false, 0, size, type, norm, true), false);
  m.setVerticesBuffer(new VertexBuffer(e, new Float32Array(o.pos), VertexBuffer.PositionKind, false), true, o.n); vb(new Int8Array(o.nor), VertexBuffer.NormalKind, 4, 3, VertexBuffer.BYTE, true); vb(new Uint8Array(o.col), VertexBuffer.ColorKind, 4, 4, VertexBuffer.UNSIGNED_BYTE, true); vb(new Uint8Array(o.deco), 'deco', 4, 4, VertexBuffer.UNSIGNED_BYTE, true); m.setVerticesBuffer(new VertexBuffer(e, new Float32Array(o.uv), VertexBuffer.UVKind, false), false);
  m.setIndices(new Uint32Array(o.idx), o.n); m.material = mat; m.hasVertexAlpha = false; m.isPickable = false; m.refreshBoundingInfo(); return m;
}

const ROOM: Record<string, Dress> = { bank: dressBank, ...OWN, ...NIGHT, ...VILLAS, ...Object.fromEntries(GRAND.map((v) => [v.id, v])) };
export const DRESSED = Object.keys(ROOM);
/** Doors that lead to furnished rooms: the room, the place on the map, and what to call it. */
export const DOORS: [string, string, string?][] = [...DRESSED.filter((id) => id !== 'suite' && id !== 'showroom').map((id): [string, string] => [id, id]), ['showroom', 'home', 'Your garage'], ['showroom', 'garage', 'Your garage'], ['suite', 'hotel', 'Bayview penthouse']];
interface Ready { root: TransformNode; storeys: Mesh[]; movers: [Mesh, NonNullable<Part['spin']>][]; mat: StandardMaterial; pics: Texture[] }

/** Furnishes rooms with photographed materials. A room is fetched when somebody comes near its door, and only the last few are kept. */
export class Decor {
  private index: Promise<DecorIndex> | null = null; private rooms = new Map<string, Ready>(); private coming = new Map<string, Promise<void>>(); private now = ''; private at = { x: 0, y: 0, z: 0 }; private pane: StandardMaterial | null = null; private t = 0; private level = 0; private stairs = false;
  constructor(private scene: Scene, /** Smaller pictures for slower machines. */ private small: boolean) {}
  /** Fetches a room, if it is one of ours and not here yet. Never fails: without a connection the room is plain, and tried again next time. */
  want(id: string): Promise<void> { if (!ROOM[id] || this.rooms.has(id)) return Promise.resolve(); let p = this.coming.get(id); if (!p) { p = this.make(id).catch((e) => console.warn('Room furnishing did not load', id, e)).finally(() => { this.coming.delete(id); if (this.now === id) this.show(id); }); this.coming.set(id, p); } return p; }
  has(id: string) { return this.rooms.has(id); }
  private async make(id: string) {
    const d = ROOM[id], index = await (this.index ??= downloadJson<DecorIndex>('decor/index.json').catch((e) => { this.index = null; throw e; })), scan = new DecorGeo({ index, bins: null }); d.build(scan);
    const bins = new Map<string, ArrayBuffer>(), names = scan.used, S = this.small ? index.size / 2 : index.size, L = names.length, load = async (n: string, type: string) => createImageBitmap(new Blob([await download(`decor/${n}`)], { type })); await document.fonts?.load('700 40px "Barlow Condensed"').catch(() => {});
    const files = Promise.all(names.map((n) => (n === 'plain' || n === 'print' ? null : Promise.all([load(n + '-c.webp', 'image/webp'), load(n + '-n.jpg', 'image/jpeg')])))); files.catch(() => {}); await Promise.all([...scan.models].filter((n) => index.models[n]).map(async (n) => { bins.set(n, await unzip(await download(`decor/${n}.bin`))); })); const pic = await files;
    const v = document.createElement('canvas'); v.width = v.height = S; const x = v.getContext('2d', { willReadFrequently: true })!, wait = () => new Promise((r) => setTimeout(r)), pics: Texture[] = [];
    /* one picture at a time, with a pause between, so the game never stutters */
    for (const k of [0, 1]) { const px = new Uint8Array(S * S * 4 * L); for (let i = 0; i < L; i++) { x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = k ? 'rgb(128,128,90)' : '#fff'; x.fillRect(0, 0, S, S); const q = pic[i]; if (q) { x.drawImage(q[k], 0, 0, S, S); q[k].close(); } else if (!k && names[i] === 'print') d.paint(x, S); px.set(x.getImageData(0, 0, S, S).data, i * S * S * 4); await wait(); }
      const t = RawTexture2DArray.CreateRGBATexture(px, S, S, L, this.scene, true, false, Texture.TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = this.small ? 2 : 8; pics.push(t as unknown as Texture); await wait(); }
    const m = new StandardMaterial('decor-' + id, this.scene); m.specularColor = Color3.Black(); m.maxSimultaneousLights = 3; m.sideOrientation = 1; m.backFaceCulling = false; new Surface(m, 'decor').pics = pics;
    const g = new DecorGeo({ index, bins }); g.used = [...names]; d.build(g); await wait(); const root = new TransformNode('decor-' + id, this.scene), r: Ready = { root, storeys: [], movers: [], mat: m, pics }; root.setEnabled(false);
    for (const [k, o] of Object.entries(g.parts)) { if (!o.n) continue; const q = mesh(o, `decor-${id}-${k}`, this.scene, m); q.parent = root; if (o.spin) { q.position.set(o.spin.x, o.spin.y, o.spin.z); r.movers.push([q, o.spin]); } else if (k !== 'view') r.storeys[Number(k.slice(1))] = q; if (k === 'view' || o.spin) q.alwaysSelectAsActiveMesh = true; if (o.glass.length) { const w = new Mesh(q.name + '-glass', this.scene), n = o.glass.length / 12, idx: number[] = []; for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); w.setVerticesData(VertexBuffer.PositionKind, new Float32Array(o.glass)); w.setIndices(idx); w.material = this.pane ??= this.clear(); w.isPickable = false; w.parent = q; } await wait(); }
    if (r.storeys[0]) await m.forceCompilationAsync(r.storeys[0]).catch(() => {});
    for (const [k, q] of this.rooms) if (this.rooms.size > 1 && k !== this.now) { q.root.dispose(false); q.mat.dispose(); for (const t of q.pics) t.dispose(); this.rooms.delete(k); }
    this.rooms.set(id, r);
  }
  private clear() { const m = new StandardMaterial('decor-pane', this.scene); m.disableLighting = true; m.emissiveColor = new Color3(0.72, 0.86, 0.92); m.alpha = 0.1; m.backFaceCulling = false; return m; }
  /** Shows the furnishing of one room, or none. */
  show(id: string, at?: { x: number; y: number; z: number }) { this.now = id; if (at) this.at = { x: at.x, y: at.y, z: at.z }; for (const [k, r] of this.rooms) if (k !== id) r.root.setEnabled(false); if (!id) return; const r = this.rooms.get(id), v = ROOM[id]?.view; env.vec('eView', ...(v ?? [0, 0, 0, 0])); if (!r) { void this.want(id); return; } r.root.position.set(this.at.x, this.at.y, this.at.z); r.root.setEnabled(true); this.sight(); }
  /** Only the storey you are on is drawn, and its neighbours where you can see them. */
  private sight() { const r = this.rooms.get(this.now), open = this.stairs || !!ROOM[this.now]?.open; r?.storeys.forEach((m, f) => m.setEnabled(f === this.level || (open && Math.abs(f - this.level) < 2))); }
  /** Keeps up with the player: storey, whether they are on the stairs, and what moves outside. */
  update(dt: number, level: number, stairs: boolean) { if (!this.now) return; if (level !== this.level || stairs !== this.stairs) { this.level = level; this.stairs = stairs; this.sight(); } this.t += dt; const r = this.rooms.get(this.now); if (r) for (const [m, s] of r.movers) { m.rotation.y = this.t * s.w; m.position.y = s.y + Math.sin(this.t * 0.4 + s.x) * s.bob; } }
}
