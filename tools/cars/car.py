"""Turns a vehicle description from fleet.py into finished parts. Every number not given there falls back to BASE, the Corvan saloon."""
from kit import *

def circ(x, z, r, n=24): return [(x + r * math.cos(a), z + r * math.sin(a)) for a in np.arange(n) * 2 * math.pi / n]
def arc(x, z, r, a0, a1, n=9): return [(x + r * math.cos(a), z + r * math.sin(a)) for a in np.linspace(a0, a1, n)]
def band(pts, w):
    """Open strip of width w along a line, as a closed outline."""
    P = np.array(pts, float); N = []
    for i in range(len(P)): t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; t = t / (np.linalg.norm(t) or 1); N.append((-t[1], t[0]))
    N = np.array(N) * w / 2; return [tuple(q) for q in np.concatenate([P + N, (P - N)[::-1]])]
def cut(where, pts, **k): return dict(dict(where=where, pts=pts, both=False, r=.02, depth=.03, wall='trim', floor='gap', on='L'), **k)
def patch(where, pts, m, **k): return dict(dict(where=where, pts=pts, both=False, r=.004, d0=-.003, d1=.012, mat=m, on='L'), **k)

BASE = dict(
    name='CORVAN', half=.925, y0=-2.36, y1=2.36, round=.085, WB_F=1.42, WB_R=-1.38, TYRE=.350, TW=.235, TRACK=.800,
    top=[(-2.36, .97), (-2.2, 1.0), (-1.8, 1.02), (-1.3, 1.015), (0, .975), (.9, .955), (1.4, .930), (1.9, .868), (2.2, .800), (2.36, .735)],
    bot=[(-2.36, .34), (-2.1, .25), (-1.5, .185), (1.5, .175), (2.1, .19), (2.36, .235)],
    sec=[(0, .915), (.08, .945), (.2, .965), (.5, .995), (.66, 1.0), (.715, .985), (.76, .966), (.88, .945), (1, .905)],
    plan=[(-2.36, .885), (-1.9, .955), (-1.3, .99), (-.5, 1), (.6, 1), (1.4, .985), (1.95, .935), (2.36, .84)],
    nose=(1.0, .24, .30, .22), tail=(-1.2, .17, .16, .035), bonnet_lift=.012, side_drop=(.045, .02), flare=(.022, .400, .085), arch=.392, arch_in=.60, fender=0,
    Z0=.82, ZT=1.462, ground=.115, fy=[(0, 1.24), (.23, 1.02), (.6, .66), (.85, .39), (1, .20)], ry=[(0, -1.98), (.28, -1.74), (.6, -1.38), (.85, -1.08), (1, -.86)], gw=[(0, .80), (.2, .795), (.5, .735), (.8, .655), (1, .60)], wrap=(.17, .13), crown=(.062, .034, -.28, .95),
    glass=(.985, 1.352, .275, .285, .10), panes=[-.235], pane_rear=None, belt='chrome', ws=(.655, .955, .535, 1.375), rw=(.60, 1.02, .50, 1.362), ws_y=.22, rw_y=-.88,
    doors='four', door=(.87, 1.05, .262), bonnet=[(-.72, 1.12), (-.735, 1.3), (-.70, 1.75), (-.60, 2.02), (0, 2.085)], boot=True, fuel=True, shuts=[],
    cuts=[], skins=[], beams=[], extra=None, mirror=(.985, .765, 1.045, 1.0), handles=([-.09, -1.02], .835), wiper=(1.03, .955, .62), antenna=(-.80, 1.437), plates=(.432, .685), badge=.738, script=.793,
    wells=[], colour=None, rear_arch=True, cabin=dict(dy=0, dz=0, rear=True, w=1.0, floor=.34), cavity=None, wheel=dict(), budget={}, detail_extra=None)
