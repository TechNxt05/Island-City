"""An estate based on the saloon, and a 1960s-style classic with chrome bumpers and tail fins."""
from car import *
def bumper(c, w, z, h, end, m='chrome'):
    """Chrome bar that follows the nose (end=1) or tail (end=-1)."""
    f = c.front if end > 0 else c.rear; xs = np.linspace(-w, w, 21); V = []; lim = f(0, z); n = len(xs); sec = [(.0, -h), (.05, -h * .75), (.066, 0), (.05, h * .75), (0, h), (-.05, 0)]
    for x in xs:
        y = f(x, z); y = max(y, lim - .5) if end > 0 else min(y, lim + .5)
        for d, q in sec: V.append((x, y + end * (d + .012), z + q))
    k = len(sec); return fix(obj('bumper', V, [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for i in range(n - 1) for j in range(k)] + [list(range(k)), list(range((n - 1) * k, n * k))], m))
def rails(c):
    P = []
    for s in (1, -1): zs = [(y, c.top(.52, y)) for y in np.linspace(.0, -1.75, 9)]; P += [tube([(s * .56, y, z + .045) for y, z in zs], .013, 'chrome', 8)] + [box((s * .56, y, z + .02), (.012, .04, .028), 'chrome', .008, 2) for y, z in (zs[0], zs[4], zs[-1])]
    return P
EST = dict(SAL, name='CORVAN E', ZT=1.478, ry=[(0, -2.32), (.3, -2.25), (.6, -2.15), (.88, -2.01), (1, -1.84)], crown=(.040, .032, -.60, 1.25), glass=(.985, 1.362, .275, .30, .13), panes=[-.235, -1.20], rw=(.60, 1.08, .52, 1.352), rw_y=-1.85, boot=False, fuel=(-1.59, .865),
    top=[(-2.36, .985), (-2.2, 1.01), (-1.8, 1.022), (-1.3, 1.015), (0, .975), (.9, .955), (1.4, .930), (1.9, .868), (2.2, .800), (2.36, .735)], shuts=[('L', 'rear', [(-.70, 1.1), (-.68, .56), (.68, .56), (.70, 1.1)], False)], antenna=(-1.5, 0), extra=rails,
    cavity=[(-.755, .985), (.755, .985), (.735, .3), (.725, -.98), (.60, -1.06), (.60, -2.0), (-.60, -2.0), (-.60, -1.06), (-.725, -.98), (-.735, .3)])
def chromes(c):
    S = c.S; P = [bumper(c, .86, .44, .062, 1), bumper(c, .86, .47, .062, -1)]
    for s in (1, -1): P += [box((s * .36, c.front(s * .36, .47) + .075, .47), (.035, .04, .095), 'chrome', .025, 3), box((s * .36, c.rear(s * .36, .50) - .075, .50), (.035, .04, .095), 'chrome', .025, 3)]
    y = 2.02; return P + [box((0, y, c.top(0, y) + .02), (.012, .09, .018), 'chrome', .008, 2)]
CLASSIC = dict(name='MARLOWE', half=.92, y0=-2.52, y1=2.40, round=.10, WB_F=1.40, WB_R=-1.36, TYRE=.355, TW=.195, TRACK=.775, arch=.392, arch_in=.60,
    top=[(-2.52, .90), (-2.3, .945), (-1.8, .965), (-1.2, .965), (-.4, .945), (.5, .945), (1.1, .955), (1.6, .935), (2.1, .875), (2.40, .80)], bot=[(-2.52, .42), (-2.2, .28), (-1.5, .22), (1.5, .21), (2.1, .235), (2.40, .32)],
    sec=[(0, .92), (.1, .96), (.3, .99), (.5, 1.0), (.66, .985), (.70, .972), (.84, .965), (1, .92)], plan=[(-2.52, .84), (-2.0, .93), (-1.3, .985), (-.4, 1), (.6, 1), (1.4, .985), (2.0, .94), (2.40, .83)],
    nose=(1.3, .10, .02, .22), tail=(-1.5, .10, .16, .02), fender=.045, bonnet_lift=.03, side_drop=(.02, .02), flare=(.012, .40, .07),
    Z0=.80, ZT=1.462, ground=.16, fy=[(0, 1.00), (.23, .84), (.6, .58), (.86, .40), (1, .24)], ry=[(0, -1.72), (.28, -1.56), (.6, -1.34), (.85, -1.12), (1, -.90)], gw=[(0, .775), (.2, .77), (.5, .715), (.8, .645), (1, .59)], wrap=(.20, .20), crown=(.075, .045, -.30, .95),
    glass=(.975, 1.345, .26, .26, .08), panes=[-.30], belt='chrome', ws=(.62, .955, .52, 1.365), rw=(.56, 1.01, .47, 1.345), ws_y=.20, rw_y=-.92, doors='four', door=(.82, 1.03, .30), bonnet=[(-.62, 1.05), (-.63, 1.4), (-.56, 1.9), (-.42, 2.16), (0, 2.20)], boot=True, fuel=(-1.62, .80),
    cuts=[cut('front', [(-.42, .72), (.42, .72), (.46, .64), (.40, .545), (-.40, .545), (-.46, .64)], r=.03, depth=.05, frame=('chrome', .024), bars=('v', .030, .010, 'chrome')), *[cut('front', circ(.635, .665, .105), both=True, r=0, depth=.045, wall='chrome', floor='lampin', lens=True, frame=('chrome', .022))],
          cut('front', circ(.62, .515, .036), both=True, r=0, depth=.012, wall='chrome', floor='amber'), *[cut('rear', circ(.66, z, .054), both=True, r=0, depth=.02, wall='chrome', floor='tail') for z in (.79, .655)], cut('rear', [(-.36, .735), (.36, .735), (.33, .60), (-.33, .60)], r=.03, depth=.02, wall='paint', floor='paint')],
    skins=[patch('side', band([(2.05, .705), (1.0, .715), (-.6, .725), (-2.15, .735)], .020), 'chrome', d0=-.006, d1=.012), patch('side', band([(.92, .245), (-.90, .245)], .035), 'chrome', d0=-.004, d1=.006)],
    beams=[(.635, .665, .060)], extra=chromes, mirror=(.955, .70, 1.03, .72), mirror_mat='chrome', handles=([-.14, -1.02], .83), wiper=(.90, .955, .55), antenna=None, plates=(None, .672), badge=.80, script=.835, pipes=[(.50, -2.40, .32, .026, 0)],
    cavity=[(-.735, .96), (.735, .96), (.72, .34), (.71, -1.15), (.60, -1.36), (-.60, -1.36), (-.71, -1.15), (-.72, .34)], cabin=dict(dy=.10, dz=.0, rear=True, w=.96, floor=.36, squash=.94, seat='red', seat2='white'), wheel=dict(n=8, pair=0, rim=.62, w=(.02, .014, .02), face='chrome', cover='chrome'))
MORE = {'estate': EST, 'classic': CLASSIC}
