"""Photo-textured people: MakeHuman bodies wearing the community's modelled clothes, hair and skins (CC0 and CC-BY, see public/CREDITS.txt).
Usage: python tools/people/real.py <makehuman data> <asset packs> <work folder> [people|street|textures|name ...]
Each person in an outfit is one mesh using up to four pictures: skin, head (hair, eyes, brows), clothes and the relief of the clothes."""
import glob, gzip, json, os, re, struct, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import body, wear, shape, heroes, cut
from body import BONES
from shape import tris, near, ramp
from mathutils.bvhtree import BVHTree
from mathutils import Vector
OUT = os.path.join(HERE, '..', '..', 'public', 'assets', 'cast')
SKIN, HAIR, CLOTH, LEATHER, EYE, LASH, SHINE, PILE = range(8)  # what a point is made of; +8 recoloured, +16 * slot, +128 textured
HEAD = BONES.index('Head')

# ---- reading the packs
class Asset:
    def __init__(s, packs, name):
        f = [q for q in glob.glob(f'{packs}/**/{glob.escape(name)}/*.mhclo', recursive=True)]; assert f, 'missing ' + name; f = f[0]; d = os.path.dirname(f); t = open(f, encoding='utf8', errors='ignore').read(); assert 'AGPL' not in t, name + ' has an unclear licence'
        g = lambda k, t=t: (re.search(r'^\s*' + k + r'[ \t]+(.+)$', t, re.M) or [0, ''])[1].strip(); s.name = name; s.scale = [tuple(float(x) for x in g(a + '_scale').split()) or usual for a, usual in zip('xyz', ((3924, 10589, 3.1474), (1524, 4370, 5.7236), (1892, 3946, 1.9557)))]; I, W, D, dele = [], [], [], set(); mode = None
        for l in t.splitlines():
            a = l.split()
            if not a or a[0][0] == '#': continue
            if a[0] in ('verts', 'delete_verts', 'weights'): mode = a[0]; continue
            if mode == 'verts':
                if re.match(r'^-?\d+$', a[0]) and len(a) == 9: I.append([int(x) for x in a[:3]]); W.append([float(x) for x in a[3:6]]); D.append([float(x) for x in a[6:]])
                elif len(a) == 1 and re.match(r'^\d+$', a[0]): I.append([int(a[0])] * 3); W.append([1, 0, 0]); D.append([0, 0, 0])
                # anything else between the rows, such as a material line, is passed over
            elif mode == 'delete_verts':
                r = [x for x in a]; i = 0
                while i < len(r):
                    if i + 2 < len(r) and r[i + 1] == '-': dele.update(range(int(r[i]), int(r[i + 2]) + 1)); i += 3
                    else: dele.add(int(r[i])) if r[i].isdigit() else None; i += 1
        assert I, name + ' has no points: ' + f; s.I, s.W, s.D, s.dele = np.array(I), np.array(W), np.array(D), dele; s.F, s.uv, _ = obj(os.path.join(d, g('obj_file'))); m = os.path.join(d, g('material')); m = open(m, encoding='utf8', errors='ignore').read() if os.path.isfile(m) else ''
        s.tint = None; s.dir = d; s.pic = [os.path.join(d, g(k, m)) if g(k, m) else None for k in ('diffuseTexture', 'normalmapTexture')]
    def fit(s, P):
        k = np.array([abs(P[int(a), i] - P[int(b), i]) / r for i, (a, b, r) in enumerate(s.scale)]); return (P[s.I] * s.W[:, :, None]).sum(1) + s.D * k
    def weights(s, W): w = np.maximum((W[s.I] * s.W[:, :, None]).sum(1), 0); return w / np.maximum(w.sum(1, keepdims=True), 1e-9)
def obj(f, group=None):
    F, T, vt, g, n = [], [], [], '', 0
    for l in open(f, encoding='utf8', errors='ignore'):
        a = l.split()
        if not a: continue
        if a[0] == 'v': n += 1
        elif a[0] == 'vt': vt.append((float(a[1]), float(a[2])))
        elif a[0] == 'g': g = a[1] if len(a) > 1 else ''
        elif a[0] == 'f' and (group is None or g == group):
            q = [x.split('/') for x in a[1:]]; v = [int(x[0]) - 1 for x in q]; u = [vt[int(x[1]) - 1] for x in q]
            for i in range(1, len(v) - 1): F.append([v[0], v[i], v[i + 1]]); T.append([u[0], u[i], u[i + 1]])
    return np.array(F), np.array(T), n

