"""Weapon models, built from simple shapes. python guns.py            writes public/assets/guns.json + guns.bin
                                            python guns.py look <png> [new]  renders them side by side
Modelled with the muzzle along +Y, up +Z and the web of the right hand at the origin. All designs are our own."""
import sys, os, json, math, gzip, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'cars'))
import kit
from kit import *
kit.MATS.update({'teal': ((34, 104, 112), 0), 'pale': ((206, 196, 172), 11), 'steel': ((52, 54, 59), 13), 'gun': ((30, 31, 34), 13), 'bright': ((170, 174, 180), 13), 'poly': ((27, 28, 30), 8), 'wood': ((124, 74, 42), 11), 'darkwood': ((84, 48, 28), 11), 'ash': ((196, 150, 98), 11), 'brass': ((206, 160, 70), 7), 'shellred': ((176, 34, 30), 0), 'orange': ((232, 104, 24), 0), 'tape': ((58, 40, 30), 8), 'edge': ((206, 210, 214), 7), 'olive': ((78, 82, 56), 8), 'dotred': ((255, 60, 40), 9)})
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
    O = [box((0, .020, .0715), (.0135, .030, .0050), 'gun', .002, 1), tube([(math.cos(a) * .0165, .020, .092 + math.sin(a) * .0165) for a in np.arange(20) * math.pi / 10], .0036, 'gun', 8, True), box((0, .020, .092), (.0012, .0008, .0012), 'dotred'), tube([(math.cos(a) * .0165, .008, .092 + math.sin(a) * .0165) for a in np.arange(20) * math.pi / 10], .0036, 'gun', 8, True), box((0, .014, .0755), (.013, .010, .0045), 'gun', .001, 1)]
    M = [box((.0175, .068, .050), (.0045, .006, .004), 'bright', .0015, 2), box((.0157, .050, .042), (.0012, .022, .0055), 'steel')]
    P = [(.050 + .0, -.016), (.092, -.016), (.097, -.060), (.108, -.105), (.123, -.140), (.083, -.152), (.067, -.112), (.056, -.064)]
    G = [bev(flat(P, .0112, 'steel', .002), .002), *[box((s * .0112, .079 + i * .006, -.050 - i * .022), (.0008, .0135, .0016), 'gap', 0, 1, ('X', -.22)) for i in range(4) for s in (1, -1)], box((0, .1035, -.1475), (.0128, .0225, .0045), 'poly', .002, 1, ('X', -.30))]
    return dict(body=B, sight=O, slide=M, mag=G, muzzle=(.507, .043), port=(.017, .045, .042), left=(.225, .010))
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
def ring(y, z, r, t, m): return tube([(math.cos(a) * r, y, z + math.sin(a) * r) for a in np.arange(20) * math.pi / 10], t, m, 8, True)
def glasses(y0, y1, z, r, big, m='gun'): return [bar(r, y0, y1, z, m, 22), *[lathe_y(p, z, m) for p in ([(y1 - .01, r), (y1 + .02, big), (y1 + .075, big)], [(y0 + .01, r), (y0 - .015, r * 1.32), (y0 - .055, r * 1.32)])], bar(big * .88, y1 + .0725, y1 + .0745, z, 'screen', 22), bar(r * 1.16, y0 - .0555, y0 - .0535, z, 'screen', 22), cyl(r * .55, z, z + r * 1.75, (0, (y0 + y1) / 2), 'steel', 16, 'z')]
def sandpiper():
    """Compact and quick: a rounded teal shell, the magazine ahead of the hand, a wire stock."""
    B = [loft([(-.070, .034, .0150, .0240), (-.040, .034, .0185, .0290), (.090, .034, .0190, .0290), (.185, .036, .0165, .0245), (.200, .036, .0130, .0190)], 'teal', 24, 3.2), bar(.0068, .19, .262, .040, 'gun'), bar(.0118, .238, .266, .040, 'steel', 18), bar(.0050, .2655, .2672, .040, 'gap', 12), grip(-.014, .010, 'poly', .084, .0135), guardloop(-.004, .046, .006, -.024, 'gun'), trigger(.018, .006), bev(flat([(.058, .010), (.064, -.034), (.100, -.034), (.104, .010)], .0150, 'poly', .004), .003, 2), box((0, .060, .0645), (.0075, .085, .0030), 'gun', .001, 1), box((0, .135, .0705), (.0022, .004, .0060), 'gun', .0008, 1), box((0, -.020, .0705), (.0080, .004, .0050), 'gun', .0008, 1)]
    B += [tube([(s * .0150, -.060, .040), (s * .0150, -.215, .040), (s * .0150, -.232, .030), (s * .0150, -.236, -.046)], .0038, 'steel', 8) for s in (1, -1)] + [box((0, -.236, -.022), (.0180, .0050, .030), 'poly', .003, 2), box((.0186, .045, .046), (.0012, .022, .0070), 'gap', .0008, 1)] + [box((s * .0178, .125 + i * .013, .034), (.0012, .0035, .0110), 'gap', .0008, 1) for i in range(5) for s in (1, -1)]
    M = [box((-.0205, .070, .050), (.0050, .006, .0045), 'bright', .0015, 2), box((.0188, .046, .046), (.0010, .017, .0050), 'steel')]
    G = [bev(flat([(.070, -.020), (.096, -.020), (.101, -.090), (.110, -.158), (.084, -.162), (.075, -.092)], .0098, 'steel', .002), .002), box((0, .097, -.161), (.0115, .0165, .0045), 'orange', .002, 1, ('X', -.14))]
    return dict(body=B, slide=M, mag=G, muzzle=(.267, .040), port=(.020, .046, .046), left=(.150, .004))
