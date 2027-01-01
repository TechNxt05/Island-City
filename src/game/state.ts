import { repairNests, type Nest } from './nestRules';
import { repairPets, type Pet } from './petRules';
import { readRecipe, SUNNIES } from './recipe';
import { FREE, START, repairLooks } from './looks';
import { DEFS } from '../entities/vehicleDefs';
import { repairWeapons, type Weapons } from './weapons';
import { freshLife, repairLife, type LifeSave } from './underworld';
export interface OwnedVehicle { id: string; paint: string | null; engine: number; armour: number; grip: number; /** Stripe pattern and wheel colour, if any. */ style?: number; rims?: string | null; /** Rear spoiler, 0 for none. */ wing?: number; /** A boat that stands on its trailer at home, not at the marina. */ home?: boolean }
export type Stat = 'escapes' | 'missions' | 'races' | 'fares' | 'deliveries' | 'distance' | 'knockouts' | 'busted' | 'wasted' | 'treasure' | 'jumps' | 'stolen' | 'playtime';
export interface SaveData {
  v: 1; money: number; earned: number; skin: string; skins: string[]; /** Sunglasses on the ready-made people, or nothing. */ shades: string; /** People from the character creator. */ made: { name: string; look: string }[]; garage: OwnedVehicle[]; missionsDone: string[]; best: Record<string, number>; treasure: number[]; jumps: number[]; stats: Partial<Record<Stat, number>>; hour: number; x: number; z: number; yaw: number; seenHelp: string[]; weapons: Weapons; armour: number; dino: DinoSave; life: LifeSave; /** Homes bought, and what is in them. */ nests: Record<string, Nest>; /** Sea animals met while diving, and what was found. */ sea: string[]; /** Rides taken and characters met on Halcyon Isle. */ fun: string[]; /** Dogs and cats, the one at your side (or -1), and treats in the pocket. */ pets: Pet[]; heel: number; treats: number;
}
export interface DinoSave { photos: string[]; eggs: number[]; caught: Record<string, number> }
export const freshSave = (): SaveData => ({ v: 1, money: 250, earned: 0, skin: START, skins: [...FREE], shades: '', made: [], garage: [], missionsDone: [], best: {}, treasure: [], jumps: [], stats: {}, hour: 9.5, x: -240, z: -211, yaw: 0, seenHelp: [], weapons: {}, armour: 0, dino: { photos: [], eggs: [], caught: {} }, life: freshLife(), nests: {}, sea: [], fun: [], pets: [], heel: -1, treats: 0 });
export const MOD_COST = { engine: [800, 2200, 5000], armour: [600, 1500, 3500], grip: [500, 1400, 3200] } as const;
export type Mod = keyof typeof MOD_COST;
export const REPAIR = (missing: number) => Math.ceil(missing * 3), RESPRAY = 120, MEAL = 25, GARAGE_SLOTS = 12;

/** Player progress and money rules, with no rendering attached. */
export class State {
  d: SaveData; onMoney: ((delta: number) => void) | null = null;
  constructor(d?: Partial<SaveData> | null) { this.d = State.repair(d); }
  /** Accepts old or damaged saves without crashing the game. */
  static repair(d?: Partial<SaveData> | null): SaveData {
    const f = freshSave(); if (!d || typeof d !== 'object') return f; const num = (v: unknown, q: number) => (typeof v === 'number' && Number.isFinite(v) ? v : q), arr = <T>(v: unknown, ok: (x: T) => boolean): T[] => (Array.isArray(v) ? (v as T[]).filter(ok) : []);
    const { skin, skins } = repairLooks(d.skin, d.skins);
    return { v: 1, money: Math.max(0, Math.floor(num(d.money, f.money))), earned: Math.max(0, num(d.earned, 0)), skin, skins, shades: SUNNIES.some(([k]) => k === d.shades) ? d.shades! : '', made: arr<{ name: string; look: string }>(d.made, (m) => !!m && typeof m.name === 'string' && !!readRecipe(m.look)).slice(0, 8).map((m) => ({ name: m.name.slice(0, 14) || 'You', look: m.look })), garage: arr<OwnedVehicle>(d.garage, (o) => !!o && !!DEFS[o.id]).slice(0, GARAGE_SLOTS), missionsDone: arr<string>(d.missionsDone, (s) => typeof s === 'string'), best: typeof d.best === 'object' && d.best ? Object.fromEntries(Object.entries(d.best).filter(([, v]) => Number.isFinite(v))) : {}, treasure: arr<number>(d.treasure, Number.isInteger), jumps: arr<number>(d.jumps, Number.isInteger), stats: typeof d.stats === 'object' && d.stats ? d.stats : {}, hour: num(d.hour, f.hour) % 24, x: num(d.x, f.x), z: num(d.z, f.z), yaw: num(d.yaw, 0), seenHelp: arr<string>(d.seenHelp, (s) => typeof s === 'string'), sea: [...new Set(arr<string>(d.sea, (s) => typeof s === 'string'))], weapons: repairWeapons(d.weapons), armour: Math.max(0, Math.min(100, num(d.armour, 0))), dino: { photos: arr<string>(d.dino?.photos, (s) => typeof s === 'string'), eggs: arr<number>(d.dino?.eggs, Number.isInteger), caught: d.dino?.caught && typeof d.dino.caught === 'object' ? Object.fromEntries(Object.entries(d.dino.caught).filter(([, v]) => Number.isFinite(v))) : {} }, life: repairLife(d.life), nests: repairNests(d.nests), fun: arr<string>(d.fun, (s) => typeof s === 'string').slice(0, 60), pets: repairPets(d.pets), heel: Math.max(-1, Math.floor(num(d.heel, -1))), treats: Math.min(99, Math.max(0, Math.floor(num(d.treats, 0)))) };
  }
  get money() { return this.d.money; }
  earn(n: number) { n = Math.max(0, Math.round(n)); if (!n) return; this.d.money += n; this.d.earned += n; this.onMoney?.(n); }
  spend(n: number) { if (n < 0 || this.d.money < n) return false; this.d.money -= n; if (n) this.onMoney?.(-n); return true; }
  lose(n: number) { n = Math.min(this.d.money, Math.max(0, Math.round(n))); this.d.money -= n; if (n) this.onMoney?.(-n); return n; }
  count(s: Stat, n = 1) { this.d.stats[s] = (this.d.stats[s] ?? 0) + n; }
  buyVehicle(id: string, paint: string | null): 'ok' | 'poor' | 'full' { const def = DEFS[id]; if (this.d.garage.length >= GARAGE_SLOTS) return 'full'; if (!this.spend(def.price)) return 'poor'; this.d.garage.push({ id, paint, engine: 0, armour: 0, grip: 0 }); return 'ok'; }
  sellValue(o: OwnedVehicle) { return Math.round(DEFS[o.id].price * 0.6); }
  sell(i: number) { const o = this.d.garage[i]; if (!o) return 0; const v = this.sellValue(o); this.d.garage.splice(i, 1); this.earn(v); this.d.earned -= v; return v; }
  modCost(o: OwnedVehicle, m: Mod): number | null { return MOD_COST[m][o[m]] ?? null; }
  upgrade(o: OwnedVehicle, m: Mod) { const c = this.modCost(o, m); if (c == null || !this.spend(c)) return false; o[m]++; return true; }
  /** Records a time or score. Returns true for a new best. */
  record(key: string, value: number, lower = true) { const b = this.d.best[key]; if (b == null || (lower ? value < b : value > b)) { this.d.best[key] = value; return true; } return false; }
}
