import type { V3 } from '../core/math';
/** Weapon rules with no rendering attached, so they can be tested without a browser. */
export type WeaponId = 'fists' | 'bat' | 'pistol' | 'shotgun' | 'rifle' | 'tranq' | 'machete' | 'sandpiper' | 'shrike' | 'kestrel' | 'albatross' | 'cassowary' | 'thunderclap' | 'seafog';
/** Things that can be fitted to a gun at the workbench. */
export type PartId = 'suppressor' | 'reflex' | 'scope' | 'foregrip' | 'bigmag';
export interface WeaponDef { id: WeaponId; name: string; note: string; gun: boolean; dmg: number; /** Seconds between shots or swings. */ gap: number; mag: number; pellets: number; /** Cone in radians when standing still and aiming. */ spread: number; range: number; reload: number; auto: boolean; price: number; ammo: number; ammoPrice: number; loud: number; kick: number; /** What a hit to the head multiplies by; 2 when not given. */ head?: number; /** Sideways pull of the recoil, against its upward pull. */ sway?: number; /** Shots before the climb levels off. */ climb?: number; /** How much worse the aim is from the hip; 2.4 when not given. */ hip?: number; /** Magnification when aiming through glass. */ zoom?: number; /** Speed of the round in m/s, for guns that reach far enough for it to drop. */ speed?: number; /** Rounds go in one at a time. */ single?: boolean; /** Leaves the hand when used. */ thrown?: boolean; silent?: boolean }
export const WEAPONS: Record<WeaponId, WeaponDef> = {
  fists: { id: 'fists', name: 'Fists', note: '', gun: false, dmg: 16, gap: 0.42, mag: 0, pellets: 0, spread: 0, range: 1.9, reload: 0, auto: false, price: 0, ammo: 0, ammoPrice: 0, loud: 0, kick: 0 },
  bat: { id: 'bat', name: 'Baseball bat', note: 'Longer reach and hits harder than fists.', gun: false, dmg: 34, gap: 0.75, mag: 0, pellets: 0, spread: 0, range: 2.5, reload: 0, auto: false, price: 120, ammo: 0, ammoPrice: 0, loud: 0, kick: 0 },
  pistol: { id: 'pistol', name: 'Pistol', note: 'Accurate and quick to draw.', gun: true, dmg: 24, gap: 0.24, mag: 12, pellets: 1, spread: 0.006, range: 90, reload: 1.3, auto: false, price: 650, ammo: 36, ammoPrice: 60, loud: 45, kick: 0.012, sway: 0.3 },
  shotgun: { id: 'shotgun', name: 'Shotgun', note: 'Very strong up close, weak at a distance.', gun: true, dmg: 15, gap: 0.85, mag: 6, pellets: 8, spread: 0.05, range: 38, reload: 2.2, auto: false, price: 2200, ammo: 18, ammoPrice: 110, loud: 60, kick: 0.05, single: true, hip: 1.2 },
  rifle: { id: 'rifle', name: 'Rifle', note: 'Hold to keep firing. Long range.', gun: true, dmg: 22, gap: 0.105, mag: 30, pellets: 1, spread: 0.011, range: 150, reload: 1.9, auto: true, price: 5200, ammo: 90, ammoPrice: 180, loud: 70, kick: 0.011 },
  tranq: { id: 'tranq', name: 'Tranquilliser', note: 'Puts people and animals to sleep. Quiet.', gun: true, dmg: 0, gap: 1.1, mag: 1, pellets: 1, spread: 0.002, range: 120, reload: 1.1, auto: false, price: 1500, ammo: 12, ammoPrice: 90, loud: 6, kick: 0.02 },
  sandpiper: { id: 'sandpiper', name: 'Sandpiper', note: 'Submachine gun. Very fast, steady on the move, weak at a distance.', gun: true, dmg: 15, gap: 0.07, mag: 28, pellets: 1, spread: 0.014, range: 70, reload: 1.6, auto: true, price: 3100, ammo: 84, ammoPrice: 120, loud: 50, kick: 0.007, sway: 0.75, climb: 9, hip: 1.6 },
  shrike: { id: 'shrike', name: 'Shrike', note: 'Heavy revolver. Six slow, punishing shots.', gun: true, dmg: 58, gap: 0.46, mag: 6, pellets: 1, spread: 0.004, range: 110, reload: 2.1, auto: false, price: 2600, ammo: 24, ammoPrice: 110, loud: 65, kick: 0.045, head: 2.4 },
  kestrel: { id: 'kestrel', name: 'Kestrel', note: "Marksman's rifle with a 3x sight. One shot per pull.", gun: true, dmg: 46, gap: 0.26, mag: 12, pellets: 1, spread: 0.0022, range: 260, reload: 2, auto: false, price: 7400, ammo: 36, ammoPrice: 170, loud: 70, kick: 0.022, sway: 0.4, hip: 9, zoom: 3, speed: 620, head: 2.2 },
  albatross: { id: 'albatross', name: 'Albatross', note: 'Sniper rifle with a 6x sight. Hold Shift to steady your breath.', gun: true, dmg: 118, gap: 1.35, mag: 5, pellets: 1, spread: 0.0006, range: 420, reload: 2.7, auto: false, price: 12500, ammo: 20, ammoPrice: 220, loud: 90, kick: 0.06, hip: 60, zoom: 6, speed: 780, head: 3 },
  cassowary: { id: 'cassowary', name: 'Cassowary', note: 'Machine gun. A hundred rounds, heavy to carry, steadier when crouched.', gun: true, dmg: 25, gap: 0.09, mag: 100, pellets: 1, spread: 0.016, range: 170, reload: 4.2, auto: true, price: 14800, ammo: 200, ammoPrice: 340, loud: 80, kick: 0.012, sway: 0.6, climb: 14, hip: 3 },
  thunderclap: { id: 'thunderclap', name: 'Thunderclap', note: 'Blast charge. Bounces, then goes off after two seconds.', gun: true, dmg: 130, gap: 0.5, mag: 1, pellets: 0, spread: 0, range: 7, reload: 0.7, auto: false, price: 480, ammo: 2, ammoPrice: 300, loud: 60, kick: 0, thrown: true },
  seafog: { id: 'seafog', name: 'Sea fog', note: 'Smoke canister. Nobody can aim through the cloud.', gun: true, dmg: 0, gap: 0.5, mag: 1, pellets: 0, spread: 0, range: 5, reload: 0.7, auto: false, price: 260, ammo: 2, ammoPrice: 160, loud: 0, kick: 0, thrown: true },
  machete: { id: 'machete', name: 'Machete', note: 'Quicker than a bat, with a shorter reach.', gun: false, dmg: 38, gap: 0.6, mag: 0, pellets: 0, spread: 0, range: 2.2, reload: 0, auto: false, price: 280, ammo: 0, ammoPrice: 0, loud: 0, kick: 0 },
};
export const ORDER: WeaponId[] = ['fists', 'bat', 'pistol', 'shotgun', 'rifle', 'tranq', 'machete', 'sandpiper', 'shrike', 'kestrel', 'albatross', 'cassowary', 'thunderclap', 'seafog'];
/** Shape facts from tools/guns, in metres: [forward, up] of the muzzle and of the left hand, and [right, forward, up] of the port that cases leave from. `travel` is how far the slide, bolt or pump moves; `wait` is the pause before a hand-worked one starts. */
export const FIT: Partial<Record<WeaponId, { muzzle: [number, number]; port: [number, number, number]; left?: [number, number]; /** Where a sight stands and where a hand grip hangs. */ top?: [number, number]; under?: [number, number]; travel: number; time: number; wait: number; shell?: 'shell' | 'cartridge' }>> = {
  pistol: { muzzle: [0.147, 0.0355], port: [0.013, 0.05, 0.041], top: [-0.005, 0.0495], travel: 0.03, time: 0.09, wait: 0, shell: 'shell' },
  shotgun: { muzzle: [0.561, 0.036], port: [0.02, 0.04, 0.026], left: [0.325, -0.018], top: [0.03, 0.051], travel: 0.085, time: 0.34, wait: 0.26, shell: 'cartridge' },
  rifle: { muzzle: [0.507, 0.043], port: [0.017, 0.045, 0.042], left: [0.225, 0.01], top: [0.01, 0.064], under: [0.225, 0.022], travel: 0.035, time: 0.07, wait: 0, shell: 'shell' },
  tranq: { muzzle: [0.586, 0.034], port: [0.016, 0.02, 0.04], left: [0.22, -0.012], travel: 0.05, time: 0.4, wait: 0.35 },
  sandpiper: { muzzle: [0.267, 0.04], port: [0.02, 0.046, 0.046], left: [0.15, 0.004], top: [0.05, 0.0665], under: [0.155, 0.01], travel: 0.03, time: 0.055, wait: 0, shell: 'shell' },
  shrike: { muzzle: [0.2225, 0.044], port: [0.022, 0.04, 0.03], top: [0.03, 0.057], travel: 0.004, time: 0.12, wait: 0 },
  kestrel: { muzzle: [0.633, 0.044], port: [0.017, 0.05, 0.043], left: [0.255, 0.01], under: [0.29, 0.018], travel: 0.04, time: 0.09, wait: 0, shell: 'shell' },
  albatross: { muzzle: [0.746, 0.046], port: [0.017, 0.03, 0.05], left: [0.265, -0.006], travel: 0.075, time: 0.55, wait: 0.38, shell: 'shell' },
  cassowary: { muzzle: [0.654, 0.038], port: [0.025, 0.06, 0.046], left: [0.25, 0.006], top: [-0.05, 0.0675], under: [0.27, 0.016], travel: 0.04, time: 0.06, wait: 0, shell: 'shell' },
};
/** How the shop sets them out. */
export const SHELVES: [string, WeaponId[]][] = [['Hand to hand', ['bat', 'machete']], ['Sidearms', ['pistol', 'shrike']], ['Close and quick', ['sandpiper', 'shotgun']], ['Rifles', ['rifle', 'cassowary']], ['Long range', ['kestrel', 'albatross', 'tranq']], ['Thrown and protection', ['thunderclap', 'seafog']]];
export const ARMOUR_PRICE = 350, AMMO_CAP = 6;
export const PARTS: Record<PartId, { name: string; note: string; price: number }> = {
  suppressor: { name: 'Suppressor', note: 'Much quieter and no flash. Slightly less damage and reach.', price: 900 },
  reflex: { name: 'Reflex sight', note: 'A clear red dot. Tighter aim and a small zoom.', price: 450 },
  scope: { name: '3x scope', note: 'See and hit further. Poor from the hip.', price: 1100 },
  foregrip: { name: 'Hand grip', note: 'A third less recoil.', price: 600 },
  bigmag: { name: 'Extended magazine', note: 'Half as many rounds again. Slower to reload.', price: 750 },
};
/** Which parts each gun takes. */
export const TAKES: Partial<Record<WeaponId, PartId[]>> = { pistol: ['suppressor', 'reflex', 'bigmag'], shotgun: ['reflex'], rifle: ['suppressor', 'scope', 'foregrip', 'bigmag'], sandpiper: ['suppressor', 'reflex', 'foregrip', 'bigmag'], shrike: ['reflex'], kestrel: ['suppressor', 'foregrip', 'bigmag'], albatross: ['suppressor', 'bigmag'], cassowary: ['reflex', 'foregrip'] };
const made = new Map<string, WeaponDef>();
/** A weapon's numbers with its parts fitted. */
export function tuned(id: WeaponId, parts: PartId[] = []): WeaponDef {
  if (!parts.length) return WEAPONS[id]; const key = id + parts.join(), old = made.get(key); if (old) return old; const w = { ...WEAPONS[id] };
  for (const p of parts) { if (p === 'suppressor') { w.loud *= 0.25; w.dmg *= 0.92; w.range *= 0.9; w.silent = true; } else if (p === 'reflex') w.spread *= 0.75; else if (p === 'scope') { w.zoom = 3; w.spread *= 0.6; w.range *= 1.25; w.hip = 5; } else if (p === 'foregrip') { w.kick *= 0.67; w.sway = (w.sway ?? 0.5) * 0.8; } else { w.mag = Math.round(w.mag * 1.5); w.reload *= 1.15; } }
  made.set(key, w); return w;
}
/** Fits a part or takes it off again. Rounds that no longer fit go back in the pocket. */
export function fit(id: WeaponId, h: Held, p: PartId): boolean {
  if (!TAKES[id]?.includes(p) || !h.own?.includes(p)) return false; const on = h.parts ?? []; h.parts = on.includes(p) ? on.filter((q) => q !== p) : [...on, p]; const over = h.mag - tuned(id, h.parts).mag; if (over > 0) { h.mag -= over; h.ammo += over; } return true;
}
/** How the view climbs on the nth shot of a burst: always the same for the same gun, so it can be learned. Up and right are positive. */
export function recoil(w: WeaponDef, n: number): { up: number; side: number } { const top = w.climb ?? 11, late = n >= top, s = w.sway ?? 0.5; return { up: w.kick * (n === 0 ? 0.7 : late ? 0.22 : 1 - 0.35 * (n / top)), side: n < 3 ? 0 : w.kick * s * (late ? Math.sin((n - top) * 0.55 + 0.6) : 0.55 * Math.sin(n * 0.8)) }; }
/** How far a round falls by a distance. Sights are set for 100 m, so it is a little high before that. */
export const drop = (w: WeaponDef, d: number) => (w.speed ? (4.9 / (w.speed * w.speed)) * (d * d - 100 * d) * 2 : 0);
/** Reloading with a round still in the gun is quicker, because it need not be made ready. */
export const loadTime = (w: WeaponDef, h: Held) => (w.single ? 0.35 + 0.36 * Math.min(w.mag - h.mag, h.ammo) : w.reload * (h.mag > 0 && !w.thrown ? 0.8 : 1));
/** Hits to the head count most, and to the legs least. `h` is the height of the hit against the person's own. */
export const zone = (w: WeaponDef, h: number) => (h > 0.85 ? w.head ?? 2 : h < 0.42 ? 0.75 : 1);
/** What is left of a blast at a distance. */
export const blast = (w: WeaponDef, d: number) => (d >= w.range ? 0 : w.dmg * Math.min(1, 1.25 * (1 - d / w.range)));
/** Whether a line passes through a ball of smoke. */
export function through(a: V3, b: V3, c: V3, r: number) { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, L = x * x + y * y + z * z || 1, t = Math.max(0, Math.min(1, ((c.x - a.x) * x + (c.y - a.y) * y + (c.z - a.z) * z) / L)); return Math.hypot(a.x + x * t - c.x, a.y + y * t - c.y, a.z + z * t - c.z) < r; }
export interface Held { mag: number; ammo: number; /** Parts bought for this gun, and those fitted now. */ own?: PartId[]; parts?: PartId[] }
export type Weapons = Partial<Record<WeaponId, Held>>;
/** Keeps only known weapons with sensible numbers. */
export function repairWeapons(d: unknown): Weapons {
  const out: Weapons = {}; if (!d || typeof d !== 'object') return out; const n = (v: unknown, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(hi, Math.floor(v))) : 0);
  for (const id of ORDER) { const h = (d as Record<string, Held>)[id]; if (id === 'fists' || !h || typeof h !== 'object') continue; const list = (v: unknown) => (Array.isArray(v) ? (TAKES[id] ?? []).filter((p) => v.includes(p)) : []), own = list(h.own), parts = list(h.parts).filter((p) => own.includes(p)), w = tuned(id, parts), q: Held = { mag: n(h.mag, w.mag), ammo: n(h.ammo, w.ammo * AMMO_CAP) }; if (own.length) { q.own = own; q.parts = parts; } out[id] = q; } return out;
}
export const freshWeapon = (id: WeaponId): Held => ({ mag: WEAPONS[id].mag, ammo: WEAPONS[id].ammo });
/** Moves rounds from the pocket into the weapon. Returns how many moved. */
export function reload(id: WeaponId, h: Held, most = 999) { const n = Math.max(0, Math.min(tuned(id, h.parts).mag - h.mag, h.ammo, most)); h.mag += n; h.ammo -= n; return n; }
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