def shrike():
    """A heavy revolver with a deep frame, a ribbed top and a bronze cylinder."""
    B = [bev(flat([(-.034, .006), (-.040, .040), (-.020, .056), (.072, .058), (.074, .004), (.050, -.006), (.012, -.006)], .0112, 'steel', .003), .003, 2), bev(flat([(.070, .018), (.070, .060), (.215, .056), (.219, .050), (.219, .034), (.110, .020)], .0085, 'steel', .003), .0025, 2), bar(.0082, .20, .2215, .044, 'steel', 20), bar(.0055, .2208, .2225, .044, 'gap', 16), guardloop(.012, .062, .000, -.030, 'steel'), trigger(.030, -.002), box((0, .206, .0605), (.0018, .009, .0040), 'orange', .0008, 1), box((0, -.018, .0590), (.0070, .005, .0030), 'gun', .0008, 1), loft([(.010, .004, .0100, .0140), (-.012, .000, .0128, .0180)], 'steel', 18, 2.6)]
    B += [bev(flat([(.016, .006), (-.032, .012), (-.040, -.020), (-.060, -.078), (-.052, -.094), (-.012, -.092), (-.004, -.050), (.008, -.022)], .0150, 'wood', .008), .006, 3), bar(.0050, -.0152, .0152, -.040, 'brass', 12)] + [box((0, .085 + i * .017, .0592), (.0060, .0052, .0014), 'gun') for i in range(7)]
    B[-8].data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z')); B[-8].data.transform(Matrix.Translation((0, -.024, 0)))
    C = [bar(.0205, .018, .062, .030, 'brass', 28)] + [cyl(.0042, .016, .0632, (math.cos(a) * .0135, .030 + math.sin(a) * .0135), 'gap', 10, 'y') for a in np.arange(6) * math.pi / 3 + .52]; M = [bev(flat([(-.034, .038), (-.048, .066), (-.058, .068), (-.056, .060), (-.044, .036)], .0042, 'bright', .002), .001)]
    return dict(body=B + C, slide=M, muzzle=(.2225, .044), port=(.022, .040, .030), left=None)
