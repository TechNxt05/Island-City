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
    folds = ()
    def crease(s, q):
        """Deep folds of the hide: at z, this wide, up to this height, leaning. 0 where there are none."""
        r = np.zeros(q.shape[:-1])
        for z, w, top, lean in s.folds: r = np.maximum(r, np.exp(-((q[..., 2] - z - (q[..., 1] - 1.) * lean) / w) ** 2) * (q[..., 1] > .55) * (q[..., 1] < top + .2))
        return r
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

def limb(b, bone, pts, rs, k=None, sx=1., tag='leg'):
    """A muscle on both sides of the body, along a line of points."""
    for i in range(len(pts) - 1): b.rod(pts[i], pts[i + 1], rs[i], rs[i + 1], bone, k, sx, tag, both=True)
def paws(b, r, claw=.012, n=4, wide=1.):
    """Toes and claws on all four feet."""
    for bone in ('FrontFoot.L', 'BackFoot.L'):
        x, y, z = b.J[bone]; q = r * (1 if bone[0] == 'F' else .92)
        for i in range(n): u = (i / (n - 1) - .5) * 2; a = (x + u * q * .74 * wide, q * .46, z + q * (1.18 - .34 * u * u)); b.rod((x + u * q * .5 * wide, q * .62, z + q * .2), a, q * .36, q * .36, bone, q * .12, both=True, tag='foot'); b.rod((a[0], a[1] * .8, a[2] + q * .26), (a[0], a[1] * .3, a[2] + q * .26 + claw * 2.4), claw, claw * .35, bone, q * .03, both=True, tag='claw')
def nails(b, r, n=3):
    for bone in ('FrontFoot.L', 'BackFoot.L'):
        x, y, z = b.J[bone]
        for i in range(n): a = (i / (n - 1) - .5) * 1.9; c = (x + np.sin(a) * r, r * .3, z + np.cos(a) * r); b.rod((c[0], r * .16, c[2]), (c[0] * .5 + x * .5 + np.sin(a) * r * .46, r * .46, z + np.cos(a) * r * .96), r * .2, r * .16, bone, r * .05, .9, 'nail', True)
