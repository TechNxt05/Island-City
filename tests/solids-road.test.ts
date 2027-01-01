import { readFileSync, writeFileSync } from 'fs';
import { expect, it } from 'vitest';
import { AREAS, pack, unpack } from '../src/world/solids';
import { onRoad } from '../src/world/airfields';
import { LANDS } from '../src/lands/lands';

/* Trees and parasols give way to the causeways, so their baked shapes must not stay behind. CLEAR=1 takes them out of the files. */
it('leaves no invisible shapes on the causeways', () => {
  for (const id of ['hal', 'vey', 'syl', 'lan', 'mir', 'qad', 'mer']) {
    const file = `public/assets/solids-${id}.bin`, b = readFileSync(file), land = LANDS.find((l) => l.id === id), at = land ? { x: land.x, z: land.z } : AREAS[id], l = unpack(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), at), keep: number[] = [];
    for (let i = 0; i < l.length; i += 6) if (!onRoad(l[i], l[i + 2])) keep.push(...l.slice(i, i + 6));
    const gone = (l.length - keep.length) / 6; if (process.env.CLEAR && gone) { console.log(id, 'removed', gone, 'of', l.length / 6); writeFileSync(file, Buffer.from(pack(keep, at).buffer)); } else expect(gone, id).toBe(0);
  }
});
