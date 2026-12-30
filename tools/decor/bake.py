"""Packs free furniture and materials (all CC0) for the rooms into public/assets/decor/.
Furniture: Poly Haven. Materials: ambientCG and Poly Haven. Every material and every piece of furniture is a file of its own,
so a room downloads only what it shows. <name>-c.webp holds colours, <name>-n.jpg the surface slope in red and green and
roughness in blue (or, for leaves, their outline), <name>.bin the shape. index.json lists everything.
Usage: python -I tools/decor/bake.py <cache folder>"""
import gzip, io, json, os, subprocess, sys, tempfile, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', '..', 'public', 'assets', 'decor'); SIZE = 512
CACHE = sys.argv[1]; os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
# Tiling materials: name in the game, source, and how it is treated. 'grey' is coloured in the game, 'polish' is a flat shining stone, a number brightens.
FINISHES = {'cream': ('Marble014', 'polish'), 'black': ('Marble016', 'polish'), 'white': ('Marble021', 'polish'), 'cloud': ('Marble012', 'polish'), 'onyx': ('Onyx011', 'polish'), 'lagoon': ('Onyx006', 'polish'), 'smoke': ('Onyx013', 'polish'), 'travertine': ('Travertine009', 'polish'),
            'walnut': ('Wood027', 1.7), 'oak': ('Wood021', 1), 'teak': ('Wood026', 1.15), 'parquet': ('herringbone_parquet', 1), 'inlay': ('WoodFloor070', 1.25), 'rustic': ('WoodFloor043', 1.1), 'timber': ('Planks037A', 1.2), 'planks': ('WoodFloor062', 1),
            'metal': ('Metal009', 'grey'), 'carpet': ('Carpet012', 'grey'), 'velvet': ('Fabric023', 'grey'), 'linen': ('Fabric030', 'grey'), 'leather': ('Leather030', 'grey'), 'quilt': ('Leather034C', 'grey'), 'satin': ('crepe_satin', 'grey'), 'plaid': ('curly_teddy_checkered', 1), 'fur': ('curly_teddy_natural', 1.1),
            'stone': ('castle_wall_slates', 1.1), 'slate': ('Rock058', 1.2), 'moss': ('Rock063', 1), 'bamboo': ('Bamboo001C', 1.1), 'wicker': ('Wicker008A', 1), 'weave': ('bamboo_wall_02', 1.15), 'concrete': ('Concrete034', 1), 'terrazzo': ('Terrazzo018', 'polish'), 'tiles': ('Tiles107', 1), 'mosaic': ('Tiles138', 'grey'), 'plaster': ('Wallpaper001A', 'grey'), 'carbon': ('Fabric004', 'grey'), 'circuit': ('Chip001', 1.2), 'damask': (None, 'damask')}
# Furniture: most triangles kept, and how far the shape may move (share of its size).
MODELS = {'sofa_02': (2800, .01), 'modern_arm_chair_01': (3400, .01), 'coffee_table_round_01': (1800, .01), 'potted_plant_02': (7000, .06), 'vintage_grandfather_clock_01': (5000, .01),
          'marble_bust_01': (6000, .01), 'bronze_whale_statue': (3800, .01), 'fancy_picture_frame_01': (940, .01), 'fancy_picture_frame_02': (2600, .03), 'Chandelier_02': (8000, .02), 'security_camera_01': (3200, .02),
          'Sofa_01': (4100, .01), 'ArmChair_01': (4200, .01), 'sofa_03': (6000, .01), 'mid_century_lounge_chair': (4500, .01), 'GreenChair_01': (3200, .01), 'gallinera_chair': (3600, .02), 'GothicBed_01': (8000, .02), 'ClassicConsole_01': (4000, .01), 'GothicCabinet_01': (4500, .02), 'chinese_cabinet': (5000, .02), 'chinese_screen_panels': (784, .01), 'chinese_sofa': (704, .01), 'chinese_tea_table': (2508, .01), 'chinese_armchair': (2675, .01),
          'Chandelier_03': (9000, .03), 'chinese_chandelier': (5000, .02), 'lantern_chandelier_01': (4500, .02), 'modern_ceiling_lamp_01': (2200, .02), 'ornate_mirror_01': (4000, .02), 'brass_vase_01': (3000, .01), 'antique_ceramic_vase_01': (2500, .01), 'ceramic_vase_01': (1800, .01), 'horse_statue_01': (6000, .01), 'lion_head': (5500, .02), 'bull_head': (5000, .02), 'bronze_ray_statue': (1844, .01), 'bronze_shark_statue': (4500, .01), 'lambis_shell': (4000, .02), 'carved_wooden_elephant': (2700, .01), 'concrete_cat_statue': (3500, .02),
          'modern_coffee_table_01': (2600, .01), 'gothic_coffee_table': (4500, .02), 'industrial_coffee_table': (2500, .03), 'modern_wooden_cabinet': (4000, .03), 'treasure_chest': (6000, .03), 'chess_set': (9000, .05), 'brass_candleholders': (6000, .04), 'potted_plant_01': (8000, .08), 'potted_plant_04': (3500, .04), 'throw_pillows_01': (2400, .02), 'Ottoman_01': (2400, .01), 'kite_shield': (2500, .02), 'tea_set_01': (6000, .04), 'mantel_clock_01': (4500, .02), 'round_wooden_table_01': (3000, .01), 'side_table_tall_01': (2400, .01)}

