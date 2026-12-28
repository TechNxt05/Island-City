"""Bakes dinosaurs (Quaternius Animated Dinosaur Pack, CC0) into public/assets/dinos.bin and dinos.json.
Feet are moved by separate bones, so every bone keeps its own position as well as its rotation from the rest pose.
Usage: python tools/bake-dinos.py <folder with the .glb files>"""
import json, os, struct, sys
import numpy as np
src = sys.argv[1]; OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets'); FPS = 15
# game id: (file, body length in metres, back colour, belly colour, stripe strength)
KINDS = {'rex': ('Trex', 12, (104, 78, 52), (186, 158, 116), .5), 'raptor': ('Velociraptor', 3.4, (88, 98, 74), (178, 160, 122), .8), 'trike': ('Triceratops', 8, (112, 106, 92), (172, 156, 128), .25), 'stego': ('Stegosaurus', 8.5, (92, 104, 66), (170, 158, 112), .4), 'apato': ('Apatosaurus', 21, (98, 104, 108), (160, 156, 146), .2), 'para': ('Parasaurolophus', 9, (128, 92, 58), (206, 184, 142), .7)}
CLIPS = {'idle': 'Idle', 'walk': 'Walk', 'run': 'Run', 'attack': 'Attack', 'die': 'Death', 'jump': 'Jump'}

def mat(q): x, y, z, w = q; return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def quat(m):
    m = m / np.linalg.norm(m, axis=0); t = np.trace(m)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(m[2, 1]-m[1, 2])/s, (m[0, 2]-m[2, 0])/s, (m[1, 0]-m[0, 1])/s, s/4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i+1) % 3, (i+2) % 3; s = np.sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2; q = [0]*4; q[i] = s/4; q[j] = (m[j, i]+m[i, j])/s; q[k] = (m[k, i]+m[i, k])/s; q[3] = (m[k, j]-m[j, k])/s
    return np.array(q) / np.linalg.norm(q)
class Glb:
    def __init__(s, path):
        b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.g = json.loads(b[20:20+n]); s.bin = b[28+n:]; s.n = s.g['nodes']; s.par = {c: i for i, x in enumerate(s.n) for c in x.get('children', [])}
    def acc(s, i):
        a = s.g['accessors'][i]; v = s.g['bufferViews'][a['bufferView']]; t = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); w = np.dtype(t).itemsize * k; st = v.get('byteStride') or w
        r = np.frombuffer(s.bin, np.uint8, count=st * (a['count'] - 1) + w, offset=o); r = np.lib.stride_tricks.as_strided(r, (a['count'], w), (st, 1)).copy().view(t).reshape(a['count'], k)
        return r / np.iinfo(t).max if a.get('normalized') else r
    def world(s, i, over, memo):
        if i in memo: return memo[i]
        x, o = s.n[i], over.get(i, {}); m = np.eye(4); m[:3, :3] = mat(o.get('rotation', x.get('rotation', [0, 0, 0, 1]))) * np.array(x.get('scale', [1, 1, 1])); m[:3, 3] = o.get('translation', x.get('translation', [0, 0, 0])); m = s.world(s.par[i], over, memo) @ m if i in s.par else m; memo[i] = m; return m
