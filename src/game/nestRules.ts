import { clamp } from '../core/math';

/** Rules for the homes you can buy, extend and furnish. No rendering, so all of it can be tested. */
export interface Address { id: string; name: string; about: string; price: number; /** Most rooms it can have. */ max: number; /** Price of each new room. */ room: number; x: number; z: number; yaw: number; /** What the windows look onto. Otherwise the city. */ view?: 'street' | 'alps' | 'sea' }
export const NESTS: Address[] = [
  { id: 'nestroom', name: 'Paper Lantern Room', about: 'One small room above Kaleido Row.', price: 2500, max: 2, room: 1500, x: 171.6, z: 197, yaw: Math.PI / 2 },
  { id: 'nestattic', name: 'Auberon Attic', about: 'A flat under the rooftops of the old avenue.', price: 9000, max: 3, room: 3000, x: -106, z: 31.4, yaw: 0 },
  { id: 'nestloft', name: 'Beacon Loft', about: 'A flat over the great screens downtown.', price: 24000, max: 4, room: 5000, x: 49, z: 76, yaw: -Math.PI / 2 },
  { id: 'nestcottage', name: 'Maple Cottage', about: 'A family house on a leafy street.', price: 38000, max: 5, room: 6000, x: 13, z: -211, yaw: 0, view: 'street' },
  { id: 'nestchalet', name: 'Mirror Lake Chalet', about: 'Timber, snow and the mountain at your window.', price: 70000, max: 6, room: 8000, x: 295.2, z: -620.2, yaw: 0, view: 'alps' },
  { id: 'nestbeach', name: 'Driftwood Villa', about: 'A villa on Sunset Beach, steps from the sea.', price: 110000, max: 6, room: 10000, x: -92, z: 806, yaw: 0, view: 'sea' },
];
export const nestById = (id: string) => NESTS.find((n) => n.id === id);

/** A home is up to six rooms, three across and two deep. The front door is in the middle at the front (+z). */
export const CW = 7, CD = 6.5, HALL = 1, WALL = 0.12, NH = 2.9;
/** How far right of the front door the home book lies. */
export const BOOK_X = 2.35;
export const cellMid = (c: number) => ({ x: ((c % 3) - 1) * CW, z: c < 3 ? CD / 2 : -CD / 2 });
export const beside = (c: number) => { const o: number[] = []; if (c % 3) o.push(c - 1); if (c % 3 < 2) o.push(c + 1); o.push(c < 3 ? c + 3 : c - 3); return o; };
export const cellAt = (x: number, z: number) => (Math.abs(x) > CW * 1.5 || Math.abs(z) > CD ? -1 : clamp(Math.floor(x / CW + 1.5), 0, 2) + (z >= 0 ? 0 : 3));

