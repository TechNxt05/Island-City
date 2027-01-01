"""Turns the coarse source animals into smooth, detailed ones that keep the same bones. Runs inside Blender's Python (bpy)."""
import bpy, bmesh, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
def clear(): bpy.ops.wm.read_factory_settings(use_empty=True)
def link(me, n='o'): o = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(o); return o
def baked(o): d = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(d), depsgraph=d); q = link(me); [q.vertex_groups.new(name=g.name) for g in o.vertex_groups]; bpy.data.objects.remove(o); return q
def co(me): a = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def put(me, a): me.vertices.foreach_set('co', a.ravel()); me.update()
def nrm(me): a = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('normal', a); return a.reshape(-1, 3)
def weights(o, nb):
    W = np.zeros((len(o.data.vertices), nb))
    for v in o.data.vertices:
        for g in v.groups:
            if g.group < nb: W[v.index, g.group] = g.weight
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)
def build(v, W, F, cls):
    """v: welded points, W: weight per bone, F: triangles, cls: material class per triangle."""
    me = bpy.data.meshes.new('d'); me.from_pydata([tuple(p) for p in v], [], [tuple(int(i) for i in f) for f in F]); [me.materials.append(bpy.data.materials.new(f'm{k}')) for k in range(6)]
    for p, c in zip(me.polygons, cls): p.material_index = int(c)
    o = link(me); [o.vertex_groups.new(name=str(b)) for b in range(W.shape[1])]
    for i, b in zip(*np.nonzero(W > .004)): o.vertex_groups[int(b)].add([int(i)], float(W[i, b]), 'REPLACE')
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.join_triangles(bm, faces=bm.faces, cmp_seam=False, cmp_sharp=False, cmp_uvs=False, cmp_vcols=False, cmp_materials=True, angle_face_threshold=.8, angle_shape_threshold=.9); bm.to_mesh(me); bm.free(); return o
def smooth(o, levels=2):
    """Catmull-Clark, first pushing the control points out so that the smooth skin still passes close to the original ones."""
    goal = co(o.data); n = len(goal)
    for _ in range(4):
        m = o.modifiers.new('s', 'SUBSURF'); m.levels = 2; m.subdivision_type = 'CATMULL_CLARK'; d = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(d); got = co(e.data)[:n]; o.modifiers.clear(); put(o.data, co(o.data) + (goal - got) * .62)
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = levels; return baked(o)
def thin(o, tris):
    o.data.calc_loop_triangles(); n = len(o.data.loop_triangles)
    if n > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; m.use_collapse_triangulate = True; o = baked(o)
    return o
def noise3(p):
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); h = lambda a: (np.sin(a[:, 0] * 127.1 + a[:, 1] * 311.7 + a[:, 2] * 74.7) * 43758.5453) % 1; r = 0
    for x in (0, 1):
        for y in (0, 1):
            for z in (0, 1): r = r + h(i + [x, y, z]) * (f[:, 0] if x else 1 - f[:, 0]) * (f[:, 1] if y else 1 - f[:, 1]) * (f[:, 2] if z else 1 - f[:, 2])
    return r
def fbm(p, o=3): return sum(noise3(p * 2 ** k + k * 7.3) / 2 ** (k + 1) for k in range(o)) / (1 - .5 ** o)
def faces(me):
    me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t); m = np.empty(len(me.loop_triangles), np.int32); me.loop_triangles.foreach_get('material_index', m); return t.reshape(-1, 3), m
def shade(me, reach):
    """How open to the sky each point is."""
    T = BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons]); g = [Vector((math.cos(i * 2.4) * math.sqrt(1 - z * z), z, math.sin(i * 2.4) * math.sqrt(1 - z * z))) for i in range(24) for z in [1 - 2 * (i + .5) / 24]]; r = np.empty(len(me.vertices))
    for v in me.vertices: s = 0; [s := s + (T.ray_cast(v.co + v.normal * reach * .02, d if d.dot(v.normal) > 0 else -d, reach)[0] is None) for d in g]; r[v.index] = s / 24
    return r
