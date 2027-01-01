/** How each animal behaves. Pure rules, tested without a browser. */
export type Kind = 'rex' | 'raptor' | 'trike' | 'stego' | 'apato' | 'para';
export interface Def { /** How much larger than its model it is drawn. */ size: number; id: Kind; name: string; type: 'giant' | 'herd' | 'charger' | 'pack' | 'apex'; long: number; tall: number; wide: number; hp: number; walk: number; run: number; turn: number; dmg: number; reach: number; sight: number; darts: number; photo: number; capture: number; /** How fast the feet travel in the walking and running moves, so they never slide. Without a second number it only ever walks. */ gait: [number, number?]; /** Metres between footfalls. */ step: number }
/** Larger than life, so that they tower over people, cars and trees. */
export const SIZE: Record<Kind, number> = { rex: 1.5, raptor: 1.5, trike: 1.4, stego: 1.45, apato: 1.8, para: 1.4 };
const grow = (d: Omit<Def, 'size'>): Def => { const k = SIZE[d.id]; return { ...d, size: k, long: d.long * k, tall: d.tall * k, wide: d.wide * k, reach: d.reach * k, walk: d.walk * Math.sqrt(k), turn: d.turn / Math.sqrt(k), sight: d.sight * Math.sqrt(k) }; };
/* top speeds follow studies of their bones and muscles: a grown Tyrannosaurus was about as fast as a good human runner, a Velociraptor clearly faster */
const RAW: Record<Kind, Omit<Def, 'size'>> = {
  rex: { id: 'rex', name: 'Tyrannosaurus', type: 'apex', long: 12, tall: 5.6, wide: 1.8, hp: 900, walk: 2.8, run: 8, turn: 1.3, dmg: 45, reach: 5.6, sight: 75, darts: 3, photo: 600, capture: 5000, gait: [3.4, 11], step: 2.4 },
  raptor: { id: 'raptor', name: 'Velociraptor', type: 'pack', long: 3.4, tall: 1.6, wide: 0.6, hp: 70, walk: 1.1, run: 10.8, turn: 5, dmg: 13, reach: 2.2, sight: 48, darts: 1, photo: 300, capture: 900, gait: [0.7, 5.6], step: 0.8 },
  trike: { id: 'trike', name: 'Triceratops', type: 'charger', long: 8, tall: 3.2, wide: 1.6, hp: 420, walk: 1.1, run: 7, turn: 1.4, dmg: 30, reach: 4.4, sight: 30, darts: 2, photo: 180, capture: 1400, gait: [1.05, 7.5], step: 1.4 },
  stego: { id: 'stego', name: 'Stegosaurus', type: 'charger', long: 8.5, tall: 3.8, wide: 1.5, hp: 420, walk: 1, run: 3.6, turn: 1.2, dmg: 26, reach: 4.6, sight: 28, darts: 2, photo: 180, capture: 1400, gait: [1.02, 7.3], step: 1.4 },
  apato: { id: 'apato', name: 'Apatosaurus', type: 'giant', long: 21, tall: 4.9, wide: 2, hp: 1200, walk: 0.95, run: 1.7, turn: 0.28, dmg: 0, reach: 0, sight: 26, darts: 4, photo: 220, capture: 2600, gait: [0.98], step: 2.6 },
  para: { id: 'para', name: 'Parasaurolophus', type: 'herd', long: 9, tall: 4.2, wide: 1.1, hp: 260, walk: 1.6, run: 11, turn: 2, dmg: 0, reach: 0, sight: 40, darts: 2, photo: 150, capture: 900, gait: [3.3, 15.9], step: 1.6 },
};
export const DINOS = Object.fromEntries(Object.entries(RAW).map(([k, d]) => [k, grow(d)])) as Record<Kind, Def>;
export type Mode = 'graze' | 'alert' | 'flee' | 'charge' | 'stalk' | 'hunt' | 'strike' | 'eat' | 'sleep' | 'down';
/** Distance at which an animal notices you. */
export const notice = (d: Def, o: { crouch: boolean; speed: number; night: number; behind: boolean; vehicle: boolean }) => d.sight * (o.vehicle ? 1.2 : (o.crouch ? 0.4 : 1) * (o.speed > 5 ? 1.25 : o.speed < 0.4 ? 0.75 : 1)) * (o.behind ? 0.6 : 1) * (d.type === 'pack' || d.type === 'apex' ? 1 + o.night * 0.2 : 1 - o.night * 0.2);
export interface Ctx { dist: number; /** The player is running or driving. */ fast?: boolean; /** Notices the player now. */ seen: boolean; /** Seconds since last noticed. */ lost: number; loud: boolean; hurt: boolean; /** The player is down, safe or out of bounds. */ off: boolean }
/** Next behaviour. `t` is how long the present one has lasted. */
export function think(d: Def, m: Mode, t: number, c: Ctx): Mode {
  if (m === 'sleep' || m === 'down') return m; if (m === 'eat') return t > 5 ? 'graze' : m; const hunter = d.type === 'pack' || d.type === 'apex';
  if (hunter) {
    if (m === 'strike') return t > 0.95 ? (c.off ? 'graze' : 'hunt') : m; if (c.off || (m === 'hunt' && c.lost > (d.type === 'apex' ? 12 : 8))) return 'graze'; if (m === 'stalk') return c.hurt || c.loud || c.fast || c.dist < 13 || t > 14 ? 'alert' : c.lost > 5 ? 'graze' : m; if (m === 'hunt') return c.dist < d.reach ? 'strike' : m; if (m === 'alert') return t > (d.type === 'apex' ? 1.6 : 0.7) ? (c.seen || c.hurt || c.loud ? 'hunt' : t > 4 ? 'graze' : m) : m; return d.type === 'pack' && c.seen && !c.hurt && !c.loud && !c.fast && c.dist > 18 ? 'stalk' : c.seen || c.hurt || c.loud ? 'alert' : 'graze';
  }
  /* Nothing on the island frightens the giants. They stop to look at you, and stroll off when hurt. */
  if (d.type === 'giant') return c.hurt ? 'flee' : m === 'flee' && t < 9 ? m : c.seen && c.dist < 8 && (m === 'alert' ? t < 7 : t > 12) ? 'alert' : 'graze';
  if (d.type === 'charger') { if (m === 'strike') return t > 0.95 ? 'graze' : m; if (m === 'charge') return c.off || t > 8 ? 'graze' : c.dist < d.reach ? 'strike' : m; if (c.hurt && !c.off) return 'charge'; if (c.loud) return 'flee'; if (m === 'alert') return c.dist > 13 || c.off ? 'graze' : m; if (m === 'flee') return t > 6 ? 'graze' : m; return c.seen && c.dist < 9 ? 'alert' : 'graze'; }
  if (c.loud || c.hurt || (c.seen && c.fast && c.dist < 7)) return 'flee'; if (m === 'flee' && t < 6) return m; return c.seen && c.dist < 12 ? 'alert' : 'graze';
}
/** Each pack member aims for its own side, so they circle instead of queueing. */
export const flank = (i: number, n: number, dist: number) => (n < 2 || dist < 5 ? 0 : ((i / (n - 1)) * 2 - 1) * Math.min(1.1, dist * 0.05));
/** What a photo is worth: closer and better centred is better. 0 when out of range. */
export const photoValue = (d: Def, dist: number, off: number, fresh: boolean) => (dist > 95 || off > 0.35 ? 0 : Math.round((d.photo * (fresh ? 1 : 0.12) * (1.1 - Math.min(0.7, dist / 110)) * (1 - off)) / 5) * 5);
