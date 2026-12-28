"""The Corvan saloon. Builds the parts and returns them by name."""
from kit import *
Z0, ZT, WB_F, WB_R, TYRE, TW, TRACK = .82, 1.462, 1.42, -1.38, .350, .235, .800
TOP = spline([(-2.36, .97), (-2.2, 1.0), (-1.8, 1.02), (-1.3, 1.015), (0, .975), (.9, .955), (1.4, .930), (1.9, .868), (2.2, .800), (2.36, .735)])
BOT = spline([(-2.36, .34), (-2.1, .25), (-1.5, .185), (1.5, .175), (2.1, .19), (2.36, .235)])
SEC = spline([(0, .915), (.08, .945), (.2, .965), (.5, .995), (.66, 1.0), (.715, .985), (.76, .966), (.88, .945), (1, .905)])
PLAN = spline([(-2.36, .885), (-1.9, .955), (-1.3, .99), (-.5, 1), (.6, 1), (1.4, .985), (1.95, .935), (2.36, .84)])
FY = spline([(0, 1.24), (.23, 1.02), (.6, .66), (.85, .39), (1, .20)])     # windscreen, by height
RY = spline([(0, -1.98), (.28, -1.74), (.6, -1.38), (.85, -1.08), (1, -.86)])  # rear window
GW = spline([(0, .80), (.2, .795), (.5, .735), (.8, .655), (1, .60)])

def lower():
    V, F = rounded_box(.925, 2.36, .36, .085, (22, 76, 34)); x, y, z = V.T; t = (z / .36 + 1) / 2; u = x / .925
    top, bot = TOP(y), BOT(y); cr = u * u; Z = bot + (top - bot) * t - .045 * cr * t**2 * smooth(.6, 1.3, y) - .02 * cr * t**2 * smooth(-1.2, -1.9, y)
    Z = Z + .012 * smooth(.80, .62, abs(u)) * smooth(.95, 1.25, y) * t**6 * smooth(2.25, 1.9, y)   # raised centre of the bonnet
    X = u * .925 * SEC(t) * PLAN(y)
    for wy in (WB_F, WB_R):
        d = np.hypot(y - wy, Z - TYRE); X += np.sign(u) * .022 * np.exp(-((d - .400) / .085)**2) * smooth(.75, .95, abs(u)) * (Z > .2)
    Y = y - smooth(1.0, 2.36, y) * (.24 * abs(u)**2.4 + .30 * np.clip(t - .55, 0, 1)**2 + .22 * np.clip(.30 - t, 0, 1)**1.5) + smooth(-1.2, -2.36, y) * (.17 * abs(u)**2.6 + .16 * np.clip(.42 - t, 0, 1)**1.3 - .035 * np.exp(-((t - .97) / .06)**2))
    return obj('lower', np.stack([X, Y, Z], 1), F, 'paint')
def green():
    V, F = rounded_box(.8, 1.0, .3175, .115, (22, 34, 22)); x, y, z = V.T; t = (z / .3175 + 1) / 2; u = x / .8; s = (y + 1) / 2
    X = u * GW(t); Y = RY(t) + (FY(t) - RY(t)) * s; Y = Y - .17 * u * u * smooth(.5, 1, s) + .13 * u * u * smooth(.5, 0, s)
    Z = Z0 + (ZT - Z0) * t - .062 * np.clip(abs(Y + .28) / .95, 0, 1.6)**2 * t**4 - .034 * u * u * t**4
    return obj('green', np.stack([X, Y, Z], 1), F, 'paint')

_ins = {}
def ins(solid, d, m='gap'):
    k = (solid.name, round(d, 4)); q = _ins.get(k)
    if q is None: q = _ins[k] = inset(solid, d, 'in', m)
    return paint_all(copy(q), m)
def pocket(target, solid, cutter, depth, floor):
    boolean(cutter, ins(solid, depth, floor), 'DIFFERENCE'); return boolean(target, cutter, 'DIFFERENCE')
def skin(solid, cutter, d0, d1, m):
    boolean(cutter, ins(solid, d0, m), 'INTERSECT'); boolean(cutter, ins(solid, d1, m), 'DIFFERENCE'); return paint_all(cutter, m)
def hit(bvh, y, z): r = bvh.ray_cast(Vector((2, y, z)), Vector((-1, 0, 0))); return r[0].x, r[1]
def two(f): return [f(1), f(-1)]
def side(pts, s): return pts if s > 0 else [(-p[0], *p[1:]) for p in pts][::-1]

