"""Bakes wildlife into public/assets/animals.bin and animals.json.
Moves, and the skins of deer, fox, wolf, horse, cow and alpaca: Quaternius Ultimate Animated Animals (CC0). All other skins are our own, see shapes.py. Needs Blender's Python with scikit-image.
Usage: python tools/animals/bake.py one <kind> <folder with .glb files> <work folder>   (once per kind, several can run side by side)
       python tools/animals/bake.py pack <work folder>"""
import sys, os, re, json, struct, gzip, glob
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(1, os.path.join(HERE, '..', 'dinos'))
from shapes import BEASTS
t = open(os.path.join(HERE, '..', 'dinos', 'bake.py'), encoding='utf8').read(); exec(t[t.index('def mat(q)'):t.index('blob = bytearray()')])
FPS = 15; OUT = os.path.join(HERE, '..', '..', 'public', 'assets')
BONES = ['Back', 'Torso', 'Shoulders', 'Neck', 'Neck2', 'Neck3', 'Head', 'Tail1', 'Tail2', 'Tail3'] + [n + s for s in ('.L', '.R') for n in ('FrontUpper', 'FrontLower', 'FrontFoot', 'BackHip', 'BackKnee', 'BackHock', 'BackFoot')] + ['Ear.L', 'Ear.R', 'Snout', 'Snout2']
UP = {'Torso': 'Back', 'Shoulders': 'Torso', 'Neck': 'Shoulders', 'Neck2': 'Neck', 'Neck3': 'Neck2', 'Head': 'Neck3', 'Tail1': 'Back', 'Tail2': 'Tail1', 'Tail3': 'Tail2', 'Snout': 'Head', 'Snout2': 'Snout', 'Ear.L': 'Head', 'Ear.R': 'Head'}
for s in ('.L', '.R'): UP.update({'FrontUpper' + s: 'Torso', 'FrontLower' + s: 'FrontUpper' + s, 'FrontFoot' + s: 'FrontLower' + s, 'BackHip' + s: 'Back', 'BackKnee' + s: 'BackHip' + s, 'BackHock' + s: 'BackKnee' + s, 'BackFoot' + s: 'BackHock' + s})
SRC = {'Back': 'Back', 'Torso': 'Torso2', 'Shoulders': 'Torso3', 'Neck': 'Neck1', 'Neck2': 'Neck2', 'Neck3': 'Neck3', 'Head': 'Head', 'Tail1': 'Tail1', 'Tail2': 'Tail3', 'Tail3': 'Tail5', 'Ear.L': 'Ear1.L', 'Ear.R': 'Ear1.R', 'Snout': 'Head', 'Snout2': 'Head'}
for s in ('.L', '.R'): SRC.update({'FrontUpper' + s: 'FrontUpperLeg' + s, 'FrontLower' + s: 'FrontLowerLeg' + s, 'FrontFoot' + s: 'FF' + s, 'BackHip' + s: 'BackLeg' + s, 'BackKnee' + s: 'BackUpperLeg' + s, 'BackHock' + s: 'BackLowerLeg' + s, 'BackFoot' + s: 'FFB' + s})
def canon(n):
    """Which of our bones takes over the skin of a source bone."""
    s = n[-2:] if n[-2:] in ('.L', '.R') else ''; b = n[:-2] if s else n
    if b in ('Body', 'Back', 'BackShoulder') or b.startswith('Pole'): return 'Back'
    if b in ('Torso', 'Torso2'): return 'Torso'
    if b == 'Torso3': return 'Shoulders'
    if b.startswith('Neck'): return {'1': 'Neck', '2': 'Neck2', '3': 'Neck3'}[b[-1]]
    if b.startswith('Ear'): return 'Ear' + s
    if b.startswith('Tail'): i = int(b[4:]); return 'Tail1' if i < 3 else 'Tail2' if i < 5 else 'Tail3'
    return {'FrontShoulder': 'FrontUpper', 'FrontUpperLeg': 'FrontUpper', 'FrontLowerLeg': 'FrontLower', 'IKFrontLeg': 'FrontFoot', 'FF': 'FrontFoot', 'BackLeg': 'BackHip', 'BackUpperLeg': 'BackKnee', 'BackLowerLeg': 'BackHock', 'IKBackLeg': 'BackFoot', 'FFB': 'BackFoot'}.get(b, 'Head') + s
