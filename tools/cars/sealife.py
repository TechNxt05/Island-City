"""Sea creatures, coral and kelp.   python sealife.py   writes public/assets/sealife.json + sealife.bin
Skin patterns and swimming are added by the shader in src/world/swim.ts, so bodies are plain here. They face +Y."""
import sys, json, gzip
import craft; sys.modules['craft'] = craft
from kit import *
from car import ins, _ins
from export import corners, shade_corners, pack, thin
from craft import loft, at, turn, spin_y, foil, groove, pair, outline
SX, UZ = (1, 0, 0), (0, 0, 1)
def eyes(x, y, z, r, white=False): return [q for s in (1, -1) for q in ([ball((s * x, y, z), (r * .5, r, r), 'gel' if white else 'black', 12)] + ([ball((s * (x + r * .32), y + r * .1, z), (r * .3, r * .62, r * .62), 'black', 10)] if white else []))]
def shark():
    B = loft([(2.15, .06, .03, .02), (2.02, .06, .13, .07), (1.75, .04, .235, .15), (1.35, .01, .32, .25), (.8, 0, .385, .345), (.2, 0, .40, .38), (-.5, .02, .33, .33), (-1.1, .05, .20, .21), (-1.6, .08, .105, .11), (-1.95, .10, .075, .06), (-2.1, .10, .03, .03)], 'white', 34, 2.1); S0 = copy(B, 's')
    boolean(B, prism([(-.24, 1.52), (-.17, 1.72), (0, 1.80), (.17, 1.72), (.24, 1.52), (.20, 1.50), (.14, 1.66), (0, 1.73), (-.14, 1.66), (-.20, 1.50)], 'z', -1, .0, 'black'), 'DIFFERENCE'); groove(B, S0, [q for s in (1, -1) for i in range(5) for q in [prism([(1.12 - i * .085, -.16), (1.13 - i * .085, -.16), (1.10 - i * .085, .15), (1.09 - i * .085, .15)], 'x', *((.05, 1) if s > 0 else (-1, -.05)), 'gap')]], .015)
    P = [B, *eyes(.225, 1.62, .085, .028), foil([((0, .62, .28), .74, .10, SX), ((0, .20, .62), .46, .09, SX), ((0, -.12, .92), .16, .08, SX)], 'white', 9), foil([((0, -1.12, .22), .20, .09, SX), ((0, -1.24, .36), .08, .08, SX)], 'white', 6), foil([((0, -1.05, -.10), .22, .09, SX), ((0, -1.20, -.25), .08, .08, SX)], 'white', 6)]
    P += [foil([((0, -1.76, .12), .34, .12, SX), ((0, -2.18, .52), .28, .10, SX), ((0, -2.62, .98), .10, .08, SX)], 'white', 9), foil([((0, -1.78, .06), .32, .12, SX), ((0, -2.05, -.24), .20, .10, SX), ((0, -2.26, -.46), .07, .08, SX)], 'white', 9)]
    P += pair(lambda s: [foil([((s * .28, .74, -.16), .62, .11, UZ), ((s * .75, .40, -.32), .42, .09, UZ), ((s * 1.18, -.04, -.44), .12, .07, UZ)], 'white', 9), foil([((s * .14, -.62, -.16), .30, .10, UZ), ((s * .36, -.84, -.26), .10, .08, UZ)], 'white', 6)])
    for i in range(9): a = (i - 4) * .30; P.append(spin(.016, .045, (.205 * math.sin(a), 1.545 + .20 * math.cos(a), -.075 - .03 * math.cos(a)), 'gel'))
    return P, 4200
def spin(r, h, c, m): return at(turn(lathe([(0, 0), (r, 0), (0, h)], 5, m), 'Y', math.pi / 2), *c)
def dolphin():
    B = loft([(1.28, -.03, .02, .018), (1.22, -.03, .048, .032), (1.02, -.02, .062, .045), (.94, .0, .10, .09), (.80, .03, .155, .165), (.55, .03, .205, .215), (.15, .02, .235, .245), (-.25, .02, .20, .215), (-.7, .03, .115, .135), (-1.02, .04, .05, .07), (-1.2, .04, .03, .025)], 'white', 30, 2.1); S0 = copy(B, 's')
    groove(B, S0, [ribbon([(1.27, -.045), (1.0, -.035), (.86, -.045), (.78, -.02)], 'x', -1, 1, .010)], .010); P = [B, *eyes(.158, .74, .02, .019), foil([((0, .10, .22), .36, .10, SX), ((0, -.10, .37), .22, .09, SX), ((0, -.27, .47), .05, .08, SX)], 'white', 9)]
    P += pair(lambda s: [foil([((s * .16, .46, -.10), .22, .13, UZ), ((s * .32, .32, -.21), .15, .11, UZ), ((s * .43, .16, -.28), .05, .09, UZ)], 'white', 8), foil([((0, -1.06, .04), .26, .12, UZ), ((s * .20, -1.16, .04), .17, .10, UZ), ((s * .36, -1.34, .04), .05, .08, UZ)], 'white', 8)]); return P, 2600
