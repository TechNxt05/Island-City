"""Weapon models, built from simple shapes. python guns.py            writes public/assets/guns.json + guns.bin
                                            python guns.py look <png>  renders them side by side
Modelled with the muzzle along +Y, up +Z and the web of the right hand at the origin. All designs are our own."""
import sys, os, json, math, gzip, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'cars'))
import kit
from kit import *
kit.MATS.update({'steel': ((52, 54, 59), 13), 'gun': ((30, 31, 34), 13), 'bright': ((170, 174, 180), 13), 'poly': ((27, 28, 30), 8), 'wood': ((124, 74, 42), 11), 'darkwood': ((84, 48, 28), 11), 'ash': ((196, 150, 98), 11), 'brass': ((206, 160, 70), 7), 'shellred': ((176, 34, 30), 0), 'orange': ((232, 104, 24), 0), 'tape': ((58, 40, 30), 8), 'edge': ((206, 210, 214), 7), 'olive': ((78, 82, 56), 8), 'dotred': ((255, 60, 40), 9)})
from mathutils.bvhtree import BVHTree
from bikes import loft
def bar(r, y0, y1, z, m, seg=20, x=0): return cyl(r, y0, y1, (x, z), m, seg, 'y')
def flat(pts, w, m, r=.003): o = prism(rounded(pts, r, 3) if r else pts, 'x', -w, w, m); return o
def bev(o, w, n=2): q = o.modifiers.new('b', 'BEVEL'); q.width = w; q.segments = n; q.limit_method = 'ANGLE'; q.angle_limit = .7; return apply(o)
def guardloop(y0, y1, z0, z1, m): return tube([(0, y0, z0), (0, y0 + .004, z1 + .006), (0, y0 + .014, z1), (0, y1 - .012, z1), (0, y1 - .002, z1 + .008), (0, y1, z0)], .0028, m, 6)
def trigger(y, z): return tube([(0, y, z), (0, y + .005, z - .010), (0, y + .003, z - .020)], .0028, 'bright', 6)
def grip(y, z, m, L=.092, w=.0135): return bev(flat([(y + .020, z), (y - .024, z), (y - .031, z - .016), (y - .046, z - L), (y - .006, z - L - .006), (y + .012, z - .030)], w, m, .006), .005, 3)
def pistol():
    B = [bev(flat([(-.040, .004), (-.040, .020), (.138, .020), (.138, .006), (.060, .003), (.052, -.004), (.016, -.004)], .0118, 'poly', .002), .002), grip(-.006, .008, 'poly'), guardloop(.016, .060, .003, -.026, 'poly'), trigger(.030, .003), bar(.0068, .120, .1465, .0355, 'bright'), bar(.0045, .1455, .1472, .0355, 'gap'), box((0, -.0235, -.030), (.0138, .012, .030), 'gun', .003, 2, ('X', -.16)), box((0, .108, .010), (.0085, .022, .004), 'gun', .001, 1)]
    M = [bev(flat([(-.043, .020), (-.043, .046), (-.038, .0495), (.136, .0495), (.143, .044), (.143, .020)], .0128, 'steel', .002), .0025, 3), box((.0122, .050, .041), (.0014, .017, .0055), 'gap', .0008, 1), box((0, .132, .0525), (.0016, .004, .0032), 'gun', .0005, 1), box((0, -.034, .0520), (.0085, .0035, .0030), 'gun', .0006, 1), box((0, -.034, .0535), (.002, .0037, .0022), 'gap')]
    for i in range(7): M += [box((s * .0128, -.032 + i * .0052, .034), (.0007, .0012, .0105), 'gap') for s in (1, -1)]
    G = [box((0, -.0385, -.0935), (.0128, .0225, .0050), 'poly', .002, 2, ('X', -.14)), box((0, -.024, -.052), (.0088, .015, .040), 'steel', .002, 1, ('X', -.16))]
    return dict(body=B, slide=M, mag=G, muzzle=(.147, .0355), port=(.013, .050, .041), left=None)
