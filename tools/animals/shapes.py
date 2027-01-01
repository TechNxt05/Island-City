"""Our own animals, written as soft blobs along a skeleton. Metres, y up, z forward, feet at 0."""
import numpy as np
# prim: a, b, radius at a, radius at b, bone, how softly it melts into the rest, squash across x, tag
class Beast:
    def __init__(s, k=.08): s.p = []; s.J = {}; s.k = k; s.eye = None; s.fine = 1.
    def rod(s, a, b, ra, rb, bone, k=None, sx=1., tag='body', both=False):
        s.p.append((np.array(a, float), np.array(b, float), ra, rb, bone, k or s.k, sx, tag))
        if both: m = np.array([-1, 1, 1]); s.p.append((np.array(a, float) * m, np.array(b, float) * m, ra, rb, bone.replace('.L', '.R'), k or s.k, sx, tag))
    def one(s, q, pr): a, b, ra, rb, _, _, sx, _ = pr; S = np.array([1 / sx, 1, 1]); a, b, q = a * S, b * S, q * S; d = b - a; t = np.clip(((q - a) @ d) / max(d @ d, 1e-9), 0, 1); return np.linalg.norm(q - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)
    def dist(s, q):
        r = None
        for pr in s.p: d = s.one(q, pr); k = pr[5]; r = d if r is None else np.minimum(r, d) - np.maximum(k - np.abs(r - d), 0) ** 2 / (4 * k)
        return r
    def weigh(s, q, names, soft):
        D = np.full((len(q), len(names)), 9.)
        for pr in s.p: i = names.index(pr[4]); D[:, i] = np.minimum(D[:, i], s.one(q, pr))
        w = np.exp(-(D - D.min(1, keepdims=True)) / soft); w[w < .02] = 0; return w / w.sum(1, keepdims=True)
    def tags(s, q): T = np.array([s.one(q, pr) for pr in s.p]); n = np.array([pr[7] for pr in s.p]); return n[T.argmin(0)]
def legs(b, L, w, sho, hip, f, h, knee=.5, hock=.42, bend=1., foot=.0, wh=None, claws=True):
    """f, h: radii of the front and hind leg at the top, middle, low and foot. Joints follow the real ones: elbow and wrist in front, knee and hock behind."""
    wh = wh or w; z0, z1 = L / 2, -L / 2; J = b.J
    fs, fk, ff = (w, sho, z0), (w, sho * knee, z0 + .03 * bend), (w, f[3] * .62, z0 + .05 * bend + foot * .3); hs, hk, hh, hf = (wh, hip, z1), (wh, hip * .68, z1 + .2 * bend * hip), (wh, hip * hock, z1 - .2 * bend * hip), (wh, h[3] * .62, z1 - .1 * bend * hip + foot * .3)
    for side, m in (('.L', 1), ('.R', -1)):
        for n, p in (('FrontUpper', fs), ('FrontLower', fk), ('FrontFoot', ff), ('BackHip', hs), ('BackKnee', hk), ('BackHock', hh), ('BackFoot', hf)): J[n + side] = (p[0] * m, p[1], p[2])
    k = b.k; b.rod((w * .8, sho * 1.12, z0 - .02), fk, f[0], f[1], 'FrontUpper.L', k, both=True, tag='leg'); b.rod(fk, (ff[0], f[2] * 1.2, ff[2] - foot * .3), f[1], f[2], 'FrontLower.L', k * .4, both=True, tag='low'); b.rod((ff[0], ff[1], ff[2] - foot * .35), (ff[0], ff[1] * .92, ff[2] + foot), f[3] * .92, f[3] * .8, 'FrontFoot.L', k * .3, both=True, tag='foot')
    b.rod((wh * .8, hip * .98, z1), hk, h[0], h[1], 'BackHip.L', k, both=True, tag='leg'); b.rod(hk, hh, h[1], h[2] * 1.05, 'BackKnee.L', k * .5, both=True, tag='leg'); b.rod(hh, (hf[0], h[2] * 1.2, hf[2] - foot * .3), h[2] * 1.05, h[2], 'BackHock.L', k * .4, both=True, tag='low'); b.rod((hf[0], hf[1], hf[2] - foot * .35), (hf[0], hf[1] * .92, hf[2] + foot), h[3] * .92, h[3] * .8, 'BackFoot.L', k * .3, both=True, tag='foot')
