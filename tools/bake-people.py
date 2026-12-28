"""Bakes people (Quaternius Ultimate Modular Men/Women, CC0) with moves from his Universal Animation Library (CC0).
Output: public/assets/people.bin and people.json, read by src/entities/rig.ts.
Every bone is stored as its rotation away from the rest pose, so the game can blend, mask and aim freely.
Usage: python tools/bake-people.py <folder with the .glb files> <animation library .glb>"""
import json, os, struct, sys
import numpy as np

src, lib = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets')
BONES = ['Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'Shoulder.L', 'UpperArm.L', 'LowerArm.L', 'Hand.L', 'Shoulder.R', 'UpperArm.R', 'LowerArm.R', 'Hand.R', 'UpperLeg.L', 'LowerLeg.L', 'Foot.L', 'UpperLeg.R', 'LowerLeg.R', 'Foot.R']
MAP = dict(zip(BONES, ['DEF-hips', 'DEF-spine.001', 'DEF-spine.002', 'DEF-spine.003', 'DEF-neck', 'DEF-head', 'DEF-shoulder.L', 'DEF-upper_arm.L', 'DEF-forearm.L', 'DEF-hand.L', 'DEF-shoulder.R', 'DEF-upper_arm.R', 'DEF-forearm.R', 'DEF-hand.R', 'DEF-thigh.L', 'DEF-shin.L', 'DEF-foot.L', 'DEF-thigh.R', 'DEF-shin.R', 'DEF-foot.R']))
AIM = {'Hips': 'Abdomen', 'Abdomen': 'Torso', 'Torso': 'Chest', 'Chest': 'Neck', 'Neck': 'Head', 'UpperArm.L': 'LowerArm.L', 'LowerArm.L': 'Hand.L', 'UpperArm.R': 'LowerArm.R', 'LowerArm.R': 'Hand.R', 'UpperLeg.L': 'LowerLeg.L', 'LowerLeg.L': 'Foot.L', 'UpperLeg.R': 'LowerLeg.R', 'LowerLeg.R': 'Foot.R'}
CLIPS = {'idle': 'Idle_Loop', 'talk': 'Idle_Talking_Loop', 'walk': 'Walk_Loop', 'jog': 'Jog_Fwd_Loop', 'sprint': 'Sprint_Loop', 'jump': 'Jump_Start', 'fall': 'Jump_Loop', 'land': 'Jump_Land', 'sit': 'Sitting_Idle_Loop', 'drive': 'Driving_Loop', 'die': 'Death01', 'crouch': 'Crouch_Idle_Loop', 'sneak': 'Crouch_Fwd_Loop', 'jab': 'Punch_Jab', 'cross': 'Punch_Cross', 'guard': 'Punch_Enter', 'hit': 'Hit_Chest', 'hithead': 'Hit_Head', 'roll': 'Roll', 'swim': 'Swim_Fwd_Loop', 'tread': 'Swim_Idle_Loop', 'dance': 'Dance_Loop', 'pistol': 'Pistol_Idle_Loop', 'aim': 'Pistol_Aim_Neutral', 'shoot': 'Pistol_Shoot', 'reload': 'Pistol_Reload', 'interact': 'Interact', 'pickup': 'PickUp_Table', 'swing': 'Sword_Attack', 'armed': 'Sword_Idle', 'fix': 'Fixing_Kneeling'}
FPS = 30

def qmul(a, b):
    x, y, z, w = np.moveaxis(a, -1, 0); X, Y, Z, W = np.moveaxis(b, -1, 0)
    return np.stack([w*X + x*W + y*Z - z*Y, w*Y - x*Z + y*W + z*X, w*Z + x*Y - y*X + z*W, w*W - x*X - y*Y - z*Z], -1)
conj = lambda q: q * np.array([-1, -1, -1, 1.0])
def qrot(q, v): t = 2 * np.cross(q[..., :3], v); return v + q[..., 3:] * t + np.cross(q[..., :3], t)
def mat(q): x, y, z, w = q; return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def quat(m):
    m = m / np.linalg.norm(m, axis=0); t = np.trace(m)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(m[2, 1]-m[1, 2])/s, (m[0, 2]-m[2, 0])/s, (m[1, 0]-m[0, 1])/s, s/4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i+1) % 3, (i+2) % 3; s = np.sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2; q = [0]*4; q[i] = s/4; q[j] = (m[j, i]+m[i, j])/s; q[k] = (m[k, i]+m[i, k])/s; q[3] = (m[k, j]-m[j, k])/s
    return np.array(q) / np.linalg.norm(q)
