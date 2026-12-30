"""Packs free furniture and materials (all CC0) for the rooms into public/assets/decor*.
Furniture: Poly Haven. Materials: ambientCG. Every picture becomes one 512 pixel layer of two strips:
decor-c.webp holds colours, decor-n.jpg the surface slope in red and green and roughness in blue (or, for leaves, their outline).
Usage: python -I tools/decor/bake.py <cache folder>"""
import gzip, io, json, os, subprocess, sys, tempfile, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', '..', 'public', 'assets'); SIZE = 512
CACHE = sys.argv[1]; os.makedirs(CACHE, exist_ok=True)
# Tiling materials. The order is the layer number, see LAYERS in src/world/decor.ts.
FINISHES = ['plain', 'Marble014', 'Marble016', 'Wood027', 'Metal009', 'Carpet012']
# Furniture: most triangles kept, and how far the shape may move (share of its size).
MODELS = {'sofa_02': (2800, .01), 'modern_arm_chair_01': (3400, .01), 'coffee_table_round_01': (1800, .01), 'potted_plant_02': (7000, .06), 'vintage_grandfather_clock_01': (5000, .01),
          'marble_bust_01': (6000, .01), 'bronze_whale_statue': (3800, .01), 'fancy_picture_frame_01': (940, .01), 'fancy_picture_frame_02': (2600, .03), 'Chandelier_02': (8000, .02), 'security_camera_01': (3200, .02)}

def get(url, name):
    p = os.path.join(CACHE, name.replace('/', '_'))
    if not os.path.exists(p):
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'generic-client'}), timeout=60) as r: d = r.read()
        open(p, 'wb').write(d)
    return open(p, 'rb').read()
pic = lambda b, mode='RGB': Image.open(io.BytesIO(b)).convert(mode).resize((SIZE, SIZE), Image.LANCZOS)
colour, slope, names = [], [], []
def layer(name, c, n, rough):
    n = np.asarray(n, np.uint8); colour.append(np.asarray(c, np.uint8)[..., :3]); slope.append(np.dstack([n[..., 0], n[..., 1], np.asarray(rough, np.uint8)])); names.append(name); return len(names) - 1

def finish(name):
    if name == 'plain': return layer(name, np.full((SIZE, SIZE, 3), 255), np.full((SIZE, SIZE, 3), 128), np.full((SIZE, SIZE), 110))
    z = zipfile.ZipFile(io.BytesIO(get(f'https://ambientcg.com/get?file={name}_1K-JPG.zip', name + '.zip'))); f = lambda k: next((z.read(n) for n in z.namelist() if n.endswith(f'_{k}.jpg')), None)
    c = np.asarray(pic(f('Color')), np.float32)
    if name in ('Metal009', 'Carpet012'): g = c.mean(2, keepdims=True); c = np.repeat(np.clip(205 + (g / g.mean() - 1) * (205 if name == 'Metal009' else 60), 0, 255), 3, 2)  # tinted in the game
    if name.startswith('Wood'): g = c.mean(2, keepdims=True); c = np.clip((g + (c - g) * .68) * 1.7, 0, 255)
    if name.startswith('Marble'): return layer(name, c, np.full((SIZE, SIZE, 3), 128), np.full((SIZE, SIZE), 34))  # polished flat
    return layer(name, c, pic(f('NormalGL')), pic(f('Roughness'), 'L'))

TYPE = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def fetch(name):
    f = json.loads(get('https://api.polyhaven.com/files/' + name, name + '.files.json'))['gltf']['1k']['gltf']; j = json.loads(get(f['url'], name + '.gltf'))
    return j, {k: get(v['url'], name + '_' + k) for k, v in f['include'].items()}
def turned(n):
    m = np.eye(4)
    if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1]); m[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) @ np.diag(n.get('scale', [1, 1, 1])); m[:3, 3] = n.get('translation', [0, 0, 0]); return m
