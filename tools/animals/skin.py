"""Turns the soft shapes, or a coarse source mesh, into painted skins with bones. Runs inside Blender's Python."""
import bpy, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from sculpt import clear, link, build, smooth, thin, co, nrm, faces, shade, fbm, mix, step, seg, ball, weights, put
HI, LO = 7500, 1300
# Coats with a pattern need small, even triangles, because the colour sits on the corners.
EVEN = {'zebra': 15000, 'tiger': 15000, 'giraffe': 16000, 'deer': 15000, 'cow': 11000}
lin = lambda c: tuple(255 * (12.92 * v if v < .0031 else 1.055 * v ** (1 / 2.4) - .055) for v in c)
COATS = {'stag': dict(Main=(126, 82, 50), Main_Light=(196, 172, 138), Main_Dark=(84, 56, 38), Hooves=(40, 34, 32), Antler=(176, 150, 112), eye=(70, 40, 22)), 'deer': dict(Main=(174, 112, 62), Main_Light=(232, 212, 180), Main_Dark=(110, 72, 44), Hooves=(42, 36, 34)), 'fox': dict(Main=(206, 104, 40), Main_Light=(240, 232, 218), Main_Dark=(44, 34, 32)), 'wolf': dict(Main=(116, 114, 110), Main_Light=(196, 192, 182), Main_Dark=(70, 68, 68), Nose=(24, 22, 22)), 'horse': dict(Main=(124, 72, 40), Main_Light=(150, 96, 58), Main_Dark=(74, 44, 28), Hair=(36, 28, 26), Muzzle=(66, 50, 44), Hooves=(60, 52, 46)), 'cow': dict(Main=(236, 230, 220), Main_Dark=(48, 40, 38), Main_Light=(236, 226, 214), Muzzle=(206, 160, 146), Hooves=(62, 54, 48), Horns=(212, 200, 172)), 'alpaca': dict(Main=(226, 206, 176), Main_Light=(240, 228, 206), Main_Dark=(150, 122, 96), Hooves=(60, 52, 48))}
def girth(kid, b, bone): r = [max(p[2], p[3]) * min(p[6], 1) for p in b.p if p[4] == bone]; return max(r) * .85 if r else .05
def cells(p, size):
    """Distance between the nearest and second nearest of scattered points: 0 on the seams of a patchwork."""
    q = p / size; i = np.floor(q).astype(int); a = np.full(len(p), 9.); b = a.copy()
    for o in np.ndindex(3, 3, 3): c = i + np.array(o) - 1; h = lambda s: (np.sin(c @ np.array([127.1, 311.7, 74.7]) + s) * 43758.5453) % 1; d = np.linalg.norm(c + .2 + .6 * np.stack([h(0), h(2.1), h(4.3)], 1) - q, axis=1); b = np.where(d < a, a, np.minimum(b, d)); a = np.minimum(a, d)
    return b - a
