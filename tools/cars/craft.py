"""Aircraft, boats and the submarine.   python craft.py [name ...]   writes public/assets/craft.json + craft.bin
Axes as in kit.py. Aircraft stand on the ground at Z = 0; boats float with the water at Z = 0; the submarine's middle is at Z = 1.4."""
import sys, os, json, time, gzip
from kit import *
from bikes import loft as _loft, pair
from car import ins, skin, _ins
from export import corners, shade_corners, pack, thin, CLEAR
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'outcraft'); os.makedirs(OUT, exist_ok=True)

def loft(rows, m, seg=36, p=2.4): return _loft(rows, m, seg, p)
def at(o, x=0, y=0, z=0): o.data.transform(Matrix.Translation((x, y, z))); return o
def turn(o, axis, a, c=(0, 0, 0)): c = Vector(c); o.data.transform(Matrix.Translation(c) @ Matrix.Rotation(a, 4, axis) @ Matrix.Translation(-c)); return o
def spin_y(profile, seg, m, c): return at(turn(lathe(profile, seg, m), 'Z', math.pi / 2), *c)   # (radius, y)
def foil(secs, m, n=9, up=None):
    """Wing or fin through sections (leading edge point, chord, thickness, thickness direction)."""
    t = (1 - np.cos(np.linspace(0, math.pi, n))) / 2; th = 5 * (.2969 * np.sqrt(t) - .126 * t - .3516 * t**2 + .2843 * t**3 - .1015 * t**4); V, F = [], []; L = 2 * n - 2
    for le, c, k, d in secs:
        le, d = Vector(le), Vector(d).normalized()
        for i in list(range(n)) + list(range(n - 2, 0, -1)): j = len(V) % L; s = 1 if j < n else -1; V.append(le + Vector((0, -t[i] * c, 0)) + d * (s * th[i] * k * c + (.0 if i else 0)))
    for a in range(len(secs) - 1): F += [[a * L + i, a * L + (i + 1) % L, (a + 1) * L + (i + 1) % L, (a + 1) * L + i] for i in range(L)]
    F += [list(range(L)), list(range((len(secs) - 1) * L, len(secs) * L))]; return fix(obj('foil', V, F, m))
def shell(F, cab, cuts, lining='roofin', wall=.045):
    """Hollows a body inside the box `cab` and glazes the openings. Returns the body and the panes."""
    solid = copy(F, 'solid'); (y0, y1), z0 = cab[0], cab[1]; room = ins(solid, wall, lining); boolean(room, box((0, (y0 + y1) / 2, z0 + 5), (4, (y1 - y0) / 2, 5), lining), 'INTERSECT'); boolean(F, room, 'DIFFERENCE'); glass = []
    for c in cuts: glass.append(skin(solid, copy(c), .012, .020, 'glass')); boolean(F, paint_all(c, 'trim'), 'DIFFERENCE')
    return F, glass, solid
def within(o, solid, d=.05):
    """Trims a floor or bulkhead to the inside of the body."""
    boolean(o, ins(solid, d, 'trim'), 'INTERSECT'); return o
def groove(F, solid, cutters, d=.010):
    for c in cutters: boolean(c, ins(solid, d, 'gap'), 'DIFFERENCE'); boolean(F, c, 'DIFFERENCE', most=.03)
def band(F_solid, cutter, m, d=.004): return skin(F_solid, cutter, -d, .012, m)
def side(pts, r=.05, x=(-4, 4)): return prism(rounded(pts, r), 'x', *x)
def front(pts, y, r=.05): return prism(rounded(pts, r), 'y', *y)
def both(pts): return [pts, [(-p[0], *p[1:]) for p in pts][::-1]]
def outline(pts, r=.06, w=.008): return ribbon(rounded(pts, r), 'x', -4, 4, w, True)
def wheel(r, w, c, seg=26):
    k = r * .56; P = [lathe([(k, -w * .42), (r * .9, -w * .5), (r * .985, -w * .34), (r, 0), (r * .985, w * .34), (r * .9, w * .5), (k, w * .42)], seg, 'tyre'), lathe([(0, -w * .30), (k * .4, -w * .36), (k + .004, -w * .44), (k + .004, w * .44), (k * .4, w * .36), (0, w * .30)], seg, 'alloy')]
    return [at(q, *c) for q in P]
def seat(x, y, z, m='cream', w=.23): return [box((x, y, z), (w, .24, .07), m, .05, 3), box((x, y - .25, z + .33), (w, .06, .32), m, .05, 3, ('X', .16)), box((x, y - .33, z + .70), (w * .55, .045, .09), m, .04, 3, ('X', .16)), box((x, y, z - .16), (w * .7, .18, .10), 'dash', .02, 2)]
def pilot(x, y, z):
    man = driver((x, y, z)); return join([man, tube([(x - .105, y - .21, z + .82), (x - .07, y - .21, z + .925), (x, y - .21, z + .945), (x + .07, y - .21, z + .925), (x + .105, y - .21, z + .82)], .012, 'trim', 6), ball((x - .098, y - .205, z + .80), (.03, .042, .05), 'trim', 10), ball((x + .098, y - .205, z + .80), (.03, .042, .05), 'trim', 10)], 'driver')