def shotgun():
    B = [bev(flat([(-.075, .000), (-.080, .030), (-.060, .050), (.118, .052), (.122, .046), (.122, -.004), (.060, -.012), (-.020, -.012)], .0175, 'steel', .004), .004, 3), bar(.0112, .12, .560, .036, 'gun', 24), bar(.0082, .5585, .5608, .036, 'gap', 16), bar(.0125, .12, .478, .010, 'gun', 24), bar(.0145, .474, .490, .010, 'steel', 24), box((0, .470, .0235), (.006, .008, .016), 'steel', .002, 1), ball((0, .548, .0495), (.0024, .0024, .0024), 'brass', 8), box((.0170, .040, .026), (.0014, .034, .0095), 'gap', .001, 1), box((0, .030, -.0118), (.0095, .030, .0014), 'gap', .001, 1), guardloop(-.036, .022, -.010, -.038, 'gun'), trigger(-.004, -.010)]
    B += [loft([(-.060, .016, .0165, .022), (-.085, .006, .0165, .020), (-.115, -.010, .0160, .0185), (-.150, -.016, .0165, .024), (-.230, -.024, .0185, .038), (-.330, -.032, .0195, .052), (-.338, -.0325, .0190, .0515)], 'wood', 22, 2.6), loft([(-.337, -.0325, .0195, .0525), (-.352, -.033, .0190, .0515), (-.356, -.033, .016, .047)], 'poly', 22, 2.8)]
    M = [loft([(.396, .010, .0165, .0165), (.390, .010, .0215, .0205), (.330, .008, .0225, .0225), (.262, .010, .0215, .0205), (.254, .010, .0165, .0165)], 'wood', 22, 2.5), *[box((s * .0215, .29 + i * .0125, .008), (.0014, .0022, .012), 'darkwood') for i in range(7) for s in (1, -1)], *[box((s * .0125, .19, .010), (.0014, .075, .004), 'steel') for s in (1, -1)]]
    return dict(body=B, slide=M, muzzle=(.561, .036), port=(.020, .040, .026), left=(.325, -.018))
def rifle():
    B = [bev(flat([(-.095, .026), (-.095, .056), (.125, .058), (.125, .022), (.100, .014), (.098, -.020), (.042, -.020), (.038, .000), (-.060, .002)], .0150, 'gun', .003), .003, 2), grip(-.020, .004, 'poly', .088, .0130), guardloop(-.022, .040, .001, -.027, 'gun'), trigger(.004, .001), bev(flat([(.125, .022), (.125, .064), (.330, .062), (.330, .024)], .0185, 'poly', .004), .005, 3), bar(.0085, .33, .462, .043, 'gun'), bar(.0125, .455, .505, .043, 'steel', 18), bar(.0050, .504, .506, .043, 'gap', 12), box((0, .345, .054), (.007, .012, .018), 'gun', .002, 1)]
    for s in (1, -1):
        B += [box((s * .0186, .155 + i * .034, .043), (.0010, .011, .0065), 'gap', .0008, 1) for i in range(5)] + [box((s * .0128, .474 + i * .010, .043), (.0012, .0028, .0055), 'gap') for i in range(3)]
    B += [box((0, -.085 + i * .0135, .0625), (.0100, .0040, .0036), 'gun', .0008, 1) for i in range(31)] + [box((.0152, .045, .040), (.0010, .026, .0085), 'gap', .0008, 1), bar(.0125, -.235, -.095, .036, 'steel', 18), bev(flat([(-.160, .010), (-.165, .054), (-.290, .056), (-.296, .050), (-.296, -.058), (-.284, -.060), (-.250, -.008), (-.200, .008)], .0150, 'poly', .004), .004, 3), box((0, -.298, .000), (.0155, .0045, .054), 'trim', .003, 2)]
    B += [box((0, .020, .0715), (.0135, .030, .0050), 'gun', .002, 1), tube([(math.cos(a) * .0165, .020, .092 + math.sin(a) * .0165) for a in np.arange(20) * math.pi / 10], .0036, 'gun', 8, True), box((0, .020, .092), (.0012, .0008, .0012), 'dotred'), tube([(math.cos(a) * .0165, .008, .092 + math.sin(a) * .0165) for a in np.arange(20) * math.pi / 10], .0036, 'gun', 8, True), box((0, .014, .0755), (.013, .010, .0045), 'gun', .001, 1)]
    M = [box((.0175, .068, .050), (.0045, .006, .004), 'bright', .0015, 2), box((.0157, .050, .042), (.0012, .022, .0055), 'steel')]
    P = [(.050 + .0, -.016), (.092, -.016), (.097, -.060), (.108, -.105), (.123, -.140), (.083, -.152), (.067, -.112), (.056, -.064)]
    G = [bev(flat(P, .0112, 'steel', .002), .002), *[box((s * .0112, .079 + i * .006, -.050 - i * .022), (.0008, .0135, .0016), 'gap', 0, 1, ('X', -.22)) for i in range(4) for s in (1, -1)], box((0, .1035, -.1475), (.0128, .0225, .0045), 'poly', .002, 1, ('X', -.30))]
    return dict(body=B, slide=M, mag=G, muzzle=(.507, .043), port=(.017, .045, .042), left=(.225, .010))