def spine(b, back, torso, shoulders, r, sx=.8, belly=0.):
    b.J.update(Back=back, Torso=torso, Shoulders=shoulders); B, T, S = map(np.array, (back, torso, shoulders)); b.rod(B, (B + T) / 2, r[0], (r[0] + r[1]) / 2, 'Back', sx=sx); b.rod((B + T) / 2, (T + S) / 2 , (r[0] + r[1]) / 2, (r[1] + r[2]) / 2, 'Torso', sx=sx); b.rod((T + S) / 2, S, (r[1] + r[2]) / 2, r[2], 'Shoulders', sx=sx)
    if belly: b.rod(T - np.array([0, belly, .15]), T - np.array([0, belly * .8, -.2]), r[1] * .8, r[1] * .8, 'Torso', sx=sx)
def neck(b, pts, r, sx=.75):
    n = ['Neck', 'Neck2', 'Neck3', 'Head']; b.J.update({k: p for k, p in zip(n, pts)})
    for i in range(3): b.rod(pts[i], pts[i + 1], r[i], r[i + 1], n[i], sx=sx, tag='neck')
def tail(b, pts, r):
    b.J.update(Tail1=pts[0], Tail2=pts[1], Tail3=pts[2])
    for i in range(3): b.rod(pts[i], pts[i + 1], r[i], r[i + 1], f'Tail{i + 1}', b.k * .3, tag='tuft' if i == 2 and r[3] > r[2] else 'tail')
def ears(b, a, c, ra, rb, k=.02, sx=1., tag='ear'): b.J['Ear.L'] = a; b.J['Ear.R'] = (-a[0], a[1], a[2]); b.rod(a, c, ra, rb, 'Ear.L', k, sx, tag, both=True)
def finish(b): h = b.J['Head']; b.J.setdefault('Ear.L', h); b.J.setdefault('Ear.R', h); b.J.setdefault('Snout', h); b.J.setdefault('Snout2', b.J['Snout']); return b

def elephant():
    b = Beast(.16); legs(b, 1.75, .5, 1.62, 1.6, (.36, .25, .22, .27), (.42, .3, .22, .26), knee=.5, hock=.36, bend=.25, foot=.05, wh=.47); spine(b, (0, 1.98, -.78), (0, 2.0, 0), (0, 2.12, .8), (.76, .9, .78), .84, .18)
    neck(b, [(0, 2.25, 1.0), (0, 2.33, 1.2), (0, 2.4, 1.4), (0, 2.48, 1.62)], (.62, .58, .54, .5), .85); b.rod((0, 2.72, 1.62), (0, 2.6, 1.8), .4, .4, 'Head', .15, .95, 'head'); b.rod((0, 2.24, 1.8), (0, 2.02, 2.0), .3, .24, 'Head', .12, 1, 'head')
    b.J['Snout'] = (0, 2.1, 2.12); b.J['Snout2'] = (0, 1.28, 2.36); b.rod((0, 2.3, 2.0), (0, 1.75, 2.3), .27, .2, 'Snout', .1, tag='trunk'); b.rod((0, 1.75, 2.3), (0, 1.28, 2.36), .2, .16, 'Snout', .05, tag='trunk'); b.rod((0, 1.28, 2.36), (0, .75, 2.36), .16, .12, 'Snout2', .05, tag='trunk'); b.rod((0, .75, 2.36), (0, .42, 2.5), .12, .095, 'Snout2', .05, tag='trunk')
    b.rod((.24, 2.0, 1.95), (.3, 1.62, 2.4), .075, .062, 'Head', .02, tag='tusk', both=True); b.rod((.3, 1.62, 2.4), (.26, 1.66, 2.85), .062, .022, 'Head', .02, tag='tusk', both=True)
    b.J['Ear.L'] = (.46, 2.7, 1.42); b.J['Ear.R'] = (-.46, 2.7, 1.42)
    for c, e, r in (((.5, 2.62, 1.42), (.98, 2.62, .88), .36), ((.62, 2.35, 1.32), (1.02, 2.18, .86), .4), ((.62, 2.1, 1.32), (.9, 1.78, 1.0), .27)): b.rod(c, e, r * .55, r, 'Ear.L', .05, .24, 'ear', True)
    tail(b, [(0, 2.35, -1.45), (0, 1.9, -1.62), (0, 1.5, -1.64), (0, 1.1, -1.62)], (.09, .06, .045, .07)); b.eye = (2.52, 1.93, .043); return finish(b)