def elephant():
    """African elephant: a saddle in the back, a flat brow, thin ears as tall as the head, tusks that curve up."""
    b = Beast(.13); legs(b, 1.8, .44, 1.66, 1.62, (.32, .24, .2, .25), (.36, .27, .195, .235), knee=.5, hock=.36, bend=.25, foot=.04, wh=.42); spine(b, (0, 2.06, -.84), (0, 1.94, -.02), (0, 2.1, .78), (.7, .86, .7), .84, .2)
    b.rod((0, 2.66, .62), (0, 2.56, .2), .22, .26, 'Shoulders', .2, .8); b.rod((0, 2.5, -.5), (0, 2.3, -1.15), .32, .34, 'Back', .2, .9)
    limb(b, 'FrontUpper.L', [(.42, 2.3, .78), (.46, 1.62, .98), (.45, 1.0, .9)], (.3, .27, .23)); limb(b, 'FrontLower.L', [(.44, .86, .98), (.44, .5, .96)], (.225, .2), .06); limb(b, 'BackHip.L', [(.36, 2.1, -.95), (.44, 1.5, -.72)], (.46, .37)); limb(b, 'BackKnee.L', [(.43, 1.12, -.66), (.42, .7, -.9)], (.27, .215), .07); nails(b, .25, 4)
    neck(b, [(0, 2.3, 1.0), (0, 2.42, 1.18), (0, 2.54, 1.36), (0, 2.64, 1.56)], (.56, .52, .47, .42), .84)
    b.rod((.13, 3.0, 1.5), (.12, 2.82, 1.78), .27, .25, 'Head', .12, .95, 'head', True); b.rod((0, 2.62, 1.55), (0, 2.5, 1.85), .44, .34, 'Head', .12, .86, 'head'); b.rod((.2, 2.56, 1.78), (.2, 2.28, 1.98), .17, .14, 'Head', .08, 1, 'head', True); b.rod((0, 2.16, 1.6), (0, 2.02, 1.86), .17, .1, 'Head', .07, .8, 'head'); b.rod((.27, 2.68, 1.74), (.24, 2.66, 1.9), .07, .06, 'Head', .05, 1, 'head', True)
    b.J['Snout'] = (0, 2.34, 2.06); b.J['Snout2'] = (0, 1.3, 2.42); T = [(0, 2.56, 1.92), (0, 2.2, 2.16), (0, 1.8, 2.32), (0, 1.3, 2.42), (0, .85, 2.42), (0, .48, 2.47), (0, .27, 2.6), (0, .25, 2.74)]; R = (.27, .235, .195, .16, .13, .105, .088, .075)
    for i in range(7): b.rod(T[i], T[i + 1], R[i], R[i + 1], 'Snout' if i < 3 else 'Snout2', .05, 1, 'trunk')
    C = [(.21, 2.24, 1.96), (.27, 1.98, 2.12), (.33, 1.76, 2.34), (.36, 1.64, 2.62), (.345, 1.64, 2.9), (.3, 1.74, 3.14)]; r = (.07, .066, .06, .05, .037, .014)
    for i in range(5): b.rod(C[i], C[i + 1], r[i], r[i + 1], 'Head', .015, 1, 'tusk', True)
    b.J['Ear.L'] = (.42, 2.74, 1.4); b.J['Ear.R'] = (-.42, 2.74, 1.4)
    for a, c, ra, rc in (((.42, 2.78, 1.46), (.66, 2.94, .98), .2, .34), ((.5, 2.6, 1.4), (.82, 2.66, .72), .26, .42), ((.52, 2.36, 1.42), (.84, 2.26, .84), .24, .4), ((.52, 2.14, 1.44), (.76, 1.84, 1.12), .16, .26), ((.72, 1.9, 1.12), (.74, 1.62, 1.22), .22, .1)): b.rod(a, c, ra, rc, 'Ear.L', .05, .13, 'ear', True)
    tail(b, [(0, 2.46, -1.5), (0, 1.95, -1.66), (0, 1.5, -1.68), (0, 1.02, -1.66)], (.085, .05, .035, .06)); b.eye = (2.6, 1.86, .04); return finish(b)
def giraffe():
    b = Beast(.1); legs(b, 1.46, .24, 2.42, 2.2, (.2, .1, .062, .095), (.22, .125, .062, .09), knee=.5, hock=.47, bend=.5, foot=.03); spine(b, (0, 2.42, -.58), (0, 2.58, 0), (0, 2.82, .58), (.38, .47, .5), .7)
    limb(b, 'FrontUpper.L', [(.2, 3.0, .52), (.27, 2.3, .72), (.25, 1.7, .72)], (.24, .22, .12)); limb(b, 'FrontLower.L', [(.24, 1.24, .76), (.24, 1.16, .76)], (.1, .1), .03); limb(b, 'BackHip.L', [(.2, 2.35, -.68), (.26, 1.85, -.5)], (.3, .22)); limb(b, 'BackKnee.L', [(.25, 1.45, -.4), (.24, 1.1, -.9)], (.14, .085), .05); limb(b, 'BackHock.L', [(.24, 1.06, -.94), (.24, .98, -.94)], (.085, .075), .03)
    neck(b, [(0, 3.08, .8), (0, 3.72, 1.08), (0, 4.32, 1.3), (0, 4.9, 1.5)], (.32, .195, .15, .125)); b.rod((0, 2.9, .9), (0, 3.5, 1.06), .24, .16, 'Neck', .1, .8, 'neck'); b.rod((0, 4.97, 1.52), (0, 4.92, 1.68), .135, .12, 'Head', .05, .9, 'head'); b.rod((0, 4.9, 1.7), (0, 4.7, 2.0), .1, .072, 'Head', .05, .85, 'muzzle'); b.rod((0, 4.7, 2.0), (0, 4.62, 2.1), .075, .06, 'Head', .03, 1.05, 'muzzle'); b.rod((0, 4.78, 1.66), (0, 4.62, 1.96), .07, .05, 'Head', .03, .9, 'muzzle'); b.rod((.07, 5.0, 1.64), (.07, 4.98, 1.72), .05, .045, 'Head', .03, 1, 'head', True)
    b.rod((.05, 5.05, 1.53), (.062, 5.26, 1.46), .03, .026, 'Head', .02, tag='horn', both=True); b.rod((.062, 5.27, 1.457), (.063, 5.3, 1.45), .038, .034, 'Head', .01, tag='horntip', both=True); ears(b, (.1, 5.0, 1.46), (.31, 5.07, 1.38), .03, .022, sx=1); b.rod((.2, 5.035, 1.42), (.24, 5.045, 1.4), .05, .046, 'Ear.L', .02, 1, 'ear', True)
    b.rod((0, 4.95, 1.38), (0, 4.3, 1.18), .035, .045, 'Neck3', .03, .45, 'mane'); b.rod((0, 4.3, 1.18), (0, 3.4, .84), .045, .05, 'Neck2', .03, .45, 'mane'); tail(b, [(0, 2.62, -.96), (0, 2.2, -1.1), (0, 1.75, -1.12), (0, 1.3, -1.12)], (.055, .03, .024, .06)); b.eye = (4.96, 1.68, .034); return finish(b)
