import { repairMet, type Met } from './met';
import { repairHearts, type Heart } from './romanceRules';
import { clamp } from '../core/math';

/** Rules for crime, gangs, property, skills and opening hours. No rendering, so all of it can be tested. */
export type GangId = 'kings' | 'owls' | 'riders';
export interface Gang { name: string; boss: string; skin: string; variant: number; color: string; x: number; z: number; along: 'x' | 'z'; car: string }
export const GANGS: Record<GangId, Gang> = {
  kings: { name: 'Harbour Kings', boss: 'Brick', skin: 'worker', variant: 0, color: '#f0b429', x: 511, z: 392, along: 'z', car: 'pickup' },
  owls: { name: 'Night Owls', boss: 'Sable', skin: 'male-d', variant: 3, color: '#b07cff', x: -189, z: 342, along: 'z', car: 'sports' },
  riders: { name: 'Coast Riders', boss: 'Shell', skin: 'male-e', variant: 1, color: '#3fc1b0', x: -150, z: 712, along: 'x', car: 'dirtbike' },
};
export const GANG_IDS = Object.keys(GANGS) as GangId[];
export type Skill = 'stamina' | 'strength' | 'shooting' | 'driving' | 'stealth';
export const SKILLS: Record<Skill, { name: string; note: string }> = {
  stamina: { name: 'Stamina', note: 'Run for longer. Grows as you run and swim.' }, strength: { name: 'Strength', note: 'Hit harder. Grows in fights and at the gym.' }, shooting: { name: 'Shooting', note: 'Steadier aim. Grows as your shots land.' },
  driving: { name: 'Driving', note: 'Less damage in crashes. Grows as you drive fast.' }, stealth: { name: 'Stealth', note: 'Fewer people notice your crimes. Grows as you sneak.' },
};
/** One saved record for everything added with city life. `hours` is total game time and drives cooldowns and income. */
export interface LifeSave { hours: number; respect: number; gangs: Record<GangId, number>; turf: GangId[]; own: Record<string, number>; skills: Record<Skill, number>; wait: Record<string, number>; heists: number; /** How people feel about you. */ love: Record<string, Heart>; /** People met by chance who stayed in touch. */ met: Met[] }
export const freshLife = (): LifeSave => ({ hours: 0, respect: 0, gangs: { kings: 0, owls: 0, riders: 0 }, turf: [], own: {}, skills: { stamina: 0, strength: 0, shooting: 0, driving: 0, stealth: 0 }, wait: {}, heists: 0, love: {}, met: [] });
/** Accepts missing or damaged data from older saves. */
export function repairLife(d: unknown): LifeSave {
  const f = freshLife(), o = (d && typeof d === 'object' ? d : {}) as Partial<LifeSave>, num = (v: unknown, q = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : q), rec = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
  f.hours = Math.max(0, num(o.hours)); f.respect = Math.max(0, num(o.respect)); f.heists = Math.max(0, num(o.heists)); for (const g of GANG_IDS) f.gangs[g] = clamp(num(rec(o.gangs)[g]), -100, 100); f.turf = GANG_IDS.filter((g) => Array.isArray(o.turf) && o.turf.includes(g));
  for (const p of PROPS) { const t = rec(o.own)[p.id]; if (typeof t === 'number' && Number.isFinite(t)) f.own[p.id] = Math.min(t, f.hours); } for (const s of Object.keys(f.skills) as Skill[]) f.skills[s] = clamp(num(rec(o.skills)[s]), 0, 100); for (const [k, v] of Object.entries(rec(o.wait))) if (typeof v === 'number' && Number.isFinite(v)) f.wait[k] = v; f.love = repairHearts(o.love, f.hours); f.met = repairMet(o.met, f.hours); return f;
}

/** Helping one gang pleases it and annoys the others a little. */
export function favour(l: LifeSave, g: GangId, n: number) { l.gangs[g] = clamp(l.gangs[g] + n, -100, 100); if (n > 0) for (const o of GANG_IDS) if (o !== g) l.gangs[o] = clamp(l.gangs[o] - n * 0.35, -100, 100); }
export const mood = (rep: number) => (rep <= -40 ? 'Hostile' : rep < 15 ? 'Wary' : rep < 50 ? 'Friendly' : 'Loyal');
export const hostile = (rep: number) => rep <= -40;