def giraffe():
    b = Beast(.12); legs(b, 1.5, .27, 2.35, 2.15, (.24, .11, .075, .105), (.27, .15, .075, .1), knee=.5, hock=.47, bend=.5, foot=.03); spine(b, (0, 2.45, -.62), (0, 2.6, 0), (0, 2.8, .62), (.42, .52, .52), .72)
    neck(b, [(0, 3.05, .86), (0, 3.7, 1.12), (0, 4.3, 1.34), (0, 4.88, 1.54)], (.36, .23, .18, .15)); b.rod((0, 4.93, 1.56), (0, 4.88, 1.7), .15, .135, 'Head', .06, .85, 'head'); b.rod((0, 4.87, 1.72), (0, 4.66, 2.06), .115, .085, 'Head', .06, .85, 'muzzle'); b.rod((.055, 5.03, 1.54), (.065, 5.2, 1.47), .028, .034, 'Head', .02, tag='horn', both=True)
    ears(b, (.12, 5.0, 1.48), (.3, 5.04, 1.42), .03, .035, sx=1); b.rod((0, 4.9, 1.38), (0, 3.4, .84), .045, .06, 'Neck2', .03, .5, 'mane'); tail(b, [(0, 2.6, -1.0), (0, 2.2, -1.14), (0, 1.75, -1.17), (0, 1.35, -1.17)], (.06, .035, .03, .06)); b.eye = (4.92, 1.68, .03); return finish(b)
def zebra():
    b = Beast(.07); legs(b, 1.02, .19, .92, .98, (.16, .078, .05, .068), (.2, .11, .055, .066), knee=.52, hock=.5, bend=.42, foot=.02); spine(b, (0, 1.08, -.42), (0, 1.03, 0), (0, 1.08, .42), (.29, .32, .28), .8, .03)
    neck(b, [(0, 1.18, .55), (0, 1.32, .72), (0, 1.47, .85), (0, 1.6, .97)], (.25, .19, .155, .13)); b.rod((0, 1.6, 1.0), (0, 1.52, 1.12), .125, .115, 'Head', .05, .78, 'head'); b.rod((0, 1.5, 1.14), (0, 1.3, 1.36), .095, .07, 'Head', .05, .85, 'muzzle'); ears(b, (.07, 1.71, .95), (.1, 1.83, .94), .036, .022)
    b.rod((0, 1.76, .96), (0, 1.62, .78), .035, .045, 'Neck3', .02, .5, 'mane'); b.rod((0, 1.62, .78), (0, 1.42, .58), .045, .04, 'Neck2', .02, .5, 'mane'); tail(b, [(0, 1.2, -.69), (0, .98, -.76), (0, .76, -.77), (0, .5, -.76)], (.045, .03, .028, .05)); b.eye = (1.6, 1.1, .024); return finish(b)
