"""The fourteen people the player can be, each with every outfit, one small file per look in public/assets/cast.
Bodies and faces: MakeHuman base mesh and targets (CC0). Fitting and clothes: wear.py. Moves come from people.bin.
Usage: python tools/people/heroes.py <makehuman data folder> <animation library .glb> <work folder> [person or person/outfit ...]"""
import gzip, json, os, struct, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import body, wear, shape
from body import BONES
from wear import R, BROWN, BLOND, DARK, RED, GREY, WHITE, BLACK, NAVY
from shape import *
OUT = os.path.join(HERE, '..', '..', 'public', 'assets', 'cast'); JET = (.022, .018, .017)

# ---- hair: outfits bring their own, so those calls do nothing while a person from this list is being dressed
REAL = {n: getattr(wear, n) for n in ('short', 'swept', 'buzz', 'curls', 'long', 'bun', 'mohawk', 'under')}
def quiet(n): return lambda s, *a, **k: None if getattr(s, 'mine', None) else REAL[n](s, *a, **k)
for n in REAL: setattr(wear, n, quiet(n))
_beard = wear.Tailor.beard; wear.Tailor.beard = lambda s, col, thick=.007: None if getattr(s, 'mine', None) else _beard(s, col, thick)
def locks_below(s, col, length, line, n=95):
    """Long hair that comes out from under a hat."""
    b = lambda C: (C[:, 1] < line(C) - .05) & (C[:, 2] < .42); return REAL['long'](s, col, length, n) if line is None else s.strands(int(n * 3.4 * s.dense), col, lambda P, n_, t, RC: tang(wear.DOWN * 1.2 + np.array([0, 0, -.35]), n_ * np.where(P[:, 1:2] > s.place([0, 7.0, .5])[0][1], 1, .35)), length, .017 / s.dense ** .5, .013, where=b, steps=7, stiff=.35, wave=.06, jitter=.05, rough=.03)
tang = wear.tang
def coils(s, col, thick, n):
    """Tight curls that keep a round outline."""
    s.cap(lambda C, f: thick * ramp(f, -.02, .5) * (1 + .05 * np.sin(C[:, 0] * 23) * np.sin(C[:, 1] * 21 + C[:, 2] * 19)), col)
    s.strands(n, col, lambda P, n_, t, RC: tang(np.stack([np.cos(RC[:, 0] * 40 + t * 9), np.sin(RC[:, 1] * 37 + t * 9), np.cos(RC[:, 2] * 43 + t * 5)], 1), n_) + n_ * (.35 - .9 * t), .026, .012, thick * .97, steps=4, lift=.12, curl=.9)

# ---- combed hair: many fine locks lying along the head
def comb(s, col, n, way, length, thick, width=.011, where=None, lift=0.0, cap=True, steps=5, tidy=.035, **k):
    """way(RC, t) gives the direction for a root on the standard head; thick is a height, or a function of the place."""
    hi = thick if callable(thick) else (lambda C: np.full(len(C), thick))
    if cap: s.cap(lambda C, f: (hi(C) * .86) * ramp(f, -.02, .22), col, shift=0.0)
    n = int(n * s.dense); s.strands(n, col, lambda P, n_, t, RC: tang(way(RC, t), n_), length, width / s.dense ** .5, float(np.max(hi(np.array([[0, 8.1, .5]])))) * .95, where=where, steps=steps, lift=lift, jitter=.07, rough=tidy, **k)
V3 = lambda RC, x, y, z: np.stack(np.broadcast_arrays(np.asarray(x, float) + 0 * RC[:, 0], np.asarray(y, float), np.asarray(z, float)), 1)
def crop_(s, col, part=.30, vol=.020):
    """Short sides, longer top brushed over and up from a parting."""
    top = lambda C: ramp(C[:, 1], 7.62, 8.1); hi = lambda C: .0045 + vol * top(C) * (1 + .35 * ramp(C[:, 2], .4, 1.1))
    s.cap(lambda C, f: hi(C) * .9 * ramp(f, -.02, .16), col)
    comb(s, col, 420, lambda RC, t: V3(RC, np.where(RC[:, 0] > part, .9, -.95), .35 - .9 * t, .30 - .35 * ramp(RC[:, 2], 1.1, .2) * 2), lambda C: .055 + .025 * ramp(C[:, 2], .3, 1.1), lambda C: np.full(len(C), vol * 1.05), where=lambda C: C[:, 1] > 7.8, cap=False)
    comb(s, col, 300, lambda RC, t: V3(RC, 0, -1, -.45), .028, lambda C: np.full(len(C), .006), .008, where=lambda C: C[:, 1] <= 7.95, cap=False, steps=4)
def slick(s, col, vol=.018):
    """Brushed back from the forehead, close at the sides."""
    top = lambda C: ramp(C[:, 1], 7.6, 8.1); s.cap(lambda C, f: (.0045 + vol * top(C)) * ramp(f, -.02, .18), col)
    comb(s, col, 460, lambda RC, t: V3(RC, RC[:, 0] * .25, .30 - .8 * t, -1.0), .085, lambda C: np.full(len(C), vol * 1.1), where=lambda C: C[:, 1] > 7.8, cap=False)
    comb(s, col, 300, lambda RC, t: V3(RC, 0, -.7, -.8), .030, lambda C: np.full(len(C), .006), .008, where=lambda C: C[:, 1] <= 7.95, cap=False, steps=4)
def tousled(s, col, vol=.024, seed=3):
    """Loose, wind-blown top falling over the forehead."""
    top = lambda C: ramp(C[:, 1], 7.55, 8.05); s.cap(lambda C, f: (.006 + vol * top(C)) * ramp(f, -.02, .2), col)
    way = lambda RC, t: V3(RC, np.sin(RC[:, 2] * 5 + seed) * .55 + .45, .30 - 1.0 * t, .85 * ramp(RC[:, 2], .1, .8) - .5)
    comb(s, col, 440, way, lambda C: .055 + .03 * ramp(C[:, 2], .5, 1.1), lambda C: np.full(len(C), vol * 1.1), .012, where=lambda C: C[:, 1] > 7.75, cap=False, tidy=.10)
    comb(s, col, 300, lambda RC, t: V3(RC, 0, -1, -.4), .036, lambda C: np.full(len(C), .008), .009, where=lambda C: C[:, 1] <= 7.95, cap=False, steps=4)
def flow(s, col, end=4.7, part=.12, wave=.10, vol=.016, n=620, over=0.0, w=.014, pull=.52):
    """Long hair falling from a parting and ending level at a height on the standard body; over sweeps the front across one side of the face."""
    s.cap(lambda C, f: vol * ramp(f, -.02, .3), col); hi, lo, cheek = s.place([0, 8.35, .5])[0][1], s.place([0, 7.8, .5])[0][1], s.place([0, 7.0, .5])[0][1]
    def go(P, n_, t, RC):
        sd = np.where(RC[:, 0] > part, 1.0, -1.0); up = ramp(P[:, 1], lo, hi)[:, None]; fr = ramp(RC[:, 2], .7, 1.2)[:, None] * (1 - up * .5); back = 1 - over * ramp(RC[:, 2], .75, 1.15)[:, None] * (sd < 0)[:, None]
        return tang(wear.DOWN * 1.25 + sd[:, None] * [1.3, 0, 0] * up + np.array([0, 0, -.62]) * fr * back + sd[:, None] * np.array([.52, 0, 0]) * fr * back, n_ * np.where(P[:, 1:2] > cheek, 1, .35))
    s.strands(int(n * s.dense), col, go, lambda C: np.maximum(.05, (C[:, 1] - end) * .112), w / s.dense ** .5, vol, steps=8, stiff=.35, wave=wave, jitter=.05, rough=.025, pull=pull, free=cheek)
