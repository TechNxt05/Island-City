"""Human shapes from the MakeHuman base mesh and targets (CC0), put on the game's twenty bones. Metres, Y up, facing +Z, left = +X."""
import json, os
import numpy as np
BONES = ['Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'Shoulder.L', 'UpperArm.L', 'LowerArm.L', 'Hand.L', 'Shoulder.R', 'UpperArm.R', 'LowerArm.R', 'Hand.R', 'UpperLeg.L', 'LowerLeg.L', 'Foot.L', 'UpperLeg.R', 'LowerLeg.R', 'Foot.R']
JOINT = {'Hips': 'root', 'Abdomen': 'spine04', 'Torso': 'spine03', 'Chest': 'spine01', 'Neck': 'neck01', 'Head': 'head'}
for s in 'LR': JOINT.update({f'Shoulder.{s}': f'clavicle.{s}', f'UpperArm.{s}': f'upperarm01.{s}', f'LowerArm.{s}': f'lowerarm01.{s}', f'Hand.{s}': f'wrist.{s}', f'UpperLeg.{s}': f'upperleg01.{s}', f'LowerLeg.{s}': f'lowerleg01.{s}', f'Foot.{s}': f'foot.{s}'})

class Human:
    def __init__(s, folder):
        s.dir = folder; V, s.faces, g = [], {}, None
        for l in open(os.path.join(folder, '3dobjs/base.obj'), encoding='utf8'):
            a = l.split()
            if not a: continue
            if a[0] == 'v': V.append([float(x) for x in a[1:4]])
            elif a[0] == 'g': g = a[1]
            elif a[0] == 'f' and not g.startswith('joint'): s.faces.setdefault(g, []).append([int(x.split('/')[0]) - 1 for x in a[1:]])
        s.base = np.array(V); s.memo = {}; sk = json.load(open(os.path.join(folder, 'rigs/default.mhskel'))); s.bones = sk['bones']; s.jv = sk['joints']
        back = {v: k for k, v in JOINT.items()}; W = np.zeros((len(V), 20))
        for b, vw in json.load(open(os.path.join(folder, 'rigs/default_weights.mhw')))['weights'].items():
            n = b
            while n and n not in back: n = s.bones[n]['parent']
            i = BONES.index(back[n] if n else 'Hips'); a = np.array(vw)
            if len(a): np.add.at(W[:, i], a[:, 0].astype(int), a[:, 1])
        s.raw = {}
        for b, vw in json.load(open(os.path.join(folder, 'rigs/default_weights.mhw')))['weights'].items():
            if b.startswith('finger'): a = np.array(vw); w = np.zeros(len(V)); w[a[:, 0].astype(int)] = a[:, 1]; s.raw[b] = w
        s.weight = W / np.maximum(W.sum(1, keepdims=True), 1e-9); s.known = W.sum(1) > 0.01
    def target(s, name):
        if name not in s.memo:
            d = np.zeros_like(s.base)
            for l in open(os.path.join(s.dir, 'targets/macrodetails', name + '.target'), encoding='utf8'):
                a = l.split()
                if len(a) == 4 and a[0] != '#': d[int(a[0])] = [float(x) for x in a[1:]]
            s.memo[name] = d
        return s.memo[name]
    def shape(s, sex, race, age=0.0, muscle=0.0, weight=0.0):
        """race: shares of caucasian, asian, african. age 0 young to 1 old. muscle and weight run from -1 to 1."""
        V = s.base.copy()
        for a, ka in (('young', 1 - age), ('old', age)):
            if ka <= 0: continue
            for r, k in race.items(): V += ka * k * s.target(f'{r}-{sex}-{a}')
            ax = lambda v, n: [(f'average{n}', 1 - abs(v)), (f'{"max" if v > 0 else "min"}{n}', abs(v))]
            for m, km in ax(muscle, 'muscle'):
                for w, kw in ax(weight, 'weight'):
                    if km * kw > 0: V += ka * km * kw * s.target(f'universal-{sex}-{a}-{m}-{w}')
        return V
    def features(s, V, face):
        """Moves the face by named MakeHuman shapes, such as {'nose/nose-hump-incr': .4}. A star stands for left and right."""
        for n, k in face.items():
            for m in ([n.replace('*', 'l'), n.replace('*', 'r')] if '*' in n else [n]): V = V + k * s.target('../' + m)
        return V
    def curl(s, P, at, angles=(38, 50, 30), thumb=18):
        """Relaxes the fingers. at(name) gives a joint in the same space as P."""
        out = P.copy(); D = np.zeros_like(P); raw = s.raw
        for side in 'LR':
            head = lambda b: at(s.bones[f'{b}.{side}']['head']); axis = head('finger2-1') - head('finger5-1'); axis /= np.linalg.norm(axis); tip = at(s.bones[f'finger1-3.{side}']['tail']); mid = head('finger3-1'); along = head('finger3-2') - mid; toward = tip - mid; sg = np.sign(np.cross(axis, along) @ toward) or 1
            for f in range(1, 6):
                M = np.eye(4)
                for k, a in enumerate(angles):
                    a = np.radians((thumb if f == 1 else a * (.85 + .08 * (f - 2))) * sg); c = head(f'finger{f}-{k + 1}'); K = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]]); Q = np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K; T = np.eye(4); T[:3, :3] = Q; T[:3, 3] = c - Q @ c; M = M @ T; w = raw[f'finger{f}-{k + 1}.{side}'][:, None]; D += w * (P @ M[:3, :3].T + M[:3, 3] - P)
        return out + D
    def joint(s, V, name): return V[s.jv[name]].mean(0)
    def joints(s, V): return np.array([s.joint(V, s.bones[JOINT[b]]['head']) for b in BONES])