blob = bytearray()
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
def noise(p): return np.sin(p[:, 0] * 2.1 + np.sin(p[:, 2] * 1.7) * 1.3) * np.sin(p[:, 2] * 2.6 + p[:, 1] * 1.9)
info = {'bones': [], 'parent': [], 'fps': FPS, 'clips': {}, 'skeletons': {}, 'outfits': {}}
for kid, (f, length, back, belly, stripe) in KINDS.items():
    g = Glb(os.path.join(src, f'dinosaurs_pack__{f}.glb')); sk = g.g['skins'][0]; J = sk['joints']; names = [g.n[j]['name'] for j in J]
    if not info['bones']: info['bones'] = names; info['parent'] = [-1] * len(names)
    order = [names.index(b) for b in info['bones']]; back_i = {o: i for i, o in enumerate(order)}; ibm = g.acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); rest = [np.linalg.inv(ibm[k]) for k in range(len(J))]
    P, N, C, B, W, I = [], [], [], [], [], []; base = 0; eye = []
    for node in g.n:
        if 'mesh' not in node or 'skin' not in node: continue
        for pr in g.g['meshes'][node['mesh']]['primitives']:
            A = pr['attributes']; p = g.acc(A['POSITION']).astype(float); n = g.acc(A['NORMAL']).astype(float); j = g.acc(A['JOINTS_0']).astype(int); w = g.acc(A['WEIGHTS_0']).astype(float); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); name = g.g['materials'][pr['material']]['name']; lum = np.mean(g.g['materials'][pr['material']]['pbrMetallicRoughness'].get('baseColorFactor', [1, 1, 1])[:3])
            P.append(p); N.append(n); B.append(np.vectorize(back_i.get)(j)); W.append(w); C.append(np.full(len(p), {'Black': -1, 'Red': -2}.get(name, lum))); I.append(g.acc(pr['indices'])[:, 0].astype(int) + base); base += len(p)
    P, N, B, W, L, I = map(np.concatenate, (P, N, B, W, C, I))
    # Work in the space of the first posed frame of the idle, where the animal stands as intended.
    def frame(clip, t):
        a = next(x for x in g.g['animations'] if x['name'].endswith('_' + clip)); over = {}
        for c in a['channels']:
            s = a['samplers'][c['sampler']]; tt = g.acc(s['input'])[:, 0]; v = g.acc(s['output']).astype(float); i = int(np.clip(np.searchsorted(tt, t) - 1, 0, max(0, len(tt) - 2))); k = min(len(tt) - 1, i + 1); u = 0 if tt[k] == tt[i] else np.clip((t - tt[i]) / (tt[k] - tt[i]), 0, 1); x, y = v[i], v[k]
            if c['target']['path'] == 'rotation' and x @ y < 0: y = -y
            r = x + (y - x) * u; over.setdefault(c['target']['node'], {})[c['target']['path']] = r / np.linalg.norm(r) if c['target']['path'] == 'rotation' else r
        memo = {}; return [g.world(j, over, memo) for j in J]
    def pose(M, X, rot=False):
        T = np.einsum('vk,vkij->vij', W, np.array([M[order[b]] @ ibm[order[b]] for b in range(len(order))])[B]); return np.einsum('vij,vj->vi', T[:, :3, :3], X) + (0 if rot else T[:, :3, 3])
    # The bind pose is stored lying down and 100 times smaller; bring it upright and to full size through the root bone.
    first_pose = frame('Idle', 0); rt = names.index('root'); up_right = first_pose[rt] @ ibm[rt]
    stand = pose(frame('Idle', 0), P); size = np.ptp(stand, axis=0); s = length / max(size[0], size[2]); floor = stand[:, 1].min(); mid = (stand[:, [0, 2]].max(0) + stand[:, [0, 2]].min(0)) / 2; head = frame('Idle', 0)[names.index('Head')][:3, 3]; fwd = head[2] - mid[1]
    fix = np.diag([s, s, s, 1.0]); 
    if fwd < 0: fix = fix @ np.diag([-1, 1, -1, 1.0])
    fix = fix @ np.array([[1, 0, 0, -mid[0]], [0, 1, 0, -floor], [0, 0, 1, -mid[1]], [0, 0, 0, 1.0]])
    bind = fix @ up_right; R = np.array([bind @ rest[o] for o in order]); v = P @ bind[:3, :3].T + bind[:3, 3]; nn = N @ bind[:3, :3].T; nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
    clips = {}; Q, X = [], []
    for cn, cf in CLIPS.items():
        a = next(x for x in g.g['animations'] if x['name'].endswith('_' + cf)); end = max(g.g['accessors'][q['input']]['max'][0] for q in a['samplers']); m = max(2, int(round(end * FPS)) + 1); clips[cn] = [len(Q), m]; prev = None
        for k in range(m):
            M = frame(cf, min(end, k / FPS)); G = np.array([fix @ M[o] for o in order]); q = np.array([quat(G[b][:3, :3] @ np.linalg.inv(R[b][:3, :3])) for b in range(len(order))])
            if prev is not None: q *= np.where((q * prev).sum(-1, keepdims=True) < 0, -1, 1)
            prev = q; Q.append(q); X.append(G[:, :3, 3])
    Q, X = np.array(Q), np.array(X); ps = 32000 / np.abs(X).max()
    # Countershading and stripes: dark back, pale belly, broken bands. Skin detail comes from here, not from textures.
    up = np.clip(nn[:, 1] * .5 + .5, 0, 1); band = np.clip(noise(v * (6 / length) * 1.6) * 1.8, -1, 1); k = np.clip(up * 1.35 - .12, 0, 1)[:, None]; col = np.array(belly) * (1 - k) + np.array(back) * k; col = col * (1 - stripe * .42 * np.clip(band, 0, 1) * k[:, 0])[:, None]; ok = L > 0; col *= np.where(ok, np.clip(.72 + L / max(L[ok].max(), 1e-6) * .45, 0, 1.2), 1)[:, None]; col[L == -1] = (18, 16, 14); col[L == -2] = (150, 62, 52)
    if (L == -2).sum() > len(L) * .3: col[L == -2] = (206, 92, 62)
    key = np.concatenate([(v * 2000 / length).round().astype(int), (nn * 20).round().astype(int), col.round().astype(int)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); I = inv.ravel()[I]; v, nn, col, bb, ww = v[first], nn[first], col[first], B[first], W[first]
    wq = np.floor(ww * 255).astype(int); wq[:, 0] += 255 - wq.sum(1); vs = 32000 / np.abs(v).max()
    info['skeletons'][kid] = {'rest': R[:, :3, 3].round(4).tolist(), 'clips': clips, 'quat': put((Q * 32767).round().astype('<i2')), 'pos': put((X * ps).round().astype('<i2')), 'posScale': 1 / ps, 'hips': 0}
    info['outfits'][kid] = {'skel': kid, 'v': len(v), 't': len(I), 'scale': 1 / vs, 'pos': put((v * vs).round().astype('<i2')), 'nor': put((nn * 127).round().astype('i1')), 'col': put(np.concatenate([np.clip(col, 0, 255), np.zeros((len(v), 1))], 1).round().astype('u1')), 'bone': put(bb.astype('u1')), 'weight': put(wq.astype('u1')), 'idx': put(I.astype('<u2'))}
    e = X[clips['idle'][0]]; print(kid, len(v), 'verts', len(I) // 3, 'tris', 'frames', len(Q), 'size', (size * s).round(1), 'turned' if fwd < 0 else '', 'head', e[info['bones'].index('Head')].round(1))
open(os.path.join(OUT, 'dinos.bin'), 'wb').write(blob); json.dump(info, open(os.path.join(OUT, 'dinos.json'), 'w'), separators=(',', ':')); print(len(blob) // 1024, 'KB')
