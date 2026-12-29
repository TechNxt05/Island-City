"""Clothes, hair and hats, and the body everyone shares. heroes.py and street.py dress people with them."""
import numpy as np
from body import BONES
from shape import *
S0, E0, H0 = np.array([1.68, 5.25, .15]), np.array([3.13, 3.49, .13]), np.array([4.31, 2.45, 1.76]); ARM = [7, 8, 9, 11, 12, 13]
def arm_t(C):
    c = np.abs(C[:, :1]) * [1, 0, 0] + C * [0, 1, 1]; a = ((c - S0) @ (E0 - S0)) / ((E0 - S0) @ (E0 - S0)); b = ((c - E0) @ (H0 - E0)) / ((H0 - E0) @ (H0 - E0)); return np.where(b > 0, 1 + b, np.minimum(a, 1))
LINE = ([-.5, -.1, .15, .3, .36, .6, .67, .76, .84, 1.0, 1.25, 1.6], [6.62, 6.66, 6.8, 7.02, 7.34, 7.42, 7.08, 7.1, 7.45, 7.74, 7.93, 7.97])
def hairline(C): return C[:, 1] - np.interp(C[:, 2], *LINE)

class Tailor:
    def __init__(s, h, V, scale, joints, seed=1, female=False, head=1.0, heel=0.0):
        """V: the shaped body in decimetres. joints: where the shared skeleton's joints are, in metres; the body is moved onto them. head: size of the head. heel: how far the feet are pitched onto their toes, in radians."""
        s.h, s.rng, s.female = h, np.random.default_rng(seed), female; low = V[np.unique(h.faces['helper-tights'])][:, 1].min(); P = (V - [0, low, 0]) * scale; J = h.joints(V); J = (J - [0, low, 0]) * scale; P = P + h.weight @ (joints - J); s.P = h.curl(P, lambda n: P[h.jv[n]].mean(0)); s.heel = heel; s.raise_ = 0.0; s.grow(head, joints); s.tiptoe(joints); s.parts = []; s.stack = []
        s.suit = s.of('helper-tights').finer(); s.skin = s.of('body'); s.skirt_ = s.of('helper-skirt'); s.hide = np.zeros(len(h.base)) - 9; s.hat = None
        s.skin.N = s.skin.normals(); s.suit.N = None; s.t = arm_t(s.suit.C); s.arm = s.suit.W[:, ARM].sum(1); s.near_ = near(s.skin.C, s.suit.C)
    def grow(s, k, J):
        if k != 1: w = ramp(s.h.base[:, 1], 5.75, 6.5) * (s.h.weight[:, 4] + s.h.weight[:, 5] > .5); c = J[5]; s.P = s.P + (s.P - c) * ((k - 1) * w)[:, None]
    def tiptoe(s, J):
        """Pitches the feet about the ankles, keeps the toes flat and notes how much taller the person stands."""
        if not s.heel: return
        B, W = s.h.base, s.h.weight; mine = np.zeros(len(B), bool); [mine.__setitem__(np.unique(s.h.faces[g]), True) for g in ('body', 'helper-tights')]; low = s.P[mine][:, 1].min(); a, t = s.heel, np.zeros(len(B)); foot = np.zeros(len(B)); P = s.P.copy()
        for j in (16, 19):
            m = mine & (W[:, j] > .02); c = J[j]; q = s.P[m] - c; ball = c[2] + .098; z = s.P[m][:, 2] - ball; turn = lambda v: np.stack([v[:, 0], v[:, 1] * np.cos(a) - v[:, 2] * np.sin(a), v[:, 1] * np.sin(a) + v[:, 2] * np.cos(a)], 1); r = turn(q) + c
            pivot = np.array([[0, low - c[1], ball - c[2]]]); toe = turn(pivot)[0] + c + (s.P[m] - [c[0], low, ball]) * [1, 1, 1] + [c[0] * 0, 0, 0]; toe[:, 0] = s.P[m][:, 0]; k = ramp(z, -.022, .022)[:, None]; r = r * (1 - k) + toe * k; w = ramp(W[m, j], .02, .85)[:, None]; P[m] = s.P[m] * (1 - w) + r * w
        s.P = P; s.raise_ = low - P[mine][:, 1].min()
    def pumps(s, col, sole=(.03, .02, .02), kind=PATENT, strap=True, slot=0):
        """High heels: a low-cut upper, a thin sole that follows the arch, and a slim heel down to the ground."""
        C = s.suit.C; x, y, z = np.abs(C[:, 0]), C[:, 1], C[:, 2]; off = s.arm > .4; zt = z[(y < -7.6) & ~off]; back, tip = zt.min(), zt.max(); u = (z - back) / (tip - back); top = np.interp(u, [0, .12, .30, .55, .72, .82, 1], [-7.18, -7.24, -7.52, -7.66, -7.60, -7.40, -7.2]); s.wear(np.where(off, -1, top - y), .0045, col, kind, slot, 6, .004, keep=.4, far=.03)
        if strap: s.wear(np.where(off, -1, .055 - np.abs(y + 6.98)), .005, col, kind, slot, 2, .003, keep=.5, far=.03)
        ground = s.P[np.unique(s.h.faces['helper-tights'])][:, 1].min() - .006; b = s.suit.copy(); n = b.normals(); b.P += n * [.004, 0, .004] - [0, .0035, 0]; b.N = None; p = b.cut(np.where(off, -1, -7.86 - b.C[:, 1])).paint(sole, RUBBER); p.keep, p.far = .3, .03; p.shell(.001, .005); s.parts.append(p)
        for sg, bone in ((1, 'Foot.L'), (-1, 'Foot.R')):
            m = (~off) & (C[:, 0] * sg > 0) & (u < .16) & (y < -7.75); c = s.suit.P[m].mean(0); hi = s.suit.P[m][:, 1].min() + .012; k = 14; a = np.linspace(0, 2 * np.pi, k, endpoint=False); P = []
            for t in np.linspace(0, 1, 7): r = .021 * (1 - t) ** 1.7 + .0062; P.append(np.stack([c[0] + np.cos(a) * r, np.full(k, hi + (ground - hi) * t), c[2] - .004 + .006 * t + np.sin(a) * r * 1.08], 1))
            P = np.vstack(P + [[[c[0], ground, c[2]]]]); F = [q for i in range(6) for j in range(k) for A, B_, C_, D in [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j)] for q in ([A, B_, C_], [A, C_, D])] + [[6 * k + j, 6 * k + (j + 1) % k, 7 * k] for j in range(k)]; W = np.tile(np.eye(20)[BONES.index(bone)], (len(P), 1)); q = Part(P, np.tile([0, -7.9, 0], (len(P), 1)).astype(float), W, np.array(F), col, kind, slot); q.far = .5; s.parts.append(q)
        s.raise_ = max(s.raise_, 0) + .006
    def of(s, g): u = tris(s.h.faces[g]); p = Part(s.P, s.h.base, s.h.weight, u).pick(); return p
    # Lines on the standard body. Positive is inside.
    def torso(s, lo, sleeve=2.2, neck='crew', vee=None, hi=None):
        C = s.suit.C; x, y, z = np.abs(C[:, 0]), C[:, 1], C[:, 2]; a = (s.arm - .5) * 6; f = np.maximum(a, y - lo); f = np.minimum(f, np.maximum((sleeve - s.t) * 2.2, (.42 - s.arm) * 2))
        if hi is not None: f = np.minimum(f, np.maximum(a, hi - y))
        ny = {'crew': np.interp(z, [-.4, 0, .9], [5.9, 5.8, 5.5]), 'high': np.full(len(C), 6.02), 'tank': np.interp(z, [-.4, .1, .9], [5.0, 5.3, 4.5]) + .9 * x ** 2 * .5}[neck]; f = np.minimum(f, np.maximum(ny - y, (x - (.74 if neck == 'tank' else 1.0)) * 2.5))
        if vee is not None: f = np.minimum(f, np.maximum(vee[0] + x * vee[1] - y, (.2 - z) * 2))
        return f
    def legs(s, lo, hi): C = s.suit.C; return np.minimum(np.minimum((.4 - s.arm) * 6, hi - C[:, 1]), C[:, 1] - lo)
    def wear(s, f, ease, col, kind=CLOTH, slot=0, soft=5, hem=.006, cover=True, keep=.17, far=.026):
        """Cuts a piece from the fitted suit, loosens it, folds its edges and hides the skin underneath."""
        b = s.suit.copy(); n = b.normals(); p0 = b.P.copy(); b.smooth(soft, .5, np.clip(f * 1.5 + 1, 0, 1)); ez = np.broadcast_to(ease(b.C) if callable(ease) else np.float64(ease), len(b.P)); inside = ((b.P - p0) * n).sum(1); b.P = p0 + n * np.maximum(0, inside)[:, None]; m = b.normals(); b.P += m * ez[:, None]; b.N = None
        if s.fine > 1 and np.max(ez) > 0:
            top = np.max([t for e, t in s.stack if e < np.max(ez)] or [np.full(len(f), -1.0)], 0); out = ((b.P - p0) * n).sum(1); b.P += n * np.maximum(0, top + .0042 - out)[:, None]; s.stack.append((np.max(ez), np.where(f > -.15, ((b.P - p0) * n).sum(1), -1.0)))
        if cover: s.cover(f); s.bury(f, 9 if s.loose else float(np.max(ez)))
        p = b.cut(f); p.paint(col, kind, slot); p.keep, p.far = min(1, keep * s.fine), far * s.fine; p.shell(0, hem, neat=s.fine > 1); p = p.lined(lambda c: (c[:, 1] > 4.9) & (np.abs(c[:, 0]) < 1.4)) if s.fine > 1 else p; p.worn = float(np.max(ez)); s.parts.append(p); return p
    fine = 1.0; dense = 1.0; loose = False  # loose: the shirt hangs over the trousers with nothing on top
    def bury(s, f, ease, margin=.18):
        """Drops what a new layer hides, so that nothing underneath can poke through when the body moves."""
        if s.fine <= 1: return
        for k, p in enumerate(s.parts):
            if getattr(p, 'worn', 9) >= ease: continue
            at = f[near(p.C, s.suit.C)[0]]; p.P = p.P - (p.normals() if p.N is None else p.N) * (.008 * ramp(at, .03, .14))[:, None]; deep = at > margin; F = p.F[~deep[p.F].all(1)]
            if len(F) < len(p.F) and len(F): q = p.pick(F); q.worn = p.worn; s.parts[k] = q
    def cover(s, f, margin=.14):
        i, d = s.near_; s.hide[: len(s.skin.C)] = np.maximum(s.hide[: len(s.skin.C)], np.where(d < .6, f[i] - margin, -9))
    def place(s, C):
        """Metres on this figure for a point given on the standard body."""
        C = np.atleast_2d(C).astype(float); i, _ = near(C, s.skin.C); return s.skin.P[i] + (C - s.skin.C[i]) * .1
    # ---- pieces
    def belt(s, y=1.42, col=(.12, .08, .06), ease=.013): s.wear(np.minimum(s.legs(y - .17, y + .17), 1), ease, col, LEATHER, 0, 6, .005, keep=.12, far=.02); s.box([0, y, 1.35 if not s.female else 1.25], [.17, .14, .05], (.75, .7, .55), METAL, snap=ease + .002)
    def trousers(s, lo=-7.55, hi=1.5, col=(.2, .28, .42), kind=DENIM, slot=2, loose=.012, hem=.022, knee=0.0): s.wear(s.legs(lo, hi), lambda C: loose * ramp(C[:, 1], 1.6, .4) + .004 + (hem - loose) * ramp(-C[:, 1], 2.2, 6.8) + knee * np.exp(-((C[:, 1] + 3.7) / .8) ** 2), col, kind, slot, 7, .008)
    def shoes(s, col=(.9, .9, .9), sole=(.93, .93, .9), top=-7.25, kind=LEATHER, slot=3, thick=.022):
        if s.heel: return s.pumps(col, sole, kind if kind != LEATHER else PATENT, slot=slot)
        y = s.suit.C[:, 1]; s.wear(np.where(s.arm > .4, -1, top - y), .006, col, kind, slot, 6, .006, keep=.2, far=.02)
        b = s.suit.copy(); n = b.normals(); b.smooth(6); f = -7.93 - b.C[:, 1]; b.P += n * [.0085, 0, .0085] / 1.0; b.P += n * .002; base = b.P[:, 1].min(); up = -7.93; k = np.clip((up - b.C[:, 1]) / .12, 0, 1); b.P[:, 1] = b.P[:, 1] * (1 - k) + (base - thick) * k; p = b.cut(np.where(s.arm > .4, -1, f)).paint(sole, RUBBER); p.keep, p.far = .16, .02; p.shell(.001, .004); s.parts.append(p)
    def box(s, c, half, col, kind=CLOTH, slot=0, round_=.35, snap=None, bone=None, far=0.0):
        """A softly rounded block. snap rests its back on the clothes or skin in front of the point."""
        g = np.linspace(-1, 1, 7); q = []; F = []
        for ax in range(3):
            for sg in (-1, 1):
                k = len(q); u, v = [a for a in range(3) if a != ax]
                for a in g:
                    for b in g: p = np.zeros(3); p[ax] = sg; p[u] = a; p[v] = b; q.append(p)
                for i in range(6):
                    for j in range(6):
                        a = k + i * 7 + j; t = [[a, a + 7, a + 8], [a, a + 8, a + 1]]; n = np.cross(np.eye(3)[u], np.eye(3)[v]) @ np.eye(3)[ax] * sg; F += t if n > 0 else [x[::-1] for x in t]
        q = np.array(q); r = q * (1 - round_) + q / np.linalg.norm(q, axis=1, keepdims=True) * round_ * 1.05; at = s.place(c)[0]
        if snap is not None:
            sf = np.sign(half[2]) or 1; H = np.vstack([p.P for p in s.parts] + [s.skin.P]); m = (np.abs(H[:, 0] - at[0]) < .02) & (np.abs(H[:, 1] - at[1]) < .02); m &= (H[:, 2] > at[2] - .1); at[2] = H[m][:, 2].max() + .001 if m.any() else at[2] + snap
        P = at + r * np.array(half) * .1; C = np.array(c) + r * np.array(half); i = near(np.atleast_2d(c).astype(float), s.suit.C)[0] if bone is None else None; W = np.tile(s.suit.W[i[0]] if bone is None else np.eye(20)[BONES.index(bone)], (len(P), 1)); p = Part(P, C, W, F, col, kind, slot).weld(); p.keep = .45 if max(half) > .4 else .16; p.far = far; s.parts.append(p); return p
    def finish(s, tone=(.80, .59, .46), iris=(.30, .20, .12), face=0):
        """Adds skin that is still visible, and eyes."""
        C = s.skin.C; inner = (C[:, 1] > 6.35) & (C[:, 1] < 6.95) & (C[:, 2] < 1.27) & (np.abs(C[:, 0]) < .3) & (C[:, 2] > .55); hide = s.hide[: len(C)].copy(); hide = np.where(inner, 9, hide)
        if getattr(s, 'scalp', None) is not None: hide = np.maximum(hide, s.scalp)
        sk = s.skin.copy(); sk = sk.cut(-hide); hand = sk.W[:, [9, 13]].sum(1) > .5; m = hand[sk.F].all(1); H = sk.pick(sk.F[m]) if m.any() else None; B = sk.pick(sk.F[~m])
        for p, k in ((H, .15), (B, .30)):
            if p is not None: p.paint(tone, SKIN, face); p.keep, p.far = k, k * .12; s.parts.append(p)
        for g in ('helper-l-eye', 'helper-r-eye'): e = s.of(g); c = (e.P.max(0) + e.P.min(0)) / 2; d = e.P - c; r = np.linalg.norm(d, axis=1).mean(); e.C = d / r; e.N = d / np.linalg.norm(d, axis=1, keepdims=True); e.paint(iris, EYE); e.F = e.F[(e.C[e.F][:, :, 2] > .1).any(1)]; e = e.pick(); e.far = .3; s.parts.append(e)
        return s.parts
    # ---- hair and hats
    def head(s): return s.skin.copy().cut(np.minimum(s.skin.C[:, 1] - 6.1, 1))
    def cap(s, thick, col, style='short', shift=0.0, limit=None):
        """The mass of the hair: the scalp lifted by a thickness that thins out at the hairline."""
        b = s.head(); C = b.C; f = hairline(C) - shift; ear = (np.abs(C[:, 0]) > .755) & (C[:, 1] < 7.4) & (C[:, 1] > 6.8) & (C[:, 2] > .28) & (C[:, 2] < .7); f = np.where(ear, -1, f); g = thick(C, f) if callable(thick) else thick * ramp(f, -.03, .3); q = b.copy(); q.smooth(4, .5, np.clip(f * 3, 0, 1)); q.P = q.P + b.normals() * (g + .0012)[:, None]; q.N = None
        if limit is not None: f = np.minimum(f, limit(C))
        p = q.cut(f).paint(col, HAIR); a = np.arctan2(p.C[:, 0], p.C[:, 2] - .5); p.N = p.normals(); p.keep, p.far = .3, .10; p.C = np.stack([a * 1.1, p.C[:, 1], np.clip(-.5 * (hairline(p.C) - shift) / .32, -.5, 0) - .001], 1); s.scalp = hairline(C_ := s.skin.C) - shift - .36; s.scalp = np.where((np.abs(C_[:, 0]) > .7) & (C_[:, 1] < 7.45), -9, s.scalp); s.parts.append(p); return p
    def strands(s, n, col, flow, length, width, margin, where=None, **k):
        if s.fine > 1 and not callable(length) and length < .12 and width > .012: n, width = int(n * 2.3), width * .48  # fine locks up close
        b = s.head(); C, N = b.C, b.normals(); f = hairline(C); ok = np.flatnonzero((f > .04) & ~((np.abs(C[:, 0]) > .755) & (C[:, 1] < 7.4)) & (where(C) if where else True)); a, bb, c = b.P[b.F[:, 0]], b.P[b.F[:, 1]], b.P[b.F[:, 2]]; area = np.linalg.norm(np.cross(bb - a, c - a), axis=1); allow = np.isin(b.F, ok).all(1); pr = area * allow; pick = s.rng.choice(len(b.F), n, p=pr / pr.sum()); u = s.rng.dirichlet([1, 1, 1], n); R = (b.P[b.F[pick]] * u[..., None]).sum(1); RN = (N[b.F[pick]] * u[..., None]).sum(1); RN /= np.linalg.norm(RN, axis=1, keepdims=True); RC = (C[b.F[pick]] * u[..., None]).sum(1); s.rc = RC
        su = s.suit; sel = su.C[:, 1] > 3.6; sp = np.vstack([b.P, su.P[sel]]); sn = np.vstack([N, su.normals()[sel]]); j = s.h.jv; R = R + RN * margin * .6
        p = locks(s.rng, R, RN, lambda P, n_, t: flow(P, n_, t, RC), sp, sn, length(RC) if callable(length) else length, width, margin, color=col, floor=s.place([0, 6.3, .3])[0][1], **k); p.keep, p.far = 1, 0.0; s.parts.append(p); return p
    def dome(s, line, ease, col, kind=METAL, slot=0, peak=0.0, brim=0.0, soft=14, crown=0.0):
        """Hats: the top of the head, smoothed and lifted, with a brim or a peak."""
        b = s.head(); C = b.C; f = C[:, 1] - line(C); n = b.normals(); p0 = b.P.copy(); b.smooth(soft); b.P += n * np.maximum(0, -((b.P - p0) * n).sum(1))[:, None]; b.P += b.normals() * ease; b.P[:, 1] += crown * ramp(C[:, 1], 7.9, 8.3); b.N = None; ear = (np.abs(C[:, 0]) > .76) & (C[:, 1] < 7.4); p = b.cut(np.where(ear, -1, f)).paint(col, kind, slot); p.keep, p.far = .45, .12; e = p.edge(); s.hatline = line
        if peak or brim:
            m = p.P[np.unique(e)].mean(0); v = np.unique(e); at = {x: i for i, x in enumerate(v.tolist())}; d = p.P[v] - m; d[:, 1] = 0; d /= np.linalg.norm(d, axis=1, keepdims=True); out = brim + peak * ramp(d[:, 2], .45, .95); k = len(v); A = p.P[v] - d * .004; B = A + d * out[:, None] + np.array([0, -1, 0]) * (out * .22)[:, None]; Q = np.vstack([A, B, B - [0, .004, 0], A - [0, .004, 0]]); F = []
            for a, c in e.tolist():
                a, c = at[a], at[c]
                if out[a] + out[c] < .004: continue
                for r in range(3): F += [[a + r * k, c + r * k, c + (r + 1) * k], [a + r * k, c + (r + 1) * k, a + (r + 1) * k]]
            F = np.array(F); w = Part(Q, np.tile(p.C[v], (4, 1)), np.tile(p.W[v], (4, 1)), F, np.array(col) * .8, kind, slot)
            if np.cross(Q[F[0][1]] - Q[F[0][0]], Q[F[0][2]] - Q[F[0][0]])[1] < 0: w.F = w.F[:, ::-1]
            w = w.crisp(); w.far = .3; s.parts.append(w)
        p.shell(0, .006); s.parts.append(p); return p
    def beard(s, col, thick=.007):
        fz = lambda C: np.minimum(np.minimum(np.interp(C[:, 2], [.6, .8, 1.2, 1.5], [7.05, 6.85, 6.72, 6.8]) - C[:, 1], C[:, 2] - .62), C[:, 1] - 6.13) + .5 * (np.abs(C[:, 0]) < .3) * (C[:, 1] > 6.6)
        b = s.head(); C = b.C; x, y, z = np.abs(C[:, 0]), C[:, 1], C[:, 2]; f = np.minimum(np.minimum(np.interp(z, [.6, .8, 1.2, 1.5], [7.05, 6.85, 6.72, 6.8]) - y, z - .62), np.hypot(x / .3, (y - 6.6) / .115) - 1); f = np.minimum(f, y - 6.13); f = np.minimum(f, np.where((y > 6.75) & (x < .3), .82 - np.abs(y - 6.76) * 8, 1)); f = np.where(z > 1.27 - 0 * z, f, np.where(x < .3, np.where((y > 6.35) & (y < 6.95), -1, f), f)); b.P += b.normals() * (thick * ramp(f, 0, .16) + .001)[:, None]; b.N = None; p = b.cut(f).paint(col, HAIR); p.N = p.normals(); p.C = np.stack([p.C[:, 0] * 1.2 + p.C[:, 2], p.C[:, 1], -.5 * np.clip(fz(p.C) / .14, 0.02, 1)], 1); p.keep, p.far = .5, .1; s.parts.append(p)