def zebra():
    b = Beast(.06); legs(b, 1.02, .17, .92, .98, (.15, .07, .043, .062), (.18, .1, .046, .06), knee=.52, hock=.5, bend=.42, foot=.02); spine(b, (0, 1.08, -.42), (0, 1.02, 0), (0, 1.08, .42), (.28, .31, .27), .82, .04)
    limb(b, 'FrontUpper.L', [(.13, 1.2, .4), (.18, .92, .54), (.17, .68, .52)], (.14, .135, .085)); limb(b, 'FrontLower.L', [(.17, .5, .54), (.17, .46, .54)], (.062, .058), .02); limb(b, 'BackHip.L', [(.13, 1.08, -.5), (.18, .8, -.4)], (.22, .17)); limb(b, 'BackKnee.L', [(.17, .64, -.36), (.17, .5, -.56)], (.1, .058), .04)
    neck(b, [(0, 1.17, .55), (0, 1.33, .7), (0, 1.48, .82), (0, 1.6, .93)], (.24, .18, .145, .12)); b.rod((0, 1.6, .98), (0, 1.53, 1.1), .125, .11, 'Head', .04, .78, 'head'); b.rod((.045, 1.53, 1.0), (.04, 1.47, 1.1), .09, .07, 'Head', .04, .8, 'head', True); b.rod((0, 1.5, 1.14), (0, 1.33, 1.33), .088, .066, 'Head', .04, .85, 'muzzle'); b.rod((0, 1.33, 1.33), (0, 1.27, 1.38), .07, .062, 'Head', .03, 1, 'muzzle'); b.rod((.03, 1.335, 1.37), (.032, 1.33, 1.385), .022, .018, 'Head', .01, 1, 'muzzle', True)
    ears(b, (.065, 1.71, .94), (.095, 1.82, .935), .036, .014); b.rod((.082, 1.77, .94), (.087, 1.79, .94), .038, .034, 'Ear.L', .01, 1, 'ear', True); b.rod((0, 1.78, .96), (0, 1.66, .74), .045, .055, 'Neck3', .02, .42, 'mane'); b.rod((0, 1.66, .74), (0, 1.42, .52), .055, .045, 'Neck2', .02, .42, 'mane'); tail(b, [(0, 1.2, -.68), (0, .98, -.76), (0, .76, -.77), (0, .5, -.76)], (.042, .026, .024, .052)); b.eye = (1.59, 1.08, .025); return finish(b)
