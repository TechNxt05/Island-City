"""Shapes for building vehicles in Blender's Python module.

Axes while building: X = side, Y = forward, Z = up, in metres, with the ground at Z = 0.
A body is made of smooth closed solids. Windows, lamps, grilles and panel gaps are cut into them, and the floor of each
cut is the same surface moved inwards, so every part follows the curves of the car.
"""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

# Surface ids shared with src/gfx/surface.ts.
PLAIN, GLASS, PAINT = 0, 1, 2
CHROME, RUBBER, LAMP, TAIL, CABIN, AMBER, ALLOY, CLOTH, GEL, PLANKS = 7, 8, 9, 10, 11, 12, 13, 14, 29, 0
MATS = {  # name: (colour 0-255, surface id)
    'paint': ((246, 246, 246), PAINT), 'glass': ((24, 29, 34), GLASS), 'trim': ((22, 23, 25), RUBBER), 'gap': ((9, 9, 10), RUBBER), 'under': ((24, 24, 26), PLAIN), 'plastic': ((38, 39, 42), RUBBER),
    'chrome': ((206, 210, 216), CHROME), 'darkchrome': ((74, 77, 83), CHROME), 'alloy': ((168, 172, 178), ALLOY), 'darkalloy': ((62, 65, 71), ALLOY), 'tyre': ((27, 27, 29), RUBBER), 'disc': ((122, 122, 126), ALLOY),
    'lamp': ((214, 224, 232), LAMP), 'lampin': ((58, 62, 68), CHROME), 'bulb': ((250, 252, 255), LAMP), 'tail': ((150, 14, 16), TAIL), 'amber': ((224, 120, 24), AMBER), 'plate': ((236, 236, 228), PLAIN), 'ink': ((24, 34, 62), PLAIN),
    'seat': ((46, 44, 44), CABIN), 'seat2': ((92, 74, 60), CABIN), 'dash': ((30, 30, 33), CABIN), 'roofin': ((120, 118, 112), CABIN), 'screen': ((34, 70, 96), CABIN), 'white': ((238, 239, 241), PLAIN), 'black': ((20, 21, 24), PLAIN), 'blue': ((26, 52, 128), PLAIN), 'yellow': ((246, 176, 36), PLAIN), 'bedliner': ((30, 31, 33), RUBBER), 'sirenr': ((206, 26, 30), TAIL), 'sirenb': ((30, 72, 220), LAMP), 'red': ((176, 26, 28), PLAIN), 'lens': ((206, 216, 222), GLASS), 'skin': ((186, 136, 106), CABIN), 'hair': ((40, 30, 26), CABIN), 'planks': ((112, 84, 58), PLAIN), 'cloth': ((236, 236, 236), CLOTH), 'denim': ((44, 56, 82), CABIN),
    'gel': ((240, 241, 243), GEL), 'gelgrey': ((150, 156, 164), GEL), 'gelnavy': ((30, 44, 78), GEL), 'navg': ((40, 220, 110), LAMP), 'navr': ((230, 40, 34), LAMP), 'teak': ((158, 112, 70), PLANKS), 'cream': ((226, 216, 196), CABIN), 'orange': ((236, 104, 34), PLAIN), 'rope': ((196, 178, 140), PLAIN),
}

def mat(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); c, _ = MATS[name]; m.diffuse_color = (*[(q / 255) ** 2.2 for q in c], 1); return m

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for n in MATS: mat(n)

def obj(name, verts, faces, material, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces]); me.update(); me.materials.append(mat(material))
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

def copy(o, name=None):
    q = o.copy(); q.data = o.data.copy(); q.name = name or o.name + '_c'; bpy.context.scene.collection.objects.link(q); return q
def drop(*os):
    for o in os:
        if o is None: continue
        me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)

def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); old = o.data; o.modifiers.clear(); o.data = me; bpy.data.meshes.remove(old); return o
FAILED = []; DEBUG = False
def volume(o):
    bm = bmesh.new(); bm.from_mesh(o.data); v = bm.calc_volume(signed=True); bm.free(); return v