def weld(s):
    k = (s.P * 1e5).round().astype(int); _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); F = inv[s.F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; return Part(s.P[first], s.C[first], s.W[first], F, s.col, s.kind, s.slot)
def crisp(s):
    """Separate corners for every face, for hard edges."""
    F = s.F.ravel(); return Part(s.P[F], s.C[F], s.W[F], np.arange(len(F)).reshape(-1, 3), s.col, s.kind, s.slot)
Part.weld, Part.crisp = weld, crisp

# ---- hair styles
DOWN = np.array([0, -1.0, 0]); tang = lambda d, n: d - n * (d * n).sum(1, keepdims=True)
def short(s, col, thick=.016, part=.25, n=120, sweep=1.0):
    s.cap(lambda C, f: (thick * (.45 + .55 * ramp(C[:, 1], 7.5, 8.2)) + .004 * ramp(C[:, 2], .9, 1.3)) * ramp(f, -.02, .28), col)
    def flow(P, n_, t, RC): side = np.where(RC[:, 0] > part, 1.0, -1.0)[:, None] * [1.0, 0, 0]; top = ramp(RC[:, 1], 7.85, 8.25)[:, None]; return tang(DOWN * (1 - top) * 1.0 + side * top * .9 + np.array([0, 0, .55 * sweep]) * top + np.array([0, 0, -.35]) * (1 - top), n_)
    s.strands(n, col, flow, lambda C: .04 + .035 * ramp(C[:, 1], 7.6, 8.2), .021, thick + .002, where=lambda C: C[:, 1] > 7.3, steps=4, lift=.06, jitter=.06)
    s.strands(46, col, lambda P, n_, t, RC: tang(np.array([.25 * np.sign(part + .01), -.55, .75]) * np.ones((len(P), 1)), n_), .05, .024, thick + .003, where=lambda C: (C[:, 2] > .95) & (C[:, 1] > 7.95), steps=4, lift=.05)
def swept(s, col, thick=.02, n=130):
    s.cap(lambda C, f: (thick * (.3 + .7 * ramp(C[:, 1], 7.55, 8.2))) * ramp(f, -.02, .3), col); s.strands(n, col, lambda P, n_, t, RC: tang(np.array([.12, .25, -1.0]) + DOWN * (.7 * ramp(-RC[:, 1], -8.0, -7.4))[:, None], n_), lambda C: .05 + .05 * ramp(C[:, 1], 7.7, 8.2), .02, thick + .003, where=lambda C: C[:, 1] > 7.35, steps=4, lift=.10, jitter=.05)
def buzz(s, col): s.cap(.0035, col, 'buzz')
def curls(s, col, thick=.035, n=230): s.cap(lambda C, f: thick * .8 * ramp(f, -.02, .45), col); s.strands(n, col, lambda P, n_, t, RC: tang(np.stack([np.cos(RC[:, 0] * 40 + t * 7), np.sin(RC[:, 1] * 37 + t * 7), np.cos(RC[:, 2] * 43)], 1), n_) + n_ * .5, .045, .019, thick, steps=3, lift=.5, curl=.9)
def long(s, col, length=.34, n=125, part=.12, wave=.05, tuck=0.0, w=.042):
    s.cap(lambda C, f: .013 * ramp(f, -.02, .35), col)
    def flow(P, n_, t, RC): sd = np.where(RC[:, 0] > part, 1.0, -1.0); top = ramp(P[:, 1], s.place([0, 7.8, .5])[0][1], s.place([0, 8.3, .5])[0][1])[:, None]; fr = ramp(RC[:, 2], .7, 1.2)[:, None] * (1 - top * .5); return tang(DOWN * 1.2 + sd[:, None] * [1.3, 0, 0] * top + np.array([0, 0, -.55]) * fr + sd[:, None] * np.array([.5, 0, 0]) * fr, n_ * np.where(P[:, 1:2] > s.place([0, 7.0, .5])[0][1], 1, .35))
    s.strands(n, col, flow, lambda C: length * (.72 + .28 * ramp(C[:, 1], 7.3, 8.3)), w, .015, steps=7, stiff=.35, wave=wave, jitter=.035)
def bun(s, col, tail=False):
    s.cap(lambda C, f: .009 * ramp(f, -.02, .3), col); back = np.array([0, .12, -1.0]); s.strands(90, col, lambda P, n_, t, RC: tang((s.place([0, 7.75, -.42])[0] - P) * 8, n_), .1, .022, .010, where=lambda C: C[:, 2] > -.2, steps=6)
    c = s.place([0, 7.78, -.5])[0]
    if tail: d = s.rng.normal(0, .010, (30, 3)); p = locks(s.rng, c + d, np.tile([0, .3, -1.0], (30, 1)), lambda P, n_, t: np.array([0, -1, 0]) + np.array([0, .7, -.9]) * (1 - t) ** 2.0 * np.ones((len(P), 1)), s.suit.P[s.suit.C[:, 1] > 3.6], s.suit.normals()[s.suit.C[:, 1] > 3.6], .3, .026, .014, steps=8, color=col, lift=.01, floor=s.place([0, 6.3, .3])[0][1]); p.far = .0; s.parts.append(p); s.box([0, 7.78, -.5], [.13, .13, .1], (.1, .1, .12), CLOTH, bone='Head')
    else:
        q = s.rng.normal(size=(50, 3)); q /= np.linalg.norm(q, axis=1, keepdims=True); g = np.random.default_rng(3).normal(size=(500, 3)); g /= np.linalg.norm(g, axis=1, keepdims=True); p = locks(s.rng, c + q * .028, q, lambda P, n_, t: np.cross(n_, [0, .3, -1.0]), c + g * .026, g, .07, .02, .006, steps=5, color=col, floor=0); p.far = 0.0; s.parts.append(p); b = s.box([0, 7.78, -.5], [.3, .3, .26], np.array(col) * .8, HAIR, round_=1.0, bone='Head', far=.2); b.C[:, 2] = -.5
def mohawk(s, col, side):
    buzz(s, side); s.strands(120, col, lambda P, n_, t, RC: n_ + np.array([0, .25, -.45 * t]), lambda C: .085 + .03 * ramp(C[:, 2], 0, 1), .021, .004, where=lambda C: (np.abs(C[:, 0]) < .13) & (C[:, 1] > 7.5), steps=4, lift=1.0, jitter=.06)
def under(s, col, line): s.cap(lambda C, f: .004 * ramp(f, 0, .2), col, limit=lambda C: line(C) + .12 - C[:, 1]); s.scalp = np.maximum(s.scalp, s.skin.C[:, 1] - line(s.skin.C) - .12); s.scalp = np.where((np.abs(s.skin.C[:, 0]) > .7) & (s.skin.C[:, 1] < 7.45), -9, s.scalp)

# ---- garment sets
def tee(s, col, lo=.55, sleeve=.62, ease=.012, neck='crew', vee=None, slot=1, kind=CLOTH): s.wear(s.torso(lo, sleeve, neck, vee), lambda C: ease * (1 - .4 * ramp(C[:, 1], 5.2, 5.8)) + .014 * (s.fine > 1 and s.loose and .3 < lo < 1.0) * ramp(1.9 - C[:, 1], 0, .5) + .010 * ramp(np.abs(C[:, 0]), 1.9, 2.7) * (sleeve < 1), col, kind, slot, 7, .006); s.wear(np.minimum(s.torso(3, .0, neck, vee), .13 - s.torso(3, .0, neck, vee)), ease * .6 + .0035, np.array(col) * .88, KNIT, slot, 7, .004, cover=False, far=0) if neck == 'crew' else None
def collar(s, col, ease=.012, top=6.0, low=5.45, kind=CLOTH, slot=1, open_=.10): C = s.suit.C; f = np.minimum(np.minimum(np.minimum(top, 9) - C[:, 1], C[:, 1] - np.interp(C[:, 2], [-.4, .2, .9], [low + .15, low + .1, low - .12])), np.maximum(np.abs(C[:, 0]) - open_ * (1 + np.maximum(0, C[:, 1] - 5.2)), (.3 - C[:, 2]) * 2)); f = np.minimum(f, 1.05 - np.abs(C[:, 0])); s.wear(f, ease, col, kind, slot, 3, .005)
def front(s, y0, y1, w0, w1): C = s.suit.C; return np.minimum(np.minimum((C[:, 2] - .25) * 2, (.5 - s.arm) * 6), np.interp(C[:, 1], [y0 - 3, y0, y1], [w0 + .35, w0, w1]) - np.abs(C[:, 0]))
def jacket(s, col, lo=-.38, button=1.9, top=5.45, wide=.52, ease=.018, kind=WOOL, slot=1, lapel=True, sleeve=2.02):
    op = front(s, button, top, 0.02, wide); f = np.minimum(s.torso(lo, sleeve, 'crew'), -op); s.wear(f, lambda C: ease + .006 * ramp(C[:, 1], 4.6, 5.4) * ramp(np.abs(C[:, 0]), .9, 1.5) + .006 * ramp(-C[:, 1], -1.2, .2), col, kind, slot, 9, .009)
    if lapel: C = s.suit.C; w = np.interp(C[:, 1], [button, button + .3, 4.9, 5.2], [0, .1, .36, .3]); s.wear(np.minimum(np.minimum(-op, w + op), np.minimum((C[:, 2] - .2) * 2, np.minimum(C[:, 1] - button, 5.35 - C[:, 1]))), ease + .0065, np.array(col) * .93, kind, slot, 9, .005, cover=False, far=0); collar(s, np.array(col) * .93, ease + .006, 5.95, 5.35, kind, slot, .34)
def shirt(s, col, tie=None, lo=1.2, sleeve=2.12, slot=0):
    if s.fine > 1: return s.shirt(s, col, lo, sleeve, slot)
    s.wear(s.torso(lo, sleeve, 'crew', (5.2, 1.4)), .009, col, CLOTH, slot, 7, .005); collar(s, col, .013, 6.02, 5.42, CLOTH, slot, .07)
def tie(s, col): C = s.suit.C; w = np.interp(C[:, 1], [1.7, 1.95, 2.3, 5.1, 5.25, 5.5], [0, .2, .26, .10, .09, .14]); s.wear(np.minimum(np.minimum((C[:, 2] - .25) * 2, np.minimum(C[:, 1] - 1.7, 5.5 - C[:, 1])), w - np.abs(C[:, 0])), .0145, col, WOOL, 0, 7, .004, cover=False, far=0)
def buttons(s, y0, y1, n, col=(.9, .9, .88), x=0.0):
    for y in np.linspace(y0, y1, n): s.box([x, y, 1.6], [.045, .045, .02], col, METAL, snap=.01, round_=.8)
def vest(s, col, lo=1.2, ease=.022, kind=CLOTH, vee=(4.0, 2.2), slot=0, split=True): f = s.torso(lo, .08, 'crew', vee); f = np.minimum(f, -front(s, 0, 6, .02, .02)) if split else f; s.wear(f, ease, col, kind, slot, 10, .009); return f
def stripes(s, f, ys, ease, col=(.86, .88, .86), h=.14):
    for y in ys: C = s.suit.C; s.wear(np.minimum(f, np.where(s.arm > .5, -1, h - np.abs(C[:, 1] - y))), ease, col, STRIPE, 0, 10, .002, cover=False, far=.05)

NAVY, BLACK, WHITE = (.075, .10, .19), (.035, .035, .042), (.86, .86, .84); BROWN, BLOND, DARK, RED, GREY = (.16, .09, .05), (.55, .38, .19), (.045, .032, .027), (.36, .13, .06), (.42, .41, .40)
def casual(s): s.trousers(col=(.13, .19, .30), hem=.02); s.shoes((.82, .82, .80)); s.wear(s.torso(.5, 2.05, 'crew'), lambda C: .026 - .012 * np.exp(-((C[:, 1] - .62) / .22) ** 2) * (np.abs(C[:, 0]) < 1.9), (.20, .23, .34), KNIT, 1, 9, .009); C = s.suit.C; s.wear(np.minimum(np.minimum((.5 - s.arm) * 6, .72 - C[:, 1]), C[:, 1] - .42), .015, (.16, .19, .28), KNIT, 1, 6, .008); s.wear(np.minimum(np.minimum((C[:, 2] - .3) * 2, 1.75 - C[:, 1]), np.minimum(C[:, 1] - .85, np.minimum(.95 - np.abs(C[:, 0]), 1.75 - np.abs(C[:, 0]) - (C[:, 1] - .85) * .9))), .0315, (.19, .22, .33), KNIT, 1, 9, .006, cover=False, far=0); f = np.minimum(np.minimum(6.0 - C[:, 1], C[:, 1] - np.interp(C[:, 2], [-.4, 0, .9], [4.9, 5.35, 5.05])), 1.0 - np.abs(C[:, 0])); s.wear(f, lambda C: .026 + .022 * ramp(-C[:, 2], -.3, .3) - .012 * ramp(C[:, 1], 5.6, 6.0), (.18, .21, .31), KNIT, 1, 8, .014); short(s, BROWN); return dict(tone=(.80, .59, .46), face=2)
def layers(s): s.trousers(col=(.42, .34, .24), kind=CLOTH, hem=.018); s.shoes((.30, .19, .12), (.75, .70, .62)); s.belt(); tee(s, (.80, .80, .77), slot=0, sleeve=.05, ease=.007); jacket(s, (.16, .27, .24), .35, .2, 5.5, .30, .021, CLOTH, lapel=False, sleeve=1.35); collar(s, (.15, .25, .22), .026, 5.95, 5.4, CLOTH, 1, .30); swept(s, BLOND); s.beard(np.array(BLOND) * .8, .004); return dict(tone=(.85, .64, .52), iris=(.22, .34, .42), face=2)
def suit(s): s.trousers(col=(.085, .095, .13), kind=WOOL, hem=.020, slot=4); s.shoes((.07, .045, .035), (.03, .03, .03), kind=LEATHER, slot=0); shirt(s, (.88, .89, .90)); tie(s, (.36, .06, .08)); jacket(s, (.085, .095, .13), slot=4); buttons(s, 1.35, 1.75, 2, (.05, .05, .06), .0); swept(s, DARK, .014); return dict(tone=(.50, .33, .23))
def punk(s): s.trousers(col=(.05, .055, .07), loose=.006, hem=.008); s.shoes((.05, .05, .05), (.04, .04, .04), -6.0); s.belt(col=(.04, .04, .04)); tee(s, (.72, .72, .70), slot=0, sleeve=.05, ease=.007); jacket(s, (.045, .042, .045), .6, .4, 5.5, .42, .019, LEATHER, slot=0); mohawk(s, (.42, .07, .05), DARK); return dict(tone=(.83, .62, .50), iris=(.25, .35, .28))
def beach(s): s.trousers(-3.35, 1.45, (.10, .38, .48), CLOTH, 2, .018, .03); s.shoes((.75, .72, .65), WHITE, -7.45, CLOTH); s.wear(s.torso(.45, -.02, 'tank'), .011, (.86, .84, .78), CLOTH, 1, 7, .006); curls(s, BROWN, .024); glasses(s); return dict(tone=(.66, .45, .32), face=2)
def explorer(s): s.trousers(col=(.27, .25, .18), kind=CLOTH, loose=.018, hem=.02, knee=.006); s.shoes((.24, .15, .09), (.09, .08, .07), -6.4); s.belt(); tee(s, (.62, .58, .50), slot=0, sleeve=.05, ease=.007); jacket(s, (.29, .30, .20), .2, 1.0, 5.4, .36, .022, CLOTH, lapel=False, sleeve=1.25); collar(s, (.27, .28, .19), .027, 5.95, 5.35, CLOTH, 1, .34); None if s.female else pockets(s, (.27, .28, .19), 1); pack(s); short(s, RED); s.beard(np.array(RED) * .85, .010); return dict(tone=(.84, .63, .51), iris=(.25, .36, .42))
def pockets(s, col, slot, ys=(3.75,), ease=.0265):
    C = s.suit.C
    for y in ys:
        for sg in (1, -1): s.wear(np.where((C[:, 2] > .2) & (s.arm < .4), np.minimum(.32 - np.abs(C[:, 0] * sg - .82), .34 - np.abs(C[:, 1] - y)), -1), ease, col, CLOTH, slot, 9, .005, cover=False, far=0)
def pack(s): s.box([0, 3.7, -1.15], [1.02, 1.55, .52], (.20, .23, .17), CLOTH, bone='Chest', round_=.4, far=.12); s.box([0, 3.0, -1.72], [.72, .62, .18], (.18, .21, .15), CLOTH, bone='Chest', round_=.4); s.box([0, 5.25, -1.15], [1.0, .22, .36], (.36, .27, .16), CLOTH, bone='Chest', round_=.6, far=.1); C = s.suit.C; s.wear(np.minimum(np.minimum((.55 - s.arm) * 4, C[:, 1] - 2.6), .11 - np.abs(np.abs(C[:, 0]) - .92)), .033, (.13, .14, .11), CLOTH, 0, 9, .006, cover=False, far=.04)
def glasses(s):
    for sg in (1, -1): s.box([.31 * sg, 7.27, 1.52], [.215, .15, .03], (.02, .02, .025), METAL, round_=.55, bone='Head', far=.2)
    s.box([0, 7.31, 1.56], [.12, .025, .02], (.02, .02, .025), METAL, bone='Head')
    for sg in (1, -1): s.box([.72 * sg, 7.31, 1.0], [.02, .025, .5], (.02, .02, .025), METAL, bone='Head')
HARD = lambda C: 7.62 + .12 * (C[:, 2] - .5); PEAK = lambda C: 7.66 + .10 * (C[:, 2] - .5); COMBAT = lambda C: np.interp(C[:, 2], [-.4, .2, .75, .95, 1.5], [7.0, 7.0, 7.05, 7.72, 7.74])
def builder(s, hair=DARK, tone=(.42, .27, .18)): s.trousers(col=(.16, .20, .28), kind=DENIM, loose=.017, hem=.022, knee=.004); s.shoes((.42, .28, .15), (.10, .09, .08), -6.6, slot=0); s.belt(); up = .004 * (s.fine > 1); tee(s, (.36, .38, .40), 1.2 if up else .55); f = vest(s, (.95, .36, .04), .9, .020 + up); stripes(s, f, (1.7, 2.7), .0225 + up); C = s.suit.C; s.wear(np.minimum(f, np.where(C[:, 1] > 2.7, .12 - np.abs(np.abs(C[:, 0]) - .95), -1)), .0225 + up, (.86, .88, .86), STRIPE, 0, 10, .002, cover=False, far=0); under(s, hair, HARD); s.dome(HARD, .021, (.93, .72, .08), RUBBER, 0, .042, .012); return dict(tone=tone, face=1 if s.female else 2)
def armour(s, col, uniform, line, camo=False): s.trousers(col=uniform, kind=CAMO if camo else CLOTH, loose=.018, hem=.014, knee=.006, slot=0); s.shoes((.05, .045, .04), (.03, .03, .03), -6.0, slot=0); s.belt(1.42, (.06, .06, .06), .024); s.wear(s.torso(.6, 2.05, 'crew'), .015, uniform, CAMO if camo else CLOTH, 0, 7, .007); collar(s, uniform, .017, 5.95, 5.4, CAMO if camo else CLOTH, 0, .08); s.wear(s.torso(1.75, .02, 'tank', hi=5.6), .034, col, CLOTH, 0, 12, .014); [s.box([x, y, 1.6], [.27, .34, .13], np.array(col) * .85, CLOTH, snap=.03, bone='Torso', far=.1) for x, y in ((-.62, 2.4), (0, 2.4), (.62, 2.4))]
def swat(s): armour(s, (.05, .055, .065), (.075, .085, .105), None); C = s.suit.C; b = s.head(); f = np.where(np.hypot(b.C[:, 0] / .55, (b.C[:, 1] - 7.27) / .19) < 1, np.where(b.C[:, 2] > .9, np.hypot(b.C[:, 0] / .55, (b.C[:, 1] - 7.27) / .19) - 1, 1), np.hypot(b.C[:, 0] / .55, (b.C[:, 1] - 7.27) / .19) - 1); f = np.where(b.C[:, 2] < .8, 1, f); b.smooth(3); b.P += b.normals() * .005; b.N = None; p = b.cut(f).paint((.04, .04, .05), KNIT); p.shell(0, .004); p.keep, p.far = .4, .1; s.parts.append(p); g = s.skin.C; s.scalp = np.where(g[:, 1] > 6.2, np.where((g[:, 2] > .85), np.hypot(g[:, 0] / .55, (g[:, 1] - 7.27) / .19) - 1.15, .5), -9); s.dome(COMBAT, .022, (.06, .065, .075), RUBBER, 0, .0, .004, soft=18); return dict(tone=(.80, .60, .48))
def police(s): s.trousers(col=NAVY, kind=WOOL, slot=0); s.shoes((.03, .03, .035), (.02, .02, .02), slot=0); s.wear(s.torso(1.2, .75, 'crew', (5.1, 1.3)), .013, (.24, .36, .54), CLOTH, 0, 7, .006); collar(s, (.22, .34, .52), .017, 6.0, 5.4, CLOTH, 0, .08); tie(s, (.04, .05, .10)); s.belt(1.38, (.03, .03, .035), .021); [s.box([x, 1.36, .5], [.12, .28, .2], (.03, .03, .035), LEATHER, bone='Hips') for x in (-1.72, 1.72)]; pockets(s, (.22, .34, .52), 0, ease=.0165); s.box([.85, 4.35, 1.5], [.13, .17, .03], (.85, .66, .20), METAL, snap=.015, bone='Chest', far=.1); under(s, DARK, PEAK); s.dome(PEAK, .013, NAVY, WOOL, 0, .058, .0, crown=.014); s.box([0, 7.98, 1.55], [.12, .13, .03], (.85, .66, .20), METAL, bone='Head', snap=.01); return dict(tone=(.76, .56, .43), face=2)
def weekend(s): s.trousers(col=(.22, .33, .48), loose=.005, hem=.010, hi=1.75); s.shoes((.85, .84, .82)); tee(s, (.62, .28, .25), 1.0, .5, .008, vee=(4.75, 1.5), neck='crew'); long(s, BROWN, .30); return dict(tone=(.82, .61, .49), face=1)
def evening(s): s.shoes((.10, .03, .04), (.06, .02, .03), -7.72, slot=3); dress(s, (.05, .22, .20)); bun(s, DARK); return dict(tone=(.62, .41, .29), face=1)
def dress(s, col, hem=-3.0):
    s.wear(s.torso(1.5, -.02, 'crew', (4.55, 1.5)), .006, col, CLOTH, 1, 6, .005); b = s.skirt_.copy(); b.soften_weights(14); b.P += b.normals() * (.004 + (s.fine > 1) * .016 * ramp(hem + 1.6 - b.C[:, 1], 0, 1.6))[:, None]; b.N = None; y = b.C[:, 1]; s.wear(s.legs(1.38, 1.68), .0085, np.array(col) * .6, LEATHER, 0, 5, .005); p = b.cut(np.minimum(y - hem, 1.75 - y)).paint(col, CLOTH, 1); p.shell(0, .006); p.far = .3; s.parts.append(p); s.cover(s.legs(hem + (.6 if s.fine <= 1 else .12), 1.8)); s.wear(s.legs(-.9, 1.4), -.028, col, CLOTH, 1, 0, .003)
def executive(s): s.trousers(col=(.10, .10, .12), kind=WOOL, hem=.022, loose=.008, slot=4, hi=1.75); s.shoes((.05, .045, .05), (.03, .03, .03), -7.72, slot=0); s.wear(s.torso(1.2, 1.9, 'crew', (4.6, 1.5)), .007, (.86, .84, .80), CLOTH, 0, 6, .005); jacket(s, (.10, .10, .12), .1, 2.1, 5.4, .50, .013, slot=4); buttons(s, 1.75, 1.95, 1, (.05, .05, .06)); long(s, BLOND, .17, 115, -.2, .02); return dict(tone=(.86, .66, .55), iris=(.24, .36, .44), face=1)
def street(s): s.trousers(col=(.05, .05, .06), loose=.004, hem=.006, hi=1.75); s.shoes((.05, .05, .05), (.05, .05, .05), -5.7); s.belt(1.62, (.05, .05, .05)); tee(s, (.75, .75, .73), 1.5, .05, .005, slot=0); jacket(s, (.30, .06, .08), 1.6, 1.6, 5.4, .55, .015, LEATHER, slot=1); long(s, (.10, .24, .22), .14, 110, .3, .03); return dict(tone=(.86, .67, .57), iris=(.30, .42, .35), face=1)
def commando(s): armour(s, (.20, .21, .14), (.26, .27, .18), None, True); bun(s, BROWN, True); return dict(tone=(.70, .49, .36), face=1)
R = lambda c=0, a=0, f=0: dict(caucasian=c, asian=a, african=f)
HEIGHT = {'men': 1.79, 'women': 1.69}
BUILD = {sex: {f'macrodetails/proportions/{g}-young-averagemuscle-averageweight-idealproportions': .8, 'torso/torso-scale-horiz-decr': k} for sex, g, k in (('men', 'male', .45), ('women', 'female', .2))}
def average(h, sex): return h.features(h.shape('male' if sex == 'men' else 'female', R(.4, .3, .3)), BUILD[sex])
def skeleton(h, sex):
    """Joint positions shared by everyone of one build, and the scale from decimetres."""
    V = average(h, sex); low = V[np.unique(h.faces['helper-tights'])][:, 1].min(); b = V[np.unique(h.faces['body'])][:, 1]; k = HEIGHT[sex] / np.ptp(b); return (h.joints(V) - [0, low, 0]) * k, k