def cat(mane=0, s=1., heavy=1.):
    b = Beast(.07 * s); v = lambda *a: tuple(x * s for x in a); m = lambda *a: tuple(x * s * heavy for x in a)
    legs(b, 1.12 * s, .16 * s, .66 * s, .72 * s, m(.15, .088, .068, .085), m(.18, .115, .062, .08), knee=.5, hock=.4, bend=.55, foot=.06 * s); spine(b, v(0, .8, -.5), v(0, .78, 0), v(0, .84, .48), m(.225, .235, .25), .78, .03 * s)
    neck(b, [v(0, .93, .62), v(0, .98, .72), v(0, 1.03, .81), v(0, 1.08, .9)], m(.2, .18, .17, .16), .85); b.rod(v(0, 1.09, .95), v(0, 1.07, 1.02), .15 * s, .135 * s, 'Head', .05 * s, .98, 'head'); b.rod(v(0, 1.03, 1.08), v(0, 1.0, 1.19), .092 * s, .078 * s, 'Head', .05 * s, 1.05, 'muzzle'); b.rod(v(0, .95, 1.04), v(0, .935, 1.14), .068 * s, .052 * s, 'Head', .03 * s, 1.1, 'chin'); b.rod(v(.06, 1.0, 1.1), v(.05, .99, 1.17), .056 * s, .05 * s, 'Head', .03 * s, tag='muzzle', both=True)
    ears(b, v(.105, 1.19, .9), v(.135, 1.25, .89), .05 * s, .032 * s, .03 * s); tail(b, [v(0, .88, -.72), v(0, .66, -.95), v(0, .46, -1.13), v(0, .5, -1.42)], (.05 * s, .036 * s, .032 * s, (.062 if mane else .04 if heavy < 1 else .03) * s))
    if mane:
        b.rod(v(0, 1.05, .78), v(0, .98, .66), .27, .3, 'Neck3', .1, .82, 'mane'); b.rod(v(0, .93, .7), v(0, .78, .68), .26, .2, 'Neck', .1, .8, 'mane'); b.rod(v(0, 1.17, .86), v(0, 1.02, .5), .16, .2, 'Neck2', .1, .75, 'mane'); b.rod(v(0, .92, .9), v(0, .82, .84), .13, .12, 'Head', .08, .9, 'mane')
    b.eye = (1.115 * s, 1.105 * s, .02 * s); return finish(b)
def rhino():
    b = Beast(.13); legs(b, 1.5, .34, .98, 1.02, (.29, .17, .14, .18), (.33, .2, .14, .175), knee=.5, hock=.42, bend=.3, foot=.05); spine(b, (0, 1.22, -.65), (0, 1.17, 0), (0, 1.3, .62), (.5, .57, .52), .86, .1)
    neck(b, [(0, 1.32, .88), (0, 1.24, 1.05), (0, 1.17, 1.2), (0, 1.12, 1.36)], (.47, .4, .34, .29), .85); b.rod((0, 1.14, 1.42), (0, 1.0, 1.66), .25, .2, 'Head', .1, .85, 'head'); b.rod((0, .96, 1.7), (0, .8, 1.98), .185, .165, 'Head', .1, .9, 'muzzle'); b.rod((0, 1.0, 1.98), (0, 1.26, 2.1), .11, .065, 'Head', .04, .8, 'horn'); b.rod((0, 1.26, 2.1), (0, 1.52, 2.08), .065, .014, 'Head', .02, .8, 'horn'); b.rod((0, 1.13, 1.78), (0, 1.32, 1.8), .08, .02, 'Head', .04, .8, 'horn')
    ears(b, (.17, 1.36, 1.36), (.25, 1.56, 1.36), .06, .05); tail(b, [(0, 1.42, -1.12), (0, 1.2, -1.22), (0, 1.0, -1.23), (0, .82, -1.22)], (.06, .04, .035, .05)); b.eye = (1.06, 1.68, .027); return finish(b)
