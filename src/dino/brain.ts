/** How each animal behaves. Pure rules, tested without a browser. */
export type Kind = 'rex' | 'raptor' | 'trike' | 'stego' | 'apato' | 'para';
export interface Def { id: Kind; name: string; type: 'herd' | 'charger' | 'pack' | 'apex'; long: number; tall: number; wide: number; hp: number; walk: number; run: number; turn: number; dmg: number; reach: number; sight: number; darts: number; photo: number; capture: number }
export const DINOS: Record<Kind, Def> = {
  rex: { id: 'rex', name: 'Tyrannosaurus', type: 'apex', long: 12, tall: 5.6, wide: 1.8, hp: 900, walk: 3, run: 9.4, turn: 1.3, dmg: 45, reach: 5.6, sight: 75, darts: 3, photo: 600, capture: 5000 },
  raptor: { id: 'raptor', name: 'Velociraptor', type: 'pack', long: 3.4, tall: 1.6, wide: 0.6, hp: 70, walk: 1.7, run: 8.2, turn: 5, dmg: 13, reach: 2.2, sight: 48, darts: 1, photo: 300, capture: 900 },
  trike: { id: 'trike', name: 'Triceratops', type: 'charger', long: 8, tall: 3.2, wide: 1.6, hp: 420, walk: 1.5, run: 7.4, turn: 1.6, dmg: 30, reach: 4.4, sight: 30, darts: 2, photo: 180, capture: 1400 },
  stego: { id: 'stego', name: 'Stegosaurus', type: 'charger', long: 8.5, tall: 3.8, wide: 1.5, hp: 420, walk: 1.4, run: 6, turn: 1.6, dmg: 26, reach: 4.6, sight: 28, darts: 2, photo: 180, capture: 1400 },
  apato: { id: 'apato', name: 'Apatosaurus', type: 'herd', long: 21, tall: 4.9, wide: 2, hp: 1200, walk: 1.5, run: 4.4, turn: 0.7, dmg: 0, reach: 0, sight: 26, darts: 4, photo: 220, capture: 2600 },
  para: { id: 'para', name: 'Parasaurolophus', type: 'herd', long: 9, tall: 4.2, wide: 1.1, hp: 260, walk: 1.8, run: 8.4, turn: 2, dmg: 0, reach: 0, sight: 40, darts: 2, photo: 150, capture: 900 },
};
export type Mode = 'graze' | 'alert' | 'flee' | 'charge' | 'hunt' | 'strike' | 'sleep' | 'down';
/** Distance at which an animal notices you. */
export const notice = (d: Def, o: { crouch: boolean; speed: number; night: number; behind: boolean; vehicle: boolean }) => d.sight * (o.vehicle ? 1.2 : (o.crouch ? 0.4 : 1) * (o.speed > 5 ? 1.25 : o.speed < 0.4 ? 0.75 : 1)) * (o.behind ? 0.6 : 1) * (d.type === 'pack' || d.type === 'apex' ? 1 + o.night * 0.2 : 1 - o.night * 0.2);
export interface Ctx { dist: number; /** Notices the player now. */ seen: boolean; /** Seconds since last noticed. */ lost: number; loud: boolean; hurt: boolean; /** The player is down, safe or out of bounds. */ off: boolean }
/** Next behaviour. `t` is how long the present one has lasted. */
export function think(d: Def, m: Mode, t: number, c: Ctx): Mode {
  if (m === 'sleep' || m === 'down') return m; const hunter = d.type === 'pack' || d.type === 'apex';
  if (hunter) {
    if (m === 'strike') return t > 0.95 ? (c.off ? 'graze' : 'hunt') : m; if (c.off || (m === 'hunt' && c.lost > 7)) return 'graze'; if (m === 'hunt') return c.dist < d.reach ? 'strike' : m; if (m === 'alert') return t > (d.type === 'apex' ? 1.6 : 0.7) ? (c.seen || c.hurt || c.loud ? 'hunt' : t > 4 ? 'graze' : m) : m; return c.seen || c.hurt || c.loud ? 'alert' : 'graze';
  }
  if (d.type === 'charger') { if (m === 'strike') return t > 0.95 ? 'graze' : m; if (m === 'charge') return c.off || t > 8 ? 'graze' : c.dist < d.reach ? 'strike' : m; if (c.hurt && !c.off) return 'charge'; if (m === 'alert') return c.dist > 16 || c.off ? 'graze' : t > 2.6 && c.dist < 11 ? 'charge' : m; if (c.loud) return m === 'flee' ? m : 'flee'; if (m === 'flee') return t > 6 ? 'graze' : m; return c.seen && c.dist < 14 ? 'alert' : 'graze'; }
  if (c.loud || c.hurt || (c.seen && c.dist < d.sight * 0.42)) return 'flee'; return m === 'flee' && t < 6 ? m : 'graze';
}
/** Each pack member aims for its own side, so they circle instead of queueing. */
export const flank = (i: number, n: number, dist: number) => (n < 2 || dist < 5 ? 0 : ((i / (n - 1)) * 2 - 1) * Math.min(1.1, dist * 0.05));
/** What a photo is worth: closer and better centred is better. 0 when out of range. */
export const photoValue = (d: Def, dist: number, off: number, fresh: boolean) => (dist > 95 || off > 0.35 ? 0 : Math.round((d.photo * (fresh ? 1 : 0.12) * (1.1 - Math.min(0.7, dist / 110)) * (1 - off)) / 5) * 5);
