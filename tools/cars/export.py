"""Builds vehicles and writes public/assets/cars.json + cars.bin.   python export.py [name ...]
Needs Blender's Python module (pip install bpy==4.2.0). Each vehicle is saved in tools/cars/out first, so one can be rebuilt alone."""
import sys, os, json, time, random
from kit import *
import car, fleet, bikes, special
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
CLEAR = {'glass', 'lens'}
SKINS = {'lens', 'paint', 'glass', 'trim', 'gap', 'tail', 'chrome', 'darkchrome', 'lamp', 'lampin', 'amber', 'bulb', 'plastic', 'bedliner', 'white', 'black', 'blue', 'yellow', 'red'}
random.seed(4); RAYS = []
while len(RAYS) < 28:
    v = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))); RAYS.append(v.normalized())

COLOUR = [None]
def thin(o, want):
    me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles)
    if n > want: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = want / n; m.use_collapse_triangulate = True; apply(o)
    return o
def corners(o, trees, keep=None):
    """Triangles as (position, normal, material) corners. Skin panels take the normal of the smooth shape they were cut from."""
    me = o.data; me.set_sharp_from_angle(angle=math.radians(38)); me.calc_loop_triangles(); cn = me.corner_normals; out = []; memo = {}; mats = [m.name for m in me.materials]
    for t in me.loop_triangles:
        m = mats[t.material_index]
        if keep and not keep(m): continue
        fn = t.normal
        if t.area < 1e-9: continue
        for vi, li in zip(t.vertices, t.loops):
            p = me.vertices[vi].co; n = cn[li].vector
            if trees and m in SKINS:
                q = memo.get(vi) or memo.setdefault(vi, surface_normal(trees, p))
                if q and q[1] < .07: n = q[0] if q[0].dot(fn) > .78 else fn
            out.append((p.copy(), n.copy(), m))
    return out
def shade_corners(parts):
    """How open each point is to the sky and surroundings, from rays against the whole vehicle and the ground."""
    V, T = [], []
    for c in parts:
        for i in range(0, len(c), 3):
            if c[i][2] in CLEAR: continue
            b = len(V); V += [c[i][0], c[i + 1][0], c[i + 2][0]]; T.append((b, b + 1, b + 2))
    bvh = BVHTree.FromPolygons(V, T); memo = {}
    def f(p, n):
        k = (round(p.x, 2), round(p.y, 2), round(p.z, 2), round(n.x, 1), round(n.y, 1), round(n.z, 1)); r = memo.get(k)
        if r is None:
            o = p + n * .012; hitn = tot = 0.
            for d in RAYS:
                w = d.dot(n)
                if w < 0: d = -d; w = -w
                tot += w; h = bvh.ray_cast(o, d, .9)
                if h[0]: hitn += w * (1 - (h[3] / .9)**2 * .8)
                elif d.z < 0 and o.z / -d.z < .6: hitn += w * .55
            r = memo[k] = 1 - hitn / tot
        return r
    return f
