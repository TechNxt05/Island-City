"""The eight people the player can be, each with every outfit, one small file per look in public/assets/cast.
Bodies and faces: MakeHuman base mesh and targets (CC0). Fitting and clothes: wear.py. Moves come from people.bin.
Usage: python tools/people/heroes.py <makehuman data folder> <animation library .glb> <work folder> [person or person/outfit ...]"""
import gzip, json, os, struct, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import body, wear, shape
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
    s.strands(n, col, lambda P, n_, t, RC: tang(np.stack([np.cos(RC[:, 0] * 40 + t * 9), np.sin(RC[:, 1] * 37 + t * 9), np.cos(RC[:, 2] * 43 + t * 5)], 1), n_) + n_ * (.35 - .9 * t), .030, .017, thick * .97, steps=4, lift=.15, curl=.9)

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
    s.trousers(-2.9, 1.7, (.62, .30, .22) if s.female else (.10, .38, .48), CLOTH, 2, .016, .028); s.shoes((.75, .72, .65), WHITE, -7.45, CLOTH); s.wear(s.torso(.9 if s.female else .45, .42, 'crew'), .010, (.88, .86, .80), CLOTH, 1, 7, .006); wear.glasses(s)
WEAR = {'casual': (wear.casual, wear.weekend), 'layers': (wear.layers, blouse), 'suit': (wear.suit, wear.executive), 'gala': (gala, wear.evening), 'sport': (sport, sport), 'punk': (wear.punk, wear.street), 'beach': (shore, shore), 'explorer': (wear.explorer, wear.explorer), 'builder': (wear.builder, wear.builder), 'commando': (wear.commando, wear.commando)}

# ---- who they are: build, face, colours and hair
def H(n, col, *a, **k): return lambda s: REAL[n](s, col, *a, **k)
PEOPLE = {
 'leo': dict(sex='men', race=R(.85, .15), age=.05, muscle=.15, weight=0, tone=(.80, .58, .45), iris=(.20, .34, .40), col=BROWN, hair=H('short', BROWN), stubble=2, face={'chin/chin-width-incr': .35, 'chin/chin-prominent-incr': .3, 'nose/nose-hump-incr': .2, 'nose/nose-scale-horiz-decr': .2, 'eyebrows/eyebrows-trans-down': .3, 'cheek/*-cheek-bones-incr': .3, 'mouth/mouth-scale-horiz-incr': .15}),
 'marcus': dict(sex='men', race=R(.05, 0, .95), age=.12, muscle=.55, weight=.15, tone=(.27, .155, .10), iris=(.10, .06, .04), col=JET, hair=H('buzz', JET), beard=.006, stubble=0, face={'head/head-square': .35, 'chin/chin-width-incr': .4, 'mouth/mouth-lowerlip-volume-incr': .25, 'nose/nose-scale-vert-incr': .2, 'cheek/*-cheek-bones-incr': .35, 'eyebrows/eyebrows-angle-down': .2}),
 'kenji': dict(sex='men', race=R(.05, .95), age=.0, muscle=0, weight=-.15, tone=(.79, .60, .46), iris=(.11, .07, .05), col=JET, hair=H('swept', JET, .024, 170), stubble=0, face={'head/head-oval': .3, 'chin/chin-triangle': .3, 'nose/nose-scale-depth-incr': .3, 'cheek/*-cheek-bones-incr': .45, 'cheek/*-cheek-volume-decr': .3, 'eyebrows/eyebrows-angle-up': .25}),
 'diego': dict(sex='men', race=R(.55, .3, .15), age=.3, muscle=.3, weight=.2, tone=(.58, .39, .27), iris=(.16, .09, .05), col=DARK, hair=lambda s: coils(s, DARK, .024, 380), beard=.009, stubble=2, face={'head/head-rectangular': .3, 'nose/nose-hump-incr': .45, 'nose/nose-scale-horiz-incr': .2, 'chin/chin-height-incr': .2, 'eyebrows/eyebrows-trans-down': .25, 'mouth/mouth-laugh-lines-in': .3}),
 'elena': dict(sex='women', race=R(1), age=.0, muscle=.05, weight=-.1, tone=(.86, .655, .54), iris=(.20, .36, .46), col=BLOND, hair=H('long', BLOND, .33, 135, .2, .06), tail=.32, stubble=1, face={'head/head-oval': .3, 'nose/nose-point-up': .25, 'nose/nose-scale-horiz-decr': .3, 'cheek/*-cheek-bones-incr': .4, 'mouth/mouth-upperlip-volume-incr': .25, 'chin/chin-width-decr': .2, 'eyebrows/eyebrows-angle-up': .2}),
 'zara': dict(sex='women', race=R(.1, 0, .9), age=.0, muscle=.15, weight=0, tone=(.33, .19, .125), iris=(.12, .07, .04), col=JET, hair=lambda s: coils(s, JET, .058, 620), tail=.1, stubble=1, face={'cheek/*-cheek-bones-incr': .5, 'head/head-invertedtriangular': .25, 'nose/nose-scale-horiz-decr': .2, 'mouth/mouth-lowerlip-volume-incr': .2, 'eyes/*-eye-scale-incr': .2, 'chin/chin-prominent-incr': .2}),
 'mei': dict(sex='women', race=R(.05, .95), age=.0, muscle=0, weight=-.2, tone=(.86, .67, .54), iris=(.10, .06, .045), col=JET, hair=H('long', JET, .105, 130, -.05, .0), tail=.13, stubble=1, face={'head/head-round': .25, 'chin/chin-triangle': .35, 'nose/nose-scale-depth-incr': .2, 'nose/nose-point-up': .15, 'eyes/*-eye-scale-incr': .15, 'mouth/mouth-cupidsbow-incr': .3}),
 'priya': dict(sex='women', race=R(.6, .2, .2), age=.08, muscle=0, weight=.12, tone=(.50, .325, .22), iris=(.13, .075, .045), col=DARK, hair=H('bun', DARK, True), tail=.3, stubble=1, face={'nose/nose-hump-incr': .25, 'nose/nose-scale-vert-incr': .15, 'eyes/*-eye-scale-incr': .3, 'eyebrows/eyebrows-trans-down': .15, 'mouth/mouth-lowerlip-volume-incr': .3, 'cheek/*-cheek-volume-incr': .15, 'head/head-oval': .25}),
}
def dressed(h, who, look, bones):
    p = PEOPLE[who]; sex = p['sex']; g = 'male' if sex == 'men' else 'female'; J, k = bones[sex]; V = h.features(h.shape(g, p['race'], p['age'], p['muscle'], p['weight']), p['face']); V0 = h.shape(g, R(.4, .3, .3)); size = np.ptp(h.joints(V0)[[5, 16], 1]) / np.ptp(h.joints(V)[[5, 16], 1])
    s = wear.Tailor(h, V, k * size, J, sum(map(ord, who)), sex == 'women'); s.mine = True; WEAR[look][sex == 'women'](s); s.mine = False
    if s.hat is not None or getattr(s, 'hatline', None) is not None:
        REAL['under'](s, p['col'], s.hatline)
        if p.get('tail', 0) > .2: locks_below(s, p['col'], p['tail'], s.hatline)
    else: p['hair'](s)
    if p.get('beard'): s.beard(np.array(p['col']) * .9, p['beard'])
    return s, s.finish(tone=p['tone'], iris=p['iris'], face=p['stubble'])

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
