import type { Game } from './game';
import type { Vehicle } from '../entities/vehicle';
import type { OwnedVehicle } from './state';
import { AMBIENT } from '../world/layout';
import { roads } from '../world/roads';
import { DEFS } from '../entities/vehicleDefs';
import { dist2, rotate } from '../core/math';
import { RAPIER } from '../physics/physics';
import { heightAt } from '../world/terrain';
import type { InstancedMesh } from '../gfx/babylon';
import { onIsle } from '../dino/layout';
import { JEEPS } from '../lands/sylvara';
import { RIDES } from '../lands/qadira';
import { RIDES as TOWN_CARS } from '../lands/meridia';
import { landAt } from '../lands/lands';
import { HAL_CARS, inHal } from '../resort/isleplan';

type Kind = 'land' | 'air' | 'sea';
const SLOTS: Record<'air' | 'sea', { x: number; z: number; yaw: number }[]> = {
  air: [{ x: -640, z: 130, yaw: Math.PI }, { x: -640, z: 190, yaw: Math.PI }, { x: -640, z: 330, yaw: Math.PI }],
  sea: [{ x: -168, z: 880, yaw: 0 }, { x: -168, z: 905, yaw: 0 }, { x: -234, z: 880, yaw: 0 }, { x: -234, z: 905, yaw: 0 }],
};
export const kindOf = (id: string): Kind => (DEFS[id].handling ? 'land' : DEFS[id].cls === 'air' ? 'air' : 'sea');
interface Slot { def: string; x: number; z: number; yaw: number; paint: string | null; v: Vehicle | null; owned: OwnedVehicle | null; /** Stands on a trailer at home. */ home?: boolean; /** Somebody has been out with it. */ used?: boolean; stand?: InstancedMesh | null }