SAL = dict(
    cuts=[cut('front', [(.425, .700), (.60, .718), (.80, .757), (.905, .792), (.89, .735), (.80, .677), (.62, .648), (.445, .640)], both=True, r=.018, depth=.060, wall='lampin', floor='lampin', lens=True),
          cut('front', [(-.375, .705), (.375, .705), (.33, .50), (.25, .468), (-.25, .468), (-.33, .50)], r=.03, depth=.05, frame=('chrome', .014), bars=('h', .0255, .009, 'darkchrome')),
          cut('front', [(-.60, .395), (.60, .395), (.52, .275), (-.52, .275)], r=.025, depth=.045, bars=('h', .025, .007, 'plastic')),
          cut('front', [(.67, .43), (.84, .47), (.83, .32), (.65, .285)], both=True, r=.025, floor='trim'),
          cut('rear', [(-.95, .905), (-.40, .872), (.40, .872), (.95, .905), (.95, .80), (.80, .775), (.42, .808), (-.42, .808), (-.80, .775), (-.95, .80)], r=.012, depth=.010, wall='gap', floor='tail'),
          cut('rear', [(-.36, .77), (.36, .77), (.33, .60), (-.33, .60)], r=.03, depth=.028, wall='paint', floor='paint'), cut('rear', [(-.80, .43), (.80, .43), (.76, .1), (-.76, .1)], r=.03, depth=.006, floor='trim')],
    skins=[patch('front', [(.445, .650), (.62, .657), (.795, .686), (.878, .737), (.883, .750), (.79, .696), (.62, .666), (.445, .659)], 'bulb', both=True, d0=.014, d1=.05), patch('front', [(.645, .425), (.662, .427), (.644, .29), (.628, .285)], 'chrome', both=True, d1=.02), patch('front', [(.70, .395), (.79, .413), (.785, .375), (.695, .36)], 'lamp', both=True, r=.012, d0=.012, d1=.04),
           patch('rear', [(.44, .862), (.90, .890), (.90, .878), (.44, .850)], 'tail', both=True, d0=-.001), patch('rear', [(.55, .832), (.70, .834), (.70, .815), (.55, .818)], 'amber', both=True, d0=.006), patch('rear', [(.74, .838), (.84, .842), (.84, .812), (.74, .812)], 'lamp', both=True, d0=.006)],
    beams=[(.535, .684, .017), (.655, .697, .017), (.762, .720, .014)], pipes=[(.56, -2.17, .335, .075, .026)])

_ins = {}
def ins(solid, d, m='gap'):
    k = (solid.name, round(d, 4)); q = _ins.get(k)
    if q is None: q = _ins[k] = inset(solid, d, 'in', m)
    return paint_all(copy(q), m)
def pocket(target, solid, cutter, depth, floor): boolean(cutter, ins(solid, depth, floor), 'DIFFERENCE'); return boolean(target, cutter, 'DIFFERENCE', most=.05) if len(cutter.data.polygons) else target
def skin(solid, cutter, d0, d1, m): boolean(cutter, ins(solid, d0, m), 'INTERSECT'); boolean(cutter, ins(solid, d1, m), 'DIFFERENCE'); return paint_all(cutter, m)
def flip(pts): return [(-p[0], *p[1:]) for p in pts][::-1]

def lower(S):
    h = (S['y1'] - S['y0']) / 2; c = (S['y1'] + S['y0']) / 2; hw = S['half']; TOP, BOT, SEC, PLAN = (spline(S[k]) for k in ('top', 'bot', 'sec', 'plan')); V, F = rounded_box(hw, h, .36, S['round'], (22, 76, 34)); x, y, z = V.T; y = y + c; t = (z / .36 + 1) / 2; u = x / hw; y0, y1 = S['y0'], S['y1']; f, w = S['WB_F'], S['WB_R']
    top, bot = TOP(y), BOT(y); cr = u * u; Z = bot + (top - bot) * t - S['side_drop'][0] * cr * t**2 * smooth(f - .82, f - .12, y) - S['side_drop'][1] * cr * t**2 * smooth(w + .18, w - .52, y) + S['bonnet_lift'] * smooth(.80, .62, abs(u)) * smooth(f - .47, f - .17, y) * t**6 * smooth(y1 - .11, y1 - .46, y)
    if S['fender']:   # wings that rise over the wheels, either side of a lower bonnet and tail
        for wy in (f, w): Z = Z + S['fender'] * np.exp(-((y - wy) / .46)**2) * np.exp(-((abs(u) - .80) / .20)**2) * t**3
    X = u * hw * SEC(t) * PLAN(y); a, R, b = S['flare']
    for wy in (f, w): d = np.hypot(y - wy, Z - S['TYRE']); X = X + np.sign(u) * a * np.exp(-((d - R) / b)**2) * smooth(.75, .95, abs(u)) * (Z > .2)
    s, k1, k2, k3 = S['nose']; Y = y - smooth(s, y1, y) * (k1 * abs(u)**2.4 + k2 * np.clip(t - .55, 0, 1)**2 + k3 * np.clip(.30 - t, 0, 1)**1.5); s, k1, k2, k3 = S['tail']; Y = Y + smooth(s, y0, y) * (k1 * abs(u)**2.6 + k2 * np.clip(.42 - t, 0, 1)**1.3 - k3 * np.exp(-((t - .97) / .06)**2)); return obj('L', np.stack([X, Y, Z], 1), F, 'paint')