def tranq():
    B = [bev(flat([(-.090, .020), (-.088, .046), (.150, .046), (.156, .040), (.156, .018)], .0145, 'steel', .004), .005, 3), bar(.0100, .15, .560, .034, 'gun', 22), bar(.0128, .545, .585, .034, 'steel', 22), bar(.0065, .584, .5862, .034, 'gap', 16), bar(.0110, .20, .430, .010, 'bright', 22), ball((0, .430, .010), (.0110, .012, .0110), 'bright', 14), guardloop(-.036, .022, .006, -.024, 'gun'), trigger(-.004, .006)]
    B += [loft([(.300, .010, .0150, .0170), (.288, .008, .0185, .0215), (.10, .006, .0200, .0230), (-.03, .010, .0180, .0190), (-.075, .004, .0165, .0190), (-.115, -.016, .0155, .0195), (-.150, -.018, .0165, .0260), (-.240, -.022, .0185, .0400), (-.335, -.026, .0195, .0530), (-.342, -.026, .0190, .0520)], 'darkwood', 24, 2.7), loft([(-.341, -.026, .0195, .0530), (-.354, -.026, .0190, .0520), (-.358, -.026, .016, .047)], 'poly', 22, 2.8), box((0, -.215, .024), (.0150, .055, .010), 'darkwood', .008, 3)]
    B += [bar(.0125, -.060, .130, .082, 'gun', 22), *[lathe_y([(y0, r0), (y1, r1), (y2, r2)], .082, 'gun') for y0, r0, y1, r1, y2, r2 in ((.125, .0125, .150, .0200, .205, .0200), (-.060, .0125, -.078, .0170, -.118, .0170))], bar(.0175, .2025, .2045, .082, 'screen', 22), bar(.0148, -.1185, -.1165, .082, 'screen', 22), bar(.0065, .030, .046, .082, 'gun', 16), cyl(.0062, .082, .105, (0, .038), 'steel', 16, 'z'), cyl(.0062, .0, .023, (.038, .082), 'steel', 16, 'x'), *[box((0, y, .062), (.0085, .0075, .0175), 'steel', .002, 2) for y in (-.035, .100)]]
    M = [bar(.0072, -.125, -.080, .034, 'bright', 14), tube([(0, -.098, .034), (.030, -.100, .022)], .0040, 'bright', 8), ball((.034, -.100, .020), (.0082, .0082, .0082), 'gun', 12)]
    G = [bar(.0046, .02, .060, .053, 'orange', 12), bar(.0062, .008, .020, .053, 'orange', 12), bar(.0010, .060, .076, .053, 'bright', 6)]
    return dict(body=B, slide=M, mag=G, muzzle=(.586, .034), port=(.016, .02, .040), left=(.220, -.012))
def lathe_y(p, z, m):
    o = lathe([(p[0][1] - .001, p[0][0])] + [(r, y) for y, r in p] + [(p[-1][1] - .002, p[-1][0]), (0, p[-1][0]), (0, p[0][0])], 26, m); o.data.transform(Matrix.Translation((0, 0, z)) @ Matrix.Rotation(math.pi / 2, 4, 'Z')); return fix(o)