def kestrel():
    """Marksman's rifle: slim olive body, open skeleton stock and a short glass sight."""
    B = [bev(flat([(-.090, .012), (-.090, .058), (.150, .060), (.152, .016), (.060, .006), (-.040, .004)], .0145, 'gun', .004), .003, 2), grip(-.018, .008, 'olive', .088, .0135), guardloop(-.020, .042, .004, -.026, 'gun'), trigger(.004, .004), loft([(.150, .038, .0170, .0225), (.180, .036, .0195, .0245), (.350, .038, .0170, .0205), (.372, .040, .0130, .0150)], 'olive', 24, 3), bar(.0078, .36, .600, .044, 'gun'), bar(.0110, .588, .632, .044, 'steel', 18), bar(.0050, .6315, .6332, .044, 'gap', 12)]
    B += [bev(flat([(-.088, .050), (-.310, .044), (-.318, .036), (-.318, .018), (-.090, .028)], .0130, 'olive', .004), .004, 3), bev(flat([(-.300, .024), (-.318, .024), (-.318, -.070), (-.304, -.074), (-.150, .004), (-.130, .010), (-.158, .014), (-.292, -.046)], .0125, 'olive', .003), .003, 2), box((0, -.320, -.020), (.0145, .0050, .058), 'poly', .003, 2), box((0, -.215, .052), (.0145, .045, .0070), 'poly', .005, 3)] + [box((s * .0175, .20 + i * .030, .038), (.0014, .009, .0045), 'gap', .001, 1) for i in range(5) for s in (1, -1)] + [box((.0148, .050, .042), (.0010, .026, .0080), 'gap', .0008, 1), *[box((0, y, .066), (.0090, .008, .0080), 'steel', .002, 2) for y in (-.018, .070)]]
    B += glasses(-.040, .090, .090, .0125, .0185)
    M = [box((.0180, .062, .050), (.0050, .007, .0045), 'bright', .0015, 2), box((.0152, .052, .043), (.0012, .021, .0055), 'steel')]
    G = [bev(flat([(.036, .012), (.092, .014), (.098, -.062), (.044, -.070)], .0108, 'steel', .002), .002), box((0, .071, -.068), (.0125, .0290, .0045), 'poly', .002, 1, ('X', .14))]
    return dict(body=B, slide=M, mag=G, muzzle=(.633, .044), port=(.017, .050, .043), left=(.255, .010))
def albatross():
    """Long sniper's rifle: pale laminated stock with a thumb hole, fluted barrel, big glass sight and folded legs."""
    B = [bar(.0148, -.095, .150, .046, 'steel', 24), bar(.0100, .14, .690, .046, 'gun', 24), bar(.0150, .680, .745, .046, 'steel', 20), bar(.0060, .7445, .7462, .046, 'gap', 14), guardloop(-.030, .030, .006, -.026, 'gun'), trigger(-.002, .006), box((.0142, .030, .050), (.0014, .036, .0078), 'gap', .001, 1)] + [box((math.cos(a) * .0098, .42, .046 + math.sin(a) * .0098), (.0016, .20, .0016), 'gap') for a in np.arange(6) * math.pi / 3 + .3] + [box((s * .0146, .700 + i * .016, .046), (.0016, .0042, .0065), 'gap') for i in range(3) for s in (1, -1)]
    B += [loft([(.390, .026, .0120, .0130), (.375, .022, .0185, .0190), (.16, .020, .0215, .0240), (.02, .020, .0205, .0230), (-.060, .018, .0190, .0240)], 'pale', 24, 3), bev(flat([(-.040, .046), (-.340, .050), (-.342, .018), (-.040, .008)], .0165, 'pale', .004), .005, 3), bev(flat([(-.190, .030), (-.342, .030), (-.342, -.074), (-.326, -.080), (-.205, -.050)], .0165, 'pale', .004), .005, 3), bev(flat([(-.040, -.052), (-.215, -.022), (-.215, -.052), (-.056, -.084)], .0130, 'pale', .004), .004, 3), grip(-.030, .012, 'pale', .086, .0155), box((0, -.345, -.014), (.0180, .0060, .062), 'poly', .003, 2), box((0, -.235, .056), (.0150, .055, .0110), 'poly', .007, 3), box((0, .10, -.0035), (.0060, .10, .0020), 'teal', .001, 1)]
    B += [tube([(s * .012, .372, .010), (s * .020, .300, -.004), (s * .024, .175, -.006)], .0052, 'gun', 8) for s in (1, -1)] + [box((0, .378, .008), (.0200, .010, .0080), 'gun', .003, 2), *[box((0, y, .070), (.0100, .009, .0110), 'steel', .002, 2) for y in (-.030, .085)]] + glasses(-.060, .120, .102, .0150, .0250)
    M = [bar(.0085, -.120, -.060, .046, 'bright', 16), tube([(0, -.074, .046), (.026, -.077, .036), (.040, -.080, .020)], .0042, 'bright', 8), ball((.043, -.081, .015), (.0100, .0100, .0100), 'teal', 14)]
    G = [box((0, .062, -.020), (.0115, .036, .022), 'steel', .002, 2), box((0, .062, -.0425), (.0125, .038, .0035), 'poly', .001, 1)]
    return dict(body=B, slide=M, mag=G, muzzle=(.746, .046), port=(.017, .030, .050), left=(.265, -.006))