def gathered(s, col, at, n=420, vol=.010):
    """Hair pulled smoothly to one point on the back of the head."""
    s.cap(lambda C, f: vol * ramp(f, -.02, .3), col); c = s.place(at)[0]; s.strands(int(n * s.dense), col, lambda P, n_, t, RC: tang((c - P) * 8, n_), .095, .010 / s.dense ** .5, vol * 1.05, steps=6, jitter=.05, rough=.025); return c
def tail(s, col, c, length=.36, n=90, wide=.013, w=.014, back=.9, wave=.05):
    d = s.rng.normal(0, wide, (n, 3)); m = s.suit.C[:, 1] > 3.6; p = locks(s.rng, c + d, np.tile([0, .3, -1.0], (n, 1)), lambda P, n_, t: np.array([0, -1, 0]) + np.array([0, .7, -back]) * (1 - t) ** 2.0 * np.ones((len(P), 1)), s.suit.P[m], s.suit.normals()[m], length, w, .014, steps=9, color=col, lift=.01, floor=s.place([0, 6.3, .3])[0][1], wave=wave, rough=.03); p.far = .0; s.parts.append(p)
def pony(s, col, length=.36):
    c = gathered(s, col, [0, 7.95, -.42]); tail(s, col, c, length); s.box([0, 7.95, -.46], [.15, .15, .10], (.05, .05, .06), CLOTH, bone='Head', round_=.8)
def knot(s, col):
    c = gathered(s, col, [0, 7.72, -.45]); q = s.rng.normal(size=(120, 3)); q /= np.linalg.norm(q, axis=1, keepdims=True); g = np.random.default_rng(3).normal(size=(500, 3)); g /= np.linalg.norm(g, axis=1, keepdims=True); p = locks(s.rng, c + q * .034, q, lambda P, n_, t: np.cross(n_, [0, .3, -1.0]), c + g * .032, g, .09, .012, .006, steps=6, color=col, floor=0, rough=.03); p.far = 0.0; s.parts.append(p); b = s.box([0, 7.72, -.5], [.36, .36, .30], np.array(col) * .8, HAIR, round_=1.0, bone='Head', far=.2); b.C[:, 2] = -.5
def braid(s, col, length=.42, side=0.0):
    """Smooth hair gathered low, then three strands plaited down the back."""
    c = gathered(s, col, [0, 7.35, -.42]); m = s.suit.C[:, 1] > 2.4; sp, sn = s.suit.P[m], s.suit.normals()[m]; k = 46; t = np.linspace(0, 1, k); path = np.stack([c[0] + side * t, c[1] - length * t, np.full(k, c[2])], 1); path[:, 2] -= .02 * np.sin(np.pi * np.minimum(1, t * 3) / 2)
    for i in range(k): j = np.argmin(((sp - path[i]) ** 2 * [1, 1, .15]).sum(1)); path[i, 2] = min(path[i, 2], sp[j, 2] - .020) if path[i, 1] < c[1] - .08 else path[i, 2]
    for _ in range(6): path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
    chest = BONES.index('Chest'); head = BONES.index('Head'); a = np.linspace(0, 2 * np.pi, 9, endpoint=False)
    for q in range(3):
        ph = q * 2 * np.pi / 3; big = .0135 * (1 - .45 * t); cx = path + np.stack([np.sin(t * 34 + ph) * big * 1.05, 0 * t, np.sin(2 * (t * 34 + ph)) * big * .55], 1); P, N, C, W = [], [], [], []
        for i in range(k): r = big[i] * .98; o = np.stack([np.cos(a), 0 * a, np.sin(a)], 1); P.append(cx[i] + o * r); N.append(o); C.append(np.stack([a * 1.6 + q * 3, np.full(9, t[i] * 4.2), np.full(9, .02)], 1)); w = np.zeros((9, 20)); u = 1 - ramp(np.array([t[i]]), .05, .5)[0]; w[:, head] = u; w[:, chest] = 1 - u; W.append(w)
        F = [f for i in range(k - 1) for j in range(9) for A, B, D, E_ in [(i * 9 + j, i * 9 + (j + 1) % 9, (i + 1) * 9 + (j + 1) % 9, (i + 1) * 9 + j)] for f in ([A, B, D], [A, D, E_])]; p = Part(np.vstack(P), np.vstack(C), np.vstack(W), np.array(F), col, HAIR, 0, np.vstack(N)); p.keep, p.far = 1, .15; s.parts.append(p)
    e = path[-1]; g = s.rng.normal(0, .004, (26, 3)); s.parts.append(p := locks(s.rng, e + g, np.tile([0, 0, -1.0], (26, 1)), lambda P, n_, t: np.array([0, -1.0, 0]) * np.ones((len(P), 1)), sp, sn, .06, .010, .010, steps=4, color=col, floor=9, rough=.05)); p.far = 0.0
def spikes(s, col, vol=.075, n=150, back=.55):
    """Upright, pointed locks swept away from the face."""
    s.cap(lambda C, f: .020 * ramp(f, -.02, .3), col)
    s.strands(n, col, lambda P, n_, t, RC: n_ * (1.1 - .5 * t) + V3(RC, RC[:, 0] * .5, .55, -back + 1.1 * ramp(RC[:, 2], .85, 1.2)), lambda C: vol * (.7 + .5 * ramp(C[:, 1], 7.5, 8.2)), .040, .004, where=lambda C: C[:, 1] > 7.25, steps=5, lift=.9, jitter=.08, rough=.06)
    s.strands(60, col, lambda P, n_, t, RC: tang(V3(RC, .4 * np.sign(RC[:, 0] + .1), -.7, .5), n_) + n_ * .25, .062, .026, .014, where=lambda C: (C[:, 2] > .95) & (C[:, 1] > 7.9), steps=5, lift=.35, rough=.05)

# ---- clothes that only these people wear
def sport(s):
    c, d = ((.05, .06, .08), (.80, .20, .12)) if not s.female else ((.10, .11, .16), (.20, .52, .56)); C = s.suit.C
    s.trousers(col=c, kind=CLOTH, loose=.014, hem=.010, hi=1.6); s.shoes((.84, .84, .82), WHITE); s.wear(np.minimum(s.legs(-6.9, 1.4), .11 - np.abs(C[:, 2] - .12 - .02 * C[:, 1]) - 9 * (np.abs(C[:, 0]) < .95 - .02 * C[:, 1])), .0215, (.86, .86, .84), CLOTH, 0, 5, .002, cover=False, far=0)
    wear.tee(s, (.84, .84, .82), slot=0, sleeve=.05, ease=.006); wear.jacket(s, d, .55, .9, 5.7, .14, .018, CLOTH, lapel=False, sleeve=2.08); wear.collar(s, d, .024, 6.05, 5.35, CLOTH, 1, .16)
    s.wear(np.minimum(np.minimum((.5 - s.arm) * 6, .78 - C[:, 1]), C[:, 1] - .48), .016, c, KNIT, 0, 6, .007)
def gala(s):
    s.trousers(col=(.03, .03, .038), kind=WOOL, hem=.018, slot=0); s.shoes((.02, .02, .022), (.02, .02, .02), kind=LEATHER, slot=0); s.wear(s.torso(1.2, 2.12, 'crew'), .009, (.90, .90, .89), CLOTH, 0, 7, .005); wear.collar(s, (.90, .90, .89), .013, 6.02, 5.42, CLOTH, 0, .07); wear.jacket(s, (.24, .035, .06), .0, 1.7, 5.4, .46, .018, WOOL, slot=1)
    for sg in (1, -1): s.box([.17 * sg, 5.62, 1.02], [.15, .11, .05], (.02, .02, .025), CLOTH, snap=.02, bone='Chest', round_=.5, far=.1)
    s.box([0, 5.62, 1.04], [.05, .07, .06], (.02, .02, .025), CLOTH, snap=.022, bone='Chest', far=.1); s.wear(np.minimum(s.legs(1.35, 1.95), 1), .012, (.03, .03, .038), CLOTH, 0, 6, .004); wear.buttons(s, 2.3, 4.5, 4, (.05, .05, .06))
