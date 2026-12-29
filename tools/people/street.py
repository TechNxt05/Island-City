"""The people of the streets: who they are and what they wear. Same faces, hair and tailoring as heroes.py with fewer locks and points.
BASE goes into people.bin, which the title waits for. MORE is fetched one file each once the game runs."""
import numpy as np
import wear
from wear import WHITE
from heroes import R, BROWN, BLOND, DARK, JET, GOLD, figure, crop_, slick, tousled, flow, pony, knot, braid, coils, sport, blouse, shore, gown, evening_shirt, neckband, boots, earrings, lines, REAL
from shape import *
GREY, AUBURN, SAND = (.40, .39, .38), (.22, .075, .035), (.32, .20, .10)
def polo(s): s.trousers(col=(.40, .33, .24), kind=CLOTH, loose=.009, hem=.014, hi=1.5); s.shoes((.24, .13, .07), (.08, .06, .05), slot=0); s.belt(); wear.tee(s, (.12, .30, .34), 1.2, .55, .009, kind=KNIT); neckband(s, (.12, .30, .34), KNIT, 1)
def hoodie(s): s.trousers(col=(.07, .07, .08), kind=CLOTH, loose=.012, hem=.010, hi=1.75 if s.female else 1.5); s.shoes((.80, .78, .75), WHITE); s.wear(s.torso(.5, 2.0, 'crew'), .020, (.36, .16, .30), KNIT, 1, 9, .009); s.wear(np.minimum(np.minimum((.5 - s.arm) * 6, .72 - s.suit.C[:, 1]), s.suit.C[:, 1] - .42), .013, (.28, .12, .23), KNIT, 1, 6, .008)
def cardigan(s): s.trousers(col=(.20, .19, .18), kind=WOOL, loose=.012, hem=.018, hi=1.5, slot=4); s.shoes((.12, .07, .045), (.04, .03, .03), slot=0); evening_shirt(s, (.74, .78, .84), 1.2, 1.9); wear.jacket(s, (.26, .20, .13), .5, 2.0, 5.4, .36, .018, KNIT, slot=1, lapel=False, sleeve=1.9); wear.buttons(s, 1.0, 2.0, 3, (.10, .07, .05))
def waistcoat(s): s.trousers(col=(.075, .08, .10), kind=WOOL, loose=.008, hem=.014, slot=4); s.shoes((.10, .05, .03), (.03, .02, .02), slot=0); evening_shirt(s, (.80, .72, .70), 1.2, 1.1); wear.tie(s, (.10, .14, .28)); wear.jacket(s, (.075, .08, .10), .9, 2.0, 5.4, .42, .016, WOOL, slot=4, lapel=False, sleeve=-.02); wear.buttons(s, 1.4, 2.4, 3, (.04, .04, .05))
def denim(s): s.trousers(col=(.055, .055, .065), loose=.005, hem=.006, hi=1.75); boots(s, (.16, .085, .045), -6.2); s.belt(1.62); wear.tee(s, (.78, .74, .68), 1.4, .05, .006, slot=0); wear.jacket(s, (.13, .21, .33), 1.0, 1.6, 5.5, .50, .015, DENIM, slot=1, sleeve=1.85)
def sundress(s): s.shoes((.42, .24, .12), (.20, .12, .07), -7.45, slot=0); gown(s, (.52, .28, .10), CLOTH, -3.3, .15); lines(s, GOLD, lambda C: np.interp(C[:, 2], [-.4, 0, .9], [5.95, 5.84, 5.30]), .018, .003)
def smart(s):
    s.shoes((.05, .035, .04), (.03, .02, .02), -7.72, slot=0); s.wear(s.torso(1.4, 1.9, 'crew', (4.9, 1.2)), .006, (.62, .66, .74), SATIN, 1, 7, .005); C = s.suit.C; from heroes import skirt; s.cover(s.legs(-3.0, 1.7)); skirt(s, (.07, .07, .085), WOOL, -3.1, .004, slot=4, top=1.72); s.wear(s.legs(1.45, 1.78), .012, (.05, .05, .06), WOOL, 4, 6, .005); earrings(s, GOLD, .06)
