"""Parts for the character creator. Every piece is stored the way MakeHuman stores clothes: tied to points of the body, so the
browser can fit hair, clothes and shoes to whatever face and build the player makes (src/entities/tailor.ts).
Usage: python tools/people/kit.py <makehuman data> <asset packs> [base|list|makeup|item ...] [nopics|nomesh]"""
import glob, gzip, json, os, struct, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import body, wear, shape, heroes, cut, real, bake, moves, strip
from real import Asset, Piece, SKIN, HAIR, CLOTH, LEATHER, EYE, LASH, SHINE, PILE, HEAD
from shape import near, ramp
OUT = os.path.join(HERE, '..', '..', 'public', 'assets', 'kit')
SEX = {'men': [k for k, p in cut.PEOPLE.items() if p['sex'] == 'men'], 'women': [k for k, p in cut.PEOPLE.items() if p['sex'] == 'women']}
# faces that are on offer but do not count for the body everything is fitted to
EXTRA = {'dhoni': cut.P('rafe', '', [], '', '', (0, 0, 0))}
EXTRA['dhoni'].update(race=wear.R(.58, .10, .32), age=.25, muscle=.45, weight=.30, face={**cut.AWAKE, 'head/head-square': .34, 'head/head-rectangular': .26, 'head/head-scale-horiz-incr': .30, 'head/head-fat-incr': .16, 'head/head-age-incr': .08, 'forehead/forehead-scale-vert-incr': .25, 'forehead/forehead-temple-incr': .20, 'chin/chin-width-incr': .42, 'chin/chin-bones-incr': .34, 'chin/chin-prominent-incr': .12, 'chin/chin-height-incr': .10, 'nose/nose-scale-horiz-incr': .44, 'nose/nose-point-width-incr': .50, 'nose/nose-width2-incr': .25, 'nose/nose-scale-depth-incr': .10, 'nose/nose-hump-incr': .08, 'nose/nose-nostrils-width-incr': .36, 'mouth/mouth-scale-horiz-incr': .38, 'mouth/mouth-lowerlip-volume-incr': .16, 'mouth/mouth-upperlip-volume-decr': .06, 'mouth/mouth-angles-up': .22, 'mouth/mouth-laugh-lines-in': .34, 'cheek/*-cheek-bones-incr': .34, 'cheek/*-cheek-volume-incr': .46, 'eyes/*-eye-scale-decr': .16, 'eyes/*-eye-height2-decr': .16, 'eyebrows/eyebrows-trans-down': .20})
# ---- what can be chosen. cat: the slot it takes; use: the piece in the packs; tint: its first colour, or its own.
def I(cat, name, use, sex='both', **k): return dict(cat=cat, name=name, use=use, sex=sex, **k)
D, L = 'punkduck_', 'elvs_'; BLK = (.13, .13, .145)
ITEMS = {
 # hair
 'long': I('hair', 'Long and straight', 'long01', 'women'), 'waves': I('hair', 'Long waves', L + 'hazel_hair', 'women'), 'wavybob': I('hair', 'Wavy bob', L + 'wavy_bob', 'women'), 'fringe': I('hair', 'Bob with fringe', 'toigo_blunt_bob_with_bangs', 'women'),
 'blunt': I('hair', 'Blunt bob', 'toigo_blunt_bob', 'women'), 'softbob': I('hair', 'Soft bob', 'bob02', 'women'), 'pony': I('hair', 'Ponytail', 'ponytail01', 'women'), 'braid': I('hair', 'Side braid', 'braid01', 'women'), 'spikes': I('hair', 'Spiky crop', L + 'maxwell_hair'),
 'lara': I('hair', 'High braid', L + 'lara_hair', 'women'), 'ashley': I('hair', 'Layered', L + 'ashley_may_hair', 'women'), 'afro': I('hair', 'Afro', 'afro01'), 'bigafro': I('hair', 'Afro puffs', L + 'micky_afro'),
 'adrienne': I('hair', 'Loose curls', L + 'adrienne_hair', 'women'), 'rows': I('hair', 'Braided rows', L + 'braided_rows', 'men'), 'island': I('hair', 'Island waves', L + 'island_princess_hair', 'women'), 'inverted': I('hair', 'Inverted bob', 'toigo_inverted_bob', 'women'),
 'crop': I('hair', 'Short crop', 'short01'), 'tousled': I('hair', 'Tousled', 'short02'), 'side': I('hair', 'Side parting', 'short03'), 'swept': I('hair', 'Swept', 'short04'), 'messy': I('hair', 'Messy', 'cortu_short_messy_hair'), 'curtain': I('hair', 'Curtain', 'toigo_curled_under_bob'), 'grump': I('hair', 'Grown out', L + 'grump_hair', 'men'),
 # beards
 'viking': I('beard', 'Full beard', 'rehmanpolanski_beard_viking', 'men'), 'scruffy': I('beard', 'Scruffy', L + 'scruffy_beard1', 'men'), 'goatee': I('beard', 'Goatee', 'culturalibre_faun_beard', 'men'),
 'handlebar': I('moustache', 'Handlebar', 'culturalibre_dal_moustache', 'men'), 'walrus': I('moustache', 'Thick', 'rehmanpolanski_moustache_viking', 'men'),
 # brows and lashes
 **{f'brow{i}': I('brow', n, f'eyebrow{i:03d}') for i, n in ((1, 'Straight'), (2, 'Arched'), (3, 'Soft'), (4, 'Fine'), (8, 'Heavy'), (9, 'Bushy'), (10, 'Rounded'), (11, 'Flat'), (12, 'Light'))},
 **{f'lash{i}': I('lash', n, f'eyelashes0{i}') for i, n in ((1, 'Natural'), (2, 'Long'), (3, 'Full'))},
 'eyes': I('eye', 'Eyes', 'low-poly'),
 # tops
 'tee': I('top', 'T-shirt', 'toigo_basic_tucked_t-shirt', tint=(.86, .84, .78), long=.08), 'polo': I('top', 'Polo shirt', 'namuhekam_male_polo_shirt', tint=(.16, .38, .42)), 'shirt': I('top', 'Shirt', L + 'male_shirt_untucked_bd1', tint=(.62, .70, .80)), 'tie': I('top', 'Shirt and tie', L + 'male_shirt_tie_tucked1', 'men', lvl=0), 'tank': I('top', 'Sports vest', L + 'male_athletic_tank1', 'men', lvl=0),
 'hoodie': I('top', 'Hoodie', cut.HOOD, tint=(.33, .38, .48)), 'biker': I('top', 'Leather jacket', cut.HOOD, tint=BLK, kind=LEATHER, file='hoodie'), 'knit': I('top', 'Cable knit', 'mindfront_knitted_sweater_02', tint=(.20, .32, .36)), 'fisher': I('top', 'Fisherman sweater', 'toigo_fisherman_sweater', 'men'), 'nordic': I('top', 'Nordic cardigan', 'mindfront_lusekofta'), 'boho': I('top', 'Loose shirt', L + 'male_boho_top1', 'men'),
 'vneck': I('top', 'V-neck', D + 'v_neck_top', 'women', lvl=0), 'sleeveless': I('top', 'Sleeveless shirt', D + 'sleeveless_shirt', 'women', tint=(.88, .62, .34)), 'plaintank': I('top', 'Tank top', 'mindfront_tank_top_01', 'women', lvl=0), 'peasant': I('top', 'Peasant blouse', L + 'ruffle_sleeve_peasant_blouse_1', 'women', lvl=0), 'laceup': I('top', 'Lace-up blouse', D + 'lace_up_blouse', 'women'), 'retro': I('top', 'Retro top', D + 'retro_top', 'women'),
 'india': I('top', 'India jersey', 'namuhekam_male_polo_shirt', art='india', fixed=1), 'csk': I('top', 'Chennai jersey', 'namuhekam_male_polo_shirt', art='csk', file='india', fixed=1),
 # jackets worn over a top
 'cardigan': I('jacket', 'Long cardigan', 'mindfront_cardigan_long_open_front', 'women', tint=(.72, .62, .50), lvl=2), 'coat': I('jacket', 'Winter coat', D + 'winter_coat', tint=(.66, .53, .36), lvl=2),
 # trousers and skirts
 'jeans': I('legs', 'Jeans', cut.JEANS, 'men', wide=1), 'slim': I('legs', 'Slim jeans', cut.TIGHT, 'women'), 'boot': I('legs', 'Bootcut jeans', L + 'jeans_bootcut', 'women', wide=1), 'straight': I('legs', 'Straight jeans', L + 'jeans_straight_leg', 'women', wide=1), 'trousers': I('legs', 'Trousers', cut.TROU, 'men', tint=(.20, .22, .27), wide=1), 'smart': I('legs', 'Smart trousers', L + 'male_trouser', 'men', wide=1), 'office': I('legs', 'Smart trousers', 'mindfront_female_trousers_1', 'women', tint=(.30, .30, .34), wide=1),
 'cargo': I('legs', 'Cargo trousers', 'cortu_cargo_pants', tint=(.42, .36, .25), wide=1), 'wool': I('legs', 'Wool trousers', 'toigo_wool_pants', 'men', wide=1), 'skinny': I('legs', 'Skinny trousers', L + 'disco_pants_skinny', 'women', tint=(.17, .17, .20)), 'shorts': I('legs', 'Shorts', L + 'male_trouser_short_1', 'men', tint=(.56, .50, .40)), 'trunks': I('legs', 'Swim shorts', 'mindfront_male_swimming_trunks_01', 'men', tint=(.16, .46, .55)), 'denimshorts': I('legs', 'Denim shorts', D + 'female_short_jeans', 'women'),
 'maxi': I('legs', 'Long skirt', 'toigo_long_full_skirt', 'women', lvl=1.2, most=6000), 'denimskirt': I('legs', 'Denim skirt', D + 'jeans_skirt', 'women'), 'pleated': I('legs', 'Pleated skirt', L + 'pleated_plaid_mini_skirt', 'women'),
 'teamblue': I('legs', 'Cricket trousers, blue', cut.TROU, tint=(.10, .33, .70), wide=1, file='trousers', pic='pitch', kind=CLOTH), 'teamyellow': I('legs', 'Cricket trousers, yellow', cut.TROU, tint=(.95, .76, .10), wide=1, file='trousers', pic='pitch', kind=CLOTH),
 # whole outfits
 'suit': I('full', 'Business suit', 'toigo_male_suit_3', 'men'), 'dinner': I('full', 'Dinner jacket', 'toigo_suit_with_dinner_jacket', 'men'), 'breasted': I('full', 'Double-breasted suit', 'toigo_male_double-breasted_suit', 'men', tint=(.22, .24, .32)), 'tuxedo': I('full', 'Black tie', 'toigo_suit_with_jacket_and_bowtie', 'men'), 'field': I('full', 'Field jacket and jeans', 'male_casualsuit05', 'men'), 'work': I('full', 'Coveralls', L + 'male_coveralls_1', 'men', tint=(.28, .36, .46)), 'racer': I('full', 'Racing suit', L + 'racing_fire_suit_male1', 'men'), 'racerw': I('full', 'Racing suit', L + 'racing_fire_suit_female1', 'women'), 'tunic': I('full', 'Mail tunic', 'rehmanpolanski_viking_tunic', partial=1),
 'pantsuit': I('full', 'Trouser suit', 'toigo_female_suit_2', 'women', tint=(.25, .27, .33)), 'pantsuit2': I('full', 'Soft suit', 'toigo_female_suit', 'women', tint=(.88, .84, .77)), 'gown': I('full', 'Evening gown', D + 'evening_gown', 'women', tint=(.12, .15, .36), kind=SHINE), 'cocktail': I('full', 'Cocktail dress', D + 'black_cocktail_dress', 'women', tint=(.40, .05, .09), kind=SHINE), 'carpet': I('full', 'Red carpet dress', 'mindfront_f_dress_09', 'women', tint=(.68, .05, .08)), 'shift': I('full', 'Shift dress', 'toigo_shift_dress', 'women'), 'halter': I('full', 'Summer dress', 'toigo_halter_dress_midi', 'women'), 'qipao': I('full', 'Brocade dress', D + 'middle_length_qipao', 'women'), 'flapper': I('full', 'Flapper dress', 'aethelraed_flapper_dress', 'women'), 'kimono': I('full', 'Kimono', 'mindfront_kimono', 'women'),
 # shoes
 'sneakers': I('shoes', 'Sneakers', cut.SNEAK, kind=CLOTH), 'runners': I('shoes', 'Running shoes', cut.RUN, kind=CLOTH), 'tennis': I('shoes', 'Tennis shoes', D + 'tennis_shoes', kind=CLOTH), 'oxfords': I('shoes', 'Oxfords', cut.OX['men']), 'monks': I('shoes', 'Monk straps', 'mindfront_shoes_monk_strap_male'), 'bikers': I('shoes', 'Biker boots', cut.BIKER['men'], tall=1, most=3400), 'riding': I('shoes', 'Riding boots', D + 'riding_boots', tall=1, most=3000), 'winter': I('shoes', 'Winter boots', D + 'winter_boots', tall=1, most=3000), 'buckled': I('shoes', 'Buckled boots', D + 'medieval_boots', tall=1, most=3000),
 'flipflops': I('shoes', 'Flip-flops', L + 'male_flip_flop_sandals1'), 'flats': I('shoes', 'Flats', 'toigo_flats', 'women'), 'ballet': I('shoes', 'Ballet flats', 'toigo_ballet_flats', 'women'), 'knee': I('shoes', 'Knee boots', D + 'female_knee_boots', 'women', tall=1, most=3000), 'heels': I('shoes', 'High heels', '*pumps', 'women', tint=(.05, .04, .045)),
 # hats, glasses, jewellery
 'fedora': I('hat', 'Fedora', 'fedora01', tint=(.30, .28, .27)), 'trilby': I('hat', 'Trilby', L + 'male_trilby_hat'), 'flatcap': I('hat', 'Flat cap', L + 'male_flat_cap1', 'men'), 'beanie': I('hat', 'Knitted hat', 'mindfront_knitted_hat_01'), 'sherpa': I('hat', 'Sherpa hat', 'mindfront_sherpa_hat'), 'bucket': I('hat', 'Bucket hat', 'mindfront_fishing_hat_01'), 'cap': I('hat', 'Field cap', 'mindfront_patrol_cap'), 'bowler': I('hat', 'Bowler', 'culturalibre_cl_bowler_hat'), 'tophat': I('hat', 'Top hat', L + 'tophat1'), 'hardhat': I('hat', 'Hard hat', '*hardhat', tint=(.93, .72, .08)),
 'thin': I('glasses', 'Thin frames', 'spamrakuen_sagerfrogs_glasses_01'), 'square': I('glasses', 'Square frames', 'spamrakuen_sagerfrogs_glasses_02'), 'oval': I('glasses', 'Oval frames', 'spamrakuen_sagerfrogs_glasses_03'), 'wire': I('glasses', 'Wire frames', 'spamrakuen_sagerfrogs_glasses_04'), 'thick': I('glasses', 'Thick frames', 'spamrakuen_tbm_glasses_frames_01'), 'round': I('glasses', 'Round frames', 'toigo_round_glasses_leopard'),
 'aviator': I('glasses', 'Aviator sunglasses', '*aviator'), 'wayfarer': I('glasses', 'Classic sunglasses', '*wayfarer'), 'sporty': I('glasses', 'Sports sunglasses', '*sporty'), 'moon': I('glasses', 'Round sunglasses', '*moon'),
 'bluecap': I('hat', 'Team cap, blue', '*bluecap'), 'yellowcap': I('hat', 'Team cap, yellow', '*yellowcap'),
 'sleek': I('hair', 'Long and sleek', 'long01', 'men'),
 'earrings': I('jewel', 'Gold earrings', '*rings'),
}
KIND = {'hair': HAIR, 'beard': HAIR, 'moustache': HAIR, 'brow': LASH, 'lash': LASH, 'eye': EYE, 'shoes': LEATHER, 'glasses': LEATHER}; SLOT = {'hair': 5, 'beard': 5, 'moustache': 5, 'lash': 5, 'brow': 6, 'top': 1, 'jacket': 1, 'legs': 2, 'shoes': 3, 'full': 4}; LVL = {'legs': .5, 'top': 1, 'jacket': 2, 'full': 1, 'shoes': 0}
SIZE = {'hair': (1024, 1024), 'beard': (512, 512), 'moustache': (512, 512), 'brow': (512, 256), 'lash': (512, 256), 'eye': (512, 512), 'top': (1024, 1024), 'jacket': (1024, 1024), 'legs': (1024, 1024), 'full': (2048, 1024), 'shoes': (1024, 512), 'hat': (512, 512), 'glasses': (512, 512)}; MOST = {'hair': 14000, 'beard': 5000, 'moustache': 2500, 'full': 10000, 'top': 6500, 'jacket': 6500, 'legs': 5000, 'shoes': 2600, 'hat': 2200, 'glasses': 1600}
SKINS = {'men': [('young_caucasian_male2', 'Fair'), ('toigo_light_skin_male_ginger', 'Rosy'), ('toigo_light_skin_male_freckles', 'Freckled'), ('young_caucasian_male', 'Light'), ('middleage_caucasian_male', 'Weathered'), ('toigo_light_skin_male_bronze', 'Bronze'), ('young_asian_male', 'Golden'), ('middleage_asian_male', 'Olive'), ('middleage_african_male', 'Brown'), ('young_african_male', 'Deep'), ('mixed_male', 'Wheatish')],
 'women': [('young_caucasian_female', 'Fair'), ('toigo_light_skin_female_ginger', 'Rosy'), ('toigo_light_skin_female_freckles', 'Freckled'), ('toigo_light_skin_with_natural_makeup', 'Light'), ('toigo_light_skin_female_bronze', 'Bronze'), ('young_asian_female', 'Golden'), ('onlytheghosts_young_eurasian_female', 'Honey'), ('cutoff3d_indian_female_enhanced', 'Tan'), ('middleage_african_female', 'Brown'), ('young_african_female', 'Deep'), ('mixed_female', 'Wheatish')]}
