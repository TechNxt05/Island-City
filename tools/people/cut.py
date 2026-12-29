"""Who everyone is and what every outfit is made of. Read by real.py."""
import wear
from wear import R
import heroes
SKIN, HAIR, CLOTH, LEATHER, EYE, LASH, SHINE, PILE = range(8)
G = lambda use, slot=0, **k: dict(use=use, slot=slot, **k)
# Gentle shaping for everyone, softer than the drawn faces needed: photographs bring their own detail.
GRACE = {k: {n: (v if not n.split('/')[0] in ('eyes', 'mouth', 'nose', 'cheek', 'chin', 'head', 'eyebrows') else v * .55) for n, v in d.items()} for k, d in heroes.GRACE.items()}
AWAKE = {'eyes/*-eye-height2-incr': .10, 'mouth/mouth-angles-up': .45, 'eyebrows/eyebrows-angle-up': .3, 'eyebrows/eyebrows-trans-up': .15}
def soften(face, k=.75): return {n: v * k for n, v in face.items()}
def P(who, skin, hair, eye, brow, col, **k): q = heroes.PEOPLE[who]; return dict(sex=q['sex'], race=q['race'], age=q['age'], muscle=q['muscle'], weight=q['weight'], face={**AWAKE, **soften(q['face'])}, skin=skin, hair=hair, eye=eye, brow=brow, col=col, **k)
PEOPLE = {  # the nine who can be played, then five whose faces the character creator still offers
 'leo': P('leo', 'young_caucasian_male2', ['short02'], 'brownlight', 'eyebrow009', (.42, .29, .19), stubble=.25),
 'elena': P('elena', 'toigo_light_skin_with_natural_makeup', ['long01'], 'lightblue', 'eyebrow010', (.70, .56, .40), lash='eyelashes02'),
 'marcus': P('marcus', 'young_african_male', [], 'brown', 'eyebrow009', (.10, .08, .07), crop=.8, stubble=.5),
 'zara': P('zara', 'young_african_female', ['elvs_wavy_bob'], 'brown', 'eyebrow002', (.17, .11, .08), lash='eyelashes03'),
 'kenji': P('kenji', 'young_asian_male', ['short04'], 'brown', 'eyebrow008', (.11, .09, .09)),
 'mei': P('mei', 'young_asian_female', ['toigo_blunt_bob_with_bangs'], 'brown', 'eyebrow011', (.12, .09, .09), lash='eyelashes02'),
 'diego': P('diego', 'toigo_light_skin_male_bronze', ['cortu_short_messy_hair', 'rehmanpolanski_beard_viking'], 'brown', 'eyebrow009', (.18, .12, .09), stubble=.5),
 'priya': P('priya', 'cutoff3d_indian_female_enhanced', ['ponytail01'], 'brown', 'eyebrow002', (.13, .09, .08), lash='eyelashes03'),
 'nadia': P('nadia', 'toigo_light_skin_female_bronze', ['braid01'], 'green', 'eyebrow003', (.30, .18, .12), lash='eyelashes02'),
 'rafe': P('rafe', 'middleage_caucasian_male', ['short01'], 'grey', 'eyebrow008', (.24, .19, .15), stubble=.6),
 'freya': P('freya', 'young_caucasian_female', ['elvs_hazel_hair'], 'ice', 'eyebrow012', (.90, .80, .62), lash='eyelashes02'),
 'bram': P('bram', 'middleage_caucasian_male', ['rehmanpolanski_beard_viking', 'rehmanpolanski_moustache_viking'], 'blue', 'eyebrow009', (.34, .21, .13), crop=.35),
 'juno': P('juno', 'toigo_light_skin_female_freckles', ['elvs_maxwell_hair'], 'green', 'eyebrow004', (.76, .33, .14), lash='eyelashes02'),
 'rowan': P('rowan', 'young_caucasian_male', ['toigo_curled_under_bob'], 'green', 'eyebrow012', (.30, .46, .32)),
}
OX = {'men': 'mindfront_shoes_oxford_male', 'women': 'mindfront_shoes_oxford_female'}; BIKER = {'men': 'mindfront_shoes_biker_boots_male', 'women': 'mindfront_shoes_biker_boots_female'}
S = lambda n, **k: G(n, 3, **{'size': 'mid', 'most': 2600, 'kind': LEATHER, **k}); HAT = lambda n, **k: G(n, 0, size='mid', most=2200, hat=1, over=3, **k)
def pumps(col): return lambda s: s.pumps(col, (.05, .03, .03))
def shape_kind(n): import shape; return getattr(shape, n)
HOOD, JEANS, TIGHT, TROU, SNEAK, RUN, SHIRT = 'elvs_hooded_sweat_jacket1', 'punkduck_male_classic_jeans', 'punkduck_female_tight_jeans', 'mindfront_male_trousers_1', 'punkduck_comfortable_sneakers', 'punkduck_running_shoes_01', 'elvs_male_shirt_untucked_bd1'
def top(n, tint=None, **k): return G(n, 1, tint=tint, **{'over': 1, **k})
def legs(n, tint=None, **k): return G(n, 2, tint=tint, **k)
def suit(n, tint=None, **k): return G(n, 4, tint=tint, **{'size': 'full', 'most': 10000, 'over': 1, **k})
def boots(sex, tint=None, over=-1): return S(BIKER[sex], size='big', most=3200, tint=tint, over=over)  # over=2: outside narrow trousers
def rig(col, pouches=3):
    """A padded vest with pouches, worn over a shirt."""
    def f(s):
        C = s.suit.C; k = [c * .8 for c in col]; heroes.strap(s, wear.np.minimum(wear.np.minimum((.55 - s.arm) * 4, C[:, 1] - 3.9), .17 - abs(abs(C[:, 0]) - .80)), .017, k, shape_kind('CLOTH')); s.wear(wear.np.minimum(s.torso(1.85, .02, 'tank', hi=4.45), (.45 - s.arm) * 4), .027, col, shape_kind('CLOTH'), 0, 12, .010); [s.box([x, y, 1.6], [.27, .34, .13], k, shape_kind('CLOTH'), snap=.028, bone='Torso', far=.1) for x, y in ((-.62, 2.4), (0, 2.4), (.62, 2.4))[:pouches]]
    return f