def get(url, name):
    p = os.path.join(CACHE, name.replace('/', '_'))
    if not os.path.exists(p):
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'generic-client'}), timeout=60) as r: d = r.read()
        open(p, 'wb').write(d)
    return open(p, 'rb').read()
pic = lambda b, mode='RGB': Image.open(io.BytesIO(b)).convert(mode).resize((SIZE, SIZE), Image.LANCZOS)
layers = {}
def layer(name, c, n, rough):
    n = np.asarray(n, np.uint8); c = np.asarray(c, np.uint8)[..., :3]; safe = name.replace(':', '.'); Image.fromarray(c).save(os.path.join(OUT, safe + '-c.webp'), quality=82, method=6); Image.fromarray(np.dstack([n[..., 0], n[..., 1], np.asarray(rough, np.uint8)])).save(os.path.join(OUT, safe + '-n.jpg'), quality=78, subsampling=0); layers[safe] = c.reshape(-1, 3).mean(0).round().astype(int).tolist(); return safe
FLAT = np.full((SIZE, SIZE, 3), 128)

def damask():
    """Woven wallpaper with a mirrored flower pattern, drawn here."""
    y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE
    def flower(cx, cy):
        u, v = np.abs((x - cx + .5) % 1 - .5) * 2, ((y - cy + .5) % 1 - .5) * 2; r, a = np.hypot(u, v), np.arctan2(u, -v); m = np.zeros_like(u, bool)
        m |= r < .10 + .16 * np.abs(np.cos(a * 2.5)) ** .7; m &= ~((r > .085) & (r < .11)); m |= (r > .30) & (r < .33 + .15 * np.abs(np.sin(a * 4)) ** 2) & (np.abs(v) < .42)
        for px, py, s, t in ((.17, .43, .13, .5), (.30, .27, .11, 1.1), (.13, -.45, .12, -.4), (.33, -.22, .10, -1.0)): p, q = (u - px) * np.cos(t) + (v - py) * np.sin(t), -(u - px) * np.sin(t) + (v - py) * np.cos(t); m |= (p / (s * .42)) ** 2 + (q / s) ** 2 < 1; m &= ~((np.abs(p) < .007) & (np.abs(q) < s * .7))
        return m | ((u < .018) & (np.abs(v) < .55))
    m = np.asarray(Image.fromarray(((flower(.5, .25) | flower(0, .75)) * 255).astype(np.uint8)), np.float32) / 255; w = np.sin(y * SIZE * 1.57) * 4; return np.repeat((np.where(m > .5, 226, 176) + w)[..., None], 3, 2), np.where(m > .5, 70, 150)