def coat(kid, b, p, n, tag):
    """Colour of our own animals. Returns colour and what it is made of: 1 hide or fur, 0 horn, hoof or nose."""
    T = lambda *c: np.tile(np.array(c, float), (len(p), 1)); up = n[:, 1]; f = fbm(p * 7, 3); fine = fbm(p * 38, 2); is_ = lambda *t: np.isin(tag, t); al = np.ones(len(p)); x, y, z = p.T; ey, ez, er = b.eye; H = np.array(b.J['Head']); wob = (fbm(p * 5 + 3, 2) - .5)
    if kid == 'elephant': c = mix(T(128, 122, 116), (92, 88, 86), step(.4, .7, f)); c = mix(c, (150, 132, 112), step(.55, .8, fbm(p * 2.2, 3)) * .5); c = mix(c, (168, 130, 118), is_('ear', 'trunk') * step(.45, .75, fine) * .5); c[is_('tusk')] = (236, 226, 200); al[is_('tusk')] = 0
    elif kid == 'giraffe': d = cells(p * [1, .85, 1], .21); k = step(.09, .16, d + (fine - .5) * .03); body = ~is_('head', 'muzzle', 'horn', 'ear'); low = step(.75, 1.05, y); c = mix(T(236, 212, 164), (158, 94, 44), k * body * low * (1 - step(-.45, -.8, up)) * (.8 + .4 * f)); c = mix(c, (190, 140, 88), ~body * .45); c = mix(c, (112, 66, 36), is_('mane') * .85); c[is_('horn')] = (92, 66, 48); c = mix(c, (52, 40, 34), is_('tuft'))
    elif kid == 'zebra':
        front = step(.5, .75, z); a = np.where(is_('leg', 'low'), y * 9.5, np.where(is_('neck', 'mane', 'head', 'muzzle'), (y * .72 + z * .7) * 10, (z * 7.5 + (y - 1) * 3.2 * step(0, -.45, z)))); s = np.sin((a + wob * 1.3) * math.pi); c = mix(T(240, 236, 228), (30, 26, 26), step(-.12, .12, s - .25 * step(-.3, -.8, up))); c = mix(c, (34, 28, 28), step(H[2] + .26, H[2] + .34, z) * (y < H[1])); c = mix(c, (34, 28, 28), is_('tuft')); hoof = y < .055; c[hoof] = (44, 38, 36)
    elif kid in ('lion', 'lioness', 'tiger'):
        t = kid == 'tiger'; c = mix(T(*((222, 134, 52) if t else (206, 162, 102))), (184, 98, 36) if t else (176, 130, 78), step(.3, .9, up) * .7 + (f - .5) * .4); c = mix(c, (246, 236, 218) if t else (232, 208, 168), step(-.25, -.75, up)); c = mix(c, (248, 240, 226), is_('muzzle', 'chin') * (.95 if t else .7))
        if t: r = np.where(is_('neck', 'head', 'muzzle', 'ear'), z * 15 + np.abs(x) * 4, np.where(is_('leg', 'low', 'tail', 'tuft'), y * 13 + z * 3, z * 9.5)); s = np.sin((r + wob * 1.6 + np.sin(y * 7 + z * 3) * .35) * math.pi); c = mix(c, (30, 22, 20), step(.45, .62, s + (fine - .5) * .2) * (1 - step(-.35, -.85, up)) * ~is_('muzzle', 'chin', 'foot')); c = mix(c, (250, 246, 236), np.exp(-((np.hypot(np.abs(x) - .07, y - ey - .035)) / .028) ** 2) * (z > ez - .12))
        if kid == 'lion': m = is_('mane'); c[m] = mix(np.tile((142., 86, 42), (m.sum(), 1)), (58, 34, 24), step(.35, .75, f)[m]); c = mix(c, (60, 38, 28), is_('tuft') * (fbm(p * 9, 2) > .3))
        nose = np.array([0, H[1] - .035 * (1.05 if kid == 'lion' else 1), 9]); front = z > z.max() - .035 * (1 if kid != 'lion' else 1.05); k = front & (np.abs(x) < .034) & (np.abs(y - (H[1] - .03)) < .024); c[k] = (156, 84, 76) if t else (74, 48, 44); al[k] = 0; c = mix(c, (52, 34, 30), np.exp(-((y - (H[1] - .083)) / .008) ** 2) * (z > ez + .035) * .8); inner = is_('ear') & (n[:, 2] > .3); c[inner] = mix(c[inner], (222, 196, 170), np.full(inner.sum(), .6))
    elif kid == 'rhino': c = mix(T(134, 130, 126), (104, 98, 94), step(.4, .7, f)); c = mix(c, (156, 138, 118), step(.5, .8, fbm(p * 2.5 + 8, 3)) * .5); h = is_('horn'); c[h] = (92, 82, 72); al[h] = 0
    elif kid == 'bear': c = mix(T(98, 66, 44), (62, 42, 30), step(.35, .8, f)); c = mix(c, (150, 112, 78), is_('muzzle') * .8); c = mix(c, (128, 90, 58), step(.4, 1, up) * .35)
    elif kid == 'panda': dark = is_('leg', 'low', 'foot', 'ear') | (np.abs(z - b.J['Shoulders'][2]) < .17 + wob * .1) & ~is_('head', 'muzzle'); c = mix(T(240, 236, 226), (30, 28, 30), dark.astype(float)); c = mix(c, (30, 28, 30), step(1.12, .92, np.hypot((z - ez + .012) / .068, (y - ey + .016) / .07)) * (z > H[2]) * (np.abs(x) > .06)); c *= (.92 + .16 * f)[:, None]
    else: c = mix(T(236, 230, 216), (206, 196, 176), step(.4, .75, f)); face = is_('head', 'muzzle', 'ear', 'low', 'foot'); c[face] = (70, 62, 58) if False else (206, 190, 170)
    if kid in ('bear', 'panda', 'sheep'): k = (z > z.max() - .03) & (np.abs(x) < .036) & (y > np.array(b.p and H)[1] - .17); c[k] = (26, 22, 22); al[k] = 0
    if kid in ('elephant', 'rhino'): k = is_('foot') & (n[:, 2] > .5) & (y < .1) & (y > .015); c[k] = (188, 176, 156); al[k] = 0
    if kid in ('giraffe', 'sheep'): k = y < (.09 if kid == 'giraffe' else .035); c[k] = (52, 44, 40); al[k] = 0
    return c * (.9 + .2 * fine)[:, None], al