/** Where boats stand on their trailers beside your house, and how far a truck may be to load one. */
export const YARD = [{ x: -242, z: -217, yaw: 0 }, { x: -237.4, z: -217, yaw: 0 }, { x: -242, z: -226, yaw: 0 }, { x: -237.4, z: -226, yaw: 0 }]; const REACH = 17, BED = 0.92, TRUCK = 'flatbed';
/** Vehicles the player owns, plus craft that wait around the map. */
export class Garage {
  active: Vehicle | null = null; private links = new Map<Vehicle, OwnedVehicle>(); private slots: Slot[] = [...AMBIENT, ...HAL_CARS, ...JEEPS, ...RIDES, ...TOWN_CARS].map((a) => ({ def: a.def, x: a.x, z: a.z, yaw: a.yaw, paint: a.paint ?? null, v: null, owned: null })); private t = 0;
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
  /** What rides on the truck. */ cargo: { truck: Vehicle; v: Vehicle; o: OwnedVehicle } | null = null;
  private drop(s: Slot) { if (s.v) { this.links.delete(s.v); if (this.g.fleet.list.includes(s.v)) this.g.fleet.remove(s.v); s.v = null; } if (s.stand) { this.g.bank.release(s.stand); s.stand = null; } }
  /** Keeps the cargo on the bed of the truck. Runs with the physics. */
  carry() {
    const c = this.cargo; if (!c) return; const L = this.g.fleet.list; if (!L.includes(c.truck) || c.truck.dead || !L.includes(c.v)) { this.cargo = null; this.links.delete(c.v); if (L.includes(c.v)) this.g.fleet.remove(c.v); return; }
    const t = c.truck.phys.body, q = t.rotation(), p = t.translation(), h = c.v.def.craft!.half, o = rotate(q, { x: 0, y: BED + h.y * 0.62, z: -1.05 - Math.max(0, h.z - 2.1) }); c.v.phys.body.setTranslation({ x: p.x + o.x, y: p.y + o.y, z: p.z + o.z }, false); c.v.phys.body.setRotation(q, false);
  }
  /** Open water within reach of a truck, and the way out to sea from it. */
  private water(x: number, z: number, room: number) { for (let r = 6; r <= 46; r += 4) for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (heightAt(X, Z) > -1.1 || heightAt(X + Math.sin(a) * room, Z + Math.cos(a) * room) > -1.3 || this.g.groundAt(X, Z, 3) > -0.4 || this.g.fleet.list.some((v) => dist2(v.pos.x, v.pos.z, X, Z) < 6)) continue; return { x: X, z: Z, yaw: a }; } return null; }
  private mine() { const v = this.g.player.vehicle; const t = v ?? this.active; return t && t.def.id === TRUCK && !t.dead && this.links.has(t) ? t : null; }
  /** Loading a boat at home, and putting it into the water from the truck. */
  option(): { text: string; run: () => void } | null {
    const g = this.g, f = g.focus, truck = this.mine(), c = this.cargo;
    if (c) { if (dist2(c.truck.pos.x, c.truck.pos.z, f.x, f.z) > 5.5 || Math.abs(c.truck.speed) > 1) return null; const w = this.water(c.truck.pos.x, c.truck.pos.z, c.v.length), name = c.v.def.name; if (w) return { text: `Put the ${name} into the water`, run: () => { this.links.delete(c.v); g.fleet.remove(c.v); this.cargo = null; c.o.home = false; const v = g.fleet.spawnAt(c.o.id, w.x, w.z, w.yaw, c.o.paint); this.bind(v, c.o); this.slots = this.slots.filter((s) => s.owned !== c.o); this.slots.push({ def: c.o.id, ...w, paint: c.o.paint, v, owned: c.o }); g.audio.splash(); g.toast(`The ${name} is in the water. It is taken home when you are done.`, 'good'); void g.save(); } }; return dist2(f.x, f.z, YARD[0].x, YARD[0].z) < 30 ? { text: `Take the ${name} off the truck`, run: () => { this.links.delete(c.v); g.fleet.remove(c.v); this.cargo = null; } } : null; }
    const s = this.slots.find((q) => q.home && q.v && dist2(q.x, q.z, f.x, f.z) < (truck ? REACH : 4.6)); if (!s || (g.player.vehicle && g.player.vehicle !== truck)) return null; const name = DEFS[s.def].name, near = truck && dist2(truck.pos.x, truck.pos.z, s.x, s.z) < REACH; if (near) return { text: `Load the ${name} on the truck`, run: () => this.load(s, truck) }; if (g.player.vehicle) return null;
    const i = g.state.d.garage.findIndex((o) => o.id === TRUCK), price = `$${DEFS[TRUCK].price.toLocaleString('en-US')}`; return { text: name, run: () => g.menus.choose(name, [i >= 0 ? { name: 'Bring my truck', note: 'Your Flatbed comes to the street. Stand here or drive closer, then load up.', run: () => this.deliver(i, 'land') } : { name: `Buy a Flatbed truck, ${price}`, note: 'It carries your boats to any shore. Bought here, it is brought to the street.', run: () => { const r = g.state.buyVehicle(TRUCK, '#d8433f'); if (r !== 'ok') return g.toast(r === 'poor' ? `A Flatbed costs ${price}` : 'Your garage is full. Sell something first.', 'bad'); g.audio.cash(); void g.save(); this.deliver(g.state.d.garage.length - 1, 'land'); } }]) };
  }
  private load(s: Slot, truck: Vehicle) { const g = this.g, o = s.owned!, v = g.fleet.spawn(o.id, { x: s.x, y: truck.pos.y + 3, z: s.z }, truck.yaw, o.paint); this.drop(s); this.bind(v, o); v.stowed = true; v.keep = true; v.phys.body.setEnabled(false); this.cargo = { truck, v, o }; this.carry(); g.audio.thud(truck.pos, 5); g.toast(`The ${v.def.name} is on the truck. Drive to any shore to put it in the water.`, 'good'); }
  /** What is left behind after use is taken home. */
  private fetch() {
    const g = this.g, f = g.focus; for (const s of this.slots) { if (!s.owned || s.home || kindOf(s.def) !== 'sea' || !s.v) continue; if (s.v === g.player.vehicle) { s.used = true; continue; } if (!s.used || g.reserved.has(s.v) || g.player.dead || dist2(s.v.pos.x, s.v.pos.z, f.x, f.z) < 55) continue; s.owned.home = true; this.drop(s); g.toast(`Your ${DEFS[s.def].name} was taken home. A Flatbed truck carries it to any shore.`, 'info'); void g.save(); }
    const a = this.active; if (a && a !== g.player.vehicle && !a.dead && this.cargo?.truck !== a && !g.reserved.has(a) && !g.inside && dist2(a.pos.x, a.pos.z, f.x, f.z) > 320) { const n = a.def.name; this.recall(); g.toast(`Your ${n} was taken back to your garage`, 'info'); }
  }
  deliver(i: number, kind: Kind) {
    const g = this.g, o = g.state.d.garage[i]; if (!o) return; if (kind !== 'land') { this.sync(); const s = this.slots.find((q) => q.owned === o); g.travel.head(s ? { name: DEFS[o.id].name, x: s.x, z: s.z } : null); g.toast(kind === 'air' ? 'Waiting at the airfield' : o.home ? 'Parked at your home' : 'Waiting at the marina. It is taken home after use', 'info'); return; }
    const k = this.kerb(); if (!k) return g.toast('No road close enough for a delivery', 'bad'); this.recall(); const v = g.fleet.spawnAt(o.id, k.x, k.z, k.yaw, o.paint); this.bind(v, o); this.active = v; g.toast(`${v.def.name} is parked nearby`, 'good');
  }
  /** Stands a boat on its trailer. */
  private park(s: Slot) { const g = this.g, y = g.groundAt(s.x, s.z), h = DEFS[s.def].craft!.half, v = (s.v = g.fleet.spawn(s.def, { x: s.x, y: y + 0.62 + h.y * 0.62, z: s.z }, s.yaw, s.paint)); this.bind(v, s.owned!); v.stowed = true; v.keep = true; v.phys.body.setBodyType(RAPIER.RigidBodyType.Fixed, true); const m = (s.stand = g.bank.instance('trailer' + Math.round(h.z * 10), (q) => { const S: [number, number, number] = [150, 156, 162], K: [number, number, number] = [30, 31, 34], w = h.x * 0.8, l = h.z * 0.85; for (const e of [-1, 1]) { q.box(e * w * 0.7, 0.42, 0, 0.05, 0.05, l, S); q.box(e * w * 0.5, 0.56, 0, 0.09, 0.07, l * 0.8, [70, 74, 92]); q.cyl(e * (w + 0.16) - 0.09, 0.3, -l * 0.25, 0.3, 0.3, 0.18, K, { seg: 16, q: { x: 0, y: 0, z: -Math.SQRT1_2, w: Math.SQRT1_2 } }); } for (const z of [-0.9, -0.25, 0.5]) q.box(0, 0.38, l * z, w + 0.1, 0.045, 0.05, S); q.box(0, 0.42, l + 0.5, 0.05, 0.05, 0.6, S); q.cyl(0, 0, l + 0.9, 0.04, 0.04, 0.45, S); })); m.position.set(s.x, y, s.z); m.rotation.y = s.yaw; }
  /** Gives every owned aircraft and boat a parking slot. */
  private sync() {
    const L = this.g.state.d.garage; for (const s of [...this.slots]) if (s.owned && (!L.includes(s.owned) || (!!s.owned.home !== !!s.home && kindOf(s.def) === 'sea'))) { if (s.v && s.v === this.g.player.vehicle) this.links.delete(s.v); else this.drop(s); this.slots.splice(this.slots.indexOf(s), 1); } if (this.cargo && !L.includes(this.cargo.o)) { this.g.fleet.remove(this.cargo.v); this.cargo = null; }
    for (const o of L) { const k = kindOf(o.id); if (k === 'land' || this.slots.some((s) => s.owned === o)) continue; const home = k === 'sea' && !!o.home, free = (home ? YARD : SLOTS[k]).find((p) => !this.slots.some((s) => s.owned && s.x === p.x && s.z === p.z)); if (free) this.slots.push({ def: o.id, ...free, paint: o.paint, v: null, owned: o, home }); }
  }
  update(dt: number) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.6; const g = this.g, f = g.focus; this.sync(); this.fetch();
    if (this.active && !g.fleet.list.includes(this.active)) { this.links.delete(this.active); this.active = null; }
    for (const s of this.slots) {
      const d = dist2(s.x, s.z, f.x, f.z); if (s.home) { if (this.cargo?.o === s.owned || d > 260) this.drop(s); else if (!s.v && d < 220) this.park(s); continue; } if (s.v) { if (!g.fleet.list.includes(s.v)) s.v = null; else if (s.v !== g.player.vehicle && !g.reserved.has(s.v) && dist2(s.v.pos.x, s.v.pos.z, f.x, f.z) > 300) { this.links.delete(s.v); g.fleet.remove(s.v); s.v = null; } }
      if (!s.v && d < 240 && (g.isle.state === 'ready' || !onIsle(s.x, s.z)) /* there is only sea bed before the island is built */ && (!inHal(s.x, s.z) || g.resort.isle === 'ready') && ((l) => !l || g.resort.lands.state(l.id) === 'ready')(s.owned ? null : landAt(s.x, s.z)) && !g.races.active && !g.fleet.list.some((v) => dist2(v.pos.x, v.pos.z, s.x, s.z) < (s.def === 'cycle' ? 1 : v.def.id === 'cycle' ? 3 : 6))) { s.v = g.fleet.spawnAt(s.def, s.x, s.z, s.yaw, s.paint); if (s.owned) this.bind(s.v, s.owned); }
    }
  }
}