def model(name, most, err):
    j, inc = fetch(name); buf = [inc[b['uri']] for b in j['buffers']]; groups = {}
    def read(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; T, k = TYPE[a['componentType']], WIDE[a['type']]; w = np.dtype(T).itemsize * k; st = v.get('byteStride', w); o = v.get('byteOffset', 0) + a.get('byteOffset', 0); raw = np.frombuffer(buf[v['buffer']], np.uint8)
        return np.lib.stride_tricks.as_strided(raw[o:], (a['count'], w), (st, 1)).copy().view(T).reshape(a['count'], k)
    def walk(i, m):
        n = j['nodes'][i]; m = m @ turned(n)
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']:
                A = p['attributes']; P = read(A['POSITION']) @ m[:3, :3].T + m[:3, 3]; N = read(A['NORMAL']) @ np.linalg.inv(m[:3, :3]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6); g = groups.setdefault(p.get('material', 0), [[], [], [], [], 0]); g[0].append(P); g[1].append(N); g[2].append(read(A['TEXCOORD_0'])); g[3].append(read(p['indices']).ravel().astype(np.uint32) + g[4]); g[4] += len(P)
        for c in n.get('children', []): walk(c, m)
    for r in j['scenes'][j.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    total = sum(sum(len(i) for i in g[3]) for g in groups.values()) / 3; out = []
    for mi, (P, N, U, I, _) in groups.items():
        if j['materials'][mi].get('alphaMode') == 'BLEND': continue  # panes of glass
        P, N, U, I = np.vstack(P).astype(np.float32), np.vstack(N).astype(np.float32), np.vstack(U).astype(np.float32), np.concatenate(I); mt = j['materials'][mi]; q = mt.get('pbrMetallicRoughness', {}); tex = lambda t: inc[j['images'][j['textures'][t['index']]['source']]['uri']] if t else None
        with tempfile.TemporaryDirectory() as d:
            P.tofile(d + '/pos.f32'); np.hstack([N, U]).astype(np.float32).tofile(d + '/att.f32'); I.tofile(d + '/idx.u32'); said = subprocess.run(['node', os.path.join(HERE, 'slim.mjs'), d, str(max(60, int(most * len(I) / 3 / total))), str(err)], capture_output=True, text=True, check=True).stdout.strip(); I = np.fromfile(d + '/out.u32', np.uint32)
        use, I = np.unique(I, return_inverse=True); P, N, U = P[use], N[use], U[use]; arm = np.asarray(pic(tex(q.get('metallicRoughnessTexture'))), np.uint8) if q.get('metallicRoughnessTexture') else np.dstack([np.full((SIZE, SIZE), v, np.uint8) for v in (255, int(255 * q.get('roughnessFactor', 1)), int(255 * q.get('metallicFactor', 0)))])
        c = pic(tex(q.get('baseColorTexture')), 'RGBA') if q.get('baseColorTexture') else Image.new('RGBA', (SIZE, SIZE), tuple(int(255 * v ** (1 / 2.2)) for v in q.get('baseColorFactor', [1, 1, 1, 1])[:3]) + (255,)); nm = pic(tex(mt.get('normalTexture'))) if mt.get('normalTexture') else np.full((SIZE, SIZE, 3), 128)
        x, y = (np.mod(U, 1) * (SIZE - 1)).astype(int).T; bulb = 'bulb' in mt['name']; cut = mt.get('alphaMode') == 'MASK'; L = 0 if bulb else layer(name + ':' + mt['name'], c, nm, np.asarray(c)[..., 3] if cut else arm[..., 1]); K = 1 if bulb else 2 if cut else 0; out.append((P, N, U, I, L, arm[y, x, 2], np.where(np.asarray(c)[y, x, :3].min(1) > 205, 1, K) if name.startswith('Chandelier') else np.full(len(P), K))); print(f"  {name}:{mt['name']} layer {L} {mt.get('alphaMode', 'OPAQUE')} -> {said}, uv {U.min(0).round(2)} {U.max(0).round(2)}")
    base = np.cumsum([0] + [len(o[0]) for o in out]); return [np.concatenate([o[k] for o in out]) for k in (0, 1, 2)] + [np.concatenate([o[3] + b for o, b in zip(out, base)]), np.concatenate([np.full(len(o[0]), o[4], np.uint8) for o in out]), np.concatenate([o[5] for o in out]), np.concatenate([o[6] for o in out]).astype(np.uint8)]

with ThreadPoolExecutor(8) as ex: list(ex.map(fetch, MODELS)); list(ex.map(lambda n: n == 'plain' or get(f'https://ambientcg.com/get?file={n}_1K-JPG.zip', n + '.zip'), FINISHES))
for f in FINISHES: finish(f)
blob, index = bytearray(), {}
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
for name, (most, err) in MODELS.items():
    P, N, U, I, L, M, G = model(name, most, err); lo, hi, ul, uh = P.min(0), P.max(0), U.min(0), U.max(0); assert len(P) < 65536
    index[name] = {'n': len(P), 't': len(I), 'min': lo.round(4).tolist(), 'max': hi.round(4).tolist(), 'uv': [*ul.round(5).tolist(), *uh.round(5).tolist()], 'p': put(((P - lo) / np.maximum(hi - lo, 1e-6) * 65535).round().astype(np.uint16)), 'm': put((N * 127).round().astype(np.int8)), 'u': put(((U - ul) / np.maximum(uh - ul, 1e-6) * 65535).round().astype(np.uint16)), 'l': put(L), 'k': put(M), 'g': put(G), 'i': put(I.astype(np.uint16))}
    print(name, len(I) // 3, 'triangles, size', (hi - lo).round(2))
w = lambda n: os.path.join(OUT, n)
json.dump({'layers': names, 'size': SIZE, 'models': index}, open(w('decor.json'), 'w'), separators=(',', ':')); open(w('decor.bin'), 'wb').write(gzip.compress(bytes(blob), 9, mtime=0))
Image.fromarray(np.vstack(colour)).save(w('decor-c.webp'), quality=84, method=6); Image.fromarray(np.vstack(slope)).save(w('decor-n.jpg'), quality=78, subsampling=0)
for n in ('decor.json', 'decor.bin', 'decor-c.webp', 'decor-n.jpg'): print(n, os.path.getsize(w(n)) // 1024, 'KB')
print(len(names), 'layers')
