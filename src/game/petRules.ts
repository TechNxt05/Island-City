import { clamp, wrapAngle } from '../core/math';
/** Dogs and cats: what they are, what they cost, and how they grow fond of you. No rendering in here. */
export type PetKind = 'retriever' | 'husky' | 'shiba' | 'beagle' | 'dachshund' | 'kitty' | 'tux' | 'siamese';
export interface PetDef { id: PetKind; cat: boolean; name: string; price: number; note: string; /** Metres a second one step cycle covers at a walk and a run. */ gait: [number, number]; tall: number; long: number; top: number; /** Pitch of the voice, in hertz. */ voice: number; names: string[] }
const D = (id: PetKind, cat: boolean, name: string, price: number, gait: [number, number], tall: number, long: number, top: number, voice: number, note: string, names: string): PetDef => ({ id, cat, name, price, note, gait, tall, long, top, voice, names: names.split(' ') });
export const PET_DEFS: Record<PetKind, PetDef> = Object.fromEntries([
  D('retriever', false, 'Golden retriever', 900, [1.11, 2.57], 1.05, 1.6, 9.5, 300, 'Lives to bring things back.', 'Honey Biscuit Sunny Waffles'), D('husky', false, 'Husky', 1100, [0.61, 2.01], 0.74, 1, 10, 360, 'Blue eyes, white mask, never tired.', 'Blizzard Misty Comet Yuki'), D('shiba', false, 'Shiba', 800, [0.47, 1.58], 0.58, 0.8, 9, 430, 'Small, proud and curly at the back.', 'Maple Kiko Peanut Ginger'),
  D('beagle', false, 'Beagle', 650, [0.69, 1.52], 0.7, 1.1, 9, 410, 'Follows its nose, then follows you.', 'Pickles Bagel Scout Poppy'), D('dachshund', false, 'Dachshund', 600, [0.22, 0.68], 0.5, 1.2, 8, 520, 'Short legs, long body, big heart.', 'Noodle Pretzel Olive Fudge'),
  D('kitty', true, 'Ginger cat', 450, [0.47, 1.14], 0.5, 0.66, 9, 620, 'Warm, striped and always hungry.', 'Marmalade Pumpkin Mango Saffron'), D('tux', true, 'Tuxedo cat', 450, [0.47, 1.14], 0.5, 0.66, 9, 560, 'Dressed for dinner at any hour.', 'Domino Socks Inky Jazz'), D('siamese', true, 'Siamese cat', 750, [0.47, 1.14], 0.5, 0.66, 9, 700, 'Blue eyes, and an opinion on everything.', 'Mocha Pearl Sesame Luna'),
].map((d) => [d.id, d])) as Record<PetKind, PetDef>;
export const PET_IDS = Object.keys(PET_DEFS) as PetKind[], DOGS = PET_IDS.filter((k) => !PET_DEFS[k].cat), CATS = PET_IDS.filter((k) => PET_DEFS[k].cat);
/** One of your own. `bond` runs from 0 to 100; `last` holds the hour of play each kind of care last counted. */
export interface Pet { kind: PetKind; name: string; bond: number; last: Partial<Record<Care, number>> }
export type Care = 'stroke' | 'treat' | 'play' | 'belly' | 'brush' | 'hug' | 'sweet';
/** Ways to spoil them. */
export const PAMPER: { id: Exclude<Care, 'treat' | 'play'>; name: string; note: string }[] = [{ id: 'stroke', name: 'Stroke', note: 'A scratch behind the ears.' }, { id: 'belly', name: 'Rub the belly', note: 'Dogs melt. Cats decide.' }, { id: 'brush', name: 'Brush the coat', note: 'Until it shines.' }, { id: 'hug', name: 'A big hug', note: 'For those who trust you.' }, { id: 'sweet', name: 'Talk sweetly', note: 'Who is the best? Yes, you are.' }];
/** What it does next: runs a happy circle, asks for more, rubs round your legs, curls up, or has had enough. */
export type Mood = 'spin' | 'bow' | 'rub' | 'lie' | 'enough';
/** How an animal answers love. `trust` counts earlier kindness, `r` is a dice roll. */
export function react(cat: boolean, c: Care, trust: number, r: number): Mood {
  if (cat) return (c === 'belly' && r > 0.3 + trust * 0.2) || (c === 'hug' && r > 0.45 + trust * 0.2) ? 'enough' : c === 'brush' || c === 'belly' ? 'lie' : r < 0.6 ? 'rub' : 'lie';
  return c === 'hug' && trust < 1 && r > 0.8 ? 'enough' : c === 'belly' || c === 'brush' ? (r < 0.6 ? 'lie' : 'spin') : r < 0.45 ? 'spin' : r < 0.75 ? 'bow' : 'rub';
}
/** What that looks like, in words. */
export const TELLS: Record<Mood, [string, string]> = { spin: ['runs happy circles', 'chases its own tail'], bow: ['wants to play', 'wants to play'], rub: ['leans against your legs', 'purrs round your legs'], lie: ['flops down for more', 'purrs like a small engine'], enough: ['wriggles free, still wagging', 'has had enough, and tells you so'] };
export const MOST_PETS = 6, TREATS = { price: 15, n: 5 };
const GAIN: Record<Care, number> = { stroke: 3, treat: 5, play: 4, belly: 3, brush: 4, hug: 4, sweet: 2 }, REST: Record<Care, number> = { stroke: 20, treat: 45, play: 15, belly: 30, brush: 60, hug: 30, sweet: 20 };
/** Care counts again after a little while, so love takes time and not clicks. `now` is seconds of play. Returns what was gained. */
export function care(p: Pet, c: Care, now: number) { const l = p.last[c]; if (l != null && now >= l && now - l < REST[c]) return 0; p.last[c] = now; const was = p.bond; p.bond = Math.min(100, p.bond + GAIN[c]); return p.bond - was; }
export const LEVELS: [number, string][] = [[0, 'Shy'], [12, 'Curious'], [30, 'Friends'], [55, 'Best friends'], [85, 'Inseparable']];
export const level = (p: Pet) => LEVELS.reduce((a, [n], i) => (p.bond >= n ? i : a), 0);
/** Tricks come with trust. */
export type Trick = 'sit' | 'lie' | 'bow' | 'spin';
export const TRICKS: Record<Trick, { name: string; at: number }> = { sit: { name: 'Sit', at: 0 }, lie: { name: 'Lie down', at: 1 }, bow: { name: 'Bow', at: 2 }, spin: { name: 'Spin round', at: 3 } };
export const knows = (p: Pet, t: Trick) => level(p) >= TRICKS[t].at;
export function repairPets(v: unknown): Pet[] { return (Array.isArray(v) ? v : []).filter((p) => p && typeof p === 'object' && Object.hasOwn(PET_DEFS, p.kind) && typeof p.name === 'string').slice(0, MOST_PETS).map((p) => ({ kind: p.kind, name: p.name.slice(0, 14) || PET_DEFS[p.kind as PetKind].names[0], bond: Number.isFinite(p.bond) ? clamp(p.bond, 0, 100) : 0, last: {} })); }
/** Names nobody in the house has yet. */
export const freeNames = (k: PetKind, have: Pet[]) => PET_DEFS[k].names.filter((n) => !have.some((p) => p.name === n));
/** Place at heel: behind and to the left of somebody walking, so it is seen and not stepped on. */
export const heel = (x: number, z: number, yaw: number, off = 1) => ({ x: x + Math.sin(yaw - 2.1) * off * 1.35, z: z + Math.cos(yaw - 2.1) * off * 1.35 });
/** How fast to go for a place `d` metres off while the person moves at `v`. Keeps step with them and hurries when left behind. */
export function pace(d: number, v: number, top: number) { if (d < 0.35 && v < 0.4) return 0; return clamp(Math.max(v * (d > 0.9 ? 1.05 : 0.92), 0) + Math.max(0, d - 0.5) * 1.5, 0, top); }
/** Which move shows that speed, and how fast to run it. */
export function gaitOf(d: PetDef, v: number): ['idle' | 'walk' | 'run', number] { if (v < 0.12) return ['idle', 1]; const turn = Math.max(d.gait[0] * 1.9, 1.15); return v < turn ? ['walk', clamp(v / d.gait[0], 0.5, 2.2)] : ['run', clamp(v / d.gait[1], 0.55, 2.3)]; }
/** A thrown ball: where it is after `t` seconds, bouncing on level ground. */
export function ballAt(from: { x: number; y: number; z: number }, v: { x: number; y: number; z: number }, t: number, floor: number): { x: number; y: number; z: number; still: boolean } {
  let y = from.y, vy = v.y, k = 1, x = from.x, z = from.z, left = t; for (let i = 0; i < 5; i++) { const r = 0.07, h = y - floor - r, fall = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * 9.81 * Math.max(0, h)))) / 9.81; if (left < fall) return { x: x + v.x * k * left, y: y + vy * left - 4.905 * left * left, z: z + v.z * k * left, still: false }; x += v.x * k * fall; z += v.z * k * fall; left -= fall; vy = Math.abs(vy - 9.81 * fall) * 0.5; y = floor + r; k *= 0.6; } return { x, y, z, still: true };
}
export const turnTo = (yaw: number, to: number, most: number) => yaw + clamp(wrapAngle(to - yaw), -most, most);