def done(kid, o, nb, eye, balls_iris, slit=0):
    me = o.data; T = BVHTree.FromPolygons([x.co.copy() for x in me.vertices], [tuple(x.vertices) for x in me.polygons]); balls = []
    if eye:
        ey, ez, r = eye; L = np.ptp(co(me), axis=0).max(); ew = weights(o, nb)
        for s in (1, -1):
            hit = T.ray_cast(Vector((s * L, ey, ez)), Vector((-s, 0, 0)))[0]
            if hit is None: print(kid, 'NO EYE'); continue
            c = np.array([hit.x - s * r * .3, ey, ez]); balls.append((*ball(c, s, r, slit, balls_iris), ew[np.argmin(np.linalg.norm(co(me) - np.array(hit), axis=1))]))
    out = []
    for want in (EVEN.get(kid, HI), LO * (2 if kid in EVEN else 1)):
        x = bpy.data.objects.new('x', me.copy()); bpy.context.scene.collection.objects.link(x); [x.vertex_groups.new(name=g.name) for g in o.vertex_groups]; x = thin(x, want); pp, nn, ww = co(x.data), nrm(x.data), weights(x, nb); cc = np.empty(len(pp) * 4); x.data.color_attributes['c'].data.foreach_get('color', cc); cc = cc.reshape(-1, 4); cc[:, :3] *= 255; ff, _ = faces(x.data); way = np.sign((np.cross(pp[ff[:, 1]] - pp[ff[:, 0]], pp[ff[:, 2]] - pp[ff[:, 0]]) * nn[ff[:, 0]]).sum())
        for P2, N2, C2, F2, w2 in balls: turn = np.sign((np.cross(P2[F2[:, 1]] - P2[F2[:, 0]], P2[F2[:, 2]] - P2[F2[:, 0]]) * N2[F2[:, 0]]).sum()); F2 = F2 if turn == way else F2[:, ::-1]; ff = np.concatenate([ff, F2 + len(pp)]); pp = np.concatenate([pp, P2]); nn = np.concatenate([nn, N2]); cc = np.concatenate([cc, np.concatenate([C2, np.full((len(C2), 1), .5)], 1)]); ww = np.concatenate([ww, np.tile(w2, (len(P2), 1))])
        bi = np.argsort(-ww, 1)[:, :4]; bw = np.take_along_axis(ww, bi, 1); bw /= bw.sum(1, keepdims=True); out.append((pp, nn, np.clip(cc[:, :3], 0, 255), np.clip(cc[:, 3] * 255, 0, 255).round(), bi, bw, ff.ravel())); bpy.data.objects.remove(x)
    return out
def paint(me, col, al): at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([np.clip(col, 0, 255) / 255, al[:, None]], 1).ravel())
def even(b, E, G, tris):
    """Grid step that yields about this many triangles."""
    h = (np.prod(G - E) / 1.2e5) ** (1 / 3); q = np.stack(np.meshgrid(*[np.arange(E[i], G[i] + h, h) for i in range(3)], indexing='ij'), -1); D = b.dist(q); area = (np.abs(D) < h).sum() * h * h / 2; return (area * 2.05 / tris) ** .5