def blouse(s):
    s.trousers(col=(.50, .42, .31), kind=CLOTH, loose=.008, hem=.014, hi=1.75); s.shoes((.28, .16, .10), (.12, .09, .07), -7.0); s.belt(1.62, (.22, .12, .07)); wear.tee(s, (.86, .84, .79), 1.4, .05, .006, slot=0); wear.jacket(s, (.16, .30, .34), .2, .6, 5.45, .42, .014, KNIT, lapel=False, sleeve=1.9)
def shore(s):
    s.trousers(-2.9, 1.7, (.62, .30, .22) if s.female else (.10, .38, .48), CLOTH, 2, .016, .028); s.shoes((.75, .72, .65), WHITE, -7.45, CLOTH); s.wear(s.torso(.9 if s.female else .45, .42, 'crew'), lambda C: .010 + .024 * wear.ramp(2.1 - C[:, 1], 0, .5), (.88, .86, .80), CLOTH, 1, 7, .006); wear.glasses(s)
def onskin(s, f, ease, col, kind, slot=0, hem=.004, soft=4, far=.2):
    """A piece built on the neck and chest themselves; the base for clothes has no front of the neck."""
    b = s.skin.cut(np.minimum(np.minimum(s.skin.C[:, 1] - 4.6, 6.7 - s.skin.C[:, 1]), 1.9 - np.abs(s.skin.C[:, 0]))).finer(); b.N = None; b = b.finer() if hem < .003 and s.fine > 1.5 else b; n = b.normals(); p0 = b.P.copy(); b.smooth(soft); b.P += n * np.maximum(0, -((b.P - p0) * n).sum(1))[:, None]; b.P += b.normals() * ease(b.C)[:, None]; b.N = None; p = b.cut(f(b.C)).paint(col, kind, slot); p.keep = .5 if s.fine > 1.5 else .35; p.trim(.008); p.shell(0, hem); p.lined(lambda c: np.ones(len(c), bool)); p.far = far; s.parts.append(p); return p
def lines(s, col, line, w, ease, kind=METAL): onskin(s, lambda C: np.minimum(w - np.abs(C[:, 1] - line(C)), 1.05 - np.abs(C[:, 0])), lambda C: np.full(len(C), ease), col, kind, hem=.002, far=0)
def neckband(s, col, kind=CLOTH, slot=0):
    """A buttoned shirt collar: high at the back, its two points spreading at the front."""
    def f(C): x, y, z = np.abs(C[:, 0]), C[:, 1], C[:, 2]; top = np.interp(z, [-.4, .2, .9], [6.14, 6.02, 5.84]); low = np.interp(z, [-.4, .2, .9], [5.72, 5.55, 5.36]); return np.minimum(np.minimum(top - y, y - low), np.where(z > .35, x - .035 - np.maximum(0, 5.80 - y) * .62, 1))
    onskin(s, f, lambda C: .009 + .008 * np.clip((5.95 - C[:, 1]) / .5, 0, 1), col, kind, slot)
def evening_shirt(s, col=(.92, .92, .91), lo=1.2, sleeve=1.98, slot=0): s.wear(s.torso(lo, sleeve, 'crew'), .009, col, CLOTH, slot, 7, .005); onskin(s, lambda C: np.minimum(5.80 - .35 * np.clip(C[:, 2], 0, .6) - C[:, 1], C[:, 1] - 5.05), lambda C: np.full(len(C), .0085), col, CLOTH, slot, far=0); neckband(s, col, CLOTH, slot)
GOLD, SILVER = (.80, .56, .22), (.72, .74, .78)
def earrings(s, col, drop=.13):
    for sg in (1, -1): s.box([.80 * sg, 6.83 - drop, .46], [.035, drop, .035], col, METAL, bone='Head', round_=.7); s.box([.80 * sg, 6.86, .46], [.045, .045, .045], col, METAL, bone='Head', round_=1.0)
def skirt(s, col, kind, hem, ease=.004, slot=1, open_=None, top=1.75):
    b = s.skirt_.copy(); b.soften_weights(14); b.P += b.normals() * (ease + .016 * ramp(hem + 1.6 - b.C[:, 1], 0, 1.6) * (hem > -4))[:, None]; b.N = None; y = b.C[:, 1]; f = np.minimum(y - hem, top - y)
    if open_ is not None: f = np.minimum(f, np.where(b.C[:, 2] > 0, np.abs(b.C[:, 0]) - open_(y), 1))
    p = b.cut(f).paint(col, kind, slot); p.trim(.012); p.shell(0, .007); p.lined(lambda c: c[:, 1] < hem + 2.2); p.far = .3; s.parts.append(p); return p
def fedora(s, col, band):
    """Built ring by ring: flat brim turned up at the sides, a pinched crown with a crease along the top."""
    line = lambda C: 7.62 + .05 * (C[:, 2] - .5); H = s.head(); m = np.abs(H.C[:, 1] - 7.66) < .12; q = H.P[m]; lo, hi = q.min(0), q.max(0); mid = (lo + hi) / 2; rx, rz = (hi[0] - lo[0]) / 2 + .013, (hi[2] - lo[2]) / 2 + .013; base = mid[1] - .004; n = 56; a = np.linspace(0, 2 * np.pi, n, endpoint=False); sx, cz = np.sin(a), np.cos(a)
    def rings(prof, col, kind, far):
        P = []
        for k, off, y in prof:
            X, Z = sx * (rx * k + off), cz * (rz * k + off); up = np.clip(y / .10, 0, 1); front = np.clip(cz, 0, 1); X = X * (1 - .26 * up * front ** 1.5); Y = np.full(n, base + y); Y -= .022 * np.clip(y / .10, 0, 1) ** 4 * np.exp(-(X / .026) ** 2); Y += .010 * np.clip(y / .10, 0, 1) ** 2 * cz * .8; w = np.clip(off / .055, 0, 1); Y += w * (.017 * sx ** 2 - .012 * np.clip(cz, 0, 1) ** 2 + .004); P.append(np.stack([mid[0] + X, Y, mid[2] + Z], 1))
        P = np.vstack(P); m_ = len(prof); F = [t for i in range(m_ - 1) for j in range(n) for A, B, C, D in [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j)] for t in ([A, B, C], [A, C, D])]
        W = np.tile(np.eye(20)[BONES.index('Head')], (len(P), 1)); p = Part(P, np.stack([(P[:, 0] - mid[0]) * 10, 7.6 + (P[:, 1] - base) * 10, .5 + (P[:, 2] - mid[2]) * 10], 1), W, F, col, kind, 0); p.far = far; s.parts.append(p); return p
    rings([(1, -.004, -.004), (1, .058, -.004), (1, .061, -.002), (1, .058, .001), (1, .004, .001), (1, .001, .006), (.99, 0, .04), (.97, 0, .07), (.93, 0, .092), (.84, 0, .106), (.66, 0, .111), (.4, 0, .111), (.18, 0, .110), (.001, 0, .110)], col, WOOL, .3)
    rings([(1, .001, .002), (1, .0045, .003), (1, .0045, .030), (1, .001, .031)], band, SATIN, .3); s.hatline = line
def bowtie(s, col=(.02, .02, .025)):
    for sg in (1, -1): s.box([.17 * sg, 5.62, 1.02], [.15, .11, .05], col, SATIN, snap=.02, bone='Chest', round_=.5, far=.1)
    s.box([0, 5.62, 1.04], [.05, .07, .06], col, SATIN, snap=.022, bone='Chest', far=.1)
