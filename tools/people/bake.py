"""Bakes the people of the game into public/assets/people.bin and people.json, read by src/entities/rig.ts.
Bodies: MakeHuman base mesh and targets (CC0). Moves: Quaternius Universal Animation Library (CC0). Clothes, hair and fitting: wear.py; who they are: street.py.
Needs Blender's Python module. Usage: python tools/people/bake.py <makehuman data folder> <animation library .glb> <work folder> [outfit ...]
Each outfit is kept in the work folder, so naming one or two rebuilds only those, and the word pack rebuilds none. Run fight.py afterwards: it adds the captured fighting moves back."""
import gzip, json, os, struct, sys
import subprocess
from concurrent.futures import ThreadPoolExecutor
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
OUT = os.path.join(HERE, '..', '..', 'public', 'assets')
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-9), 1 / 2.4) - 0.055)

def one(a):
    folder, work, name = a; import body, wear, street
    h = body.Human(folder); sex = name.split('/')[0]; s, parts = street.dressed(h, name, {sex: wear.skeleton(h, sex)}); return levels(parts, work, name, s.raise_)
def levels(parts, work, name, up=0.0):
    """Simplifies one dressed person into a near and a far body, shades them and keeps them in the work folder."""
    import shape; lv = {}
    near = [p.simplify(p.keep) for p in parts]; P, N, C, W, col, tag, F = shape.join(near); ao = shape.shade(P, N, F); ao = np.where((tag % 16) == shape.HAIR, .55 + .45 * ao, .38 + .62 * ao); lv[''] = (P, N, C, W, col * ao[:, None], tag, F)
    far = [p.simplify(min(1, p.far / p.keep)) for p in near_far(parts, near) if p.far > 0]; Q = shape.join(far); i, _ = shape.near(Q[0], P); lv['#far'] = (*Q[:4], Q[4] * ao[i][:, None], *Q[5:])
    f = os.path.join(work, name.replace('/', '_') + '.npz'); np.savez(f, up=up, **{f'{k}|{j}': v for k, t in lv.items() for j, v in enumerate(t)}); return f'{name}: {len(F)} triangles near, {len(Q[6])} far, {len(P)} points'
def near_far(parts, near):
    for p, q in zip(parts, near): q.far, q.keep = p.far, p.keep
    return near

def pack(a):
    """Differences along the list, low bytes then high bytes: squeezes far better. Undone by unpack() in src/entities/rig.ts."""
    d = np.diff(np.vstack([np.zeros((1, a.shape[1])), a]), axis=0).astype(int).T.ravel().astype('<i4').astype('<u2'); return np.concatenate([(d & 255).astype('u1'), (d >> 8).astype('u1')])
PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 0, 17, 18]
def fitted(h, sex, rest):
    """How the shared skeleton turns from the shape's rest pose to the library's: joints before and after, and the turns."""
    import body, wear, moves; B, M = body.BONES, moves.MAP; J, _ = wear.skeleton(h, sex); at = dict(zip(B, J)); al = {}
    for b in B: al[b] = moves.between(at[moves.AIM[b]] - at[b], rest[M[moves.AIM[b]]][:3, 3] - rest[M[b]][:3, 3]) if b in moves.AIM else al['LowerArm' + b[4:]] if b.startswith('Hand') else np.array([0, 0, 0, 1.0])
    # Straighten arms and legs to the library's rest pose, so hands point the way the game expects.
    off = [J[i] - J[PARENT[i]] if PARENT[i] >= 0 else J[0] for i in range(20)]; turned = J.copy(); turn = np.array([al[b] for b in B])
    for i in range(1, 20): turned[i] = turned[PARENT[i]] + moves.qrot(turn[PARENT[i]], off[i])
    return (J, turned, turn), turned
