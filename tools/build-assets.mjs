// Bakes the CC0 model packs into one compact file with vertex colours.
// Usage: node tools/build-assets.mjs <folder holding car/ com/ ind/ sub/ water/ nature/ racing/ chars/>
// Vertex colour alpha carries a flag: 255 plain, 254 window glass, 253 paintable surface.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const packs = process.argv[2];
if (!packs) throw new Error('Pass the folder that holds the unpacked packs');
const DIR = {
  car: 'car/Models/GLB format', com: 'com/Models/GLB format', ind: 'ind/Models/GLB format', sub: 'sub/Models/GLB format',
  water: 'water/Models/GLB format', nature: 'nature/Models/GLTF format', racing: 'racing/Models/glTF format',
};
const L = (s) => s.trim().split(/\s+/);
const WANT = {
  car: L('ambulance box cone delivery firetruck garbage-truck hatchback-sports police race race-future sedan sedan-sports suv suv-luxury taxi tractor truck truck-flat van'),
  com: L('building-a building-b building-c building-d building-e building-f building-g building-h building-i building-j building-k building-l building-m building-n building-skyscraper-a building-skyscraper-b building-skyscraper-c building-skyscraper-d building-skyscraper-e detail-parasol-a detail-parasol-b low-detail-building-a low-detail-building-b low-detail-building-c low-detail-building-d low-detail-building-n low-detail-building-wide-a low-detail-building-wide-b'),
  ind: L('building-a building-b building-c building-d building-e building-f building-g building-h building-l building-m building-n building-p building-q building-r building-s building-t chimney-large chimney-medium detail-tank-large shipping-container-a shipping-container-b shipping-container-c water-tower windmill'),
  sub: L('building-type-a building-type-b building-type-c building-type-d building-type-e building-type-f building-type-g building-type-h building-type-i building-type-j building-type-k building-type-l building-type-m building-type-n building-type-o building-type-p building-type-q building-type-r building-type-s building-type-t building-type-u fence planter'),
  water: L('boat-fan boat-fishing-small boat-house-a boat-house-d boat-row-small boat-sail-a boat-sail-b boat-speed-a boat-speed-d boat-speed-e boat-speed-g boat-speed-i boat-speed-j boat-tow-a boat-tug-a buoy buoy-flag cargo-container-a cargo-pile-a ramp ramp-wide ship-cargo-a ship-cargo-b ship-large ship-ocean-liner-small ship-small-ghost gate'),
  nature: L('tree_default tree_oak tree_oak_dark tree_detailed tree_fat tree_palm tree_palmBend tree_palmTall tree_palmDetailedTall tree_pineRoundA tree_pineRoundC tree_pineTallA tree_pineTallB tree_pineTallC tree_pineDefaultA tree_simple rock_largeA rock_largeB rock_largeC rock_largeD rock_smallA rock_smallC rock_tallA rock_tallB rock_tallD plant_bush plant_bushDetailed plant_bushLarge flower_redA flower_yellowA flower_purpleA grass grass_large campfire_logs tent_detailedOpen tent_smallOpen tent_detailedClosed log_stackLarge log_large sign statue_obelisk statue_columnDamaged statue_ring statue_head stump_round canoe crops_cornStageC crops_wheatStageB fence_simple mushroom_redGroup'),
  racing: L('grandStand grandStandCovered pitsGarage pitsOffice overheadRoundColored overhead barrierRed barrierWhite barrierWall billboard flagCheckers flagRed tentLong pylon radarEquipment'),
};

const COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const srgb = (c) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));