def green(S):
    FY, RY, GW = (spline(S[k]) for k in ('fy', 'ry', 'gw')); V, F = rounded_box(.8, 1.0, .3175, S['ground'], (22, 34, 22)); x, y, z = V.T; t = (z / .3175 + 1) / 2; u = x / .8; s = (y + 1) / 2; c1, c2, c, L = S['crown']
    X = u * GW(t); Y = RY(t) + (FY(t) - RY(t)) * s; Y = Y - S['wrap'][0] * u * u * smooth(.5, 1, s) + S['wrap'][1] * u * u * smooth(.5, 0, s); Z = S['Z0'] + (S['ZT'] - S['Z0']) * t - c1 * np.clip(abs(Y - c) / L, 0, 1.6)**2 * t**4 - c2 * u * u * t**4; return obj('G', np.stack([X, Y, Z], 1), F, 'paint')

def make_wheel(S):
    """One wheel for the left side of the car: outer face towards -X."""
    W = dict(dict(n=5, pair=.17, spread=1.45, rim=.705, face='alloy', hub='alloy', w=(.020, .0135, .0165), dish=(-.070, -.080, -.094), bolts=True, calliper='red', cover=None, block=0), **S['wheel']); R, w = S['TYRE'], S['TW'] / 2; k = W['rim']
    tyre = [(R * k * .993, -w * .86), (R * (k + .035), -w * .97), (R * .87, -w), (R * .955, -w * .93), (R * .99, -w * .78)]
    for g in (-.45, 0, .45): tyre += [(R, g * w * 1.25 - .006 - .022), (R, g * w * 1.25 - .005), (R - .008, g * w * 1.25 - .004), (R - .008, g * w * 1.25 + .004), (R, g * w * 1.25 + .005)] if g else [(R, -.006), (R - .008, -.004), (R - .008, .004), (R, .006)]
    tyre += [(R * .99, w * .78), (R * .955, w * .93), (R * .87, w), (R * k * .993, w * .86)]; P = [lathe(tyre, 48, 'tyre')]; a = R * k; e = w * .84 - .0987
    if W['block']:   # off-road tread blocks
        for i in range(W['block']):
            q = i * 2 * math.pi / W['block']
            for x, o in ((-w * .62, 0), (w * .62, .5), (0, .25)): an = q + o * 2 * math.pi / W['block']; b = box((0, 0, 0), (w * .27, R * 1.9 / W['block'], .010), 'tyre', .004, 1); b.data.transform(Matrix.Rotation(an, 4, 'X') @ Matrix.Translation((x, 0, R + .004))); P.append(b)
    P.append(lathe([(a, -w * .84), (a + .006, -w * .90), (a - .004, -w * .93), (a - .014, -w * .88), (a - .022, -w * .55), (a - .03, w * .7), (a, w * .84)], 48, W['face'])); sc = a / .2468; D = .155 * sc; P.append(lathe([(0, .02), (D, .02), (D, .034), (0, .034)], 32, 'disc')); P.append(box((.028, .12 * sc, .07 * sc), (.035, .035, .062), W['calliper'], .01, 2, ('X', .5)))
    if W['cover']: P.append(lathe([(0, -.104 - e), (a * .30, -.103 - e), (a * .62, -.094 - e), (a - .016, -.088 - e), (a - .016, -.07 - e), (0, -.07 - e)], 40, W['cover']))
    n = W['n']
    for i in range(n):
        q0 = i * 2 * math.pi / n
        for off in ((-W['pair'], W['pair']) if W['pair'] else (0,)):
            V = []; d = W['dish']
            for r, h, x0, x1, an in ((.030, W['w'][0], d[0], -.020, q0 + off * .9), (.12 * sc, W['w'][1], d[1], d[1] + .04, q0 + off), (a - .012, W['w'][2], d[2], d[2] + .044, q0 + off * W['spread'] + W.get('twist', 0))):
                c = np.array([math.cos(an), math.sin(an)]); s_ = np.array([-c[1], c[0]])
                for dx, m in ((x0 - e, .72), (x0 - e, -.72), (x1 - e, -1), (x1 - e, 1)): p = c * r + s_ * h * m; V.append((dx, p[0], p[1]))
            F = [[j * 4 + m, j * 4 + (m + 1) % 4, j * 4 + 4 + (m + 1) % 4, j * 4 + 4 + m] for j in range(2) for m in range(4)] + [[3, 2, 1, 0], [8, 9, 10, 11]]; P.append(fix(obj('spoke', V, F, W['face'], False)))
    if W['bolts']:
        for i in range(5): q = (i + .5) * 2 * math.pi / 5; P.append(cyl(.007, -.084 - e, -.05, (math.cos(q) * .048, math.sin(q) * .048), 'darkchrome', 8))
    P.append(lathe([(0, -.082 - e), (.026, -.082 - e), (.031, -.076 - e), (.066, -.070 - e), (.070, -.055 - e), (.07, -.02), (0, -.02)], 24, W['hub'])); P.append(cyl(.022, -.092 - e, -.08 - e, (0, 0), 'darkchrome', 20)); return join(P, 'wheel')

