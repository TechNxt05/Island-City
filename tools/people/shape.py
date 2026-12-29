"""Mesh pieces: cutting along smooth lines, offsetting with hems, simplifying, and hair made of locks.
Every point keeps its canonical place C (decimetres on the standard body), so one set of lines fits every figure."""
import numpy as np
import bpy
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from mathutils import Vector
CLOTH, SKIN, HAIR, EYE, DENIM, LEATHER, WOOL, KNIT, METAL, RUBBER, CAMO, STRIPE, SATIN, SEQUIN, PATENT, VELVET = range(16)

def ramp(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def tris(F): return np.array([t for f in F for t in (([f[0], f[1], f[2]], [f[0], f[2], f[3]]) if len(f) == 4 else (f,))])

class Part:
    def __init__(s, P, C, W, F, col=(1, 1, 1), kind=CLOTH, slot=0, N=None):
        s.P, s.C, s.W, s.F = np.asarray(P, float), np.asarray(C, float), np.asarray(W, float), np.asarray(F, int).reshape(-1, 3); s.N = N; s.paint(col, kind, slot); s.keep = 1.0; s.far = 1.0
    def paint(s, col, kind=CLOTH, slot=0): s.col, s.kind, s.slot = np.array(col, float), kind, slot; return s
    def pick(s, F=None):
        F = s.F if F is None else np.asarray(F, int).reshape(-1, 3); u, inv = np.unique(F, return_inverse=True); p = Part(s.P[u], s.C[u], s.W[u], inv.reshape(-1, 3), s.col, s.kind, s.slot, None if s.N is None else s.N[u]); p.keep, p.far = s.keep, s.far; p.src = u; return p
    def copy(s): return s.pick()
    def normals(s):
        a, b, c = s.P[s.F[:, 0]], s.P[s.F[:, 1]], s.P[s.F[:, 2]]; fn = np.cross(b - a, c - a); n = np.zeros_like(s.P)
        for k in range(3): np.add.at(n, s.F[:, k], fn)
        return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    def smooth(s, times, k=0.5, hold=None):
        e = np.unique(np.sort(np.concatenate([s.F[:, [0, 1]], s.F[:, [1, 2]], s.F[:, [2, 0]]]), 1), axis=0); n = len(s.P); d = np.bincount(e.ravel(), minlength=n)[:, None]
        for _ in range(times):
            m = np.zeros_like(s.P); np.add.at(m, e[:, 0], s.P[e[:, 1]]); np.add.at(m, e[:, 1], s.P[e[:, 0]]); q = m / np.maximum(d, 1) - s.P; s.P = s.P + q * k * (1 if hold is None else hold[:, None])
        return s
    def soften_weights(s, times):
        e = np.unique(np.sort(np.concatenate([s.F[:, [0, 1]], s.F[:, [1, 2]], s.F[:, [2, 0]]]), 1), axis=0); d = np.bincount(e.ravel(), minlength=len(s.P))[:, None]
        for _ in range(times): m = np.zeros_like(s.W); np.add.at(m, e[:, 0], s.W[e[:, 1]]); np.add.at(m, e[:, 1], s.W[e[:, 0]]); s.W = (s.W + m / np.maximum(d, 1)) / 2
        return s
    def cut(s, f):
        """Keeps the side where f is positive, slicing triangles exactly along the line."""
        f = np.where(np.abs(f) < 1e-4, 1e-4, f); up = f[s.F] > 0; cnt = up.sum(1); keep = [s.F[cnt == 3]]; new = {}; P, C, W, N = [], [], [], []; n0 = len(s.P); out = []
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in new: t = f[a] / (f[a] - f[b]); new[k] = n0 + len(P); P.append(s.P[a] + (s.P[b] - s.P[a]) * t); C.append(s.C[a] + (s.C[b] - s.C[a]) * t); W.append(s.W[a] + (s.W[b] - s.W[a]) * t); N.append(s.N[a] + (s.N[b] - s.N[a]) * t if s.N is not None else 0)
            return new[k]
        for q, u, c in zip(s.F[(cnt == 1) | (cnt == 2)], up[(cnt == 1) | (cnt == 2)], cnt[(cnt == 1) | (cnt == 2)]):
            i = int(np.argmax(u)) if c == 1 else int(np.argmin(u)); a, b, d = q[i], q[(i + 1) % 3], q[(i + 2) % 3]; ab, ad = mid(a, b), mid(a, d)
            out += [[a, ab, ad]] if c == 1 else [[ab, b, d], [ab, d, ad]]
        F = np.concatenate(keep + ([np.array(out)] if out else [])).astype(int)
        r = Part(np.vstack([s.P] + ([P] if P else [])), np.vstack([s.C] + ([C] if C else [])), np.vstack([s.W] + ([W] if W else [])), F, s.col, s.kind, s.slot, None if s.N is None else np.vstack([s.N] + ([N] if N else []))); r.keep, r.far = s.keep, s.far
        return r.pick()
    def finer(s):
        """Splits every triangle in four, for clean cutting lines."""
        e = np.sort(np.concatenate([s.F[:, [0, 1]], s.F[:, [1, 2]], s.F[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); m = inv.ravel().reshape(3, -1) + len(s.P); a, b, c = s.F.T; mid = lambda X: np.vstack([X, (X[u[:, 0]] + X[u[:, 1]]) / 2]); return Part(mid(s.P), mid(s.C), mid(s.W), np.vstack([np.stack(t, 1) for t in ((a, m[0], m[2]), (m[0], b, m[1]), (m[2], m[1], c), (m[0], m[1], m[2]))]), s.col, s.kind, s.slot)
    def edge(s):
        """Border edges, in the direction of their triangle."""
        e = np.concatenate([s.F[:, [0, 1]], s.F[:, [1, 2]], s.F[:, [2, 0]]]); have = {(a, b) for a, b in e.tolist()}; return np.array([x for x in e.tolist() if (x[1], x[0]) not in have], int).reshape(-1, 2)
    def shell(s, ease, hem=0.006, lift=None, neat=False):
        """Moves outward and folds the edges in, so cloth has a thickness."""
        if s.keep < 1:
            s.trim(.013) if neat else s.tidy(); r = s.simplify(s.keep); s.P, s.C, s.W, s.F, s.N, s.far, s.keep = r.P, r.C, r.W, r.F, r.N, min(1, s.far / s.keep), 1.0
            if neat: s.trim(.007)
        n = s.normals() if s.N is None else s.N; ez = np.broadcast_to(np.asarray(ease, float), len(s.P)); s.P = s.P + n * ez[:, None]
        if hem:
            e = s.edge()
            if len(e): b = np.unique(e); at = {v: i for i, v in enumerate(b.tolist())}; k = len(s.P); m = len(b); g = [[at[x] for x in q] for q in e.tolist()]; s.P = np.vstack([s.P, s.P[b], s.P[b] - n[b] * hem]); s.C = np.vstack([s.C, s.C[b], s.C[b]]); s.W = np.vstack([s.W, s.W[b], s.W[b]]); s.F = np.vstack([s.F, [t for a, d in g for t in ([k + d, k + a, k + m + a], [k + d, k + m + a, k + m + d])]])
        k = len(n); s.N = None; m = s.normals(); m[:k] = n; s.N = m; return s
    def lined(s, where):
        """Gives the triangles that pass the test an inside face, for collars and hems one can look into."""
        F = s.F[where(s.C[s.F].mean(1))]
        if not len(F): return s
        u, inv = np.unique(F, return_inverse=True); k = len(s.P); n = s.normals() if s.N is None else s.N; s.P = np.vstack([s.P, s.P[u] - n[u] * .0008]); s.C = np.vstack([s.C, s.C[u]]); s.W = np.vstack([s.W, s.W[u]]); s.N = np.vstack([n, -n[u]]); s.F = np.vstack([s.F, inv.reshape(-1, 3)[:, ::-1] + k]); return s
    def trim(s, reach):
        """Smooths every border by distance along it, in metres, however its points are spaced."""
        e = s.edge(); nxt = dict(e.tolist()); c = np.bincount(e.ravel(), minlength=len(s.P)) if len(e) else []; left = {a for a in nxt if c[a] == 2}; P0 = s.P.copy(); moved = np.zeros(len(s.P), bool)
        while left:
            a = left.pop(); loop = [a]; b = nxt[a]
            while b in left: left.discard(b); loop.append(b); b = nxt[b]
            if b != a or len(loop) < 5: continue
            Q = P0[loop]; d = np.linalg.norm(np.roll(Q, -1, 0) - Q, axis=1); at = np.concatenate([[0], np.cumsum(d)[:-1]]); L = d.sum(); m = max(12, int(L / .0025)); t = np.arange(m) * L / m; R = np.stack([np.interp(t, np.append(at, L), np.append(Q[:, k], Q[0, k])) for k in range(3)], 1); r = min(reach, L / 14) / (L / m); w = int(np.ceil(r * 2.5)); g = np.exp(-.5 * (np.arange(-w, w + 1) / max(r, 1e-6)) ** 2); g /= g.sum()
            S = sum(np.roll(R, k - w, 0) * g[k] for k in range(2 * w + 1)); s.P[loop] = np.stack([np.interp(at, np.append(t, L), np.append(S[:, k], S[0, k])) for k in range(3)], 1); moved[loop] = True
        ring = np.zeros(len(s.P), bool)
        for _ in range(2): f = (moved | ring)[s.F].any(1); ring[s.F[f].ravel()] = True
        return s.smooth(5, .5, (ring & ~moved).astype(float))
    def tidy(s, times=4):
        """Evens out the border line."""
        e = s.edge()
        if not len(e): return s
        c = np.bincount(e.ravel(), minlength=len(s.P)); ok = c == 2
        for _ in range(times): m = np.zeros_like(s.P); np.add.at(m, e[:, 0], s.P[e[:, 1]]); np.add.at(m, e[:, 1], s.P[e[:, 0]]); s.P[ok] = s.P[ok] * .5 + m[ok] * .25
        return s
    def simplify(s, ratio):
        if ratio >= 0.999 or len(s.F) < 40: return s
        m = bpy.data.meshes.new('t'); m.from_pydata(s.P.tolist(), [], s.F.tolist()); o = bpy.data.objects.new('t', m); bpy.context.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; d.use_collapse_triangulate = True
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); P = np.array([v.co[:] for v in e.vertices]); F = np.array([p.vertices[:] for p in e.polygons]); bpy.data.objects.remove(o); bpy.data.meshes.remove(m)
        i = near(P, s.P)[0]; N = (s.normals() if s.N is None else s.N)[i]; r = Part(P, s.C[i], s.W[i], F, s.col if s.col.ndim == 1 else s.col[i], s.kind, s.slot, N); r.keep, r.far = 1, s.far; return r

def near(A, B):
    """For each point of A, its nearest point of B and the distance."""
    t = KDTree(len(B))
    for i, b in enumerate(B.tolist()): t.insert(b, i)
    t.balance(); r = [t.find(a) for a in A.tolist()]; return np.array([x[1] for x in r], int), np.array([x[2] for x in r])

def join(parts):
    P = np.vstack([p.P for p in parts]); return P, np.vstack([(p.normals() if p.N is None else p.N) for p in parts]), np.vstack([p.C for p in parts]), np.vstack([p.W for p in parts]), np.vstack([np.tile(p.col, (len(p.P), 1)) if p.col.ndim == 1 else p.col for p in parts]), np.concatenate([np.full(len(p.P), p.kind + 16 * p.slot) for p in parts]), np.vstack([p.F + o for p, o in zip(parts, np.cumsum([0] + [len(p.P) for p in parts[:-1]]))])

def shade(P, N, F, rays=22, reach=0.16):
    """How open each point is to the sky and surroundings, 0 to 1."""
    t = BVHTree.FromPolygons([Vector(p) for p in P], F.tolist()); g = np.arange(rays) + .5; z = 1 - g / rays; r = np.sqrt(1 - z * z); a = g * 2.39996; D = np.stack([r * np.cos(a), r * np.sin(a), z], 1); out = np.ones(len(P))
    u = np.where(np.abs(N[:, 1:2]) < .9, [[0, 1, 0]], [[1, 0, 0]]); T = np.cross(u, N); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); B = np.cross(N, T)
    for i in range(len(P)):
        o = Vector(P[i] + N[i] * .0025); hit = 0
        for d in D:
            q = t.ray_cast(o, Vector(T[i] * d[0] + B[i] * d[1] + N[i] * d[2]), reach)
            if q[0] is not None: hit += 1 - q[3] / reach
        out[i] = 1 - hit / rays
    return out

HEAD = 5
def locks(rng, roots, rootN, flow, solid, solidN, length, width, margin, steps=6, stiff=0.0, lift=0.0, wave=0.0, curl=0.0, color=(1, 1, 1), jitter=.1, chest=3, floor=0, rough=.12, pull=.6, free=None):
    """Tapered strips that start on the scalp and run along a direction, resting on whatever is below. Metres. flow(p, n) gives the direction."""
    n = len(roots); L = length * rng.uniform(1 - 2.5 * jitter, 1 + jitter, n); p = roots.copy(); path = [p.copy()]; nn = rootN.copy(); norm = [nn.copy()]; prev = None; ph = rng.uniform(0, 6.28, n); mg = margin * rng.uniform(.75, 1.25, n)
    for k in range(steps):
        d = flow(p, nn, k / steps); d = d + rng.normal(0, rough, d.shape) + (nn * lift * (1 - k / steps)); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
        if prev is not None: d = d * (1 - stiff) + prev * stiff; d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
        if curl: side = np.cross(d, nn); d = d + side * np.cos(ph + k * 1.7)[:, None] * curl + nn * np.sin(ph + k * 1.7)[:, None] * curl
        if wave: d = d + np.cross(d, nn) * np.sin(ph + k * 1.25)[:, None] * wave
        q = p + d * (L / steps)[:, None]; i, _ = near(q, solid); gap = ((q - solid[i]) * solidN[i]).sum(1); want = mg * (1 - .35 * (k + 1) / steps); push = np.maximum(0, want - gap); q = q + solidN[i] * push[:, None]
        if not lift: far_ = np.maximum(0, gap - want) * np.where(q[:, 1] > floor, 1, 0); q = q - solidN[i] * (far_ * (pull if free is None else np.where(q[:, 1] > free, .75, pull)))[:, None]
        nn = solidN[i] * .7 + nn * .3; nn /= np.linalg.norm(nn, axis=1, keepdims=True); prev = q - p; prev /= np.maximum(np.linalg.norm(prev, axis=1, keepdims=True), 1e-9); p = q; path.append(p.copy()); norm.append(nn.copy())
    P, N, C, F = [], [], [], []; w = width * rng.uniform(.7, 1.25, n); seed = rng.uniform(-8, 8, n); run = np.zeros(n)
    for k in range(steps + 1):
        a, b = path[max(0, k - 1)], path[min(steps, k + 1)]; d = b - a; d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9); s_ = np.cross(norm[k], d); s_ /= np.maximum(np.linalg.norm(s_, axis=1, keepdims=True), 1e-9); up = np.cross(d, s_); t = k / steps; ww = (w * (.75 + .5 * np.sin(min(1, t * 1.4 + .15) * np.pi / 1.6)) * (1 - max(0, (t - .55) / .45) ** 1.6 * .93))[:, None]
        if k: run = run + np.linalg.norm(path[k] - path[k - 1], axis=1)
        for x in (-1, 0, 1): P.append(path[k] + s_ * ww * x * .5 - up * ww * (.22 if x else 0)); N.append(up + s_ * x * .8); C.append(np.stack([seed + x * w * 5, run * 10, np.full(n, t)], 1))
    P, N, C = (np.stack(x, 1).reshape(-1, 3) for x in (P, N, C)); N /= np.linalg.norm(N, axis=1, keepdims=True); m = 3 * (steps + 1)
    for i in range(n):
        for k in range(steps):
            for x in range(2): a = i * m + k * 3 + x; F += [[a, a + 1, a + 4], [a, a + 4, a + 3]]
    W = np.zeros((len(P), 20)); low = 1 - ramp(P[:, 1], floor - .16, floor); W[:, HEAD] = 1 - low * .75; W[:, chest] = low * .75; r = Part(P, C, W, F, color, HAIR, 0, N)
    if len(F):
        a, b, c = P[r.F[0]]; 
        if np.cross(b - a, c - a) @ N[r.F[0][0]] < 0: r.F = r.F[:, ::-1]
    return r