export type Room = 'living' | 'bedroom' | 'kitchen' | 'bathroom' | 'study' | 'games' | 'gym' | 'empty';
export type Shelf = 'Beds and storage' | 'Sofas and chairs' | 'Kitchen and dining' | 'Bathroom' | 'Fun and fitness' | 'Lights and plants' | 'Walls and floors';
export type Use = 'sleep' | 'wear' | 'eat' | 'cook' | 'rest' | 'tv' | 'music' | 'piano' | 'wash' | 'pool' | 'arcade' | 'run' | 'lift' | 'stars' | 'fish' | 'desk' | 'fire' | 'read';
/** Half width, half depth and height, facing +z. A rug lies under things and a picture hangs on a wall. */
export interface Piece { id: string; name: string; shelf: Shelf; price: number; w: number; d: number; h: number; on?: 'rug' | 'wall'; use?: Use; text?: string; /** Comes in colours. */ dye?: boolean; soft?: boolean }
const P = (id: string, name: string, shelf: Shelf, price: number, w: number, d: number, h: number, o: Partial<Piece> = {}): Piece => ({ id, name, shelf, price, w, d, h, ...o });
const S = { b: 'Beds and storage', s: 'Sofas and chairs', k: 'Kitchen and dining', a: 'Bathroom', f: 'Fun and fitness', l: 'Lights and plants', w: 'Walls and floors' } as const;
export const PIECES: Piece[] = [
  P('single', 'Single bed', S.b, 180, 0.55, 1.05, 0.55, { use: 'sleep', text: 'Sleep and save', dye: true }), P('double', 'Double bed', S.b, 480, 0.95, 1.1, 0.6, { use: 'sleep', text: 'Sleep and save', dye: true }), P('canopy', 'Four-poster bed', S.b, 1900, 1.05, 1.15, 0.6, { use: 'sleep', text: 'Sleep and save', dye: true }),
  P('wardrobe', 'Wardrobe', S.b, 320, 0.75, 0.32, 2.1, { use: 'wear', text: 'Change clothes' }), P('dresser', 'Dressing table', S.b, 360, 0.6, 0.28, 0.8, { use: 'wear', text: 'Change clothes' }), P('nightstand', 'Bedside table and lamp', S.b, 120, 0.26, 0.24, 0.55), P('chest', 'Chest of drawers', S.b, 240, 0.55, 0.27, 0.9), P('shelf', 'Bookshelf', S.b, 260, 0.55, 0.2, 2, { use: 'read', text: 'Read a book' }),
  P('sofa', 'Sofa', S.s, 420, 1.05, 0.48, 0.8, { use: 'rest', text: 'Rest', dye: true }), P('longsofa', 'Long sofa', S.s, 780, 1.45, 0.5, 0.8, { use: 'rest', text: 'Rest', dye: true }), P('armchair', 'Armchair', S.s, 220, 0.48, 0.46, 0.85, { use: 'rest', text: 'Rest', dye: true }), P('egg', 'Hanging egg chair', S.s, 540, 0.55, 0.55, 1.9, { use: 'rest', text: 'Rest', dye: true }), P('beanbag', 'Bean bag', S.s, 90, 0.45, 0.45, 0.6, { use: 'rest', text: 'Rest', dye: true }), P('coffee', 'Coffee table', S.s, 160, 0.6, 0.35, 0.42), P('tv', 'Television', S.s, 650, 0.9, 0.24, 1.4, { use: 'tv', text: 'Watch television' }), P('fire', 'Fireplace', S.s, 1400, 0.85, 0.26, 2.2, { use: 'fire', text: 'Warm yourself' }),
  P('counter', 'Kitchen counter and sink', S.k, 520, 0.9, 0.32, 0.95), P('cooker', 'Cooker', S.k, 480, 0.35, 0.32, 0.95, { use: 'cook', text: 'Cook a meal' }), P('fridge', 'Fridge', S.k, 620, 0.38, 0.36, 1.85, { use: 'eat', text: 'Take a snack' }), P('island', 'Kitchen island', S.k, 900, 1, 0.45, 0.95), P('dining', 'Dining table for four', S.k, 560, 0.95, 0.95, 0.76, { dye: true }), P('stool', 'Bar stool', S.k, 70, 0.22, 0.22, 0.75, { dye: true }), P('grand', 'Marble table for six', S.k, 2400, 1.35, 1, 0.76, { dye: true }),
  P('bath', 'Bathtub', S.a, 700, 0.85, 0.42, 0.6, { use: 'wash', text: 'Take a bath' }), P('shower', 'Glass shower', S.a, 640, 0.5, 0.5, 2.15, { use: 'wash', text: 'Take a shower' }), P('basin', 'Basin and mirror', S.a, 280, 0.45, 0.26, 0.9), P('loo', 'Toilet', S.a, 150, 0.22, 0.36, 0.8), P('hottub', 'Hot tub', S.a, 3600, 1, 1, 0.8, { use: 'wash', text: 'Relax in the hot tub' }),
  P('desk', 'Desk and computer', S.f, 740, 0.75, 0.4, 0.78, { use: 'desk', text: 'Check your businesses' }), P('player', 'Record player', S.f, 380, 0.45, 0.24, 0.8, { use: 'music', text: 'Put on a record' }), P('piano', 'Grand piano', S.f, 5200, 0.8, 1.05, 1, { use: 'piano', text: 'Play the piano' }), P('pooltable', 'Pool table', S.f, 1800, 1.3, 0.75, 0.85, { use: 'pool', text: 'Play pool' }), P('arcade', 'Arcade cabinet', S.f, 1500, 0.38, 0.42, 1.8, { use: 'arcade', text: 'Play Star Hopper' }), P('treadmill', 'Treadmill', S.f, 900, 0.42, 0.9, 1.3, { use: 'run', text: 'Run' }), P('bench', 'Weights bench', S.f, 760, 0.8, 0.75, 1.1, { use: 'lift', text: 'Lift weights' }), P('scope', 'Telescope', S.f, 1100, 0.45, 0.45, 1.5, { use: 'stars', text: 'Look at the stars' }), P('tank', 'Aquarium', S.f, 1700, 0.8, 0.28, 1.5, { use: 'fish', text: 'Feed the fish' }),
  P('lamp', 'Floor lamp', S.l, 90, 0.2, 0.2, 1.7), P('arc', 'Arc lamp', S.l, 260, 0.25, 0.7, 2), P('candles', 'Candles', S.l, 40, 0.22, 0.22, 0.6), P('plant', 'Leafy plant', S.l, 60, 0.28, 0.28, 1), P('tree', 'Fig tree', S.l, 180, 0.35, 0.35, 2.1), P('orchid', 'Orchid on a stand', S.l, 130, 0.2, 0.2, 1.3, { dye: true }), P('statue', 'Marble statue', S.l, 2800, 0.32, 0.32, 1.9),
  P('rug', 'Rug', S.w, 140, 1.3, 0.9, 0.03, { on: 'rug', dye: true, soft: true }), P('round', 'Round rug', S.w, 160, 1.1, 1.1, 0.03, { on: 'rug', dye: true, soft: true }), P('picture', 'Painting', S.w, 150, 0.55, 0.04, 0.8, { on: 'wall', dye: true }), P('mirror', 'Wall mirror', S.w, 120, 0.35, 0.04, 1, { on: 'wall' }), P('clock', 'Wall clock', S.w, 70, 0.22, 0.05, 0.45, { on: 'wall' }), P('neon', 'Neon star', S.w, 340, 0.45, 0.05, 0.9, { on: 'wall', dye: true }), P('garland', 'Hanging plants', S.w, 90, 0.5, 0.14, 0.7, { on: 'wall' }),
];
export const pieceById = (id: string) => PIECES.find((p) => p.id === id);
export const SHELVES = [...new Set(PIECES.map((p) => p.shelf))];
export const DYES: { name: string; rgb: [number, number, number] }[] = [{ name: 'Cream', rgb: [226, 214, 194] }, { name: 'Sage', rgb: [122, 146, 118] }, { name: 'Ocean', rgb: [54, 96, 132] }, { name: 'Terracotta', rgb: [190, 98, 66] }, { name: 'Rose', rgb: [206, 134, 142] }, { name: 'Mustard', rgb: [212, 164, 62] }, { name: 'Plum', rgb: [104, 58, 92] }, { name: 'Charcoal', rgb: [62, 64, 72] }];
export const PAINTS: { name: string; rgb: [number, number, number] }[] = [{ name: 'Warm white', rgb: [240, 234, 222] }, { name: 'Soft sage', rgb: [188, 202, 180] }, { name: 'Sky', rgb: [178, 202, 216] }, { name: 'Clay', rgb: [214, 164, 138] }, { name: 'Blush', rgb: [232, 204, 200] }, { name: 'Midnight', rgb: [56, 66, 92] }, { name: 'Forest', rgb: [62, 88, 74] }, { name: 'Sand', rgb: [222, 200, 164] }];
export const FLOORS: { name: string; kind: 'planks' | 'marble' | 'carpet' | 'tiles'; rgb: [number, number, number] }[] = [{ name: 'Oak boards', kind: 'planks', rgb: [178, 132, 88] }, { name: 'Walnut boards', kind: 'planks', rgb: [106, 70, 48] }, { name: 'Pale boards', kind: 'planks', rgb: [208, 186, 154] }, { name: 'White marble', kind: 'marble', rgb: [226, 224, 220] }, { name: 'Dark marble', kind: 'marble', rgb: [74, 76, 86] }, { name: 'Tiles', kind: 'tiles', rgb: [196, 206, 206] }];
export const PAINT_COST = 250;