def between(a, b):
    a, b = a/np.linalg.norm(a), b/np.linalg.norm(b); q = np.append(np.cross(a, b), 1 + a @ b); return q / np.linalg.norm(q)

class Glb:
    def __init__(s, path):
        b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.g = json.loads(b[20:20+n]); s.bin = b[28+n:]; s.n = s.g['nodes']; s.par = {c: i for i, x in enumerate(s.n) for c in x.get('children', [])}; s.id = {x.get('name'): i for i, x in enumerate(s.n)}
    def acc(s, i):
        a = s.g['accessors'][i]; v = s.g['bufferViews'][a['bufferView']]; t = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); w = np.dtype(t).itemsize * k; st = v.get('byteStride') or w
        r = np.frombuffer(s.bin, np.uint8, count=st * (a['count'] - 1) + w, offset=o); r = np.lib.stride_tricks.as_strided(r, (a['count'], w), (st, 1)).copy().view(t).reshape(a['count'], k)
        if a.get('normalized'): r = r / np.iinfo(t).max
        return r
    def local(s, i, over=None):
        x = s.n[i]; o = (over or {}).get(i, {}); m = np.eye(4); m[:3, :3] = mat(o.get('rotation', x.get('rotation', [0, 0, 0, 1]))) * np.array(o.get('scale', x.get('scale', [1, 1, 1]))); m[:3, 3] = o.get('translation', x.get('translation', [0, 0, 0])); return m
    def world(s, i, over=None, memo=None):
        memo = {} if memo is None else memo
        if i in memo: return memo[i]
        m = s.local(i, over); m = s.world(s.par[i], over, memo) @ m if i in s.par else m; memo[i] = m; return m

