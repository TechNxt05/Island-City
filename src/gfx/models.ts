import { download, downloadJson } from '../core/download';
import type { Part } from './geo';
interface Rec { n: number; t: number; min: number[]; max: number[]; pivot: number[]; p: number; m: number; c: number; i: number; b?: ArrayBuffer; /** Same shape as another part, turned to face the other side. */ turn?: 1 }
let index: Record<string, Record<string, Rec>> = {}, bin: ArrayBuffer;
const extra: typeof index = {};
const cache = new Map<string, Part>();

/** Model files are stored compressed; plain ones still work. */
export async function unzip(c: ArrayBuffer): Promise<ArrayBuffer> { const m = new Uint8Array(c, 0, 2); return m[0] === 31 && m[1] === 139 ? new Response(new Blob([c]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : c; }
export async function loadModels(progress?: (f: number) => void) {
  const [j, b] = await Promise.all([downloadJson<typeof index>('models.json'), download('models.bin', progress)]); index = Object.assign(j, extra); bin = await unzip(b);
}
/** Adds a smaller model file to the main one. */
export async function loadPack(name: string) {
  const [j, b] = await Promise.all([downloadJson<typeof index>(name + '.json'), download(name + '.bin').then(unzip)]);
  for (const m of Object.values(j)) for (const r of Object.values(m)) r.b = b; Object.assign(extra, j); Object.assign(index, j);
}
export function part(name: string, key = 'body'): Part {
  const id = name + '#' + key; let p = cache.get(id); if (p) return p;
  const r = index[name]?.[key]; if (!r) throw new Error(`Unknown model part ${id}`);
  const src = r.b ?? bin, raw = new Uint16Array(src, r.p, r.n * 3), pos = new Float32Array(r.n * 3);
  for (let i = 0; i < raw.length; i++) { const k = i % 3; pos[i] = r.min[k] + (raw[i] / 65535) * (r.max[k] - r.min[k]); }
  let nor = new Int8Array(src, r.m, r.n * 3), min = r.min, max = r.max;
  if (r.turn) { nor = nor.slice(); for (let i = 0; i < pos.length; i += 3) { pos[i] *= -1; pos[i + 2] *= -1; nor[i] *= -1; nor[i + 2] *= -1; } min = [-r.max[0], r.min[1], -r.max[2]]; max = [-r.min[0], r.max[1], -r.min[2]]; }
  p = { pos, nor, col: new Uint8Array(src, r.c, r.n * 4), idx: new Uint16Array(src, r.i, r.t), min, max, pivot: r.pivot };
  // Car windows are the only pale blue-white panels; tag them so they shade as tinted glass.
  if (name.startsWith('car/')) { const c = p.col, low = r.min[1] + (r.max[1] - r.min[1]) * 0.4; for (let i = 0; i < r.n; i++) if (c[i * 4 + 2] === 255 && c[i * 4] >= 205 && c[i * 4] < c[i * 4 + 1] && pos[i * 3 + 1] > low) c[i * 4 + 3] = 254; }
  cache.set(id, p); return p;
}
export const partKeys = (name: string) => Object.keys(index[name] ?? {});
export const size = (name: string) => { const p = part(name); return p.max.map((v, i) => v - p.min[i]); };