def bear(p=False):
    b = Beast(.11); legs(b, .98, .23 if not p else .25, .62, .64, (.21, .14, .125, .135), (.25, .17, .125, .135), knee=.48, hock=.36, bend=.4, foot=.1); spine(b, (0, .84, -.42), (0, .82, 0), (0, .92, .42), (.38, .42, .4 if not p else .37), .86, .08)
    neck(b, [(0, .97, .58), (0, .99, .68), (0, 1.01, .78), (0, 1.03, .88)], (.34, .3, .27, .24), .9); r = 1.18 if p else 1; b.rod((0, 1.06, .93), (0, 1.03, 1.0), .215 * r, .19 * r, 'Head', .06, 1.0, 'head'); b.rod((0, .97, 1.08), (0, .93, 1.24 if not p else 1.2), .118 * r, .085, 'Head', .06, 1, 'muzzle')
    ears(b, (.155 * r, 1.22 * (1.03 if p else 1), .9), (.18 * r, 1.27 * (1.03 if p else 1), .9), .065 * r, .062 * r, .03); tail(b, [(0, .95, -.78), (0, .9, -.84), (0, .86, -.87), (0, .83, -.88)], (.07, .06, .055, .05)); b.eye = (1.075, 1.115 if not p else 1.13, .021); return finish(b)
def sheep():
    b = Beast(.08); legs(b, .62, .12, .42, .44, (.1, .036, .026, .036), (.12, .045, .027, .036), knee=.5, hock=.48, bend=.4, foot=.015); spine(b, (0, .6, -.28), (0, .59, 0), (0, .62, .26), (.26, .29, .26), .88, .02)
    neck(b, [(0, .68, .36), (0, .75, .43), (0, .81, .48), (0, .86, .53)], (.2, .16, .13, .11), .9); b.rod((0, .87, .56), (0, .83, .62), .092, .08, 'Head', .03, .85, 'head'); b.rod((0, .82, .63), (0, .73, .74), .068, .048, 'Head', .03, .9, 'muzzle'); b.rod((0, .95, .52), (0, .94, .5), .075, .08, 'Head', .04, .9, 'wool'); ears(b, (.075, .88, .53), (.17, .85, .52), .026, .024); tail(b, [(0, .68, -.52), (0, .6, -.56), (0, .54, -.57), (0, .48, -.57)], (.06, .05, .045, .04)); b.eye = (.865, .625, .015); return finish(b)
def dog(s=1., leg=1., long=1., ear=.15, fluff=0., tailup=0., nose=1., fat=1.):
    """A house dog: a retriever at 1, others by their size, legs, back, hanging ears, tail and muzzle."""
    b = Beast(.055 * s); y0 = .52 * (1 - leg); v = lambda x, y, z: (x * s, (y - y0) * s, z * s); m = lambda *a: tuple(x * s * fat for x in a); L = .6 * long; z = (L - .6) / 2
    legs(b, L * s, .1 * s, .52 * leg * s, .55 * leg * s, m(.108, .064, .052, .064), m(.136, .092, .054, .064), knee=.5, hock=.38, bend=.5 * min(1, leg + .2), foot=.03 * s); spine(b, v(0, .6, -.3 - z), v(0, .585, 0), v(0, .62, .28 + z), m(.155, .185, .172), .82, .015 * s)
    neck(b, [v(0, .7, .38 + z), v(0, .77, .44 + z), v(0, .83, .49 + z), v(0, .88, .53 + z)], m(.16, .142, .132, .126), .9); b.rod(v(0, .925, .55 + z), v(0, .91, .6 + z), .142 * s, .13 * s, 'Head', .04 * s, 1., 'head'); b.rod(v(0, .858, .66 + z), v(0, .838, .67 + .14 * nose + z), .084 * s, .068 * s, 'Head', .04 * s, 1., 'muzzle'); b.rod(v(.028, .822, .68 + z), v(.026, .806, .67 + .12 * nose + z), .05 * s, .044 * s, 'Head', .02 * s, tag='muzzle', both=True); b.rod(v(0, .785, .65 + z), v(0, .775, .65 + .11 * nose + z), .046 * s, .038 * s, 'Head', .01 * s, 1.1, 'chin'); b.rod(v(0, .852, .8 + .14 * (nose - 1) + z), v(0, .856, .815 + .14 * (nose - 1) + z), .03 * s, .026 * s, 'Head', .008 * s, 1.15, 'nose')
    ears(b, v(.108, .995, .535 + z), v(.158, .985 - ear, .565 + z), .046 * s, .064 * s, .025 * s, .5); u = tailup; tail(b, [v(0, .69, -.44 - z), v(0, .68 + .08 * u, -.58 - z), v(0, .68 + .2 * u, -.7 - z), v(0, .72 + .36 * u, -.82 - z + .04 * u)], ((.046 + .02 * fluff) * s, (.038 + .03 * fluff) * s, (.032 + .034 * fluff) * s, (.022 + .012 * fluff) * s)); b.eye = ((.94 - y0) * s, (.678 + z) * s, .025 * s); return finish(b)