export interface Prop { id: string; name: string; note: string; price: number; hourly: number; at: string }
export const PROPS: Prop[] = [
  { id: 'wash', name: 'Car wash', note: 'Next to Respray & Mods.', price: 6000, hourly: 90, at: 'garage' }, { id: 'store', name: 'Corner store', note: 'Open day and night.', price: 12000, hourly: 170, at: 'store1' }, { id: 'cabs', name: 'Taxi firm', note: 'A share of every fare in the city.', price: 22000, hourly: 300, at: 'taxi' },
  { id: 'bar', name: 'The Anchor', note: 'Drinks are free for the owner.', price: 32000, hourly: 420, at: 'bar' }, { id: 'suite', name: 'Bayview penthouse', note: 'A home above the city, with a lift to your garage.', price: 45000, hourly: 450, at: 'hotel' }, { id: 'club', name: 'Club Neon', note: 'The busiest floor on the island.', price: 75000, hourly: 950, at: 'club' }, { id: 'casino', name: 'Palm Casino', note: 'The house always wins. Now the house is you.', price: 160000, hourly: 1900, at: 'casino' },
  { id: 'lodge', name: 'Ember Lodge', note: 'Timber, stone and a roof terrace in the northern hills.', price: 120000, hourly: 1300, at: 'lodge' }, { id: 'azure', name: 'Villa Azure', note: 'A glass villa by the sea, with a pool and two fast cars.', price: 240000, hourly: 2500, at: 'azure' }, { id: 'palace', name: 'Crown Palace', note: 'Gold domes, a throne and a party that never ends.', price: 480000, hourly: 4800, at: 'palace' },
  { id: 'emerald', name: 'Emerald Falls', note: 'Bamboo, teak and an indoor stream beside a jungle waterfall.', price: 200000, hourly: 2100, at: 'emerald' }, { id: 'nova', name: 'Nova House', note: 'Holograms, robots and a floating bed above a neon city.', price: 320000, hourly: 3300, at: 'nova' }, { id: 'coral', name: 'Coral Deep', note: 'Glass rooms under the sea, with sharks for neighbours.', price: 380000, hourly: 3900, at: 'coral' },
];
export const TURF_HOURLY = 140, INCOME_CAP = 24;
/** Money waiting to be collected. Each business stores up to a day of income. */
export const owed = (l: LifeSave) => Math.floor(PROPS.reduce((n, p) => (p.id in l.own ? n + p.hourly * clamp(l.hours - l.own[p.id], 0, INCOME_CAP) : n), 0) + l.turf.length * TURF_HOURLY * clamp(l.hours - (l.wait['turf:paid'] ?? l.hours), 0, INCOME_CAP));
export function collect(l: LifeSave) { const n = owed(l); for (const k of Object.keys(l.own)) l.own[k] = l.hours; l.wait['turf:paid'] = l.hours; return n; }

/** Hold-ups: how fast the bag fills, how much there is, and how soon the alarm goes off. */
export const LOOT = { store: { rate: 85, cap: 850, alarm: 4, stars: 2, wait: 24 }, jewel: { rate: 420, cap: 5500, alarm: 3, stars: 3, wait: 72 }, bank: { rate: 600, cap: 9000, alarm: 2, stars: 4, wait: 96 } } as const;
export type LootKind = keyof typeof LOOT;
export const ready = (l: LifeSave, k: string) => (l.wait[k] ?? 0) <= l.hours;
export const waitFor = (l: LifeSave, k: string, h: number) => { l.wait[k] = l.hours + h; };
/** What the chop shop pays: orders earn far more than walk-ins. */
export const chop = (price: number, health: number, order: boolean) => Math.round((order ? 350 + price * 0.16 : 60 + price * 0.05) * (0.4 + 0.6 * clamp(health, 0, 1)));
export const bail = (stars: number, money: number) => Math.min(money, Math.round(400 * stars * stars + money * 0.08));

/** Opening hours; a place that is not listed never closes. */
export const HOURS: Record<string, [number, number]> = { club: [20, 5], bank: [8, 18], jewel: [9, 20], gym: [6, 23], estate: [8, 20], party: [19, 4], bakery: [6, 19], noodle: [11, 2], books: [9, 21], records: [10, 21], arcade: [10, 2], petshop: [8, 21], bar: [12, 3] };
export const isOpen = (id: string, hour: number) => { const h = HOURS[id]; return !h || (h[0] < h[1] ? hour >= h[0] && hour < h[1] : hour >= h[0] || hour < h[1]); };
export const opens = (id: string) => `Opens at ${String(HOURS[id][0]).padStart(2, '0')}:00`;

export const RANKS = [[0, 'Newcomer'], [60, 'Local'], [160, 'Known face'], [320, 'Respected'], [600, 'Island boss'], [1000, 'Legend']] as const;
export const rank = (r: number) => [...RANKS].reverse().find((q) => r >= q[0])![1];
/** Skills grow quickly at first and slow down near the top. */
export const train = (l: LifeSave, s: Skill, n: number) => { const was = Math.floor(l.skills[s] / 10); l.skills[s] = clamp(l.skills[s] + n * (1 - l.skills[s] / 125), 0, 100); return Math.floor(l.skills[s] / 10) > was; };
export const boost = { stamina: (v: number) => 1 - v * 0.0055, strength: (v: number) => 1 + v * 0.006, shooting: (v: number) => 1 - v * 0.004, driving: (v: number) => 1 - v * 0.0035, stealth: (v: number) => 1 - v * 0.005 };

/** Stop the moving marker inside the zone. Used for locks, the gym, darts and dancing. */
export class Timing {
  pos = 0; zone = 0.5; hits = 0; misses = 0; private dir = 1; done: boolean | null = null;
  constructor(public name: string, public need: number, public speed: number, public width: number, public lives: number, private rnd: () => number = Math.random) { this.move(); }
  private move() { this.zone = 0.12 + this.width / 2 + this.rnd() * (0.76 - this.width); }
  update(dt: number) { if (this.done != null) return; this.pos += this.dir * this.speed * dt; if (this.pos > 1) { this.pos = 2 - this.pos; this.dir = -1; } if (this.pos < 0) { this.pos = -this.pos; this.dir = 1; } }
  press() { if (this.done != null) return false; const ok = Math.abs(this.pos - this.zone) <= this.width / 2 + 0.012; if (ok) { this.hits++; this.speed *= 1.1; if (this.hits >= this.need) this.done = true; else this.move(); } else if (++this.misses >= this.lives) this.done = false; return ok; }
}