# eye: (up, forward) on the side of the head, radius, iris, slit pupil. mouth: line of (up, forward) from the lip corner to the nose.
DEF = {
 'rex': dict(eye=(5.72, 4.67, .098), iris=(222, 150, 40), slit=1, mouth=None, back=(74, 56, 42), side=(124, 94, 62), belly=(190, 164, 124), mark=(38, 30, 26), bands=1.5, fold=.030),
 'raptor': dict(eye=(1.405, 1.415, .034), iris=(236, 190, 50), slit=1, mouth=[(1.27, 1.36), (1.285, 1.48), (1.30, 1.66)], back=(62, 66, 58), side=(112, 112, 88), belly=(196, 180, 146), mark=(26, 28, 28), bands=7, fold=.006),
 'trike': dict(eye=(2.62, 2.98, .075), iris=(150, 92, 40), slit=0, mouth=[(2.02, 3.0), (2.0, 3.4), (2.12, 3.9)], back=(92, 82, 70), side=(134, 118, 98), belly=(184, 166, 136), mark=(58, 50, 46), bands=0, fold=.030),
 'stego': dict(eye=(1.63, 3.90, .045), iris=(120, 84, 40), slit=0, mouth=[(1.44, 3.86), (1.42, 4.05), (1.42, 4.3)], back=(74, 82, 52), side=(116, 118, 78), belly=(178, 166, 120), mark=(44, 50, 36), bands=1.8, fold=.024),
 'apato': dict(eye=(4.84, 9.92, .075), iris=(110, 74, 40), slit=0, mouth=[(4.62, 9.95), (4.58, 10.2), (4.60, 10.5)], back=(80, 88, 94), side=(118, 122, 122), belly=(168, 162, 148), mark=(58, 64, 72), bands=.55, fold=.055),
 'para': dict(eye=(4.27, 3.72, .06), iris=(190, 120, 40), slit=0, mouth=[(3.98, 3.75), (3.99, 4.0), (4.02, 4.4)], back=(104, 70, 44), side=(166, 124, 78), belly=(214, 194, 154), mark=(62, 42, 32), bands=2.6, fold=.022)}
def mix(a, b, k): return a + (np.asarray(b, float) - a) * np.asarray(k)[:, None]
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def seg(p, l):
    d = np.full(len(p), 9e9)
    for a, b in zip(l, l[1:]): a, b = np.array(a), np.array(b); t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); d = np.minimum(d, np.linalg.norm(p - a - t[:, None] * (b - a), axis=1))
    return d
def ball(c, side, r, slit, iris):
    P, C, F = [], [], []; N, M = 16, 9
    for i in range(M + 1):
        a = i / M * 1.9
        for j in range(N): u = j / N * 6.2832; x, y, z = math.cos(a), math.sin(a) * math.sin(u), math.sin(a) * math.cos(u); P.append((c[0] + side * x * r, c[1] + y * r, c[2] + z * r)); q = math.hypot(z * (3.2 if slit else 1.6), y * (1.1 if slit else 1.6)); k = math.hypot(z, y) if a < 1.57 else 1; C.append((8, 7, 8) if q < .5 else iris if k < .74 else tuple(int(v * .45) for v in iris) if k < .84 else (24, 20, 18))
    for i in range(M):
        for j in range(N): a, b, e, f = i * N + j, i * N + (j + 1) % N, (i + 1) * N + (j + 1) % N, (i + 1) * N + j; F += ([[a, b, e], [a, e, f]] if side < 0 else [[a, e, b], [a, f, e]])
    P = np.array(P); return P, (P - c) / r, np.array(C), np.array(F)
