import type { Game } from './game';
import type { Vehicle } from '../entities/vehicle';
import type { OwnedVehicle } from './state';
import { AMBIENT } from '../world/layout';
import { roads } from '../world/roads';
import { DEFS } from '../entities/vehicleDefs';
import { dist2 } from '../core/math';
import { onIsle } from '../dino/layout';
import { HAL_CARS, inHal } from '../resort/isleplan';

type Kind = 'land' | 'air' | 'sea';
const SLOTS: Record<'air' | 'sea', { x: number; z: number; yaw: number }[]> = {
  air: [{ x: -640, z: 130, yaw: Math.PI }, { x: -640, z: 190, yaw: Math.PI }, { x: -640, z: 330, yaw: Math.PI }],
  sea: [{ x: -168, z: 880, yaw: 0 }, { x: -168, z: 905, yaw: 0 }, { x: -234, z: 880, yaw: 0 }, { x: -234, z: 905, yaw: 0 }],
};
export const kindOf = (id: string): Kind => (DEFS[id].handling ? 'land' : DEFS[id].cls === 'air' ? 'air' : 'sea');
interface Slot { def: string; x: number; z: number; yaw: number; paint: string | null; v: Vehicle | null; owned: OwnedVehicle | null }

/** Vehicles the player owns, plus craft that wait around the map. */
export class Garage {
  active: Vehicle | null = null; private links = new Map<Vehicle, OwnedVehicle>(); private slots: Slot[] = [...AMBIENT, ...HAL_CARS].map((a) => ({ def: a.def, x: a.x, z: a.z, yaw: a.yaw, paint: a.paint ?? null, v: null, owned: null })); private t = 0;
  constructor(private g: Game) {}
  ownedOf(v: Vehicle) { return this.links.get(v) ?? null; }
  private bind(v: Vehicle, o: OwnedVehicle) { v.owned = true; v.setMods(o); if (o.style || o.rims || o.wing) v.setLook(o); this.links.set(v, o); }
  /** Puts away the car that was last delivered. */
  recall() { const v = this.active, g = this.g; this.active = null; if (!v) return; if (g.player.vehicle === v) g.toggleVehicle(); this.links.delete(v); if (g.fleet.list.includes(v)) g.fleet.remove(v); }
  /** An empty stretch of kerb close to the player. */
  private kerb() {
    const f = this.g.focus; let best: { x: number; z: number; yaw: number } | null = null, bd = Infinity;
    for (const r of roads) for (let i = 1; i < r.pts.length - 1; i++) { const p = r.pts[i], q = r.pts[i + 1], L = Math.hypot(q.x - p.x, q.z - p.z) || 1, dx = (q.x - p.x) / L, dz = (q.z - p.z) / L, x = p.x - dz * 4.6, z = p.z + dx * 4.6, d = dist2(x, z, f.x, f.z); if (d < 6 || d >= bd || this.g.fleet.list.some((v) => dist2(v.pos.x, v.pos.z, x, z) < 6.5)) continue; bd = d; best = { x, z, yaw: Math.atan2(dx, dz) }; }
    return best;
  }
  deliver(i: number, kind: Kind) {
    const g = this.g, o = g.state.d.garage[i]; if (!o) return; if (kind !== 'land') { this.sync(); const s = this.slots.find((q) => q.owned === o); g.travel.head(s ? { name: DEFS[o.id].name, x: s.x, z: s.z } : null); g.toast(kind === 'air' ? 'Waiting at the airfield' : 'Waiting at the marina', 'info'); return; }
    const k = this.kerb(); if (!k) return g.toast('No road close enough for a delivery', 'bad'); this.recall(); const v = g.fleet.spawnAt(o.id, k.x, k.z, k.yaw, o.paint); this.bind(v, o); this.active = v; g.toast(`${v.def.name} is parked nearby`, 'good');
  }
  /** Gives every owned aircraft and boat a parking slot. */
  private sync() {
    const L = this.g.state.d.garage; for (const s of [...this.slots]) if (s.owned && !L.includes(s.owned)) { if (s.v && s.v !== this.g.player.vehicle) { this.links.delete(s.v); this.g.fleet.remove(s.v); } this.slots.splice(this.slots.indexOf(s), 1); }
    for (const o of L) { const k = kindOf(o.id); if (k === 'land' || this.slots.some((s) => s.owned === o)) continue; const free = SLOTS[k].find((p) => !this.slots.some((s) => s.owned && s.x === p.x && s.z === p.z)); if (free) this.slots.push({ def: o.id, ...free, paint: o.paint, v: null, owned: o }); }
  }
  update(dt: number) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.6; const g = this.g, f = g.focus; this.sync();
    if (this.active && !g.fleet.list.includes(this.active)) { this.links.delete(this.active); this.active = null; }
    for (const s of this.slots) {
      const d = dist2(s.x, s.z, f.x, f.z); if (s.v) { if (!g.fleet.list.includes(s.v)) s.v = null; else if (s.v !== g.player.vehicle && !g.reserved.has(s.v) && dist2(s.v.pos.x, s.v.pos.z, f.x, f.z) > 300) { this.links.delete(s.v); g.fleet.remove(s.v); s.v = null; } }
      if (!s.v && d < 240 && (g.isle.state === 'ready' || !onIsle(s.x, s.z)) /* there is only sea bed before the island is built */ && (!inHal(s.x, s.z) || g.resort.isle === 'ready') && !g.races.active && !g.fleet.list.some((v) => dist2(v.pos.x, v.pos.z, s.x, s.z) < (s.def === 'cycle' ? 1 : v.def.id === 'cycle' ? 3 : 6))) { s.v = g.fleet.spawnAt(s.def, s.x, s.z, s.yaw, s.paint); if (s.owned) this.bind(s.v, s.owned); }
    }
  }
}