def cat(mane=0, s=1., heavy=1.):
    """A big cat: deep chest, tucked waist, heavy forearms, a broad short muzzle on a wide skull."""
    b = Beast(.05 * s); v = lambda *a: tuple(x * s for x in a); m = lambda *a: tuple(x * s * heavy for x in a); V = lambda l: [v(*q) for q in l]
    legs(b, 1.14 * s, .15 * s, .68 * s, .74 * s, m(.13, .078, .052, .062), m(.155, .1, .048, .058), knee=.5, hock=.4, bend=.55, foot=.05 * s); spine(b, v(0, .82, -.52), v(0, .79, -.02), v(0, .83, .46), m(.185, .19, .225), .8, .0); b.rod(v(0, .7, .1), v(0, .66, .46), .17 * s * heavy, .19 * s * heavy, 'Shoulders', .08 * s, .82)
    limb(b, 'FrontUpper.L', V([(.1, 1.0, .42), (.155, .8, .56), (.155, .56, .5)]), m(.1, .125, .085), .05 * s); limb(b, 'FrontUpper.L', V([(.13, .8, .4), (.15, .58, .46)]), m(.1, .07), .05 * s); limb(b, 'FrontLower.L', V([(.152, .42, .57), (.152, .26, .59)]), m(.073, .057), .03 * s); limb(b, 'BackHip.L', V([(.11, .86, -.56), (.15, .64, -.46), (.15, .5, -.36)]), m(.16, .145, .1), .06 * s); limb(b, 'BackKnee.L', V([(.15, .48, -.4), (.15, .34, -.62)]), m(.088, .05), .03 * s); paws(b, .076 * s * heavy, .011 * s)
    neck(b, [v(0, .9, .6), v(0, .97, .71), v(0, 1.03, .81), v(0, 1.08, .9)], m(.185, .165, .155, .145), .9)
    b.rod(v(0, 1.11, .93), v(0, 1.09, 1.03), .135 * s, .112 * s, 'Head', .04 * s, 1.0, 'head'); b.rod(v(.075, 1.035, .96), v(.06, 1.02, 1.07), .078 * s, .06 * s, 'Head', .035 * s, 1, 'head', True); b.rod(v(.05, 1.15, 1.04), v(.055, 1.135, 1.08), .03 * s, .026 * s, 'Head', .025 * s, 1.2, 'head', True)
    b.rod(v(0, 1.1, 1.06), v(0, 1.052, 1.22), .058 * s, .042 * s, 'Head', .03 * s, 1.0, 'bridge'); b.rod(v(0, 1.0, 1.08), v(0, .995, 1.18), .08 * s, .066 * s, 'Head', .03 * s, 1.1, 'muzzle'); b.rod(v(.04, 1.0, 1.15), v(.036, .995, 1.205), .05 * s, .044 * s, 'Head', .014 * s, 1, 'muzzle', True); b.rod(v(0, .93, 1.05), v(0, .925, 1.165), .05 * s, .04 * s, 'Head', .012 * s, 1.15, 'chin'); b.rod(v(.012, 1.045, 1.236), v(.02, 1.05, 1.236), .019 * s, .015 * s, 'Head', .008 * s, 1, 'nose', True)
    ears(b, v(.1, 1.165, .935), v(.126, 1.213, .925), .05 * s, .04 * s, .022 * s, .9); tail(b, [v(0, .9, -.72), v(0, .7, -.92), v(0, .45, -1.02), v(0, .3, -1.22)], (.045 * s, .032 * s, .027 * s, (.06 if mane else .034 if heavy < 1.05 else .028) * s))
    if mane:
        b.rod(v(0, 1.1, .84), v(0, 1.0, .66), .24, .29, 'Neck3', .07, .88, 'mane'); b.rod(v(0, .95, .72), v(0, .72, .64), .26, .2, 'Neck', .08, .82, 'mane'); b.rod(v(0, 1.2, .88), v(0, 1.06, .42), .13, .17, 'Neck2', .07, .8, 'mane'); b.rod(v(0, .9, .92), v(0, .76, .82), .11, .13, 'Head', .06, .95, 'mane'); b.rod(v(.14, 1.1, .88), v(.14, .92, .86), .09, .1, 'Head', .06, .9, 'mane', True); b.rod(v(0, .66, .5), v(0, .58, .2), .12, .05, 'Shoulders', .05, .6, 'mane')
    b.eye = (1.112 * s, 1.098 * s, .021 * s); return finish(b)