def upright(o): o.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Y')); return o
def bat():
    prof = [(0, -.302), (.022, -.302), (.0250, -.296), (.0240, -.288), (.0150, -.278), (.0130, -.255), (.0135, -.12), (.0165, .02), (.0235, .17), (.0315, .32), (.0335, .42), (.0325, .47), (.026, .487), (.012, .492), (0, .492)]
    B = [upright(lathe([(r, x) for r, x in prof], 28, 'ash')), upright(lathe([(.0155, -.276), (.0148, -.255), (.0150, -.12), (.0165, -.05), (.0150, -.049)], 24, 'tape'))] + [upright(lathe([(.0158, x), (.0166, x + .004), (.0158, x + .008)], 20, 'poly')) for x in np.arange(-.268, -.06, .016)] + [upright(lathe([(.0318, .30), (.0327, .305), (.0329, .325), (.0326, .33)], 28, 'shellred'))]
    for o in B: o.data.transform(Matrix.Translation((0, 0, .16)))
    return dict(body=B, muzzle=(0, .6), left=None)
def machete():
    pts = [(-.016, .040), (-.022, .20), (-.018, .36), (.004, .455), (.030, .478), (.047, .440), (.044, .36), (.028, .22), (.018, .05)]; spine = bev(flat(pts, .0017, 'bright', .004), .0006, 1); edge = flat([(.0185, .06), (.0285, .22), (.0445, .36), (.0475, .440), (.0305, .4785), (.0275, .470), (.0405, .436), (.0380, .36), (.0225, .22), (.0125, .06)], .0011, 'edge', 0)
    B = [spine, edge, box((0, .002, .040), (.0065, .034, .0050), 'steel', .002, 2), bev(flat([(-.016, .037), (.016, .037), (.014, -.01), (.018, -.05), (.024, -.082), (-.012, -.088), (-.014, -.04)], .0115, 'darkwood', .006), .005, 3)] + [cyl(.0036, -.0122, .0122, (.001, z), 'brass', 12) for z in (.020, -.020, -.060)]
    return dict(body=B, muzzle=(0, .48), left=None)
def shell(): return dict(body=[bar(.0048, -.009, .009, 0, 'brass', 10), bar(.0053, -.0095, -.0075, 0, 'brass', 10)], muzzle=(0, 0), left=None)
def cartridge(): return dict(body=[bar(.0098, -.018, .024, 0, 'shellred', 12), bar(.0102, -.026, -.016, 0, 'brass', 12)], muzzle=(0, 0), left=None)
def dart(): return dict(body=[bar(.0060, -.03, .03, 0, 'orange', 8), bar(.0012, .03, .055, 0, 'bright', 5), *[box((0, -.045, 0), (.012, .016, .0012), 'orange', 0, 1, ('Y', a)) for a in (0, 1.05, 2.1)]], muzzle=(0, 0), left=None)
ALL = {f.__name__: f for f in (pistol, shotgun, rifle, tranq, bat, machete, shell, cartridge, dart)}
random.seed(3); RAYS = [Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized() for _ in range(32)]
def corners(o):
    me = o.data; me.set_sharp_from_angle(angle=math.radians(35)); me.calc_loop_triangles(); cn = me.corner_normals; mats = [m.name for m in me.materials]; return [(me.vertices[v].co.copy(), cn[l].vector.copy(), mats[t.material_index]) for t in me.loop_triangles if t.area > 1e-12 for v, l in zip(t.vertices, t.loops)]
def thin(o, want):
    o.data.calc_loop_triangles(); n = len(o.data.loop_triangles)
    if n > want: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = want / n; m.use_collapse_triangulate = True; apply(o)
    return o