class Piece:
    """Welded points, triangles, and a texture place for each corner."""
    def __init__(s, P, W, F, uv, kind, slot=0, tint=None, gain=1.0, name=''): s.P, s.W, s.F, s.uv, s.kind, s.slot, s.tint, s.gain, s.name = P, W, F, uv, kind, slot, tint, gain, name; s.N = None; s.col = None; s.X = None
    def pick(s, keep):
        F = s.F[keep]; u, inv = np.unique(F, return_inverse=True); p = Piece(s.P[u], s.W[u], inv.reshape(-1, 3), s.uv[keep], s.kind, s.slot, s.tint, s.gain, s.name); p.N = None if s.N is None else s.N[u]; p.col = None if s.col is None else s.col[u]; p.X = None if s.X is None else s.X[u]; return p
    def normals(s):
        a, b, c = s.P[s.F[:, 0]], s.P[s.F[:, 1]], s.P[s.F[:, 2]]; fn = np.cross(b - a, c - a); n = np.zeros_like(s.P)
        for k in range(3): np.add.at(n, s.F[:, k], fn)
        return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    def simplify(s, most):
        """Fewer triangles, with the pictures still in place."""
        r = most / max(1, len(s.F)); s.N = s.normals() if s.N is None else s.N
        if r >= .98: return s
        import bpy
        m = bpy.data.meshes.new('t'); m.from_pydata(s.P.tolist(), [], s.F.tolist()); l = m.uv_layers.new(name='u')
        if len(m.polygons) != len(s.F): bpy.data.meshes.remove(m); return s
        l.data.foreach_set('uv', s.uv.reshape(-1)); o = bpy.data.objects.new('t', m); bpy.context.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = r; d.use_collapse_triangulate = True; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); P = np.array([v.co[:] for v in e.vertices]); F = np.array([p.vertices[:] for p in e.polygons]); uv = np.zeros(len(e.loops) * 2); e.uv_layers[0].data.foreach_get('uv', uv); L = np.array([p.loop_indices[:] for p in e.polygons]); uv = uv.reshape(-1, 2)[L]
        bpy.data.objects.remove(o); bpy.data.meshes.remove(m); i = near(P, s.P)[0]; q = Piece(P, s.W[i], F, uv, s.kind, s.slot, s.tint, s.gain, s.name); q.N = s.N[i]; q.col = None if s.col is None else s.col[i]; q.X = None if s.X is None else s.X[i]; return q
    def thin(s, most, seed=1):
        """Hair is made of loose cards: drops some and widens the rest, instead of melting them together."""
        if len(s.F) <= most: s.N = s.normals() if s.N is None else s.N; return s
        lab = islands(s.F, len(s.P)); ids, n = np.unique(lab[s.F[:, 0]], return_counts=True)
        if len(ids) < 12 or n.max() > most * .5: return s.simplify(most)
        rest = most / len(s.F); q = s.simplify(max(most, int(len(s.F) * .55))) if rest < .55 else s; lab = islands(q.F, len(q.P)); ids, n = np.unique(lab[q.F[:, 0]], return_counts=True)
        if len(q.F) > most: o = np.random.default_rng(seed).permutation(len(ids)); c = np.cumsum(n[o]); keep = set(ids[o[c <= most]].tolist()); k = len(q.F) / most; q = q.pick(np.array([x in keep for x in lab[q.F[:, 0]]])); lab = islands(q.F, len(q.P)); u, inv = np.unique(lab, return_inverse=True); c = np.stack([np.bincount(inv, q.P[:, a]) / np.bincount(inv) for a in range(3)], 1)[inv]; q.P = c + (q.P - c) * [min(1.5, k ** .5), 1, min(1.5, k ** .5)]
        return q
def islands(F, n):
    p = np.arange(n)
    while True:
        m = p[F].min(1); q = p.copy(); [np.minimum.at(q, F[:, k], m) for k in range(3)]; q = q[q]
        if (q == p).all(): return p
        p = q
def ring(F, n, on, times=1):
    """Shrinks a marked area by some rows of points."""
    for _ in range(times): bad = (~on)[F].any(1); on = on.copy(); on[F[bad].ravel()] = False
    return on
def under(P, N, F, covers, reach, lift=.0004):
    """Which points lie closely below one of the covers."""
    on = np.zeros(len(P), bool)
    for q in covers:
        t = BVHTree.FromPolygons(q.P.tolist(), q.F.tolist())
        for i in np.where(~on)[0]:
            if t.ray_cast(Vector(P[i] - N[i] * lift * 12), Vector(N[i]), reach)[0] is not None: on[i] = True
    return on

# ---- pictures
def boxes(A):
    """The used part of each picture."""
    u = A.uv.reshape(-1, 2); a, b = np.clip(u.min(0) - .004, 0, 1), np.clip(u.max(0) + .004, 0, 1); return a, b
def layout(cells):
    """cells: (width share, height share), biggest first. Returns places in 0..1 on a grid of quarters."""
    full = np.zeros((4, 4), bool); at = []
    for w, k in cells:
        W, H = round(w * 4), round(k * 4); spot = next(((x, y) for y in range(5 - H) for x in range(5 - W) if not full[y:y + H, x:x + W].any()), None); assert spot, cells; x, y = spot; full[y:y + H, x:x + W] = True; at.append((x / 4, y / 4, w, k))
    return at
def placed(A, at):
    """Corner places inside the shared picture, top row first."""
    a, b = boxes(A); u = (np.clip(A.uv, a, b) - a) / (b - a); x, y, w, k = at; return np.stack([x + (.004 + u[:, :, 0] * .992) * w, y + (.004 + (1 - u[:, :, 1]) * .992) * k], 2)
def load(f, A=None, size=None, mode='RGBA'):
    from PIL import Image; Image.MAX_IMAGE_PIXELS = None; i = Image.open(f).convert(mode)
    if A is not None: a, b = boxes(A); W, H = i.size; i = i.crop((int(a[0] * W), int((1 - b[1]) * H), max(1, int(np.ceil(b[0] * W))), max(1, int(np.ceil((1 - a[1]) * H)))))
    return i.resize(size, Image.LANCZOS) if size else i