def carved(kid, b, names):
    from skimage.measure import marching_cubes
    clear(); E = np.array([[p[0] - max(p[2], p[3]) for p in b.p], [p[1] - max(p[2], p[3]) for p in b.p]]).reshape(-1, 3).min(0) - .06; G = np.array([[p[0] + max(p[2], p[3]) for p in b.p], [p[1] + max(p[2], p[3]) for p in b.p]]).reshape(-1, 3).max(0) + .06; h = (np.prod(G - E) / 1.5e6) ** (1 / 3); h = h if kid not in EVEN else even(b, E, G, EVEN[kid]); ax = [np.arange(E[i], G[i] + h, h) for i in range(3)]; q = np.stack(np.meshgrid(*ax, indexing='ij'), -1).astype(np.float32); D = b.dist(q)
    if kid in ('sheep', 'lion', 'bear', 'panda'):
        near = np.abs(D) < h * 5; p = q[near].astype(float); s = {'sheep': .02, 'lion': .035, 'bear': .012, 'panda': .009}[kid]; t = b.tags(p); amp = np.where(np.isin(t, ['mane']), 1, .0) if kid == 'lion' else np.where(np.isin(t, ['body', 'neck', 'wool', 'leg', 'tail']), 1, 0. if kid == 'sheep' else .3); D[near] += (fbm(p * ([14, 5, 14] if kid == 'lion' else [19, 19, 19] if kid == 'sheep' else [16, 8, 16]), 2) - .5) * 2 * s * amp
    v, f, _, _ = marching_cubes(D, 0, spacing=(h, h, h)); v = v + E; floor = v[:, 1].min(); me = bpy.data.meshes.new('b'); me.from_pydata(v.tolist(), [], f.tolist()); o = link(me); [o.vertex_groups.new(name=n) for n in names]
    m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = 2; d = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(o.evaluated_get(d), depsgraph=d); o.modifiers.clear(); put(me, co(me2)); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = 1 if kid in EVEN else min(1, HI * 1.6 * 2 / len(f)); d = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(d), depsgraph=d); bpy.data.objects.remove(o); o = link(me); [o.vertex_groups.new(name=n) for n in names]
    p, n = co(me), nrm(me); vol = sum((p[t[0]] @ np.cross(p[t[1]], p[t[2]])) for t in faces(me)[0]); 
    if vol < 0: me.flip_normals(); n = nrm(me)
    W = b.weigh(p, names, .035 * np.ptp(p[:, 1]) ** .8)
    for i, j in zip(*np.nonzero(W)): o.vertex_groups[int(j)].add([int(i)], float(W[i, j]), 'REPLACE')
    c, al = coat(kid, b, p, n, b.tags(p)); ao = shade(me, np.ptp(p[:, 2]) * .12); ey, ez, r = b.eye; near = np.hypot(p[:, 1] - ey, p[:, 2] - ez); c = mix(c, (26, 20, 18), np.exp(-(near / (r * 1.45)) ** 4) * .8 * (np.abs(n[:, 0]) > .2)); c *= (.5 + .55 * ao)[:, None]; paint(me, c, al); return done(kid, o, len(names), b.eye, {'lion': (206, 150, 50), 'lioness': (206, 150, 50), 'tiger': (214, 176, 60)}.get(kid, (62, 40, 26)))