def detective(s):
    c = (.045, .045, .055); s.trousers(col=(.05, .05, .062), kind=WOOL, hem=.016, slot=0); s.shoes((.03, .02, .02), (.02, .02, .02), kind=PATENT, slot=0); evening_shirt(s, (.88, .88, .87)); wear.tie(s, (.30, .03, .045)); wear.jacket(s, c, 1.25, 2.6, 5.5, .40, .023, SATIN, slot=1, sleeve=2.1); skirt(s, c, SATIN, -4.4, .017, open_=lambda y: .05 + np.maximum(0, 1.2 - y) * .075)
    s.wear(s.legs(1.32, 1.72), .030, np.array(c) * 1.5, LEATHER, 0, 6, .006, keep=.25); s.box([0, 1.52, 1.4], [.20, .19, .05], SILVER, METAL, snap=.03)
    for x in (-.42, .42):
        for y in (2.1, 2.85): s.box([x, y, 1.6], [.055, .055, .025], (.10, .08, .07), PATENT, snap=.02, round_=.8)
    fedora(s, (.05, .05, .06), (.25, .03, .04)); return {}
def star(s):
    if s.female: s.shoes(GOLD, (.10, .08, .05), -7.72, slot=0, kind=METAL); gown(s, (.40, .010, .022), SATIN, -6.7); lines(s, GOLD, lambda C: np.interp(C[:, 2], [-.4, 0, .9], [5.95, 5.86, 5.40]), .035, .004); earrings(s, GOLD); return dict(face=3)
    s.trousers(col=(.022, .022, .028), kind=WOOL, hem=.016, slot=0); s.shoes((.015, .015, .018), (.02, .02, .02), kind=PATENT, slot=0); evening_shirt(s); wear.jacket(s, (.03, .03, .038), .0, 1.7, 5.4, .46, .018, SATIN, slot=1); bowtie(s); wear.buttons(s, 2.3, 4.5, 4, (.05, .05, .06)); return {}
def gown(s, col, kind, hem, sleeve=-.02):
    s.wear(s.torso(1.5, sleeve, 'crew', (4.7, 1.35)), .006, col, kind, 1, 8, .005, keep=.3); s.cover(s.legs(hem + (.6 if hem < -4 else .12), 1.8)); skirt(s, col, kind, hem, top=1.6); s.wear(s.legs(1.40, 1.68), .0115, np.array(col) * .6, SATIN, 1, 12, .004, cover=False); s.wear(s.legs(-.9, 1.4), -.028, col, CLOTH, 1, 0, .003)
def sequin(s):
    if s.female: s.shoes(SILVER, (.08, .08, .09), -7.72, slot=0, kind=METAL); gown(s, (.09, .13, .36), SEQUIN, -2.6, .55); earrings(s, SILVER); return dict(face=3)
    s.trousers(col=(.022, .022, .028), kind=WOOL, hem=.014, slot=0); s.shoes((.015, .015, .018), (.02, .02, .02), kind=PATENT, slot=0); wear.tee(s, (.03, .03, .036), 1.3, slot=0, sleeve=.05, ease=.007); wear.jacket(s, (.16, .16, .19), .0, 1.7, 5.4, .50, .019, SEQUIN, slot=1); return {}
def leather(s):
    k = (.022, .022, .026); hi = 1.75 if s.female else 1.5; s.trousers(col=k, kind=PATENT, loose=.004, hem=.006, hi=hi, slot=0); s.shoes((.02, .02, .022), (.02, .02, .02), -5.6, kind=PATENT, slot=0); s.belt(hi - .12, (.05, .05, .055)); wear.tee(s, (.80, .80, .79), 1.3, .05, .005, slot=0); wear.jacket(s, k, 1.3 if s.female else .7, 1.5, 5.5, .50, .017, PATENT, slot=1, sleeve=2.05)
    s.wear(np.minimum(np.abs(front(s)) * -1 + .035, np.minimum(s.suit.C[:, 1] - 1.6, 5.2 - s.suit.C[:, 1])), .0215, SILVER, METAL, 0, 9, .002, cover=False, far=0); return dict(face=3) if s.female else {}
def front(s): return wear.front(s, 1.5, 5.5, .02, .50)
def velvet(s):
    c = (.42, .02, .05) if s.female else (.05, .07, .22); s.trousers(col=c if s.female else (.022, .022, .028), kind=VELVET if s.female else WOOL, hem=.020 if s.female else .015, loose=.008, slot=1 if s.female else 0, hi=1.75 if s.female else 1.5); s.shoes((.015, .015, .018), (.02, .02, .02), -7.72 if s.female else -7.25, kind=PATENT, slot=0); wear.tee(s, (.02, .02, .025), 1.2, .05, .006, slot=0, kind=SATIN, vee=(4.6, 1.5) if s.female else None); wear.jacket(s, c, .05, 1.9, 5.4, .50, .017, VELVET, slot=1)
    wear.buttons(s, 1.65, 1.95, 2 if not s.female else 1, GOLD)
    if s.female: earrings(s, GOLD, .08); lines(s, GOLD, lambda C: np.interp(C[:, 2], [-.4, 0, .9], [5.95, 5.86, 5.40]), .03, .004); return dict(face=3)
    return {}
def ivory(s):
    c = (.86, .845, .80); s.trousers(col=c, kind=SATIN, hem=.018, loose=.009, slot=4, hi=1.75 if s.female else 1.5); s.shoes((.82, .80, .76) if s.female else (.16, .08, .045), (.10, .08, .06), -7.72 if s.female else -7.25, kind=PATENT, slot=0)
    if s.female: s.wear(s.torso(1.2, .05, 'crew', (4.6, 1.5)), .006, (.03, .03, .036), SATIN, 0, 6, .005)
    else: evening_shirt(s, (.035, .035, .042))
    wear.jacket(s, c, .05, 1.8, 5.4, .48, .017, SATIN, slot=4); wear.buttons(s, 1.45, 1.8, 2, GOLD)
    if s.female: earrings(s, GOLD, .10); return dict(face=3)
    s.box([.86, 4.45, 1.5], [.14, .055, .02], (.62, .02, .04), SATIN, snap=.02, bone='Chest', round_=.3, far=.1); return {}
def limb(s, f, ease, col, kind=LEATHER, slot=0, hem=.003, soft=2):
    """A close piece on bare skin, such as gloves or wrist wraps. f gets the place and how far along the arm it is: 1 elbow, 2 wrist."""
    C = s.skin.C; g = f(C, wear.arm_t(C)); b = s.skin.copy(); b.smooth(soft, .5, np.clip(g * 3, 0, 1)); b.P += b.normals() * ease; b.N = None; p = b.cut(g); p.paint(col, kind, slot); p.keep, p.far = .35, .05; p.shell(0, hem); s.hide[: len(C)] = np.maximum(s.hide[: len(C)], g - .06); s.parts.append(p); return p
def gloves(s, col): limb(s, lambda C, t: np.minimum(np.minimum(t - 1.86, 2.36 - t), np.abs(C[:, 0]) - 3.2), .0022, col)
def strap(s, f, ease, col, kind=LEATHER, **k): return s.wear(f, ease, col, kind, 0, 4, .005, cover=False, keep=.4, far=.05, **k)
def holster(s, side, col=(.13, .07, .035)):
    C = s.suit.C; m = C[:, 0] * side
    for y in (-.75, -1.45): strap(s, np.minimum(.085 - np.abs(C[:, 1] - y), np.minimum(m, .4 - s.arm)), .021, col)
    b = 'UpperLeg.L' if side > 0 else 'UpperLeg.R'; X = np.max(m[(np.abs(C[:, 1] + 1.0) < .25) & (s.arm < .3)]) + .24; strap(s, np.minimum(np.minimum(.07 - np.abs(C[:, 2] - .1), C[:, 1] + 1.4), np.minimum(1.5 - C[:, 1], np.minimum(m - 1.0, .4 - s.arm))), .022, col); s.box([X * side, -1.0, .1], [.10, .62, .24], col, LEATHER, bone=b, round_=.4, far=.15); s.box([(X + .02) * side, -.22, .02], [.065, .24, .13], (.05, .04, .04), RUBBER, bone=b, round_=.4, far=.1); s.box([(X + .02) * side, -.42, .20], [.06, .09, .14], (.25, .25, .27), METAL, bone=b, round_=.3)