L = Glb(lib); jl = L.g['skins'][0]['joints']; IBM = L.acc(L.g['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
restL = {L.n[j]['name']: np.linalg.inv(IBM[k]) for k, j in enumerate(jl)}
def sample(name):
    a = next(x for x in L.g['animations'] if x['name'] == name); ch = []; end = 0
    for c in a['channels']:
        s = a['samplers'][c['sampler']]; t = L.acc(s['input'])[:, 0].astype(float); v = L.acc(s['output']).astype(float); end = max(end, t[-1]); ch.append((c['target']['node'], c['target']['path'], t, v))
    n = max(2, int(round(end * FPS)) + 1); out = []
    for f in range(n):
        tm = min(end, f / FPS); over = {}
        for node, path, t, v in ch:
            i = int(np.clip(np.searchsorted(t, tm) - 1, 0, max(0, len(t) - 2))); j = min(len(t) - 1, i + 1); k = 0 if t[j] == t[i] else np.clip((tm - t[i]) / (t[j] - t[i]), 0, 1); a0, b0 = v[i], v[j]
            if path == 'rotation' and a0 @ b0 < 0: b0 = -b0
            r = a0 + (b0 - a0) * k; over.setdefault(node, {})[path] = r / np.linalg.norm(r) if path == 'rotation' else r
        memo = {}; out.append({L.n[j]['name']: L.world(j, over, memo) for j in jl})
    return out
poses = {k: sample(v) for k, v in CLIPS.items()}

class Skel:
    def __init__(s, path):
        g = Glb(path); memo = {}; s.rest = {n: g.world(i, None, memo) for n, i in g.id.items() if n}; s.pos = np.array([s.rest[b][:3, 3] for b in BONES]); s.align = {}
        for b in BONES:
            if b in AIM: s.align[b] = between(s.rest[AIM[b]][:3, 3] - s.rest[b][:3, 3], restL[MAP[AIM[b]]][:3, 3] - restL[MAP[b]][:3, 3])
            elif b.startswith('Hand'): s.align[b] = s.align['LowerArm' + b[4:]]
            else: s.align[b] = np.array([0, 0, 0, 1.0])
        s.scale = s.rest['Hips'][1, 3] / restL['DEF-hips'][1, 3]
    def bake(s):
        frames, meta = [], {}
        for c, ps in poses.items():
            meta[c] = [len(frames), len(ps)]; prev = None
            for p in ps:
                q = np.array([qmul(quat(p[MAP[b]][:3, :3] @ np.linalg.inv(restL[MAP[b]][:3, :3])), s.align[b]) for b in BONES])
                if prev is not None: q *= np.where((q * prev).sum(-1, keepdims=True) < 0, -1, 1)
                prev = q; h = p['DEF-hips'][:3, 3] - restL['DEF-hips'][:3, 3]; frames.append((q, h * s.scale + s.pos[0]))
        return np.array([f[0] for f in frames]), np.array([f[1] for f in frames]), meta

# Fingers become part of the hand, curled the way a relaxed hand is.
def finger_pose(skel, rest):
    idle = poses['pistol'][0]; out = {}
    for n in rest:
        f = n.split('.')[0]; side = n[-1]
        if f[:-1] in ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb'):
            first = 1 if ('Index1.L' in rest) else 2; seg = int(f[-1]) - first + 1
            if seg < 1 or seg > 3: continue
            b = f'DEF-{"thumb" if f[:-1] == "Thumb" else "f_" + f[:-1].lower()}.0{seg}.{side}'
            if b not in idle: continue
            h = MAP['Hand.' + side]; rel = (idle[h][:3, :3] @ np.linalg.inv(restL[h][:3, :3])).T @ (idle[b][:3, :3] @ np.linalg.inv(restL[b][:3, :3])); A = skel.align['Hand.' + side]; out[n] = qmul(qmul(conj(A), quat(rel)), A)
    return out

def weld(P, N, C, J, W, I):
    """Rounds off facets between similar directions, then shares identical corners."""
    key = np.unique((P * 4000).round().astype(int), axis=0, return_inverse=True)[1].ravel(); order = np.argsort(key, kind='stable'); cut = np.flatnonzero(np.diff(key[order])) + 1; S = N.copy()
    for g in np.split(order, cut):
        if len(g) > 1: near = (N[g] @ N[g].T) > 0.55; m = near.astype(float) @ N[g]; S[g] = m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
    k = np.concatenate([key[:, None], (S * 24).round().astype(int), C.astype(int), J, (W * 32).round().astype(int)], 1); _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); I = inv.ravel()[I].reshape(-1, 3)
    I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])].ravel(); return P[first], S[first], C[first], J[first], W[first], I

