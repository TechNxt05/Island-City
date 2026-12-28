import type { V3 } from '../core/math';
/** Weapon rules with no rendering attached, so they can be tested without a browser. */
export type WeaponId = 'fists' | 'bat' | 'pistol' | 'shotgun' | 'rifle' | 'tranq' | 'machete';
export interface WeaponDef { id: WeaponId; name: string; note: string; gun: boolean; dmg: number; /** Seconds between shots or swings. */ gap: number; mag: number; pellets: number; /** Cone in radians when standing still and aiming. */ spread: number; range: number; reload: number; auto: boolean; price: number; ammo: number; ammoPrice: number; loud: number; kick: number }
export const WEAPONS: Record<WeaponId, WeaponDef> = {
  fists: { id: 'fists', name: 'Fists', note: '', gun: false, dmg: 16, gap: 0.42, mag: 0, pellets: 0, spread: 0, range: 1.9, reload: 0, auto: false, price: 0, ammo: 0, ammoPrice: 0, loud: 0, kick: 0 },
  bat: { id: 'bat', name: 'Baseball bat', note: 'Longer reach and hits harder than fists.', gun: false, dmg: 34, gap: 0.75, mag: 0, pellets: 0, spread: 0, range: 2.5, reload: 0, auto: false, price: 120, ammo: 0, ammoPrice: 0, loud: 0, kick: 0 },
  pistol: { id: 'pistol', name: 'Pistol', note: 'Accurate and quick to draw.', gun: true, dmg: 24, gap: 0.24, mag: 12, pellets: 1, spread: 0.006, range: 90, reload: 1.3, auto: false, price: 650, ammo: 36, ammoPrice: 60, loud: 45, kick: 0.012 },
  shotgun: { id: 'shotgun', name: 'Shotgun', note: 'Very strong up close, weak at a distance.', gun: true, dmg: 15, gap: 0.85, mag: 6, pellets: 8, spread: 0.05, range: 38, reload: 2.2, auto: false, price: 2200, ammo: 18, ammoPrice: 110, loud: 60, kick: 0.05 },
  rifle: { id: 'rifle', name: 'Rifle', note: 'Hold to keep firing. Long range.', gun: true, dmg: 22, gap: 0.105, mag: 30, pellets: 1, spread: 0.011, range: 150, reload: 1.9, auto: true, price: 5200, ammo: 90, ammoPrice: 180, loud: 70, kick: 0.011 },
  tranq: { id: 'tranq', name: 'Tranquilliser', note: 'Puts people and animals to sleep. Quiet.', gun: true, dmg: 0, gap: 1.1, mag: 1, pellets: 1, spread: 0.002, range: 120, reload: 1.1, auto: false, price: 1500, ammo: 12, ammoPrice: 90, loud: 6, kick: 0.02 },
  machete: { id: 'machete', name: 'Machete', note: 'Quicker than a bat, with a shorter reach.', gun: false, dmg: 38, gap: 0.6, mag: 0, pellets: 0, spread: 0, range: 2.2, reload: 0, auto: false, price: 280, ammo: 0, ammoPrice: 0, loud: 0, kick: 0 },
};
export const ORDER: WeaponId[] = ['fists', 'bat', 'pistol', 'shotgun', 'rifle', 'tranq', 'machete'];
/** Shape facts from tools/guns, in metres: [forward, up] of the muzzle and of the left hand, and [right, forward, up] of the port that cases leave from. `travel` is how far the slide, bolt or pump moves; `wait` is the pause before a hand-worked one starts. */
export const FIT: Partial<Record<WeaponId, { muzzle: [number, number]; port: [number, number, number]; left?: [number, number]; travel: number; time: number; wait: number; shell?: 'shell' | 'cartridge' }>> = {
  pistol: { muzzle: [0.147, 0.0355], port: [0.013, 0.05, 0.041], travel: 0.03, time: 0.09, wait: 0, shell: 'shell' },
  shotgun: { muzzle: [0.561, 0.036], port: [0.02, 0.04, 0.026], left: [0.325, -0.018], travel: 0.085, time: 0.34, wait: 0.26, shell: 'cartridge' },
  rifle: { muzzle: [0.507, 0.043], port: [0.017, 0.045, 0.042], left: [0.225, 0.01], travel: 0.035, time: 0.07, wait: 0, shell: 'shell' },
  tranq: { muzzle: [0.586, 0.034], port: [0.016, 0.02, 0.04], left: [0.22, -0.012], travel: 0.05, time: 0.4, wait: 0.35 },
};
export const ARMOUR_PRICE = 350, AMMO_CAP = 6;
export interface Held { mag: number; ammo: number }
export type Weapons = Partial<Record<WeaponId, Held>>;
/** Keeps only known weapons with sensible numbers. */
export function repairWeapons(d: unknown): Weapons {
  const out: Weapons = {}; if (!d || typeof d !== 'object') return out; const n = (v: unknown, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(hi, Math.floor(v))) : 0);
  for (const id of ORDER) { const h = (d as Record<string, Held>)[id]; if (id === 'fists' || !h || typeof h !== 'object') continue; const w = WEAPONS[id]; out[id] = { mag: n(h.mag, w.mag), ammo: n(h.ammo, w.ammo * AMMO_CAP) }; } return out;
}
export const freshWeapon = (id: WeaponId): Held => ({ mag: WEAPONS[id].mag, ammo: WEAPONS[id].ammo });
/** Moves rounds from the pocket into the weapon. Returns how many moved. */
export function reload(id: WeaponId, h: Held) { const n = Math.min(WEAPONS[id].mag - h.mag, h.ammo); h.mag += n; h.ammo -= n; return n; }
export function addAmmo(id: WeaponId, h: Held) { const cap = WEAPONS[id].ammo * AMMO_CAP; if (h.ammo >= cap) return false; h.ammo = Math.min(cap, h.ammo + WEAPONS[id].ammo); return true; }
/** Damage fades over the second half of the range. */
export const falloff = (w: WeaponDef, d: number) => (d >= w.range ? 0 : d < w.range / 2 ? 1 : 1 - 0.7 * ((d - w.range / 2) / (w.range / 2)));
export const spreadOf = (w: WeaponDef, o: { speed: number; crouch: boolean; heat: number }) => (w.spread + Math.min(0.05, o.speed * 0.006) + o.heat * 0.02) * (o.crouch ? 0.6 : 1);
/** Body armour takes most of a hit until it runs out. */
export function absorb(armour: number, dmg: number) { const a = Math.min(armour, dmg * 0.7); return { armour: armour - a, dmg: dmg - a }; }
/** Chance that an officer's shot lands. */
export const hitChance = (d: number, speed: number, crouch: boolean, stars: number) => Math.max(0.05, Math.min(0.75, (0.72 - d * 0.014 + (stars - 3) * 0.05) * (1 - Math.min(0.5, speed * 0.06)) * (crouch ? 0.7 : 1)));
/** Where a ray meets an upright person: distance along the ray and height above the feet, or null. */
export function hitPerson(o: V3, d: V3, foot: V3, tall = 1.8, r = 0.36): { t: number; h: number } | null {
  const ox = o.x - foot.x, oz = o.z - foot.z, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r; if (a < 1e-9) return null; const q = b * b - a * c; if (q < 0) return null; const t = (-b - Math.sqrt(q)) / a; if (t < 0) return null; const h = o.y + d.y * t - foot.y; return h < 0 || h > tall ? null : { t, h };
}
/** Adds a weapon found on the ground. Returns 'new', the number of rounds gained, or 'full' when nothing was taken. */
export function take(all: Weapons, id: WeaponId, rounds: number): 'new' | 'full' | number {
  const w = WEAPONS[id], h = all[id]; if (id === 'fists') return 'full'; if (!h) { const mag = Math.min(w.mag, rounds); all[id] = { mag, ammo: Math.min(w.ammo * AMMO_CAP, rounds - mag) }; return 'new'; }
  const n = Math.min(rounds, w.ammo * AMMO_CAP - h.ammo); if (n <= 0) return 'full'; h.ammo += n; return n;
}
