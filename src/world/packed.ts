import { DecorGeo, type DecorIndex, type Part } from './decorGeo';
import { ROOM } from './dresses';

/** One part of a furnished room, ready for the graphics card. */
export interface Packed { pos: Float32Array<ArrayBuffer>; nor: Int8Array<ArrayBuffer>; col: Uint8Array<ArrayBuffer>; deco: Uint8Array<ArrayBuffer>; uv: Float32Array<ArrayBuffer>; idx: Uint32Array<ArrayBuffer>; glass: Float32Array<ArrayBuffer>; n: number; spin?: Part['spin']; min: number[]; max: number[] }
export interface Order { id: string; index: DecorIndex; bins: Map<string, ArrayBuffer>; names: string[] }

/** Builds the furnishing of a room. `names` fixes the order of its pictures. */
export function buildRoom({ id, index, bins, names }: Order): Record<string, Packed> {
  const g = new DecorGeo({ index, bins }), out: Record<string, Packed> = {}; g.used = [...names]; ROOM[id].build(g);
  for (const [k, o] of Object.entries(g.parts)) { if (!o.n) continue; const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], pos = new Float32Array(o.pos); for (let i = 0; i < pos.length; i++) { const a = i % 3; if (pos[i] < min[a]) min[a] = pos[i]; if (pos[i] > max[a]) max[a] = pos[i]; } out[k] = { pos, nor: new Int8Array(o.nor), col: new Uint8Array(o.col), deco: new Uint8Array(o.deco), uv: new Float32Array(o.uv), idx: new Uint32Array(o.idx), glass: new Float32Array(o.glass), n: o.n, spin: o.spin, min, max }; }
  return out;
}
