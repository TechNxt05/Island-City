"""Moves from the Quaternius Universal Animation Library (CC0), turned into rotations away from the rest pose for our own bodies."""
import json, struct
import numpy as np
BONES = ['Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'Shoulder.L', 'UpperArm.L', 'LowerArm.L', 'Hand.L', 'Shoulder.R', 'UpperArm.R', 'LowerArm.R', 'Hand.R', 'UpperLeg.L', 'LowerLeg.L', 'Foot.L', 'UpperLeg.R', 'LowerLeg.R', 'Foot.R']
MAP = dict(zip(BONES, ['DEF-hips', 'DEF-spine.001', 'DEF-spine.002', 'DEF-spine.003', 'DEF-neck', 'DEF-head', 'DEF-shoulder.L', 'DEF-upper_arm.L', 'DEF-forearm.L', 'DEF-hand.L', 'DEF-shoulder.R', 'DEF-upper_arm.R', 'DEF-forearm.R', 'DEF-hand.R', 'DEF-thigh.L', 'DEF-shin.L', 'DEF-foot.L', 'DEF-thigh.R', 'DEF-shin.R', 'DEF-foot.R']))
AIM = {'UpperArm.L': 'LowerArm.L', 'LowerArm.L': 'Hand.L', 'UpperArm.R': 'LowerArm.R', 'LowerArm.R': 'Hand.R', 'UpperLeg.L': 'LowerLeg.L', 'LowerLeg.L': 'Foot.L', 'UpperLeg.R': 'LowerLeg.R', 'LowerLeg.R': 'Foot.R'}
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

def library(path):
    """Every move as a list of frames: bone name to world matrix. Also the library's rest pose."""
    L = Glb(path)
    jl = L.g['skins'][0]['joints']; IBM = L.acc(L.g['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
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
    return {k: sample(v) for k, v in CLIPS.items()}, restL