def bleed(i):
    """Spreads colour into the empty parts, so edges do not go dark at a distance."""
    from PIL import Image, ImageFilter; a = np.asarray(i).astype(float); w = a[:, :, 3:] / 255; out = a[:, :, :3] * w; tot = w.copy(); res = out.copy(); have = w.copy()
    for r in (2, 6, 18, 54): f = lambda x: np.asarray(Image.fromarray(np.clip(x, 0, 255).astype('u1')).filter(ImageFilter.GaussianBlur(r))).astype(float); c = f(out); m = f(np.repeat(w, 3, 2) * 255) / 255; fill = c / np.maximum(m, .004); k = np.clip(1 - have, 0, 1) * (m[:, :, :1] > .006); res = res + fill * k; have = have + k
    return Image.fromarray(np.dstack([np.clip(res / np.maximum(have, .001), 0, 255), a[:, :, 3]]).astype('u1'), 'RGBA')
def mean_light(A):
    i = np.asarray(load(A.pic[0], A, (128, 128))).astype(float) / 255; w = i[:, :, 3] > .5; l = i[:, :, :3] @ [.3, .59, .11]; return float(np.clip(np.median(l[w]) if w.any() else .5, .012, .95))
def pale(A, i):
    """Clothes painted almost black, brought to mid grey so they can be given a colour."""
    from PIL import Image, ImageFilter; k = mean_light(A); a = np.asarray(i).astype(float); l = np.asarray(Image.fromarray(a[:, :, :3].dot([.3, .59, .11]).astype('u1')).filter(ImageFilter.GaussianBlur(1))).astype(float) / 255; g = np.clip(.5 * (l + .10) / (k + .10), 0, 1) * 255; return Image.fromarray(np.dstack([g, g, g, a[:, :, 3]]).astype('u1'), 'RGBA')
def gain(A, tint): k = mean_light(A); return .5 if tint is not None and k < .10 else max(k, .03)
def relief(A, size):
    """The relief picture of a garment, or one guessed from its light and dark."""
    from PIL import Image, ImageFilter
    if A.pic[1] and os.path.isfile(A.pic[1]):
        try: n = np.asarray(load(A.pic[1], A, size, 'RGB')).astype(float); return Image.fromarray(np.clip(n, 0, 255).astype('u1'))
        except Exception: pass
    g = load(A.pic[0], A, size).convert('L'); a = np.asarray(g.filter(ImageFilter.GaussianBlur(1.2))).astype(float) - np.asarray(g.filter(ImageFilter.GaussianBlur(14))).astype(float); gx, gy = np.gradient(a, axis=1), np.gradient(a, axis=0); return Image.fromarray(np.clip(np.dstack([128 - gx * 9, 128 + gy * 9, np.full(a.shape, 235)]), 0, 255).astype('u1'))