def rhino():
    """White rhino: a long low head with a square lip, a hump over the neck, folds behind the shoulder."""
    b = Beast(.1); legs(b, 1.56, .33, 1.0, 1.04, (.25, .16, .13, .16), (.28, .18, .125, .155), knee=.5, hock=.42, bend=.3, foot=.04); spine(b, (0, 1.24, -.66), (0, 1.16, 0), (0, 1.26, .6), (.48, .57, .52), .86, .12); b.rod((0, 1.66, .72), (0, 1.56, .34), .2, .22, 'Shoulders', .16, .8); b.rod((0, 1.56, -.5), (0, 1.4, -.86), .22, .26, 'Back', .14, .9)
    limb(b, 'FrontUpper.L', [(.28, 1.4, .58), (.35, .98, .74), (.34, .62, .76)], (.25, .24, .17)); limb(b, 'BackHip.L', [(.27, 1.25, -.76), (.35, .84, -.6)], (.36, .26)); limb(b, 'BackKnee.L', [(.34, .68, -.56), (.34, .46, -.84)], (.19, .135), .05); nails(b, .165, 3)
    neck(b, [(0, 1.36, .88), (0, 1.3, 1.06), (0, 1.22, 1.24), (0, 1.15, 1.4)], (.44, .37, .3, .25), .84); b.rod((0, 1.16, 1.42), (0, 1.02, 1.68), .235, .175, 'Head', .07, .86, 'head'); b.rod((.11, 1.04, 1.46), (.09, .92, 1.66), .13, .1, 'Head', .07, .85, 'head', True); b.rod((0, 1.0, 1.7), (0, .8, 2.0), .165, .145, 'Head', .07, .92, 'muzzle'); b.rod((.07, .76, 1.98), (.07, .7, 2.06), .1, .085, 'Head', .04, 1, 'muzzle', True); b.rod((0, .76, 1.7), (0, .7, 1.98), .09, .08, 'Head', .04, 1.1, 'muzzle')
    H = [(0, .98, 1.98), (0, 1.12, 2.1), (0, 1.3, 2.16), (0, 1.5, 2.16), (0, 1.68, 2.1)]; r = (.115, .082, .056, .034, .008)
    for i in range(4): b.rod(H[i], H[i + 1], r[i], r[i + 1], 'Head', .025, .82, 'horn')
    b.rod((0, 1.12, 1.76), (0, 1.24, 1.82), .085, .05, 'Head', .03, .8, 'horn'); b.rod((0, 1.24, 1.82), (0, 1.38, 1.83), .05, .01, 'Head', .02, .8, 'horn')
    ears(b, (.15, 1.36, 1.36), (.2, 1.5, 1.35), .05, .062); b.rod((.2, 1.5, 1.35), (.225, 1.6, 1.34), .062, .02, 'Ear.L', .02, 1, 'ear', True); tail(b, [(0, 1.42, -1.1), (0, 1.2, -1.22), (0, 1.0, -1.23), (0, .8, -1.22)], (.055, .032, .026, .042)); b.eye = (1.07, 1.67, .025); b.folds = [(.28, .05, 1.35, .05), (-.42, .05, 1.35, -.02), (.98, .04, 1.5, .25)]; return finish(b)