def pack(c, ao, blob):
    P = np.array([[-p.y, p.x, p.z] for p, _, _ in c]); lo, hi = P.min(0), P.max(0); Q = np.round((P - lo) / np.where(hi - lo < 1e-7, 1, hi - lo) * 65535).astype(np.uint16); seen, pos, nor, col, idx = {}, [], [], [], []
    for i, (p, n, m) in enumerate(c):
        rgb, sid = kit.MATS[m]; k = .42 + .58 * ao(p, n); nn = tuple(int(round(v * 127)) for v in (-n.y, n.x, n.z)); cc = tuple(int(q * k) for q in rgb); key = (*Q[i], *nn, *cc, sid); j = seen.get(key)
        if j is None: j = seen[key] = len(pos); pos.append(Q[i]); nor.append(nn); col.append((*cc, 255 - sid))
        idx.append(j)
    I = np.array(idx, np.uint32).reshape(-1, 3); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])].reshape(-1)
    def put(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return o
    return dict(n=len(pos), t=len(I), min=lo.round(5).tolist(), max=hi.round(5).tolist(), pivot=[0, 0, 0], p=put(np.array(pos, np.uint16)), m=put(np.array(nor, np.int8)), c=put(np.array(col, np.uint8)), i=put(I.astype(np.uint16)))
def bake():
    blob, idx = bytearray(), {}
    for n, f in ALL.items():
        reset(); A = f(); parts = {k: join(A[k], k) for k in ('body', 'slide', 'mag') if k in A}; whole = join([copy(o) for o in parts.values()], 'low'); T = BVHTree.FromPolygons([v.co.copy() for v in whole.data.vertices], [tuple(p.vertices) for p in whole.data.polygons]); memo = {}
        def ao(p, nn):
            k = (round(p.x, 3), round(p.y, 3), round(p.z, 3), round(nn.x, 1), round(nn.y, 1), round(nn.z, 1)); r = memo.get(k)
            if r is None: hs = [T.ray_cast(p + nn * .0012, d if d.dot(nn) > 0 else -d, .06)[0] is None for d in RAYS]; r = memo[k] = sum(hs) / len(hs)
            return r
        rec = {k: pack(corners(thin(o, dict(body=5200, slide=1500, mag=900)[k])), ao, blob) for k, o in parts.items()}
        if n not in ('shell', 'cartridge', 'dart'): rec['low'] = pack(corners(thin(whole, 700)), ao, blob)
        idx['gun/' + n] = rec; print(n, {k: v['t'] // 3 for k, v in rec.items()}, 'muzzle', A['muzzle'], 'port', A.get('port'), 'left', A['left'], flush=True)
    A = os.path.join(HERE, '../../public/assets'); open(os.path.join(A, 'guns.bin'), 'wb').write(gzip.compress(bytes(blob), 9, mtime=0)); json.dump(idx, open(os.path.join(A, 'guns.json'), 'w'), separators=(',', ':')); print(os.path.getsize(os.path.join(A, 'guns.bin')) // 1024, 'KB')
def look(out):
    reset(); x = 0
    for n, (dx, dz) in dict(rifle=(0, .30), shotgun=(0, .10), tranq=(0, -.12), pistol=(.62, .30), bat=(.62, -.28), machete=(.86, -.24)).items():
        A = ALL[n]()
        for k in ('body', 'slide', 'mag'):
            for o in A.get(k, []): o.location = (0, dx + o.location.y, dz)
    for n, (c, s) in kit.MATS.items(): m = bpy.data.materials[n]; m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = m.diffuse_color; b.inputs['Metallic'].default_value = 1. if s in (7, 13) else 0; b.inputs['Roughness'].default_value = {7: .15, 13: .32, 8: .5, 11: .4}.get(s, .5)
    S = bpy.context.scene; W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.55, .6, .68, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .9; L = bpy.data.lights.new('l', 'AREA'); L.energy = 40; L.size = 1; l = bpy.data.objects.new('l', L); l.location = (1.6, .8, 1.6); l.rotation_euler = (Vector((0, .3, 0)) - l.location).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(l)
    S.render.engine = 'CYCLES'; S.cycles.samples = 16; S.cycles.use_denoising = True; S.render.resolution_x, S.render.resolution_y = 1400, 900; S.render.threads_mode = 'FIXED'; S.render.threads = 4; S.view_settings.view_transform = 'AgX'; cam = bpy.data.cameras.new('c'); c = bpy.data.objects.new('c', cam); S.collection.objects.link(c); S.camera = c; cam.lens = 50; c.location = (1.75, .55, .25); c.rotation_euler = (Vector((0, .27, .06)) - c.location).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = out; bpy.ops.render.render(write_still=True)
look(sys.argv[2]) if sys.argv[1:2] == ['look'] else bake()
