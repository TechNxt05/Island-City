import { Reel, type Outcome } from './brawl';
import type { InstancedMesh } from '../gfx/babylon';
import type { Game } from './game';
import type { Vehicle } from '../entities/vehicle';
import type { Character } from '../entities/character';
import { NODES } from '../world/layout';
import { navPath, roads } from '../world/roads';
import { GROUPS } from '../physics/physics';
import { CraftBody } from '../physics/craft';
import { PathFollower } from './driver';
import type { Target } from './combat';
import { Wanted, evadeTime, policeUnits } from './wanted';
import { clamp, damp, dist2, pick, wrapAngle } from '../core/math';

interface Unit { v: Vehicle; path: PathFollower; nav: number; sees: boolean; look: number; cop: Cop | null; idle: number }
interface Cop { c: Character; x: number; y: number; z: number; yaw: number; vx: number; vz: number; down: number; hp: number; cd: number; armed: boolean; shot: number; clear?: boolean; held?: InstancedMesh; lost?: boolean; r: Reel }
export class Police {
  wanted = new Wanted(); units: Unit[] = []; heli: Vehicle | null = null; arrest = 0; visible = false; enabled = true; private spawnT = 0;
  constructor(private g: Game) {
    g.bus.on('crime', ({ type, at, seen }) => { if (!this.enabled) return; const n = this.wanted.crime(type, seen ?? this.witness(at.x, at.z)); if (n > 0) g.bus.emit('wanted', this.wanted.stars); });
    g.bus.on('crash', ({ v, dv }) => { if (v.driver === 'player' && dv > 5) { const o = g.fleet.nearest(v.pos, 3, (q) => q !== v && (q.driver === 'traffic' || q.driver === 'police')); if (o) g.bus.emit('crime', { type: o.driver === 'police' ? 'policeCar' : 'hitCar', at: v.pos }); } });
    g.bus.on('explode', ({ v, at }) => { if (g.time - g.lastAggro < 20) g.bus.emit('crime', { type: 'explosion', at }); void v; });
  }
  witness(x: number, z: number) { const g = this.g, k = g.life.power('stealth'); return this.units.length > 0 || g.peds.list.some((p) => !p.down && dist2(p.x, p.z, x, z) < 45 * k) || g.traffic.cars.some((c) => dist2(c.v.pos.x, c.v.pos.z, x, z) < (c.v.def.id === 'police' ? 80 : 30 * k)); }
  private sees(v: Vehicle, range: number) { const g = this.g, a = v.pos, b = g.focus, dx = b.x - a.x, dy = b.y + 1 - a.y - 1.6, dz = b.z - a.z, d = Math.hypot(dx, dy, dz); if (d > range) return false; return g.phys.ray({ x: a.x, y: a.y + 1.6, z: a.z }, { x: dx / d, y: dy / d, z: dz / d }, d - 1.5, GROUPS.hitWorld) == null; }
  private spawn() {
    const g = this.g, f = this.wanted.lastSeen ?? g.focus, opt: { x: number; z: number; yaw: number }[] = []; for (const r of roads) { if (r.kind === 'dirt') continue; for (let i = 2; i < r.pts.length - 2; i += 3) { const p = r.pts[i], d = dist2(p.x, p.z, f.x, f.z); if (d > 75 && d < 210 && !(d < 160 && g.inView(p.x, p.z))) { const q = r.pts[i + 1]; let yaw = Math.atan2(q.x - p.x, q.z - p.z); if (Math.abs(wrapAngle(Math.atan2(f.x - p.x, f.z - p.z) - yaw)) > 1.6) yaw += Math.PI; opt.push({ x: p.x, z: p.z, yaw }); } } }
    if (!opt.length) return; const o = pick(Math.random, opt); if (g.fleet.list.some((v) => dist2(v.pos.x, v.pos.z, o.x, o.z) < 9)) return; const st = this.wanted.stars, v = g.fleet.spawnAt(st >= 4 && Math.random() < 0.4 ? 'suvlux' : 'police', o.x, o.z, o.yaw, '#22252e'); v.driver = 'police'; v.siren = true; v.setMods({ engine: Math.min(3, st - 1), armour: 1, grip: 1 }); this.units.push({ v, path: new PathFollower([{ x: o.x, z: o.z }]), nav: 0, sees: false, look: 0, cop: null, idle: 0 });
  }
  update(dt: number) {
    const g = this.g, w = this.wanted, f = g.focus, pv = g.player.vehicle, stars = w.stars; this.visible = this.units.some((u) => u.sees) || (!!this.heli && !g.underCover());
    if (!stars) { for (const c of g.traffic.cars) if (c.v.def.id === 'police') c.v.siren = false; }
    if (w.update(dt, this.visible, f) && !g.player.dead) { g.bus.emit('wanted', 0); g.toast('You lost the police', 'good'); g.state.count('escapes'); }
    this.spawnT -= dt; if (this.enabled && this.spawnT <= 0) { this.spawnT = 1.6; if (this.units.length < policeUnits(w.stars) && f.y > -3) this.spawn(); }
    if (w.stars >= 4 && !this.heli && f.y > -3) { const v = g.fleet.spawn('heli', { x: f.x + 90, y: f.y + 70, z: f.z + 90 }, 0, '#2f4f9a'); v.driver = 'police'; (v.phys as CraftBody).spin = 1; this.heli = v; }
    if (this.heli) { const v = this.heli, p = v.pos, d = dist2(p.x, p.z, f.x, f.z), c = v.phys.controls, a = wrapAngle(Math.atan2(f.x - p.x, f.z - p.z) - v.yaw); c.steer = clamp(-a * 1.5, -1, 1); c.throttle = w.stars >= 4 ? clamp((d - 18) / 30, -0.4, 1) : 1; c.boost = d > 80; c.lift = clamp((f.y + (w.stars >= 4 ? 38 : 120) - p.y) * 0.12, -1, 1); if (v.dead || (w.stars < 4 && d > 260)) { g.fleet.remove(v); this.heli = null; } else if (w.stars < 4) c.steer = 0; }
    let near = false;
    for (const u of [...this.units]) {
      const v = u.v, p = v.pos, d = dist2(p.x, p.z, f.x, f.z); if (v.dead || v.driver !== 'police' || v.health <= 0) { if (v.driver === 'police') v.driver = 'none'; this.dropCop(u); this.units.splice(this.units.indexOf(u), 1); continue; }
      if ((!w.stars && d > 120) || d > 380) { this.dropCop(u); this.units.splice(this.units.indexOf(u), 1); g.fleet.remove(v); continue; } u.look -= dt; if (u.look <= 0) { u.look = 0.25; u.sees = stars > 0 && this.sees(v, 90); }
      v.siren = stars > 0; if (!stars) { u.path.drive(v, u.path.done ? 0 : 12, dt); if (u.cop) this.recall(u, dt); if (u.path.done) { const n = pick(Math.random, Object.values(NODES)); u.path.set(navPath(p, n, false)); } continue; }
      if (u.cop) { near = this.chase(u, dt) || near; if (pv ? d > 16 : d > 55) this.recall(u, dt); else { v.phys.controls.throttle = 0; v.phys.controls.brake = 1; v.phys.controls.steer = 0; } continue; }
      const goal = u.sees ? f : (w.lastSeen ?? f), gd = dist2(p.x, p.z, goal.x, goal.z); u.nav -= dt;
      if (u.sees && d < 55) { const lv = pv ? pv.phys.body.linvel() : { x: 0, z: 0 }, lead = clamp(d / 26, 0, 1.1); u.path.set([{ x: p.x, z: p.z }, { x: f.x + lv.x * lead, z: f.z + lv.z * lead }, { x: f.x + lv.x * (lead + 1), z: f.z + lv.z * (lead + 1) }]); }
      else if (u.nav <= 0) { u.nav = 1.6 + Math.random(); u.path.set(navPath(p, goal, false)); }
      const target = pv ? Math.abs(pv.speed) : 0, halt = !pv && stars >= 3 && u.sees ? 24 : 13; /* armed officers stop further back */ let want = pv ? (d < 14 && stars < 3 ? target + 1.5 : 200) : d < halt ? 0 : clamp((d - halt + 13) * 0.9, 8, 26); if (gd < 9 && !u.sees) want = 5; if (pv && d < 11 && target < 2.5) want = 0; want = Math.min(want, u.path.cornerSpeed(9, 9.5), 30 + stars * 4); u.path.drive(v, want, dt, 6);
      if (d < halt + 2 && Math.abs(v.speed) < 3 && u.sees && (!pv || target < 2)) this.deploy(u); if (pv && target < 1.5 && d < 7.5) near = true; if (d > 130 && u.path.stuck > 1.5 && !g.inView(p.x, p.z)) { this.units.splice(this.units.indexOf(u), 1); g.fleet.remove(v); }
    }
    const ps = pv ? Math.abs(pv.speed) : g.player.speed; this.arrest = near && ps < (pv ? 2 : 9) && !g.player.dead ? this.arrest + dt / (pv ? 2.6 : 1.5) : Math.max(0, this.arrest - dt * 0.8); if (this.arrest >= 1) { this.arrest = 0; g.bus.emit('busted', undefined); }
  }
  private deploy(u: Unit) { const g = this.g, d = u.v.door(1), c = g.cast.make('male-b', true); u.cop = { c, x: d.x, y: d.y, z: d.z, yaw: u.v.yaw, vx: 0, vz: 0, down: 0, hp: 60, cd: 0, armed: false, shot: 1.2, r: new Reel() }; }
  private dropCop(u: Unit) { u.cop?.c.dispose(); u.cop = null; }
  private move(c: Cop, tx: number, tz: number, sp: number, dt: number) {
    const g = this.g; const way = sp > 0 ? g.paths.next(c, { x: tx, y: g.focus.y, z: tz }) : null; let a = way ? Math.atan2(way.x - c.x, way.z - c.z) : Math.atan2(tx - c.x, tz - c.z); if (sp > 0 && !way) { const h = g.phys.ray({ x: c.x, y: c.y + 1, z: c.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 1.4); if (h != null) a += 1.1; } c.yaw += wrapAngle(a - c.yaw) * damp(10, dt); const k = damp(9, dt); c.vx += (Math.sin(c.yaw) * sp - c.vx) * k; c.vz += (Math.cos(c.yaw) * sp - c.vz) * k; c.x += c.vx * dt; c.z += c.vz * dt; c.y += clamp(g.groundY(c) - c.y, -9 * dt, 7 * dt); if (!c.c.acting) c.c.play(sp > 4.4 ? 'sprint' : sp > 2.4 ? 'jog' : sp > 0.3 ? 'walk' : 'idle', sp > 4.4 ? sp / 6.6 : sp > 2.4 ? sp / 3.4 : 1); c.c.update(dt); c.c.place(c.x, c.y, c.z, c.yaw);
  }
  /** Officer on foot runs the player down. Returns true while in arresting range. */
  private chase(u: Unit, dt: number) {
    const g = this.g, c = u.cop!, f = g.focus; if (c.down > 0) { c.down -= dt; c.c.update(dt); if (c.down <= 0) { c.hp = 60; c.r.floor(0.01); } return false; } if (c.r.step(dt, c, () => g.groundY(c))) return false;
    for (const v of g.fleet.list) if (v.driver === 'player' && Math.abs(v.speed) > 4 && dist2(v.pos.x, v.pos.z, c.x, c.z) < 2.2) { c.down = 9; c.c.act('fall_back', 1.4); this.disarm(c); g.audio?.thud(c, v.speed); g.bus.emit('crime', { type: 'hitCop', at: c, seen: true }); return false; }
    // From three stars officers draw a pistol, keep their distance and fire when they have a clear line.
    const stars = this.wanted.stars, gap = dist2(c.x, c.z, f.x, f.z); if (stars >= 3 && !c.armed && !c.lost) { c.armed = true; const m = g.combat.model('pistol')!; m.parent = c.c.grip('Hand.R'); m.position.set(-0.1, -0.02, 0.02); c.held = m; }
    if (c.armed && stars >= 3 && gap > 5 && gap < 34) { c.shot -= dt; const clear = c.shot > 0 ? c.clear !== false : (c.clear = g.combat.incoming({ x: c.x + Math.sin(c.yaw) * 0.8, y: c.y + 1.4, z: c.z + Math.cos(c.yaw) * 0.8 }, 6 + stars, stars)); if (c.shot <= 0) c.shot = clear ? 0.75 + Math.random() * 0.8 : 0.5; if (clear) { c.c.upper('aim'); c.yaw += wrapAngle(Math.atan2(f.x - c.x, f.z - c.z) - c.yaw) * damp(10, dt); this.move(c, f.x, f.z, gap > 20 ? 2.2 : 0, dt); return false; } } else if (c.armed) c.c.upper('pistol');
    const r = gap, pv = g.player.vehicle, stop = pv ? pv.radius + 0.6 : 1.2; this.move(c, f.x, f.z, r > stop && !c.r.winding ? (r > 4 ? 6.9 : 3.4) : 0, dt); c.cd -= dt; if (c.r.lands(dt) && r < 1.9 && !pv && g.combat.struck(c, 5 + this.wanted.stars * 2, false) === 'parry') { c.r.poise = 5; c.r.stun = 0.9; c.c.flinch(0, -1, 1, true); } const same = Math.abs(f.y - c.y) < 2.2; if (r < 1.9 && same && !pv && c.cd <= 0 && this.wanted.stars >= 2 && g.combat.turn()) { c.cd = 1.4 + Math.random() * 0.6; c.c.upper(''); c.c.act('cross', 1.1); c.r.windUp(0.26); } return r < stop + 1.1 && same;
  }
  /** A drawn pistol falls when an officer goes down. They do not get another. */
  private disarm(c: Cop) { if (!c.armed) return; c.armed = false; c.lost = true; c.c.upper(''); if (c.held) { c.held.parent = null; this.g.bank.release(c.held); c.held = undefined; } this.g.drops.add('pistol', c, 12); }
  private recall(u: Unit, dt: number) { const c = u.cop!, d = u.v.door(1); if (c.down > 0) { c.down -= dt; c.c.update(dt); return; } if (c.r.step(dt, c, () => this.g.groundY(c))) return; this.move(c, d.x, d.z, 6.5, dt); if (dist2(c.x, c.z, d.x, d.z) < 1.8 || this.g.time % 9 < dt) this.dropCop(u); }
  /** Officers on foot that combat can hit. */
  targets() { const g = this.g, l: Target[] = []; for (const u of this.units) { const c = u.cop; if (!c || c.down > 0) continue; l.push({ x: c.x, y: c.y, z: c.z, hurt: (dmg, d, how, _head, m): Outcome | void => { if (c.down > 0) return; let o: Outcome = 'ko'; if (how === 'sleep') { c.down = 24; c.c.act('die', 1); this.disarm(c); } else { c.hp -= how === 'melee' ? dmg * 1.3 : dmg; o = c.r.take(c, c.hp, m?.poise ?? 45, d, m?.high ?? false); c.cd = Math.max(c.cd, 0.4); if (o === 'ko') { c.down = 12; g.audio.thud(c, 6); this.disarm(c); g.bus.emit('ko', { at: c, cop: true }); } else if (o === 'down') g.audio.thud(c, 8); } g.bus.emit('crime', { type: how === 'shot' ? 'shootCop' : 'hitCop', at: c, seen: true }); return o; } }); } return l; }
  get evade() { const s = this.wanted.stars; return s ? clamp(this.wanted.hidden / evadeTime(s), 0, 1) : 0; }
  clear() { this.wanted.clear(); this.arrest = 0; for (const u of this.units) { this.dropCop(u); this.g.fleet.remove(u.v); } this.units = []; if (this.heli) this.g.fleet.remove(this.heli); this.heli = null; }
}