def cassowary():
    """A big belt-box gun with a carry handle, a slotted barrel shroud and spread legs."""
    B = [bev(flat([(-.120, .000), (-.125, .062), (.170, .072), (.176, .066), (.176, .004), (.090, -.010), (-.050, -.006)], .0225, 'gun', .004), .004, 2), grip(-.026, .002, 'poly', .090, .0145), guardloop(-.028, .036, -.004, -.034, 'gun'), trigger(-.002, -.004), bar(.0225, .17, .420, .038, 'steel', 26), bar(.0115, .41, .600, .038, 'gun', 20), lathe_y([(.592, .0125), (.640, .0200), (.652, .0200)], .038, 'steel'), bar(.0085, .6525, .6540, .038, 'gap', 14), *[cyl(.0066, -.0236, .0236, (y, .038), 'gap', 12, 'x') for y in np.arange(.200, .410, .030)], *[cyl(.0066, .038 - .0236, .038 + .0236, (0, y), 'gap', 12, 'z') for y in np.arange(.215, .400, .030)]]
    B += [tube([(0, .150, .070), (0, .140, .112), (0, .110, .122), (0, .030, .122), (0, .000, .112), (0, -.008, .070)], .0062, 'poly', 10), bev(flat([(-.118, .048), (-.300, .044), (-.318, .036), (-.320, -.070), (-.300, -.076), (-.240, -.034), (-.120, .008)], .0170, 'olive', .005), .005, 3), box((0, -.321, -.018), (.0190, .0055, .056), 'poly', .003, 2), box((0, .400, .018), (.0230, .010, .0100), 'gun', .003, 2), *[tube([(s * .018, .400, .014), (s * .075, .430, -.150), (s * .082, .438, -.156)], .0050, 'steel', 8) for s in (1, -1)], box((.0232, .060, .046), (.0012, .034, .0100), 'gap', .001, 1), box((0, .560, .062), (.0024, .006, .0120), 'gun', .001, 1)]
    M = [box((.0268, .085, .050), (.0060, .008, .0050), 'bright', .002, 2), box((.0238, .062, .046), (.0012, .026, .0070), 'steel')]
    G = [box((-.004, .075, -.058), (.0330, .0500, .046), 'olive', .006, 3), box((-.004, .075, -.0125), (.0345, .0520, .0050), 'gun', .002, 1), *[bar(.0046, .055, .105, .004 + i * .0085, 'brass', 8, 20, -.0275 + i * .0015) if 0 else cyl(.0044, .052, .098, (-.0290 + i * .0022, -.004 + i * .0098), 'brass', 8, 'y') for i in range(6)]]
    return dict(body=B, slide=M, mag=G, muzzle=(.654, .038), port=(.025, .060, .046), left=(.250, .006))
