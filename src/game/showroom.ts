import type { Game } from './game';
import type { Vehicle } from '../entities/vehicle';
import type { OwnedVehicle } from './state';
import { DEFS } from '../entities/vehicleDefs';
import { ROOMS } from '../world/interiors';
import { dist2 } from '../core/math';

/** Where cars stand, relative to the middle of the room. The first is the turntable. */
const BAYS: [number, number, number][] = [[0, -1.5, 0], [-11, -7.4, 0.5], [-11, -1.4, 0.5], [-11, 4.6, 0.5], [11, -7.4, -0.5], [11, -1.4, -0.5], [11, 4.6, -0.5]];
/** The player's own cars on show in the walk-in garage. */
export class Showroom {
  private cars: { v: Vehicle; o: OwnedVehicle; spin: boolean }[] = []; private first: OwnedVehicle | null = null; private on = false; private a = 0.6;
  constructor(private g: Game) {}
  private clear() { for (const c of this.cars) this.g.fleet.remove(c.v); this.cars = []; }
  private fill() {
    const g = this.g, r = ROOMS.showroom, out = g.garage.active && g.garage.ownedOf(g.garage.active), L = g.state.d.garage.filter((o) => !!DEFS[o.id].handling && o !== out); this.clear(); if (this.first && L.includes(this.first)) { L.splice(L.indexOf(this.first), 1); L.unshift(this.first); }
    L.slice(0, BAYS.length).forEach((o, i) => { const [x, z, yaw] = BAYS[i], v = g.fleet.spawn(o.id, { x: r.x + x, y: r.y + (i ? 0.12 : 0.3), z: r.z + z }, i ? yaw : this.a, o.paint); v.keep = true; v.setMods(o); v.setLook(o); v.phys.controls.handbrake = true; this.cars.push({ v, o, spin: !i }); });
  }
  update(dt: number) {
    const here = this.g.inside?.room.id === 'showroom'; if (here !== this.on) { this.on = here; if (here) this.fill(); else this.clear(); } if (!here) return;
    const t = this.cars[0]; if (t) { this.a += dt * 0.22; const b = t.v.phys.body, p = b.translation(), r = ROOMS.showroom; b.setTranslation({ x: r.x + BAYS[0][0], y: p.y, z: r.z + BAYS[0][1] }, true); b.setRotation({ x: 0, y: Math.sin(this.a / 2), z: 0, w: Math.cos(this.a / 2) }, true); b.setLinvel({ x: 0, y: b.linvel().y, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); }
  }
  option(): { text: string; run: () => void } | null {
    const g = this.g, p = g.player.pos; let best: (typeof this.cars)[0] | null = null, bd = 4.3; for (const c of this.cars) { const q = c.v.pos, d = dist2(q.x, q.z, p.x, p.z); if (d < bd) { bd = d; best = c; } } if (!best) return null; const c = best, i = () => g.state.d.garage.indexOf(c.o);
    return { text: c.v.def.name, run: () => g.menus.choose(c.v.def.name, [{ name: 'Customise', note: 'Paint, stripes, wheels and upgrades.', run: () => g.menus.garage({ v: c.v, own: c.o }) }, ...(c.spin ? [] : [{ name: 'Put on the turntable', note: 'See it from every side.', run: () => { this.first = c.o; this.fill(); g.audio.click(); } }]), { name: 'Drive it out', note: 'It will be waiting on the street.', run: () => { const k = i(); g.leaveRoom(); setTimeout(() => g.garage.deliver(k, 'land'), 700); } }]) };
  }
}
