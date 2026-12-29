"""The eight people the player can be, each with every outfit, one small file per look in public/assets/cast.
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
    b = lambda C: (C[:, 1] < line(C) - .05) & (C[:, 2] < .9); return REAL['long'](s, col, length, n) if line is None else s.strands(n, col, lambda P, n_, t, RC: tang(wear.DOWN * 1.2 + np.array([0, 0, -.35]), n_ * np.where(P[:, 1:2] > s.place([0, 7.0, .5])[0][1], 1, .35)), length, .042, .013, where=b, steps=7, stiff=.35, wave=.04, jitter=.03)
tang = wear.tang
def coils(s, col, thick, n):
    """Tight curls that keep a round outline."""
    s.cap(lambda C, f: thick * ramp(f, -.02, .5) * (1 + .05 * np.sin(C[:, 0] * 23) * np.sin(C[:, 1] * 21 + C[:, 2] * 19)), col)
    s.strands(n, col, lambda P, n_, t, RC: tang(np.stack([np.cos(RC[:, 0] * 40 + t * 9), np.sin(RC[:, 1] * 37 + t * 9), np.cos(RC[:, 2] * 43 + t * 5)], 1), n_) + n_ * (.35 - .9 * t), .026, .012, thick * .97, steps=4, lift=.12, curl=.9)

# ---- clothes that only these eight wear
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
    b = s.skin.cut(np.minimum(np.minimum(s.skin.C[:, 1] - 4.6, 6.7 - s.skin.C[:, 1]), 1.9 - np.abs(s.skin.C[:, 0]))).finer(); b.N = None; b = b.finer() if hem < .003 else b; n = b.normals(); p0 = b.P.copy(); b.smooth(soft); b.P += n * np.maximum(0, -((b.P - p0) * n).sum(1))[:, None]; b.P += b.normals() * ease(b.C)[:, None]; b.N = None; p = b.cut(f(b.C)).paint(col, kind, slot); p.keep = 1.0; p.trim(.008); p.shell(0, hem); p.lined(lambda c: np.ones(len(c), bool)); p.far = far; s.parts.append(p); return p
def lines(s, col, line, w, ease, kind=METAL): onskin(s, lambda C: w - np.abs(C[:, 1] - line(C)), lambda C: np.full(len(C), ease), col, kind, hem=.002, far=0)
def neckband(s, col, kind=CLOTH, slot=0):
    """A buttoned shirt collar: high at the back, its two points spreading at the front."""
    def f(C): x, y, z = np.abs(C[:, 0]), C[:, 1], C[:, 2]; top = np.interp(z, [-.4, .2, .9], [6.14, 6.02, 5.84]); low = np.interp(z, [-.4, .2, .9], [5.72, 5.55, 5.36]); return np.minimum(np.minimum(top - y, y - low), np.where(z > .35, x - .035 - np.maximum(0, 5.80 - y) * .62, 1))
    onskin(s, f, lambda C: .010 + .012 * np.clip((5.95 - C[:, 1]) / .5, 0, 1), col, kind, slot)
def evening_shirt(s, col=(.92, .92, .91), lo=1.2, sleeve=2.12, slot=0): s.wear(s.torso(lo, sleeve, 'crew'), .009, col, CLOTH, slot, 7, .005); onskin(s, lambda C: np.minimum(5.80 - .35 * np.clip(C[:, 2], 0, .6) - C[:, 1], C[:, 1] - 5.05), lambda C: np.full(len(C), .0085), col, CLOTH, slot, far=0); neckband(s, col, CLOTH, slot)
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
WEAR = {'casual': (wear.casual, wear.weekend), 'layers': (wear.layers, blouse), 'suit': (wear.suit, wear.executive), 'gala': (gala, wear.evening), 'sport': (sport, sport), 'punk': (wear.punk, wear.street), 'beach': (shore, shore), 'explorer': (wear.explorer, wear.explorer), 'builder': (wear.builder, wear.builder), 'commando': (wear.commando, wear.commando), **{f.__name__: (f, f) for f in (detective, star, sequin, leather, velvet, ivory)}}

# ---- who they are: build, face, colours and hair
def H(n, col, *a, **k): return lambda s: REAL[n](s, col, *a, **k)
PEOPLE = {
 'leo': dict(sex='men', race=R(.85, .15), age=.05, muscle=.15, weight=0, tone=(.80, .58, .45), iris=(.20, .34, .40), col=BROWN, hair=lambda s: (REAL['short'](s, BROWN, .017, .25, 230)), stubble=2, face={'chin/chin-width-incr': .35, 'chin/chin-prominent-incr': .3, 'nose/nose-hump-incr': .2, 'nose/nose-scale-horiz-decr': .2, 'eyebrows/eyebrows-trans-down': .3, 'cheek/*-cheek-bones-incr': .3, 'mouth/mouth-scale-horiz-incr': .15}),
 'marcus': dict(sex='men', race=R(.05, 0, .95), age=.12, muscle=.55, weight=.15, tone=(.27, .155, .10), iris=(.10, .06, .04), col=JET, hair=H('buzz', JET), beard=.006, stubble=0, face={'head/head-square': .35, 'chin/chin-width-incr': .4, 'mouth/mouth-lowerlip-volume-incr': .25, 'nose/nose-scale-vert-incr': .2, 'cheek/*-cheek-bones-incr': .35, 'eyebrows/eyebrows-angle-down': .2}),
 'kenji': dict(sex='men', race=R(.05, .95), age=.0, muscle=0, weight=-.15, tone=(.79, .60, .46), iris=(.11, .07, .05), col=JET, hair=H('swept', JET, .024, 270), stubble=0, face={'head/head-oval': .3, 'chin/chin-triangle': .3, 'nose/nose-scale-depth-incr': .3, 'cheek/*-cheek-bones-incr': .45, 'cheek/*-cheek-volume-decr': .3, 'eyebrows/eyebrows-angle-up': .25}),
 'diego': dict(sex='men', race=R(.55, .3, .15), age=.3, muscle=.3, weight=.2, tone=(.58, .39, .27), iris=(.16, .09, .05), col=DARK, hair=lambda s: coils(s, DARK, .024, 640), beard=.009, stubble=2, face={'head/head-rectangular': .3, 'nose/nose-hump-incr': .45, 'nose/nose-scale-horiz-incr': .2, 'chin/chin-height-incr': .2, 'eyebrows/eyebrows-trans-down': .25, 'mouth/mouth-laugh-lines-in': .3}),
 'elena': dict(sex='women', race=R(1), age=.0, muscle=.05, weight=-.1, tone=(.86, .655, .54), iris=(.20, .36, .46), col=BLOND, hair=H('long', BLOND, .36, 250, .2, .05, 0.0, .030), tail=.32, stubble=1, face={'head/head-oval': .3, 'nose/nose-point-up': .25, 'nose/nose-scale-horiz-decr': .3, 'cheek/*-cheek-bones-incr': .4, 'mouth/mouth-upperlip-volume-incr': .25, 'chin/chin-width-decr': .2, 'eyebrows/eyebrows-angle-up': .2}),
 'zara': dict(sex='women', race=R(.1, 0, .9), age=.0, muscle=.15, weight=0, tone=(.33, .19, .125), iris=(.12, .07, .04), col=JET, hair=lambda s: coils(s, JET, .058, 980), tail=.1, stubble=1, face={'cheek/*-cheek-bones-incr': .5, 'head/head-invertedtriangular': .25, 'nose/nose-scale-horiz-decr': .2, 'mouth/mouth-lowerlip-volume-incr': .2, 'eyes/*-eye-scale-incr': .2, 'chin/chin-prominent-incr': .2}),
 'mei': dict(sex='women', race=R(.05, .95), age=.0, muscle=0, weight=-.2, tone=(.86, .67, .54), iris=(.10, .06, .045), col=JET, hair=H('long', JET, .165, 230, -.05, .0, 0.0, .030), tail=.13, stubble=1, face={'head/head-round': .25, 'chin/chin-triangle': .35, 'nose/nose-scale-depth-incr': .2, 'nose/nose-point-up': .15, 'eyes/*-eye-scale-incr': .15, 'mouth/mouth-cupidsbow-incr': .3}),
 'priya': dict(sex='women', race=R(.6, .2, .2), age=.08, muscle=0, weight=.12, tone=(.50, .325, .22), iris=(.13, .075, .045), col=DARK, hair=H('bun', DARK, True), tail=.3, stubble=1, face={'nose/nose-hump-incr': .25, 'nose/nose-scale-vert-incr': .15, 'eyes/*-eye-scale-incr': .3, 'eyebrows/eyebrows-trans-down': .15, 'mouth/mouth-lowerlip-volume-incr': .3, 'cheek/*-cheek-volume-incr': .15, 'head/head-oval': .25}),
}
# open eyes and a relaxed mouth, for everyone
AWAKE = {'eyes/*-eye-height2-incr': .4, 'eyes/*-eye-height1-incr': .2, 'mouth/mouth-angles-up': .45, 'eyebrows/eyebrows-trans-up': .12}
def dressed(h, who, look, bones):
    p = PEOPLE[who]; sex = p['sex']; g = 'male' if sex == 'men' else 'female'; J, k = bones[sex]; V = h.features(h.shape(g, p['race'], p['age'], p['muscle'], p['weight']), {**AWAKE, **p['face']}); V0 = h.shape(g, R(.4, .3, .3)); size = np.ptp(h.joints(V0)[[5, 16], 1]) / np.ptp(h.joints(V)[[5, 16], 1])
    s = wear.Tailor(h, V, k * size, J, sum(map(ord, who)), sex == 'women'); s.mine = True; s.fine = 1.6; s.loose = look in ('beach', 'casual') and (look == 'beach' or sex == 'women'); s.shirt = evening_shirt; got = WEAR[look][sex == 'women'](s) or {}; s.mine = False
    if s.hat is not None or getattr(s, 'hatline', None) is not None:
        REAL['under'](s, p['col'], s.hatline)
        if p.get('tail', 0) > .2: locks_below(s, p['col'], p['tail'], s.hatline)
    else: p['hair'](s)
    if p.get('beard'): s.beard(np.array(p['col']) * .9, p['beard'])
    return s, s.finish(tone=p['tone'], iris=p['iris'], face=got.get('face') if got.get('face') == 3 else p['stubble'])

def one(folder, work, name):
    import bake; who, look = name.split('/'); h = body.Human(folder); sex = PEOPLE[who]['sex']; s, parts = dressed(h, who, look, {sex: wear.skeleton(h, sex)}); return bake.levels(parts, work, name)
def main():
    if sys.argv[1] == '--one': print(one(*sys.argv[2:5]), flush=True); return
    import bake, moves; folder, lib, work, *only = sys.argv[1:]; os.makedirs(work, exist_ok=True); os.makedirs(OUT, exist_ok=True); names = [f'{w}/{o}' for w in PEOPLE for o in WEAR if not only or w in only or f'{w}/{o}' in only]
    def run(n): r = subprocess.run([sys.executable, os.path.abspath(__file__), '--one', folder, work, n], capture_output=True, text=True); return r.stdout.strip() if not r.returncode else sys.exit(n + '\n' + r.stderr[-1500:])
    with ThreadPoolExecutor(4) as pool:
        for r in pool.map(run, names): print(r, flush=True)
    h = body.Human(folder); _, rest = moves.library(lib); fit = {x: bake.fitted(h, x, rest)[0] for x in ('men', 'women')}; total = 0
    for n in names:
        who, look = n.split('/'); sex = PEOPLE[who]['sex']; blob = bytearray(); info = {}
        def put(a):
            while len(blob) % 4: blob.append(0)
            o = len(blob); blob.extend(a.tobytes()); return o
        d = np.load(os.path.join(work, n.replace('/', '_') + '.npz'))
        for lv in ('', '#far'): info[n + lv] = bake.encode(d, lv, fit[sex], sex, put)
        j = json.dumps(info, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); f = os.path.join(OUT, f'{who}-{look}.bin'); open(f, 'wb').write(gzip.compress(struct.pack('<I', len(j)) + j + bytes(blob), 9, mtime=0)); total += os.path.getsize(f)
    print(len(names), 'looks', total // 1024, 'KB')
if __name__ == '__main__': main()
