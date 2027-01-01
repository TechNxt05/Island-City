/** A person made in the character creator, written as one line of text that fits in a save: "me/x=w,f=nadia,hair=waves,...". */
import type { RGB } from './looks';
/** Sliders run from -1 to 1. Head shapes only from 0. */
export const FACE = { head: ['oval', 'round', 'square', 'long', 'heart', 'pear', 'diamond'], face: ['jaw', 'chin', 'chinw', 'cheek', 'cheekv', 'fat', 'fore', 'age'], nose: ['nosew', 'nosel', 'nosed', 'hump', 'tip', 'nostril'], eyes: ['eyes', 'tilt', 'open', 'gap', 'fold', 'browy', 'browa'], lips: ['upper', 'lower', 'mouthw', 'smile', 'bow'], body: ['muscle', 'weight', 'shoulders', 'hips', 'neck', 'tall'] } as const;
export const SLIDERS: string[] = Object.values(FACE).flat();
/** Pieces, by the slot they take. An empty slot is ''. */
export const PIECES = ['hair', 'beard', 'moustache', 'brow', 'lash', 'top', 'jacket', 'legs', 'full', 'shoes', 'hat', 'glasses', 'jewel'] as const; export type Slot = (typeof PIECES)[number];
/** Colours: 0 leaves a piece as it was made. */
export const COLOURED = ['hair', 'top', 'jacket', 'legs', 'full', 'shoes', 'hat', 'glasses'] as const;
/** Strengths from 0 to 1. */
export const PAINTS = ['gloss', 'liner', 'blush', 'freckles', 'stubble', 'shadowk', /* trimmed beards, and how grey they are */ 'trim', 'tash', 'goat', 'grey'] as const;
export interface Recipe { sex: 'men' | 'women'; /** Whose face it starts from. */ face: string; skin: number; eye: number; lips: number; shadow: number; shape: Record<string, number>; wear: Record<Slot, string>; dye: Record<string, number>; paint: Record<string, number> }
export const HAIR: { name: string; rgb: RGB }[] = [['Jet black', 26, 22, 21], ['Dark brown', 48, 33, 26], ['Brown', 80, 54, 37], ['Chestnut', 104, 58, 36], ['Auburn', 124, 50, 28], ['Copper', 190, 84, 38], ['Honey', 158, 112, 66], ['Blonde', 198, 158, 106], ['Platinum', 230, 208, 170], ['Grey', 150, 148, 146], ['White', 224, 222, 218], ['Rose', 206, 104, 128], ['Red', 150, 24, 30], ['Violet', 106, 62, 140], ['Blue', 44, 82, 150], ['Teal', 34, 118, 116], ['Green', 66, 116, 70]].map(([name, ...c]) => ({ name: name as string, rgb: c as unknown as RGB }));
export const LIPS: { name: string; rgb: RGB | null }[] = [{ name: 'Bare', rgb: null }, ...[['Nude', 186, 116, 98], ['Rose', 196, 88, 98], ['Pink', 214, 84, 124], ['Coral', 222, 92, 74], ['Red', 176, 16, 30], ['Wine', 108, 18, 42], ['Berry', 138, 30, 84], ['Brown', 122, 66, 50], ['Black', 34, 24, 30]].map(([name, ...c]) => ({ name: name as string, rgb: c as unknown as RGB }))];
export const SHADOWS: { name: string; rgb: RGB | null }[] = [{ name: 'None', rgb: null }, ...[['Smoke', 46, 40, 46], ['Brown', 96, 62, 46], ['Bronze', 158, 100, 56], ['Gold', 206, 160, 88], ['Rose', 190, 98, 104], ['Plum', 98, 48, 96], ['Blue', 54, 84, 148], ['Emerald', 34, 108, 84]].map(([name, ...c]) => ({ name: name as string, rgb: c as unknown as RGB }))];
/** Face and build that some of them start with. */
const BUILD: Record<string, Record<string, number>> = { dhoni: { muscle: 0.55, weight: 0.12, shoulders: 0.3, neck: 0.3, smile: 0.25, tall: 0.1 } };
/** What each person of the creator starts out as. */
type Start = [sex: 'men' | 'women', skin: number, eye: number, hair: string, hairC: number, brow: string, wear: Partial<Record<Slot, string>>];
export const STARTS: Record<string, Start> = {
  dhoni: ['men', 10, 9, 'crop', 1, 'brow9', { top: 'india', legs: 'teamblue', shoes: 'runners' }],
  leo: ['men', 0, 1, 'tousled', 3, 'brow9', { top: 'hoodie', legs: 'jeans', shoes: 'sneakers' }], diego: ['men', 5, 0, 'messy', 2, 'brow9', { beard: 'viking', top: 'shirt', legs: 'cargo', shoes: 'bikers' }], rafe: ['men', 4, 8, 'crop', 2, 'brow8', { top: 'knit', legs: 'trousers', shoes: 'riding' }], bram: ['men', 4, 4, '', 3, 'brow9', { beard: 'viking', moustache: 'walrus', full: 'tunic', legs: 'trousers', shoes: 'buckled' }], marcus: ['men', 9, 0, '', 1, 'brow9', { full: 'breasted', shoes: 'oxfords' }], kenji: ['men', 6, 0, 'swept', 1, 'brow8', { top: 'biker', legs: 'jeans', shoes: 'bikers' }], rowan: ['men', 0, 2, 'curtain', 17, 'brow12', { top: 'boho', legs: 'wool', shoes: 'buckled' }],
  nadia: ['women', 4, 2, 'braid', 3, 'brow3', { top: 'sleeveless', legs: 'cargo', shoes: 'bikers' }], mei: ['women', 5, 0, 'fringe', 1, 'brow11', { top: 'hoodie', legs: 'skinny', shoes: 'runners' }], elena: ['women', 3, 5, 'long', 8, 'brow10', { full: 'pantsuit2', shoes: 'heels' }], freya: ['women', 0, 7, 'waves', 9, 'brow12', { top: 'knit', legs: 'slim', shoes: 'riding' }], juno: ['women', 2, 2, 'spikes', 6, 'brow4', { top: 'biker', legs: 'skinny', shoes: 'bikers' }], zara: ['women', 9, 0, 'wavybob', 2, 'brow2', { full: 'halter', shoes: 'flats' }], priya: ['women', 7, 0, 'pony', 1, 'brow2', { top: 'vneck', legs: 'maxi', shoes: 'ballet' }],
};
/** Faces of people who really live. They get no love stories, and nobody is given their face by chance. */
export const REAL = ['dhoni'];
export const REAL_NAMES: Record<string, string> = { dhoni: 'MS Dhoni' };
/** Trimmed beards, drawn on the skin. */
export const BEARDS: [string, Record<string, number>][] = [['Clean-shaven', {}], ['Stubble', { stubble: 0.8 }], ['Short beard', { trim: 1 }], ['Moustache', { tash: 1, stubble: 0.35 }], ['French beard', { goat: 1, stubble: 0.3 }], ['Salt and pepper', { trim: 0.95, grey: 0.85 }]];
export const beardOf = (r: Recipe) => BEARDS.findIndex(([, b]) => ['stubble', 'trim', 'tash', 'goat', 'grey'].every((k) => Math.abs((r.paint[k] ?? 0) - (b[k] ?? 0)) < 0.01));
export function shave(r: Recipe, i: number) { for (const k of ['stubble', 'trim', 'tash', 'goat', 'grey']) r.paint[k] = BEARDS[i][1][k] ?? 0; r.wear.beard = r.wear.moustache = ''; }
/** Ready-made choices for MS Dhoni: what he wears, and his hair over the years. */
export const KITS: [string, Partial<Record<Slot, string>>, Record<string, number>?][] = [['India jersey', { top: 'india', legs: 'teamblue', shoes: 'runners' }], ['Chennai jersey', { top: 'csk', legs: 'teamyellow', shoes: 'runners' }], ['India, with cap', { top: 'india', legs: 'teamblue', shoes: 'runners', hat: 'bluecap' }], ['Chennai, with cap', { top: 'csk', legs: 'teamyellow', shoes: 'runners', hat: 'yellowcap' }], ['Test whites', { top: 'polo', legs: 'teamblue', shoes: 'sneakers' }, { top: 10, legs: 10 }], ['Training', { top: 'tee', legs: 'teamblue', shoes: 'runners' }, { top: 12, legs: 12 }], ['Suit', { full: 'suit', shoes: 'oxfords' }], ['Leather jacket', { top: 'biker', legs: 'jeans', shoes: 'sneakers' }], ['Everyday', { top: 'polo', legs: 'jeans', shoes: 'sneakers' }]];
export function outfit(r: Recipe, i: number) { for (const s of ['top', 'jacket', 'legs', 'full', 'shoes', 'hat'] as Slot[]) { r.wear[s] = KITS[i][1][s] ?? ''; delete r.dye[s]; const d = KITS[i][2]?.[s]; if (d) r.dye[s] = d; } }
export const wearing = (r: Recipe) => KITS.findIndex(([, k]) => (['top', 'legs', 'full', 'hat'] as Slot[]).every((s) => r.wear[s] === (k[s] ?? '')));
export const CUTS: [string, string, number][] = [['Short', 'crop', 1], ['Fringe', 'tousled', 1], ['Spiky', 'spikes', 1], ['Long, 2007', 'sleek', 2], ['Shaved', '', 1]];
export const SUNNIES: [string, string][] = [['', 'None'], ['aviator', 'Aviator'], ['wayfarer', 'Classic'], ['sporty', 'Sports'], ['moon', 'Round']];
const none = () => Object.fromEntries(PIECES.map((p) => [p, ''])) as Record<Slot, string>;
export function fresh(face: string): Recipe { const [sex, skin, eye, hair, hc, brow, wear] = STARTS[face]; return { sex, face, skin, eye, lips: 0, shadow: 0, shape: { ...BUILD[face] }, wear: { ...none(), hair, brow, lash: sex === 'women' ? 'lash2' : 'lash1', ...wear }, dye: { hair: hc }, paint: face === 'bram' || face === 'marcus' ? { stubble: 0.5 } : {} }; }
const ID = /^[a-z0-9]{1,14}$/, whole = (v: string | undefined, top: number) => { const n = Number(v); return Number.isInteger(n) && n >= 0 && n <= top ? n : 0; };
export const isMade = (s: unknown): s is string => typeof s === 'string' && s.startsWith('me/');
/** Same person, same text: only what differs from nothing is written, in a fixed order. */
export function writeRecipe(r: Recipe) { const o = [`x=${r.sex === 'men' ? 'm' : 'w'}`, `f=${r.face}`, `s=${r.skin}`, `e=${r.eye}`]; if (r.lips) o.push(`l=${r.lips}`); if (r.shadow) o.push(`w=${r.shadow}`); for (const p of PIECES) if (r.wear[p]) o.push(`${p}=${r.wear[p]}${r.dye[p] ? '.' + r.dye[p] : ''}`); if (!r.wear.hair && r.dye.hair) o.push(`hc=${r.dye.hair}`); for (const k of SLIDERS) { const v = Math.round((r.shape[k] ?? 0) * 100); if (v) o.push(`${k}=${v}`); } for (const k of PAINTS) { const v = Math.round((r.paint[k] ?? 0) * 100); if (v) o.push(`${k}=${v}`); } return 'me/' + o.join(','); }
/** Reads a made person. Anything unknown is left out, and nobody goes without clothes. */
export function readRecipe(s: unknown): Recipe | null {
  if (!isMade(s) || s.length > 1200) return null; const m = new Map(s.slice(3).split(',').map((p) => { const i = p.indexOf('='); return [p.slice(0, i), p.slice(i + 1)] as [string, string]; })), sex = m.get('x') === 'm' ? 'men' : m.get('x') === 'w' ? 'women' : null, face = m.get('f') ?? ''; if (!sex || !Object.hasOwn(STARTS, face) || STARTS[face][0] !== sex) return null;
  const r: Recipe = { sex, face, skin: whole(m.get('s'), 10), eye: whole(m.get('e'), 9), lips: whole(m.get('l'), LIPS.length - 1), shadow: whole(m.get('w'), SHADOWS.length - 1), shape: {}, wear: none(), dye: { hair: whole(m.get('hc'), HAIR.length) }, paint: {} };
  for (const p of PIECES) { const [id, c] = (m.get(p) ?? '').split('.'); if (ID.test(id)) { r.wear[p] = id; if (c) r.dye[p] = whole(c, 40); } }
  for (const k of SLIDERS) { const v = Number(m.get(k)); if (v) r.shape[k] = Math.max(FACE.head.includes(k as never) ? 0 : -1, Math.min(1, v / 100)); } for (const k of PAINTS) { const v = Number(m.get(k)); if (v) r.paint[k] = Math.max(0, Math.min(1, v / 100)); }
  return dressed(r);
}
/** Outfits that come with their own trousers or skirt replace top and legs; otherwise there is always a top and something below. */
export const partial = (full: string) => full === 'tunic';
export function dressed(r: Recipe): Recipe { const w = r.wear; if (w.full) { w.top = w.jacket = ''; if (!partial(w.full)) w.legs = ''; } else if (!w.top) w.top = r.sex === 'men' ? 'tee' : 'vneck'; if ((!w.full || partial(w.full)) && !w.legs) w.legs = r.sex === 'men' ? 'jeans' : 'slim'; if (!w.brow) w.brow = 'brow3'; if (!w.lash) w.lash = 'lash1'; return r; }
/** Somebody new, picked at random but sensibly. `of` lists what can be worn in a slot. */
export function surprise(sex: 'men' | 'women', of: (slot: Slot) => string[], rnd = Math.random): Recipe {
  const any = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)], r = fresh(any(Object.keys(STARTS).filter((k) => STARTS[k][0] === sex && !REAL.includes(k)))), maybe = (k: number, s: Slot) => (rnd() < k ? any(of(s)) ?? '' : ''); r.skin = Math.floor(rnd() * 11); r.eye = Math.floor(rnd() * 10); r.wear.hair = any(of('hair')); r.wear.brow = any(of('brow')); r.dye = { hair: 1 + Math.floor(rnd() * (rnd() < 0.85 ? (r.skin > 5 ? 3 : 10) : HAIR.length)) };
  for (const k of [...FACE.face.slice(0, 5), ...FACE.nose, ...FACE.eyes, ...FACE.lips]) r.shape[k] = Math.round((rnd() - rnd()) * 45) / 100; r.shape[any(FACE.head)] = Math.round(rnd() * 60) / 100; for (const k of FACE.body) r.shape[k] = Math.round((rnd() - rnd()) * 60) / 100; r.wear.beard = r.wear.moustache = ''; r.paint = {};
  if (sex === 'men') { r.wear.beard = maybe(0.25, 'beard'); r.paint.stubble = rnd() < 0.4 ? 0.5 : 0; } else { r.lips = rnd() < 0.7 ? 1 + Math.floor(rnd() * 8) : 0; r.paint.gloss = rnd() < 0.5 ? 0.7 : 0; r.shadow = rnd() < 0.4 ? 1 + Math.floor(rnd() * 6) : 0; r.paint.liner = rnd() < 0.5 ? 0.7 : 0; r.paint.blush = 0.3; }
  const w = r.wear; w.full = maybe(0.3, 'full'); w.top = any(of('top')); w.legs = any(of('legs')); w.jacket = maybe(0.2, 'jacket'); w.shoes = any(of('shoes')); w.hat = maybe(0.18, 'hat'); w.glasses = maybe(0.2, 'glasses'); w.jewel = maybe(0.3, 'jewel'); return dressed(r);
}
/** Ready characters that were made in the creator. */
export const GUESTS: { id: string; name: string; note: string; look: string }[] = [
  { id: 'sienna', name: 'Sienna', note: 'Blue fedora, strong arms, big smile', look: 'me/x=w,f=freya,s=0,e=6,l=4,hair=waves.1,brow=brow12,lash=lash2,top=sleeveless.8,legs=slim.9,shoes=riding,hat=fedora.12,jewel=earrings,jaw=-70,chinw=-45,cheek=-100,cheekv=-5,fat=-65,fore=25,age=-80,nosew=-20,nosel=20,upper=-35,lower=-40,mouthw=-20,smile=40,muscle=100,weight=-60,hips=10,tall=50' },
];
const CARD = 'Island City character';
const tidy = (s: string) => s.replace(/[^\p{L}\p{M}\p{N} .'’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim();
/** A character as text that can be sent to somebody: "Island City character: Name | me/x=w,...". */
export const writeCard = (name: string, look: string) => `${CARD}: ${tidy(name) || 'Guest'} | ${look}`;
/** Finds the character in a message, whatever was written round it. */
export function readCard(text: unknown): { name: string; look: string } | null { if (typeof text !== 'string' || text.length > 5000) return null; const at = text.search(/me\/x=[mw],/); if (at < 0) return null; const r = readRecipe(text.slice(at).match(/^me\/[a-z0-9=.,\-]+/)![0].replace(/[.,]+$/, '')), name = text.slice(0, at).match(/character:\s*([^|\n]{1,40})\|\s*$/i)?.[1] ?? ''; return r ? { name: tidy(name) || 'Guest', look: writeRecipe(r) } : null; }