def pack(c, ao, blob, pivot=(0, 0, 0)):
    """Converts corners to the game's axes and appends them to the binary."""
    P = np.array([[-p.x, p.z, p.y] for p, _, _ in c], float); lo, hi = P.min(0), P.max(0); span = np.where(hi - lo < 1e-6, 1, hi - lo); Q = np.round((P - lo) / span * 65535).astype(np.uint16); seen, idx, pos, nor, col = {}, [], [], [], []
    for i, (p, n, m) in enumerate(c):
        rgb, sid = MATS[m]; rgb = COLOUR[0] if m == 'paint' and COLOUR[0] else rgb; k = 1. if m in ('glass', 'lens', 'bulb', 'lamp') else (.72 + .28 * min(1, ao(p, n) * 1.2)) if m == 'paint' else .30 + .70 * min(1, ao(p, n) * 1.12); nn = tuple(int(round(v * 127)) for v in (-n.x, n.z, n.y)); cc = tuple(int(q * k) // 3 * 3 for q in rgb); key = (*Q[i], *nn, *cc, sid); j = seen.get(key)
        if j is None: j = seen[key] = len(pos); pos.append(Q[i]); nor.append(nn); col.append((*cc, 255 - sid))
        idx.append(j)
    I = np.array(idx, np.uint32).reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])].reshape(-1); assert len(pos) < 65536, len(pos)
    def put(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return o
    return dict(n=len(pos), t=len(I), min=lo.round(5).tolist(), max=hi.round(5).tolist(), pivot=[-pivot[0], pivot[2], pivot[1]], p=put(np.array(pos, np.uint16)), m=put(np.array(nor, np.int8)), c=put(np.array(col, np.uint8)), i=put(I.astype(np.uint16)))

def make(name):
    t = time.time(); S = dict(car.BASE, **fleet.CARS[name]); blob = bytearray(); rec = {}; N = S['budget']; COLOUR[0] = S['colour']; reset(); car._ins.clear(); A = car.build(S, 0); tr = tree(*A['solids'])
    body = thin(join(A['body'], 'body'), N.get('body', 19000)); fit = thin(join(A['fit'], 'fit'), N.get('fit', 3600)); inside = thin(join(A['inside'], 'inside'), N.get('inside', 3200)); B = corners(body, tr); near = [c for c in B if c[2] not in CLEAR] + corners(fit, None) + corners(inside, None); panes = [c for c in B if c[2] in CLEAR] + (corners(join(A['glass'], 'lens'), tr) if A['glass'] else [])
    W = corners(thin(A['wheel'], N.get('wheel', 3000)), None); W1 = corners(thin(copy(A['wheel']), 420), None); ao = shade_corners([near]); rec['body'] = pack(near, ao, blob); rec['glass'] = pack(panes, ao, blob); aw = shade_corners([W]); D = corners(A['driver'], None); rec['driver'] = pack(D, shade_corners([D]), blob)
    for tag, C in (('wheel', W), ('low-wheel', W1)):
        L = pack(C, aw, blob); R = dict(L, turn=1)   # the right side is the same shape turned round
        for fb, y in (('front', S['WB_F']), ('back', S['WB_R'])):
            for sd, x, q in (('left', -S['TRACK'], L), ('right', S['TRACK'], R)): rec[f'{tag}-{fb}-{sd}'] = dict(q, pivot=[-x, S['TYRE'], y])
    reset(); car._ins.clear(); A = car.build(S, 1); tr = tree(*A['solids']); b1 = join([*A['body'], *A['fit'], *A['glass']], 'b1'); b2 = copy(b1)
    for key, o, want in (('body1', b1, N.get('body1', 4600)), ('body2', b2, N.get('body2', 800))): C = corners(thin(o, want), tr); rec[key] = pack(C, shade_corners([C]), blob)
    json.dump(rec, open(os.path.join(OUT, name + '.json'), 'w')); open(os.path.join(OUT, name + '.bin'), 'wb').write(blob); FAILED and print('FAILED', FAILED); print(name, {k: v['t'] // 3 for k, v in rec.items() if 'back' not in k and 'right' not in k}, len(blob) // 1024, 'KB', round(time.time() - t), 's', flush=True)

def make_bike(name):
    t = time.time(); reset(); blob = bytearray(); P, w, r = bikes.BIKES[name](); body = join(P, 'body'); low = copy(body); B = corners(thin(body, 11000), None); ao = shade_corners([B]); rec = dict(body=pack(B, ao, blob)); C = corners(thin(low, 1100), None); rec['body1'] = pack(C, ao, blob); lw = copy(w); W = corners(thin(w, 2200), None); aw = shade_corners([W]); rec['tyre'] = pack(W, aw, blob); rec['low-tyre'] = pack(corners(thin(lw, 260), None), aw, blob)
    json.dump(rec, open(os.path.join(OUT, name + '.json'), 'w')); open(os.path.join(OUT, name + '.bin'), 'wb').write(blob); print(name, {k: v['t'] // 3 for k, v in rec.items()}, len(blob) // 1024, 'KB', round(time.time() - t), 's', flush=True)

def make_special(name):
    t = time.time(); reset(); blob = bytearray(); A = special.SPECIAL[name](); body = join(A['body'], 'body'); b1, b2 = copy(body), copy(body); B = corners(thin(body, 16000), None); ao = shade_corners([B]); rec = dict(body=pack(B, ao, blob)); D = corners(A['driver'], None); rec['driver'] = pack(D, shade_corners([D]), blob)
    for fb in ('front', 'back'):
        x, y, z = A['pos'][fb]; low = copy(A[fb]); W = corners(thin(A[fb], 2800), None); aw = shade_corners([W])
        for tag, C in (('wheel', W), ('low-wheel', corners(thin(low, 420), None))):
            L = pack(C, aw, blob)
            for sd, q, px in (('left', L, -x), ('right', dict(L, turn=1), x)): rec[f'{tag}-{fb}-{sd}'] = dict(q, pivot=[-px, z, y])
    for key, o, want in (('body1', b1, 4200), ('body2', b2, 900)): rec[key] = pack(corners(thin(o, want), None), ao, blob)
    json.dump(rec, open(os.path.join(OUT, name + '.json'), 'w')); open(os.path.join(OUT, name + '.bin'), 'wb').write(blob); print(name, {k: v['t'] // 3 for k, v in rec.items() if 'right' not in k}, len(blob) // 1024, 'KB', round(time.time() - t), 's', flush=True)

if __name__ == '__main__':
    for n in sys.argv[1:]:
        if n != '--only': (make_bike if n in bikes.BIKES else make_special if n in special.SPECIAL else make)(n)
    if '--only' in sys.argv: sys.exit()   # several can run side by side; merge afterwards with no names
    full, idx = bytearray(), {}
    for f in sorted(os.listdir(OUT)):
        if not f.endswith('.json'): continue
        n = f[:-5]; base = len(full); full += open(os.path.join(OUT, n + '.bin'), 'rb').read()
        while len(full) % 4: full.append(0)
        idx['auto/' + n] = {k: dict(v, **{q: v[q] + base for q in 'pmci'}) for k, v in json.load(open(os.path.join(OUT, f))).items()}
    A = os.path.join(HERE, '../../public/assets'); json.dump(idx, open(os.path.join(A, 'cars.json'), 'w'), separators=(',', ':')); import gzip; z = gzip.compress(bytes(full), 9, mtime=0); open(os.path.join(A, 'cars.bin'), 'wb').write(z); print('total', len(full) // 1024, 'KB, compressed', len(z) // 1024, 'KB')