def wheel():
    """One wheel for the left side of the car: outer face towards -X."""
    R, w = TYRE, TW / 2; tyre = [(R * .70, -w * .86), (R * .74, -w * .97), (R * .86, -w), (R * .955, -w * .93), (R * .99, -w * .78)]
    for g in (-.45, 0, .45): tyre += [(R, g * w * 1.25 - .006 - .022), (R, g * w * 1.25 - .005), (R - .008, g * w * 1.25 - .004), (R - .008, g * w * 1.25 + .004), (R, g * w * 1.25 + .005)] if g else [(R, -.006), (R - .008, -.004), (R - .008, .004), (R, .006)]
    tyre += [(R * .99, w * .78), (R * .955, w * .93), (R * .86, w), (R * .70, w * .86)]; P = [lathe(tyre, 48, 'tyre')]
    a = R * .705; P.append(lathe([(a, -w * .84), (a + .006, -w * .90), (a - .004, -w * .93), (a - .014, -w * .88), (a - .022, -w * .55), (a - .03, w * .7), (a, w * .84)], 48, 'alloy'))
    P.append(lathe([(.0, .02), (.155, .02), (.155, .034), (0, .034)], 32, 'disc')); P.append(box((.028, .12, .07), (.035, .035, .062), 'red', .01, 2, ('X', .5)))
    n = 5
    for i in range(n):
        for off in (-.17, .17):
            q = i * 2 * math.pi / n + off; q2 = i * 2 * math.pi / n + off * 1.45; V = []
            for r, h, x0, x1, an in ((.030, .020, -.070, -.020, i * 2 * math.pi / n + off * .9), (.12, .0135, -.080, -.040, q), (a - .012, .0165, -.094, -.050, q2)):
                c = np.array([math.cos(an), math.sin(an)]); s_ = np.array([-c[1], c[0]])
                for dx, k in ((x0, .72), (x0, -.72), (x1, -1), (x1, 1)): p = c * r + s_ * h * k; V.append((dx, p[0], p[1]))
            F = [[j * 4 + k, j * 4 + (k + 1) % 4, j * 4 + 4 + (k + 1) % 4, j * 4 + 4 + k] for j in range(2) for k in range(4)] + [[3, 2, 1, 0], [8, 9, 10, 11]]; P.append(fix(obj('spoke', V, F, 'alloy', False)))
        q = (i + .5) * 2 * math.pi / n; P.append(cyl(.007, -.078, -.05, (math.cos(q) * .048, math.sin(q) * .048), 'darkchrome', 8))
    P.append(lathe([(0, -.082), (.026, -.082), (.031, -.076), (.066, -.070), (.070, -.055), (.07, -.02), (0, -.02)], 24, 'alloy')); P.append(cyl(.022, -.086, -.08, (0, 0), 'darkchrome', 20)); return join(P, 'wheel')

def cabin():
    P = []; m, m2 = 'seat', 'seat2'
    for s in (1, -1):
        x = .36 * s; P += [box((x, .02, .50), (.245, .26, .075), m, .06, 4, ('X', .1)), box((x, -.30, .80), (.235, .075, .33), m, .06, 4, ('X', .22)), box((x, -.385, 1.17), (.125, .045, .085), m, .035, 4, ('X', .15)), box((x, -.255, .79), (.13, .05, .25), m2, .03, 3, ('X', .22)), box((x, .04, .545), (.13, .2, .04), m2, .03, 3, ('X', .1))]
        P += [box((s * .35, -1.35, 1.09), (.12, .04, .07), m, .03, 3)]
    P += [box((0, -.93, .49), (.62, .27, .09), m, .06, 4, ('X', .1)), box((0, -1.24, .80), (.60, .075, .30), m, .06, 4, ('X', .32)), box((0, .1, .42), (.10, .55, .12), 'dash', .03, 3), box((0, .80, .84), (.70, .24, .085), 'dash', .06, 4, ('X', -.12)), box((0, .70, .66), (.13, .16, .17), 'dash', .03, 3), box((0, .565, .87), (.135, .012, .062), 'screen', .008, 2, ('X', -.15)), box((-.36, .60, .905), (.17, .09, .035), 'dash', .03, 3)]
    c = Vector((-.36, .44, .83)); R = Matrix.Rotation(-.38, 3, 'X'); P.append(tube([c + R @ Vector((math.cos(a) * .18, 0, math.sin(a) * .18)) for a in np.arange(24) * math.pi / 12], .014, 'dash', 6, True)); P.append(box(c, (.17, .012, .02), 'dash', .008, 2, ('X', -.38))); P.append(box(c, (.05, .02, .045), 'dash', .015, 2, ('X', -.38)))
    return P