def fur(s, f, ease, col, length=.045, n=700, w=.009, lean=(0, -.5, 0)):
    """Thick fur: a soft base with hundreds of short locks standing on it."""
    b = s.suit.copy(); m = b.normals(); b.smooth(6, .5, np.clip(f * 2 + .5, 0, 1)); b.P += b.normals() * ease; b.N = None; p = b.cut(f); N = p.normals(); P = p.P.copy(); q = p.copy(); q.paint(np.array(col) * .8, KNIT, 0); q.keep, q.far = .5, .08; q.shell(0, .012); s.parts.append(q); s.cover(f)
    F = p.F; A = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1); i = s.rng.choice(len(F), int(n * s.dense), p=A / A.sum()); u = s.rng.dirichlet([1, 1, 1], len(i)); R = (P[F[i]] * u[..., None]).sum(1); M = (N[F[i]] * u[..., None]).sum(1); M /= np.linalg.norm(M, axis=1, keepdims=True); o = near(R, P)[0]
    k = locks(s.rng, R, M, lambda Q, n_, t: M * (.75 - .5 * t) + np.array(lean) * (.55 + 1.2 * t), R - M, M, length, w / s.dense ** .5, .0, steps=2, color=col, lift=.3, floor=-9, rough=.16); j = len(k.P) // len(R); k.W = np.repeat(p.W[o], j, 0); k.N = np.repeat(M, j, 0) * .85 + k.N * .15; k.N /= np.linalg.norm(k.N, axis=1, keepdims=True); k.C = np.stack([k.C[:, 0], k.C[:, 1], np.clip(k.C[:, 2], .02, .85)], 1); k.col = np.broadcast_to(np.array(col), (len(k.P), 3)) * s.rng.uniform(.82, 1.12, len(R)).repeat(j)[:, None] if len(np.shape(k.col)) else k.col; k.keep, k.far = 1, 0.0; s.parts.append(k)
def boots(s, col, top, sole=(.05, .04, .035), kind=LEATHER, cuff=.004):
    y = s.suit.C[:, 1]; s.shoes(np.array(col) * .8, sole, -7.3, kind=kind, slot=0); s.wear(np.where(s.arm > .4, -1, np.minimum(top - y, y + 7.62)), lambda C: .0125 + cuff * wear.ramp(C[:, 1], top - 1.2, top) + .004 * np.exp(-((C[:, 1] + 6.9) / .25) ** 2), col, kind, 0, 7, .007, keep=.3, far=.04); strap(s, np.where(s.arm > .4, -1, .085 - np.abs(y - top + .28)), .0205, np.array(col) * .55)
def raider(s):
    C = s.suit.C; hi = 1.75 if s.female else 1.5; k = (.12, .065, .035); s.trousers(col=(.115, .11, .085), kind=CLOTH, loose=.006, hem=.004, hi=hi, slot=0); boots(s, (.17, .09, .045), -5.5); s.belt(hi - .12, k, .015); s.wear(np.minimum(s.torso(hi - .25, -.02, 'crew', (4.95, .75)), np.where(C[:, 1] > 4.7, 1.32 - np.abs(C[:, 0]), 1)), .006, (.40, .115, .05), CLOTH, 1, 6, .005)
    straps = np.minimum(np.minimum((.55 - s.arm) * 4, C[:, 1] - 2.9), .13 - np.abs(np.abs(C[:, 0]) - .98)); strap(s, straps, .013, k); strap(s, np.minimum(.11 - np.abs(C[:, 1] - 3.15), .45 - s.arm), .015, k); s.box([0, 3.15, 1.4], [.14, .13, .05], SILVER, METAL, snap=.016, bone='Chest', round_=.4)
    s.box([0, 4.2, -1.12], [.78, .95, .36], (.20, .13, .07), LEATHER, bone='Chest', round_=.45, far=.12); s.box([0, 4.75, -1.36], [.70, .40, .18], (.15, .09, .05), LEATHER, bone='Chest', round_=.5, far=.08); [s.box([x, 4.0, -1.56], [.08, .13, .04], SILVER, METAL, bone='Chest') for x in (-.4, .4)]
    gloves(s, (.05, .045, .045)); holster(s, 1); holster(s, -1); lines(s, (.10, .05, .03), lambda C: np.interp(C[:, 2], [-.4, 0, .9], [5.95, 5.80, 5.30]), .022, .003, LEATHER); s.box([0, 5.22, 1.06], [.05, .09, .03], (.10, .35, .30), METAL, snap=.006, bone='Chest', round_=.8); return {}
def outlaw(s):
    C = s.suit.C; hi = 1.75 if s.female else 1.5; s.trousers(col=(.085, .06, .045), kind=WOOL, hem=.004, loose=.006, hi=hi, slot=0); boots(s, (.20, .10, .045), -5.2); s.belt(hi - .1, (.16, .08, .04), .016); evening_shirt(s, (.055, .055, .068), 1.2, 1.98)
    wear.jacket(s, (.20, .17, .11), .75, 1.7, 5.4, .44, .015, WOOL, slot=1, sleeve=-.02); wear.buttons(s, 1.5, 2.4, 3, GOLD, 0.0); edge = np.abs(wear.front(s, 1.7, 5.4, .02, .44)); strap(s, np.minimum(.03 - edge, np.minimum(np.minimum(C[:, 1] - 1.2, 5.2 - C[:, 1]), .3 - s.arm)), .0195, (.52, .38, .17), SATIN)
    c = (.03, .20, .22); onskin(s, lambda C: np.minimum(np.interp(C[:, 2], [-.4, .9], [6.05, 5.78]) - C[:, 1], C[:, 1] - np.interp(C[:, 2], [-.4, .9], [5.65, 5.42])), lambda C: np.full(len(C), .016), c, SATIN, 0, .006, 8); s.box([0, 5.45, 1.10], [.15, .14, .09], c, SATIN, snap=.022, bone='Chest', round_=.7, far=.1)
    for x, y, k in ((-.12, 4.0, -.42), (.13, 4.35, .50)): f = np.minimum(np.minimum(.11 + (5.4 - C[:, 1]) * .05 - np.abs(C[:, 0] - x - k * (5.3 - C[:, 1]) * .3), 5.45 - C[:, 1]), np.minimum(C[:, 1] - y - np.abs(C[:, 0] - x) * .5, C[:, 2] - .3)); s.wear(f, .023, np.array(c) * .92, SATIN, 0, 9, .005, cover=False, keep=.5, far=.06)
    holster(s, -1); gloves(s, (.10, .055, .03)); return {}