def seats(S):
    C = dict(BASE['cabin'], **S['cabin']); dy, dz, w = C['dy'], C['dz'], C['w']; P = []; m, m2 = C.get('seat', 'seat'), C.get('seat2', 'seat2'); q = .36 * w; rec = C.get('recline', 0)
    for s in (1, -1):
        x = q * s; P += [box((x, .02 + dy, .50 + dz), (.245 * w, .26, .075), m, .06, 4, ('X', .1)), box((x, -.30 + dy - rec * .3, .80 + dz - rec * .1), (.235 * w, .075, .33), m, .06, 4, ('X', .22 + rec)), box((x, -.385 + dy - rec * .75, 1.17 + dz - rec * .35), (.125, .045, .085), m, .035, 4, ('X', .15 + rec)), box((x, -.255 + dy - rec * .3, .79 + dz - rec * .1), (.13, .05, .25), m2, .03, 3, ('X', .22 + rec)), box((x, .04 + dy, .545 + dz), (.13, .2, .04), m2, .03, 3, ('X', .1))]
        if C['rear']: P += [box((s * .35, -1.35 + dy, 1.09 + dz), (.12, .04, .07), m, .03, 3)]
    if C['rear']: P += [box((0, -.93 + dy, .49 + dz), (.62 * w, .27, .09), m, .06, 4, ('X', .1)), box((0, -1.24 + dy, .80 + dz), (.60 * w, .075, .30), m, .06, 4, ('X', .32))]
    P += [box((0, .1 + dy, .42 + dz), (.10, .55, .12), 'dash', .03, 3), box((0, .80 + dy, .84 + dz), (.70 * w, .24, .085), 'dash', .06, 4, ('X', -.12)), box((0, .70 + dy, .66 + dz), (.13, .16, .17), 'dash', .03, 3), box((0, .565 + dy, .87 + dz), (.135, .012, .062), 'screen', .008, 2, ('X', -.15)), box((-q, .60 + dy, .905 + dz), (.17, .09, .035), 'dash', .03, 3)]
    c = Vector((-q, .44 + dy, .83 + dz)); R = Matrix.Rotation(-.38, 3, 'X'); P += [tube([c + R @ Vector((math.cos(a) * .18, 0, math.sin(a) * .18)) for a in np.arange(24) * math.pi / 12], .014, 'dash', 6, True), box(c, (.17, .012, .02), 'dash', .008, 2, ('X', -.38)), box(c, (.05, .02, .045), 'dash', .015, 2, ('X', -.38))]
    man = driver((-q, -.02 + dy, .50 + dz - rec * .12)); k = C.get('squash', 1)   # lower seating for low roofs
    if k != 1:
        for o in (*P, man):
            for v in o.data.vertices: v.co.z = C['floor'] + (v.co.z - C['floor']) * k
    return P, man

