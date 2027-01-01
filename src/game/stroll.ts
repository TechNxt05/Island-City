import type { Game } from './game';
import type { Character } from '../entities/character';
import type { Partner } from './romanceRules';
import { GROUPS } from '../physics/physics';
import { damp, type V3 } from '../core/math';
import { besideSeat, lap } from './togetherRules';
import type { Vehicle } from '../entities/vehicle';
const WIDE = 0.6;
/** The place beside you, and how fast to make for it: unhurried when near, quick when left behind. */
export const sideOf = (x: number, z: number, yaw: number, w = WIDE) => ({ x: x - Math.cos(yaw) * w, z: z + Math.sin(yaw) * w });
export const stride = (gap: number, speed: number) => (gap < 0.05 ? 0 : Math.min(8.5, speed * (gap > 0.3 ? 1.15 : 1) + gap * 2.6));
/** Somebody who walks at your side, hand in hand if you both like. */
export class Stroll {
  who: Partner | null = null; hold = false; /** Stays even when things get rough. */ loyal = false; private car: Vehicle | null = null; private told: Vehicle | null = null; private c: Character | null = null; private x = 0; private y = 0; private z = 0; private yaw = 0; private v = 0; private k = 0; private t = 0; private off = false; private linked = false;
  constructor(private g: Game) {}
  get close() { const p = this.g.player.pos; return !!this.c && !this.off && Math.hypot(this.x - p.x, this.z - p.z) < 2.2; }
  take(p: Partner, c: Character, at: V3 | null) { this.who = p; this.c = c; this.off = false; this.v = 0; this.yaw = this.g.player.yaw; if (at) { this.x = at.x; this.y = at.y; this.z = at.z; } else this.place(6); }
  /** Sits in the seat next to you. */ get aboard() { return !!this.car; }
  private ride(v: Vehicle, c: Character, dt: number) {
    const g = this.g, s = besideSeat(v); if (!s || v.dead) { if (this.car) this.alight(c); if (!s && this.told !== v) { this.told = v; g.toast('There is only one seat. They wait for you', 'info'); } return false; } if (this.car !== v) { if (Math.abs(v.speed) > 2.5) return false; this.car = v; this.told = null; c.root.parent = v.anchor; c.setVisible(true); c.upper(''); c.clasp = null; c.regard = null; c.ground = null; }
    if (c.root.parent !== v.anchor) c.root.parent = v.anchor; this.t += dt; c.riding = s.riding ?? null; c.posing = s.posing ? lap(v.eyes, Math.sin(this.t * 0.35) > 0.55 ? 0.7 : Math.sin(this.t * 0.23) * 0.15) : null; c.play(s.clip); c.place(s.x, s.y, s.z, 0); c.lazy = 1; c.update(dt); return true;
  }
  /** Held where a scene wants them, such as in the basket of a balloon. */
  carry(at: V3, yaw: number, dt: number) { const c = this.c; if (!c || this.car) return; this.held = 0.3; this.free(); c.setVisible(true); this.off = true; c.regard = null; c.ground = null; this.x = at.x; this.y = at.y; this.z = at.z; this.yaw = yaw; c.place(at.x, at.y, at.z, yaw); c.play('idle'); c.update(dt); }
  private held = 0;
  private alight(c: Character) { this.car = null; c.riding = null; c.posing = null; if (!c.root.isDisposed()) c.root.parent = null; c.setVisible(!this.off); }
  /** Hands the figure over to a scene; it comes back with `take`. */
  give(): Character | null { const c = this.c; if (c && this.car) this.alight(c); this.free(); this.c = null; this.who = null; c?.setVisible(true); return c; }
  stop() { if (this.c && this.car) this.alight(this.c); this.free(); this.c?.dispose(); this.c = null; this.who = null; }
  private free() { if (!this.linked) return; this.linked = false; this.k = 0; this.g.player.char.clasp = null; this.g.player.char.claspK = 1; if (this.c) { this.c.clasp = null; this.c.claspK = 1; } }
  private place(back = 1.4) { const g = this.g, pl = g.player; for (const r of [back, 1, 0.5]) { const a = pl.yaw + Math.PI, x = pl.pos.x + Math.sin(a) * r, z = pl.pos.z + Math.cos(a) * r, y = g.groundY({ x, y: pl.pos.y, z }); if (Math.abs(y - pl.pos.y) > 1.2 || g.phys.ray({ x: pl.pos.x, y: pl.pos.y + 1, z: pl.pos.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, r + 0.3, GROUPS.hitSolid) != null) continue; this.x = x; this.y = y; this.z = z; return; } this.x = pl.pos.x; this.y = pl.pos.y; this.z = pl.pos.z; }
  /** Once per frame. False when they have had enough: police on your heels, or you are down. */
  update(dt: number): boolean {
    const g = this.g, pl = g.player, c = this.c, p = pl.pos; if (!c) return true; if (c.mesh.isDisposed()) { this.car = null; return false; } if (pl.dead || g.police.wanted.stars > (this.loyal ? 3 : 1)) return false; if (pl.vehicle && this.ride(pl.vehicle, c, dt)) { this.off = true; this.free(); return true; } if (this.car) { this.alight(c); this.off = true; } this.t += dt;
    if (this.held > 0) { this.held -= dt; return true; } const off = !!pl.vehicle || !!pl.deck || pl.chute || !!pl.carried || !!pl.mover || pl.swimming || !!pl.stage; if (off !== this.off) { this.off = off; c.setVisible(!off); if (!off) this.place(); } if (off) { this.free(); return true; }
    const gone = Math.hypot(this.x - p.x, this.z - p.z); if (gone > (g.inside ? 12 : 30) || Math.abs(this.y - p.y) > 4) this.place(); let s = sideOf(p.x, p.z, pl.yaw); { /* no room at your side: fall in behind */ const d = Math.hypot(s.x - p.x, s.z - p.z), r = g.phys.ray({ x: p.x, y: p.y + 0.9, z: p.z }, { x: (s.x - p.x) / d, y: 0, z: (s.z - p.z) / d }, d + 0.25, GROUPS.hitSolid); if (r != null) s = { x: p.x - Math.sin(pl.yaw) * 0.9, z: p.z - Math.cos(pl.yaw) * 0.9 }; }
    const dx = s.x - this.x, dz = s.z - this.z, gap = Math.hypot(dx, dz), still = pl.speed < 0.3, go = gap > (still ? 0.35 : 0.04), v = go ? stride(gap, pl.speed) : 0, m = Math.min(gap, v * dt); if (gap > 1e-4 && go) { this.x += (dx / gap) * m; this.z += (dz / gap) * m; } this.v += ((dt > 0 ? m / dt : 0) - this.v) * damp(9, dt); this.y += (g.groundY({ x: this.x, y: Math.max(this.y, p.y), z: this.z }) - this.y) * damp(14, dt);
    const to = gap > 0.7 && go ? Math.atan2(dx, dz) : still && !this.linked ? Math.atan2(p.x - this.x, p.z - this.z) : pl.yaw; this.yaw += Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)) * damp(7, dt);
    const link = this.hold && gap < 0.4 && pl.speed < 4.2 && pl.grounded && g.combat.current === 'fists' && !g.combat.fighting && Math.abs(this.y - p.y) < 0.35; this.k += ((link ? 1 : 0) - this.k) * damp(link ? 6 : 12, dt); const me = pl.char;
    if (this.k > 0.04) { this.linked = true; const sw = this.v > 0.4 ? Math.sin(this.t * 5) * 0.06 : 0, lx = (this.x - p.x) * Math.cos(pl.yaw) - (this.z - p.z) * Math.sin(pl.yaw), lz = (this.x - p.x) * Math.sin(pl.yaw) + (this.z - p.z) * Math.cos(pl.yaw); me.clasp = { side: 'R', at: [lx / 2, 0.86, lz / 2 + 0.04 + sw] }; me.claspK = this.k; const w = this.yaw - pl.yaw, bx = -lx / 2, bz = -lz / 2 + 0.04 + sw; c.clasp = { side: 'L', at: [bx * Math.cos(w) - bz * Math.sin(w), 0.86, bx * Math.sin(w) + bz * Math.cos(w)] }; c.claspK = this.k; } else this.free();
    c.place(this.x, this.y, this.z, this.yaw); c.play(this.v > 4.6 ? 'sprint' : this.v > 2.3 ? 'jog' : this.v > 0.3 ? 'walk' : 'idle', this.v > 4.6 ? this.v / 6.6 : this.v > 2.3 ? this.v / 3.6 : this.v > 0.3 ? Math.max(0.6, this.v / 1.5) : 1); const see = still || Math.sin(this.t * 0.45) > 0.55; c.regard = see && gap < 2.5 ? { x: p.x, y: p.y + 1.55, z: p.z } : null; c.ground = this.v < 3 && !g.inside ? (x, z) => g.groundY({ x, y: this.y, z }) : null; c.update(dt); return true;
  }
}