def whale():
    B = loft([(6.4, -.10, .10, .08), (6.2, -.10, .55, .34), (5.6, -.10, .98, .66), (4.6, -.08, 1.28, 1.05), (3.2, 0, 1.48, 1.42), (1.6, .04, 1.55, 1.56), (0, .06, 1.42, 1.42), (-1.8, .10, 1.02, 1.05), (-3.6, .16, .56, .66), (-5.0, .20, .28, .38), (-6.0, .22, .14, .15), (-6.3, .22, .06, .06)], 'white', 44, 2.15); S0 = copy(B, 's')
    groove(B, S0, [ribbon([(6.5, .02), (5.6, .06), (4.4, .02), (3.5, -.10), (3.05, -.42)], 'x', -3, 3, .05)] + [ribbon([(6.3 - abs(x) * .6, x), (1.4 - abs(x) * .4, x * 1.5)], 'z', -3, -.35, .035) if False else prism([(x - .018, 5.9 - abs(x) * .5), (x + .018, 5.9 - abs(x) * .5), (x * 1.35 + .018, .9), (x * 1.35 - .018, .9)], 'z', -3, -.35, 'gap') for x in np.linspace(-.84, .84, 13)], .045)
    P = [B, *eyes(1.20, 3.55, -.12, .055), foil([((0, -1.35, .98), 1.1, .16, SX), ((0, -1.75, 1.36), .55, .14, SX), ((0, -2.1, 1.48), .12, .12, SX)], 'white', 9), box((0, 3.75, 1.44), (.16, .30, .07), 'white', .06, 3), box((.05, 3.75, 1.50), (.02, .13, .03), 'gap', .01, 1), box((-.05, 3.75, 1.50), (.02, .13, .03), 'gap', .01, 1)]
    P += pair(lambda s: [foil([((s * 1.18, 3.0, -.62), 1.05, .15, UZ), ((s * 2.2, 2.35, -1.05), 1.0, .12, UZ), ((s * 3.4, 1.35, -1.45), .80, .11, UZ), ((s * 4.35, .35, -1.70), .26, .09, UZ)], 'white', 10), foil([((0, -5.35, .22), 1.25, .14, UZ), ((s * .9, -5.75, .24), .98, .11, UZ), ((s * 1.75, -6.35, .28), .52, .09, UZ), ((s * 2.25, -6.95, .32), .12, .08, UZ)], 'white', 10), *[ball((s * (.30 + .10 * (i % 3)), 6.0 - i * .27, .26 + i * .055), (.045, .05, .04), 'white', 7) for i in range(7)], *[ball((s * (1.22 + i * .32), 3.02 - i * .24 - i * i * .02, -.62 - i * .13), (.05, .06, .045), 'white', 6) for i in range(8)]]); return P, 5600
def ray():
    def wing(s): return foil([((0, 1.05, 0), 1.95, .20, UZ), ((s * .45, .92, 0), 1.72, .15, UZ), ((s * 1.05, .50, 0), 1.18, .11, UZ), ((s * 1.65, -.02, 0), .62, .09, UZ), ((s * 2.15, -.48, 0), .12, .08, UZ)], 'white', 11)
    P = [*pair(lambda s: [wing(s)]), loft([(1.05, .0, .30, .06), (.6, .02, .40, .17), (-.2, .02, .30, .16), (-.9, .01, .10, .07), (-1.05, .01, .05, .04)], 'white', 22, 2.2), tube([(0, -.95, .01), (0, -1.8, .0), (0, -2.7, -.03)], .018, 'white', 6), box((0, 1.05, -.02), (.24, .02, .045), 'gap', .015, 2), *eyes(.40, .82, .03, .03)]
    P += pair(lambda s: [foil([((s * .33, 1.42, -.02), .42, .18, UZ), ((s * .24, 1.46, -.05), .40, .16, UZ)], 'white', 6)]); return P, 1500
def reef():
    B = loft([(.17, .0, .006, .010), (.155, .0, .012, .026), (.12, .003, .021, .058), (.06, .004, .027, .088), (0, .003, .025, .090), (-.06, .002, .017, .062), (-.105, .001, .008, .026), (-.125, .001, .006, .022)], 'white', 18, 2)
    P = [B, *eyes(.0215, .115, .020, .0105, True), foil([((0, .06, .078), .15, .05, SX), ((0, -.01, .125), .10, .05, SX), ((0, -.07, .13), .035, .05, SX)], 'white', 6), foil([((0, .00, -.074), .10, .05, SX), ((0, -.045, -.118), .06, .05, SX), ((0, -.09, -.12), .02, .05, SX)], 'white', 6), foil([((0, -.115, -.022), .05, .08, SX), ((0, -.115, .022), .05, .08, SX)], 'white', 5), foil([((0, -.118, .0), .06, .06, SX), ((0, -.135, .055), .06, .05, SX)], 'white', 5), foil([((0, -.118, .0), .06, .06, SX), ((0, -.135, -.055), .06, .05, SX)], 'white', 5)]
    P += pair(lambda s: [foil([((s * .022, .055, -.01), .045, .06, (0, .2, 1)), ((s * .058, .02, -.028), .03, .06, (0, .2, 1))], 'white', 5)]); return P, 520
