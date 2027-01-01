import type { Game } from '../game/game';
import type { Geo } from '../gfx/geo';
import type { InstancedMesh } from '../gfx/babylon';
import { lean, type Frame } from '../sea/frame';
import { wrapAngle } from '../core/math';

/** Somebody who stays around one place. `way` makes them walk between points. */
export interface Extra { x: number; y: number; z: number; yaw: number; skin: string; v?: number; clip?: string; talk?: boolean; way?: [number, number][]; /** Something said when greeted. */ line?: string; name?: string; /** Things worn on a bone. */ wear?: [string, string, (g: Geo) => void][] }
export interface Live { e: Extra; c: ReturnType<Game["cast"]["make"]>; x: number; z: number; yaw: number; i: number; wait: number; t: number; worn: InstancedMesh[]; goal?: { x: number; z: number; home: boolean } | null; face?: number }
/** People at fixed places. Only the nearest few exist at any moment, and one is made at a time. */
export class Crowd {
  /** The moving deck they stand on, if it is moving. */ frame: Frame | null = null; live: Live[] = []; private wait = 0; list: Extra[] = [];
  /** Every crowd there is. */ static all: Crowd[] = [];
  constructor(private g: Game, private reach = 46) { Crowd.all.push(this); }
  private get most() { return this.g.preset.peds < 10 ? 7 : 14; }
  private far(e: { x: number; y: number; z: number }) { const f = this.g.player.deck ? this.g.player.home : this.g.focus, dy = Math.abs(e.y - f.y); return Math.hypot(e.x - f.x, e.z - f.z) + (dy > 2.6 ? 14 + dy : 0); }
  nearest(r: number) { let best: Live | null = null, d = r; for (const q of this.live) { const f = this.g.player.here, k = Math.hypot(q.x - f.x, q.z - f.z); if (k < d && Math.abs(q.e.y - f.y) < 1.5) { d = k; best = q; } } return best; }
  update(dt: number) {
    const g = this.g, f = g.player.here; this.wait -= dt; if (this.wait <= 0) {
      this.wait = 0.12; const want = this.list.map((e) => ({ e, d: this.far(e) })).filter((q) => q.d < this.reach).sort((a, b) => a.d - b.d).slice(0, this.most).map((q) => q.e); const old = this.live.find((q) => !q.c.busy && !want.includes(q.e) && this.far(q.e) > this.reach * 0.6);
      if (old) { this.free(old); this.live.splice(this.live.indexOf(old), 1); } const next = want.find((e) => !this.live.some((q) => q.e === e)); if (next && this.live.length < this.most) { const c = g.cast.make(next.skin, false, next.v ?? 0); this.put(c, next.x, next.y, next.z, next.yaw); c.lazy = 2; const worn = (next.wear ?? []).map(([bone, key, f]) => { const m = g.bank.instance('wear-' + key, f); m.parent = c.grip(bone); return m; }); this.live.push({ worn, e: next, c, x: next.x, z: next.z, yaw: next.yaw, i: 0, wait: next.way ? 0 : 1 + Math.random() * 6, t: Math.random() * 4 }); }
    }
    for (const q of this.live) {
      if (q.c.busy) continue;
      const near = Math.hypot(f.x - q.x, f.z - q.z) < 2.3 && Math.abs(f.y - q.e.y) < 1.5; if (q.e.way) { const [x, z] = q.e.way[q.i % q.e.way.length], dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); q.wait -= dt; let go = 0; if (near || q.wait > 0) { if (near) q.yaw += Math.max(-4 * dt, Math.min(4 * dt, wrapAngle(Math.atan2(f.x - q.x, f.z - q.z) - q.yaw))); } else if (d < 0.3) { q.i++; q.wait = 0.8 + Math.random() * 3; } else { go = 1.2; q.yaw += Math.max(-5 * dt, Math.min(5 * dt, wrapAngle(Math.atan2(dx, dz) - q.yaw))); q.x += (dx / d) * go * dt; q.z += (dz / d) * go * dt; } q.c.play(go ? 'walk' : 'idle', go ? 0.85 : 1); }
      else { q.t -= dt; if (q.e.talk && q.t <= 0 && !q.c.acting) { q.t = 3 + Math.random() * 4; q.c.act('talk', 1); } if (!q.c.acting) { if (q.e.clip && q.e.clip !== 'idle') q.c.play(q.e.clip); else this.fidget(q, near, dt); } } this.put(q.c, q.x, q.e.y, q.z, q.yaw); q.c.update(dt);
    }
  }
  /** Somebody with nothing to do takes a few steps now and then, turns, and comes back to their own place. */
  private fidget(q: Live, near: boolean, dt: number) {
    const g = this.g, f = g.player.here, e = q.e; if (near) { q.goal = null; q.wait = Math.max(q.wait, 2); q.yaw += Math.max(-4 * dt, Math.min(4 * dt, wrapAngle(Math.atan2(f.x - q.x, f.z - q.z) - q.yaw))); return q.c.play('idle'); }
    if (q.goal) { const dx = q.goal.x - q.x, dz = q.goal.z - q.z, d = Math.hypot(dx, dz); if (d < 0.08) { q.face = q.goal.home ? e.yaw : e.yaw + (Math.random() - 0.5) * 2.4; q.goal = null; q.wait = 4 + Math.random() * 7; } else { const v = Math.min(1, 0.35 + d); q.yaw += wrapAngle(Math.atan2(dx, dz) - q.yaw) * Math.min(1, dt * 7); q.x += (dx / d) * Math.min(d, v * dt); q.z += (dz / d) * Math.min(d, v * dt); return q.c.play('walk', v / 1.45); } }
    q.yaw += wrapAngle((q.face ?? e.yaw) - q.yaw) * Math.min(1, dt * 3); q.c.play('idle'); if ((q.wait -= dt) > 0) return; q.wait = 2 + Math.random() * 4; if (Math.hypot(q.x - e.x, q.z - e.z) > 0.3) { q.goal = { x: e.x, z: e.z, home: true }; return; }
    const a = Math.random() * 6.283, r = 0.6 + Math.random() * 1.1, x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r, d = { x: Math.sin(a), y: 0, z: Math.cos(a) }; if ([0.35, 1].some((h) => g.phys.ray({ x: q.x, y: e.y + h, z: q.z }, d, r + 0.45) != null)) return; if ([0.5, 1].some((k) => Math.abs(g.groundY({ x: q.x + d.x * r * k, y: e.y + 0.4, z: q.z + d.z * r * k }) - e.y) > 0.12)) return; if (this.live.some((o) => o !== q && Math.hypot(o.x - x, o.z - z) < 0.8)) return; q.goal = { x, z, home: false };
  }
  private put(c: Live['c'], x: number, y: number, z: number, yaw: number) { const f = this.frame; if (!f) return c.place(x, y, z, yaw); const p = f.out({ x, y, z }); c.place(p.x, p.y, p.z, yaw + f.turn); lean(c.root, f, yaw + f.turn); }
  private free(q: Live) { for (const m of q.worn) this.g.bank.release(m); q.c.dispose(); }
  clear() { for (const q of this.live) this.free(q); this.live = []; }
}