def slat(bvh, rng, where, P, j, v, wd, d0, d1, m):
    """One grille bar: follows the body surface at a fixed depth between the edges of the opening."""
    A = 'xyz'.index(rng[0]); u, w = [i for i in range(3) if i != A]; X = []
    for a, b in zip(P, np.roll(P, -1, 0)):
        if (a[j] - v) * (b[j] - v) < 0: X.append(a[1 - j] + (b[1 - j] - a[1 - j]) * (v - a[j]) / (b[j] - a[j]))
    if len(X) < 2 or max(X) - min(X) < .02: return None
    a, b = min(X) - .004, max(X) + .004; n = max(2, int((b - a) / .07) + 1); sg = -1 if where in ('rear', 'left') else 1; V, F = [], []
    for q in np.linspace(a, b, n):
        o = [0., 0., 0.]; o[(u, w)[j]] = v; o[(u, w)[1 - j]] = q; o[A] = sg * 4; d = [0., 0., 0.]; d[A] = -sg; h = bvh.ray_cast(Vector(o), Vector(d))[0]
        if h is None: continue
        for dep, e in ((d0, -1), (d0, 1), (d1, 1), (d1, -1)): p = [h.x, h.y, h.z]; p[A] -= sg * dep; p[(u, w)[j]] += e * wd / 2; V.append(p)
    n = len(V) // 4
    if n < 2: return None
    return fix(obj('slat', V, [[i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k] for i in range(n - 1) for k in range(4)] + [[0, 1, 2, 3], [n * 4 - 4 + k for k in range(4)]], m, False))
class Ctx: pass
def splitter(c, w, m='trim'):
    """Thin lip under the nose that follows its curve."""
    S = c.S; z = float(spline(S['bot'])(S['y1'] - .25)); xs = np.linspace(-w, w, 17); lim = c.front(0, z + .10); f = [max(c.front(x, z + .10), lim - .55) + .014 for x in xs]; V = [(x, y - d, z + h) for x, y in zip(xs, f) for d, h in ((0, 0), (0, .022), (.16, .022), (.16, 0))]; n = len(xs)
    return [fix(obj('splitter', V, [[i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k] for i in range(n - 1) for k in range(4)] + [[0, 1, 2, 3], [n * 4 - 4 + k for k in range(4)]], m, False))]