def sheet(items, W, H, f, bump=None, q=84):
    from PIL import Image; S = Image.new('RGBA', (W, H)); B = Image.new('RGB', (W // 2, H // 2), (128, 128, 255))
    for A, (x, y, w, k) in items:
        z = (round(w * W), round(k * H)); i = load(A.pic[0], A, z); i = pale(A, i) if A.tint is not None and mean_light(A) < .10 else i; S.paste(bleed(i) if np.asarray(i)[:, :, 3].min() < 250 else i, (round(x * W), round(y * H)))
        if bump: B.paste(relief(A, (z[0] // 2, z[1] // 2)), (round(x * W / 2), round(y * H / 2)))
    S.save(f, 'WEBP', quality=q, method=6, exact=True)
    if bump: B.save(bump, 'WEBP', quality=q, method=6)
def skin_sheet(h, f, out, size):
    """Skin of head, arms and lower legs only; everything clothes always cover is filled with a plain tone."""
    from PIL import Image, ImageDraw, ImageFilter; F, uv, _ = obj(os.path.join(h.dir, '3dobjs/base.obj'), 'body'); C = h.base[F].mean(1); arm = h.weight[F][:, :, [7, 8, 9, 11, 12, 13]].sum(2).mean(1); bare = (C[:, 1] > 4.75) | (arm > .5) | (C[:, 1] < -1.5); i = load(f, None, (size, size), 'RGB'); m = Image.new('L', (size, size)); d = ImageDraw.Draw(m)
    for t in uv[bare]: d.polygon([(u * size, (1 - v) * size) for u, v in t], fill=255, outline=255)
    m = m.filter(ImageFilter.MaxFilter(9)); a = np.asarray(i).astype(float); k = np.asarray(m) > 0; edge = Image.new('L', (size, size)); d = ImageDraw.Draw(edge); [d.polygon([(u * size, (1 - v) * size) for u, v in t], fill=255) for t in uv[(C[:, 1] > 4.75) & (C[:, 1] < 5.4) & (arm < .3) & (C[:, 2] > 0)]]; tone = np.median(a[np.asarray(edge) > 0], 0); plain = Image.new('RGB', (size, size), tuple(int(x) for x in tone)); m = m.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(size / 90)); Image.composite(i, plain, m).save(out, 'WEBP', quality=86, method=6)

# ---- dressing
def head_items(packs, p):
    """Hair, beard, brows, lashes and eyes with their places in the head picture."""
    hs = [Asset(packs, n) for n in p.get('hair', [])]; eye = Asset(packs, 'low-poly'); eye.pic = [glob.glob(f'{packs}/makehuman_system_assets/eyes/**/{p["eye"]}_eye.png', recursive=True)[0], None]; brow = Asset(packs, p['brow']); lash = Asset(packs, p.get('lash', 'eyelashes01')); cells = [(.5, 1.0)] + [(.25, .5), (.25, .25), (.25, .25), (.25, .5)][:0]
    at = [(0, 0, .5, 1), (.5, 0, .25, .5), (.75, 0, .25, .25), (.75, .25, .25, .25), (.5, .5, .25, .5), (.75, .5, .25, .5)]; its = []
    if hs: its.append((hs[0], at[0], HAIR))
    its += [(eye, at[1], EYE), (brow, at[2], LASH), (lash, at[3], LASH)] + [(b, at[4 + i], HAIR) for i, b in enumerate(hs[1:3])]; return its
SHARE = {'full': (1, .5), 'big': (.5, .5), 'mid': (.5, .25), 'small': (.25, .25)}
def wear_items(packs, o):
    A = [Asset(packs, g['use']) for g in o]; order = sorted(range(len(o)), key=lambda i: -SHARE[o[i].get('size', 'big')][0] * 10 - SHARE[o[i].get('size', 'big')][1]); at = layout([SHARE[o[i].get('size', 'big')] for i in order]); back = dict(zip(order, at)); 
    for a, g in zip(A, o): a.tint = g.get('tint')
    return [(A[i], back[i], o[i]) for i in range(len(o))]
def hairs(q, h, s, J):
    """Hair follows the head; ends below the chin lean on the shoulders."""
    chin = s.place([0, 6.3, 1.0])[0][1]; k = ramp(chin - q.P[:, 1], .0, .16)[:, None] * .65; w = np.zeros((len(q.P), 20)); w[:, HEAD] = 1; b = s.suit.W[near(q.P, s.suit.P)[0]]; q.W = w * (1 - k) + b * k; return q
def dressed(h, packs, p, o, bones, heel=0.0, seed=1, extra=None):
    sex = p['sex']; g = 'male' if sex == 'men' else 'female'; J, k = bones[sex]; V = h.features(h.shape(g, p['race'], p['age'], p['muscle'], p['weight']), cut.GRACE[sex]); V = h.features(V, p.get('face', {})); V0 = wear.average(h, sex); size = np.ptp(h.joints(V0)[[5, 16], 1]) / np.ptp(h.joints(V)[[5, 16], 1])
    s = wear.Tailor(h, V, k * size, J, seed, sex == 'women', head=1.0, heel=heel); s.mine = True; s.fine = 1.6; s.dense = 1; P = s.P; W = h.weight; wi = wear_items(packs, o); hi = head_items(packs, p); cl = []
    for A, at, q in wi:
        kind = q.get('kind', CLOTH); c = Piece(A.fit(P), A.weights(W), A.F, placed(A, at), kind, q.get('slot', 0), q.get('tint'), gain(A, q.get('tint')), A.name); c.uv0 = A.uv
        if q.get('ease'): c.P = c.P + c.normals() * q['ease']
        if q.get('long'): y = c.P[:, 1]; k = ramp(y.min() + .20 - y, 0, .20); c.P = c.P + c.normals() * (.004 * k)[:, None] - np.array([0, 1, 0]) * (q['long'] * k)[:, None]
        if q.get('over', 0) < 0: c = low(c)
        if q.get('hat'): c.W = np.tile(np.eye(20)[HEAD], (len(c.P), 1))
        c.dele = A.dele; c.over = q.get('over', 0); c.most = q.get('most', 6500); cl.append(c)
    if extra: extra(s)
    # what lies under what: skin under everything, and inner layers under outer ones
    F, uv, _ = obj(os.path.join(h.dir, '3dobjs/base.obj'), 'body'); uv = np.stack([uv[:, :, 0], 1 - uv[:, :, 1]], 2); b = Piece(P, W, F, uv, SKIN); X = b.X = face_weights(h); N = b.normals(); hide = np.zeros(len(P), bool)
    for c in cl: hide[[i for i in c.dele if i < len(P)]] = True
    ids = np.unique(F); far = under(P[ids], N[ids], None, [c for c in cl if not any(x in c.name for x in ('hat', 'fedora', 'cap'))] + [Piece(q.P, q.W, q.F, None, CLOTH) for q in s.parts if len(q.F) > 40 and getattr(q, 'worn', 0)], .05); cov = np.zeros(len(P), bool); cov[ids] = far; head = P[:, 1] > s.place([0, 6.1, .8])[0][1]; cov &= ~head; hide |= ring(F, len(P), cov, 2)
    C = h.base; inner = (C[:, 1] > 6.35) & (C[:, 1] < 6.95) & (C[:, 2] < .85) & (np.abs(C[:, 0]) < .3) & (C[:, 2] > .3); hide |= inner; b = b.pick(~hide[F].all(1)); C = C[np.unique(F[~hide[F].all(1)])]
    for i, c in enumerate(cl):
        top = [d for d in cl if d.over > c.over]
        if top: n = c.normals(); on = ring(c.F, len(c.P), under(c.P, n, c.F, top, .035), 2); keep = ~on[c.F].all(1); m, dl, ov = c.most, c.dele, c.over; cl[i] = c = c.pick(keep); c.most, c.dele, c.over = m, dl, ov; n = c.normals(); on = under(c.P, n, c.F, top, .02); c.P = c.P - n * (.004 * on)[:, None]
    vests = [Piece(q.P, q.W, q.F, None, CLOTH) for q in s.parts if getattr(q, 'worn', 0) > .025]
    for i, c in enumerate(cl):
        if vests and c.slot in (1, 4): n = c.normals(); on = under(c.P, n, c.F, vests, .06); k = soft(c.F, on.astype(float), 2); m, dl, ov = c.most, c.dele, c.over; c.P = c.P - n * (.010 * k)[:, None]; cl[i] = c = c.pick(~ring(c.F, len(c.P), on, 3)[c.F].all(1)); c.most, c.dele, c.over = m, dl, ov
    domes = [q for q in s.parts if len(q.F) > 60 and q.W[:, HEAD].mean() > .9 and np.ptp(q.P[:, 2]) > .15]
    # head: hair with its colour, scalp and jaw shaded where hair grows
    hc = np.array(p['col'], float); hp = []; hat = any(q.get('hat') for q in o) or domes
    for A, at, kind in hi:
        q = Piece(A.fit(P), None, A.F, placed(A, at), kind, 0 if kind == EYE else 6 if 'brow' in A.name else 5, None if kind == EYE else hc * (1 if kind == HAIR else .8), mean_light(A) if kind != EYE else 1, A.name); q = hairs(q, h, s, J) if kind == HAIR else q
        if q.W is None: q.W = np.tile(np.eye(20)[HEAD], (len(q.P), 1))
        if kind != HAIR or 'beard' in A.name or 'moustache' in A.name: q.X = np.maximum((X[A.I] * A.W[:, :, None]).sum(1), 0)
        if kind == HAIR and hat and 'beard' not in A.name:
            for c in cl:
                if any(x in c.name for x in ('hat', 'fedora', 'cap')): q = beneath(q, c, b)
            for c in domes: q = beneath(q, c, b)
        if len(q.F): hp.append(q)
    b.col = np.ones((len(b.P), 3)); H = [q for q in hp if q.kind == HAIR]
    if H: m = b.P[:, 1] > s.place([0, 6.2, 1])[0][1]; on = np.zeros(len(b.P), bool); on[m] = under(b.P[m], b.normals()[m], None, H, .03); w = soft(b.F, on.astype(float), 3)[:, None] * .72; b.col = b.col * (1 - w) + np.minimum(1, hc / [.62, .45, .36]) * w
    if p.get('crop'): f = wear.hairline(C); w = (ramp(f, -.02, .14) * p['crop'])[:, None]; b.col = b.col * (1 - w) + np.minimum(1, hc / [.5, .36, .28]) * w
    if p.get('stubble'): x = np.abs(C[:, 0]); w = (ramp(7.10 - C[:, 1], 0, .3) * ramp(C[:, 1], 6.0, 6.35) * ramp(C[:, 2], .3, .7) * (1 - ramp(.30 - np.hypot(x, (C[:, 1] - 6.6) * 2.2), 0, .06)) * p['stubble'])[:, None]; b.col = b.col * (1 - w) + np.array([.52, .52, .55]) * w
    return s, b, cl, hp
def low(c):
    """Boots under wide trousers: only what shows below the hem."""
    d = c.pick((c.P[:, 1] < c.P[:, 1].min() + .135)[c.F].any(1)); return d
def beneath(q, hat, b):
    """Hair under a hat lies flat on the head; the rest shows below the brim."""
    m = np.ptp(hat.P[:, [0, 2]], axis=0); lo = np.percentile(hat.P[:, 1], 25); i, _ = near(q.P, b.P); n = b.normals()[i]; k = ramp(q.P[:, 1], lo - .035, lo - .005)[:, None]; q.P = q.P * (1 - k) + (b.P[i] + n * .0025) * k; q.N = None; high = q.P[:, 1] > lo + .02; return q.pick(~high[q.F].all(1))
def soft(F, f, times):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); d = np.maximum(np.bincount(e.ravel(), minlength=len(f)), 1)
    for _ in range(times): m = np.bincount(e[:, 0], f[e[:, 1]], len(f)) + np.bincount(e[:, 1], f[e[:, 0]], len(f)); f = (f + m / d) / 2
    return f

def faced(W, X):
    """Hands the head's share of a point on to eyelids, jaw, eyes and brows."""
    x = X * W[:, HEAD:HEAD + 1]; w = np.hstack([W, x]); w[:, HEAD] -= x.sum(1); return np.maximum(w, 0)
def points(ps, old):
    """All pieces as one list of points, split where the pictures are, then the few parts still made in code."""
    P, N, C, W, col, tag, F, k = [], [], [], [], [], [], [], 0
    for q in ps:
        n = q.normals() if q.N is None else q.N; key = np.column_stack([q.F.reshape(-1, 1), (q.uv.reshape(-1, 2) * 32767).round()]); u, inv = np.unique(key, axis=0, return_inverse=True); i = u[:, 0].astype(int); P.append(q.P[i]); N.append(n[i]); C.append(np.column_stack([np.clip(u[:, 1:] / 32767, 0, 1), np.full(len(u), q.gain)])); W.append(q.W[i] if q.X is None else faced(q.W[i], q.X[i])); c = np.ones((len(q.P), 3)) if q.col is None else q.col; c = c * (1 if q.tint is None else np.array(q.tint)); col.append(c[i]); tag.append(np.full(len(u), 128 + 16 * q.slot + q.kind + (8 if q.tint is not None else 0))); F.append(inv.reshape(-1, 3) + k); k += len(u)
    for q in old:
        P.append(q.P); N.append(q.normals() if q.N is None else q.N); C.append(q.C / 8.9); W.append(q.W); c = np.broadcast_to(q.col, (len(q.P), 3)); from_ = np.clip(c, 0, 1); col.append(np.where(from_ <= .0031308, from_ * 12.92, 1.055 * np.maximum(from_, 1e-9) ** (1 / 2.4) - .055)); tag.append(np.full(len(q.P), q.kind + 16 * q.slot)); F.append(q.F + k); k += len(q.P)
    W = [w if w.shape[1] == 26 else np.hstack([w, np.zeros((len(w), 6))]) for w in W]; return np.vstack(P), np.vstack(N), np.vstack(C), np.vstack(W), np.vstack(col), np.concatenate(tag), np.vstack(F)
def one(folder, packs, work, name):
    h = body.Human(folder); who, look = name.split('/'); street = who in ('men', 'women'); r = cut.STREET[name] if street else None; p = r['who'] if street else cut.PEOPLE[who]; sex = p['sex']; bones = {sex: wear.skeleton(h, sex)}; o, heel, extra = cut.outfit(r['wear'] if street else look, sex); s, b, cl, hp = dressed(h, packs, p, o, bones, heel, sum(map(ord, who)), extra); lv = {}; fine = .42 if street else 1.0
    head = b.W[:, [HEAD, 4]].sum(1) > .5; on = head[b.F].all(1); parts = [q for q in (b.pick(on), b.pick(~on)) if len(q.F)]; near_ = []
    for i, q in enumerate(parts): near_.append(q.simplify((9000 if i == 0 else 5000) * fine))
    for c in cl: near_.append(c.simplify(c.most * fine))
    for q in hp: near_.append(q.thin(15000 if not street else 4500) if q.kind == HAIR else q.simplify(1e9 if not street else 220))
    old = [q.simplify(q.keep) for q in s.parts]; far = [enough(q) if i > 1 and q.kind not in (HAIR, EYE) and not street else q.simplify(200 if i == 1 else 420) for i, q in enumerate(x for x in near_ if x.kind != LASH)]; far = [q.thin(420) if q.kind == HAIR else q for q in far]; ofar = [q.simplify(min(1, q.far / q.keep)) for q in s.parts if q.far > 0]
    for k, (ps, od) in {'': (near_, old), '#far': (far, ofar)}.items():
        P, N, C, W, col, tag, F = points(ps, od); ao = shape.shade(P, N, F); kind = tag % 8; hair = (tag >= 128) & np.isin(kind, [HAIR, LASH]); ao = np.where(hair, .62 + .38 * ao, np.where((tag >= 128) & np.isin(kind, [SKIN, EYE]), .55 + .45 * ao, .42 + .58 * ao)); lv[k] = (P, N, C, W, np.clip(col * ao[:, None], 0, 1), tag, F)
    np.savez(os.path.join(work, name.replace('/', '_') + '.npz'), up=s.raise_, face=json.dumps(face_marks(h, s.P, fitted(h, sex))), **{f'{k}|{j}': v for k, t in lv.items() for j, v in enumerate(t)}); return f"{name}: {len(lv[''][6])} near, {len(lv['#far'][6])} far"

FACE = ('lids', 'under', 'jaw', 'eyeL', 'eyeR', 'brow')
def face_weights(h):
    """How much each point of the head follows the eyelids, lower lids, jaw, each eye and the brows."""
    raw = json.load(open(os.path.join(h.dir, 'rigs/default_weights.mhw')))['weights']; X = np.zeros((len(h.base), 6)); use = [['orbicularis03.L', 'orbicularis03.R'], ['orbicularis04.L', 'orbicularis04.R'], ['jaw', 'special04', 'oris01', 'oris02', 'oris06.L', 'oris06.R', 'oris07.L', 'oris07.R'] + [k for k in raw if k.startswith('tongue')], ['eye.L'], ['eye.R'], ['oculi01.L', 'oculi01.R']]
    for i, names in enumerate(use):
        for n in names:
            a = np.array(raw.get(n, []))
            if len(a): np.add.at(X[:, i], a[:, 0].astype(int), a[:, 1])
    t = X.sum(1, keepdims=True); return X / np.maximum(t, 1)
def face_marks(h, P, fit):
    """Where a face turns: eye centres, jaw hinge, and how far the lids travel, on the finished skeleton."""
    import moves; J0, J1, q = fit; put = lambda p: moves.qrot(q[HEAD], np.atleast_2d(p) - J0[HEAD]) + J1[HEAD]; eye = {s: P[np.unique(h.faces[f'helper-{s}-eye'])].mean(0) for s in 'lr'}; jaw = P[h.jv[h.bones['jaw']['head']]].mean(0); X = face_weights(h); ids = np.unique(h.faces['body']); c = eye['l']; d = P[ids] - c; mid = np.abs(d[:, 0]) < .005; a = np.degrees(np.arctan2(d[:, 1], d[:, 2])); front = (d[:, 2] > .004) & (np.hypot(d[:, 1], d[:, 2]) < .022); up = a[mid & front & (X[ids, 0] > .6)]; lo = a[mid & front & (X[ids, 1] > .6)]
    return {'l': put(eye['l'])[0].round(5).tolist(), 'r': put(eye['r'])[0].round(5).tolist(), 'jaw': put(jaw)[0].round(5).tolist(), 'shut': round(float(up.min() - lo.max()), 2) if len(up) and len(lo) else 30}
def fitted(h, sex):
    """How the shape's rest pose turns into the one the moves were made for, read back from the moves already in the game."""
    import moves; J, _ = wear.skeleton(h, sex); T = np.array(json.load(open(os.path.join(OUT, '..', 'people.json')))['skeletons'][sex]['rest']); a = {b: i for i, b in enumerate(BONES)}; q = {}
    for b in BONES: q[b] = moves.between(J[a[moves.AIM[b]]] - J[a[b]], T[a[moves.AIM[b]]] - T[a[b]]) if b in moves.AIM else q['LowerArm' + b[4:]] if b.startswith('Hand') else np.array([0, 0, 0, 1.0])
    return J, T, np.array([q[b] for b in BONES])
def area(q): a, b, c = (q.P[q.F[:, i]] for i in range(3)); return np.linalg.norm(np.cross(b - a, c - a), axis=1).sum() / 2
def enough(q):
    """A simple version for far away that still covers what the full one does."""
    for n in (420, 700, 1100, 1700, 2600):
        r = q.simplify(n); P = q.P[::3]; gap = near(P, np.vstack([r.P[r.F].mean(1), r.P] + [(r.P[r.F[:, i]] + r.P[r.F[:, (i + 1) % 3]]) / 2 for i in range(3)]))[1]
        if .86 < area(r) / area(q) < 1.15 and np.percentile(gap, 97) < .09: break
    return r
def lighter(P, F, tag, most=560):
    """Seen from afar: drops the smallest loose bits (chain links, straps, strands) of any material that is still heavy, but never much of its area."""
    _, w = np.unique((P * 5000).round().astype(int), axis=0, return_inverse=True); lab = islands(w.reshape(-1)[F], int(w.max()) + 1)[w.reshape(-1)][F[:, 0]]; keep = np.ones(len(F), bool); t = tag[F[:, 0]]; area = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1)
    for k in np.unique(t):
        m = np.flatnonzero(t == k)
        if len(m) <= most: continue
        u, inv, n = np.unique(lab[m], return_inverse=True, return_counts=True); size = np.bincount(inv, area[m]); order = np.argsort(-size); c = np.cumsum(n[order]); a = np.cumsum(size[order]) - size[order]; good = np.zeros(len(u), bool); good[order[(c <= most) | (np.arange(len(u)) < 2) | (a < .9 * size.sum())]] = True; keep[m[~good[inv]]] = False
    return F[keep]
def encode(d, lv, fit, sex, put):
    import moves, bake
    P, N, C, W, col, tag, F = [d[f'{lv}|{j}'] for j in range(7)]; F = lighter(P, F, tag) if lv else F; J0, J1, tq = fit; W26 = W; W = W[:, :20].copy(); W[:, HEAD] += W26[:, 20:].sum(1); P = sum(W[:, i:i + 1] * (moves.qrot(tq[i], P - J0[i]) + J1[i]) for i in range(20)); N = sum(W[:, i:i + 1] * moves.qrot(tq[i], N) for i in range(20)); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); o = np.argsort(-W26, 1)[:, :4]; w = np.take_along_axis(W26, o, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); wq = (np.floor(w * 255) // 6 * 6).astype(int); wq[:, 0] += 255 - wq.sum(1); rgba = np.column_stack([(np.clip(col, 0, 1) * 255).round(), tag]).astype(int); can = (np.clip(C, -1, 1) * 32767).round().astype(int); N = (N * 127 / 4).round() * 4
    seen, first = np.unique(F.ravel(), return_index=True); perm = seen[np.argsort(first)]; rank = np.zeros(len(P), int); rank[perm] = np.arange(len(perm)); F = rank[F]; P, N, can, o, wq, rgba = (x[perm] for x in (P, N, can, o, wq, rgba)); assert len(P) < 65536, len(P)
    return {'skel': sex, **({'face': json.loads(str(d['face']))} if 'face' in d and not lv else {}), **({'up': round(float(d['up']), 4)} if d['up'] else {}), 'v': len(P), 't': int(F.size), 'packed': 1, 'scale': 1 / 4096, 'pos': put(bake.pack((P * 4096).round())), 'nor': put(np.clip(N, -127, 127).astype('i1')), 'col': put(rgba.astype('u1')), 'bone': put(o.astype('u1')), 'weight': put(wq.astype('u1')), 'canon': put(bake.pack(can)), 'idx': put(bake.pack(F.reshape(-1, 1)))}
def write(npz, name, sex, fit, file, tex):
    blob = bytearray(); info = {}; d = np.load(npz)
    def put(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return o
    for lv in ('', '#far'): info[name + lv] = {**encode(d, lv, fit[sex], sex, put), 'tex': tex}
    j = json.dumps(info, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(file, 'wb').write(gzip.compress(struct.pack('<I', len(j)) + j + bytes(blob), 9, mtime=0)); return os.path.getsize(file)
def pictures(h, packs, job):
    """One shared picture: skin, head or clothes."""
    kind, key, street = job; f = lambda n: os.path.join(OUT, n + '.webp'); k = 1024 if street else 2048
    if kind == 'skin': n = glob.glob(f'{packs}/**/skins/{key}/*.mhmat', recursive=True)[0]; t = open(n, encoding='utf8', errors='ignore').read(); g = re.search(r'^\s*diffuseTexture\s+(.+)$', t, re.M)[1].strip(); skin_sheet(h, os.path.join(os.path.dirname(n), g), f(('s-' if street else '') + 'skin-' + key), k)
    elif kind == 'head': p = cut.STREET[key]['who'] if street else cut.PEOPLE[key]; sheet([(a, b) for a, b, _ in head_items(packs, p)], k, k // 2, f('head-' + key.replace('/', '-').lower()), q=82)
    else: look, sex = key; n = f"{'s-' if street else ''}wear-{sex}-{look.lower()}"; sheet([(a, b) for a, b, _ in wear_items(packs, cut.outfit(look, sex)[0])], k, k, f(n), f(n + '-n'))
    return job
def tex(name):
    who, look = name.split('/'); street = who in ('men', 'women')
    if street: r = cut.STREET[name]; return ['s-skin-' + r['who']['skin'], 'head-' + name.replace('/', '-').lower(), f"s-wear-{who}-{r['wear'].lower()}", f"s-wear-{who}-{r['wear'].lower()}-n"]
    p = cut.PEOPLE[who]; return ['skin-' + p['skin'], 'head-' + who, f"wear-{p['sex']}-{look}", f"wear-{p['sex']}-{look}-n"]
def slim():
    """The first download holds every move and only two simple stand-ins; everyone else comes from a file of their own."""
    f = os.path.join(OUT, '..', 'people'); j = json.load(open(f + '.json')); b = gzip.decompress(open(f + '.bin', 'rb').read()); keep = {k: v for k, v in j['outfits'].items() if k.split('#')[0] in ('men/Casual', 'women/Casual')}; first = min(v['pos'] for v in j['outfits'].values()); out = bytearray(b[:first]); size = dict(pos=6, nor=3, col=4, bone=4, weight=4, canon=6)
    for o in keep.values():
        for k, n in (*size.items(), ('idx', 2)):
            while len(out) % 4: out.append(0)
            at = o[k]; o[k] = len(out); out += b[at:at + n * (o['t'] if k == 'idx' else o['v'])]
    j['outfits'] = keep; open(f + '.bin', 'wb').write(gzip.compress(bytes(out), 9, mtime=0)); json.dump(j, open(f + '.json', 'w'), separators=(',', ':')); print('people.bin', os.path.getsize(f + '.bin') // 1024, 'KB')
def main():
    if sys.argv[1] == 'slim': return slim()
    if sys.argv[1] == '--one': print(one(*sys.argv[2:6]), flush=True); return
    if sys.argv[1] == '--pic': print(pictures(body.Human(sys.argv[2]), sys.argv[3], json.loads(sys.argv[4])), flush=True); return
    folder, packs, work, *only = sys.argv[1:]; os.makedirs(work, exist_ok=True); os.makedirs(OUT, exist_ok=True); every = [f'{w}/{l}' for w in cut.CAST for l in cut.LOOKS] + list(cut.STREET); names = [n for n in every if not only or n in only or n.split('/')[0] in only or ('people' in only and n.split('/')[0] in cut.CAST) or ('street' in only and n in cut.STREET)]
    def run(a): r = subprocess.run([sys.executable, os.path.abspath(__file__), *a], capture_output=True, text=True); return r.stdout.strip() if not r.returncode else 'FAILED ' + ' '.join(a[3:]) + '\n' + r.stderr[-900:]
    jobs = []
    if 'nopics' not in only:
        for n in names:
            who, look = n.split('/'); st = who in ('men', 'women'); r = cut.STREET[n] if st else None; jobs += [('skin', (r['who'] if st else cut.PEOPLE[who])['skin'], st), ('head', n if st else who, st), ('wear', (r['wear'] if st else look, who if st else cut.PEOPLE[who]['sex']), st)]
        jobs = sorted(set(jobs), key=str)
    with ThreadPoolExecutor(5) as pool:
        for r in pool.map(run, [['--pic', folder, packs, json.dumps(j)] for j in jobs] + ([['--one', folder, packs, work, n] for n in names] if 'nomesh' not in only else [])): print(r, flush=True) if 'FAILED' in r or 'near' in r else None
    h = body.Human(folder); fit = {x: fitted(h, x) for x in ('men', 'women')}; total = 0
    for n in names:
        who, look = n.split('/'); st = who in ('men', 'women'); z = os.path.join(work, n.replace('/', '_') + '.npz')
        if os.path.exists(z): total += write(z, n, who if st else cut.PEOPLE[who]['sex'], fit, os.path.join(OUT, f"{'street-' if st else ''}{who}-{look.lower()}.bin"), tex(n))
    print(len(names), 'looks', total // 1024, 'KB')
if __name__ == '__main__': main()
