import { FIRST_OUT, SWEET } from './manners';
import { bustle } from '../world/quarters';
import { paradeZ } from '../world/roads';
import type { Game } from './game';
import { Reel, face, type MoveDef, type Outcome } from './brawl';
import type { Character } from '../entities/character';
import { CITY_X, CITY_Z, SUB_X, SUB_Z } from '../world/layout';
import { clamp, damp, dist2, pick, wrapAngle, type V2 } from '../core/math';

const rnd = Math.random;
/** Pavement corners: a loop round every block. */
interface Loop { pts: V2[] }
const loops: Loop[] = []; for (const [X, Z, o] of [[CITY_X, CITY_Z, 8.6], [SUB_X, [SUB_Z[1], SUB_Z[0]], 7.8]] as [number[], number[], number][]) for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Z.length - 1; j++) { const a = X[i] + o, b = X[i + 1] - o, c = Z[j] + o, d = Z[j + 1] - o; loops.push({ pts: [{ x: a, z: c }, { x: b, z: c }, { x: b, z: d }, { x: a, z: d }] }); }
for (const z of [738, 772]) loops.push({ pts: [{ x: -300, z }, { x: -40, z: z + 6 }, { x: 150, z }, { x: -40, z: z - 8 }] });

for (const [a, b] of [[-37, 58], [58, 160]]) loops.push({ pts: [{ x: a, z: paradeZ(a) - 9.2 }, { x: b, z: paradeZ(b) - 9.2 }, { x: b, z: paradeZ(b) + 9.6 }, { x: a, z: paradeZ(a) + 9.6 }] });