def build(spec, detail=0):
    S = dict(BASE, **spec); y0, y1, zt = S['y0'], S['y1'], S['ZT']; lo, gr = lower(S), green(S); T_L, T_G = copy(lo, 'TL'), copy(gr, 'TG'); bl = tree(T_L)[0][0]; bg = tree(T_G)[0][0]; tr_ = dict(L=bl, G=bg); body = dict(L=copy(lo, 'bodyL'), G=copy(gr, 'bodyG')); solid = dict(L=lo, G=gr); extra, skinp, lens, holes = [], [], [], []
    ym = (S['WB_F'] + S['WB_R']) / 2; RNG = dict(front=('y', S['WB_F'] - .05, y1 + .3), rear=('y', y0 - .4, S['WB_R'] + .1), left=('x', -1.6, 0), right=('x', 0, 1.6), side=('x', -1.6, 1.6), top=('z', (S['Z0'] + .0) * .75, 3.5))
    def pr(c, pts, m):
        ax, a, b = RNG[c['where']]
        if 'span' in c: a, b = c['span']
        return prism(rounded(pts, c['r'], 4) if c['r'] else pts, ax, a, b, m)
    def sides(c): return [c['pts'], flip(c['pts'])] if c['both'] else [c['pts']]
    # Windows: a dark frame with the panes set into it.
    FY, RY = spline(S['fy']), spline(S['ry']); fy = lambda z: float(FY((z - S['Z0']) / (zt - S['Z0']))); ry = lambda z: float(RY((z - S['Z0']) / (zt - S['Z0']))); g0, g1, ga, gc, gs = S['glass']; PR = S['pane_rear'] and spline(S['pane_rear'])
    back = (lambda z, o: float(PR(z)) + o) if PR else (lambda z, o: ry(z) + gc + o + gs * (1 - (z - g0) / (g1 - g0))); zs = np.linspace(g0, g1, 9); dlo = rounded([(fy(z) - ga, z) for z in zs] + [(back(z, 0), z) for z in zs[::-1]], .02, 3); body['G'] = pocket(body['G'], gr, prism(dlo, 'x', -1.6, 1.6, 'trim'), .005, 'trim')
    lo2, hi2 = g0 + .015, g1 - .018; zz = np.linspace(lo2, hi2, 9); edges = [None, *S['panes'], None]
    for i in range(len(edges) - 1):
        a, b = edges[i], edges[i + 1]; F = [(fy(z) - ga - .04, z) for z in zz] if a is None else [(a - .035, z) for z in zz]; B = [(back(z, .04), z) for z in zz] if b is None else [(b + .035, z) for z in zz]
        B = [(min(p[0], q[0] - .004), p[1]) for p, q in zip(B, F)]; holes.append((rounded(F + B[::-1], .022), 'x', -1.6, 1.6))
    a, b, c, d = S['ws']; holes.append((rounded([(-a, b), (a, b), (c, d), (-c, d)], .05), 'y', S['ws_y'], 5))
    if S['rw']: a, b, c, d = S['rw']; holes.append((rounded([(-a, b), (a, b), (c, d), (-c, d)], .06), 'y', -4, S['rw_y']))
    for pts, ax, a, b in holes: body['G'] = pocket(body['G'], gr, prism(pts, ax, a, b, 'gap'), .010, 'glass')
    if S['belt']: skinp.append(skin(gr, ribbon([(fy(g0) - ga + .02, g0 - .007), (back(g0, -.02), g0 - .007)], 'x', -1.6, 1.6, .012, False, S['belt']), -.004, .006, S['belt']))
    # Shut lines.
    if not detail:
        L = []; dy, dz, sill = S['door']; f, w, T, A = S['WB_F'], S['WB_R'], S['TYRE'], S['arch'] + .053; side_ = lambda pts, on='L', wd=.007: L.append((on, ribbon(resample(pts, .05, False), 'x', -1.6, 1.6, wd), .009)); m = (dz - .2)
        if S['doors'] == 'four':
            B = S['panes'][0]; side_([(dy, dz), (dy + .03, dz - .23), (dy + .025, sill + .19), (dy - .01, sill + .04), (dy - .07, sill), (B + .065, sill), (B + .02, sill + .04), (B + .01, sill + .24), (B, dz)]); th = max(.12, math.asin(min(.95, max(-.9, (sill + .06 - T) / A)))); ar = arc(w, T, A, th, 1.15); side_([(B + .009, sill), (ar[0][0] + .035, sill), *ar, (w + .155, max(ar[-1][1] + .1, dz - .19)), (w + .145, dz + .03)])
        elif S['doors'] == 'two': B = S['doorend']; side_(rounded([(dy, dz), (dy + .03, dz - .23), (dy + .01, sill), (B, sill), (B - .05, dz - .28), (B - .02, dz)], .07)[6:-6])
        if S['bonnet']: h = S['bonnet']; L.append(('L', ribbon(rounded(h + [(-x, y) for x, y in h[:-1][::-1]] if h[-1][0] == 0 else h + [(-x, y) for x, y in h[::-1]], .05)[6:-6], 'z', .3, 2.2, .007), .009))
        if S['boot'] is True:
            for s in (1, -1): L.append(('L', ribbon([(.66 * s, -1.72), (.675 * s, -2.0), (.665 * s, -2.6)], 'z', .80, 1.2, .007), .009))
            L.append(('L', ribbon(rounded([(-.40, .905), (-.40, .60), (.40, .60), (.40, .905)], .05)[6:-6], 'y', -2.7, -1.95, .007), .009))
        if S['fuel']: x, z = S['fuel'] if S['fuel'] is not True else (-1.59, .865); L.append(('L', ribbon(rounded([(x + .09, z - .065), (x - .09, z - .065), (x - .09, z + .065), (x + .09, z + .065)], .03), 'x', -1.6, 0, .005, True), .006))
        for on, where, pts, closed in S['shuts']:
            ax, a, b = RNG[where]; L.append((on, ribbon(rounded(pts, .05) if closed else resample(pts, .05, False), ax, a, b, .007, closed), .009))
        for on, q, dep in L: body[on] = pocket(body[on], solid[on], q, dep, 'gap')
    # Openings: lamps, grilles, intakes, vents.
    for c in S['cuts']:
        on = c['on']; s0 = solid[on]
        for pts in sides(c):
            body[on] = pocket(body[on], s0, pr(c, pts, c['wall']), c['depth'], c['floor'])
            if c.get('lens'): lens.append(skin(s0, pr(c, pts, 'lens'), .001, .004, 'lens'))
            if c.get('frame'): m, wd = c['frame']; skinp.append(skin(s0, ribbon(rounded(pts, c['r'], 4), RNG[c['where']][0], *(c.get('span') or RNG[c['where']][1:]), wd, True, m), -.006, .02, m))
            if c.get('bars') and not (detail and c['bars'][1] < .02):
                kind, step, wd, m = c['bars']; O = rounded(pts, c['r'], 4) if c['r'] else pts; P = np.array([p[:2] for p in O]); lo_, hi_ = P.min(0), P.max(0)
                for k in ('hv' if kind == 'mesh' else kind):
                    j = 1 if k == 'h' else 0; n = max(1, int((hi_[j] - lo_[j]) / step)); g = (hi_[j] - lo_[j]) / n; d0 = c.get('bar_in', .010 if j else .012)
                    for i in range(1, n): b = slat(tr_[on], RNG[c['where']], c['where'], P, j, lo_[j] + i * g, wd, d0, max(d0 + .02, c['depth'] - .006), m); skinp += [b] if b else []
    for c in S['skins']:
        for pts in sides(c): skinp.append(skin(solid[c['on']], pr(c, pts, c['mat']), c['d0'], c['d1'], c['mat']))
    if S['rear_arch']: body['L'] = pocket(body['L'], lo, prism([(-1.6, S['door'][2] - .027), (1.6, S['door'][2] - .027), (1.6, 0), (-1.6, 0)], 'y', S['WB_R'] + S['arch'] + .05, S['WB_F'] - S['arch'] - .05, 'trim'), .005, 'trim')
    # Wheel arches and the space for the cabin.
    for wy in (S['WB_F'], S['WB_R'])[:2 if S['rear_arch'] else 1]:
        for s in (1, -1): a, b = sorted((s * S['arch_in'], s * 1.6)); boolean(body['L'], cyl(S['arch'], a, b, (wy, S['TYRE'] + .012), 'under', 48), 'DIFFERENCE', most=.2)
    C = dict(BASE['cabin'], **S['cabin']); cav = S['cavity'] or [(-.755, .985), (.755, .985), (.735, .3), (.725, -1.2), (.64, -1.62), (-.64, -1.62), (-.725, -1.2), (-.735, .3)]; boolean(body['L'], prism(rounded(cav, .03), 'z', C['floor'], 3, 'dash'), 'DIFFERENCE', most=.6)
    for pts, z, m in S['wells']: boolean(body['L'], prism(rounded(pts, .04), 'z', z, 3, m), 'DIFFERENCE', most=.6)
    lining = ins(gr, .030, 'roofin')
    for pts, ax, a, b in holes: boolean(lining, prism(pts, ax, a, b, 'gap'), 'DIFFERENCE')
    bm = bmesh.new(); bm.from_mesh(lining.data); g = [i for i, m in enumerate(lining.data.materials) if m.name == 'gap']; bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in g or f.calc_center_median().z < g0 - .085], context='FACES'); bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(lining.data); bm.free()
    # Fittings.
    ray = lambda p, d, b=bl: b.ray_cast(Vector(p), Vector(d)); front = lambda x, z: float((ray((x, y1 + 1, z), (0, -1, 0))[0] or Vector((0, y1, 0))).y); rear = lambda x, z: float((ray((x, y0 - 1, z), (0, 1, 0))[0] or Vector((0, y0, 0))).y); top = lambda x, y: float(max((r[0].z for r in (ray((x, y, 4), (0, 0, -1)), ray((x, y, 4), (0, 0, -1), bg)) if r[0]), default=0))
    def flank(y, z): r = ray((2, y, z), (-1, 0, 0)); return (r[0].x, r[1]) if r[0] else (S['half'], Vector((1, 0, 0)))
    for x, z, r in S['beams']:
        for s in (1, -1): yy = front(x * s, z) - .045; extra += [ball((x * s, yy, z), (r, .018, r), 'bulb', 14), cyl(r * 1.28, yy - .03, yy + .004, (x * s, z), 'chrome', 20, 'y')]
    for s in (1, -1):
        ys, hz = S['handles']
        for y in ys:
            x, n = flank(y, hz); tilt = math.asin(max(-1, min(1, n.z))); hm = S.get('handle_mat', 'chrome'); extra.append(box(((x + .016) * s, y, hz), (.0085, .098, .0125), hm, .008, 3, ('Y', -tilt * s)))
            for q in (-.082, .082): extra.append(box(((x + .004) * s, y + q, hz), (.014, .012, .010), hm, .004, 2))
        x, y, z, k = S['mirror']; extra += [box((x * s, y, z), (.105 * k, .062 * k, .068 * k), S.get('mirror_mat', 'paint'), .045 * k, 5), box((x * s, y - .053 * k, z), (.088 * k, .012, .053 * k), 'chrome', .01, 3), box((x * s, y + .01, z - .045 * k), (.10 * k, .055 * k, .03 * k), 'trim', .025 * k, 3), box(((x - .125 * k) * s, y, z - .053 * k), (.075, .028, .014), 'trim', .01, 2), box(((x + .01) * s, y + .061 * k, z), (.06 * k, .006, .007), 'amber', .004, 2)]
        if S['wiper']: wy_, wz, ww = S['wiper']; extra.append(tube([((.52 if s > 0 else -.12) * ww / .62, wy_ + .025, wz + .017), ((-.10 if s > 0 else -.62) * ww / .62, wy_ - .045, wz + .043)], .006, 'trim', 5))
    if S['wiper']: extra.append(box((0, wy_, wz), (ww, .055, .014), 'trim', .01, 2))
    if S['antenna']: extra.append(box((0, S['antenna'][0], top(0, S['antenna'][0]) + .012), (.018, .075, .024), S.get('antenna_mat', 'paint'), .016, 3))
    code = 'IC 21 ' + S['name'][:3]; pf, pb = S['plates']
    if pf: yf = max(front(0, pf - .05), front(0, pf + .05)); extra += [box((0, yf + .006, pf), (.262, .007, .058), 'plate', .004, 2), text(code, .088, 'ink', (0, yf + .014, pf - .002), [('Z', math.pi), ('X', math.pi / 2)])]
    if pb: yr = min(rear(x, pb + z) for x in (0, .25) for z in (-.055, 0, .055)) - (0 if any(c['where'] == 'rear' and c['floor'] == 'paint' for c in S['cuts']) else .024); extra += [box((0, yr + S.get('plate_in', .020), pb), (.262, .007, .058), 'plate', .004, 2), text(code, .088, 'ink', (0, yr + S.get('plate_in', .020) - .008, pb - .002), [('X', math.pi / 2)])]
    if S['script']: extra.append(text(S['name'], .046, S.get('script_mat', 'chrome'), (0, rear(0, S['script']) - .003, S['script']), [('X', math.pi / 2)], .004))
    if S['badge']: yb = front(0, S['badge']); extra += [cyl(.036, yb - .02, yb + .006, (0, S['badge']), 'chrome', 24, 'y'), cyl(.026, yb, yb + .009, (0, S['badge']), 'blue', 24, 'y')]
    for x, y, z, hw, hz in S.get('pipes', []):
        for s in ((1, -1) if x else (1,)):
            if hz: extra += [box((x * s, y, z), (hw, .05, hz), 'chrome', .02, 3), box((x * s, y - .027, z), (hw - .013, .026, hz - .009), 'gap', .012, 2)]
            else: extra += [cyl(hw, y - .06, y + .08, (x * s, z), 'chrome', 24, 'y'), cyl(hw - .010, y - .063, y + .05, (x * s, z), 'gap', 24, 'y')]
    extra.append(box((0, ym, S['door'][2] - .06), (S['half'] - .3, (y1 - y0) / 2 - .5, .03), 'under'))
    if S['extra']: c = Ctx(); c.S, c.front, c.rear, c.top, c.flank, c.detail, c.skin, c.lo, c.gr = S, front, rear, top, flank, detail, skin, lo, gr; extra += S['extra'](c)
    if FAILED: print('CUTS FAILED', S['name'], FAILED, flush=True); FAILED.clear()
    inside, man = seats(S); return dict(solids=(T_L, T_G), body=[body['L'], body['G'], *skinp], fit=extra, inside=[lining, *inside], glass=lens, wheel=make_wheel(S), driver=man)