def sculpt(kid, v, B, W, L, I, nb, length, hi=16000, lo=2600):
    D = DEF[kid]; clear(); _, first, inv = np.unique((v * 500).round().astype(int), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); F = inv[I].reshape(-1, 3); w = np.zeros((len(first), nb)); [np.add.at(w, (np.arange(len(first)), B[first][:, k]), W[first][:, k]) for k in range(4)]; lv = np.unique(L).tolist(); c = np.array([lv.index(L[t[0]]) for t in I.reshape(-1, 3)]); P = v[first]
    # Small patches of the pale material are teeth, horns or plates (class -3); the large patch is the belly.
    if kid == 'rex': c[c == lv.index(max(lv))] = len(lv); lv.append(-3.0); red = (c == lv.index(-2.0)) & (P[F].mean(1)[:, 2] < 4.25); c[red] = lv.index(sorted(lv)[3])
    if kid in ('trike', 'stego'):
        want = lv.index(min(lv, key=lambda q: abs(q - {'trike': .1359, 'stego': .0757}[kid]))); par = {int(t): int(t) for t in np.where(c == want)[0]}
        def fd(x):
            while par[x] != x: par[x] = par[par[x]]; x = par[x]
            return x
        own = {}
        for t in par:
            for a in range(3):
                k = tuple(sorted((int(F[t][a]), int(F[t][(a + 1) % 3])))); 
                if k in own: par[fd(t)] = fd(own[k])
                own[k] = t
        size = {}; [size.__setitem__(fd(t), size.get(fd(t), 0) + 1) for t in par]; big = max(size.values()); lv.append(-3.0); print(kid, 'patches', sorted(size.values())[-6:], len(size))
        for t in par:
            if size[fd(t)] < big or kid == 'stego' and big < 200: c[t] = len(lv) - 1
    e = np.stack([np.linalg.norm(P[F[:, i]] - P[F[:, (i + 1) % 3]], axis=1) for i in range(3)], 1); area = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1) / 2; good = (area > 1e-9) & ~((e.max(1) > length * .13) & (2 * area / np.maximum(e.max(1), 1e-9) < length * .01)); print(kid, 'stray', int((~good).sum())); o = smooth(build(P, w, F[good], c[good])); me = o.data
    p, n = co(me), nrm(me); f, m = faces(me); cls = np.zeros(len(p)); cls[f.ravel()] = np.repeat([lv[k] for k in m], 3); hard = (cls == -1) | (cls == -2) if kid != 'para' else np.zeros(len(p), bool); horn = cls == -3
    if kid == 'trike': yz = p[:, 1:]; horn |= (seg(yz, [(2.86, 3.02), (3.5, 3.58)]) < .17) & (np.abs(p[:, 0]) > .12) | (seg(yz, [(2.5, 3.84), (2.78, 4.05)]) < .12)
    # Folds of loose skin and a slightly uneven surface; none on teeth, claws, horns and plates.
    q = p / D['fold'] / 14; soft = (~(hard | horn)).astype(float); fold = 1 - np.abs(fbm(q * [1, .55, 1.6], 3) * 2 - 1); lump = fbm(p / length * 26 + 3, 2) - .5; limb = step(.9, .2, np.abs(n[:, 1])); d = (fold ** 3 * -.75 * (.45 + .55 * limb) + lump * .9) * D['fold'] * soft; head = np.array([0, *D['eye'][:2]]); r = D['eye'][2]; near = np.linalg.norm(p[:, 1:] - head[1:], axis=1); d *= .25 + .75 * step(r * 3, r * 9, near)
    lid = np.exp(-((near - r * 1.25) / (r * .42)) ** 2) * (np.abs(n[:, 0]) > .25); d += lid * r * .55 * soft; line = np.zeros(len(p))
    if D['mouth']: line = np.exp(-(seg(p[:, 1:], D['mouth']) / (length * .0032)) ** 2) * (p[:, 2] > D['mouth'][0][1] - length * .01) * soft; d -= line * length * .0022
    p = p + n * d[:, None]; put(me, p); n = nrm(me); ao = shade(me, length * .09)
    # Colour: dark back, warm sides, pale belly, then bands and speckles.
    h = n[:, 1] * .75 + (fbm(p / length * 20, 2) - .5) * .7; col = mix(np.tile(np.array(D['side'], float), (len(p), 1)), D['back'], step(-.05, .75, h)); col = mix(col, D['belly'], step(-.12, -.62, h)); sp = fbm(p / length * 60 + 9, 3); col = mix(col, D['mark'], step(.56, .74, sp) * .45 * step(-.4, .2, h))
    if D['bands']: b = np.sin(p[:, 2] * D['bands'] * 3.1 + (fbm(p / length * 9, 3) - .5) * 9 + p[:, 1] * D['bands'] * .5); col = mix(col, D['mark'], step(.25, .8, b) * step(-.25, .35, h) * .72)
    if kid == 'raptor': k = step(1.3, 1.5, p[:, 2]) * step(1.32, 1.40, p[:, 1]); col = mix(col, (150, 62, 40), k * .7)
    if kid == 'rex': k = np.exp(-(near / .55) ** 2); col = mix(col, (128, 56, 38), k * .5)
    if kid == 'trike':
        fr = step(2.75, 3.1, p[:, 1]) * step(2.6, 1.9, p[:, 2]) * step(1.3, 1.8, p[:, 2]); s = np.sin(p[:, 0] * 7) * np.sin(p[:, 1] * 8 + 1); col = mix(col, (170, 84, 48), fr * step(-.1, .5, s) * .8); col = mix(col, (70, 44, 40), fr * step(.45, .75, s) * .8)
    if kid == 'para': cr = cls == -2; k = step(3.9, 2.6, p[:, 2]); col[cr] = mix(np.tile([186., 62, 40], (cr.sum(), 1)), (44, 72, 104), k[cr])
    if kid == 'stego': g = fbm(p * 5, 2); ht = step(1.6, 3.8, p[:, 1]); col[horn] = mix(np.tile([134., 112, 74], (horn.sum(), 1)), (168, 66, 40), (np.clip(ht * .75 + g * .5 - .15, 0, 1))[horn])
    elif kid == 'trike': col[horn] = mix(np.tile([198., 180, 146], (horn.sum(), 1)), (92, 76, 62), fbm(p[horn] * [9, 3, 9], 2) * .55)
    elif kid == 'rex': col[horn] = (224, 210, 176)
    if kid != 'para': col[cls == -2] = (126, 46, 44)
    col[cls == -1] = (26, 23, 22); col = mix(col, (24, 18, 16), np.clip(line * .85, 0, 1)); col = mix(col, (30, 24, 22), np.exp(-(near / (r * 1.25)) ** 4) * .35 * (np.abs(n[:, 0]) > .2)); col *= (.42 + .62 * ao)[:, None] * (1 - .16 * fold ** 4 * soft)[:, None]; gl = np.where(hard | horn, 0, 1); at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([col / 255, gl[:, None]], 1).ravel())
    T = BVHTree.FromPolygons([x.co.copy() for x in me.vertices], [tuple(x.vertices) for x in me.polygons]); ew = weights(o, nb); balls = []
    for s in (1, -1):
        hit = T.ray_cast(Vector((s * length, head[1], head[2])), Vector((-s, 0, 0)))[0]; cen = np.array([hit.x - s * r * .22, head[1], head[2]]); k = np.argmin(np.linalg.norm(co(me) - np.array(hit), axis=1)); balls.append((*ball(cen, s, r, D['slit'], D['iris']), ew[k]))
    out = []
    for want in (hi, lo):
        x = bpy.data.objects.new('x', me.copy()); bpy.context.scene.collection.objects.link(x); [x.vertex_groups.new(name=g.name) for g in o.vertex_groups]; x = thin(x, want); pp, nn, ww = co(x.data), nrm(x.data), weights(x, nb); cc = np.empty(len(pp) * 4); x.data.color_attributes['c'].data.foreach_get('color', cc); cc = cc.reshape(-1, 4); cc[:, :3] *= 255; ff, _ = faces(x.data)
        way = np.sign((np.cross(pp[ff[:, 1]] - pp[ff[:, 0]], pp[ff[:, 2]] - pp[ff[:, 0]]) * nn[ff[:, 0]]).sum())
        for P2, N2, C2, F2, w2 in balls: turn = np.sign((np.cross(P2[F2[:, 1]] - P2[F2[:, 0]], P2[F2[:, 2]] - P2[F2[:, 0]]) * N2[F2[:, 0]]).sum()); F2 = F2 if turn == way else F2[:, ::-1]; ff = np.concatenate([ff, F2 + len(pp)]); pp = np.concatenate([pp, P2]); nn = np.concatenate([nn, N2]); cc = np.concatenate([cc, np.concatenate([C2, np.full((len(C2), 1), .5)], 1)]); ww = np.concatenate([ww, np.tile(w2, (len(P2), 1))])
        bi = np.argsort(-ww, 1)[:, :4]; bw = np.take_along_axis(ww, bi, 1); bw /= bw.sum(1, keepdims=True); out.append((pp, nn, np.clip(cc[:, :3], 0, 255), (cc[:, 3] * 255).round(), bi, bw, ff.ravel())); bpy.data.objects.remove(x)
    return out