def thunderclap(): return dict(body=[loft([(-.034, .02, .012, .012), (-.026, .02, .027, .027), (.026, .02, .027, .027), (.034, .02, .012, .012)], 'teal', 24, 3), *[bar(.0282, y - .003, y + .003, .02, 'gun', 24) for y in (-.014, .014)], bar(.0110, .032, .050, .02, 'steel', 16), tube([(0, .046, .030), (0, .030, .050), (0, -.020, .052)], .0030, 'bright', 8), ring(.050, .034, .010, .0014, 'bright')], muzzle=(0, 0), left=None)
def seafog(): return dict(body=[bar(.0240, -.060, .050, .02, 'pale', 26), bar(.0245, -.020, .010, .02, 'teal', 26), bar(.0252, .046, .054, .02, 'steel', 26), bar(.0252, -.064, -.056, .02, 'steel', 26), bar(.0100, .052, .070, .02, 'gun', 16), tube([(0, .066, .030), (0, .050, .050), (0, -.010, .050)], .0030, 'bright', 8)], muzzle=(0, 0), left=None)
def suppressor(): return dict(body=[bar(.0170, 0, .150, 0, 'gun', 24), bar(.0178, .010, .022, 0, 'steel', 24), bar(.0178, .130, .142, 0, 'steel', 24), bar(.0060, .1495, .1512, 0, 'gap', 14)], muzzle=(0, 0), left=None)
def reflex(): return dict(body=[box((0, 0, .004), (.0120, .024, .0045), 'gun', .002, 2), bev(flat([(-.022, .006), (-.022, .014), (.004, .016), (.012, .006)], .0105, 'gun', .002), .002, 2), tube([(-.0140, .014, .006), (-.0150, .014, .032), (-.0100, .014, .040), (.0100, .014, .040), (.0150, .014, .032), (.0140, .014, .006)], .0026, 'gun', 8), box((0, .014, .024), (.0010, .0007, .0010), 'dotred')], muzzle=(0, 0), left=None)
def scope(): return dict(body=[*[box((0, y, .009), (.0090, .008, .0095), 'steel', .002, 2) for y in (-.030, .045)], *glasses(-.045, .060, .031, .0120, .0175)], muzzle=(0, 0), left=None)
def foregrip(): return dict(body=[box((0, 0, -.004), (.0110, .022, .0050), 'gun', .002, 2), loft([(0, 0, .0130, .0150), (-.030, 0, .0115, .0135), (-.070, 0, .0135, .0155), (-.082, 0, .0120, .0135)], 'poly', 18, 2.6)], muzzle=(0, 0), left=None)
def shell(): return dict(body=[bar(.0048, -.009, .009, 0, 'brass', 10), bar(.0053, -.0095, -.0075, 0, 'brass', 10)], muzzle=(0, 0), left=None)
def cartridge(): return dict(body=[bar(.0098, -.018, .024, 0, 'shellred', 12), bar(.0102, -.026, -.016, 0, 'brass', 12)], muzzle=(0, 0), left=None)
def dart(): return dict(body=[bar(.0060, -.03, .03, 0, 'orange', 8), bar(.0012, .03, .055, 0, 'bright', 5), *[box((0, -.045, 0), (.012, .016, .0012), 'orange', 0, 1, ('Y', a)) for a in (0, 1.05, 2.1)]], muzzle=(0, 0), left=None)
ALL = {f.__name__: f for f in (pistol, shotgun, rifle, tranq, bat, machete, sandpiper, shrike, kestrel, albatross, cassowary, thunderclap, seafog, suppressor, reflex, scope, foregrip, shell, cartridge, dart)}
LOOSE = ('shell', 'cartridge', 'dart', 'suppressor', 'reflex', 'scope', 'foregrip')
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
        reset(); A = f(); parts = {k: join(A[k], k) for k in ('body', 'sight', 'slide', 'mag') if k in A}; whole = join([copy(o) for o in parts.values()], 'low'); T = BVHTree.FromPolygons([v.co.copy() for v in whole.data.vertices], [tuple(p.vertices) for p in whole.data.polygons]); memo = {}
        def ao(p, nn):
            k = (round(p.x, 3), round(p.y, 3), round(p.z, 3), round(nn.x, 1), round(nn.y, 1), round(nn.z, 1)); r = memo.get(k)
            if r is None: hs = [T.ray_cast(p + nn * .0012, d if d.dot(nn) > 0 else -d, .06)[0] is None for d in RAYS]; r = memo[k] = sum(hs) / len(hs)
            return r
        rec = {k: pack(corners(thin(o, dict(body=5200, sight=900, slide=1500, mag=900)[k])), ao, blob) for k, o in parts.items()}
        if n not in LOOSE: rec['low'] = pack(corners(thin(whole, 700)), ao, blob)
        idx['gun/' + n] = rec; print(n, {k: v['t'] // 3 for k, v in rec.items()}, 'muzzle', A['muzzle'], 'port', A.get('port'), 'left', A['left'], flush=True)
    A = os.path.join(HERE, '../../public/assets'); open(os.path.join(A, 'guns.bin'), 'wb').write(gzip.compress(bytes(blob), 9, mtime=0)); json.dump(idx, open(os.path.join(A, 'guns.json'), 'w'), separators=(',', ':')); print(os.path.getsize(os.path.join(A, 'guns.bin')) // 1024, 'KB')
def look(out):
    reset(); x = 0
    for n, (dx, dz) in (dict(sandpiper=(-.1, .30), shrike=(.42, .30), kestrel=(-.1, .10), albatross=(-.1, -.12), cassowary=(-.1, -.36), suppressor=(.78, .32), reflex=(.75, .16), scope=(.95, .16), foregrip=(.85, .02)) if sys.argv[3:] else dict(rifle=(0, .30), shotgun=(0, .10), tranq=(0, -.12), pistol=(.62, .30), bat=(.62, -.28), machete=(.86, -.24))).items():
        A = ALL[n]()
        for k in ('body', 'sight', 'slide', 'mag'):
            for o in A.get(k, []): o.location = (0, dx + o.location.y, dz)
    for n, (c, s) in kit.MATS.items(): m = bpy.data.materials[n]; m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = m.diffuse_color; b.inputs['Metallic'].default_value = 1. if s in (7, 13) else 0; b.inputs['Roughness'].default_value = {7: .15, 13: .32, 8: .5, 11: .4}.get(s, .5)
    S = bpy.context.scene; W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.55, .6, .68, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .9; L = bpy.data.lights.new('l', 'AREA'); L.energy = 40; L.size = 1; l = bpy.data.objects.new('l', L); l.location = (1.6, .8, 1.6); l.rotation_euler = (Vector((0, .3, 0)) - l.location).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(l)
    S.render.engine = 'CYCLES'; S.cycles.samples = 16; S.cycles.use_denoising = True; S.render.resolution_x, S.render.resolution_y = 1400, 900; S.render.threads_mode = 'FIXED'; S.render.threads = 4; S.view_settings.view_transform = 'AgX'; cam = bpy.data.cameras.new('c'); c = bpy.data.objects.new('c', cam); S.collection.objects.link(c); S.camera = c; cam.lens = 50; c.location = (1.75, .55, .25); c.rotation_euler = (Vector((0, .27, .06)) - c.location).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = out; bpy.ops.render.render(write_still=True)
look(sys.argv[2]) if sys.argv[1:2] == ['look'] else bake()