def warrior(s):
    C = s.suit.C; x = C[:, 0]; lea = (.15, .085, .05); s.trousers(col=(.10, .085, .075), kind=WOOL, loose=.004, hem=.004, slot=0); boots(s, (.12, .075, .045), -5.6); fur(s, np.minimum(s.legs(-5.95, -5.5), 1), .018, (.16, .12, .09), .040, 420, .012)
    s.wear(s.torso(.9, -.02, 'crew'), .008, (.17, .14, .12), KNIT, 0, 6, .006); skirt(s, lea, LEATHER, -2.7, .030, open_=lambda y: .28 + np.maximum(0, 1.0 - y) * .06); s.wear(np.minimum(s.legs(1.05, 1.95), 1), .022, (.22, .12, .06), LEATHER, 0, 6, .008, keep=.3); s.box([0, 1.5, 1.4], [.30, .30, .06], (.55, .42, .22), METAL, snap=.024, round_=.7, far=.1); s.wear(np.minimum(np.minimum(s.legs(-2.2, 1.2), .52 - np.abs(x)), C[:, 2] - .2), .026, (.10, .16, .20), WOOL, 1, 9, .006, cover=False)
    d = C[:, 1] - (3.55 + .82 * x); body = .45 - s.arm; strap(s, np.minimum(.20 - np.abs(d) * .75, np.minimum(body, 5.4 - C[:, 1])), .015, (.20, .11, .055)); s.box([-.35, 3.2, 1.5], [.17, .17, .05], (.55, .42, .22), METAL, snap=.017, bone='Chest', round_=.8, far=.1)
    r = np.where(x > .55, np.minimum(np.minimum(.86 - s.t, C[:, 1] - 3.9), (x - .75) * 1.2), -1); s.wear(r, .024, lea, LEATHER, 0, 9, .010, cover=False, keep=.4, far=.08); r2 = np.where(x > .8, np.minimum(np.minimum(.50 - s.t, C[:, 1] - 4.3), (x - 1.0) * 1.2), -1); s.wear(r2, .038, np.array(lea) * 1.35, LEATHER, 0, 9, .010, cover=False, keep=.4, far=.08)
    fur(s, np.minimum(np.minimum(C[:, 1] - np.interp(np.abs(x), [0, 1.2, 1.9], [5.15, 4.95, 5.0]), np.where(s.t > .28, -1, 1)), 6.0 - C[:, 1]), .022, (.17, .13, .10), .055, 1200, .012); limb(s, lambda C, t: np.minimum(t - 1.35, 1.93 - t), .005, lea); s.war = True; return {}
def champion(s):
    C = s.suit.C; c = (.115, .028, .10); hi = 1.75 if s.female else 1.5; s.trousers(col=(.03, .03, .036), kind=CLOTH, loose=.004, hem=.004, hi=hi, slot=0); boots(s, (.03, .025, .03), -4.6, (.02, .02, .02), PATENT); wear.tee(s, (.04, .04, .048), 1.3, .05, .006, slot=0, vee=(4.7, 1.3) if s.female else None)
    wear.jacket(s, c, 1.25, 2.4, 5.4, .46, .019, WOOL, slot=1, lapel=False, sleeve=1.95); skirt(s, c, WOOL, -5.2, .036, open_=lambda y: .06 + np.maximum(0, 1.2 - y) * .11); s.wear(s.legs(1.38, 1.66), .027, (.04, .035, .04), PATENT, 0, 6, .005, keep=.25); s.box([0, 1.52, 1.4], [.19, .15, .05], SILVER, METAL, snap=.028)
    w = (.60, .58, .62); fur(s, np.minimum(np.minimum(np.where(s.arm > .35, -1, 1), 6.05 - C[:, 1]), np.minimum(C[:, 1] - np.interp(np.abs(C[:, 0]), [0, .7, 1.4], [4.7, 4.9, 5.25]), np.where(C[:, 2] > .3, np.abs(C[:, 0]) - .22, 1))), .024, w, .05, 1300, .012); fur(s, np.where(s.arm > .6, np.minimum(s.t - 1.70, 1.94 - s.t) * 2, -1), .022, w, .036, 620, .011, lean=(0, -.2, 0)); return dict(face=3) if s.female else {}
def rival(s):
    C = s.suit.C; c = (.035, .065, .12); hi = 1.75 if s.female else 1.5; s.trousers(col=(.17, .17, .19), kind=DENIM, loose=.008, hem=.014, hi=hi, slot=0); s.shoes((.78, .76, .72), (.55, .08, .05), -7.05, slot=0); s.belt(hi - .12, (.05, .05, .055)); wear.tee(s, (.66, .64, .60), 1.0 if s.female else .8, .05, .006, slot=0); wear.jacket(s, c, 1.1 if s.female else .7, 1.6, 5.4, .52, .017, CLOTH, slot=1, lapel=False, sleeve=1.75)
    def tall(C): x, y, z = np.abs(C[:, 0]), C[:, 1], C[:, 2]; return np.minimum(np.minimum(np.interp(z, [-.4, .3, .9], [6.42, 6.40, 6.15]) - y, y - np.interp(z, [-.4, .2, .9], [5.4, 5.3, 4.72])), np.where(z > .3, x - .42 - np.maximum(0, 5.6 - y) * .10, 1))
    onskin(s, tall, lambda C: .014 + .030 * wear.ramp(C[:, 1], 5.5, 6.4), c, CLOTH, 1, .005, 10); lines(s, (.04, .03, .03), lambda C: np.interp(C[:, 2], [-.4, 0, .9], [5.95, 5.82, 5.30]), .020, .003, LEATHER); s.box([0, 5.12, 1.12], [.075, .13, .035], (.75, .62, .30), METAL, snap=.012, bone='Chest', round_=.8); return {}
def wanderer(s):
    C = s.suit.C; hi = 1.75 if s.female else 1.5; s.trousers(col=(.27, .23, .16), kind=CLOTH, loose=.011, hem=.014, hi=hi, slot=0); s.shoes((.10, .13, .11), (.80, .78, .72), -7.0, slot=0); s.belt(hi - .12, (.14, .08, .04)); wear.tee(s, (.05, .055, .06), 1.2, .9, .006, slot=0); onskin(s, lambda C: np.minimum(5.95 - .25 * np.clip(C[:, 2], 0, .6) - C[:, 1], C[:, 1] - 5.0), lambda C: np.full(len(C), .006), (.05, .055, .06), KNIT, 0)
    c = (.68, .66, .58); wear.jacket(s, c, .25, 1.2, 5.4, .52, .017, CLOTH, slot=1, lapel=False, sleeve=1.2); onskin(s, lambda C: np.minimum(np.minimum(np.interp(C[:, 2], [-.4, .2, .9], [6.06, 5.96, 5.7]) - C[:, 1], C[:, 1] - np.interp(C[:, 2], [-.4, .2, .9], [5.55, 5.42, 5.05])), np.where(C[:, 2] > .3, np.abs(C[:, 0]) - .36, 1)), lambda C: .013 + .012 * np.clip((5.9 - C[:, 1]) / .5, 0, 1), c, CLOTH, 1, .005, 8)
    d = C[:, 1] - (3.55 + 1.9 * C[:, 0]); strap(s, np.minimum(.10 - np.abs(d) * .47, .6 - s.arm), .024, (.20, .12, .06)); s.box([-1.75, 1.05, .25], [.24, .52, .56], (.24, .15, .08), LEATHER, bone='Hips', round_=.35, far=.15); limb(s, lambda C, t: np.minimum(t - 1.84, 1.93 - t), .004, (.55, .42, .18), METAL); s.dome(lambda C: 7.52 + .16 * (C[:, 2] - .5), .011, (.09, .12, .10), CLOTH, 0, peak=.072); return {}
def paint(s, parts):
    """War paint: a bar across the eyes, a line down the chin, and rings on the arms."""
    for p in parts:
        if getattr(p, 'kind', None) is None: continue
        if not np.all((np.asarray(p.kind) == SKIN)): continue
        C = p.C; x, y, z = np.abs(C[:, 0]), C[:, 1], C[:, 2]; t = wear.arm_t(C); bar = np.minimum(np.minimum(.10 + .10 * x - np.abs(y - 7.24 - .10 * x), z - .5), np.maximum(x - .13, y - 7.3)); ring = np.where(y < 5.6, np.maximum(.05 - np.abs(t - .62), .035 - np.abs(t - .78)) * 2, -1); k = wear.ramp(np.maximum(bar, ring), -.012, .02)[:, None] * .88; p.col = np.broadcast_to(p.col, (len(C), 3)) * (1 - k) + np.array([.035, .10, .16]) * k; p.keep = max(p.keep, .75)
