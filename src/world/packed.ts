import { DecorGeo, type DecorIndex, type Part } from './decorGeo';
import { ROOM } from './dresses';
import { STEP } from './decorGeo';
import { squares } from './voxels';

/** One part of a furnished room, ready for the graphics card. */
export interface Packed { pos: Float32Array<ArrayBuffer>; nor: Int8Array<ArrayBuffer>; col: Uint8Array<ArrayBuffer>; deco: Uint8Array<ArrayBuffer>; uv: Float32Array<ArrayBuffer>; idx: Uint32Array<ArrayBuffer>; glass: Float32Array<ArrayBuffer>; n: number; /** Where it takes up room: x, z and top. */ bulk: Float32Array<ArrayBuffer>; spin?: Part['spin']; min: number[]; max: number[] }
export interface Order { id: string; index: DecorIndex; bins: Map<string, ArrayBuffer>; names: string[] }

/** Builds the furnishing of a room. `names` fixes the order of its pictures. */
export function buildRoom({ id, index, bins, names }: Order): Record<string, Packed> {
  const g = new DecorGeo({ index, bins }), out: Record<string, Packed> = {}; g.used = [...names]; ROOM[id].build(g);
  const tall = Object.keys(g.parts).filter((k) => /^f\d/.test(k)).length > 1, free = (ROOM[id] as { hole?: { f: number; r: number[] } }).hole;
  for (const [k, o] of Object.entries(g.parts)) { if (!o.n) continue; const f = Number(k.slice(1)), y = f * STEP; const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], pos = new Float32Array(o.pos); for (let i = 0; i < pos.length; i++) { const a = i % 3; if (pos[i] < min[a]) min[a] = pos[i]; if (pos[i] > max[a]) max[a] = pos[i]; } out[k] = { pos, nor: new Int8Array(o.nor), col: new Uint8Array(o.col), deco: new Uint8Array(o.deco), uv: new Float32Array(o.uv), idx: new Uint32Array(o.idx), glass: new Float32Array(o.glass), n: o.n, bulk: /^f\d/.test(k) && !o.spin ? squares(pos, o.idx, (x, z) => ((tall && x < -9.3 && z < -2) || (free?.f === f && x > free.r[0] - 0.3 && x < free.r[2] + 0.3 && z > free.r[1] - 0.3 && z < free.r[3] + 0.3) ? null : y)) as Float32Array<ArrayBuffer> : new Float32Array(0), spin: o.spin, min, max }; }
  return out;
}