def panel(y, z, w, n=4):
    P = [box((0, y, z), (w, .11, .15), 'dash', .05, 4)]; k = w * 1.7 / n
    for i in range(n): x = (i - (n - 1) / 2) * k; P += [box((x, y - .112, z + .02), (k * .40, .006, .085), 'screen', .01, 2), box((x, y - .110, z + .02), (k * .45, .004, .10), 'trim', .01, 2)]
    return P
def lights(x, y, z, r=.035): return [ball((x, y, z), (r, r * 1.6, r), 'navg', 8), ball((-x, y, z), (r, r * 1.6, r), 'navr', 8)]   # +X here is the right-hand side
def blade(L, c, root, m='plastic', tip='yellow', twist=.10):
    """One rotor blade along +X, thin in Z, with a cuff and a coloured tip."""
    def seg(a, b, mm): return turn(foil([((0, c / 2, 0), c, .11, (0, 0, 1)), ((0, c / 2, 0), c, .11, (0, 0, 1))], mm, 7), 'Z', 0) if False else obj_blade(a, b, c, mm)
    return [seg(root, L * .955, m), seg(L * .955, L, tip), box((root * .55, 0, 0), (root * .5, c * .22, .035), 'darkalloy', .015, 2)]
def obj_blade(a, b, c, m):
    n = 6; t = (1 - np.cos(np.linspace(0, math.pi, n))) / 2; th = 5 * .12 * (.2969 * np.sqrt(t) - .126 * t - .3516 * t**2 + .2843 * t**3 - .1015 * t**4); ring = [(c * (.3 - q), c * k) for q, k in zip(t, th)] + [(c * (.3 - q), -c * k * .7) for q, k in list(zip(t, th))[-2:0:-1]]; L = len(ring)
    return fix(obj('blade', [(x, y, z) for x in (a, b) for y, z in ring], [[i, (i + 1) % L, L + (i + 1) % L, L + i] for i in range(L)] + [list(range(L)), list(range(L, 2 * L))], m))
def rotor(n, L, c, hub, axis='z', twist=.12, tip='yellow'):
    P = []
    for i in range(n):
        for q in blade(L, c, hub * 1.6, tip=tip): turn(q, 'X', twist); turn(q, 'Z', i * 2 * math.pi / n); P.append(q)
    P += [box((0, 0, 0), (hub, hub, .05), 'darkalloy', .03, 3), cyl(hub * .45, -.12, .09, (0, 0), 'alloy', 16, 'z')]
    for q in P:
        if axis == 'x': turn(q, 'Y', math.pi / 2)
        if axis == 'y': turn(q, 'X', math.pi / 2)
    return P