EYES = ['brown', 'brownlight', 'green', 'bluegreen', 'blue', 'lightblue', 'deepblue', 'ice', 'grey', 'dark']
# ---- sliders: (shape towards minus, shape towards plus)
def two(n, a='decr', b='incr', k=.9): return ({f'{n}-{a}': k}, {f'{n}-{b}': k})
SHAPES = {
 'jaw': two('chin/chin-bones'), 'chin': two('chin/chin-height'), 'chinw': two('chin/chin-width'), 'cheek': two('cheek/*-cheek-bones'), 'cheekv': two('cheek/*-cheek-volume'), 'fat': two('head/head-fat', k=.6), 'fore': two('forehead/forehead-scale-vert'), 'age': two('head/head-age', k=.8),
 'nosew': two('nose/nose-scale-horiz'), 'nosel': two('nose/nose-scale-vert'), 'nosed': two('nose/nose-scale-depth'), 'hump': two('nose/nose-hump'), 'tip': two('nose/nose-point', 'down', 'up'), 'nostril': two('nose/nose-nostrils-width'),
 'eyes': two('eyes/*-eye-scale'), 'tilt': two('eyes/*-eye-corner2', 'down', 'up'), 'open': two('eyes/*-eye-height2'), 'gap': two('eyes/*-eye-trans', 'in', 'out'), 'fold': two('eyes/*-eye-epicanthus', 'out', 'in'), 'browy': two('eyebrows/eyebrows-trans', 'down', 'up'), 'browa': two('eyebrows/eyebrows-angle', 'down', 'up'),
 'upper': ({'mouth/mouth-upperlip-volume-decr': .9, 'mouth/mouth-upperlip-height-decr': .6}, {'mouth/mouth-upperlip-volume-incr': .9, 'mouth/mouth-upperlip-height-incr': .6}), 'lower': ({'mouth/mouth-lowerlip-volume-decr': .9, 'mouth/mouth-lowerlip-height-decr': .6}, {'mouth/mouth-lowerlip-volume-incr': .9, 'mouth/mouth-lowerlip-height-incr': .6}), 'mouthw': two('mouth/mouth-scale-horiz'), 'smile': two('mouth/mouth-angles', 'down', 'up'), 'bow': two('mouth/mouth-cupidsbow'),
 'oval': (None, {'head/head-oval': .9}), 'round': (None, {'head/head-round': .8}), 'square': (None, {'head/head-square': .8}), 'long': (None, {'head/head-rectangular': .8}), 'heart': (None, {'head/head-invertedtriangular': .8}), 'pear': (None, {'head/head-triangular': .7}), 'diamond': (None, {'head/head-diamond': .8}),
 'shoulders': ({'torso/torso-vshape-incr': -.6, 'torso/torso-scale-horiz-decr': .5}, {'torso/torso-vshape-incr': .7, 'torso/torso-scale-horiz-decr': -.4}), 'hips': ({'hip/hip-scale-horiz-incr': -.6}, {'hip/hip-scale-horiz-incr': .7}), 'neck': ({'neck/neck-scale-horiz-decr': .7}, {'neck/neck-scale-horiz-decr': -.6}),
}
def pushed(h, V, d):
    for n, k in d.items(): V = h.features(V, {n: k})
    return V
