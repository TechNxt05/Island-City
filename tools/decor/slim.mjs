// Reduces one mesh while keeping its seams and shading. Called by bake.py.
// Usage: node slim.mjs <folder with pos.f32 att.f32 idx.u32> <target triangles> <largest error>
import fs from 'node:fs';
import path from 'node:path';
import { MeshoptSimplifier as M } from 'meshoptimizer';
const [, , dir, target, err] = process.argv, rd = (n, T) => { const b = fs.readFileSync(path.join(dir, n)); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
await M.ready; const pos = rd('pos.f32', Float32Array), att = rd('att.f32', Float32Array), idx = rd('idx.u32', Uint32Array);
const [out, e] = M.simplifyWithAttributes(idx, pos, 3, att, 5, [0.5, 0.5, 0.5, 0.6, 0.6], null, Math.min(idx.length, target * 3), +err, ['Prune']);
fs.writeFileSync(path.join(dir, 'out.u32'), Buffer.from(out.buffer, out.byteOffset, out.byteLength)); console.log(out.length / 3, e.toFixed(4));