# ---- aircraft -----------------------------------------------------------------------------------
def heli():
    F = loft([(2.30, 1.18, .05, .05), (2.18, 1.20, .40, .34), (1.8, 1.30, .76, .62), (1.2, 1.44, .98, .86), (.4, 1.53, 1.05, .97), (-.5, 1.58, .98, .95), (-1.2, 1.70, .70, .72), (-1.8, 1.84, .36, .40), (-2.2, 1.88, .27, .29)], 'paint', 44, 2.5); W = []
    for x in ((.03, 4), (-4, -.03)): W.append(side([(3, 1.05), (1.56, 1.05), (1.30, 1.30), (1.12, 1.80), (.86, 2.24), (.98, 3), (3, 3)], .07, x))
    for s in both([(.12, .62), (.50, .70), (.53, .95), (.12, .95)]): W.append(front(s, (1.50, 3), .05))
    W += [side([(.96, 1.20), (.24, 1.20), (.22, 2.12), (.62, 2.18), (.93, 1.95)], .10), side([(.10, 1.20), (-.66, 1.26), (-.62, 2.04), (.08, 2.14)], .12)]
    F, G, S0 = shell(F, ((-.95, 1.98), .74), W); groove(F, S0, [outline([(1.03, .82), (.18, .80), (.16, 2.22), (.64, 2.27), (1.0, 2.02)], .10), outline([(.14, .80), (-.74, .84), (-.72, 2.14), (.12, 2.22)], .12), ribbon([(-1.05, 3), (-1.05, 0)], 'x', -4, 4, .010)])
    P = [F, band(S0, side([(2.6, 1.04), (.9, 1.08), (-1.2, 1.40), (-2.4, 1.72), (-2.4, 1.88), (-1.2, 1.56), (.9, 1.16), (2.6, 1.10)], .005), 'gel')]
    P += [loft([(.72, 2.46, .10, .05), (.45, 2.56, .30, .17), (-.1, 2.63, .37, .25), (-.8, 2.56, .35, .28), (-1.4, 2.32, .25, .28), (-1.9, 2.08, .12, .16)], 'paint', 30, 2.8), loft([(-2.0, 1.88, .29, .31), (-2.6, 1.92, .225, .235), (-3.6, 2.0, .165, .17), (-4.75, 2.08, .11, .12), (-4.95, 2.09, .03, .03)], 'paint', 26)]
    P += [spin_y([(.232, -2.62), (.245, -2.62), (.245, -2.78), (.225, -2.78)], 28, 'gel', (0, 0, 1.925)), cyl(.085, 2.75, 2.98, (0, -.1), 'darkalloy', 18, 'z'), lathe([(0, 0), (.20, 0), (.20, .035), (0, .035)], 24, 'alloy') and None]
    P = [q for q in P if q]; P += [cyl(.17, 2.84, 2.875, (0, -.1), 'alloy', 24, 'z'), tube([(0, -1.35, 2.36), (.0, -1.75, 2.44), (0, -1.98, 2.52)], .095, 'darkalloy', 16), tube([(0, -1.95, 2.505), (0, -2.0, 2.525)], .078, 'gap', 14)]
    P += pair(lambda s: [box((s * .345, .02, 2.62), (.03, .20, .10), 'gap', .02, 3), *[box((s * .360, .02 - .14 + i * .07, 2.62), (.026, .008, .09), 'darkalloy', .003, 1) for i in range(5)], tube([(s * .09, -.1, 2.80), (s * .16, -.1, 2.93)], .012, 'chrome', 6),
        tube([(s * .98, 1.98, .40), (s * .98, 1.84, .19), (s * .98, 1.6, .11), (s * .98, .2, .10), (s * .98, -1.35, .10)], .042, 'gelgrey', 10), box((s * .98, .25, .055), (.05, .9, .008), 'trim', .004, 1), *[tube([(0, y, .70), (s * .45, y, .66), (s * .80, y, .42), (s * .98, y, .10)], .034, 'gelgrey', 10) for y in (.92, -.62)], box((s * 1.0, .62, .36), (.10, .16, .012), 'trim', .008, 2),
        box((s * 1.045, .30, 1.08), (.012, .075, .015), 'chrome', .008, 2), box((s * 1.02, -.02, 1.10), (.012, .06, .015), 'chrome', .008, 2), tube([(s * .60, 1.95, .98), (s * .78, 2.12, .92)], .010, 'trim', 6), ball((s * .80, 2.13, .92), (.055, .022, .05), 'chrome', 12)])
    P += [foil([((0, -4.38, 1.98), .62, .10, (1, 0, 0)), ((0, -4.74, 2.72), .36, .10, (1, 0, 0))], 'paint'), foil([((0, -4.42, 2.10), .52, .10, (1, 0, 0)), ((0, -4.62, 1.52), .30, .10, (1, 0, 0))], 'paint'), foil([((-.86, -3.86, 2.0), .30, .12, (0, 0, 1)), ((0, -3.74, 2.0), .42, .12, (0, 0, 1)), ((.86, -3.86, 2.0), .30, .12, (0, 0, 1))], 'gel'), box((.87, -4.0, 2.02), (.008, .18, .12), 'paint', .01, 2), box((-.87, -4.0, 2.02), (.008, .18, .12), 'paint', .01, 2), tube([(0, -4.60, 1.55), (0, -4.85, 1.38), (0, -5.0, 1.36)], .016, 'trim', 6), cyl(.05, .05, .18, (-4.70, 1.95), 'darkalloy', 14)]
    P += lights(.90, -3.95, 2.03) + [ball((0, -4.93, 2.72), (.03, .04, .04), 'navr', 8), ball((0, .3, .55), (.05, .05, .035), 'navr', 8), box((0, 1.92, .70), (.11, .05, .05), 'lampin', .03, 3), box((0, 1.955, .69), (.085, .03, .035), 'bulb', .02, 3), tube([(0, -2.9, 1.76), (0, -3.05, 1.50)], .008, 'trim', 5)]
    I = [within(box((0, .45, .80), (1.0, 1.40, .03), 'dash', .01, 2), S0), *panel(1.42, 1.18, .44, 3), box((0, 1.15, .95), (.12, .30, .18), 'dash', .04, 3)] + seat(.40, .45, 1.02) + seat(-.40, .45, 1.02) + seat(.40, -.55, 1.02) + seat(-.40, -.55, 1.02) + pair(lambda s: [tube([(s * .40, .95, .80), (s * .40, .86, 1.22)], .013, 'trim', 6), ball((s * .40, .86, 1.24), (.022, .022, .045), 'trim', 8)])
    return dict(body=P, inside=I, glass=G, solids=[S0], driver=pilot(.40, .52, 1.08), spin={'rotor0': (rotor(3, 4.6, .24, .15), (0, -.1, 3.0)), 'rotor1': (rotor(3, .82, .10, .06, 'x', .18), (.20, -4.70, 1.95))})