def great_beard(s, col, length=.13, n=420):
    s.beard(col, .013); b = s.head(); C = b.C; m = (C[:, 1] < 6.55) & (C[:, 1] > 6.15) & (C[:, 2] > .85) & (np.abs(C[:, 0]) < .62); i = np.flatnonzero(m); i = s.rng.choice(i, int(n * s.dense)); N = b.normals()[i]; S_ = s.suit.C[:, 1] > 3.6; R = b.P[i] + N * .006; x = C[i, 0]
    p = locks(s.rng, R, N, lambda P, n_, t: np.stack([-x * .55 * t, np.full(len(x), -1.0), np.full(len(x), .42 * (1 - t) + .06)], 1), np.vstack([b.P, s.suit.P[S_]]), np.vstack([b.normals(), s.suit.normals()[S_]]), length * (1 - .35 * np.abs(x)), .012, .012, steps=6, color=col, lift=.05, floor=0, rough=.05, wave=.12); p.far = .0; W = np.zeros((len(p.P), 20)); W[:, BONES.index('Head')] = 1; p.W = W; s.parts.append(p)
WEAR = {'casual': (wear.casual, wear.weekend), 'layers': (wear.layers, blouse), 'suit': (wear.suit, wear.executive), 'gala': (gala, wear.evening), 'sport': (sport, sport), 'punk': (wear.punk, wear.street), 'beach': (shore, shore), 'explorer': (wear.explorer, wear.explorer), 'builder': (wear.builder, wear.builder), 'commando': (wear.commando, wear.commando), **{f.__name__: (f, f) for f in (detective, star, sequin, leather, velvet, ivory, raider, outlaw, warrior, champion, rival, wanderer)}}

# ---- who they are: build, face, colours and hair
def H(n, col, *a, **k): return lambda s: REAL[n](s, col, *a, **k)
PEOPLE = {
 'leo': dict(sex='men', race=R(.85, .15), age=.05, muscle=.15, weight=0, tone=(.80, .58, .45), iris=(.20, .34, .40), col=BROWN, hair=lambda s: crop_(s, BROWN), stubble=2, face={'chin/chin-width-incr': .35, 'chin/chin-prominent-incr': .3, 'nose/nose-hump-incr': .2, 'nose/nose-scale-horiz-decr': .2, 'eyebrows/eyebrows-trans-down': .3, 'cheek/*-cheek-bones-incr': .3, 'mouth/mouth-scale-horiz-incr': .15}),
 'marcus': dict(sex='men', race=R(.05, 0, .95), age=.12, muscle=.55, weight=.15, tone=(.27, .155, .10), iris=(.10, .06, .04), col=JET, hair=H('buzz', JET), beard=.006, stubble=0, face={'head/head-square': .35, 'chin/chin-width-incr': .4, 'mouth/mouth-lowerlip-volume-incr': .25, 'nose/nose-scale-vert-incr': .2, 'cheek/*-cheek-bones-incr': .35, 'eyebrows/eyebrows-angle-down': .2}),
 'kenji': dict(sex='men', race=R(.05, .95), age=.0, muscle=0, weight=-.15, tone=(.79, .60, .46), iris=(.11, .07, .05), col=JET, hair=lambda s: slick(s, JET, .021), stubble=0, face={'head/head-oval': .3, 'chin/chin-triangle': .3, 'nose/nose-scale-depth-incr': .3, 'cheek/*-cheek-bones-incr': .45, 'cheek/*-cheek-volume-decr': .3, 'eyebrows/eyebrows-angle-up': .25}),
 'diego': dict(sex='men', race=R(.55, .3, .15), age=.3, muscle=.3, weight=.2, tone=(.58, .39, .27), iris=(.16, .09, .05), col=DARK, hair=lambda s: coils(s, DARK, .024, 640), beard=.009, stubble=2, face={'head/head-rectangular': .3, 'nose/nose-hump-incr': .45, 'nose/nose-scale-horiz-incr': .2, 'chin/chin-height-incr': .2, 'eyebrows/eyebrows-trans-down': .25, 'mouth/mouth-laugh-lines-in': .3}),
 'elena': dict(sex='women', race=R(1), age=.0, muscle=.05, weight=-.1, tone=(.86, .655, .54), iris=(.20, .36, .46), col=BLOND, hair=lambda s: flow(s, BLOND, 4.6, .2, .12), tail=.32, stubble=1, face={'head/head-oval': .3, 'nose/nose-point-up': .08, 'nose/nose-scale-horiz-decr': .2, 'cheek/*-cheek-bones-incr': .4, 'mouth/mouth-upperlip-volume-incr': .25, 'chin/chin-width-decr': .2, 'eyebrows/eyebrows-angle-up': .2}),
 'zara': dict(sex='women', race=R(.1, 0, .9), age=.0, muscle=.15, weight=0, tone=(.33, .19, .125), iris=(.12, .07, .04), col=JET, hair=lambda s: coils(s, JET, .058, 980), tail=.1, stubble=1, face={'cheek/*-cheek-bones-incr': .5, 'head/head-invertedtriangular': .25, 'nose/nose-scale-horiz-decr': .2, 'mouth/mouth-lowerlip-volume-incr': .2, 'eyes/*-eye-scale-incr': .2, 'chin/chin-prominent-incr': .2}),
 'mei': dict(sex='women', race=R(.05, .95), age=.0, muscle=0, weight=-.2, tone=(.86, .67, .54), iris=(.10, .06, .045), col=JET, hair=lambda s: flow(s, JET, 6.15, -.08, .0, .020, w=.016, pull=.30), tail=.13, stubble=1, face={'head/head-round': .25, 'chin/chin-triangle': .35, 'nose/nose-scale-depth-incr': .2, 'nose/nose-point-up': .15, 'eyes/*-eye-scale-incr': .15, 'mouth/mouth-cupidsbow-incr': .3}),
 'priya': dict(sex='women', race=R(.6, .2, .2), age=.08, muscle=0, weight=.12, tone=(.50, .325, .22), iris=(.13, .075, .045), col=DARK, hair=lambda s: pony(s, DARK), tail=.3, stubble=1, face={'nose/nose-hump-incr': .25, 'nose/nose-scale-vert-incr': .15, 'eyes/*-eye-scale-incr': .3, 'eyebrows/eyebrows-trans-down': .15, 'mouth/mouth-lowerlip-volume-incr': .3, 'cheek/*-cheek-volume-incr': .15, 'head/head-oval': .25}),
}
PEOPLE.update({
 'nadia': dict(sex='women', race=R(.62, .20, .18), age=.03, muscle=.3, weight=-.1, tone=(.66, .455, .33), iris=(.19, .23, .10), col=(.10, .045, .025), hair=lambda s: braid(s, (.10, .045, .025)), tail=.3, stubble=1, face={'head/head-oval': .2, 'cheek/*-cheek-bones-incr': .35, 'chin/chin-bones-incr': .15, 'eyebrows/eyebrows-trans-down': .2, 'mouth/mouth-lowerlip-volume-incr': .25, 'nose/nose-scale-horiz-decr': .2}),
 'rafe': dict(sex='men', race=R(.92, 0, .08), age=.30, muscle=.3, weight=0, tone=(.70, .49, .37), iris=(.16, .25, .28), col=(.07, .05, .04), hair=lambda s: tousled(s, (.07, .05, .04)), stubble=2, face={'chin/chin-width-incr': .3, 'chin/chin-prominent-incr': .25, 'nose/nose-hump-incr': .25, 'eyebrows/eyebrows-trans-down': .4, 'cheek/*-cheek-bones-incr': .3, 'head/head-rectangular': .2}),
 'freya': dict(sex='women', race=R(1), age=.05, muscle=.05, weight=-.15, tone=(.90, .71, .61), iris=(.26, .30, .36), col=(.66, .57, .42), hair=lambda s: flow(s, (.66, .57, .42), 3.9, .30, .05, .018, 540, over=1.0, w=.017), tail=.45, stubble=1, face={'head/head-invertedtriangular': .2, 'cheek/*-cheek-bones-incr': .35, 'eyes/*-eye-corner2-up': .3, 'nose/nose-scale-horiz-decr': .25, 'mouth/mouth-cupidsbow-incr': .3}),
 'bram': dict(sex='men', race=R(.65, 0, .35), age=.32, muscle=.95, weight=.25, tone=(.52, .345, .25), iris=(.32, .20, .07), col=(.05, .035, .03), hair=lambda s: None, stubble=2, big=.13, face={'head/head-square': .3, 'chin/chin-width-incr': .5, 'eyebrows/eyebrows-trans-down': .55, 'forehead/forehead-nubian-incr': .2, 'nose/nose-scale-horiz-incr': .2, 'cheek/*-cheek-bones-incr': .3}),
 'juno': dict(sex='women', race=R(.8, .2), age=.03, muscle=.1, weight=-.15, tone=(.88, .67, .55), iris=(.12, .34, .24), col=(.62, .20, .045), hair=lambda s: spikes(s, (.62, .20, .045)), tail=.1, stubble=1, face={'head/head-round': .15, 'eyes/*-eye-scale-incr': .2, 'nose/nose-point-up': .15, 'eyebrows/eyebrows-angle-up': .25, 'mouth/mouth-angles-up': .3, 'chin/chin-triangle': .2}),
 'rowan': dict(sex='men', race=R(.55, .45), age=.05, muscle=-.05, weight=-.2, tone=(.82, .62, .50), iris=(.22, .28, .18), col=(.13, .30, .17), hair=lambda s: flow(s, (.13, .30, .17), 5.75, .22, .16, .020, 520, w=.016), tail=.22, stubble=0, face={'head/head-oval': .35, 'chin/chin-triangle': .3, 'cheek/*-cheek-bones-incr': .3, 'nose/nose-scale-horiz-decr': .25, 'eyes/*-eye-corner2-up': .2}),
})
# open eyes and a relaxed mouth, for everyone
GRACE = {'women': {**wear.BUILD['women'], 'stomach/stomach-tone-incr': .5, 'armslegs/*-upperarm-fat-decr': .5, 'armslegs/*-upperarm-shoulder-muscle-decr': .4, 'armslegs/*-hand-scale-decr': .3, 'neck/neck-scale-horiz-decr': .35, 'neck/neck-scale-vert-incr': .15,
    'eyes/*-eye-scale-incr': .40, 'eyes/*-eye-bag-decr': .7, 'eyes/*-eye-corner2-up': .25, 'cheek/*-cheek-bones-incr': .25, 'cheek/*-cheek-inner-decr': .15, 'cheek/*-cheek-volume-decr': .3, 'head/head-oval': .3, 'head/head-fat-decr': .3, 'chin/chin-width-decr': .3, 'chin/chin-bones-incr': .15, 'nose/nose-width3-decr': .2, 'nose/nose-hump-decr': .15, 'nose/nose-scale-vert-incr': .1, 'mouth/mouth-scale-horiz-incr': .25, 'mouth/mouth-upperlip-volume-incr': .35, 'mouth/mouth-lowerlip-volume-incr': .35, 'mouth/mouth-cupidsbow-incr': .2, 'head/head-age-decr': .25, 'eyebrows/eyebrows-angle-down': .15},
  'men': {**wear.BUILD['men'], 'stomach/stomach-tone-incr': .5, 'armslegs/*-upperarm-shoulder-muscle-decr': .5, 'armslegs/*-upperarm-fat-decr': .3, 'eyes/*-eye-bag-decr': .7, 'eyes/*-eye-scale-incr': .12, 'cheek/*-cheek-bones-incr': .3, 'cheek/*-cheek-inner-decr': .2, 'cheek/*-cheek-volume-decr': .15, 'chin/chin-bones-incr': .35, 'chin/chin-prominent-incr': .2, 'head/head-fat-decr': .3, 'chin/chin-cleft-incr': .15, 'nose/nose-volume-decr': .15, 'mouth/mouth-lowerlip-volume-incr': .2, 'eyebrows/eyebrows-trans-down': .15, 'head/head-age-decr': .1}}
