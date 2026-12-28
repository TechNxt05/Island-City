"""Bakes weapon models (Quaternius Ultimate Gun Pack, CC0) into public/assets/guns.bin and guns.json.
Barrel ends up along -X and the top along +Z, which is how a right hand holds things in the people's rest pose.
Usage: python tools/bake-guns.py <gun pack .zip>"""
import json, os, struct, sys, zipfile
import numpy as np
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets')
# game name: (file, length in metres)
PICK = {'pistol': ('Pistol_1', 0.24), 'shotgun': ('Shotgun_1', 0.88), 'rifle': ('AssaultRifle_1', 0.72), 'tranq': ('SniperRifle_1', 0.98)}
srgb = lambda c: 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055
z = zipfile.ZipFile(sys.argv[1]); names = {n.rsplit('/', 1)[-1]: n for n in z.namelist()}; blob = bytearray(); index = {}
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
for key, (f, length) in PICK.items():
    mats, cur = {}, None
    for l in z.read(names[f + '.mtl']).decode().splitlines():
        w = l.split()
        if w[:1] == ['newmtl']: cur = w[1]
        elif w[:1] == ['Kd']: mats[cur] = [min(255, int(255 * (srgb(float(c)) * 1.15 + 0.03))) for c in w[1:4]]
    v, tri, col = [], [], []
    for l in z.read(names[f + '.obj']).decode().splitlines():
        w = l.split()
        if w[:1] == ['v']: v.append([float(c) for c in w[1:4]])
        elif w[:1] == ['usemtl']: cur = w[1]
        elif w[:1] == ['f']:
            i = [int(c.split('/')[0]) - 1 for c in w[1:]]
            for k in range(1, len(i) - 1): tri.append((i[0], i[k], i[k + 1])); col.append(mats[cur])
    v = np.array(v); s = length / np.ptp(v[:, 0]); v = np.stack([-v[:, 0], v[:, 2], v[:, 1]], 1) * s; tri = np.array(tri); col = np.array(col)
    fn = np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    P = v[tri].reshape(-1, 3); N = np.repeat(fn, 3, 0); C = np.repeat(np.concatenate([col, np.full((len(col), 1), 255)], 1), 3, 0); k = np.concatenate([(P * 1e5).round(), (N * 40).round(), C], 1); _, a, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); P, N, C = P[a], N[a], C[a]; idx = inv.ravel()
    lo, hi = P.min(0), P.max(0); q = ((P - lo) / np.maximum(hi - lo, 1e-9) * 65535).round().astype('<u2')
    index[key] = {'body': {'n': len(P), 't': len(idx), 'min': lo.round(5).tolist(), 'max': hi.round(5).tolist(), 'pivot': [0, 0, 0], 'p': put(q), 'm': put((N * 127).round().astype('i1')), 'c': put(C.astype('u1')), 'i': put(idx.astype('<u2'))}}; print(key, len(P), 'verts', len(idx) // 3, 'tris', lo.round(2), hi.round(2))
open(os.path.join(OUT, 'guns.bin'), 'wb').write(__import__('gzip').compress(bytes(blob), 9, mtime=0)); json.dump(index, open(os.path.join(OUT, 'guns.json'), 'w'), separators=(',', ':')); print(len(blob) // 1024, 'KB')