def kitty(s=.48):
    b = Beast(.045 * s); v = lambda *a: tuple(x * s for x in a); m = v
    legs(b, .58 * s, .088 * s, .45 * s, .49 * s, m(.082, .05, .042, .055), m(.118, .074, .042, .054), knee=.5, hock=.38, bend=.5, foot=.035 * s); spine(b, v(0, .55, -.28), v(0, .535, 0), v(0, .565, .26), m(.14, .155, .135), .86, .025 * s)
    neck(b, [v(0, .61, .3), v(0, .645, .35), v(0, .68, .395), v(0, .715, .435)], m(.14, .14, .14, .14), .95); b.rod(v(0, .57, .33), v(0, .66, .4), .135 * s, .135 * s, 'Shoulders', .09 * s, .9); b.rod(v(0, .755, .46), v(0, .745, .5), .172 * s, .164 * s, 'Head', .05 * s, 1.1, 'head'); b.rod(v(0, .695, .6), v(0, .69, .63), .064 * s, .05 * s, 'Head', .04 * s, 1.1, 'muzzle'); b.rod(v(.032, .685, .625), v(.03, .68, .65), .042 * s, .037 * s, 'Head', .012 * s, tag='muzzle', both=True); b.rod(v(0, .65, .61), v(0, .648, .63), .036 * s, .03 * s, 'Head', .01 * s, 1.1, 'chin'); b.rod(v(0, .71, .655), v(0, .712, .668), .017 * s, .012 * s, 'Head', .006 * s, 1.3, 'nose')
    ears(b, v(.1, .86, .455), v(.142, .995, .445), .078 * s, .012 * s, .02 * s); tail(b, [v(0, .6, -.39), v(0, .66, -.54), v(0, .8, -.64), v(0, .99, -.66)], m(.046, .042, .04, .036)); b.eye = (.765 * s, .612 * s, .036 * s); return finish(b)
BEASTS = {'retriever': lambda: dog(1., fluff=1.), 'beagle': lambda: dog(.68, leg=.88, ear=.2, tailup=1., nose=.9, fat=1.05), 'dachshund': lambda: dog(.62, leg=.5, long=1.5, ear=.18, nose=1.15, fat=.95), 'kitty': kitty, 'tux': kitty, 'siamese': kitty, 'elephant': elephant, 'giraffe': giraffe, 'zebra': zebra, 'lion': lambda: cat(1, 1.05, 1.06), 'lioness': lambda: cat(0, 1.01, .97), 'tiger': lambda: cat(0, 1.0, 1.1), 'rhino': rhino, 'bear': bear, 'panda': lambda: bear(True), 'sheep': sheep}