export interface Placed { k: string; x: number; z: number; /** Quarter turns. */ r: number; c: number; /** Came with the home, so it has no resale value. */ f?: 1 }
export interface Nest { /** What each of the six rooms is, or null when it is not built. */ rooms: (Room | null)[]; wall: number; floor: number; items: Placed[] }
export const MOST = 90;
export const built = (n: Nest) => n.rooms.filter(Boolean).length;
/** Half width and depth once turned. */
export const span = (p: Piece, r: number): [number, number] => (r % 2 ? [p.d, p.w] : [p.w, p.d]);
/** Ways that must stay clear: between rooms, and inside the front door. */
export function gaps(n: Nest): [number, number, number, number][] {
  const o: [number, number, number, number][] = [[0, CD, 1, 1.5], /* the shelf with the home book */ [BOOK_X, CD, 0.4, 0.9]]; for (let c = 0; c < 6; c++) if (n.rooms[c]) for (const d of beside(c)) if (d > c && n.rooms[d]) { const a = cellMid(c), b = cellMid(d); o.push(a.z === b.z ? [(a.x + b.x) / 2, a.z, 0.6, 0.95] : [a.x, 0, 0.95, 0.6]); } return o;
}
/** Whether something can stand there. `skip` is the piece being moved. */
export function fits(n: Nest, it: Placed, skip = -1): boolean {
  const p = pieceById(it.k); if (!p) return false; const c = cellAt(it.x, it.z); if (c < 0 || !n.rooms[c]) return false; const m = cellMid(c), [a, b] = span(p, it.r), e = 0.012;
  if (Math.abs(it.x - m.x) + a > CW / 2 - WALL + e || Math.abs(it.z - m.z) + b > CD / 2 - WALL + e) return false;
  if (p.on === 'wall') { /* clear of windows, doorways and other pictures */ const side = it.r % 2 ? it.z - m.z : it.x - m.x; if (Math.abs(side) - p.w < 1.28) return false; }
  else if (!p.on && gaps(n).some(([x, z, u, v]) => Math.abs(it.x - x) < a + u - e && Math.abs(it.z - z) < b + v - e)) return false;
  return !n.items.some((q, i) => { if (i === skip) return false; const o = pieceById(q.k)!; if (o.on !== p.on) return false; const [u, v] = span(o, q.r); return Math.abs(it.x - q.x) < a + u - e && Math.abs(it.z - q.z) < b + v - e; });
}
/** Where a piece goes when you hold it out in front of you at (x, z), facing `yaw`: on a quarter-metre grid, up against walls, turned towards you. */
export function settle(n: Nest, k: string, me: { x: number; z: number }, yaw: number, turn = 0, c = 0): Placed {
  const p = pieceById(k)!, mine = Math.max(0, cellAt(me.x, me.z)), q = ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4, face = (q + 2) % 4;
  if (p.on === 'wall') { const m = cellMid(mine), g = (v: number) => Math.round(v * 4) / 4; const D = CW / 2 - WALL - p.d, E = CD / 2 - WALL - p.d; const X = q % 2 ? m.x + (q === 1 ? D : -D) : m.x + clamp(g(me.x - m.x), -(CW / 2 - WALL - p.w), CW / 2 - WALL - p.w), Z = q % 2 ? m.z + clamp(g(me.z - m.z), -(CD / 2 - WALL - p.w), CD / 2 - WALL - p.w) : m.z + (q === 0 ? E : -E); return { k, x: X, z: Z, r: face, c }; }
  const r = (face + turn) % 4, [a, b] = span(p, r), reach = 0.7 + (q % 2 ? a : b), tx = me.x + Math.sin(yaw) * reach, tz = me.z + Math.cos(yaw) * reach; let cell = cellAt(tx, tz); if (cell < 0 || !n.rooms[cell]) cell = mine; const m = cellMid(cell), lim = (v: number, mid: number, half: number) => { const o = Math.round((v - mid) * 4) / 4; return mid + (half < 0 ? 0 : clamp(half - Math.abs(o) < 0.2 ? Math.sign(o) * half : o, -half, half)); };
  return { k, x: lim(tx, m.x, CW / 2 - WALL - a), z: lim(tz, m.z, CD / 2 - WALL - b), r, c };
}
/** What each kind of room comes with, placed from its middle. */
const SETS: Record<Room, [string, number, number, number, number][]> = {
  living: [['sofa', -2.3, 1.2, 1, 2], ['coffee', -1.25, 1.2, 1, 0], ['tv', 2.75, 1.4, 3, 0], ['single', -2.75, -1.9, 0, 1], ['fridge', 2.98, -2.7, 0, 0], ['cooker', 2.2, -2.75, 0, 0], ['plant', -2.95, 2.75, 0, 0], ['lamp', -2.95, -0.3, 0, 0], ['round', -1.4, 1.2, 0, 0], ['picture', -2.4, -3.09, 0, 3]],
  bedroom: [['double', 2.25, -1.95, 0, 2], ['nightstand', 1, -2.85, 0, 0], ['wardrobe', -2.5, -2.75, 0, 0], ['dresser', -2.7, 2.75, 2, 0], ['armchair', 2.7, 2.4, 3, 4], ['rug', 1.9, 0.4, 0, 0], ['lamp', 3.15, 1.6, 0, 0]],
  kitchen: [['fridge', -2.98, -2.7, 0, 0], ['cooker', -2.2, -2.75, 0, 0], ['counter', 2.45, -2.75, 0, 0], ['counter', -3.02, 2.1, 1, 0], ['island', -0.4, 0, 0, 0], ['stool', -0.9, 0.75, 2, 3], ['stool', 0.1, 0.75, 2, 3], ['dining', 2.1, 2.12, 0, 5]],
  bathroom: [['bath', -2.4, -2.65, 0, 0], ['shower', 2.8, -2.55, 0, 0], ['basin', -2.6, 2.75, 2, 0], ['loo', 2.9, 2.6, 2, 0], ['mirror', -3.33, 1.75, 1, 0], ['plant', 1.8, 2.8, 0, 0], ['candles', -1.2, -2.8, 0, 0]],
  study: [['desk', -2.5, -2.65, 0, 0], ['shelf', 2.6, -2.9, 0, 0], ['shelf', 1.45, -2.9, 0, 0], ['armchair', 2.4, 1.9, 3, 3], ['lamp', 3.1, 2.8, 0, 0], ['scope', -2.6, 2.4, 0, 0], ['rug', 1.6, 1.9, 1, 6]],
  games: [['pooltable', 0, 0, 0, 0], ['arcade', -2.95, -2.6, 0, 0], ['arcade', -2.1, -2.6, 0, 0], ['player', 2.7, -2.8, 0, 0], ['beanbag', 2.6, 2.5, 3, 5], ['beanbag', -2.6, 2.5, 1, 3], ['neon', 2.6, -3.08, 0, 4]],
  gym: [['treadmill', -2.8, -2.2, 0, 0], ['treadmill', -1.7, -2.2, 0, 0], ['bench', 2.3, -2.2, 0, 0], ['tank', -2.5, 2.75, 2, 0], ['plant', 2.9, 2.75, 0, 0], ['mirror', 3.33, 1.75, 3, 0]], empty: [],
};
export const ROOM_KINDS: { id: Room; name: string; about: string }[] = [{ id: 'bedroom', name: 'Bedroom', about: 'A double bed, wardrobe and dressing table.' }, { id: 'kitchen', name: 'Kitchen', about: 'Counters, a cooker, a fridge and a table for four.' }, { id: 'bathroom', name: 'Bathroom', about: 'A bathtub, a glass shower and a basin.' }, { id: 'study', name: 'Study', about: 'A desk, bookshelves and a telescope.' }, { id: 'games', name: 'Games room', about: 'A pool table, two arcade cabinets and a neon star.' }, { id: 'gym', name: 'Home gym', about: 'Treadmills, a weights bench and an aquarium.' }, { id: 'empty', name: 'Empty room', about: 'Bare walls. Furnish it yourself.' }];
/** Puts in the furniture a room comes with, as far as it fits. */
export function fill(n: Nest, c: number) { const m = cellMid(c), kind = n.rooms[c]; if (kind) for (const [k, x, z, r, col] of SETS[kind]) { const it: Placed = { k, x: m.x + x, z: m.z + z, r, c: col, f: 1 }; if (n.items.length < MOST && fits(n, it)) n.items.push(it); } }
export function freshNest(): Nest { const n: Nest = { rooms: [null, 'living', null, null, null, null], wall: 0, floor: 0, items: [] }; fill(n, HALL); return n; }
/** Empty plots a new room can go on. */
export const plots = (n: Nest) => [0, 1, 2, 3, 4, 5].filter((c) => !n.rooms[c] && beside(c).some((d) => n.rooms[d]));
/** Adds a room. Whatever stood where the new doorway goes is handed back, at its price. */
export function extend(n: Nest, c: number, kind: Room): number { if (!plots(n).includes(c)) return 0; n.rooms[c] = kind; let back = 0; for (let i = n.items.length - 1; i >= 0; i--) if (!fits(n, n.items[i], i)) { if (!n.items[i].f) back += pieceById(n.items[i].k)!.price; n.items.splice(i, 1); } fill(n, c); return back; }
export const PLOT = ['front left', 'front', 'front right', 'back left', 'back', 'back right'];
export const worth = (n: Nest) => n.items.reduce((s, i) => s + (pieceById(i.k)?.price ?? 0), 0);
/** Comfort from 0 to 5 stars: how much is there, how varied it is and how many rooms there are. */
export const comfort = (n: Nest) => Math.min(5, Math.floor((Math.min(1, worth(n) / 14000) * 2 + Math.min(1, new Set(n.items.map((i) => i.k)).size / 26) * 1.8 + (built(n) / 6) * 1.2) * 2) / 2);
export const resale = (i: Placed) => (i.f ? 0 : Math.round(pieceById(i.k)!.price / 2));
export const saleOf = (a: Address, n: Nest) => Math.round(a.price * 0.7 + (built(n) - 1) * a.room * 0.5 + n.items.reduce((s, i) => s + resale(i), 0));
/** Accepts missing or damaged data from older saves. */
export function repairNests(d: unknown): Record<string, Nest> {
  const o: Record<string, Nest> = {}; if (!d || typeof d !== 'object') return o; for (const a of NESTS) {
    const s = (d as Record<string, Partial<Nest>>)[a.id]; if (!s || typeof s !== 'object') continue; const pick = (v: unknown, n: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n ? v : 0), kinds = new Set<string>(Object.keys(SETS)), n: Nest = { rooms: [null, null, null, null, null, null], wall: pick(s.wall, PAINTS.length), floor: pick(s.floor, FLOORS.length), items: [] }; n.rooms[HALL] = 'living';
    /* rooms only count when they join the hall */ if (Array.isArray(s.rooms)) for (let t = 0; t < 5; t++) for (let c = 0; c < 6; c++) if (built(n) < a.max && plots(n).includes(c) && kinds.has(String(s.rooms[c]))) n.rooms[c] = s.rooms[c] as Room;
    if (Array.isArray(s.items)) for (const i of s.items.slice(0, MOST)) if (i && pieceById(i.k) && Number.isFinite(i.x) && Number.isFinite(i.z)) { const it: Placed = { k: i.k, x: i.x, z: i.z, r: pick(i.r, 4), c: pick(i.c, DYES.length), ...(i.f ? { f: 1 as const } : {}) }; if (fits(n, it)) n.items.push(it); } o[a.id] = n;
  } return o;
}