def silver():
    B = loft([(.40, 0, .006, .008), (.37, 0, .022, .026), (.28, 0, .044, .062), (.14, 0, .054, .084), (-.02, 0, .048, .076), (-.18, 0, .028, .044), (-.30, 0, .012, .018), (-.35, 0, .009, .012)], 'white', 18, 2)
    P = [B, *eyes(.0305, .31, .012, .013, True), foil([((0, .12, .078), .12, .07, SX), ((0, .02, .14), .03, .06, SX)], 'white', 5), foil([((0, -.06, .062), .08, .07, SX), ((0, -.13, .11), .02, .06, SX)], 'white', 5), foil([((0, -.05, -.062), .08, .07, SX), ((0, -.12, -.105), .02, .06, SX)], 'white', 5), foil([((0, -.33, 0), .07, .10, SX), ((0, -.43, .12), .02, .08, SX)], 'white', 5), foil([((0, -.33, 0), .07, .10, SX), ((0, -.43, -.12), .02, .08, SX)], 'white', 5)]
    P += pair(lambda s: [foil([((s * .045, .22, -.012), .05, .07, UZ), ((s * .10, .14, -.04), .015, .06, UZ)], 'white', 5)]); return P, 480
def coral():
    rng = np.random.default_rng(5); P = [ball((0, 0, .02), (.22, .22, .08), 'white', 10)]
    def grow(p, d, r, n):
        q = p + d * (.26 if n > 2 else .20); P.append(tube([tuple(p), tuple((p + q) / 2 + rng.normal(0, .012, 3)), tuple(q)], r, 'white', 6)); P.append(ball(tuple(q), (r * 1.08,) * 3, 'white', 6))
        if n > 1:
            for _ in range(2 + (rng.random() < .35)): e = d + rng.normal(0, .55, 3); e[2] = abs(e[2]) + .25; grow(q, e / np.linalg.norm(e), r * .78, n - 1)
    for i in range(4): a = i * 1.6; d = np.array([math.cos(a) * .7, math.sin(a) * .7, .75]); grow(np.array([math.cos(a) * .08, math.sin(a) * .08, .04]), d / np.linalg.norm(d), .045, 4)
    return P, 900
def brain():
    V, F = rounded_box(.5, .5, .34, .3, (20, 20, 14)); V = np.array(V); n = np.sin(V[:, 0] * 22 + np.sin(V[:, 1] * 15) * 1.8) * np.sin(V[:, 1] * 19 + np.cos(V[:, 0] * 13) * 1.7); V *= (1 + .035 * n)[:, None]; return [at(obj('brain', V, F, 'white'), 0, 0, .18)], 700
def kelp():
    P = []
    for j in range(3):
        x, y, h = math.cos(j * 2.1) * .14, math.sin(j * 2.1) * .14, 3.4 - j * .5; P.append(tube([(x, y, 0), (x * 1.5, y * 1.5, h * .5), (x * 1.2, y * 1.6, h)], .014, 'white', 5))
        for i in range(9): z = h * (.12 + i * .10); a = i * 2.4 + j; P.append(foil([((x * 1.4, y * 1.4 + .05, z), .10, .08, UZ), ((x * 1.4 + math.cos(a) * .30, y * 1.4 + math.sin(a) * .30 + .07, z + .16), .13, .06, UZ), ((x * 1.4 + math.cos(a) * .62, y * 1.4 + math.sin(a) * .62 + .01, z + .20), .02, .05, UZ)], 'white', 4))
    return P, 700
ALL = dict(shark=shark, dolphin=dolphin, whale=whale, ray=ray, reef=reef, silver=silver, coral=coral, brain=brain, kelp=kelp)
if __name__ == '__main__':
    blob, idx = bytearray(), {}
    for n, f in ALL.items():
        reset(); _ins.clear(); FAILED.clear(); P, want = f(); C = corners(thin(join(P, n), want), None); idx['sea/' + n] = {'body': pack(C, shade_corners([C]) if n in ('coral', 'brain', 'whale', 'shark') else (lambda p, q: 1), blob)}; print(n, idx['sea/' + n]['body']['t'] // 3, FAILED or '', flush=True)
    A = craft.os.path.join(craft.HERE, '../../public/assets'); json.dump(idx, open(A + '/sealife.json', 'w'), separators=(',', ':')); z = gzip.compress(bytes(blob), 9, mtime=0); open(A + '/sealife.bin', 'wb').write(z); print(len(z) // 1024, 'KB')