def cargo():
    F = loft([(5.62, 1.55, .30, .30), (5.45, 1.58, .80, .72), (5.0, 1.72, 1.22, 1.08), (4.2, 1.90, 1.44, 1.33), (3.2, 1.96, 1.50, 1.40), (-3.2, 1.96, 1.50, 1.40), (-4.2, 2.14, 1.47, 1.24), (-5.1, 2.50, 1.34, .92), (-5.45, 2.66, 1.18, .72)], 'paint', 52, 4); W = []
    for s in both([(.04, 1.95), (.98, 1.95), (.92, 2.72), (.04, 2.76)]): W.append(front(s, (4.45, 7), .06))
    for s in both([(.10, 1.05), (.55, 1.12), (.55, 1.55), (.10, 1.55)]): W.append(front(s, (4.9, 7), .06))
    W += [side([(4.62, 1.95), (3.85, 1.95), (3.85, 2.72), (4.38, 2.72)], .08)] + [prism([(y + .23 * math.cos(a), 2.28 + .23 * math.sin(a)) for a in np.arange(20) * math.pi / 10], 'x', -4, 4) for y in (2.2, 1.0, -.2, -1.4, -2.6)]
    F, G, S0 = shell(F, ((-3.3, 5.25), .78), W, 'bedliner', .07); groove(F, S0, [outline([(3.35, .78), (2.62, .78), (2.62, 2.66), (3.35, 2.66)], .08, .014), outline([(4.72, 1.0), (3.75, 1.0), (3.75, 2.80), (4.45, 2.80)], .08, .012), ribbon([(-3.45, 6), (-3.45, 0)], 'x', -4, 4, .016), ribbon([(1.6, 6), (1.6, 0)], 'x', -4, 4, .008), ribbon([(-.8, 6), (-.8, 0)], 'x', -4, 4, .008)], .014)
    P = [F, band(S0, side([(7, 1.62), (-6, 1.62), (-6, 1.80), (7, 1.80)], .003), 'gel'), band(S0, side([(7, 1.54), (-6, 1.54), (-6, 1.58), (7, 1.58)], .003), 'gel')]
    P += [loft([(5.0, 3.18, .25, .10), (4.5, 3.42, .52, .30), (3.6, 3.62, .62, .50), (2.6, 3.50, .50, .36), (1.8, 3.30, .20, .14)], 'paint', 32, 3), loft([(-1.9, 3.30, .25, .12), (-2.8, 3.62, .55, .50), (-3.6, 3.86, .64, .74), (-4.5, 3.96, .62, .80), (-5.2, 3.95, .44, .66), (-5.6, 3.92, .12, .30)], 'paint', 34, 3), cyl(.13, 4.0, 4.42, (0, 3.6), 'darkalloy', 18, 'z'), cyl(.13, 4.6, 4.86, (0, -4.3), 'darkalloy', 18, 'z'), loft([(2.0, 3.38, .20, .08), (0, 3.40, .22, .10), (-2.2, 3.40, .24, .12)], 'plastic', 14, 4)]
    P += pair(lambda s: [at(loft([(-2.7, 3.62, .30, .30), (-3.0, 3.62, .37, .37), (-4.3, 3.66, .36, .36), (-4.9, 3.70, .24, .24)], 'gelgrey', 28), s * .98), spin_y([(.20, -2.66), (.30, -2.64), (.31, -2.74), (.10, -2.80)], 26, 'darkalloy', (s * .98, 0, 3.62)), at(loft([(-2.69, 3.62, .24, .24), (-2.72, 3.62, .24, .24)], 'gap', 22), s * .98), tube([(s * .98, -4.85, 3.70), (s * 1.02, -5.15, 3.73)], .19, 'darkalloy', 18), tube([(s * 1.02, -5.13, 3.73), (s * 1.02, -5.17, 3.735)], .165, 'gap', 16),
        at(loft([(3.2, 1.08, .06, .10), (2.6, 1.05, .28, .34), (1.0, 1.02, .38, .44), (-2.6, 1.02, .38, .44), (-3.5, 1.06, .26, .30), (-4.0, 1.10, .05, .08)], 'gelgrey', 26, 3.4), s * 1.62), *[q for y in (3.0, -2.7) for q in (*wheel(.36, .22, (s * 1.62, y, .36)), tube([(s * 1.62, y, .36), (s * 1.62, y, .8)], .055, 'chrome', 10), box((s * 1.45, y, .45), (.03, .06, .12), 'darkalloy', .02, 2))], ball((s * 1.99, .6, 1.25), (.03, .07, .04), 'navg' if s > 0 else 'navr', 8),
        tube([(s * 1.28, 4.75, 1.95), (s * 1.62, 5.05, 1.92)], .014, 'trim', 6), ball((s * 1.64, 5.05, 2.0), (.09, .03, .13), 'chrome', 12), box((s * .55, 5.34, 1.02), (.12, .05, .07), 'bulb', .03, 3, ('X', -.5)), box((s * 1.515, 2.70, 1.7), (.012, .02, .10), 'chrome', .008, 2)])
    P += [box((0, -4.85, 1.78), (1.05, .70, .03), 'gelgrey', .02, 2, ('X', -.62)), box((1.35, 2.98, 2.95), (.22, .22, .13), 'yellow', .05, 3), tube([(1.6, 2.98, 2.92), (1.62, 2.98, 2.5)], .008, 'chrome', 5), ball((0, -5.62, 4.1), (.06, .05, .06), 'navr', 8), box((0, 0, .53), (.3, .5, .03), 'trim', .02, 2)]
    I = [within(box((0, 1.0, .86), (1.5, 4.3, .03), 'planks', .01, 2), S0, .08), *panel(4.78, 1.72, .92, 5), box((0, 4.3, 1.30), (.18, .38, .25), 'dash', .05, 3), within(box((0, 3.55, 2.0), (1.5, .03, 1.3), 'dash', .02, 2), S0, .08)] + seat(.62, 3.98, 1.42) + seat(-.62, 3.98, 1.42) + pair(lambda s: [box((s * 1.18, .2, 1.22), (.20, 2.7, .025), 'orange', .01, 2), box((s * 1.38, .2, 1.55), (.02, 2.7, .25), 'orange', .01, 2)])
    return dict(body=P, inside=I, glass=G, solids=[S0], driver=pilot(.62, 4.05, 1.48), spin={'rotor0': (rotor(3, 5.6, .36, .26), (0, 3.6, 4.42)), 'rotor1': (rotor(3, 5.6, .36, .26), (0, -4.3, 4.86))}, budget=dict(body=12500, body1=4200))

