/** Who the player can be and what they can wear. A look is written "person/outfit" or "person/outfit/colour". */
import { isMade, readRecipe, writeRecipe } from './recipe';
export type RGB = [number, number, number];
export interface Person { id: string; name: string; sex: 'men' | 'women'; note: string; /** The outfit they arrive in and always own. */ own?: string; /** Somebody who really lives: no love stories about them. */ real?: boolean }
export const PEOPLE: Person[] = [
  { id: 'leo', name: 'Leo', sex: 'men', note: 'Tousled hair, new in town' }, { id: 'elena', name: 'Elena', sex: 'women', note: 'Long fair hair, never late' }, { id: 'mei', name: 'Mei', sex: 'women', note: 'Short bob, sharp eye' },
  { id: 'diego', name: 'Diego', sex: 'men', note: 'Messy hair and a full beard' }, { id: 'nadia', name: 'Nadia', sex: 'women', note: 'Long braid, maps old ruins', own: 'raider' }, { id: 'rafe', name: 'Rafe', sex: 'men', note: 'Stubble and a steady hand', own: 'outlaw' },
  { id: 'freya', name: 'Freya', sex: 'women', note: 'Silver-blonde, never beaten', own: 'champion' }, { id: 'bram', name: 'Bram', sex: 'men', note: 'Great beard, quiet voice', own: 'warrior' }, { id: 'juno', name: 'Juno', sex: 'women', note: 'Copper spikes, loves a dare', own: 'rival' },
];
/** Who takes over in saves from when there were fourteen people. */
const GONE: Record<string, string> = { marcus: 'diego', kenji: 'leo', rowan: 'leo', zara: 'nadia', priya: 'mei' };
export interface Wear { id: string; name: string; /** Name on the women, where the clothes differ. */ her?: string; price: number; /** Whose version can be dyed. */ dye: 'all' | 'women' | 'none' }
export const WEARS: Wear[] = [
  { id: 'casual', name: 'Hoodie and jeans', her: 'Polo and jeans', price: 0, dye: 'all' }, { id: 'layers', name: 'Field jacket', her: 'Cardigan', price: 0, dye: 'all' }, { id: 'sport', name: 'Tracksuit', price: 0, dye: 'all' }, { id: 'beach', name: 'Beach day', price: 250, dye: 'all' },
  { id: 'punk', name: 'Leather jacket', her: 'Red leather', price: 400, dye: 'women' }, { id: 'explorer', name: 'Explorer', price: 400, dye: 'all' }, { id: 'builder', name: 'Hard hat', price: 400, dye: 'all' }, { id: 'suit', name: 'Sharp suit', her: 'Trouser suit', price: 900, dye: 'all' }, { id: 'gala', name: 'Dinner jacket', her: 'Evening dress', price: 1200, dye: 'all' }, { id: 'commando', name: 'Commando', price: 1500, dye: 'none' },
  { id: 'leather', name: 'Midnight leather', price: 1600, dye: 'all' }, { id: 'ivory', name: 'Ivory suit', price: 1800, dye: 'all' }, { id: 'velvet', name: 'Velvet blazer', her: 'Velvet suit', price: 2000, dye: 'all' }, { id: 'detective', name: 'Detective', price: 0, dye: 'all' }, { id: 'sequin', name: 'Sequin jacket', her: 'Sequin dress', price: 2600, dye: 'all' }, { id: 'star', name: 'Black tie', her: 'Red carpet', price: 0, dye: 'all' },
  { id: 'wanderer', name: 'Traveller', price: 600, dye: 'all' }, { id: 'rival', name: 'Cable knit', price: 800, dye: 'all' }, { id: 'raider', name: 'Ruin hunter', price: 1400, dye: 'all' }, { id: 'outlaw', name: 'Gunslinger', price: 1400, dye: 'all' }, { id: 'warrior', name: 'Mail and leather', price: 1800, dye: 'all' }, { id: 'champion', name: 'Winter coat', price: 2200, dye: 'all' },
];
export const DYES: { name: string; rgb: RGB }[] = [{ name: 'Charcoal', rgb: [58, 60, 68] }, { name: 'Cream', rgb: [214, 204, 184] }, { name: 'Brick', rgb: [158, 58, 46] }, { name: 'Mustard', rgb: [196, 146, 52] }, { name: 'Forest', rgb: [54, 96, 70] }, { name: 'Petrol', rgb: [44, 104, 122] }, { name: 'Navy', rgb: [48, 62, 108] }, { name: 'Plum', rgb: [112, 58, 98] }, { name: 'Black', rgb: [30, 30, 35] }, { name: 'White', rgb: [240, 238, 232] }, { name: 'Red', rgb: [172, 16, 28] }, { name: 'Midnight', rgb: [24, 34, 82] }, { name: 'Gold', rgb: [206, 158, 74] }, { name: 'Silver', rgb: [186, 190, 198] }];
export const FREE = WEARS.filter((w) => !w.price).map((w) => w.id), START = 'leo/casual';
/** Whether a person may wear an outfit, given what has been bought. */
export const owns = (p: Person, w: Wear, bought: string[]) => !w.price || p.own === w.id || bought.includes(w.id);
export interface Look { who: Person; wear: Wear; /** 0 is the outfit's own colour. */ dye: number }
export const wearName = (w: Wear, p: Person) => (p.sex === 'women' && w.her) || w.name;
export const canDye = (w: Wear, p: Person) => w.dye === 'all' || (w.dye === 'women' && p.sex === 'women');
/** Reads a look, or returns null when it is not one. */
export function readLook(s: unknown): Look | null {
  if (typeof s !== 'string') return null; const [a, b, c] = s.split('/'), who = PEOPLE.find((p) => p.id === a), wear = WEARS.find((w) => w.id === b); if (!who || !wear) return null; const n = Number(c ?? 0); return { who, wear, dye: canDye(wear, who) && Number.isInteger(n) && n > 0 && n <= DYES.length ? n : 0 };
}
export const writeLook = (l: Look) => `${l.who.id}/${l.wear.id}${l.dye && canDye(l.wear, l.who) ? '/' + l.dye : ''}`;
/** Outfits from before there were characters to choose. */
const OLD: Record<string, string> = { 'male-a': 'casual', 'male-b': 'layers', 'male-c': 'suit', 'male-d': 'punk', 'male-e': 'beach', 'male-f': 'explorer', 'female-a': 'casual', 'female-b': 'gala', 'female-c': 'suit', 'female-d': 'punk', 'female-e': 'builder', 'female-f': 'commando' };
/** Turns whatever a save holds into a look and the outfits owned. */
export function repairLooks(skin: unknown, skins: unknown): { skin: string; skins: string[] } {
  const own = new Set(FREE); for (const s of Array.isArray(skins) ? skins : []) { const id = typeof s === 'string' ? OLD[s] ?? s : ''; if (WEARS.some((w) => w.id === id)) own.add(id); }
  if (isMade(skin)) { const r = readRecipe(skin); if (r) return { skin: writeRecipe(r), skins: [...own] }; } if (typeof skin === 'string') { const [a, ...rest] = skin.split('/'); if (Object.hasOwn(GONE, a)) { if (a === 'rowan') own.add('wanderer'); skin = [GONE[a], ...rest].join('/'); } }
  const old = typeof skin === 'string' && OLD[skin] ? `${skin.startsWith('female') ? 'elena' : 'leo'}/${OLD[skin]}` : skin; let l = readLook(old) ?? readLook(START)!; if (!owns(l.who, l.wear, [...own])) l = { ...l, wear: WEARS[0], dye: 0 }; return { skin: writeLook(l), skins: [...own] };
}