def bear(p=False):
    """Brown bear: a hump over the shoulders, a dished face and long claws. Panda: round, with great cheeks."""
    b = Beast(.085); x = .25 if p else .23; legs(b, .98, x, .62, .64, (.19, .135, .1, .115), (.23, .16, .105, .115), knee=.48, hock=.34, bend=.4, foot=.08); spine(b, (0, .82, -.44), (0, .8, 0), (0, .86, .4), (.35, .4, .37), .88, .08)
    if not p: b.rod((0, 1.13, .42), (0, 1.02, .1), .17, .2, 'Shoulders', .12, .85)
    limb(b, 'FrontUpper.L', [(.17, .98, .42), (x, .68, .54), (x, .42, .5)], (.2, .2, .14), .07); limb(b, 'FrontLower.L', [(x, .3, .52), (x, .16, .52)], (.13, .11), .05); limb(b, 'BackHip.L', [(.17, .84, -.56), (x, .55, -.44)], (.28, .22), .08); limb(b, 'BackKnee.L', [(x, .42, -.38), (x, .2, -.52)], (.155, .11), .05); paws(b, .125, .015 if p else .017, 5, 1.05)
    neck(b, [(0, .94, .56), (0, .97, .67), (0, 1.0, .78), (0, 1.03, .88)], (.33, .29, .25, .22), .92)
    if p:
        b.rod((0, 1.09, .92), (0, 1.07, 1.02), .235, .2, 'Head', .05, 1.02, 'head'); b.rod((.13, 1.0, .9), (.11, .96, 1.02), .15, .12, 'Head', .07, 1, 'head', True); b.rod((0, .99, 1.1), (0, .965, 1.21), .105, .08, 'Head', .05, 1.05, 'muzzle'); b.rod((0, .92, 1.06), (0, .91, 1.16), .07, .055, 'Head', .03, 1.1, 'muzzle'); b.rod((0, 1.005, 1.27), (0, 1.0, 1.28), .034, .03, 'Head', .01, 1.25, 'nose'); ears(b, (.16, 1.25, .9), (.19, 1.288, .895), .074, .066, .025, .85)
    else:
        b.rod((0, 1.09, .92), (0, 1.05, 1.03), .195, .155, 'Head', .05, 1.02, 'head'); b.rod((.09, 1.0, .9), (.08, .96, 1.02), .125, .09, 'Head', .05, 1, 'head', True); b.rod((0, 1.0, 1.08), (0, .955, 1.28), .098, .066, 'Head', .045, 1, 'muzzle'); b.rod((0, .92, 1.06), (0, .9, 1.24), .062, .046, 'Head', .025, 1.05, 'muzzle'); b.rod((0, .985, 1.335), (0, .98, 1.345), .034, .03, 'Head', .01, 1.2, 'nose'); b.rod((.06, 1.13, 1.06), (.06, 1.12, 1.09), .035, .03, 'Head', .03, 1, 'head', True); ears(b, (.135, 1.205, .9), (.158, 1.24, .895), .058, .05, .022, .9)
    tail(b, [(0, .93, -.78), (0, .88, -.84), (0, .84, -.87), (0, .81, -.88)], (.06, .05, .045, .04)); b.eye = (1.085, 1.12, .02) if p else (1.075, 1.11, .019); return finish(b)
