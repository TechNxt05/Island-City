"""Writes src/entities/handMap.ts: for points of the left and right hand, their place in the skin picture and on the standard body.
Bodies with photographed skin store only the picture place, and the fingers need the other. MakeHuman base mesh (CC0).
Usage: python tools/people/hands.py <folder with base.obj>"""
import base64, os, sys
import numpy as np
V, T, P, g = [], [], set(), ''
for l in open(os.path.join(sys.argv[1], 'base.obj'), encoding='utf8'):
    a = l.split()
    if not a: continue
    if a[0] == 'v': V.append([float(x) for x in a[1:4]])
    elif a[0] == 'vt': T.append([float(x) for x in a[1:3]])
    elif a[0] == 'g': g = a[1]
    elif a[0] == 'f' and g == 'body': P |= {tuple(int(q) for q in x.split('/')[:2]) for x in a[1:]}
V, T, out = np.array(V), np.array(T), []
for s in (1, -1):
    H = np.array([(v - 1, t - 1) for v, t in sorted(P) if np.linalg.norm(V[v - 1] * [s, 1, 1] - [4.45, 1.95, 2.35]) < 1.0]); xyz, uv = V[H[:, 0]] * [s, 1, 1], T[H[:, 1]]; key = np.hstack([xyz, uv * 1.5]); pick = [0]; d = np.linalg.norm(key - key[0], axis=1)
    while len(pick) < min(700, len(H)): i = int(d.argmax()); pick.append(i); d = np.minimum(d, np.linalg.norm(key - key[i], axis=1))
    out.append(np.column_stack([uv[pick, 0], 1 - uv[pick, 1], xyz[pick] / 8.9])); print(len(H), len(pick), 'furthest point left out', d.max().round(3))
b = base64.b64encode((np.vstack(out) * 32767).round().astype('<i2').tobytes()).decode(); f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/entities/handMap.ts')
open(f, 'w', newline='\n').write(f"/** Made by tools/people/hands.py from the MakeHuman base mesh (CC0). {len(out[0])} points of the left hand, then as many of the right: picture place, then place on the standard body. */\nexport const HAND_MAP = '{b}';\n"); print(len(b), 'characters')
