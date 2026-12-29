"""Adds motion-captured fighting moves to public/assets/people.bin and people.json. Run it after bake.py, which writes those files anew.
Recordings: Carnegie Mellon University Motion Capture Database, mocap.cs.cmu.edu (free for any use), in Bruce Hahne's BVH conversion:
github.com/una-dinosauria/cmu-mocap. Needs numpy only. Running it twice gives the same files.
Usage: python tools/people/fight.py <folder with the .bvh files>"""
import gzip, json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import moves
OUT = os.path.join(HERE, '..', '..', 'public', 'assets'); B = moves.BONES
NAMES = dict(zip(B, ['Hips', 'LowerBack', 'Spine', 'Spine1', 'Neck1', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']))
# Clip: recording, first and last frame at 120 a second, how the body travels ('stay' on the spot, 'near' with less swaying, 'from' or 'to' the spot), and the limb that points forward at some frame.
CLIPS = {'hook': ('14_01', 4449, 4545, 'near', 'Hand.R', 4477), 'kick': ('135_04', 337, 433, 'stay', 'Foot.R', 377), 'round': ('135_07', 61, 181, 'stay', 'Foot.R', 117),
         'flip': ('88_01', 1, 185, 'stay', None, 0), 'fall_back': ('90_18', 69, 201, 'from', 'Foot.R', 201), 'rise': ('140_08', 185, 641, 'to', 'Foot.R', 185)}

def turns(a, axis): z = np.zeros((len(a), 4)); z[:, axis] = np.sin(a / 2); z[:, 3] = np.cos(a / 2); return z
class Bvh:
    """World rotations and hip places of a recording, measured from its first frame, which is a T-pose."""
    def __init__(s, path):
        head, data = open(path).read().split('MOTION'); s.names, s.par, s.off, chans, stack = [], [], [], [], []; end = False
        for l in head.splitlines():
            w = l.split()
            if not w: continue
            if w[0] in ('ROOT', 'JOINT'): s.names.append(w[1]); s.par.append(stack[-1] if stack else -1); stack.append(len(s.names) - 1); end = False
            elif w[0] == 'End': stack.append(-2); end = True
            elif w[0] == 'OFFSET' and not end: s.off.append([float(x) for x in w[1:4]])
            elif w[0] == 'CHANNELS': chans.append(w[2:])
            elif w[0] == '}': end = stack.pop() == -2 and False
        V = np.array([[float(x) for x in l.split()] for l in data.strip().splitlines()[2:]]); s.off = np.array(s.off); s.n = len(V); c = 0; s.rot, s.pos = [], []
        for j, ch in enumerate(chans):
            q = np.tile([0, 0, 0, 1.0], (s.n, 1)); t = np.zeros((s.n, 3))
            for k in ch:
                a = 'XYZ'.index(k[0]); v = V[:, c]; c += 1
                if k.endswith('position'): t[:, a] = v
                else: q = moves.qmul(q, turns(np.radians(v), a))
            p = s.par[j]
            if p < 0: s.rot.append(q); s.pos.append(t)
            else: s.rot.append(moves.qmul(s.rot[p], q)); s.pos.append(s.pos[p] + moves.qrot(s.rot[p], np.tile(s.off[j], (s.n, 1))))
        s.at = {n: i for i, n in enumerate(s.names)}
    def get(s, b): return s.at[NAMES[b]]

def heading(q): f = moves.qrot(q, np.array([0, 0, 1.0])); return np.arctan2(f[..., 0], f[..., 2])
def take(rec, a, z, rest, how='stay', limb=None, at_=0):
    """One move on a skeleton whose joints rest at `rest`: turns (frames, bones, 4) and hip places."""
    J = np.array(rest); f = np.arange(a, z + 1, 4); at = dict(zip(B, J)); Q = np.zeros((len(f), 20, 4)); T = {b: rec.pos[rec.get(b)][0] for b in B}
    for i, b in enumerate(B):
        r = rec.rot[rec.get(b)]; d = moves.qmul(r[f], np.tile(moves.conj(r[0]), (len(f), 1)))
        n = b if b in moves.AIM else 'LowerArm' + b[4:] if b.startswith('Hand') else None
        if n: d = moves.qmul(d, np.tile(moves.between(at[moves.AIM[n]] - at[n], T[moves.AIM[n]] - T[n]), (len(f), 1)))
        Q[:, i] = d
    P = rec.pos[rec.get(limb)][at_] - rec.pos[0][at_] if limb else None; yaw = heading(Q[0, 0]) if P is None else np.arctan2(P[0], P[2]); Q = moves.qmul(np.broadcast_to(turns(np.array([-yaw]), 1)[0], Q.shape), Q)
    leg = lambda p: sum(np.linalg.norm(p[x] - p[y]) for x, y in (('UpperLeg.L', 'LowerLeg.L'), ('LowerLeg.L', 'Foot.L'))); k = leg(at) / leg(T)
    H = rec.pos[0][f] * k; H = moves.qrot(np.tile(turns(np.array([-yaw]), 1)[0], (len(f), 1)), H)
    if how in ('stay', 'near'): u = np.linspace(0, 1, len(f))[:, None]; line = H[0] * (1 - u) + H[-1] * u; line[:, 1] = 0; H = H - line; H[:, [0, 2]] *= .2 if how == 'near' else 1
    else: o = H[0 if how == 'from' else -1].copy(); o[1] = 0; H = H - o
    # The hips belong to a body with other proportions, so put the lower foot where this one's stands.
    low = np.min([joint(Q, H, J, 'Foot.L')[:, 1], joint(Q, H, J, 'Foot.R')[:, 1]], 0); H[:, 1] -= {'stay': min(low[0], low[-1]), 'near': min(low[0], low[-1]), 'from': low[0], 'to': low[-1]}[how] - at['Foot.L'][1]
    if how in ('from', 'to'): H[:, 1] += .11 * (1 - np.clip((H[:, 1] - .05) / .45, 0, 1))  # a back is thicker than a joint
    for i in range(1, len(f)): Q[i] *= np.where((Q[i] * Q[i - 1]).sum(-1, keepdims=True) < 0, -1, 1)
    return Q, H
PAR = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 0, 17, 18]
def joint(Q, H, J, b):
    i = B.index(b); return H if i == 0 else joint(Q, H, J, B[PAR[i]]) + moves.qrot(Q[:, PAR[i]], np.tile(J[i] - J[PAR[i]], (len(H), 1)))

def main():
    folder = sys.argv[1]; info = json.load(open(os.path.join(OUT, 'people.json'))); old = gzip.decompress(open(os.path.join(OUT, 'people.bin'), 'rb').read()); keep = {k: v for k, v in info['clips'].items() if k not in CLIPS}; total = max(a + n for a, n in keep.values()); recs = {r: Bvh(os.path.join(folder, r + '.bvh')) for r in {c[0] for c in CLIPS.values()}}
    fields = ('pos', 'nor', 'col', 'bone', 'weight', 'canon', 'idx'); starts = sorted([s[k] for s in info['skeletons'].values() for k in ('quat', 'hips')] + [o[k] for o in info['outfits'].values() for k in fields] + [len(old)]); blob = bytearray()
    def put(b):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(b); return o
    for sex, s in info['skeletons'].items():
        q = [np.frombuffer(old, '<i2', total * 80, s['quat'])]; h = [np.frombuffer(old, '<f4', total * 3, s['hips'])]; n = total; clips = dict(keep)
        for name, (r, a, z, how, *aim) in CLIPS.items(): Q, H = take(recs[r], a, z, s['rest'], how, *aim); clips[name] = [n, len(Q)]; n += len(Q); q.append((Q * 32767).round().astype('<i2').ravel()); h.append(H.astype('<f4').ravel())
        s['quat'] = put(np.concatenate(q).tobytes()); s['hips'] = put(np.concatenate(h).tobytes())
    for o in info['outfits'].values():
        for k in fields: a = o[k]; o[k] = put(old[a:next(x for x in starts if x > a)])
    info['clips'] = clips; open(os.path.join(OUT, 'people.bin'), 'wb').write(gzip.compress(bytes(blob), 9, mtime=0)); json.dump(info, open(os.path.join(OUT, 'people.json'), 'w'), separators=(',', ':')); print('people.bin', os.path.getsize(os.path.join(OUT, 'people.bin')) // 1024, 'KB', {k: v[1] for k, v in clips.items() if k in CLIPS})
if __name__ == '__main__': main()