def finish(name):
    src, how = FINISHES[name]
    if how == 'damask': c, r = damask(); return layer(name, c, FLAT, r)
    if src[0].isupper():
        z = zipfile.ZipFile(io.BytesIO(get(f'https://ambientcg.com/get?file={src}_1K-JPG.zip', src + '.zip'))); f = lambda k: next((z.read(n) for n in z.namelist() if n.endswith(f'_{k}.jpg')), None); d, n, r = f('Color'), f('NormalGL'), f('Roughness')
    else:
        j = json.loads(get('https://api.polyhaven.com/files/' + src, src + '.files.json')); k = next(q for q in ('Diffuse', 'diff', 'col_01', 'col_1', 'Color') if q in j) if any(q in j for q in ('Diffuse', 'diff', 'col_01', 'col_1', 'Color')) else next(q for q in j if q.lower().startswith(('col', 'diff'))); u = lambda q, t: get(j[q]['1k']['jpg']['url'], f'{src}_{t}.jpg'); d, n, r = u(k, 'd'), u('nor_gl', 'n'), u('Rough', 'r')
    c = np.asarray(pic(d), np.float32); g = c.mean(2, keepdims=True); r = np.asarray(pic(r, 'L'), np.float32) if r else np.full((SIZE, SIZE), 140)
    if how == 'grey': c = np.repeat(np.clip(205 + (g / max(g.mean(), 1) - 1) * (60 if name == 'carpet' else 150), 0, 255), 3, 2)
    elif how != 'polish': c = np.clip((g + (c - g) * (.68 if name == 'walnut' else 1)) * how, 0, 255)
    r = np.clip(r, 100, 255) # no wet-looking patches
    return layer(name, c, FLAT, np.full((SIZE, SIZE), 34)) if how == 'polish' else layer(name, c, pic(n), r)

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
        if j['materials'][mi].get('alphaMode') == 'BLEND' or 'glass' in j['materials'][mi]['name'].lower(): continue  # panes of glass
        P, N, U, I = np.vstack(P).astype(np.float32), np.vstack(N).astype(np.float32), np.vstack(U).astype(np.float32), np.concatenate(I); mt = j['materials'][mi]; q = mt.get('pbrMetallicRoughness', {}); tex = lambda t: inc[j['images'][j['textures'][t['index']]['source']]['uri']] if t else None
        with tempfile.TemporaryDirectory() as d:
            P.tofile(d + '/pos.f32'); np.hstack([N, U]).astype(np.float32).tofile(d + '/att.f32'); I.tofile(d + '/idx.u32'); said = subprocess.run(['node', os.path.join(HERE, 'slim.mjs'), d, str(max(60, int(most * len(I) / 3 / total))), str(err)], capture_output=True, text=True, check=True).stdout.strip(); I = np.fromfile(d + '/out.u32', np.uint32)
        use, I = np.unique(I, return_inverse=True); P, N, U = P[use], N[use], U[use]; arm = np.asarray(pic(tex(q.get('metallicRoughnessTexture'))), np.uint8) if q.get('metallicRoughnessTexture') else np.dstack([np.full((SIZE, SIZE), v, np.uint8) for v in (255, int(255 * q.get('roughnessFactor', 1)), int(255 * q.get('metallicFactor', 0)))])
        c = pic(tex(q.get('baseColorTexture')), 'RGBA') if q.get('baseColorTexture') else Image.new('RGBA', (SIZE, SIZE), tuple(int(255 * v ** (1 / 2.2)) for v in q.get('baseColorFactor', [1, 1, 1, 1])[:3]) + (255,)); nm = pic(tex(mt.get('normalTexture'))) if mt.get('normalTexture') else np.full((SIZE, SIZE, 3), 128)
        x, y = (np.mod(U, 1) * (SIZE - 1)).astype(int).T; bulb = 'bulb' in mt['name']; cut = mt.get('alphaMode') == 'MASK'; L = '' if bulb else layer(name + ':' + mt['name'], c, nm, np.asarray(c)[..., 3] if cut else arm[..., 1]); K = 1 if bulb else 2 if cut else 0; out.append((P, N, U, I, L, arm[y, x, 2], np.where(np.asarray(c)[y, x, :3].min(1) > 205, 1, K) if name.startswith('Chandelier') else np.full(len(P), K))); print(f"  {L or 'bulb'} {mt.get('alphaMode', 'OPAQUE')} -> {said}, uv {U.min(0).round(2)} {U.max(0).round(2)}")
    base = np.cumsum([0] + [len(o[0]) for o in out]); return [np.concatenate([o[k] for o in out]) for k in (0, 1, 2)] + [np.concatenate([o[3] + b for o, b in zip(out, base)]), [(o[4], len(o[0])) for o in out], np.concatenate([o[5] for o in out]), np.concatenate([o[6] for o in out]).astype(np.uint8)]

def pack(name):
    most, err = MODELS[name]; P, N, U, I, L, M, G = model(name, most, err); blob = bytearray(); lo, hi, ul, uh = P.min(0), P.max(0), U.min(0), U.max(0); assert len(P) < 65536
    def put(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return o
    used = [n for n, _ in L if n]; l = np.concatenate([np.full(k, used.index(n) if n else 255, np.uint8) for n, k in L]); r = {'n': len(P), 't': len(I), 'layers': used, 'min': lo.round(4).tolist(), 'max': hi.round(4).tolist(), 'uv': [*ul.round(5).tolist(), *uh.round(5).tolist()], 'p': put(((P - lo) / np.maximum(hi - lo, 1e-6) * 65535).round().astype(np.uint16)), 'm': put((N * 127).round().astype(np.int8)), 'u': put(((U - ul) / np.maximum(uh - ul, 1e-6) * 65535).round().astype(np.uint16)), 'l': put(l), 'k': put(M), 'g': put(G), 'i': put(I.astype(np.uint16))}
    open(os.path.join(OUT, name + '.bin'), 'wb').write(gzip.compress(bytes(blob), 9, mtime=0)); print(name, len(I) // 3, 'triangles, size', (hi - lo).round(2), flush=True); return r

if __name__ == '__main__':
    def safe(f):
        def g(n):
            try: return f(n)
            except Exception as e: print('FAILED', n, repr(e)[:200], flush=True)
        return g
    with ThreadPoolExecutor(6) as ex: list(ex.map(safe(finish), FINISHES)); recs = dict(zip(MODELS, ex.map(safe(pack), MODELS)))
    layers.pop('', None); json.dump({'size': SIZE, 'layers': dict(sorted(layers.items())), 'models': {k: v for k, v in recs.items() if v}}, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':')); print(len(layers), 'layers,', sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1024, 'KB in all')
