import type { Game } from './game';
import type { Character } from '../entities/character';
import { CITY_X, CITY_Z, SUB_X, SUB_Z } from '../world/layout';
import { clamp, damp, dist2, pick, wrapAngle, type V2 } from '../core/math';

const rnd = Math.random;
/** Pavement corners: a loop round every block. */
interface Loop { pts: V2[] }
const loops: Loop[] = []; for (const [X, Z, o] of [[CITY_X, CITY_Z, 8.6], [SUB_X, [SUB_Z[1], SUB_Z[0]], 7.8]] as [number[], number[], number][]) for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Z.length - 1; j++) { const a = X[i] + o, b = X[i + 1] - o, c = Z[j] + o, d = Z[j + 1] - o; loops.push({ pts: [{ x: a, z: c }, { x: b, z: c }, { x: b, z: d }, { x: a, z: d }] }); }
for (const z of [738, 772]) loops.push({ pts: [{ x: -300, z }, { x: -40, z: z + 6 }, { x: 150, z }, { x: -40, z: z - 8 }] });

export interface Ped { c: Character; x: number; y: number; z: number; yaw: number; vx: number; vz: number; vy: number; loop: Loop; i: number; dir: number; mode: 'walk' | 'flee' | 'fight' | 'idle'; t: number; down: number; hp: number; speed: number; hitCd: number; fare?: boolean }
/** Pedestrians: stroll, chat, panic, sometimes fight back. */
export class Peds {
  list: Ped[] = []; private timer = 0; density = 1; private pool: Character[] = [];
  constructor(private g: Game) { g.bus.on('explode', ({ at }) => this.scare(at.x, at.z, 60)); }
  private make() { if (this.pool.length && rnd() < 0.1) this.pool.shift()!.dispose(); return this.pool.pop() ?? this.g.cast.make(rnd() < 0.08 ? 'worker' : pick(rnd, this.g.cast.crowd), false, 1 + Math.floor(rnd() * 4)); }
  private drop(p: Ped) { this.list.splice(this.list.indexOf(p), 1); p.c.setVisible(false); if (this.pool.length < 8) this.pool.push(p.c); else p.c.dispose(); }
  private spawn(near: number) {
    const g = this.g, c = g.focus; if (!g.cast.arrived) return; for (let t = 0; t < 14; t++) { const l = pick(rnd, loops), i = Math.floor(rnd() * 4), a = l.pts[i], b = l.pts[(i + 1) % 4], k = rnd(), x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, d = dist2(x, z, c.x, c.z); if (d < near || d > 125 || (d < 85 && g.inView(x, z))) continue; const ch = this.make(); ch.setVisible(true); this.list.push({ c: ch, x, y: g.groundAt(x, z), z, yaw: rnd() * 6, vx: 0, vy: 0, vz: 0, loop: l, i: rnd() < 0.5 ? i : (i + 1) % 4, dir: 1, mode: 'walk', t: 0, down: 0, hp: 40, speed: 1.3 + rnd() * 0.7, hitCd: 0 }); const p = this.list[this.list.length - 1]; p.dir = p.i === i ? -1 : 1; return; }
  }
  /** The driver of a stolen car runs off. */
  eject(v: import('../entities/vehicle').Vehicle) { const d = v.door(-1), c = this.make(); c.setVisible(true); this.list.push({ c, x: d.x, y: this.g.groundY(d), z: d.z, yaw: v.yaw, vx: 0, vy: 0, vz: 0, loop: loops[0], i: 0, dir: 1, mode: rnd() < 0.25 ? 'fight' : 'flee', t: 9, down: 0, hp: 40, speed: 1.5, hitCd: 1 }); }
  /** Everyone combat can hit. Built only when someone attacks. */
  targets() { return this.list.filter((p) => !p.down).map((p) => ({ x: p.x, y: p.y, z: p.z, hurt: (dmg: number, d: { x: number; z: number }, how: 'melee' | 'shot' | 'sleep') => { const at = { x: p.x, y: p.y, z: p.z }; if (how === 'sleep') { p.down = 24; p.c.act('die', 1); return; } if (p.down) return; this.hit(p, dmg, d.x, 0, d.z); if (!p.down && how === 'shot') { p.mode = 'flee'; p.c.act('hit', 1.6); } this.scare(p.x, p.z, how === 'shot' ? 30 : 14); this.g.bus.emit('crime', { type: how === 'shot' ? 'shootPed' : 'punch', at }); } })); }
  /** People run from a weapon pointed their way. */
  threaten(at: { x: number; z: number }, yaw: number) { for (const p of this.list) if (!p.down && p.mode !== 'flee' && dist2(p.x, p.z, at.x, at.z) < 13 && Math.abs(wrapAngle(Math.atan2(p.x - at.x, p.z - at.z) - yaw)) < 0.45) { p.mode = 'flee'; p.t = 8; } }
  scare(x: number, z: number, r: number) { for (const p of this.list) if (!p.down && dist2(p.x, p.z, x, z) < r) { p.mode = 'flee'; p.t = 7 + rnd() * 4; } }
  /** Knocks a pedestrian over. Returns true on a knockout. */
  hit(p: Ped, dmg: number, ix: number, iy: number, iz: number) { p.hp -= dmg; p.vx += ix; p.vz += iz; p.vy = iy; if (p.hp <= 0 || iy > 3) { p.down = p.hp <= 0 ? 14 : 4; p.c.act('die', 1.4); if (p.hp <= 0) { this.g.bus.emit('ko', { at: { x: p.x, y: p.y, z: p.z }, cop: false }); return true; } } else { p.mode = rnd() < 0.35 ? 'fight' : 'flee'; p.t = 9; } return false; }
  update(dt: number) {
    const g = this.g, f = g.focus, pl = g.player, night = g.sky.night, max = Math.round(g.preset.peds * this.density * (1 - night * 0.45) * (1 - g.sky.wet * 0.4)); this.timer -= dt; if (this.timer <= 0) { this.timer = 0.12; if (this.list.length < max && g.camera.eye.y < 60) this.spawn(this.list.length < 4 ? 15 : 45); }
    for (const p of [...this.list]) {
      const d = dist2(p.x, p.z, f.x, f.z); if (d > 150 || (p.down > 0 && p.hp <= 0 && p.down < 1 && !g.inView(p.x, p.z)) || (p.hp <= 0 && p.down < 0.1)) { this.drop(p); continue; } p.hitCd -= dt;
      // Vehicles knock people over.
      if (!p.down) for (const v of g.fleet.list) { const q = v.pos, sp = Math.hypot(v.phys.body.linvel().x, v.phys.body.linvel().z); if (sp < 2.2 || Math.abs(q.x - p.x) > 5 || Math.abs(q.z - p.z) > 5 || Math.abs(q.y - p.y) > 2.5) continue; const s = Math.sin(v.yaw), c = Math.cos(v.yaw), dx = p.x - q.x, dz = p.z - q.z, a = dx * s + dz * c, b = dx * c - dz * s; if (Math.abs(a) < v.length / 2 + 0.35 && Math.abs(b) < v.radius - 1.1) { const lv = v.phys.body.linvel(), ko = this.hit(p, sp * 4.5, lv.x * 0.75, 2.2 + sp * 0.18, lv.z * 0.75); g.audio?.thud(p, sp); if (v.driver === 'player') { g.bus.emit('crime', { type: 'hitPed', at: { x: p.x, y: p.y, z: p.z } }); void ko; } this.scare(p.x, p.z, 25); break; } }
      if (p.down > 0) { p.down -= dt; const k = damp(p.vy > 0 || p.y > g.groundY(p) + 0.1 ? 0.4 : 5, dt); p.vx -= p.vx * k; p.vz -= p.vz * k; p.vy -= 16 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y = Math.max(g.groundY(p), p.y + p.vy * dt); if (p.down <= 0 && p.hp > 0) { p.mode = 'flee'; p.t = 8; p.down = 0; } }
      else {
        let tx = p.x, tz = p.z, sp = 0;
        if (p.mode === 'flee') { p.t -= dt; let a = Math.atan2(p.x - g.focus.x, p.z - g.focus.z); if (g.phys.ray({ x: p.x, y: p.y + 1, z: p.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 1.6) != null) { const l = g.phys.ray({ x: p.x, y: p.y + 1, z: p.z }, { x: Math.sin(a + 1.5), y: 0, z: Math.cos(a + 1.5) }, 1.6) == null; a += l ? 1.5 : -1.5; } tx = p.x + Math.sin(a) * 5; tz = p.z + Math.cos(a) * 5; sp = 5.2; if (p.t <= 0) { p.mode = 'walk'; let bd = Infinity; for (const l of loops) l.pts.forEach((q, i) => { const e = dist2(q.x, q.z, p.x, p.z); if (e < bd) { bd = e; p.loop = l; p.i = i; } }); } }
        else if (p.mode === 'fight') { p.t -= dt; tx = pl.pos.x; tz = pl.pos.z; const r = dist2(tx, tz, p.x, p.z); sp = r > 1.3 ? 4.4 : 0; if (r < 1.5 && p.hitCd <= 0 && !pl.vehicle && Math.abs(pl.pos.y - p.y) < 1.5) { p.hitCd = 1.1; p.c.act('cross', 1.5); g.hurt(6, true, true); pl.shove(Math.sin(p.yaw) * 2, 0.5, Math.cos(p.yaw) * 2, 0.15); g.audio?.punch(); } if (p.t <= 0 || pl.vehicle) p.mode = 'flee'; if (r < 1.5) p.yaw += wrapAngle(Math.atan2(tx - p.x, tz - p.z) - p.yaw) * damp(9, dt); }
        else if (p.mode === 'idle') { p.t -= dt; if (p.t <= 0 && !p.fare) p.mode = 'walk'; }
        else { const q = p.loop.pts[p.i]; tx = q.x; tz = q.z; sp = p.speed; if (dist2(tx, tz, p.x, p.z) < 1.4) p.i = (p.i + p.dir + 4) % 4; else if (rnd() < dt * 0.02) { p.mode = 'idle'; p.t = 2 + rnd() * 5; if (rnd() < 0.3) p.c.act('talk', 1); } const near = dist2(pl.pos.x, pl.pos.z, p.x, p.z); if (near < 0.9 && !pl.vehicle) { p.x += (p.x - pl.pos.x) * dt * 3; p.z += (p.z - pl.pos.z) * dt * 3; } }
        const a = Math.atan2(tx - p.x, tz - p.z); if (sp) p.yaw += wrapAngle(a - p.yaw) * damp(8, dt); const k = damp(8, dt); p.vx += (Math.sin(p.yaw) * sp - p.vx) * k; p.vz += (Math.cos(p.yaw) * sp - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; const gy = g.groundY(p); p.y += clamp(gy - p.y, -9 * dt, 7 * dt);
        const s = Math.hypot(p.vx, p.vz); if (!p.c.acting) p.c.play(s > 4.4 ? 'sprint' : s > 2.4 ? 'jog' : s > 0.3 ? 'walk' : 'idle', s > 4.4 ? s / 6.6 : s > 2.4 ? s / 3.4 : s > 0.3 ? s / 1.5 : 1);
      }
      p.c.lazy = d < 22 ? 1 : !g.inView(p.x, p.z) ? 8 : d < 50 ? 2 : 4; p.c.update(dt); p.c.place(p.x, p.y, p.z, p.yaw); p.c.setVisible(d < 110);
    }
  }
  clear() { for (const p of [...this.list]) this.drop(p); }
}