def boolean(a, b, op, keep=False, most=None):
    """a = a op b. Materials of both shapes are kept."""
    for m in b.data.materials:
        if m and m.name not in [q.name for q in a.data.materials if q]: a.data.materials.append(m)
    v0, vb, n0 = volume(a), volume(b), len(a.data.polygons); src = a.data.copy(); C = Vector(np.mean([v.co for v in b.data.vertices], 0)) if len(b.data.vertices) else Vector()
    for go in range(4):   # exact cuts can still fail on touching faces, so check the result and nudge the cutter
        if go: a.data = src.copy()
        if go > 1: b.data.transform(Matrix.Translation(C) @ Matrix.Scale(1 + .0009 * go, 4) @ Matrix.Translation(-C + Vector((.00023, .00031, .00017)) * go))
        k = a.modifiers.new('b', 'BOOLEAN'); k.operation = op; k.solver = 'EXACT'; k.object = b; k.material_mode = 'TRANSFER'; k.use_self = go > 0; apply(a); v = volume(a); n = len(a.data.polygons)
        if most is None: ok = n > 0 and (v < v0 * 1.001 if op != 'UNION' else v > v0 * .999)
        else: ok = v0 * (1 - most) < v < v0 * 1.0005 and n != n0
        if DEBUG and not ok: print('    retry', go, a.name, op, b.name, b.data.materials[0].name if b.data.materials else '', 'volume', round(v0, 5), '->', round(v, 5), 'cutter', round(vb, 5), 'faces', n0, n, flush=True)
        if ok: break
    else:
        FAILED.append(b.name + ':' + (b.data.materials[0].name if b.data.materials else '')); a.data = src.copy()
    if not keep: drop(b)
    return a
def paint_all(o, material):
    o.data.materials.clear(); o.data.materials.append(mat(material))
    for p in o.data.polygons: p.material_index = 0
    return o
def join(os, name='joined'):
    """Merges finished parts into one mesh, keeping their materials."""
    bm = bmesh.new(); out = bpy.data.meshes.new(name); names = []
    for o in os:
        me = o.data; base = len(bm.faces); remap = {}
        for i, m in enumerate(me.materials):
            if m.name not in names: names.append(m.name)
            remap[i] = names.index(m.name)
        bm.from_mesh(me); bm.faces.ensure_lookup_table()
        for f in bm.faces[base:]: f.material_index = remap.get(f.material_index, 0)
    bm.to_mesh(out); bm.free()
    for n in names: out.materials.append(mat(n))
    q = bpy.data.objects.new(name, out); bpy.context.scene.collection.objects.link(q)
    for o in os: drop(o)
    return q

# ---- curves -------------------------------------------------------------------------------------
def spline(pts):
    """Smooth monotone curve through (x, y) points."""
    p = np.array(sorted(pts), float); x, y = p[:, 0], p[:, 1]; h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x)); m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0: w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    def f(q):
        q = np.clip(np.asarray(q, float), x[0], x[-1]); i = np.clip(np.searchsorted(x, q) - 1, 0, len(x) - 2); t = (q - x[i]) / h[i]
        return (2 * t**3 - 3 * t**2 + 1) * y[i] + (t**3 - 2 * t**2 + t) * h[i] * m[i] + (-2 * t**3 + 3 * t**2) * y[i + 1] + (t**3 - t**2) * h[i] * m[i + 1]
    return f
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rounded(pts, r=0.03, n=5):
    """Closed outline with rounded corners. A point may carry its own radius as a third value."""
    P = [np.array(p[:2], float) for p in pts]; R = [p[2] if len(p) > 2 else r for p in pts]; out = []
    for i in range(len(P)):
        a, b, c = P[i - 1], P[i], P[(i + 1) % len(P)]; u, v = a - b, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v); k = min(R[i], lu * .48, lv * .48)
        if k < 1e-4: out.append(b); continue
        p, q = b + u / lu * k, b + v / lv * k
        for j in range(n + 1): t = j / n; out.append((1 - t)**2 * p + 2 * t * (1 - t) * b + t * t * q)
    return out
def resample(pts, step=0.04, closed=True):
    out = []; n = len(pts)
    for i in range(n if closed else n - 1):
        a, b = np.array(pts[i], float), np.array(pts[(i + 1) % n], float); k = max(1, int(np.ceil(np.linalg.norm(b - a) / step)))
        for j in range(k): out.append(a + (b - a) * j / k)
    if not closed: out.append(np.array(pts[-1], float))
    return out
def mirror(pts): return [(-p[0], *p[1:]) for p in pts][::-1]