def smoothed(kid, v, W, F, C, bind):
    clear(); _, first, inv = np.unique((v * 900 / np.ptp(v[:, 1])).round().astype(int), axis=0, return_index=True, return_inverse=True); f = inv.ravel()[F]; ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2]); f = f[ok]; names = sorted(set(C)); cls = np.array([names.index(c) for c in C])[ok]; print(kid, names); eye = np.isin(np.array(names)[cls], [x for x in names if 'Eye' in x and 'Lighter' not in x]); P = v[first]
    pts = P[f[eye].ravel()]; pts = pts[pts[:, 0] > 0]; e = (pts[:, 1].mean(), pts[:, 2].mean(), max(np.ptp(pts[:, 1]), np.ptp(pts[:, 2])) * .5) if len(pts) else None
    D = COATS[kid]; cc = lambda n: D.get(n, D.get('Main_Light' if 'Light' in n else 'Main_Dark' if 'Dark' in n or 'Eye' in n else 'Main')); me_cols = np.array([D['Main_Dark'] if 'Eye' in n else cc(n) for n in names], float)
    if kid == 'stag': me_cols = np.array([STAG(P, f[cls == i], n, D) for i, n in enumerate(names)], float)
    while len(names) > 6: a = len(names) - 1; cls[cls == a] = 0; names.pop()
    o = smooth(build(P, W[first], f, cls)); me = o.data; p, n = co(me), nrm(me); ff, m = faces(me); col = np.zeros((len(p), 3)); cnt = np.zeros(len(p)); np.add.at(col, ff.ravel(), np.repeat(me_cols[m], 3, 0)); np.add.at(cnt, ff.ravel(), 1); col /= np.maximum(cnt, 1)[:, None]; ed = np.concatenate([ff[:, [0, 1]], ff[:, [1, 2]], ff[:, [2, 0]]])
    for _ in range(3): s = col.copy(); k = np.ones(len(p)); np.add.at(s, ed[:, 0], col[ed[:, 1]]); np.add.at(k, ed[:, 0], 1); col = s / k[:, None]
    H = np.ptp(p[:, 1]); fine = fbm(p / H * 60, 2); fl = fbm(p / H * 9, 3); up = n[:, 1]; body = p[:, 1] > H * .3
    if kid == 'cow': col = mix(col, (52, 42, 38), step(.52, .56, fbm(p * 1.7 + 11, 2)) * (np.abs(col - np.array(D['Main'])).sum(1) < 40))
    if kid == 'deer': s = cells(p, .1); k = step(.34, .44, s) * (up > -.1) * body * (p[:, 2] < bind['Neck'][2]); col = mix(col, (246, 234, 208), k * .85)
    if kid in ('stag', 'wolf', 'fox', 'horse', 'deer'): col = mix(col, (246, 236, 216) if kid == 'fox' else (206, 190, 164), step(-.35, -.85, up) * body * .55); col *= (1 - .22 * step(.55, 1, up) * (fl > .3))[:, None]
    al = np.ones(len(p)); [al.__setitem__(ff[m == i].ravel(), 0.) for i, q in enumerate(names) if q in ('Hooves', 'Nose', 'Antler', 'Horns')]
    col *= (.88 + .24 * fine)[:, None] * (.9 + .2 * fl)[:, None] * (.5 + .55 * shade(me, H * .16))[:, None]; paint(me, col, al); print(kid, 'eye', e); return done(kid, o, W.shape[1], e and (e[0], e[1], max(e[2] * .8, H * .011)), {'wolf': (210, 160, 60), 'fox': (196, 120, 40)}.get(kid, (62, 38, 24)))
def STAG(P, f, n, D):
    if n == 'Antler': return D['Antler']
    y = P[f.ravel()][:, 1].mean() / np.ptp(P[:, 1]); return {'Material.001': D['Main'], 'Material.003': D['Main_Light'], 'Material': D['Main_Dark'], 'Material.010': (24, 20, 20), 'Material.011': D['Hooves']}.get(n, D['Main'])
def photo(kid, lod, path):
    clear(); p, n, c, a, _, _, f = lod; me = bpy.data.meshes.new('q'); me.from_pydata([(x, -z, y) for x, y, z in p.tolist()], [], f.reshape(-1, 3).tolist()); at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([(c / 255) ** 2.2, np.ones((len(c), 1))], 1).ravel()); me.shade_smooth(); o = link(me); m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; q = nt.nodes.new('ShaderNodeVertexColor'); q.layer_name = 'c'; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .8; nt.links.new(q.outputs[0], b.inputs[0]); me.materials.append(m)
    S = bpy.context.scene; L = np.ptp(p, axis=0).max(); mid = Vector((0, -(p[:, 2].max() + p[:, 2].min()) / 2, p[:, 1].max() / 2)); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); cam.location = mid + Vector((1.6, -1.15, .35)) * L * 1.05; cam.rotation_euler = (mid - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 60; S.camera = cam; s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 3.5; s.rotation_euler = (.7, .5, .2); S.collection.objects.link(s); w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .65, .8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .8; S.world = w
    S.render.engine = 'CYCLES'; S.cycles.samples = 12; S.cycles.device = 'CPU'; S.cycles.use_denoising = False; S.render.threads_mode = 'FIXED'; S.render.threads = 3; S.render.resolution_x, S.render.resolution_y = 420, 340; S.render.filepath = path; bpy.ops.render.render(write_still=True)