def person(h, who): p = cut.PEOPLE.get(who) or EXTRA[who]; g = 'male' if p['sex'] == 'men' else 'female'; V = h.features(h.shape(g, p['race'], min(p['age'], .25), p['muscle'], p['weight']), cut.GRACE[p['sex']]); return h.features(V, p['face'])
def middle(h, sex): return np.mean([person(h, w) for w in SEX[sex]], 0)
def place(h, V, sex, heel=0.0):
    """The body on the shared joints, in metres, and how much heels raise it."""
    J, k = wear.skeleton(h, sex); V0 = wear.average(h, sex); size = np.ptp(h.joints(V0)[[5, 16], 1]) / np.ptp(h.joints(V)[[5, 16], 1]); s = wear.Tailor.__new__(wear.Tailor); s.h = h; k = k * size
    low = V[np.unique(h.faces['helper-tights'])][:, 1].min(); P = (V - [0, low, 0]) * k; Q = (h.joints(V) - [0, low, 0]) * k; P = P + h.weight @ (J - Q); s.P = h.curl(P, lambda n: P[h.jv[n]].mean(0)); s.heel = heel; s.raise_ = 0.0; s.tiptoe(J); return s.P, s.raise_
class Blob:
    def __init__(s): s.b = bytearray()
    def put(s, a):
        while len(s.b) % 4: s.b.append(0)
        o = len(s.b); s.b.extend(a.tobytes()); return o
    def pack(s, a): return s.put(bake.pack(np.asarray(a)))
    def save(s, f, info): j = json.dumps(info, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(os.path.join(OUT, f), 'wb').write(gzip.compress(struct.pack('<I', len(j)) + j + bytes(s.b), 9, mtime=0)); return os.path.getsize(os.path.join(OUT, f)) // 1024
def base(h, sex):
    V = middle(h, sex); g = 'male' if sex == 'men' else 'female'; P0, _ = place(h, V, sex); b = Blob(); J0, J1, q = real.fitted(h, sex); info = {'n': len(P0), 'pos': b.pack((P0 * 16384).round()), 'j0': J0.round(6).tolist(), 'j1': J1.round(6).tolist(), 'q': q.round(6).tolist(), 'shapes': {}}
    def add(name, P, least=.00006):
        d = P - P0; i = np.flatnonzero(np.abs(d).max(1) > least); k = float(np.abs(d).max()) / 32000 or 1; info['shapes'][name] = {'n': len(i), 'k': k, 'at': b.pack(i.reshape(-1, 1)), 'd': b.pack((d[i] / k).round())}
    head = ramp(h.base[:, 1], 5.7, 6.4) * (h.weight[:, 4:6].sum(1) > .5)
    for w in SEX[sex] + [k for k, p in EXTRA.items() if p['sex'] == sex]: Q, _ = place(h, person(h, w), sex); add('face-' + w, P0 + (Q - P0) * head[:, None], .0002)
    for n, (a, c) in SHAPES.items():
        for sign, d in (('-', a), ('+', c)):
            if d: add(n + sign, place(h, pushed(h, V, d), sex)[0])
    mean = lambda **k: h.shape(g, wear.R(.4, .3, .3), 0, k.get('muscle', 0), k.get('weight', 0)); V1 = mean()
    for n in ('muscle', 'weight'):
        for sign, k in (('-', -1), ('+', 1)): add(n + sign, P0 + (place(h, V + (mean(**{n: k}) - V1) * .75, sex)[0] - P0) * (1 - head * .55)[:, None], .0002)
    if sex == 'women': P, up = place(h, V, sex, .5); add('heel', P); info['up'] = round(float(up) + .006, 4)
    info['face'] = real.face_marks(h, P0, (J0, J1, q)); print('base', sex, b.save(f'base-{sex}.bin', info), 'KB', flush=True)
def level(b, q, src, A, P, ids, X, W, scale):
    """One piece at one distance: points tied to the body, then corners with their place in the picture."""
    i = near(q.P, src)[0]
    if A is None: bi = near(q.P, P[ids])[0]; I3 = np.repeat(ids[bi][:, None], 3, 1); w3 = np.tile([1., 0, 0], (len(q.P), 1)); k = np.ones(3)
    else: I3, w3 = A.I[i], A.W[i]; k = np.array([abs(P[int(a), c] - P[int(d), c]) / r for c, (a, d, r) in enumerate(A.scale)])
    w3 = (np.clip(w3, -2, 2) * 16000).round() / 16000  # what is left over goes into the offset
    D3 = (q.P - (P[I3] * w3[:, :, None]).sum(1)) / k; dk = float(np.abs(D3).max()) / 32000 or 1; n = q.N if q.N is not None else q.normals(); wt = np.hstack([q.W, np.zeros((len(q.P), 6))]); x = X[i] if len(X) == len(src) else X[ids][near(q.P, P[ids])[0]]; x = x * wt[:, HEAD:HEAD + 1]; wt[:, 20:] = x; wt[:, HEAD] -= x.sum(1); wt = np.maximum(wt, 0); o = np.argsort(-wt, 1)[:, :4]; w = np.take_along_axis(wt, o, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); wq = np.floor(w * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
    anchor = ids[near(q.P, P[ids])[0]]
    if q.uv is not None: key = np.column_stack([q.F.reshape(-1, 1), (q.uv.reshape(-1, 2) * 65535).round()]).astype(int)
    else: key = np.column_stack([q.F.reshape(-1, 1), np.zeros((q.F.size, 2), int)])
    u, inv = np.unique(key, axis=0, return_inverse=True); F = inv.reshape(-1); seen, first = np.unique(F, return_index=True); perm = seen[np.argsort(first)]; rank = np.zeros(len(u), int); rank[perm] = np.arange(len(perm)); u = u[perm]; F = rank[F]; assert len(u) < 65536 and len(q.P) < 65536
    r = {'v': len(q.P), 'c': len(u), 't': len(F), 'dk': dk, 'tie': b.pack(I3), 'share': b.pack((w3 * 16000).round()), 'off': b.pack((D3 / dk).round()), 'anchor': b.pack(anchor.reshape(-1, 1)), 'nor': b.put((n * 127).round().astype('i1')), 'bone': b.put(o.astype('u1')), 'weight': b.put(wq.astype('u1')), 'of': b.pack(u[:, :1]), 'uv': b.pack(u[:, 1:]), 'idx': b.pack(F.reshape(-1, 1))}
    if A is not None: r['scale'] = [[int(a), int(d), r_] for a, d, r_ in A.scale]
    if q.uv is None: c = np.clip(np.broadcast_to(q.col, (len(q.P), 3)), 0, 1); c = np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055); r['col'] = b.put((c * 255).round().astype('u1')); r['canon'] = b.pack((np.clip(q.C / 8.9, -1, 1) * 32767).round()); r['tag'] = int(q.kind + 16 * q.slot)
    return r
def item(folder, packs, name):
    h = body.Human(folder); X = real.face_weights(h); W = h.weight; made = name.startswith('body-'); spec = None if made else ITEMS[name]; sex = name[5:] if made else 'women' if spec['sex'] == 'women' else 'men'; heels = not made and spec['use'] == '*pumps'; V = middle(h, sex); P, up = place(h, V, sex, .5 if heels else 0); BF, uv, _ = real.obj(os.path.join(h.dir, '3dobjs/base.obj'), 'body'); ids = np.unique(BF); b = Blob(); info = {}
    skin = Piece(P, W, BF, np.stack([uv[:, :, 0], 1 - uv[:, :, 1]], 2), SKIN); skin.N = skin.normals(); N = skin.N
    if made:
        C = h.base; inner = (C[:, 1] > 6.35) & (C[:, 1] < 6.95) & (C[:, 2] < .85) & (np.abs(C[:, 0]) < .3) & (C[:, 2] > .3); F = ~inner[BF].all(1); on = (W[:, [HEAD, 4]].sum(1) > .5)[BF].all(1); parts = [skin.pick(on & F), skin.pick(~on & F).simplify(9500)]; far = [q.simplify(m) for q, m in zip(parts, (480, 700))]; info = {'cat': 'body', 'kind': SKIN, 'slot': 0, 'gain': 1}; ao = shape.shade(P[ids], N[ids], np.searchsorted(ids, BF)); info['shade'] = b.put((ao * 255).round().astype('u1')); info['ids'] = b.pack(ids.reshape(-1, 1)); info['m'] = len(ids)
        info['near'] = [level(b, q, P, None, P, ids, X, W, 0) for q in parts]; info['far'] = [level(b, q, P, None, P, ids, X, W, 0) for q in far]; b.save(name + '.bin', info); return f"{name} {sum(len(q.F) for q in parts)} / {sum(len(q.F) for q in far)}"
    cat, use = spec['cat'], spec['use']; kind = spec.get('kind', KIND.get(cat, CLOTH)); info = {'cat': cat, 'kind': kind, 'slot': SLOT.get(cat, 0), 'lvl': spec.get('lvl', LVL.get(cat, 0))}
    if use[0] == '*':
        J, k = wear.skeleton(h, sex); V0 = wear.average(h, sex); size = np.ptp(h.joints(V0)[[5, 16], 1]) / np.ptp(h.joints(V)[[5, 16], 1]); s = wear.Tailor(h, V, k * size, J, 1, sex == 'women', head=1.0, heel=.5 if heels else 0); s.mine = True; s.fine = 1.6; s.dense = 1
        {'*pumps': cut.pumps(spec.get('tint')), '*hardhat': cut.hardhat, '*rings': cut.rings, **strip.MAKERS}[use](s); ps = [q.simplify(q.keep) for q in s.parts]; fars = [q.simplify(min(1, q.far / q.keep)) for q in s.parts if q.far > 0]
        for q in ps + fars: q.uv = None
        A = getattr(s, 'tie', None); src0 = np.vstack([q.P for q in s.parts]); AX = np.zeros((len(src0), 6)); info['plain'] = 1; info['up'] = round(float(s.raise_), 4); cover = ps
    else:
        A = Asset(packs, use); A.pic = [glob.glob(f'{packs}/makehuman_system_assets/eyes/**/brown_eye.png', recursive=True)[0], None] if cat == 'eye' else A.pic; src = A.fit(P); g = max(.03, real.mean_light(A)); dark = g < .10; g = 1.0 if spec.get('art') else g; info['gain'] = .5 if dark else g; info['dark'] = int(dark); q = Piece(src, A.weights(W), A.F, real.placed(A, (0, 0, 1, 1)), kind, info['slot'], None, 1, use)
        if spec.get('long'): y = q.P[:, 1]; k = ramp(y.min() + .20 - y, 0, .20); q.P = q.P + q.normals() * (.004 * k)[:, None] - np.array([0, 1, 0]) * (spec['long'] * k)[:, None]
        if cat in ('hat', 'glasses', 'brow', 'lash', 'eye', 'beard', 'moustache'): q.W = np.tile(np.eye(20)[HEAD], (len(q.P), 1))
        if cat == 'hair': J = real.fitted(h, sex)[0]; s = wear.Tailor(h, V, 1, J, 1); s.P = P; s.suit = s.of('helper-tights').finer(); s.skin = s.of('body'); s.skin.N = s.skin.normals(); s.near_ = near(s.skin.C, s.suit.C); q = real.hairs(q, h, s, J)
        AX = np.maximum((X[A.I] * A.W[:, :, None]).sum(1), 0) if cat in ('brow', 'lash', 'eye', 'beard', 'moustache') else np.zeros((len(A.I), 6)); most = spec.get('most', MOST.get(cat, 1e9)); one = q.thin(most) if cat in ('hair', 'beard', 'moustache') else q.simplify(most); ps = [one]; fars = [] if cat in ('lash', 'jewel') else [one.thin(420) if cat in ('hair', 'beard') else real.enough(one)]; cover = [q]; src0 = q.P
    # what it does to the skin: hidden, shaded, tinted by the hair above it
    Pb, Nb = P[ids], N[ids]; Fb = np.searchsorted(ids, BF); cov = np.zeros(len(P), bool); hide = np.zeros(len(P), bool)
    if cat in ('top', 'jacket', 'legs', 'full', 'shoes'):
        if A is not None: hide[[i for i in A.dele if i < len(P)]] = True
        cov[ids] = real.under(Pb, Nb, None, cover, .05)
        if cat != 'top' and cat != 'shoes': legs = ids[W[ids][:, [0, 14, 15, 17, 18]].sum(1) > .6]; cov[legs] |= real.under(P[legs], N[legs], None, cover, .22) | real.under(P[legs], -N[legs], None, cover, .05)
        if name in ('maxi', 'denimskirt', 'pleated'): y = cover[0].P[:, 1]; low = ids[W[ids][:, [0, 1, 14, 15, 17, 18]].sum(1) > .6]; cov[low[(P[low, 1] > np.percentile(y, 4) + .03) & (P[low, 1] < y.max() - .012)]] = True  # nothing shows through a skirt  # below a wide skirt the legs move a lot
        cov &= P[:, 1] < P[h.base[:, 1] > 6.1][:, 1].min(); hide |= real.ring(BF, len(P), cov, 2)
    info['cover'] = b.put((cov[ids] * 1 + hide[ids] * 2).astype('u1')); allP = np.vstack([Pb] + [q.P for q in ps]); allN = np.vstack([Nb] + [q.N if q.N is not None else q.normals() for q in ps]); allF, k = [Fb], len(ids)
    for q in ps: allF.append(q.F + k); k += len(q.P)
    ao = shape.shade(allP, allN, np.vstack(allF)); info['m'] = len(ids); info['shade'] = b.put((ao[:len(ids)] * 255).round().astype('u1')); k = len(ids); mine = []
    for q in ps: mine.append(ao[k:k + len(q.P)]); k += len(q.P)
    if cat == 'hair': up_ = h.base[ids][:, 1] > 6.2; on = np.zeros(len(P), bool); on[ids[up_]] = real.under(Pb[up_], Nb[up_], None, cover, .03); info['tone'] = b.put((real.soft(BF, on.astype(float), 3)[ids] * 255).round().astype('u1'))
    if cat == 'hat': info['brim'] = round(float(np.percentile(np.vstack([q.P for q in ps])[:, 1], 25)), 5); info['open'] = spec.get('open', 0)
    if cat == 'shoes': info['low'] = round(float(min(q.P[:, 1].min() for q in ps)) + .135, 5)
    def lv(q, a=None): r = level(b, q, src0 if A is not None else q.P, A, P, ids, AX if A is not None else np.zeros((len(P), 6)), W, 0); aa = a if a is not None else np.interp(0, [0, 1], [.75, 1]) * np.ones(len(q.P)); r['ao'] = b.put((aa * 255).round().astype('u1')); return r
    info['near'] = [lv(q, a) for q, a in zip(ps, mine)]; allq = np.vstack([q.P for q in ps]); alla = np.concatenate(mine); info['far'] = [lv(q, alla[near(q.P, allq)[0]]) for q in fars]
    kb = b.save((spec.get('file') or name) + '.bin', info) if not spec.get('file') else 0; return f"{name} {sum(len(q.F) for q in ps)} / {sum(len(q.F) for q in fars)} {kb} KB"
def picture(folder, packs, name):
    if name.startswith('eye:'): c = name[4:]; A = Asset(packs, 'low-poly'); A.pic = [glob.glob(f'{packs}/makehuman_system_assets/eyes/**/{c}_eye.png', recursive=True)[0], None]; real.load(A.pic[0], A, (512, 512), 'RGB').save(os.path.join(OUT, f'eye-{c}.webp'), 'WEBP', quality=88, method=6); return name
    if name.startswith('skin:'):
        s = name[5:]; f = os.path.join(real.OUT, f'skin-{s}.webp')
        if not os.path.exists(f): real.pictures(body.Human(folder), packs, ('skin', s, False))
        return name
    spec = ITEMS[name]; cat = spec['cat']; A = Asset(packs, spec['use']); size = SIZE[cat]
    if spec.get('art'):
        h = body.Human(folder); P, _ = place(h, middle(h, 'men'), 'men'); strip.jersey(A.fit(P), A.F, real.placed(A, (0, 0, 1, 1)), spec['art'], size[0]).save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=88, method=6)
        if not spec.get('file'): real.relief(A, (size[0] // 2, size[1] // 2)).save(os.path.join(OUT, name + '-n.webp'), 'WEBP', quality=82, method=6)
        return name
    i = real.load(A.pic[0], A, size); i = real.pale(A, i) if real.mean_light(A) < .10 and cat not in ('hair', 'brow', 'lash', 'beard', 'moustache') else i; see = np.asarray(i)[:, :, 3].min() < 250; i = real.bleed(i) if see else i.convert('RGB'); i.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=82, method=6, exact=True)
    if cat not in ('hair', 'brow', 'lash', 'beard', 'moustache', 'eye'): real.relief(A, (size[0] // 2, size[1] // 2)).save(os.path.join(OUT, name + '-n.webp'), 'WEBP', quality=82, method=6)
    return name
def makeup(folder, packs):
    """Masks for lips, eyes, cheeks, stubble, scalp and freckles, drawn over the skin in the browser."""
    from PIL import Image, ImageFilter; h = body.Human(folder); F, uv, _ = real.obj(os.path.join(h.dir, '3dobjs/base.obj'), 'body'); C = h.base; on = ((C[F][:, :, 1] > 5.6).all(1)) & (h.weight[F][:, :, [HEAD, 4]].sum(2).mean(1) > .5); F, uv = F[on], uv[on]; u = np.stack([uv[:, :, 0], 1 - uv[:, :, 1]], 2); lo, hi = np.array([.635, .16]), np.array([1., .86]); own = ((u > lo - .01) & (u < hi + .01)).all(2).all(1); F, u = F[own], u[own]; n = 1024; at = np.zeros((n, n, 3)); have = np.zeros((n, n), bool); T = (u - lo) / (hi - lo) * n
    for t, f in zip(T, F):
        a, b_ = np.floor(t.min(0)).astype(int) - 1, np.ceil(t.max(0)).astype(int) + 1; a = np.maximum(a, 0); b_ = np.minimum(b_, n)
        if (b_ <= a).any(): continue
        gx, gy = np.meshgrid(np.arange(a[0], b_[0]) + .5, np.arange(a[1], b_[1]) + .5); d = (t[1, 1] - t[2, 1]) * (t[0, 0] - t[2, 0]) + (t[2, 0] - t[1, 0]) * (t[0, 1] - t[2, 1])
        if abs(d) < 1e-9: continue
        l0 = ((t[1, 1] - t[2, 1]) * (gx - t[2, 0]) + (t[2, 0] - t[1, 0]) * (gy - t[2, 1])) / d; l1 = ((t[2, 1] - t[0, 1]) * (gx - t[2, 0]) + (t[0, 0] - t[2, 0]) * (gy - t[2, 1])) / d; l2 = 1 - l0 - l1; m = (l0 > -.06) & (l1 > -.06) & (l2 > -.06); q = l0[..., None] * C[f[0]] + l1[..., None] * C[f[1]] + l2[..., None] * C[f[2]]; at[a[1]:b_[1], a[0]:b_[0]][m] = q[m]; have[a[1]:b_[1], a[0]:b_[0]] |= m
    x, y, z = np.abs(at[:, :, 0]), at[:, :, 1], at[:, :, 2]; front = (z > .9) & have; r = np.random.default_rng(3)
    red = []
    for s in ('young_caucasian_female', 'young_asian_female', 'young_caucasian_male', 'toigo_light_skin_female_bronze', 'young_african_female'):
        f = glob.glob(f'{packs}/**/skins/{s}/*.mhmat', recursive=True)[0]; import re; g = re.search(r'^\s*diffuseTexture\s+(.+)$', open(f, encoding='utf8', errors='ignore').read(), re.M)[1].strip(); i = Image.open(os.path.join(os.path.dirname(f), g)).convert('RGB'); w, k = i.size; a = np.asarray(i.crop((int(lo[0] * w), int(lo[1] * k), int(hi[0] * w), int(hi[1] * k))).resize((n, n), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.5))).astype(float); q = a[:, :, 0] / (a.sum(2) + 1); red.append(q - np.median(q[front & (x > .4) & (y < 6.9) & (y > 6.4)]))
    red = np.mean(red, 0); dy = y - 6.607; zone = np.hypot(x / .30, dy / np.where(dy > 0, .125, .14)); lips = ramp(red, .012, .030) * ramp(1.12 - zone, 0, .15) * front; lips = np.maximum(lips, ramp(.72 - np.hypot(x / .262, dy / np.where(dy > 0, .088, .108)), 0, .12) * front)
    ex, ey = (x - .315) / .142, (y - 7.282) / .058; e = np.hypot(ex, ey); eye = front & (z > 1.0); up = ramp(ey, -.1, .5); shadow = ramp(1.75 - np.hypot(ex * .98 - .12, (ey - .3) * .55), 0, .95) * up * eye; liner = (ramp(1.45 - e, 0, .25) * np.maximum(up, .35)) * eye; wing = ramp(.030 - np.abs((y - 7.300) - (x - .44) * .42), 0, .014) * ramp(x, .43, .45) * ramp(.535 - x, 0, .05) * eye; liner = np.maximum(liner, wing)
    blush = ramp(.30 - np.hypot(x - .50, (y - 7.00 - (x - .50) * .35) * 1.35), 0, .24) * front; jaw = ramp(7.05 - y, 0, .28) * ramp(y, 5.95, 6.30) * ramp(z, .15, .60) * (1 - ramp(.30 - np.hypot(x, (y - 6.6) * 2.2), 0, .05)) * have; grain = np.asarray(Image.fromarray((r.random((n, n)) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(.7))).astype(float) / 255; grain = np.clip((grain - .38) * 4, 0, 1); stubble = jaw * (.45 + .55 * grain); f = wear.hairline(at.reshape(-1, 3)).reshape(n, n); scalp = ramp(f, -.03, .12) * have * (.72 + .28 * grain)
    spots = np.zeros((n, n)); ok = np.argwhere(front & (np.hypot((x - .34) / .46, (y - 7.00) / .27) < 1) & (e > 2) & (zone > 1.3)); pick = ok[r.choice(len(ok), 420)]
    for (j, i) in pick: s = r.uniform(.9, 2.3); a, b_ = max(0, j - 5), max(0, i - 5); yy, xx = np.mgrid[a:min(n, j + 6), b_:min(n, i + 6)]; g = np.exp(-((yy - j) ** 2 + (xx - i) ** 2) / s ** 2) * r.uniform(.35, 1); spots[a:min(n, j + 6), b_:min(n, i + 6)] = np.maximum(spots[a:min(n, j + 6), b_:min(n, i + 6)], g)
    for k, m, b_ in (('lips', lips, 1.2), ('shadow', shadow, 5), ('liner', liner, 1), ('blush', blush, 14), ('stubble', stubble, .6), ('scalp', scalp, .6), ('freckles', spots, .4), *((k, m, .35) for k, m in strip.beards(x, y, z, have, r).items())): m = Image.fromarray((np.clip(m, 0, 1) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(b_)); w = Image.new('L', (n, n), 255); Image.merge('RGBA', (w, w, w, m)).save(os.path.join(OUT, f'paint-{k}.webp'), 'WEBP', quality=80, method=6)
    json.dump([float(lo[0]), float(lo[1]), float(hi[0] - lo[0]), float(hi[1] - lo[1])], open(os.path.join(OUT, 'paint.json'), 'w')); print('makeup', lips.sum() / n / n)
def light(folder):
    h = body.Human(folder); V = middle(h, 'men'); P, _ = place(h, V, 'men'); f = real.face_marks(h, P, real.fitted(h, 'men')); eye = (np.array(f['l']) + np.array(f['r'])) / 2; J, k = wear.skeleton(h, 'men'); V0 = wear.average(h, 'men'); size = np.ptp(h.joints(V0)[[5, 16], 1]) / np.ptp(h.joints(V)[[5, 16], 1]); d = {}
    for n in strip.STYLES: s = wear.Tailor(h, V, k * size, J, 1, False, head=1.0); s.mine = True; s.fine = 1.6; s.dense = 1; strip.shades(n)(s); d[n] = strip.light(s, eye)
    json.dump(d, open(os.path.join(OUT, 'shades.json'), 'w'), separators=(',', ':')); print('shades', os.path.getsize(os.path.join(OUT, 'shades.json')) // 1024, 'KB', eye)
def catalogue():
    rgb = lambda t: [round(255 * x) for x in t]; its = {}
    for k, v in ITEMS.items(): its[k] = {'cat': v['cat'], 'name': v['name'], 'sex': v['sex'], **({'file': v['file']} if v.get('file') else {}), **({'kind': v['kind']} if 'kind' in v and v.get('file') else {}), **({'pic': k} if v.get('art') else {}), **({'tint': rgb(v['tint'])} if v.get('tint') else {}), **{q: v[q] for q in ('wide', 'tall', 'partial', 'fixed', 'pic') if v.get(q)}}
    json.dump({'items': its, 'skins': SKINS, 'eyes': EYES, 'faces': {k: v + [e for e, p in EXTRA.items() if p['sex'] == k] for k, v in SEX.items()}, 'paint': json.load(open(os.path.join(OUT, 'paint.json')))}, open(os.path.join(OUT, 'kit.json'), 'w'), separators=(',', ':'))
def main():
    if sys.argv[1][:2] == '--': f, a = sys.argv[1], sys.argv[2:]; print({'--item': item, '--pic': picture, '--makeup': makeup, '--light': light, '--base': lambda d, p, s: base(body.Human(d), s)}[f](*a), flush=True); return
    folder, packs, *only = sys.argv[1:]; os.makedirs(OUT, exist_ok=True); want = lambda n: not [o for o in only if o[:2] != 'no'] or n in only; jobs = []
    if want('makeup'): jobs.append(['--makeup', folder, packs])
    if want('mix'): strip.mix(real.OUT, OUT)
    if want('shades'): jobs.append(['--light', folder])
    if 'nomesh' not in only: jobs += [['--base', folder, packs, s] for s in SEX if want('base')] + [['--item', folder, packs, n] for n in ['body-men', 'body-women', *ITEMS] if want(n)]
    if 'nopics' not in only: jobs += [['--pic', folder, packs, n] for n, v in ITEMS.items() if want(n) and v['use'][0] != '*' and (not v.get('file') or v.get('art')) and n != 'eyes'] + [['--pic', folder, packs, 'eye:' + e] for e in EYES if want('eyes')] + [['--pic', folder, packs, 'skin:' + s] for x in SKINS.values() for s, _ in x if want('skins')]
    def run(a): r = subprocess.run([sys.executable, os.path.abspath(__file__), *a], capture_output=True, text=True); return r.stdout.strip() if not r.returncode else 'FAILED ' + ' '.join(a[3:]) + '\n' + r.stderr[-700:]
    with ThreadPoolExecutor(5) as pool:
        for a, r in zip(jobs, pool.map(run, jobs)): print(r, flush=True) if a[0] != '--pic' or 'FAILED' in r else None
    catalogue(); print('files', len(os.listdir(OUT)), sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1048576, 'MB')
if __name__ == '__main__': main()