# ---- solids -------------------------------------------------------------------------------------
def rounded_box(hx, hy, hz, r, n=(26, 64, 22)):
    """Rounded box as a grid, with more points near the edges. Returns points and quads."""
    def axis(h, k):
        t = np.linspace(-1, 1, k); inner = h - r; a = np.linspace(0, math.pi / 4, 5)[1:] ; e = inner + r * np.tan(a) ; body = np.linspace(-inner, inner, max(3, k - 8)); return np.concatenate([-e[::-1], body, e])
    ax = [axis(h, k) for h, k in zip((hx, hy, hz), n)]; H = np.array([hx, hy, hz]); V, F, idx = [], [], {}
    def vid(p):
        key = tuple(np.round(p, 6)); i = idx.get(key)
        if i is None: q = np.clip(p, -(H - r), H - r); d = p - q; L = np.linalg.norm(d); i = idx[key] = len(V); V.append(q + d / L * r if L > 0 else p)
        return i
    for a in range(3):
        u, v = (a + 1) % 3, (a + 2) % 3
        for s in (-1, 1):
            g = [[None] * len(ax[v]) for _ in ax[u]]
            for i, pu in enumerate(ax[u]):
                for j, pv in enumerate(ax[v]): p = np.zeros(3); p[a] = s * H[a]; p[u] = pu; p[v] = pv; g[i][j] = vid(p)
            for i in range(len(ax[u]) - 1):
                for j in range(len(ax[v]) - 1): q = [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]]; F.append(q if s > 0 else q[::-1])
    return np.array(V), F
def inset(o, d, name, material):
    """The same solid with its skin moved inwards by d metres."""
    q = copy(o, name); n = [v.normal.copy() for v in q.data.vertices]
    for v, k in zip(q.data.vertices, n): v.co -= k * d
    q.data.update(); return paint_all(q, material)
def prism(pts, axis, lo, hi, material='trim', name='prism'):
    """Closed outline pushed along an axis. Outlines are given in the two other axes: x-prism (y, z), y-prism (x, z), z-prism (x, y)."""
    A = 'xyz'.index(axis); u, v = [i for i in range(3) if i != A]; p = np.array([q[:2] for q in pts], float); area = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
    if (area > 0) == (A == 1): p = p[::-1]
    n = len(p); V = np.zeros((2 * n, 3)); V[:n, A], V[n:, A] = lo, hi; V[:n, u] = V[n:, u] = p[:, 0]; V[:n, v] = V[n:, v] = p[:, 1]
    F = [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]; return obj(name, V, F, material, False)
def ribbon(pts, axis, lo, hi, width=0.006, closed=False, material='gap'):
    """Thin band along a line, for panel gaps."""
    P = np.array([p[:2] for p in pts], float); n = len(P); N = []
    for i in range(n):
        a = P[i - 1] if (closed or i) else P[i]; b = P[(i + 1) % n] if (closed or i < n - 1) else P[i]; t = b - a; t = t / (np.linalg.norm(t) or 1); N.append([-t[1], t[0]])
    N = np.array(N); L, R = P + N * width / 2, P - N * width / 2
    if closed: a = prism(L, axis, lo, hi, material); b = prism(R, axis, lo - .01, hi + .01, material); big, small = (a, b) if np.ptp(L[:, 0]) > np.ptp(R[:, 0]) else (b, a); return boolean(big, small, 'DIFFERENCE')
    return prism(np.concatenate([L, R[::-1]]), axis, lo, hi, material)
def lathe(profile, seg, material, at=(0, 0, 0), smooth=True):
    """Spins (radius, x) points round the X axis. The profile is a closed loop."""
    P = np.array(profile, float); n = len(P); V = [(x + at[0], r * math.cos(a) + at[1], r * math.sin(a) + at[2]) for a in np.arange(seg) * 2 * math.pi / seg for r, x in P]
    F = [[i * n + j, i * n + (j + 1) % n, ((i + 1) % seg) * n + (j + 1) % n, ((i + 1) % seg) * n + j] for i in range(seg) for j in range(n)]; return fix(obj('lathe', V, F, material, smooth))
def cyl(r, x0, x1, at, material, seg=40, axis='x'):
    a = np.arange(seg) * 2 * math.pi / seg; return prism(list(zip(at[0] + r * np.cos(a), at[1] + r * np.sin(a))), axis, x0, x1, material)