def prop():
    F = loft([(3.02, 1.24, .30, .30), (2.90, 1.24, .44, .40), (2.4, 1.25, .54, .47), (1.75, 1.30, .60, .54), (1.25, 1.46, .63, .70), (.7, 1.56, .65, .83), (-.2, 1.57, .63, .82), (-1.0, 1.55, .54, .68), (-2.0, 1.52, .36, .42), (-3.2, 1.55, .19, .24), (-4.15, 1.62, .05, .12)], 'gel', 44, 2.9); W = []
    for s in both([(.025, 1.80), (.56, 1.78), (.50, 2.27), (.025, 2.31)]): W.append(front(s, (.95, 3), .05))
    W += [side([(1.22, 1.72), (.34, 1.68), (.34, 2.20), (.80, 2.24)], .07), side([(.24, 1.68), (-.62, 1.70), (-.58, 2.12), (.24, 2.20)], .08), side([(-.74, 1.74), (-1.22, 1.80), (-.76, 2.04)], .06)]
    F, G, S0 = shell(F, ((-1.3, 1.75), 1.0), W); groove(F, S0, [outline([(1.30, .98), (.30, .92), (.30, 2.26), (.82, 2.30), (1.30, 1.74)], .08), ribbon([(1.72, 4), (1.72, 0)], 'x', -4, 4, .012), ribbon([(1.72, 1.36), (2.95, 1.30)], 'x', -4, 4, .008), outline([(-1.25, 1.22), (-1.75, 1.27), (-1.75, 1.62), (-1.25, 1.62)], .04, .007)])
    P = [F, band(S0, side([(4, 1.10), (1.6, 1.12), (-.5, 1.24), (-4.4, 1.56), (-4.4, 1.68), (-.5, 1.42), (1.6, 1.30), (4, 1.28)], .005), 'paint'), band(S0, side([(4, 1.02), (1.6, 1.04), (-.5, 1.16), (-4.4, 1.50), (-4.4, 1.525), (-.5, 1.20), (1.6, 1.08), (4, 1.06)], .003), 'gelnavy')]
    U = (0, 0, 1); P += [foil([((-2.7, 1.28, 2.44), 1.55, .13, U), ((0, 1.30, 2.40), 1.58, .13, U), ((2.7, 1.28, 2.44), 1.55, .13, U)], 'gel', 13)]
    P += pair(lambda s: [foil([((s * 2.7, 1.28, 2.44), 1.55, .13, U), ((s * 4.75, 1.12, 2.50), 1.14, .12, U)], 'gel', 13), foil([((s * 4.75, 1.12, 2.50), 1.14, .12, U), ((s * 5.12, 1.04, 2.51), .98, .10, U), ((s * 5.22, .92, 2.52), .70, .06, U)], 'paint', 13), box((s * 1.75, .035, 2.502), (1.0, .006, .008), 'gap', .002, 1), box((s * 3.75, .10, 2.545), (.95, .006, .008), 'gap', .002, 1), box((s * 2.77, -.10, 2.49), (.006, .14, .010), 'gap', .002, 1), box((s * 1.4, 1.22, 2.455), (.09, .10, .05), 'lamp', .03, 3),
        foil([((s * .58, .92, 1.02), .15, .30, (0, 0, 1)), ((s * 2.55, .95, 2.38), .15, .30, (0, 0, 1))], 'gel'), foil([((0, -3.62, 1.62), .95, .10, U), ((s * 1.46, -3.77, 1.64), .67, .09, U)], 'gel', 9), foil([((s * 1.46, -3.77, 1.64), .67, .09, U), ((s * 1.70, -3.80, 1.64), .62, .09, U), ((s * 1.78, -3.88, 1.64), .46, .06, U)], 'paint', 9), box((s * .85, -4.16, 1.665), (.78, .005, .006), 'gap', .002, 1),
        foil([((s * .48, .80, .84), .22, .22, (0, 0, 1)), ((s * 1.02, .72, .34), .15, .24, (0, 0, 1))], 'gel'), *wheel(.23, .15, (s * 1.08, .64, .23)), at(loft([(1.06, .28, .03, .05), (.90, .30, .10, .14), (.62, .34, .115, .16), (.25, .32, .07, .10), (-.02, .30, .015, .03)], 'paint', 20, 2.8), s * 1.08), box((s * .20, 3.0, 1.32), (.115, .03, .065), 'gap', .05, 4), box((s * .645, .42, 1.46), (.010, .06, .013), 'chrome', .006, 2), tube([(s * .2, 1.76, .84), (s * .2, 1.60, .66)], .03, 'darkalloy', 10)])
    P += [foil([((0, -3.15, 1.72), 1.05, .09, (1, 0, 0)), ((0, -3.50, 2.10), .90, .09, (1, 0, 0)), ((0, -3.92, 2.92), .60, .08, (1, 0, 0)), ((0, -4.02, 3.0), .42, .05, (1, 0, 0))], 'paint', 11), foil([((0, -1.9, 1.90), 1.3, .03, (1, 0, 0)), ((0, -3.1, 2.12), .3, .12, (1, 0, 0))], 'gel'), box((0, -4.20, 2.36), (.036, .005, .50), 'gap', .002, 1, ('X', .20)), *wheel(.19, .13, (0, 2.42, .19)), at(loft([(2.72, .24, .03, .04), (2.6, .26, .085, .12), (2.4, .29, .095, .14), (2.1, .28, .05, .08), (1.98, .27, .015, .03)], 'paint', 18, 2.8)), tube([(0, 2.42, .30), (0, 2.36, .90)], .035, 'chrome', 10), box((0, 2.985, .98), (.12, .03, .055), 'gap', .03, 3), box((0, 3.0, .985), (.045, .03, .035), 'bulb', .02, 3)]
    P += lights(5.24, .60, 2.52) + [ball((0, -4.22, 3.02), (.025, .04, .03), 'navr', 8), tube([(.1, .2, 2.50), (.1, .12, 2.80)], .008, 'trim', 5), tube([(-.18, -.6, 2.44), (-.18, -.72, 2.72)], .006, 'trim', 5), ball((0, -.35, 2.44), (.05, .07, .05), 'navr', 8)]
    I = [within(box((0, .25, 1.05), (.7, 1.35, .025), 'dash', .01, 2), S0), *panel(1.42, 1.60, .50, 4)] + seat(.29, .45, 1.24, w=.20) + seat(-.29, .45, 1.24, w=.20) + seat(.27, -.45, 1.24, w=.20) + seat(-.27, -.45, 1.24, w=.20) + pair(lambda s: [tube([(s * .29, 1.32, 1.52), (s * .29, 1.10, 1.52)], .012, 'trim', 6), tube([(s * .29 - .13, 1.08, 1.60), (s * .29 - .11, 1.08, 1.47), (s * .29 + .11, 1.08, 1.47), (s * .29 + .13, 1.08, 1.60)], .013, 'trim', 6)])
    b = [q for i in range(2) for q in (turn(turn(obj_blade(.12, .90, .17, 'plastic'), 'X', .42), 'Z', i * math.pi), turn(turn(obj_blade(.90, 1.02, .17, 'yellow'), 'X', .42), 'Z', i * math.pi))]; [turn(q, 'X', -math.pi / 2) for q in b]
    R = b + [spin_y([(0, .30), (.05, .28), (.12, .17), (.17, .02), (.18, -.10), (0, -.10)], 26, 'paint', (0, 0, 0))]
    return dict(body=P, inside=I, glass=G, solids=[S0], driver=pilot(-.29, .52, 1.30), spin={'rotor0': (R, (0, 3.16, 1.24))}, budget=dict(body=11500))