def encode(d, lv, fit, sex, put):
    """Turns one body into the library's rest pose and writes its points compactly."""
    import moves
    P, N, C, W, col, tag, F = [d[f'{lv}|{j}'] for j in range(7)]; J0, J1, tq = fit; P = sum(W[:, i:i + 1] * (moves.qrot(tq[i], P - J0[i]) + J1[i]) for i in range(20)); N = sum(W[:, i:i + 1] * moves.qrot(tq[i], N) for i in range(20)); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); wq = (np.floor(w * 255) // 6 * 6).astype(int); wq[:, 0] += 255 - wq.sum(1); rgba = np.column_stack([(srgb(np.clip(col, 0, 1)) * 255).round(), tag])
    N = (N * 127 / 6).round() * 6 / 127; key = np.column_stack([(P * 4096).round(), (N * 127).round(), rgba, o, wq]).astype(int); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); F = inv.ravel()[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; seen, order = np.unique(F.ravel(), return_index=True); rank = np.empty(len(first), int); perm = seen[np.argsort(order)]; rank[perm] = np.arange(len(perm)); F = rank[F]; P, N, C, o, wq, rgba = (x[first][perm] for x in (P, N, C, o, wq, rgba))
    return {'skel': sex, **({'up': round(float(d['up']), 4)} if 'up' in d and d['up'] else {}), 'v': len(P), 't': F.size, 'packed': 1, 'scale': 1 / 4096, 'pos': put(pack((P * 4096).round())), 'nor': put((N * 127).round().astype('i1')), 'col': put(rgba.astype('u1')), 'bone': put(o.astype('u1')), 'weight': put(wq.astype('u1')), 'canon': put(pack((np.clip(C / 8.9, -1, 1) * 511).round() * 64)), 'idx': put(pack(F.reshape(-1, 1)))}
def single(npz, n, sex, fit, file):
    """Writes one dressed person to a small file of their own; returns its size."""
    blob = bytearray(); info = {}; d = np.load(npz)
    def put(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return o
    for lv in ('', '#far'): info[n + lv] = encode(d, lv, fit[sex], sex, put)
    j = json.dumps(info, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(file, 'wb').write(gzip.compress(struct.pack('<I', len(j)) + j + bytes(blob), 9, mtime=0)); return os.path.getsize(file)
def main():
    if sys.argv[1] == '--one': print(one(sys.argv[2:5]), flush=True); return
    folder, lib, work, *only = sys.argv[1:]; os.makedirs(work, exist_ok=True); import body, street, moves
    names = [] if only == ['pack'] else [n for n in (*street.BASE, *street.MORE) if not only or n in only]
    def run(n): r = subprocess.run([sys.executable, os.path.abspath(__file__), '--one', folder, work, n], capture_output=True, text=True); return r.stdout.strip() if not r.returncode else sys.exit(n + '\n' + r.stderr[-1500:])
    with ThreadPoolExecutor(4) as pool:
        for r in pool.map(run, names): print(r, flush=True)
    h = body.Human(folder); poses, rest = moves.library(lib); blob = bytearray(); B = body.BONES
    def put(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return o
    fit = {}; info = {'bones': B, 'parent': PARENT, 'skeletons': {}, 'outfits': {}, 'fps': moves.FPS}; M = moves.MAP
    for sex in ('men', 'women'):
        fit[sex], turned = fitted(h, sex, rest); J = turned; at = dict(zip(B, J)); al = {b: np.array([0, 0, 0, 1.0]) for b in B}
        # Legs decide how far the hips travel, so that feet neither slide nor float.
        seg = lambda p, n: sum(np.linalg.norm(p(a) - p(c)) for a, c in zip(n, n[1:])); leg = ['UpperLeg.L', 'LowerLeg.L', 'Foot.L']; k = seg(lambda b: at[b], leg) / seg(lambda b: rest[M[b]][:3, 3], leg); Q, H, meta = [], [], {}
        inv = {b: np.linalg.inv(rest[M[b]][:3, :3]) for b in B}
        for c, ps in poses.items():
            meta[c] = [len(Q), len(ps)]; prev = None
            for p in ps:
                q = np.array([moves.qmul(moves.quat(p[M[b]][:3, :3] @ inv[b]), al[b]) for b in B])
                if prev is not None: q *= np.where((q * prev).sum(-1, keepdims=True) < 0, -1, 1)
                prev = q; Q.append(q); up = (p[M['UpperLeg.L']][:3, 3] + p[M['UpperLeg.R']][:3, 3]) / 2 - (rest[M['UpperLeg.L']][:3, 3] + rest[M['UpperLeg.R']][:3, 3]) / 2
                mid = (at['UpperLeg.L'] + at['UpperLeg.R']) / 2; H.append(mid + up * k - moves.qrot(q[0], mid - at['Hips']))
        Q, H = np.array(Q), np.array(H); info['clips'] = meta
        # The library stands with its feet far apart; bring them in for everyday standing.
        for c, ang in (('idle', 6.5), ('talk', 6.5)):
            a, n = meta[c]
            for sg, s in ((1, 'L'), (-1, 'R')):
                r = np.array([0, 0, -np.sin(np.radians(ang * sg) / 2), np.cos(np.radians(ang) / 2)])
                for b in ('UpperLeg.' + s, 'LowerLeg.' + s): j = B.index(b); Q[a:a + n, j] = moves.qmul(np.tile(r, (n, 1)), Q[a:a + n, j])
            H[a:a + n, 1] += np.linalg.norm(at['UpperLeg.L'] - at['Foot.L']) * .012
        def feet(f): return min((lambda u: (u + moves.qrot(Q[f, B.index('LowerLeg.' + s)], at['Foot.' + s] - at['LowerLeg.' + s]))[1])(H[f] + moves.qrot(Q[f, 0], at['UpperLeg.' + s] - at['Hips']) + moves.qrot(Q[f, B.index('UpperLeg.' + s)], at['LowerLeg.' + s] - at['UpperLeg.' + s])) for s in 'LR')
        a, n = meta['idle']; drop = np.mean([feet(f) for f in range(a, a + n)]) - at['Foot.L'][1]; H[:, 1] -= drop; print(sex, 'hips', at['Hips'].round(2), 'stride scale', round(k, 3), 'feet moved', round(drop, 3))
        info['skeletons'][sex] = {'rest': J.round(5).tolist(), 'quat': put((Q * 32767).round().astype('<i2')), 'hips': put(H.astype('<f4'))}
    for name in street.BASE:
        d = np.load(os.path.join(work, name.replace('/', '_') + '.npz'))
        for lv in ('', '#far'):
            info['outfits'][name + lv] = encode(d, lv, fit[name.split('/')[0]], name.split('/')[0], put)
    open(os.path.join(OUT, 'people.bin'), 'wb').write(gzip.compress(bytes(blob), 9, mtime=0)); json.dump(info, open(os.path.join(OUT, 'people.json'), 'w'), separators=(',', ':')); print('people.bin', os.path.getsize(os.path.join(OUT, 'people.bin')) // 1024, 'KB')
    for name in street.MORE: sex, w = name.split('/'); os.makedirs(os.path.join(OUT, 'cast'), exist_ok=True); print(name, single(os.path.join(work, name.replace('/', '_') + '.npz'), name, sex, {k: v for k, v in fit.items()}, os.path.join(OUT, 'cast', f'street-{sex}-{w.lower()}.bin')) // 1024, 'KB')
if __name__ == '__main__': main()