HEELS = {'gala': .50, 'star': .56, 'sequin': .56, 'velvet': .52, 'ivory': .52, 'suit': .42}
AWAKE = {'eyes/*-eye-height2-incr': .4, 'eyes/*-eye-height1-incr': .2, 'mouth/mouth-angles-up': .45, 'eyebrows/eyebrows-trans-up': .12}
def dressed(h, who, look, bones):
    p = PEOPLE[who]; w = p['sex'] == 'women'; return figure(h, p, WEAR[look][w], bones, sum(map(ord, who)), 1.6, 1.0, HEELS.get(look, 0) if w else 0, look in ('beach', 'casual') and (look == 'beach' or w))
def figure(h, p, make, bones, seed, fine, dense, heel, loose):
    """One person, shaped, clothed and with their own hair. dense: share of the locks; fewer for people seen in passing."""
    sex = p['sex']; g = 'male' if sex == 'men' else 'female'; J, k = bones[sex]; V = h.features(h.shape(g, p['race'], p['age'], p['muscle'], p['weight']), GRACE[sex]); V = h.features(V, {**AWAKE, **p['face']}); V0 = wear.average(h, sex); size = np.ptp(h.joints(V0)[[5, 16], 1]) / np.ptp(h.joints(V)[[5, 16], 1])
    s = wear.Tailor(h, V, k * size, J, seed, sex == 'women', head=p.get('head', 1.07 if sex == 'men' else 1.05), heel=heel); s.mine = True; s.fine, s.dense, s.loose, s.shirt = fine, dense, loose, evening_shirt; got = make(s) or {}; s.mine = False
    if s.hat is not None or getattr(s, 'hatline', None) is not None:
        REAL['under'](s, p['col'], s.hatline)
        if p.get('tail', 0) > .2: locks_below(s, p['col'], p['tail'], s.hatline)
    else: p['hair'](s)
    if p.get('beard'): s.beard(np.array(p['col']) * .9, p['beard'])
    if p.get('big'): great_beard(s, p['col'], p['big'])
    m = s.box([0, 6.605, 1.12], [.37, .10, .09], (.05, .014, .014), CLOTH, round_=.8, bone='Head'); m.keep = .3
    parts = s.finish(tone=p['tone'], iris=p['iris'], face=got.get('face') if got.get('face') == 3 else p['stubble'])
    if getattr(s, 'war', None): paint(s, parts)
    return s, parts

def one(folder, work, name):
    import bake; who, look = name.split('/'); h = body.Human(folder); sex = PEOPLE[who]['sex']; s, parts = dressed(h, who, look, {sex: wear.skeleton(h, sex)}); return bake.levels(parts, work, name, s.raise_)
def main():
    if sys.argv[1] == '--one': print(one(*sys.argv[2:5]), flush=True); return
    import bake, moves; folder, lib, work, *only = sys.argv[1:]; os.makedirs(work, exist_ok=True); os.makedirs(OUT, exist_ok=True); names = [f'{w}/{o}' for w in PEOPLE for o in WEAR if not only or w in only or f'{w}/{o}' in only]
    def run(n): r = subprocess.run([sys.executable, os.path.abspath(__file__), '--one', folder, work, n], capture_output=True, text=True); return r.stdout.strip() if not r.returncode else sys.exit(n + '\n' + r.stderr[-1500:])
    with ThreadPoolExecutor(6) as pool:
        for r in pool.map(run, names): print(r, flush=True)
    h = body.Human(folder); _, rest = moves.library(lib); fit = {x: bake.fitted(h, x, rest)[0] for x in ('men', 'women')}; total = 0
    for n in names:
        who, look = n.split('/'); total += bake.single(os.path.join(work, n.replace('/', '_') + '.npz'), n, PEOPLE[who]['sex'], fit, os.path.join(OUT, f'{who}-{look}.bin'))
    print(len(names), 'looks', total // 1024, 'KB')
if __name__ == '__main__': main()