def camel():
    """A dromedary: one tall hump over a deep chest and a tucked belly, long thin legs with broad soft feet, a neck that dips and rises, and a haughty face."""
    b = Beast(.085); legs(b, 1.16, .2, 1.36, 1.42, (.15, .075, .05, .1), (.17, .085, .05, .095), knee=.5, hock=.46, bend=.45, foot=.05, claws=False); spine(b, (0, 1.5, -.5), (0, 1.5, 0), (0, 1.48, .5), (.27, .36, .36), .78)
    b.rod((0, 1.78, -.12), (0, 2.02, -.06), .3, .2, 'Torso', .16, .72, 'body'); b.rod((0, 2.02, -.06), (0, 2.14, -.05), .2, .12, 'Torso', .1, .74, 'hump'); b.rod((0, 1.3, .42), (0, 1.12, .5), .26, .13, 'Shoulders', .1, .8, 'body')
    limb(b, 'FrontUpper.L', [(.16, 1.5, .5), (.21, 1.2, .56), (.2, .9, .6)], (.2, .15, .09)); limb(b, 'FrontLower.L', [(.2, .72, .61), (.2, .65, .61)], (.088, .084), .03); limb(b, 'BackHip.L', [(.15, 1.5, -.52), (.21, 1.2, -.42)], (.23, .17)); limb(b, 'BackKnee.L', [(.2, 1.02, -.34), (.2, .78, -.58)], (.12, .075), .05)
    neck(b, [(0, 1.5, .74), (0, 1.44, 1.06), (0, 1.74, 1.34), (0, 2.1, 1.42)], (.23, .155, .12, .105), .8); b.rod((0, 1.36, .98), (0, 1.6, 1.3), .1, .09, 'Neck2', .06, .7, 'mane'); b.rod((0, 2.16, 1.42), (0, 2.14, 1.56), .125, .11, 'Head', .05, .88, 'head'); b.rod((0, 2.12, 1.58), (0, 2.02, 1.82), .092, .075, 'Head', .05, .85, 'muzzle'); b.rod((0, 2.02, 1.82), (0, 1.98, 1.9), .075, .062, 'Head', .03, 1.1, 'muzzle'); b.rod((0, 2.0, 1.62), (0, 1.91, 1.84), .06, .05, 'Head', .03, .9, 'muzzle'); b.rod((.065, 2.2, 1.54), (.062, 2.19, 1.62), .04, .034, 'Head', .03, 1, 'head', True)
    b.rod((0, 2.25, 1.4), (0, 2.22, 1.32), .07, .08, 'Head', .05, .9, 'mane'); ears(b, (.085, 2.23, 1.38), (.125, 2.31, 1.35), .034, .024, sx=.9); tail(b, [(0, 1.52, -.78), (0, 1.3, -.88), (0, 1.08, -.9), (0, .84, -.9)], (.05, .028, .024, .05)); b.eye = (2.175, 1.6, .03); return finish(b)
def sheep():
    """A black-faced sheep: a deep fleece on thin dark legs, with a long face and ears that droop."""
    b = Beast(.06); legs(b, .6, .115, .42, .44, (.1, .034, .022, .034), (.12, .042, .023, .034), knee=.55, hock=.5, bend=.4, foot=.012); spine(b, (0, .62, -.27), (0, .61, 0), (0, .64, .26), (.25, .285, .255), .9, .03); limb(b, 'BackHip.L', [(.1, .6, -.3), (.12, .44, -.27)], (.17, .09), .05); limb(b, 'FrontUpper.L', [(.1, .58, .28), (.115, .42, .3)], (.14, .07), .05)
    neck(b, [(0, .71, .37), (0, .78, .43), (0, .84, .48), (0, .9, .53)], (.2, .165, .135, .105), .92); b.rod((0, .91, .55), (0, .88, .61), .08, .07, 'Head', .025, .85, 'head'); b.rod((0, .875, .63), (0, .78, .745), .058, .042, 'Head', .025, .9, 'muzzle'); b.rod((0, .775, .75), (0, .765, .76), .04, .034, 'Head', .015, 1.1, 'muzzle'); b.rod((0, .99, .5), (0, .985, .46), .06, .08, 'Head', .035, .95, 'wool'); ears(b, (.07, .92, .53), (.17, .87, .525), .024, .03); tail(b, [(0, .7, -.51), (0, .62, -.56), (0, .55, -.57), (0, .46, -.57)], (.055, .045, .04, .035)); b.eye = (.905, .625, .015); return finish(b)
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
BEASTS = {'camel': camel, 'retriever': lambda: dog(1., fluff=1.), 'beagle': lambda: dog(.68, leg=.88, ear=.2, tailup=1., nose=.9, fat=1.05), 'dachshund': lambda: dog(.62, leg=.5, long=1.5, ear=.18, nose=1.15, fat=.95), 'kitty': kitty, 'tux': kitty, 'siamese': kitty, 'elephant': elephant, 'giraffe': giraffe, 'zebra': zebra, 'lion': lambda: cat(1, 1.08, 1.06), 'lioness': lambda: cat(0, 1.0, 1.), 'tiger': lambda: cat(0, 1.04, 1.1), 'rhino': rhino, 'bear': bear, 'panda': lambda: bear(True), 'sheep': sheep}
