import type { Game } from './game';
import type { InstancedMesh } from '../gfx/babylon';
import { WEAPONS, take, type WeaponId } from './weapons';
import { dist2, type V2 } from '../core/math';

interface Drop { id: WeaponId; rounds: number; x: number; y: number; z: number; t: number; m: InstancedMesh }
/** Weapons left on the ground by people who were knocked out. Walk over one to take it, or press E from a slow vehicle. */
export class Drops {
  list: Drop[] = []; private told = 0;
  constructor(private g: Game) {}
  add(id: WeaponId, at: V2, rounds = 0) {
    const g = this.g, m = g.combat.model(id); if (!m) return; if (this.list.length > 11) this.remove(this.list[0]);
    const a = Math.random() * 6.28, x = at.x + Math.sin(a) * 0.7, z = at.z + Math.cos(a) * 0.7; m.scaling.setAll(1.35); this.list.push({ id, rounds, x, y: g.groundAt(x, z), z, t: 60, m });
  }
  private remove(d: Drop) { this.list.splice(this.list.indexOf(d), 1); this.g.bank.release(d.m); }
  clear() { for (const d of [...this.list]) this.remove(d); }
  near(r: number): Drop | null { const f = this.g.focus; let best: Drop | null = null, bd = r; for (const d of this.list) { const q = dist2(d.x, d.z, f.x, f.z); if (q < bd && Math.abs(d.y - f.y) < 3) { bd = q; best = d; } } return best; }
  take(d: Drop) {
    const g = this.g, w = WEAPONS[d.id], got = take(g.state.d.weapons, d.id, d.rounds); if (got === 'full') { if (g.time > this.told) { this.told = g.time + 4; g.toast(w.gun ? `You cannot carry more ${w.name.toLowerCase()} ammo` : `You already have a ${w.name.toLowerCase()}`, 'info'); } return; }
    this.remove(d); g.audio.check(); g.toast(got === 'new' ? `Picked up: ${w.name}` : `${w.name} ammo +${got}`, 'good'); if (got === 'new' && g.combat.current === 'fists' && !g.player.vehicle) g.combat.equip(d.id);
  }
  update(dt: number) {
    const g = this.g, e = g.camera.eye; for (const d of [...this.list]) {
      d.t -= dt; if (d.t <= 0) { this.remove(d); continue; } const on = dist2(d.x, d.z, e.x, e.z) < 90 && (d.t > 8 || Math.sin(d.t * 9) > -0.3); d.m.setEnabled(on); if (!on) continue;
      d.m.rotationQuaternion = null; d.m.rotation.y = g.time * 1.8; d.m.position.set(d.x, d.y + 0.55 + Math.sin(g.time * 2.6 + d.x) * 0.07, d.z);
    }
    if (!g.player.vehicle && !g.player.dead && !g.inside) { const d = this.near(1.5); if (d) this.take(d); }
  }
}