def jet():
    F = loft([(5.95, 1.42, .03, .03), (5.70, 1.44, .22, .20), (5.2, 1.50, .46, .42), (4.5, 1.62, .70, .66), (3.8, 1.74, .86, .84), (3.0, 1.80, .95, .94), (-2.6, 1.80, .95, .94), (-3.8, 1.92, .80, .80), (-5.0, 2.14, .50, .54), (-6.0, 2.34, .22, .28), (-6.35, 2.40, .05, .08)], 'gel', 48, 2.05); W = []
    for s in both([(.03, 1.98), (.52, 1.95), (.56, 2.30), (.03, 2.44)]): W.append(front(s, (3.75, 7), .05))
    W += [side([(4.42, 2.0), (3.72, 2.02), (3.60, 2.36), (4.0, 2.37)], .06)] + [prism([(y + .125 * math.copysign(abs(math.cos(a))**.8, math.cos(a)), 2.08 + .18 * math.copysign(abs(math.sin(a))**.8, math.sin(a))) for a in np.arange(20) * math.pi / 10], 'x', -4, 4) for y in np.arange(7) * -.78 + 2.0]
    F, G, S0 = shell(F, ((-3.0, 4.85), 1.18), W, 'cream', .06); groove(F, S0, [outline([(3.32, 1.10), (2.52, 1.10), (2.52, 2.50), (3.32, 2.50)], .12, .012), ribbon([(5.05, 4), (5.05, 0)], 'x', -4, 4, .008), ribbon([(-3.4, 4), (-3.4, 0)], 'x', -4, 4, .008)])
    P = [F, band(S0, side([(7, 1.36), (3.5, 1.40), (-3.2, 1.40), (-7, 2.22), (-7, 2.34), (-3.2, 1.60), (3.5, 1.56), (7, 1.46)], .005), 'paint'), band(S0, side([(7, 1.31), (3.5, 1.335), (-3.2, 1.335), (-7, 2.16), (-7, 2.18), (-3.2, 1.365), (3.5, 1.36), (7, 1.33)], .003), 'gelgrey')]
    U = (0, 0, 1)
    def eng(s):
        c = (s * 1.52, 0, 2.22); Q = [spin_y([(.36, -1.96), (.40, -1.90), (.44, -1.96), (.485, -2.3), (.49, -2.8), (.44, -3.7), (.35, -4.15), (.33, -4.15), (.36, -3.6), (.36, -2.1)], 34, 'paint', c), spin_y([(.352, -1.965), (.40, -1.885), (.452, -1.975), (.45, -2.03), (.40, -1.93), (.352, -2.03)], 34, 'chrome', c), spin_y([(0, -2.14), (.35, -2.14), (.35, -2.18), (0, -2.18)], 28, 'gap', c), spin_y([(0, -1.95), (.05, -1.98), (.10, -2.12), (0, -2.12)], 18, 'alloy', c), spin_y([(0, -4.45), (.05, -4.38), (.18, -4.05), (.20, -3.6), (0, -3.6)], 22, 'darkalloy', c), spin_y([(.21, -4.0), (.34, -4.0), (.34, -3.97), (.21, -3.97)], 26, 'gap', c)]
        for i in range(18): b = box((0, 0, 0), (.012, .05, .125), 'darkalloy', .004, 1, ('Z', .6)); at(b, 0, 0, .225); turn(b, 'Y', i * math.pi / 9); Q.append(at(b, c[0], -2.09, c[2]))
        return Q + [foil([((s * .80, -2.45, 2.14), 1.45, .13, U), ((s * 1.14, -2.45, 2.18), 1.45, .13, U)], 'gel')]
    P += pair(lambda s: [foil([((0, 1.35, 1.10), 3.3, .11, U), ((s * .9, 1.0, 1.14), 2.85, .11, U), ((s * 3.2, -.55, 1.34), 1.85, .10, U), ((s * 5.9, -2.02, 1.60), 1.10, .09, U)], 'gel', 13), foil([((s * 5.9, -2.02, 1.60), 1.10, .09, U), ((s * 6.22, -2.22, 1.72), .96, .08, (-s * .6, 0, 1)), ((s * 6.38, -2.50, 2.02), .78, .08, (-s, 0, .25)), ((s * 6.48, -2.95, 2.62), .42, .07, (-s, 0, .1))], 'paint', 13), box((s * 2.1, -1.62, 1.315), (1.1, .006, .01), 'gap', .002, 1, ('Z', -s * .13)), box((s * 4.5, -2.42, 1.525), (.95, .006, .008), 'gap', .002, 1, ('Z', -s * .26)),
        foil([((0, -6.02, 4.52), 1.15, .09, U), ((s * 1.95, -6.62, 4.58), .62, .08, U)], 'gel', 9), *eng(s), *[q for d in (-.13, .13) for q in wheel(.29, .17, (s * 1.45 + d, -1.0, .29))], tube([(s * 1.45, -1.0, .32), (s * 1.45, -.94, 1.18)], .06, 'chrome', 12), tube([(s * 1.45, -.97, .75), (s * .95, -.95, 1.16)], .03, 'darkalloy', 8), box((s * 1.62, -.96, .86), (.012, .20, .26), 'gel', .008, 2), box((s * .28, 5.66, 1.40), (.02, .05, .03), 'chrome', .01, 2),
        box((s * 1.02, .62, 1.18), (.05, .07, .04), 'bulb', .02, 3), tube([(s * .62, 4.7, 1.55), (s * .80, 4.86, 1.52)], .010, 'chrome', 5)])
    P += [foil([((0, -4.15, 2.45), 2.35, .10, (1, 0, 0)), ((0, -5.10, 3.40), 1.72, .10, (1, 0, 0)), ((0, -5.95, 4.52), 1.22, .09, (1, 0, 0))], 'paint', 13), foil([((0, -2.7, 2.68), 1.8, .04, (1, 0, 0)), ((0, -4.4, 2.95), .5, .14, (1, 0, 0))], 'gel'), at(loft([(-5.75, 4.55, .05, .05), (-6.05, 4.55, .09, .08), (-6.9, 4.55, .08, .07), (-7.35, 4.55, .015, .015)], 'gel', 18)), box((0, -6.60, 3.52), (.060, .005, .85), 'gap', .002, 1, ('X', .32)), *wheel(.23, .12, (.09, 4.05, .23)), *wheel(.23, .12, (-.09, 4.05, .23)), tube([(0, 4.05, .25), (0, 4.0, 1.12)], .045, 'chrome', 12), box((.15, 3.95, .92), (.008, .24, .17), 'gel', .006, 2), box((-.15, 3.95, .92), (.008, .24, .17), 'gel', .006, 2), box((0, 4.10, .66), (.06, .03, .05), 'bulb', .02, 3)]
    P += lights(6.36, -2.52, 1.98, .03) + [ball((0, -7.36, 4.55), (.03, .04, .03), 'bulb', 8), ball((0, .4, 2.76), (.05, .08, .05), 'navr', 8), ball((0, .0, .86), (.05, .08, .04), 'navr', 8), tube([(0, 1.6, 2.73), (0, 1.46, 2.93)], .02, 'gel', 6)]
    I = [within(box((0, .9, 1.24), (1, 3.8, .025), 'seat2', .01, 2), S0, .07), *panel(4.42, 1.76, .50, 4), box((0, 3.95, 1.42), (.13, .35, .20), 'dash', .04, 3), within(box((0, 3.18, 1.9), (1, .025, 1), 'cream', .02, 2), S0, .07)] + [q for y in (1.9, .55, -.6, -1.9) for x in (.50, -.50) for q in seat(x, y, 1.50, w=.21)] + seat(.38, 3.72, 1.48, 'dash', .20) + seat(-.38, 3.72, 1.48, 'dash', .20)
    return dict(body=P, inside=I, glass=G, solids=[S0], driver=pilot(-.38, 3.82, 1.52), spin={}, budget=dict(body=14000, inside=2600, body1=4200))