export interface Ped { c: Character; x: number; y: number; z: number; yaw: number; vx: number; vz: number; vy: number; loop: Loop; i: number; dir: number; mode: 'walk' | 'flee' | 'fight' | 'idle'; t: number; down: number; hp: number; speed: number; hitCd: number; fare?: boolean; r: Reel; /** How near somebody must be to catch their eye. */ heed: number; hail?: number; /** Has time for a word. */ warm?: boolean; /** Would ask you out. */ sweet?: boolean; /** Seconds left in which they come up to you. */ come?: number; /** Busy meeting somebody, and whether on the move towards them. */ meet?: boolean; stroll?: boolean; /** Their own car, which somebody is taking. */ car?: import('../entities/vehicle').Vehicle; grab?: number }
const OUCH = ['Ow!', 'Hey! What was that for?', 'Are you crazy?', 'Get away from me!'], MAD = ['You will regret that!', 'Come on, then!', 'Big mistake.'];
/** Pedestrians: stroll, chat, panic, sometimes fight back. */
export class Peds {
  list: Ped[] = []; private timer = 0; density = 1; private pool: Character[] = [];
  constructor(private g: Game) { g.bus.on('explode', ({ at }) => this.scare(at.x, at.z, 60)); }
  private make() { if (this.pool.length && rnd() < 0.1) this.pool.shift()!.dispose(); return this.pool.pop() ?? this.g.cast.make(rnd() < 0.08 ? 'worker' : pick(rnd, this.g.cast.crowd), false, 1 + Math.floor(rnd() * 4)); }
  private drop(p: Ped) { this.list.splice(this.list.indexOf(p), 1); p.c.setVisible(false); p.c.clasp = null; p.c.nod = p.c.bow = 0; p.c.upper(''); if (this.pool.length < 8) this.pool.push(p.c); else p.c.dispose(); }
  private spawn(near: number) {
    const g = this.g, c = g.focus; if (!g.cast.arrived) return; for (let t = 0; t < 14; t++) { const l = pick(rnd, loops), i = Math.floor(rnd() * 4), a = l.pts[i], b = l.pts[(i + 1) % 4], k = rnd(), x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, d = dist2(x, z, c.x, c.z); if (d < near || d > 125 || (d < 85 && g.inView(x, z))) continue; const ch = this.make(); ch.setVisible(true); this.list.push({ c: ch, x, y: g.groundAt(x, z), z, yaw: rnd() * 6, vx: 0, vy: 0, vz: 0, loop: l, i: rnd() < 0.5 ? i : (i + 1) % 4, dir: 1, mode: 'walk', t: 0, down: 0, hp: 60, heed: 2.5 + rnd() * 5, speed: 1.3 + rnd() * 0.7, hitCd: 0, r: new Reel() }); const p = this.list[this.list.length - 1]; { const r = rnd(); p.warm = r < FIRST_OUT; p.sweet = !p.warm && r < FIRST_OUT + SWEET; } p.dir = p.i === i ? -1 : 1; return; }
  }
  /** The driver of a stolen car runs off. */
  eject(v: import('../entities/vehicle').Vehicle) { this.join(this.make(), v.door(-1), v.yaw).mode = rnd() < 0.25 ? 'fight' : 'flee'; }
  /** The owner of a car, on foot beside it or on the way to it. */
  owner(v: import('../entities/vehicle').Vehicle, d: { x: number; y: number; z: number }, yaw: number): Ped { const p = this.join(this.make(), d, yaw); p.car = v; return p; }
  /** Somebody who was riding or driving is on foot from now on. */
  join(c: Character, d: { x: number; y: number; z: number }, yaw: number): Ped { c.setVisible(true); const p: Ped = { c, x: d.x, y: Math.max(d.y, this.g.groundY(d)), z: d.z, yaw, vx: 0, vy: 0, vz: 0, loop: loops[0], i: 0, dir: 1, mode: 'flee', t: 9, down: 0, hp: 60, heed: 8, speed: 1.5, hitCd: 1, r: new Reel() }; this.list.push(p); return p; }
  /** Everyone combat can hit. Built only when someone attacks. */
  targets() { return this.list.filter((p) => !p.down).map((p) => ({ x: p.x, y: p.y, z: p.z, hurt: (dmg: number, d: { x: number; z: number }, how: 'melee' | 'shot' | 'sleep', _head: boolean, m?: MoveDef): Outcome | void => { const at = { x: p.x, y: p.y, z: p.z }; if (how === 'sleep') { p.down = 24; p.c.act('die', 1); return; } if (p.down) return; const o = this.beat(p, dmg, d, m?.poise ?? 45, m?.high ?? false); if (o !== 'ko' && how === 'shot') p.mode = 'flee'; this.scare(p.x, p.z, how === 'shot' ? 30 : 14); this.g.bus.emit('crime', { type: how === 'shot' ? 'shootPed' : 'punch', at }); return o; } })); }
  /** People run from a weapon pointed their way. */
  threaten(at: { x: number; z: number }, yaw: number) { for (const p of this.list) if (!p.down && p.mode !== 'flee' && dist2(p.x, p.z, at.x, at.z) < 13 && Math.abs(wrapAngle(Math.atan2(p.x - at.x, p.z - at.z) - yaw)) < 0.45) { p.mode = 'flee'; p.t = 8; } }
  scare(x: number, z: number, r: number) { for (const p of this.list) if (!p.down && dist2(p.x, p.z, x, z) < r) { p.mode = 'flee'; p.t = 7 + rnd() * 4; } }
  /** Struck by hand or shot: they reel, fall, and either square up or run once they can. */
  private beat(p: Ped, dmg: number, d: { x: number; z: number }, poise: number, high: boolean): Outcome { p.hp -= dmg; const o = p.r.take(p, p.hp, poise, d, high); if (o === 'ko') { p.down = 14; p.vy = 0; this.g.audio.thud(p, 6); this.g.bus.emit('ko', { at: { x: p.x, y: p.y, z: p.z }, cop: false }); return o; } if (o === 'down') this.g.audio.thud(p, 8); if (p.mode !== 'fight') p.mode = rnd() < 0.5 ? 'fight' : 'flee'; if (p.hp < 15) p.mode = 'flee'; if (rnd() < 0.5) this.g.manners?.say(p.c, pick(rnd, p.mode === 'fight' ? MAD : OUCH)); p.t = 11; p.hitCd = Math.max(p.hitCd, 0.5); return o; }
  /** Knocks a pedestrian over. Returns true on a knockout. */
  hit(p: Ped, dmg: number, ix: number, iy: number, iz: number) { p.hp -= dmg; p.vx += ix; p.vz += iz; p.vy = iy; if (p.hp <= 0 || iy > 3) { p.down = p.hp <= 0 ? 14 : 4; p.r.reset(); p.c.upper(''); p.c.act('fall_back', 1.3); if (p.hp <= 0) { this.g.bus.emit('ko', { at: { x: p.x, y: p.y, z: p.z }, cop: false }); return true; } } else { p.mode = rnd() < 0.35 ? 'fight' : 'flee'; p.t = 9; } return false; }
  update(dt: number) {
    const g = this.g, f = g.focus, pl = g.player, night = g.sky.night, max = Math.round(g.preset.peds * this.density * bustle(f.x, f.z, night) * (1 - night * 0.45) * (1 - g.sky.wet * 0.4)); this.timer -= dt; if (this.timer <= 0) { this.timer = 0.12; if (this.list.length < max && g.camera.eye.y < 60) this.spawn(this.list.length < 4 ? 15 : 45); }
    for (const p of [...this.list]) {
      const d = dist2(p.x, p.z, f.x, f.z); if (d > 150 || (p.down > 0 && p.hp <= 0 && p.down < 1 && !g.inView(p.x, p.z)) || (p.hp <= 0 && p.down < 0.1)) { this.drop(p); continue; } p.hitCd -= dt;
      // Vehicles knock people over.
      if (!p.down) for (const v of g.fleet.list) { const q = v.pos, sp = Math.hypot(v.phys.body.linvel().x, v.phys.body.linvel().z); if (sp < 2.2 || Math.abs(q.x - p.x) > 5 || Math.abs(q.z - p.z) > 5 || Math.abs(q.y - p.y) > 2.5) continue; const s = Math.sin(v.yaw), c = Math.cos(v.yaw), dx = p.x - q.x, dz = p.z - q.z, a = dx * s + dz * c, b = dx * c - dz * s; if (Math.abs(a) < v.length / 2 + 0.35 && Math.abs(b) < v.radius - 1.1) { const lv = v.phys.body.linvel(), ko = this.hit(p, sp * 6.2, lv.x * 0.75, 2.2 + sp * 0.18, lv.z * 0.75); g.audio?.thud(p, sp); if (v.driver === 'player') { g.bus.emit('crime', { type: 'hitPed', at: { x: p.x, y: p.y, z: p.z } }); void ko; } this.scare(p.x, p.z, 25); break; } }
      if (p.c.busy && !p.down) { /* dancing with the player */ const q = p.c.root.position; p.x = q.x; p.y = q.y; p.z = q.z; p.vx = p.vz = 0; p.mode = 'idle'; p.t = 1; continue; }
      if (p.down > 0) { p.down -= dt; const k = damp(p.vy > 0 || p.y > g.groundY(p) + 0.1 ? 0.4 : 5, dt); p.vx -= p.vx * k; p.vz -= p.vz * k; p.vy -= 16 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y = Math.max(g.groundY(p), p.y + p.vy * dt); if (p.down <= 0 && p.hp > 0) { p.mode = p.car ? 'fight' : 'flee'; p.t = 9; p.down = 0; p.r.floor(0.01); } }
      else if (p.r.step(dt, p, () => g.groundY(p))) { p.c.setVisible(d < 110); continue; }
      else {
        let tx = p.x, tz = p.z, sp = 0;
        if (p.mode === 'flee') { p.t -= dt; let a = Math.atan2(p.x - g.focus.x, p.z - g.focus.z); if (g.phys.ray({ x: p.x, y: p.y + 1, z: p.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 1.6) != null) { const l = g.phys.ray({ x: p.x, y: p.y + 1, z: p.z }, { x: Math.sin(a + 1.5), y: 0, z: Math.cos(a + 1.5) }, 1.6) == null; a += l ? 1.5 : -1.5; } tx = p.x + Math.sin(a) * 5; tz = p.z + Math.cos(a) * 5; sp = 5.2; if (p.t <= 0) { p.mode = 'walk'; let bd = Infinity; for (const l of loops) l.pts.forEach((q, i) => { const e = dist2(q.x, q.z, p.x, p.z); if (e < bd) { bd = e; p.loop = l; p.i = i; } }); } }
        else if (p.mode === 'fight') { p.t -= dt; tx = pl.pos.x; tz = pl.pos.z; if (p.car && pl.vehicle === p.car) { /* runs to the door and pulls it open */ const e = [1, -1].map((k) => p.car!.door(k)).sort((a, b) => dist2(a.x, a.z, p.x, p.z) - dist2(b.x, b.z, p.x, p.z))[0]; tx = e.x; tz = e.z; } const r = dist2(tx, tz, p.x, p.z); if (p.car && pl.vehicle === p.car && r < 1.1 && Math.abs(p.car.speed) < 2.6) { p.grab = (p.grab ?? 0) + dt; if (p.grab > 0.9) { p.grab = 0; p.hitCd = 1; p.t = Math.max(p.t, 9); g.entry.yank(p); } } else p.grab = 0; sp = r > 1.25 && !p.r.winding ? (r > 4 ? 4.4 : 2.2) : 0; const way = sp ? g.paths.next(p, pl.pos) : null; if (way) { tx = way.x; tz = way.z; } if (r < 8) g.combat.alarm(3); if (r < 5) p.c.upper('guard', 1.6, false); if (p.r.lands(dt) && r < 1.75) { if (g.combat.struck(p, 6, false) === 'parry') { p.r.poise = 5; p.r.stun = 0.9; p.c.flinch(0, -1, 1, true); } } if (r < 1.5 && p.hitCd <= 0 && !pl.vehicle && Math.abs(pl.pos.y - p.y) < 1.5 && g.combat.turn()) { p.hitCd = 1.3 + rnd() * 0.7; const jab = rnd() < 0.5; p.c.upper(''); p.c.act(jab ? 'jab' : 'cross', jab ? 0.75 : 1); p.r.windUp(jab ? 0.26 : 0.29); } if (p.t <= 0 || (pl.vehicle && (pl.vehicle !== p.car || r > 30))) { if (p.car) { /* no use running any further */ p.mode = 'idle'; p.t = 5; p.car = undefined; p.c.act('talk', 1); g.manners.say(p.c, pl.vehicle ? 'Somebody stop that car!' : 'And stay away from my car!'); } else p.mode = 'flee'; } if (r < 1.5) face(p, tx, tz, 9, dt); if (p.mode !== 'fight') p.c.upper(''); }
        else if (p.mode === 'idle') { p.t -= dt; if (p.t <= 0 && !p.fare) p.mode = 'walk'; }
        else { const q = p.loop.pts[p.i]; tx = q.x; tz = q.z; sp = p.speed; if (dist2(tx, tz, p.x, p.z) < 1.4) p.i = (p.i + p.dir + 4) % 4; else if (rnd() < dt * 0.02) { p.mode = 'idle'; p.t = 2 + rnd() * 5; if (rnd() < 0.3) p.c.act('talk', 1); } const near = dist2(pl.pos.x, pl.pos.z, p.x, p.z); if (!pl.vehicle && near < 3.2 && sp) { /* step aside for somebody coming the other way */ const dx = pl.pos.x - p.x, dz = pl.pos.z - p.z, ahead = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw), off = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw); if (ahead > 0.2 && Math.abs(off) < 0.9) { const s = off > 0 ? -1 : 1, k = (0.9 - Math.abs(off)) * (3.4 - near) * 0.55; tx = p.x + Math.sin(p.yaw) * 3 + Math.cos(p.yaw) * s * k * 2; tz = p.z + Math.cos(p.yaw) * 3 - Math.sin(p.yaw) * s * k * 2; } } if (near < 0.9 && !pl.vehicle) { p.x += (p.x - pl.pos.x) * dt * 3; p.z += (p.z - pl.pos.z) * dt * 3; } }
        if (p.come) { if (p.mode !== 'walk' || !g.manners.coming(p) || (p.come -= dt) <= 0) p.come = 0; else { const r = dist2(pl.pos.x, pl.pos.z, p.x, p.z); tx = pl.pos.x; tz = pl.pos.z; sp = r > 5 ? 2.3 : r > 1.45 ? 1.6 : 0; if (r <= 1.45) g.manners.arrive(p); } }
        const a = Math.atan2(tx - p.x, tz - p.z); if (sp) p.yaw += wrapAngle(a - p.yaw) * damp(8, dt); const k = damp(8, dt); p.vx += (Math.sin(p.yaw) * sp - p.vx) * k; p.vz += (Math.cos(p.yaw) * sp - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; const gy = g.groundY(p); p.y += clamp(gy - p.y, -9 * dt, 7 * dt);
        const s = Math.hypot(p.vx, p.vz); if (!p.c.acting) p.c.play(s > 4.4 ? 'sprint' : s > 2.4 ? 'jog' : s > 0.3 || p.stroll ? 'walk' : 'idle', s > 4.4 ? s / 6.6 : s > 2.4 ? s / 3.4 : s > 0.3 ? s / 1.5 : 1);
      }
      { /* people notice who comes near: a look, and now and then a word */ const e = dist2(pl.pos.x, pl.pos.z, p.x, p.z), see = !p.down && !pl.dead && e < (p.mode === 'walk' || p.mode === 'idle' ? p.heed : 12); p.c.regard = see && !(pl.vehicle && !pl.vehicle.openTop) ? { x: pl.pos.x, y: pl.pos.y + 1.6, z: pl.pos.z } : null; p.hail = (p.hail ?? 0) - dt; if (e < 13 && !p.down && !pl.dead && (p.mode === 'walk' || p.mode === 'idle')) g.manners.passing(p, e, dt); if (see && p.mode === 'idle' && !p.meet && e < 4) p.yaw += wrapAngle(Math.atan2(pl.pos.x - p.x, pl.pos.z - p.z) - p.yaw) * damp(3, dt); }
      p.c.lazy = d < 22 ? 1 : !g.inView(p.x, p.z) ? 8 : d < 50 ? 2 : 4; p.c.update(dt); p.c.place(p.x, p.y, p.z, p.yaw); p.c.setVisible(d < 110);
    }
  }
  clear() { for (const p of [...this.list]) this.drop(p); }
}