blob = bytearray(); info = {'bones': BONES, 'skeletons': {}, 'outfits': {}, 'fps': FPS}
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
info['parent'] = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 0, 17, 18]
files = {'men': ['Casual', 'Casual2', 'Punk', 'Suit', 'Beach', 'Adventurer', 'Worker', 'Swat'], 'women': ['Casual', 'Formal', 'Punk', 'Suit', 'Worker', 'Soldier']}
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-9), 1 / 2.4) - 0.055)
for sk, names in files.items():
    skel = Skel(os.path.join(src, f'modular_{sk}__Casual.glb')); q, h, meta = skel.bake(); info['clips'] = meta
    info['skeletons'][sk] = {'rest': skel.pos.round(5).tolist(), 'quat': put((q * 32767).round().astype('<i2')), 'hips': put(h.astype('<f4'))}; print(sk, 'frames', len(q), 'hip height', round(skel.pos[0][1], 3), 'head', round(skel.pos[5][1], 3), 'toe z', skel.rest['Foot.L'][:3, 3].round(2))
    for name in names:
        g = Glb(os.path.join(src, f'modular_{sk}__{name}.glb')); memo = {}; rest = {n: g.world(i, None, memo) for n, i in g.id.items() if n}; fp = finger_pose(skel, rest); P, N, C, J, W, I = [], [], [], [], [], []; base = 0
        for node in g.n:
            if 'mesh' not in node: continue
            skin = g.g['skins'][node['skin']]; ibm = g.acc(skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); jn = [g.n[j]['name'] for j in skin['joints']]; M = []; red = []
            order = {n: i for i, n in enumerate(jn)}
            curl = {}
            def fw(n):  # world matrix with curled fingers
                if n in curl: return curl[n]
                p = g.n[g.par[g.id[n]]]['name'] if g.id[n] in g.par else None
                if p in order and p not in ('Root',) and (n in fp or p in fp or p.startswith('Hand')):
                    par = fw(p); D = par @ np.linalg.inv(rest[p]) if p in fp else np.eye(4); m = D @ rest[n]
                    if n in fp: R = np.eye(4); acc = curl.get('Q' + p, np.array([0, 0, 0, 1.0])); R[:3, :3] = mat(fp[n]) @ np.linalg.inv(D[:3, :3]); c = m[:3, 3].copy(); m[:3, 3] = 0; m = R @ m; m[:3, 3] = c
                else: m = rest[n]
                curl[n] = m; return m
            for k, n in enumerate(jn):
                M.append(fw(n) @ ibm[k]); b = n
                while b not in BONES: b = g.n[g.par[g.id[b]]]['name'] if g.id[b] in g.par and g.n[g.par[g.id[b]]].get('name') in order else 'Hips'
                red.append(BONES.index(b))
            M = np.array(M); red = np.array(red)
            for pr in g.g['meshes'][node['mesh']]['primitives']:
                A = pr['attributes']; p = g.acc(A['POSITION']).astype(float); nn = g.acc(A['NORMAL']).astype(float); j = g.acc(A['JOINTS_0']).astype(int); w = g.acc(A['WEIGHTS_0']).astype(float); lost = w.sum(1) < 1e-6; j[lost] = [jn.index('Torso'), 0, 0, 0]; w[lost] = [1, 0, 0, 0]; w /= w.sum(1, keepdims=True); T = np.einsum('vk,vkij->vij', w, M[j])
                v = np.einsum('vij,vj->vi', T[:, :3, :3], p) + T[:, :3, 3]; m = np.einsum('vij,vj->vi', T[:, :3, :3], nn); m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
                mt = g.g['materials'][pr['material']]; c = srgb(np.array(mt.get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1, 1])[:3])); mn = mt['name'].lower()
                tag = 1 if 'skin' in mn else 2 if 'hair' in mn or 'eyebrow' in mn or 'beard' in mn else 3 if 'eye' in mn or 'visor' in mn or 'glass' in mn else 0
                # Merge weights that fell on the same bone, keep the strongest four.
                full = np.zeros((len(p), len(BONES))); np.add.at(full, (np.arange(len(p))[:, None], red[j]), w); o = np.argsort(-full, axis=1)[:, :4]; ww = np.take_along_axis(full, o, 1); ww /= ww.sum(1, keepdims=True)
                P.append(v); N.append(m); C.append(np.tile(np.append((c * 255).round(), tag), (len(p), 1))); J.append(o); W.append(ww); I.append(g.acc(pr['indices'])[:, 0].astype(int) + base); base += len(p)
        P, N, C, J, W, I = map(np.concatenate, (P, N, C, J, W, I))
        P, N, C, J, W, I = weld(P, N, C, J, W, I); wq = np.floor(W * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
        mats = [(m['name']) for m in g.g['materials']]
        info['outfits'][f'{sk}/{name}'] = {'skel': sk, 'v': len(P), 't': len(I), 'pos': put((P * 8192).round().astype('<i2')), 'nor': put((N * 127).round().astype('i1')), 'col': put(C.astype('u1')), 'bone': put(J.astype('u1')), 'weight': put(wq.astype('u1')), 'idx': put(I.astype('<u2'))}
        print(' ', name, len(P), 'verts', len(I) // 3, 'tris height', P[:, 1].max().round(2), 'width', np.ptp(P[:, 0]).round(2), mats)
open(os.path.join(OUT, 'people.bin'), 'wb').write(blob); json.dump(info, open(os.path.join(OUT, 'people.json'), 'w'), separators=(',', ':'))
import gzip; print('people.bin', len(blob) // 1024, 'KB, compressed', len(gzip.compress(bytes(blob))) // 1024, 'KB')