# kind: source of the moves, height in metres of a smoothed source skin (None: our own skin), how strongly legs, neck and spine move, speed
KINDS = {'stag': ('Stag', 2.25, 1, 1, 1), 'deer': ('Deer', 1.45, 1, 1, 1), 'fox': ('Fox', .62, 1, 1, 1), 'wolf': ('Wolf_P1', .98, 1, 1, 1), 'horse': ('Horse_qv', 2.25, 1, 1, 1), 'cow': ('Cow_26', 1.62, 1, 1, 1), 'alpaca': ('Alpaca', 1.65, 1, 1, 1),
 'elephant': ('Bull', None, .62, .22, .5), 'giraffe': ('Horse_qv', None, .72, .3, .55), 'zebra': ('Horse_qv', None, 1, 1, 1), 'lion': ('Wolf_P1', None, .9, .7, .85), 'lioness': ('Wolf_P1', None, .95, .8, .9), 'tiger': ('Wolf_P1', None, .92, .75, .85), 'rhino': ('Bull', None, .8, .5, .75), 'bear': ('Bull', None, .85, .6, .85), 'panda': ('Bull', None, .8, .6, .75), 'sheep': ('Deer', None, .85, .8, 1)}
CLIPS = {'idle': 'Idle', 'walk': 'Walk', 'run': 'Gallop', 'eat': 'Eating', 'die': 'Death'}
def q_mul(a, b): x, y, z, w = a; X, Y, Z, W = b; return np.array([w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W, w * W - x * X - y * Y - z * Z])
def q_amp(q, k): q = q if q[3] >= 0 else -q; a = np.arccos(np.clip(q[3], -1, 1)); s = np.sin(a); return np.array([0, 0, 0, 1.]) if s < 1e-6 else np.append(q[:3] / s * np.sin(a * k), np.cos(a * k))
def q_x(a): return np.array([np.sin(a / 2), 0, 0, np.cos(a / 2)])
def one(kid, folder, work):
    import skin; file, tall, legk, neckk, pace = KINDS[kid]; g = Glb(glob.glob(os.path.join(folder, file + '*.glb'))[0]); sk = g.g['skins'][0]; J = sk['joints']; name = [g.n[j]['name'] for j in J]; ibm = g.acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); anim = {a['name']: a for a in g.g['animations']}; cache = {}
    def frame(clip, t):
        over = {}
        for i, c in enumerate(anim[clip]['channels']):
            if (clip, i) not in cache: s = anim[clip]['samplers'][c['sampler']]; cache[clip, i] = (g.acc(s['input'])[:, 0], g.acc(s['output']).astype(float))
            tt, v = cache[clip, i]; i = int(np.clip(np.searchsorted(tt, t) - 1, 0, max(0, len(tt) - 2))); k = min(len(tt) - 1, i + 1); u = 0 if tt[k] == tt[i] else np.clip((t - tt[i]) / (tt[k] - tt[i]), 0, 1); x, y = v[i], v[k]
            if c['target']['path'] == 'rotation' and x @ y < 0: y = -y
            r = x + (y - x) * u; over.setdefault(c['target']['node'], {})[c['target']['path']] = r / np.linalg.norm(r) if c['target']['path'] == 'rotation' else r
        memo = {}; return over, memo, {n: g.world(j, over, memo) for n, j in zip(name, J)}
    over, memo, rest = frame('Idle', 0); src = {b: SRC[b] if SRC[b] in rest else {'Tail2': 'Tail2', 'Tail3': 'Tail3'}.get(b, 'Head') for b in BONES}
    if tall:
        # The source skin in its first resting pose.
        M = np.array([rest[n] @ ibm[i] for i, n in enumerate(name)]); P, W, C, F = [], [], [], []; base = 0; to = [BONES.index(canon(n)) for n in name]; mats = g.g['materials']
        for ni, n in enumerate(g.n):
            if 'mesh' not in n: continue
            for pr in g.g['meshes'][n['mesh']]['primitives']:
                A = pr['attributes']; p = g.acc(A['POSITION']).astype(float); w = np.zeros((len(p), len(BONES)))
                if 'JOINTS_0' in A and 'skin' in n: j = g.acc(A['JOINTS_0']).astype(int); q = g.acc(A['WEIGHTS_0']).astype(float); q /= np.maximum(q.sum(1, keepdims=True), 1e-9); T = np.einsum('vk,vkij->vij', q, M[j]); p = np.einsum('vij,vj->vi', T[:, :3, :3], p) + T[:, :3, 3]; [np.add.at(w, (np.arange(len(p)), np.array(to)[j[:, k]]), q[:, k]) for k in range(4)]
                else: T = g.world(ni, over, memo); p = p @ T[:3, :3].T + T[:3, 3]; w[:, BONES.index('Head')] = 1
                P.append(p); W.append(w); F.append(g.acc(pr['indices'])[:, 0].reshape(-1, 3) + base); C += [mats[pr['material']]['name'] if 'skin' in n else 'Antler'] * len(F[-1]); base += len(p)
        P, W, F = map(np.concatenate, (P, W, F)); s = tall / np.ptp(P[:, 1]); floor = P[:, 1].min(); fix = lambda p: (p - [0, floor, 0]) * s; bind = {b: fix(rest[src[b]][:3, 3]) for b in BONES}; mesh = skin.smoothed(kid, fix(P), W, F, C, bind)
    else: beast = BEASTS[kid](); bind = {b: np.array(beast.J[b], float) for b in BONES}; mesh = skin.carved(kid, beast, BONES)
    legr = (bind['BackHip.L'][1]) / rest['BackLeg.L'][1, 3]; R0 = {b: rest[src[b]][:3, :3] for b in BONES}; clips = {}; Q, X = [], []; gait = {}
    for cn, cf in CLIPS.items():
        a = anim[cf]; end = max(g.g['accessors'][q['input']]['max'][0] for q in a['samplers']); m = max(2, int(round(end * FPS / pace)) + 1); clips[cn] = [len(Q), m]; prev = None; fr = []
        for k in range(m):
            G = frame(cf, end * k / (m - 1))[2]; q = {}; p = {}; ph = 6.2832 * k / (m - 1)
            for b in BONES:
                d = quat(G[src[b]][:3, :3] @ np.linalg.inv(R0[b]))
                if not tall and cn != 'die':
                    leg = b.startswith(('Front', 'Back')) and b != 'Back'; key = neckk if b.startswith(('Neck', 'Head', 'Ear', 'Snout')) else legk if leg else (.6 + .4 * legk); d = q_amp(d, key)
                    if kid == 'elephant' and b.startswith('Snout'): i = 1 if b == 'Snout2' else 0; d = q_mul(q_x({'idle': .06, 'walk': .12, 'run': .2, 'eat': .22}[cn] * np.sin(ph - i * .9) + ((-.5 if i else .12) - (.75 if i else .25) * np.sin(ph / 2) ** 2 if cn == 'eat' else 0)), d)
                    if kid == 'elephant' and b.startswith('Ear'): e = (1 if b[-1] == 'L' else -1) * (.16 + .16 * np.sin(ph * 2)); d = q_mul(np.array([0, np.sin(-e / 2), 0, np.cos(e / 2)]), d)
                q[b] = d
            for b in BONES:
                if tall: p[b] = fix(G[src[b]][:3, 3])
                elif b == 'Back': p[b] = bind[b] + (G['Back'][:3, 3] - rest['Back'][:3, 3]) * legr * (1 if cn == 'die' else legk)
                else: u = UP[b]; p[b] = p[u] + mat(q[u]) @ (bind[b] - bind[u])
            fr.append((q, p))
        feet = ['FrontFoot.L', 'FrontFoot.R', 'BackFoot.L', 'BackFoot.R']; low = np.array([[p[f][1] - bind[f][1] for f in feet] for _, p in fr])
        if not tall:
            lift = -low.min(1) if cn in ('walk', 'idle', 'eat') else np.full(m, -low.min())
            if cn == 'die': lift = np.array([max(bind['Back'][1] * .0, 0)] * m); lift = np.array([-(min(p[b][1] - (bind[b][1] if 'Foot' in b else skin.girth(kid, beast, b)) for b in BONES if b not in ('Snout', 'Snout2', 'Ear.L', 'Ear.R'))) for _, p in fr])
            for (q, p), l in zip(fr, lift): [p.__setitem__(b, p[b] + [0, l, 0]) for b in p]
            low += lift[:, None]
        if cn in ('walk', 'run'):
            z = np.array([[p[f][2] for f in feet] for _, p in fr]); v = np.diff(z, axis=0) * FPS; down = (low[:-1] < low.min(0) + .22 * np.ptp(low, axis=0)) & (v < 0); gait[cn] = round(float(np.median(-v[down])), 2)
        for q, p in fr:
            A = np.array([q[b] for b in BONES])
            if prev is not None: A *= np.where((A * prev).sum(-1, keepdims=True) < 0, -1, 1)
            prev = A; Q.append(A); X.append([p[b] for b in BONES])
    np.savez(os.path.join(work, kid + '.npz'), Q=np.array(Q), X=np.array(X), rest=np.array([bind[b] for b in BONES]), meta=json.dumps({'clips': clips, 'gait': gait}), **{f'{k}{i}': a for i, lod in enumerate(mesh) for k, a in zip('pncabwf', lod)}); print(kid, 'gait', gait, 'tris', [len(l[6]) // 3 for l in mesh], 'size', np.ptp(mesh[0][0], axis=0).round(2))
    skin.photo(kid, mesh[0], os.path.join(work, kid + '.png'))
def pack(work):
    blob = bytearray()
    def put(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return o
    info = {'bones': BONES, 'parent': [-1] * len(BONES), 'fps': FPS, 'clips': {}, 'skeletons': {}, 'outfits': {}, 'gait': {}}
    for kid in KINDS:
        d = np.load(os.path.join(work, kid + '.npz')); m = json.loads(str(d['meta'])); X = d['X']; ps = 32000 / np.abs(X).max(); info['gait'][kid] = [m['gait']['walk'], m['gait']['run']]
        info['skeletons'][kid] = {'rest': d['rest'].round(4).tolist(), 'clips': m['clips'], 'quat': put((d['Q'] * 32767).round().astype('<i2')), 'pos': put((X * ps).round().astype('<i2')), 'posScale': 1 / ps, 'hips': 0}
        for i, tag in enumerate(('', '/lo')):
            v, n, c, al, bb, w, f = [d[k + str(i)] for k in 'pncabwf']; q = np.floor(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); vs = 32000 / np.abs(v).max()
            info['outfits'][kid + tag] = {'skel': kid, 'v': len(v), 't': len(f), 'scale': 1 / vs, 'pos': put((v * vs).round().astype('<i2')), 'nor': put((n * 127).round().astype('i1')), 'col': put(np.concatenate([c, al[:, None]], 1).round().astype('u1')), 'bone': put(bb.astype('u1')), 'weight': put(q.astype('u1')), 'idx': put(f.astype('<u2'))}
    b = gzip.compress(bytes(blob), 9, mtime=0); open(os.path.join(OUT, 'animals.bin'), 'wb').write(b); json.dump(info, open(os.path.join(OUT, 'animals.json'), 'w'), separators=(',', ':')); print(len(b) // 1024, 'KB', info['gait'])
if sys.argv[1] == 'one': one(*sys.argv[2:5])
else: pack(sys.argv[2])