def site(s): f = wear.vest(s, (.95, .36, .04), .9, .030); wear.stripes(s, f, (1.7, 2.7), .0325); hardhat(s)
def hardhat(s): s.dome(wear.HARD, .030, (.93, .72, .08), shape_kind('RUBBER'), 0, .042, .012)
def helmet(s): rig((.05, .055, .065))(s); s.dome(wear.COMBAT, .030, (.06, .065, .075), shape_kind('RUBBER'), 0, .0, .004, soft=18)
def badge(s): s.box([.85, 4.35, 1.5], [.13, .17, .03], (.85, .66, .20), shape_kind('METAL'), snap=.022, bone='Chest', far=.1); [s.box([x, 1.36, .5], [.12, .28, .2], (.03, .03, .035), shape_kind('LEATHER'), bone='Hips') for x in (-1.80, 1.80)]
def guns(*sides): return lambda s: [heroes.holster(s, d) for d in sides] and None
def both(*f): return lambda s: [g(s) for g in f] and None
CAST = ['leo', 'elena', 'mei', 'diego', 'nadia', 'rafe', 'freya', 'bram', 'juno']
rings = lambda s: heroes.earrings(s, heroes.GOLD)
BLK = (.13, .13, .145)
W = {
 'casual': dict(men=[top(HOOD, (.33, .38, .48)), legs(JEANS), S(SNEAK, kind=CLOTH)], women=[top('namuhekam_male_polo_shirt', (.80, .42, .38)), legs(TIGHT), S(SNEAK, kind=CLOTH)]),
 'layers': dict(men=[suit('male_casualsuit05'), S('shoes01')], women=[top('mindfront_cardigan_long_open_front', (.72, .62, .50), over=2), G('mindfront_tank_top_01', 0, over=1), legs(TIGHT), S('toigo_ballet_flats')]),
 'sport': dict(men=[top(HOOD, (.20, .36, .62)), legs(TROU, (.20, .22, .27)), S(RUN, kind=CLOTH)], women=[top(HOOD, (.72, .30, .42)), legs('elvs_disco_pants_skinny', (.17, .17, .20)), S(RUN, kind=CLOTH)]),
 'beach': dict(men=[top('toigo_basic_tucked_t-shirt', (.86, .84, .78), long=.08), legs('mindfront_male_swimming_trunks_01', (.16, .46, .55)), S('elvs_male_flip_flop_sandals1')], women=[top('punkduck_sleeveless_shirt', (.88, .62, .34)), legs('punkduck_female_short_jeans'), S('toigo_flats')]),
 'punk': dict(men=[top(HOOD, BLK, kind=LEATHER), legs(JEANS, (.20, .21, .25)), boots('men')], women=[top(HOOD, (.52, .06, .07), kind=LEATHER), legs('elvs_disco_pants_skinny', BLK), boots('women', over=2)]),
 'explorer': dict(men=[top(SHIRT, (.62, .56, .42)), legs('cortu_cargo_pants', (.42, .36, .25)), boots('men'), HAT('mindfront_fishing_hat_01')], women=[top(SHIRT, (.66, .60, .46)), legs('cortu_cargo_pants', (.42, .36, .25)), boots('women'), HAT('mindfront_fishing_hat_01')]),
 'builder': dict(men=[top('toigo_basic_tucked_t-shirt', (.42, .45, .50), long=.07), legs(JEANS), boots('men')], women=[top('namuhekam_male_polo_shirt', (.42, .45, .50)), legs(TIGHT), boots('women')], extra=dict(men=site, women=site)),
 'suit': dict(men=[suit('toigo_male_suit_3'), S(OX['men'])], women=[suit('toigo_female_suit_2', (.25, .27, .33))], heel=.42, extra=dict(women=pumps((.05, .04, .045)))),
 'gala': dict(men=[suit('toigo_suit_with_dinner_jacket'), S(OX['men'])], women=[suit('punkduck_evening_gown', (.12, .15, .36), kind=SHINE)], heel=.50, extra=dict(women=both(pumps((.12, .10, .11)), rings))),
 'commando': dict(men=[G('toigo_basic_tucked_t-shirt', 1, over=1, tint=(.33, .34, .23), long=.07), legs('cortu_cargo_pants', (.30, .31, .22)), boots('men'), HAT('mindfront_patrol_cap')], women=[G('namuhekam_male_polo_shirt', 1, over=1, tint=(.33, .34, .23)), legs('cortu_cargo_pants', (.30, .31, .22)), boots('women'), HAT('mindfront_patrol_cap')], extra=dict(men=rig((.10, .105, .07)), women=rig((.10, .105, .07)))),
 'leather': dict(men=[suit('toigo_male_double-breasted_suit', BLK, kind=LEATHER), S(OX['men'], tint=BLK)], women=[suit('toigo_female_double-breasted_suit', BLK, kind=LEATHER), boots('women')]),
 'ivory': dict(men=[suit('toigo_male_suit_tie_and_jacket', (.86, .82, .74)), S(OX['men'])], women=[suit('toigo_female_suit', (.88, .84, .77))], heel=.52, extra=dict(women=pumps((.70, .62, .52)))),
 'velvet': dict(men=[suit('mindfront_m_suit_01', (.40, .07, .16), kind=PILE), S(OX['men'])], women=[suit('toigo_female_double-breasted_suit', (.40, .07, .16), kind=PILE)], heel=.52, extra=dict(women=pumps((.16, .02, .05)))),
 'detective': dict(men=[suit('male_elegantsuit01'), S(OX['men']), HAT('fedora01', tint=(.30, .28, .27))], women=[suit('punkduck_winter_coat', (.66, .53, .36)), legs(TIGHT, (.20, .20, .23), size='mid'), boots('women', over=2), HAT('fedora01', tint=(.36, .27, .18))]),
 'sequin': dict(men=[suit('toigo_suit_with_jacket_and_bowtie', (.72, .55, .26), kind=SHINE), S(OX['men'])], women=[suit('punkduck_black_cocktail_dress', (.74, .56, .28), kind=SHINE)], heel=.56, extra=dict(women=both(pumps((.55, .38, .14)), rings))),
 'star': dict(men=[suit('toigo_suit_with_jacket_and_bowtie'), S(OX['men'])], women=[suit('mindfront_f_dress_09', (.68, .05, .08))], heel=.56, extra=dict(women=both(pumps((.40, .02, .03)), rings))),
 'wanderer': dict(men=[top('elvs_male_boho_top1'), legs('toigo_wool_pants'), S('punkduck_medieval_boots', size='big', most=3000)], women=[top('elvs_ruffle_sleeve_peasant_blouse_1', over=0), legs('toigo_long_full_skirt', over=1, most=5000), S('punkduck_medieval_boots', size='big', most=3000)]),
 'rival': dict(men=[top('mindfront_knitted_sweater_02', (.20, .32, .36)), legs(TROU, (.17, .17, .20)), S('punkduck_riding_boots', size='big', most=3000, over=-1)], women=[top('mindfront_knitted_sweater_02', (.20, .32, .36)), legs(TIGHT, (.17, .17, .20)), S('punkduck_riding_boots', size='big', most=3000, over=1)]),
 'raider': dict(men=[top(SHIRT, (.50, .38, .26)), legs('cortu_cargo_pants', (.32, .27, .21)), boots('men'), HAT('elvs_male_trilby_hat')], women=[top('punkduck_sleeveless_shirt', (.30, .42, .42)), legs('cortu_cargo_pants', (.32, .27, .21)), boots('women')], extra=dict(men=guns(-1), women=guns(1, -1))),
 'outlaw': dict(men=[top(SHIRT, (.36, .16, .13)), legs('elvs_male_trouser_with_chain'), S('punkduck_riding_boots', size='big', most=3000, over=-1), HAT('fedora01', tint=(.24, .17, .12))], women=[top('punkduck_lace_up_blouse'), legs('elvs_jeans_bootcut'), boots('women'), HAT('fedora01', tint=(.24, .17, .12))], extra=dict(men=guns(-1), women=guns(-1))),
 'warrior': dict(men=[suit('rehmanpolanski_viking_tunic', over=2, most=8000), legs('rehmanpolanski_viking_pants', size='mid'), S('rehmanpolanski_viking_boots', over=1, most=3500)], women=[suit('rehmanpolanski_viking_tunic', over=2, most=8000), legs('rehmanpolanski_viking_pants', size='mid'), S('rehmanpolanski_viking_boots', over=1, most=3500)]),
 'champion': dict(men=[suit('punkduck_winter_coat', (.34, .10, .30), over=2), legs(TROU, BLK), S('punkduck_winter_boots', size='big', most=3000, over=-1)], women=[suit('punkduck_winter_coat', (.34, .10, .30), over=2), legs(TIGHT, BLK), S('punkduck_winter_boots', size='big', most=3000, over=1)]),
}
LOOKS = list(W)
# Clothes seen only on people in the street.
W.update({
 'Polo': dict(men=[top('namuhekam_male_polo_shirt', (.16, .38, .42)), legs(TROU, (.56, .48, .36)), S(OX['men'])]),
 'Hoodie': dict(men=[top(HOOD, (.46, .26, .40)), legs(JEANS, (.18, .19, .22)), S(SNEAK, kind=CLOTH)]),
 'Elder': dict(men=[top('toigo_fisherman_sweater'), legs(TROU, (.42, .40, .37)), S(OX['men'])], women=[top('mindfront_cardigan_long_open_front', (.48, .50, .58), over=2), G('mindfront_tank_top_01', 0, over=1), legs('mindfront_female_trousers_1', (.30, .30, .34)), S('toigo_flats')]),
 'Waistcoat': dict(men=[top('elvs_male_shirt_tie_tucked1', over=0), legs('elvs_male_trouser'), S(OX['men'])]),
 'Denim': dict(women=[top('punkduck_v_neck_top', over=0), legs('elvs_jeans_straight_leg', over=1), S(SNEAK, kind=CLOTH)]),
 'Sundress': dict(women=[suit('toigo_halter_dress_midi'), S('toigo_ballet_flats')]),
 'Smart': dict(women=[suit('toigo_female_suit', (.28, .32, .44))], heel=.44, extra=dict(women=pumps((.05, .035, .04)))),
 'Formal': dict(women=[suit('toigo_shift_dress')], heel=.50, extra=dict(women=pumps((.10, .08, .09)))),
 'Police': dict(men=[top(SHIRT, (.30, .42, .60)), legs(TROU, (.13, .15, .24)), S(OX['men'], tint=BLK), HAT('mindfront_patrol_cap', tint=(.10, .12, .20))], extra=dict(men=badge)),
 'Swat': dict(men=[suit('elvs_male_coveralls_1', (.16, .18, .22)), boots('men')], extra=dict(men=helmet)),
})
def outfit(look, sex): return W[look][sex], W[look].get('heel', 0) if sex == 'women' else 0, W[look].get('extra', {}).get(sex)
import street as old
def T(name, wear_, skin, hair, eye, brow, col, **k): q = (old.BASE.get(name) or old.MORE[name])[1]; sex = name.split('/')[0]; return name, dict(wear=wear_, who=dict(sex=sex, race=q['race'], age=q['age'], muscle=q['muscle'], weight=q['weight'], face={**{n: v * .6 for n, v in AWAKE.items()}, **faces(sex, q['seed'])}, skin=skin, hair=hair, eye=eye, brow=brow, col=col, **k))
def faces(sex, seed): import numpy as np; r = np.random.default_rng(seed); return {k: float(r.uniform(.12, .35)) for k in r.choice(old.POOL[sex], 5, replace=False)}
JET, DARK, BROWN, FAIR, RED, GREY = (.10, .08, .07), (.17, .12, .09), (.31, .21, .14), (.68, .54, .36), (.46, .20, .10), (.62, .61, .59)
STREET = dict([
 T('men/Casual', 'casual', 'young_caucasian_male', ['short01'], 'brown', 'eyebrow009', DARK, stubble=.4), T('men/Casual2', 'layers', 'toigo_light_skin_male_freckles', ['short02'], 'blue', 'eyebrow012', FAIR),
 T('men/Suit', 'suit', 'young_african_male', [], 'brown', 'eyebrow009', JET, crop=.8), T('men/Punk', 'punk', 'toigo_light_skin_male_bronze', ['short02'], 'green', 'eyebrow008', RED, stubble=.3),
 T('men/Beach', 'beach', 'toigo_light_skin_male_bronze', ['cortu_short_messy_hair'], 'brown', 'eyebrow009', BROWN, stubble=.3), T('men/Adventurer', 'explorer', 'middleage_caucasian_male', ['short01', 'elvs_scruffy_beard1'], 'green', 'eyebrow008', RED),
 T('men/Worker', 'builder', 'middleage_african_male', [], 'brown', 'eyebrow009', JET, crop=.7, stubble=.4), T('men/Swat', 'Swat', 'young_caucasian_male', [], 'grey', 'eyebrow009', DARK, crop=.5), T('men/Police', 'Police', 'young_caucasian_male2', ['short01'], 'brown', 'eyebrow009', DARK),
 T('women/Casual', 'casual', 'young_caucasian_female', ['ponytail01'], 'brownlight', 'eyebrow003', BROWN), T('women/Formal', 'Formal', 'young_african_female', ['afro01'], 'brown', 'eyebrow002', JET),
 T('women/Punk', 'punk', 'toigo_light_skin_female_ginger', ['bob02'], 'green', 'eyebrow004', (.16, .34, .32)), T('women/Suit', 'suit', 'toigo_light_skin_with_natural_makeup', ['toigo_blunt_bob'], 'blue', 'eyebrow010', FAIR),
 T('women/Worker', 'builder', 'young_asian_female', ['ponytail01'], 'brown', 'eyebrow011', DARK), T('women/Soldier', 'commando', 'toigo_light_skin_female_bronze', ['ponytail01'], 'brown', 'eyebrow003', BROWN),
 T('men/Sport', 'sport', 'young_african_male', ['afro01'], 'brown', 'eyebrow009', JET), T('men/Polo', 'Polo', 'middleage_asian_male', ['short04'], 'brown', 'eyebrow008', JET),
 T('men/Hoodie', 'Hoodie', 'young_asian_male', ['cortu_short_messy_hair'], 'brown', 'eyebrow008', JET), T('men/Elder', 'Elder', 'old_caucasian_male', ['short01'], 'grey', 'eyebrow012', GREY),
 T('men/Waistcoat', 'Waistcoat', 'middleage_caucasian_male', ['short04'], 'brown', 'eyebrow009', DARK, stubble=.4), T('men/Shore', 'beach', 'toigo_light_skin_male_freckles', ['short02'], 'lightblue', 'eyebrow012', FAIR),
 T('women/Sport', 'sport', 'young_african_female', ['ponytail01'], 'brown', 'eyebrow002', JET), T('women/Sundress', 'Sundress', 'toigo_light_skin_female_freckles', ['long01'], 'green', 'eyebrow004', RED),
 T('women/Denim', 'Denim', 'middleage_african_female', ['elvs_micky_afro'], 'brown', 'eyebrow002', JET), T('women/Cardigan', 'layers', 'cutoff3d_indian_female_skin', ['braid01'], 'brown', 'eyebrow002', DARK),
 T('women/Smart', 'Smart', 'young_asian_female', ['o4saken_chinesebob01'], 'brown', 'eyebrow011', JET), T('women/Elder', 'Elder', 'old_caucasian_female', ['bob02'], 'grey', 'eyebrow010', GREY),
])