def P(race, tone, col, hair, age=0, muscle=0, weight=0, iris=(.12, .07, .04), beard=0, stubble=0, tail=0, seed=0): return dict(race=race, tone=tone, col=col, hair=hair, age=age, muscle=muscle, weight=weight, iris=iris, beard=beard, stubble=stubble, tail=tail, seed=seed)
crop = lambda c, v=.020: lambda s: crop_(s, c, .3, v)
back = lambda c, v=.018: lambda s: slick(s, c, v)
mess = lambda c, v=.024: lambda s: tousled(s, c, v)
fall = lambda c, end=4.8, part=.12, wave=.10, vol=.016: lambda s: flow(s, c, end, part, wave, vol)
curl = lambda c, v, n: lambda s: coils(s, c, v, n)
BASE = {
 'men/Casual': (wear.casual, P(R(.6, .4), (.80, .59, .46), DARK, crop(DARK), 0, .05, -.05, stubble=2, seed=1)), 'men/Casual2': (wear.layers, P(R(1), (.85, .64, .52), SAND, mess(SAND), .1, .1, 0, (.20, .33, .40), .005, 2, seed=2)),
 'men/Suit': (wear.suit, P(R(.2, 0, .8), (.38, .24, .16), JET, lambda s: REAL['buzz'](s, JET), .1, .25, 0, beard=.004, stubble=2, seed=3)), 'men/Punk': (wear.punk, P(R(.9, .1), (.83, .62, .50), DARK, lambda s: REAL['mohawk'](s, (.42, .07, .05), DARK), 0, 0, -.3, (.25, .35, .28), 0, 2, seed=4)),
 'men/Beach': (wear.beach, P(R(.5, .2, .3), (.62, .42, .30), BROWN, mess(BROWN, .03), 0, .6, -.05, stubble=2, seed=5)), 'men/Adventurer': (wear.explorer, P(R(1), (.82, .60, .48), AUBURN, crop(AUBURN, .016), .2, .3, .1, (.18, .30, .20), .009, 2, seed=6)),
 'men/Worker': (wear.builder, P(R(.2, 0, .8), (.42, .27, .18), JET, lambda s: REAL['buzz'](s, JET), .2, .4, .2, beard=.006, stubble=2, seed=7)), 'men/Swat': (wear.swat, P(R(1), (.80, .60, .48), DARK, lambda s: None, 0, .5, .1, seed=8)), 'men/Police': (wear.police, P(R(.6, .1, .3), (.72, .52, .39), DARK, lambda s: None, .15, .3, .05, stubble=2, seed=9)),
 'women/Casual': (wear.weekend, P(R(.8, .2), (.84, .63, .50), BROWN, fall(BROWN), stubble=1, seed=11)), 'women/Formal': (wear.evening, P(R(.3, .2, .5), (.52, .33, .23), DARK, lambda s: knot(s, DARK), 0, 0, -.1, stubble=1, seed=12)),
 'women/Punk': (wear.street, P(R(.8, .2), (.87, .68, .57), (.10, .24, .22), fall((.10, .24, .22), 5.9, .3, .03, .020), 0, .1, -.25, (.30, .42, .35), 0, 1, seed=13)), 'women/Suit': (wear.executive, P(R(1), (.87, .67, .56), BLOND, fall(BLOND, 5.6, -.2, .02, .018), .1, 0, -.05, (.24, .36, .44), 0, 1, seed=14)),
 'women/Worker': (lambda s: wear.builder(s, BROWN, (.72, .50, .37)), P(R(.4, .6), (.74, .53, .40), BROWN, lambda s: pony(s, BROWN), .05, .3, .05, stubble=1, tail=.25, seed=15)), 'women/Soldier': (wear.commando, P(R(.5, .3, .2), (.68, .47, .35), BROWN, lambda s: pony(s, BROWN, .28), 0, .5, 0, stubble=1, seed=16)),
}
MORE = {
 'men/Sport': (sport, P(R(.1, 0, .9), (.30, .18, .12), JET, curl(JET, .020, 520), 0, .6, -.05, stubble=0, seed=21)), 'men/Polo': (polo, P(R(.6, .1, .3), (.60, .41, .29), JET, back(JET), .25, .1, .25, beard=.006, stubble=2, seed=22)),
 'men/Hoodie': (hoodie, P(R(.05, .95), (.80, .61, .47), JET, mess(JET, .026), 0, -.1, -.2, seed=23)), 'men/Elder': (cardigan, P(R(1), (.82, .62, .52), GREY, crop(GREY, .014), .75, -.2, .15, (.22, .32, .38), .008, 0, seed=24)),
 'men/Waistcoat': (waistcoat, P(R(.7, .3), (.76, .55, .42), DARK, back(DARK, .022), .05, .2, -.05, stubble=2, seed=25)), 'men/Shore': (shore, P(R(.9, 0, .1), (.78, .55, .42), BLOND, mess(BLOND, .028), .05, .4, 0, (.18, .34, .42), 0, 2, seed=26)),
 'women/Sport': (sport, P(R(.1, 0, .9), (.34, .20, .135), JET, lambda s: pony(s, JET, .30), 0, .35, -.05, stubble=1, seed=31)), 'women/Sundress': (sundress, P(R(1), (.88, .67, .55), AUBURN, fall(AUBURN, 4.6, .15, .22, .020), 0, 0, 0, (.16, .32, .20), 0, 1, seed=32)),
 'women/Denim': (denim, P(R(.1, 0, .9), (.42, .26, .18), JET, curl(JET, .046, 700), 0, .1, 0, stubble=1, seed=33)), 'women/Cardigan': (blouse, P(R(.6, .2, .2), (.58, .39, .27), DARK, lambda s: braid(s, DARK, .46), .1, 0, .1, stubble=1, seed=34)),
 'women/Smart': (smart, P(R(.05, .95), (.86, .67, .54), JET, fall(JET, 5.2, -.1, .0, .016), .05, 0, -.15, stubble=1, seed=35)), 'women/Elder': (lambda s: blouse(s), P(R(.9, .1), (.84, .65, .55), GREY, fall(GREY, 6.1, .2, .05, .022), .7, -.2, .2, (.24, .34, .40), 0, 1, seed=36)),
}
HEELS = {'women/Formal': .50, 'women/Suit': .40, 'women/Smart': .44}
POOL = {'men': ['chin/chin-width-incr', 'chin/chin-height-incr', 'nose/nose-hump-incr', 'nose/nose-scale-horiz-incr', 'nose/nose-scale-vert-incr', 'eyebrows/eyebrows-trans-down', 'cheek/*-cheek-bones-incr', 'head/head-square', 'head/head-oval', 'head/head-rectangular', 'mouth/mouth-scale-horiz-incr', 'mouth/mouth-lowerlip-volume-incr'],
        'women': ['head/head-oval', 'head/head-round', 'head/head-invertedtriangular', 'nose/nose-scale-horiz-decr', 'nose/nose-scale-vert-incr', 'nose/nose-point-up', 'cheek/*-cheek-bones-incr', 'chin/chin-triangle', 'mouth/mouth-cupidsbow-incr', 'mouth/mouth-lowerlip-volume-incr', 'eyes/*-eye-scale-incr', 'eyes/*-eye-corner2-up']}
def dressed(h, name, bones):
    make, p = (BASE.get(name) or MORE.get(name)); sex = name.split('/')[0]; r = np.random.default_rng(p['seed']); p = {**p, 'sex': sex, 'face': {k: float(r.uniform(.15, .45)) for k in r.choice(POOL[sex], 5, replace=False)}}
    return figure(h, p, make, bones, p['seed'], fine=1.22, dense=.30, heel=HEELS.get(name, 0), loose=name in ('men/Beach', 'men/Casual', 'men/Hoodie', 'men/Shore', 'women/Casual', 'women/Hoodie'))