AIR = {'heli': heli, 'cargoheli': cargo, 'prop': prop, 'jet': jet}
CRAFT = dict(AIR)

def make(name):
    t = time.time(); reset(); _ins.clear(); FAILED.clear(); blob = bytearray(); rec = {}; A = CRAFT[name](); N = A.get('budget', {}); tr = tree(*A['solids']) if A['solids'] else None
    raw = join(A['body'], 'body'); b1 = copy(raw); panes = join(A['glass'], 'panes') if A['glass'] else None; C = corners(thin(raw, N.get('body', 11000)), tr); near = C + (corners(thin(join(A['inside'], 'inside'), N.get('inside', 2600)), None) if A['inside'] else []); ao = shade_corners([near]); rec['body'] = pack(near, ao, blob)
    if panes: rec['glass'] = pack(corners(thin(copy(panes), 1200), tr), ao, blob)
    if A.get('driver'): D = corners(A['driver'], None); rec['driver'] = pack(D, shade_corners([D]), blob)
    far = join([b1, panes], 'far') if panes else b1; b2 = copy(far)
    for key, o, want in (('body1', far, N.get('body1', 3600)), ('body2', b2, N.get('body2', 800))): rec[key] = pack(corners(thin(o, want), tr), ao, blob)
    for key, (P, piv) in A['spin'].items(): R = corners(join(P, key), None); rec[key] = pack(R, shade_corners([R]), blob, piv)
    json.dump(rec, open(os.path.join(OUT, name + '.json'), 'w')); open(os.path.join(OUT, name + '.bin'), 'wb').write(blob); print(name, {k: v['t'] // 3 for k, v in rec.items()}, len(blob) // 1024, 'KB', round(time.time() - t), 's', 'FAILED ' + str(FAILED) if FAILED else '', flush=True)
def merge():
    full, idx = bytearray(), {}
    for f in sorted(os.listdir(OUT)):
        if not f.endswith('.json'): continue
        n = f[:-5]; base = len(full); full += open(os.path.join(OUT, n + '.bin'), 'rb').read()
        while len(full) % 4: full.append(0)
        idx['craft/' + n] = {k: dict(v, **{q: v[q] + base for q in 'pmci'}) for k, v in json.load(open(os.path.join(OUT, f))).items()}
    A = os.path.join(HERE, '../../public/assets'); json.dump(idx, open(os.path.join(A, 'craft.json'), 'w'), separators=(',', ':')); z = gzip.compress(bytes(full), 9, mtime=0); open(os.path.join(A, 'craft.bin'), 'wb').write(z); print('craft total', len(full) // 1024, 'KB, compressed', len(z) // 1024, 'KB')
if __name__ == '__main__':
    sys.modules['craft'] = sys.modules['__main__']; import sea; CRAFT.update(sea.SEA)
    for n in sys.argv[1:]:
        if n != '--only': make(n)
    if '--only' not in sys.argv: merge()