def fix(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def box(c, h, material, r=0.0, n=3, rot=None, name='box'):
    """Box with optional rounded edges."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
    for v in bm.verts: v.co = Vector((v.co.x * h[0], v.co.y * h[1], v.co.z * h[2]))
    if r: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(r, min(h) * .98), segments=n, profile=.5, affect='EDGES', clamp_overlap=True)
    if rot: bmesh.ops.transform(bm, matrix=Matrix.Rotation(rot[1], 4, rot[0]), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(c), verts=bm.verts); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat(material)); me.shade_smooth(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def ball(c, h, material, seg=16):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg * 2 // 3), radius=1)
    for v in bm.verts: v.co = Vector((v.co.x * h[0] + c[0], v.co.y * h[1] + c[1], v.co.z * h[2] + c[2]))
    me = bpy.data.meshes.new('ball'); bm.to_mesh(me); bm.free(); me.materials.append(mat(material)); me.shade_smooth(); o = bpy.data.objects.new('ball', me); bpy.context.scene.collection.objects.link(o); return o
def tube(pts, r, material, seg=8, closed=False):
    """Round bar along a 3D line."""
    P = [Vector(p) for p in pts]; n = len(P); V, F = [], []; up = Vector((0, 0, 1))
    for i in range(n):
        a = P[(i - 1) % n] if closed or i else P[i]; b = P[(i + 1) % n] if closed or i < n - 1 else P[i]; t = (b - a).normalized(); s = t.cross(up); s = s.normalized() if s.length > .05 else Vector((1, 0, 0)); u = s.cross(t)
        for k in range(seg): q = 2 * math.pi * k / seg; V.append(P[i] + s * math.cos(q) * r + u * math.sin(q) * r)
    for i in range(n if closed else n - 1):
        for k in range(seg): a, b = i * seg + k, i * seg + (k + 1) % seg; c, d = ((i + 1) % n) * seg + (k + 1) % seg, ((i + 1) % n) * seg + k; F.append([a, b, c, d])
    if not closed: F += [list(range(seg))[::-1], list(range((n - 1) * seg, n * seg))]
    return fix(obj('tube', V, F, material))
def text(s, size, material, at, rot, depth=0.002):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth; cu.resolution_u = 1; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); bpy.data.curves.remove(cu)
    me.materials.clear(); me.materials.append(mat(material)); M = Matrix.Translation(Vector(at))
    for ax, an in rot: M = M @ Matrix.Rotation(an, 4, ax)
    me.transform(M); q = bpy.data.objects.new('text', me); bpy.context.scene.collection.objects.link(q)
    for p in me.polygons: p.material_index = 0
    return q
def tree(*os):
    """Lookup of the smooth surface normal at a point."""
    out = []
    for o in os:
        me = o.data; me.calc_loop_triangles(); V = [v.co.copy() for v in me.vertices]; N = [v.normal.copy() for v in me.vertices]; T = [tuple(t.vertices) for t in me.loop_triangles]; out.append((BVHTree.FromPolygons(V, T), V, N, T))
    return out
def surface_normal(trees, p):
    best = None
    for b, V, N, T in trees:
        loc, _, i, d = b.find_nearest(p)
        if loc is None or (best and d >= best[1]): continue
        a, c, e = T[i]; A, B, C = V[a], V[c], V[e]; v0, v1, v2 = B - A, C - A, loc - A; d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1); q = d00 * d11 - d01 * d01 or 1e-12; v = (d11 * d20 - d01 * d21) / q; w = (d00 * d21 - d01 * d20) / q; best = ((N[a] * (1 - v - w) + N[c] * v + N[e] * w).normalized(), d)
    return best
def driver(seat):
    """A simple seated person with both hands on the wheel."""
    x, y, z = seat; P = [ball((x, y - .17, z + .34), (.19, .125, .29), 'cloth', 14), ball((x, y - .05, z + .11), (.18, .20, .11), 'denim', 12), ball((x, y - .205, z + .80), (.082, .100, .118), 'skin', 14), ball((x, y - .232, z + .835), (.092, .102, .105), 'hair', 12), tube([(x, y - .20, z + .58), (x, y - .20, z + .72)], .05, 'skin', 8)]
    for s in (1, -1): P += [tube([(x + s * .17, y - .18, z + .52), (x + s * .24, y + .02, z + .33), (x + s * .15, y + .30, z + .37)], .047, 'cloth', 7), ball((x + s * .15, y + .38, z + .385), (.042, .055, .045), 'skin', 8), tube([(x + s * .09, y, z + .11), (x + s * .11, y + .42, z + .18), (x + s * .10, y + .72, z - .12)], .072, 'denim', 7)]
    return join(P, 'driver')