function load(file) {
  const raw = fs.readFileSync(file);
  if (file.endsWith('.glb')) {
    const n = raw.readUInt32LE(12);
    return { json: JSON.parse(raw.subarray(20, 20 + n).toString()), bin: raw.subarray(28 + n) };
  }
  const json = JSON.parse(raw.toString());
  return { json, bin: fs.readFileSync(path.join(path.dirname(file), decodeURIComponent(json.buffers[0].uri))) };
}
function read({ json, bin }, idx) {
  const a = json.accessors[idx], v = json.bufferViews[a.bufferView];
  const [T, size] = COMP[a.componentType], n = NUM[a.type], stride = v.byteStride || n * size;
  const out = new Float64Array(a.count * n), dv = new DataView(bin.buffer, bin.byteOffset);
  const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
  const norm = a.normalized ? 1 / (2 ** (8 * size - (T.name.startsWith('U') ? 0 : 1)) - 1) : 1;
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = dv[get]((v.byteOffset || 0) + (a.byteOffset || 0) + i * stride + k * size, true) * norm;
  return out;
}
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function local(n) {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [a, b, c] = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, t[0], t[1], t[2], 1];
}

function flagFor(pack, [r, g, b]) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (pack === 'com' || pack === 'sub' || pack === 'ind') {
    if (b > 150 && b - r > 45) return 254;
    if (mn > 185 && mx - mn < 36) return 253;
  }
  return 255;
}

const index = {}, chunks = [];
let offset = 0;
function push(buf) { const b = Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength); chunks.push(b); const o = offset; offset += b.length; const pad = (4 - (offset % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; } return o; }