def build(detail=0):
    lo, gr = lower(), green(); lo.name, gr.name = 'L', 'G'; T_L, T_G = copy(lo, 'TL'), copy(gr, 'TG'); bl = tree(T_L)[0][0]; bodyL, bodyG = copy(lo, 'bodyL'), copy(gr, 'bodyG'); extra, skinp, glass, holes = [], [], [], []
    # Side glass: one dark frame, two panes.
    def fy(z): return float(FY((z - Z0) / (ZT - Z0)))
    def ry(z): return float(RY((z - Z0) / (ZT - Z0)))
    zs = np.linspace(.985, 1.352, 9); fr = [(fy(z) - .275, z) for z in zs]; re = [(ry(z) + .285 + .10 * (1 - (z - .985) / .367), z) for z in zs]
    dlo = rounded(resample([*fr, *re[::-1]], .2), .02, 3); bodyG = pocket(bodyG, gr, prism(dlo, 'x', -1.2, 1.2, 'trim'), .005, 'trim')
    top = 1.334; zz = np.linspace(1.0, top, 9); B = -.235
    fp = [(fy(z) - .315, z) for z in zz] + [(B + .035, top), (B + .035, 1.0)]; rp = [(B - .035, 1.0), (B - .035, top)] + [(ry(z) + .325 + .10 * (1 - (z - .985) / .367), z) for z in zz[::-1]]
    ws = rounded([(-.655, .955), (.655, .955), (.535, 1.375), (-.535, 1.375)], .05); rw = rounded([(-.60, 1.02), (.60, 1.02), (.50, 1.362), (-.50, 1.362)], .06)
    for pts, ax, a, b in ((rounded(fp, .025), 'x', -1.2, 1.2), (rounded(rp, .025), 'x', -1.2, 1.2), (ws, 'y', .22, 1.5), (rw, 'y', -2.2, -.88)):
        bodyG = pocket(bodyG, gr, prism(pts, ax, a, b, 'gap'), .010, 'glass'); holes.append((pts, ax, a, b))
    skinp.append(skin(gr, ribbon([(p[0], .978) for p in ((fy(.98) - .25, 0), (ry(.98) + .36, 0))], 'x', -1.2, 1.2, .012, False, 'chrome'), -.004, .006, 'chrome'))
    # Shut lines.
    P = lambda pts, w=.007: ribbon(resample(pts, .05, False), 'x', -1.2, 1.2, w); arch = [(-1.38 + .445 * math.cos(a), .350 + .445 * math.sin(a)) for a in np.linspace(.12, 1.15, 9)]
    lines = [P([(.87, 1.05), (.90, .82), (.895, .45), (.86, .30), (.80, .262), (-.17, .262), (-.215, .30), (-.225, .5), (-.235, 1.05)]), P([(-.226, .262), (-.90, .262), *arch, (-1.225, .86), (-1.235, 1.08)])]
    if detail: [drop(q) for q in lines]; lines = []
    for q in lines: bodyL = pocket(bodyL, lo, q, .009, 'gap')
    lines = [ribbon(rounded([(-.72, 1.12), (-.735, 1.3), (-.70, 1.75), (-.60, 2.02), (0, 2.085), (.60, 2.02), (.70, 1.75), (.735, 1.3), (.72, 1.12)], .05)[6:-6], 'z', .62, 1.2, .007), ribbon([(-.66, -1.72), (-.675, -2.0), (-.665, -2.6)], 'z', .80, 1.2, .007), ribbon([(.66, -1.72), (.675, -2.0), (.665, -2.6)], 'z', .80, 1.2, .007)]
    if detail: [drop(q) for q in lines]
    else:
        for q in lines: bodyL = pocket(bodyL, lo, q, .009, 'gap')
        bodyL = pocket(bodyL, lo, ribbon(rounded([(-.40, .905), (-.40, .60), (.40, .60), (.40, .905)], .05)[6:-6] , 'y', -2.7, -1.95, .007), .009, 'gap')
        q = ribbon(rounded([(-1.50, .80), (-1.68, .80), (-1.68, .93), (-1.50, .93)], .03), 'x', -1.2, 0, .005, True); bodyL = pocket(bodyL, lo, q, .006, 'gap')
    # Front: slim lamps, wide grille, lower intake.
    lamp = [(.425, .700), (.60, .718), (.80, .757), (.905, .792), (.89, .735), (.80, .677), (.62, .648), (.445, .640)]
    for s in (1, -1):
        pts = rounded(side(lamp, s), .018); bodyL = pocket(bodyL, lo, prism(pts, 'y', 1.72, 2.6, 'lampin'), .060, 'lampin'); c = skin(lo, prism(pts, 'y', 1.72, 2.6, 'lens'), .001, .004, 'lens'); glass.append(c)
        drl = side([(.445, .650), (.62, .657), (.795, .686), (.878, .737), (.883, .750), (.79, .696), (.62, .666), (.445, .659)], s); skinp.append(skin(lo, prism(rounded(drl, .004), 'y', 1.72, 2.6, 'bulb'), .014, .05, 'bulb'))
        for x, z, r in ((.535, .684, .017), (.655, .697, .017), (.762, .720, .014)):
            yy = float(bl.ray_cast(Vector((x * s, 3, z)), Vector((0, -1, 0)))[0].y) - .045; extra += [ball((x * s, yy, z), (r, .018, r), 'bulb', 14), cyl(r * 1.28, yy - .03, yy + .004, (x * s, z), 'chrome', 20, 'y')]
    gril = rounded([(-.375, .705), (.375, .705), (.33, .50), (.25, .468), (-.25, .468), (-.33, .50)], .03); bodyL = pocket(bodyL, lo, prism(gril, 'y', 1.8, 2.7, 'trim'), .05, 'gap')
    skinp.append(skin(lo, ribbon(gril, 'y', 1.8, 2.7, .014, True, 'chrome'), -.006, .02, 'chrome'))
    for i in range(8): z = .490 + i * .0255; w = float(np.interp(z, [.468, .50, .705], [.25, .33, .375])) - .012; skinp.append(skin(lo, prism([(-w, z), (w, z), (w, z + .009), (-w, z + .009)], 'y', 1.8, 2.7, 'darkchrome'), .010, .045, 'darkchrome'))
    intake = rounded([(-.60, .395), (.60, .395), (.52, .275), (-.52, .275)], .025); bodyL = pocket(bodyL, lo, prism(intake, 'y', 1.8, 2.7, 'trim'), .045, 'gap')
    for i in range(4): z = .292 + i * .025; skinp.append(skin(lo, prism([(-.57, z), (.57, z), (.57, z + .007), (-.57, z + .007)], 'y', 1.8, 2.7, 'plastic'), .014, .04, 'plastic'))
    for s in (1, -1):
        bodyL = pocket(bodyL, lo, prism(rounded(side([(.67, .43), (.84, .47), (.83, .32), (.65, .285)], s), .025), 'y', 1.72, 2.6, 'trim'), .03, 'trim'); skinp.append(skin(lo, prism(rounded(side([(.645, .425), (.662, .427), (.644, .29), (.628, .285)], s), .004), 'y', 1.72, 2.6, 'chrome'), -.004, .02, 'chrome')); skinp.append(skin(lo, prism(rounded(side([(.70, .395), (.79, .413), (.785, .375), (.695, .36)], s), .012), 'y', 1.72, 2.6, 'lamp'), .012, .04, 'lamp'))
    # Rear: full-width lamp, plate recess, dark lower bumper, twin exhausts.
    tail = rounded([(-.95, .905), (-.40, .872), (.40, .872), (.95, .905), (.95, .80), (.80, .775), (.42, .808), (-.42, .808), (-.80, .775), (-.95, .80)], .012); bodyL = pocket(bodyL, lo, prism(tail, 'y', -2.7, -1.98, 'gap'), .010, 'tail')
    for s in (1, -1):
        skinp.append(skin(lo, prism(rounded(side([(.44, .862), (.90, .890), (.90, .878), (.44, .850)], s), .003), 'y', -2.7, -1.98, 'tail'), -.001, .012, 'tail')); skinp.append(skin(lo, prism(rounded(side([(.55, .832), (.70, .834), (.70, .815), (.55, .818)], s), .003), 'y', -2.7, -1.98, 'amber'), .006, .012, 'amber'))
        skinp.append(skin(lo, prism(rounded(side([(.74, .838), (.84, .842), (.84, .812), (.74, .812)], s), .003), 'y', -2.7, -1.98, 'lamp'), .006, .012, 'lamp')); extra.append(box((.56 * s, -2.17, .335), (.075, .05, .026), 'chrome', .02, 3)); extra.append(box((.56 * s, -2.197, .335), (.062, .026, .017), 'gap', .012, 2))
    bodyL = pocket(bodyL, lo, prism(rounded([(-.36, .77), (.36, .77), (.33, .60), (-.33, .60)], .03), 'y', -2.7, -1.9, 'paint'), .028, 'paint')
    bodyL = pocket(bodyL, lo, prism(rounded([(-.80, .43), (.80, .43), (.76, .1), (-.76, .1)], .03), 'y', -2.7, -1.95, 'trim'), .006, 'trim'); bodyL = pocket(bodyL, lo, prism(rounded([(-1.2, .235), (1.2, .235), (1.2, .1), (-1.2, .1)], .0), 'y', -.93, .97, 'trim'), .005, 'trim')
    # Wheel arches and the space for the cabin.
    for wy in (WB_F, WB_R):
        for s in (1, -1): a, b = sorted((s * .60, s * 1.2)); boolean(bodyL, cyl(.392, a, b, (wy, TYRE + .012), 'under', 48), 'DIFFERENCE')
    boolean(bodyL, prism(rounded([(-.755, .985), (.755, .985), (.735, .3), (.725, -1.2), (.64, -1.62), (-.64, -1.62), (-.725, -1.2), (-.735, .3)], .03), 'z', .34, 1.3, 'dash'), 'DIFFERENCE')
    lining = ins(gr, .030, 'roofin')
    for pts, ax, a, b in holes: boolean(lining, prism(pts, ax, a, b, 'gap'), 'DIFFERENCE')
    bm = bmesh.new(); bm.from_mesh(lining.data); g = [i for i, m in enumerate(lining.data.materials) if m.name == 'gap']; bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in g or f.calc_center_median().z < .90], context='FACES'); bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(lining.data); bm.free()
    # Fittings.
    for s in (1, -1):
        for y in (-.09, -1.02):
            x, n = hit(bl, y, .835); tilt = math.asin(max(-1, min(1, n.z))); extra.append(box(((x + .016) * s, y, .835), (.0085, .098, .0125), 'chrome', .008, 3, ('Y', -tilt * s)))
            for q in (-.082, .082): extra.append(box(((x + .004) * s, y + q, .835), (.014, .012, .010), 'chrome', .004, 2))
        m = box((.985 * s, .765, 1.045), (.105, .062, .068), 'paint', .045, 5); extra.append(m); extra.append(box((.985 * s, .712, 1.045), (.088, .012, .053), 'chrome', .01, 3)); extra.append(box((.985 * s, .775, 1.0), (.10, .055, .03), 'trim', .025, 3)); extra.append(box((.86 * s, .765, .992), (.075, .028, .014), 'trim', .01, 2)); extra.append(box((.995 * s, .826, 1.045), (.06, .006, .007), 'amber', .004, 2))
        ang = .10 * s; extra.append(tube([(.52 * s if s > 0 else -.12, 1.055, .972), (-.10 if s > 0 else -.62, .985, .998)], .006, 'trim', 5))
    extra.append(box((0, 1.03, .955), (.62, .055, .014), 'trim', .01, 2)); extra.append(box((0, -.80, 1.437), (.018, .075, .024), 'paint', .016, 3))
    yf = float(bl.ray_cast(Vector((0, 3, .43)), Vector((0, -1, 0)))[0].y); yr = float(bl.ray_cast(Vector((0, -3, .685)), Vector((0, 1, 0)))[0].y)
    extra += [box((0, yf + .008, .432), (.262, .007, .058), 'plate', .004, 2), text('IC 21 COR', .088, 'ink', (0, yf + .016, .430), [('Z', math.pi), ('X', math.pi / 2)]), box((0, yr + .020, .685), (.262, .007, .058), 'plate', .004, 2), text('IC 21 COR', .088, 'ink', (0, yr + .012, .683), [('X', math.pi / 2)]), text('CORVAN', .046, 'chrome', (0, yr - .012, .793), [('X', math.pi / 2)], .004)]
    yb = float(bl.ray_cast(Vector((0, 3, .742)), Vector((0, -1, 0)))[0].y); extra += [cyl(.036, yb - .02, yb + .008, (0, .738), 'chrome', 24, 'y'), cyl(.026, yb, yb + .011, (0, .738), 'blue', 24, 'y')]
    extra += [box((0, .1, .20), (.62, 1.9, .03), 'under')]
    SEAT = (-.36, -.02, .50)
    return dict(solids=(T_L, T_G), body=[bodyL, bodyG, *skinp], fit=extra, inside=[lining, *cabin()], glass=glass, wheel=wheel(), driver=driver(SEAT))
