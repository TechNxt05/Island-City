import type { Game } from './game';
import { GUARDED, MOVES, Reel, type MoveDef, type Outcome } from './brawl';
import type { Character } from '../entities/character';
import type { Target } from './combat';
import type { InstancedMesh } from '../gfx/babylon';
import type { WeaponId } from './weapons';
import { GANGS, GANG_IDS, favour, hostile, type GangId } from './underworld';
import { clamp, damp, dist2, wrapAngle, type V2 } from '../core/math';

export interface Thug { c: Character; x: number; y: number; z: number; yaw: number; vx: number; vz: number; hp: number; down: number; asleep: boolean; cd: number; shot: number; clear: boolean; gun: boolean; arm: WeaponId | null; held: InstancedMesh | null; gang: GangId | null; home: V2; mad: boolean; tag: string; talk: number; armed?: boolean; r: Reel; blow?: MoveDef }
/** People who fight back: gang members on their corners, plus crews called in by jobs and missions. */
export class Gangs {
  list: Thug[] = []; private quiet: Record<string, number> = {};
  constructor(private g: Game) { g.combat.sources.push(() => this.targets()); }
  private make(at: V2, gang: GangId | null, i: number, tag: string, tough: number): Thug {
    const g = this.g, d = gang ? GANGS[gang] : null, c = g.cast.make(d ? d.skin : ['male-d', 'female-d', 'male-c', 'male-b'][i % 4], false, d ? d.variant : 1 + (i % 4)), t: Thug = { c, x: at.x, y: g.groundAt(at.x, at.z), z: at.z, yaw: Math.random() * 6.28, vx: 0, vz: 0, hp: 55 + tough * 15, down: 0, asleep: false, cd: 0.6, shot: 1 + Math.random(), clear: true, gun: i % 2 === (tough > 1 ? 0 : 1), arm: null, held: null, gang, home: { ...at }, mad: false, tag, talk: Math.random() * 6, r: new Reel() }; t.arm = t.gun ? 'pistol' : tag === 'mugger' || Math.random() < 0.5 ? 'bat' : null; this.list.push(t); return t;
  }
  /** Sends in a crew. Returns how many arrived. */
  crew(at: V2, n: number, tag: string, tough = 1, gang: GangId | null = null, mad = false) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + 0.6, r = n === 1 ? 0 : 3.2 + (i % 2); const t = this.make({ x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r }, gang, i, tag, tough); t.mad = mad; } return n; }
  standing(tag: string) { return this.list.filter((t) => t.tag === tag && !t.down).length; } of(tag: string) { return this.list.filter((t) => t.tag === tag); }
  enrage(tag: string) { for (const t of this.list) if (t.tag === tag) t.mad = true; }
  clear(tag?: string) { for (const t of [...this.list]) if (!tag || t.tag === tag) this.drop(t); }
  private drop(t: Thug) { this.list.splice(this.list.indexOf(t), 1); this.letGo(t); t.c.dispose(); }
  private letGo(t: Thug) { if (t.held) { t.held.parent = null; this.g.bank.release(t.held); t.held = null; } }
  /** Whatever they carried falls beside them, however they went down. */
  private fell(t: Thug) { this.letGo(t); t.c.upper(''); if (t.arm) { this.g.drops.add(t.arm, t, t.arm === 'pistol' ? 8 + Math.floor(Math.random() * 11) : 0); t.arm = null; } }
  targets(): Target[] {
    return this.list.filter((t) => !t.down).map((t) => ({ x: t.x, y: t.y, z: t.z, hurt: (dmg, d, how, _head, m): Outcome | void => {
      if (t.down) return; if (!t.mad && t.gang) { favour(this.g.state.d.life, t.gang, -12); this.g.toast(`${GANGS[t.gang].name} will remember that`, 'bad'); } this.enrage(t.tag); /* some see it coming and cover up, unless they are already reeling; a kick goes through */ if (m && t.mad && !t.r.busy && !t.r.winding && Math.random() < 0.3 && m.limb !== 'Foot.R') { t.r.guard = 0.6; t.c.upper('guard', 2.4, false); }
      if (how === 'sleep') { t.down = 30; t.asleep = true; t.c.act('die', 1); this.fell(t); return 'ko'; } t.hp -= t.r.guard > 0 ? dmg * GUARDED : dmg; const o = t.r.take(t, t.hp, m?.poise ?? 45, d, m?.high ?? false); t.cd = Math.max(t.cd, 0.35); if (o === 'ko') { t.down = 20; this.fell(t); this.g.audio.thud(t, 6); this.g.bus.emit('ko', { at: { x: t.x, y: t.y, z: t.z }, cop: false }); } else if (o === 'down') this.g.audio.thud(t, 8); else if (o === 'block') t.c.upper('guard', 2.4, false); return o;
    } }));
  }
  /** Members stand on their corner while the player is near, unless the corner has changed hands. */
  private corners() {
    const g = this.g, f = g.focus, l = g.state.d.life; for (const id of GANG_IDS) { const q = GANGS[id], tag = 'corner:' + id, d = dist2(q.x, q.z, f.x, f.z), here = this.of(tag); if (d > 170 && here.length) { this.clear(tag); continue; } if (d > 125 || here.length || (this.quiet[id] ?? 0) > g.time || l.turf.includes(id) || this.of('turf').length) continue; for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 2.6; this.make(q.along === 'z' ? { x: q.x, z: q.z + o } : { x: q.x + o, z: q.z }, id, i, tag, 1); } }
  }
  hush(id: GangId, s: number) { this.quiet[id] = this.g.time + s; this.clear('corner:' + id); }
  update(dt: number) {
    const g = this.g, f = g.focus, pl = g.player, pv = pl.vehicle, l = g.state.d.life; if (g.started) this.corners();
    for (const t of [...this.list]) {
      const d = dist2(t.x, t.z, f.x, f.z), c = t.c; if (d > 260) { this.drop(t); continue; } c.lazy = d < 25 ? 1 : !g.inView(t.x, t.z) ? 8 : d < 60 ? 2 : 4; c.setVisible(d < 120);
      if (t.down) { t.down -= dt; c.update(dt); t.vx *= 1 - damp(3.2, dt); t.vz *= 1 - damp(3.2, dt); t.x += t.vx * dt; t.z += t.vz * dt; c.place(t.x, t.y, t.z, t.yaw); if (t.down <= 0) { if (t.gang) this.quiet[t.gang] = g.time + 60; this.drop(t); } continue; }
      if (t.r.step(dt, t, () => g.groundY(t))) continue;
      if (pv && Math.abs(pv.speed) > 5 && d < pv.radius + 0.3 && Math.abs(f.y - t.y) < 2.5) { t.hp = 0; t.down = 20; c.act('die', 1.4); this.fell(t); g.audio.thud(t, pv.speed); this.enrage(t.tag); if (t.gang) favour(l, t.gang, -12); continue; }
      if (!t.mad && t.gang && hostile(l.gangs[t.gang]) && d < 26 && t.tag.startsWith('corner')) this.enrage(t.tag); if (t.mad && (pl.dead || d > 90) && t.tag.startsWith('corner')) t.mad = false;
      let tx = t.home.x, tz = t.home.z, sp = dist2(tx, tz, t.x, t.z) > 1.2 ? 1.6 : 0;
      if (t.mad && !pl.dead) {
        tx = f.x; tz = f.z; const stop = pv ? pv.radius + 0.7 : 1.25; t.cd -= dt; sp = d > stop && !t.r.winding ? (d > 4 ? 5.6 : 2.4) : 0; if (d < 30) g.combat.alarm(3);
        if (t.arm && !t.armed) { t.armed = true; const m = (t.held = g.combat.model(t.arm)!); m.parent = c.grip('Hand.R'); m.position.set(-0.1, -0.02, 0.02); } if (t.arm === 'bat') c.upper('armed'); else if (!t.gun && d < 6) c.upper('guard', 1.6, false);
        if (t.gun) { c.upper('pistol'); if (d > 4 && d < 30) { t.shot -= dt; if (t.shot <= 0) { t.clear = g.combat.incoming({ x: t.x + Math.sin(t.yaw) * 0.8, y: t.y + 1.4, z: t.z + Math.cos(t.yaw) * 0.8 }, 6, 2); t.shot = t.clear ? 1.1 + Math.random() : 0.5; } if (t.clear) { c.upper('aim'); sp = d > 16 ? 2.4 : 0; } } }
        const bat = t.arm === 'bat'; if (t.r.lands(dt) && d < (bat ? 2.4 : 1.9) && !pv && g.combat.struck(t, bat ? 11 : t.blow!.heavy ? 9 : 7, bat || t.blow!.heavy) === 'parry') { t.r.poise = 5; t.r.stun = 0.9; t.cd = 1.2; c.flinch(0, -1, 1, true); }
        if (d < (bat ? 1.9 : 1.6) && !pv && Math.abs(f.y - t.y) < 1.8 && t.cd <= 0 && !t.r.winding && g.combat.turn()) { const w = Math.random(), m = MOVES[bat ? 'bat' : w < 0.4 ? 'jab' : w < 0.75 ? 'cross' : 'kick'], rate = m.rate * 0.72; t.blow = m; t.cd = (bat ? 1.7 : 1.2) + Math.random() * 0.8; c.upper(''); c.act(m.clip, rate); t.r.windUp(m.at / rate); g.audio.whoosh(m.heavy); }
        t.yaw += wrapAngle(Math.atan2(tx - t.x, tz - t.z) - t.yaw) * damp(9, dt);
      } else if (sp) t.yaw += wrapAngle(Math.atan2(tx - t.x, tz - t.z) - t.yaw) * damp(6, dt); else { t.talk -= dt; if (t.talk <= 0) { t.talk = 5 + Math.random() * 8; if (!c.acting) c.act('talk', 1); } if (d < 6) t.yaw += wrapAngle(Math.atan2(f.x - t.x, f.z - t.z) - t.yaw) * damp(4, dt); }
      const way = t.mad && sp > 2 ? g.paths.next(t, { x: tx, y: f.y, z: tz }) : null; if (way) t.yaw += wrapAngle(Math.atan2(way.x - t.x, way.z - t.z) - t.yaw) * damp(12, dt); let a = t.yaw; if (!way && sp > 2 && g.phys.ray({ x: t.x, y: t.y + 1, z: t.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 1.4) != null) a += 1.2; const k = damp(9, dt); t.vx += (Math.sin(a) * sp - t.vx) * k; t.vz += (Math.cos(a) * sp - t.vz) * k; t.x += t.vx * dt; t.z += t.vz * dt; t.y += clamp(g.groundY(t) - t.y, -9 * dt, 7 * dt);
      const s = Math.hypot(t.vx, t.vz); if (!c.acting) c.play(s > 4.4 ? 'sprint' : s > 2.2 ? 'jog' : s > 0.3 ? 'walk' : 'idle', s > 4.4 ? s / 6.6 : s > 2.2 ? s / 3.4 : s > 0.3 ? s / 1.5 : 1); c.update(dt); c.place(t.x, t.y, t.z, t.yaw);
    }
  }
}