for (const [pack, names] of Object.entries(WANT)) {
  const dir = path.join(packs, DIR[pack]);
  const pal = path.join(dir, 'Textures/colormap.png');
  const png = fs.existsSync(pal) ? PNG.sync.read(fs.readFileSync(pal)) : null;
  for (const name of names) {
    const file = ['.glb', '.gltf'].map((e) => path.join(dir, name + e)).find((f) => fs.existsSync(f));
    if (!file) { console.warn('missing', pack, name); continue; }
    const g = load(file), { json } = g, parts = {};
    const visit = (i, parent) => {
      const n = json.nodes[i], m = mul(parent, local(n));
      if (n.mesh != null) {
        const wheel = pack === 'car' && /^wheel/.test(n.name || '');
        const key = wheel ? n.name : 'body';
        const part = (parts[key] ??= { pivot: wheel ? [m[12], m[13], m[14]] : [0, 0, 0], v: [], i: [], map: new Map() });
        for (const pr of json.meshes[n.mesh].primitives) {
          const P = read(g, pr.attributes.POSITION), N = read(g, pr.attributes.NORMAL);
          const mat = json.materials?.[pr.material] ?? {}, pbr = mat.pbrMetallicRoughness ?? {};
          const U = pbr.baseColorTexture && png && pr.attributes.TEXCOORD_0 != null ? read(g, pr.attributes.TEXCOORD_0) : null;
          const base = (pbr.baseColorFactor || [1, 1, 1, 1]).slice(0, 3).map(srgb);
          if (pack === 'nature') { // calmer, more natural greens and browns than the stock kit
            const [r, g2, b] = base;
            if (/statue/.test(name)) base.splice(0, 3, 178, 174, 166);
            else if (g2 > r && b > r) base.splice(0, 3, g2 * 0.4, g2 * 0.7, g2 * 0.3);
            else if (/tree|log|stump|fence|sign|camp|canoe/.test(name) && r > b + 40) base.splice(0, 3, r * 0.58, g2 * 0.56, b * 0.55);
          }
          const I = pr.indices != null ? read(g, pr.indices) : Float64Array.from({ length: P.length / 3 }, (_, k) => k);
          const remap = [];
          for (let k = 0; k < P.length / 3; k++) {
            const [x, y, z] = [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]], [a, b, c] = [N[k * 3], N[k * 3 + 1], N[k * 3 + 2]];
            const pos = [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r] - part.pivot[r]);
            let nor = [0, 1, 2].map((r) => m[r] * a + m[4 + r] * b + m[8 + r] * c);
            const len = Math.hypot(...nor) || 1; nor = nor.map((q) => q / len);
            let col = base;
            if (U) {
              const px = Math.min(png.width - 1, Math.floor((((U[k * 2] % 1) + 1) % 1) * png.width)), py = Math.min(png.height - 1, Math.floor((((U[k * 2 + 1] % 1) + 1) % 1) * png.height));
              const o = (py * png.width + px) * 4; col = [png.data[o], png.data[o + 1], png.data[o + 2]];
            }
            const vert = [...pos, ...nor, ...col, flagFor(pack, col)];
            const id = pos.map((q) => q.toFixed(4)).join() + nor.map((q) => q.toFixed(2)).join() + col.join();
            let at = part.map.get(id);
            if (at == null) { at = part.v.length; part.v.push(vert); part.map.set(id, at); }
            remap.push(at);
          }
          const flip = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]) < 0;
          for (let k = 0; k < I.length; k += 3) {
            const t = [remap[I[k]], remap[I[k + 1]], remap[I[k + 2]]];
            if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
            part.i.push(...(flip ? [t[0], t[2], t[1]] : t));
          }
        }
      }
      for (const c of n.children || []) visit(c, m);
    };
    for (const r of json.scenes[json.scene || 0].nodes) visit(r, ID);

    if (pack === 'car') { // the most common saturated body colour is the paint
      const bins = new Map(), hue = ([r, g2, b]) => { const mx = Math.max(r, g2, b), mn = Math.min(r, g2, b), d = mx - mn; if (d < 70) return -1; const h = mx === r ? ((g2 - b) / d + 6) % 6 : mx === g2 ? (b - r) / d + 2 : (r - g2) / d + 4; return Math.round(h * 2) % 12; };
      for (const v of parts.body.v) { const h = hue(v.slice(6, 9)); if (h >= 0) bins.set(h, (bins.get(h) || 0) + 1); }
      const top = [...bins].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (top != null) for (const v of parts.body.v) { const h = hue(v.slice(6, 9)), d = Math.abs(h - top); if (h >= 0 && Math.min(d, 12 - d) <= 1) v[9] = 253; }
    }

    const entry = {};
    for (const [key, p] of Object.entries(parts)) {
      const mn = [0, 1, 2].map((k) => Math.min(...p.v.map((v) => v[k]))), mx = [0, 1, 2].map((k) => Math.max(...p.v.map((v) => v[k])));
      const pos = new Uint16Array(p.v.length * 3), nor = new Int8Array(p.v.length * 3), col = new Uint8Array(p.v.length * 4);
      p.v.forEach((v, i) => { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = Math.round(((v[k] - mn[k]) / (mx[k] - mn[k] || 1)) * 65535); nor[i * 3 + k] = Math.round(v[3 + k] * 127); } for (let k = 0; k < 4; k++) col[i * 4 + k] = v[6 + k]; });
      const r5 = (q) => +q.toFixed(5);
      entry[key] = { n: p.v.length, t: p.i.length, min: mn.map(r5), max: mx.map(r5), pivot: p.pivot.map(r5), p: push(pos), m: push(nor), c: push(col), i: push(new Uint16Array(p.i)) };
    }
    index[`${pack}/${name}`] = entry;
  }
}
const out = path.resolve('public/assets');
fs.writeFileSync(path.join(out, 'models.bin'), Buffer.concat(chunks));
fs.writeFileSync(path.join(out, 'models.json'), JSON.stringify(index));

const cd = path.join(packs, 'chars/Models/GLB format'), co = path.join(out, 'chars');
fs.mkdirSync(path.join(co, 'Textures'), { recursive: true });
for (const c of L('male-a male-b male-c male-d male-e male-f female-a female-b female-c female-d female-e female-f worker')) fs.copyFileSync(path.join(cd, `character-${c}.glb`), path.join(co, `${c}.glb`));
fs.copyFileSync(path.join(cd, 'Textures/colormap.png'), path.join(co, 'Textures/colormap.png'));
console.log(Object.keys(index).length, 'models,', (offset / 1e6).toFixed(2), 'MB');
