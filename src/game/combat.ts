import type { Game } from './game';
import type { Animated } from '../entities/animated';
import type { TransformNode, InstancedMesh } from '../gfx/babylon';
import { part } from '../gfx/models';
import { GROUPS } from '../physics/physics';
import { dist2, wrapAngle, type V3 } from '../core/math';
import { ORDER, WEAPONS, absorb, falloff, hitChance, hitPerson, reload, spreadOf, type WeaponId } from './weapons';

/** Anyone who can be hit: people, officers, and later gangs and animals. */
export interface Target { x: number; y: number; z: number; tall?: number; wide?: number; hurt(dmg: number, dir: V3, how: 'melee' | 'shot' | 'sleep', head: boolean): void }
export type TargetSource = () => Target[];

/** The player's fighting: weapons, aiming, blocking, dodging, and shots fired by others. */
export class Combat {
  current: WeaponId = 'fists'; aiming = false; blocking = false; sources: TargetSource[] = [];
  private cd = 0; private side = 0; private heat = 0; private loadT = 0; private wasFire = false; private hitT = 0; private node: TransformNode | null = null; private owner: Animated | null = null; private mesh: InstancedMesh | null = null; private tracers: { m: InstancedMesh; t: number }[] = []; private threat = 0;
  constructor(private g: Game) {}
  get def() { return WEAPONS[this.current]; } get held() { return this.g.state.d.weapons[this.current]; } get reloading() { return this.loadT > 0; } get marked() { return this.hitT > 0; }
  has(id: WeaponId) { return id === 'fists' || !!this.g.state.d.weapons[id]; }
  equip(id: WeaponId) { if (!this.has(id) || id === this.current) return; this.current = id; this.loadT = 0; this.cd = 0.25; this.dress(); }
  /** Q and the gamepad cycle through what you own. */
  next(step = 1) { let i = ORDER.indexOf(this.current); do i = (i + step + ORDER.length) % ORDER.length; while (!this.has(ORDER[i])); this.equip(ORDER[i]); }
  holster() { this.current = 'fists'; this.loadT = 0; this.aiming = this.blocking = false; this.dress(); }
  /** Builds a weapon model that can be placed in a hand. */
  model(id: WeaponId): InstancedMesh | null {
    if (id === 'fists') return null; if (id === 'bat') return this.g.bank.instance('gun:bat', (b) => { const q = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }; void q; b.cyl(0, 0, -0.12, 0.017, 0.02, 0.36, [70, 46, 32], { seg: 8, q: { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 } }); b.cyl(0, 0, 0.24, 0.02, 0.036, 0.52, [186, 138, 88], { seg: 8, q: { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 } }); });
    return this.g.bank.instance('gun:' + id, (b) => b.part(part(id), { x: 0, y: 0, z: 0 }));
  }
  /** Puts the current weapon in the player's hand, also after a change of clothes. */
  private dress() {
    const c = this.g.player.char; if (this.mesh) { this.mesh.parent = null; this.g.bank.release(this.mesh); this.mesh = null; } if (this.owner !== c) { this.owner = c; this.node = c.grip('Hand.R'); }
    this.mesh = this.model(this.current); if (this.mesh) { this.mesh.parent = this.node; this.mesh.position.set(-0.1, -0.02, 0.02); } c.upper('');
  }
  private dir(yaw: number, pitch: number): V3 { const c = Math.cos(pitch); return { x: Math.sin(yaw) * c, y: -Math.sin(pitch), z: Math.cos(yaw) * c }; }
  private targets() { const l: Target[] = []; for (const s of this.sources) l.push(...s()); return l; }

  update(dt: number) {
    const g = this.g, i = g.input, pl = g.player, a = i.axes; this.cd -= dt; this.heat = Math.max(0, this.heat - dt * 1.6); this.hitT = Math.max(0, this.hitT - dt); for (const t of this.tracers) if (t.t > 0 && (t.t -= dt) <= 0) t.m.setEnabled(false);
    const able = !pl.vehicle && !pl.dead && !pl.swimming && !pl.chute && pl.stun <= 0 && !g.races.active; if (this.owner !== pl.char) this.dress(); this.mesh?.setEnabled(able && pl.char.root.isEnabled());
    if (!able || g.inside) { this.aiming = this.blocking = false; pl.aim = null; pl.crouch = false; pl.char.upper(''); this.wasFire = a.fire; if (this.loadT > 0) this.loadT = 0; return; }
    if (i.pick != null && ORDER[i.pick]) { const id = ORDER[i.pick]; if (this.has(id)) this.equip(id); else g.toast(`You do not have a ${WEAPONS[id].name.toLowerCase()}`, 'info'); } if (i.hit('weapon')) this.next(); if (i.hit('crouch')) pl.crouch = !pl.crouch; if (i.hit('dodge')) pl.dodge(g.camera.yaw, a);
    const w = this.def, h = this.held, press = (a.fire && !this.wasFire) || i.hit('attack'); this.wasFire = a.fire; this.aiming = w.gun && a.aim && !pl.rolling; this.blocking = !w.gun && a.aim && !pl.rolling && this.cd <= 0.1; pl.aim = this.aiming || (w.gun && a.fire && !pl.rolling) ? g.camera.yaw : this.blocking ? g.camera.yaw : null; pl.char.pitch += ((this.aiming || a.fire ? -g.camera.pitch : w.gun && this.loadT <= 0 ? -0.6 : 0) - pl.char.pitch) * Math.min(1, dt * 14);
    if (w.gun && h) {
      if (this.loadT > 0 && (this.loadT -= dt) <= 0) { reload(w.id, h); g.audio.reload(); } if (i.hit('flip') && this.loadT <= 0 && h.mag < w.mag) this.startReload();
      if ((w.auto ? a.fire : press) && this.cd <= 0 && this.loadT <= 0 && !pl.rolling) { if (h.mag > 0) this.shoot(); else if (h.ammo > 0) this.startReload(); else if (press) { g.audio.click(); g.toast('Out of ammo. Buy more at Harbour Arms.', 'bad'); } }
      if (this.loadT > 0) pl.char.upper('reload', pl.char.rigData.length('reload') / w.reload, false); else if (this.aiming || a.fire || this.cd > 0) pl.char.upper('aim'); else pl.char.upper('pistol');
      if (this.aiming) { this.threat -= dt; if (this.threat <= 0) { this.threat = 0.5; g.peds.threaten(pl.pos, g.camera.yaw); } }
    } else {
      if (press && this.cd <= 0 && !pl.rolling) this.swing(false); else if (i.hit('kick') && this.cd <= 0 && !pl.rolling) this.swing(true);
      if (this.blocking) pl.char.upper('guard', 1.6, false); else if (w.id === 'bat') pl.char.upper('armed'); else pl.char.upper('');
    }
  }
  private startReload() { const h = this.held; if (!h || !h.ammo) return; this.loadT = this.def.reload; this.g.player.char.upper(''); }
  private swing(kick: boolean) {
    const g = this.g, pl = g.player, w = this.def, p = pl.pos, reach = kick ? 2.1 : w.range, dmg = (kick ? 20 : w.dmg) * g.life.power('strength'); this.cd = kick ? 0.7 : w.gap; if (kick) pl.char.kick(); else if (w.id === 'bat') pl.char.act('swing', 1.7); else { this.side ^= 1; pl.char.act(this.side ? 'cross' : 'jab', 1.7); }
    let best: Target | null = null, bd = reach; for (const t of this.targets()) { const d = dist2(t.x, t.z, p.x, p.z) - (t.wide ?? 0.36) + 0.36; if (d < bd && Math.abs(t.y - p.y) < 1.6 && Math.abs(wrapAngle(Math.atan2(t.x - p.x, t.z - p.z) - pl.yaw)) < 1) { bd = d; best = t; } }
    if (!best) return; best.hurt(dmg, { x: Math.sin(pl.yaw) * (kick ? 7 : 4), y: 0, z: Math.cos(pl.yaw) * (kick ? 7 : 4) }, 'melee', false); g.audio.punch(); g.camera.kick(kick ? 0.26 : 0.18); this.hitT = 0.15;
  }
  /** Position of the barrel's end. */
  private muzzle(): V3 { const pl = this.g.player, s = Math.sin(pl.yaw), c = Math.cos(pl.yaw), y = pl.pos.y + (pl.crouch ? 0.95 : 1.42); return { x: pl.pos.x + s * 0.75 - c * 0.12, y, z: pl.pos.z + c * 0.75 + s * 0.12 }; }
  private shoot() {
    const g = this.g, pl = g.player, w = this.def, cam = g.camera; this.held!.mag--; this.cd = w.gap; const out = spreadOf(w, { speed: pl.speed, crouch: pl.crouch, heat: this.heat }) * (this.aiming ? 1 : 2.4) * g.life.power('shooting'); this.heat = Math.min(1, this.heat + w.kick * 9);
    // Find what the crosshair points at, starting beside the player so nothing behind them is hit.
    const look = this.dir(cam.yaw, cam.pitch), e = cam.eye, skip = Math.max(0.5, cam.gap - 0.2), o = { x: e.x + look.x * skip, y: e.y + look.y * skip, z: e.z + look.z * skip }, people = this.targets(), wall = g.phys.hit(o, look, w.range, GROUPS.hitSolid); let far = wall?.t ?? w.range; for (const t of people) { const q = hitPerson(o, look, t, t.tall, t.wide); if (q && q.t < far) far = q.t; }
    const m = this.muzzle(), at = { x: o.x + look.x * far, y: o.y + look.y * far, z: o.z + look.z * far }, L = Math.hypot(at.x - m.x, at.y - m.y, at.z - m.z) || 1, base = L < 1.2 ? look : { x: (at.x - m.x) / L, y: (at.y - m.y) / L, z: (at.z - m.z) / L };
    for (let k = 0; k < w.pellets; k++) {
      const j = () => (Math.random() + Math.random() - 1) * out, d = { x: base.x + j(), y: base.y + j(), z: base.z + j() }, n = Math.hypot(d.x, d.y, d.z); d.x /= n; d.y /= n; d.z /= n; const hit = g.phys.hit(m, d, w.range, GROUPS.hitSolid); let t = hit?.t ?? w.range, who: Target | null = null, high = 0; for (const p of people) { const q = hitPerson(m, d, p, p.tall, p.wide); if (q && q.t < t) { t = q.t; who = p; high = q.h; } }
      const end = { x: m.x + d.x * t, y: m.y + d.y * t, z: m.z + d.z * t }, dmg = w.dmg * falloff(w, t); if (k < 3) this.trace(m, end);
      if (who) { const head = high > (who.tall ?? 1.8) * 0.85; this.hitT = 0.2; who.hurt(dmg * (head ? 2 : 1), { x: d.x * 2.5, y: 0, z: d.z * 2.5 }, w.id === 'tranq' ? 'sleep' : 'shot', head); }
      else if (hit) { if (k < 4) g.fx.sparks(end, 5); const v = hit.body && g.fleet.list.find((q) => q.phys.body.handle === hit.body!.handle); if (v && w.dmg) { v.damage(dmg * 0.55); v.lastHit = g.time; g.bus.emit('crime', { type: v.driver === 'police' ? 'policeCar' : 'hitCar', at: v.pos }); this.hitT = 0.12; } }
    }
    g.fx.flash(m); g.audio.shot(m, w.id); cam.kick(w.kick * 5); cam.pitch -= w.kick * (0.7 + Math.random() * 0.6); if (w.loud > 20) { g.peds.scare(m.x, m.z, w.loud); g.bus.emit('crime', { type: 'shots', at: m }); }
  }
  /** Thin bright line that shows where a shot went. */
  private trace(a: V3, b: V3) {
    const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (L < 3) return; let t = this.tracers.find((q) => q.t <= 0); if (!t) { if (this.tracers.length > 11) return; const m = this.g.bank.instance('tracer', (q) => q.box(0, 0, 0.5, 0.012, 0.012, 0.5, [255, 238, 190])); t = { m, t: 0 }; this.tracers.push(t); }
    t.t = 0.05; t.m.setEnabled(true); t.m.position.set(a.x, a.y, a.z); t.m.scaling.set(1, 1, L); t.m.rotationQuaternion = null; t.m.rotation.set(-Math.asin((b.y - a.y) / L), Math.atan2(b.x - a.x, b.z - a.z), 0);
  }
  /** Someone shoots at the player. Walls and parked cars stop the shot, so cover works. Returns false without a clear line. */
  incoming(from: V3, dmg: number, stars: number): boolean {
    const g = this.g, pl = g.player, v = pl.vehicle, f = v ? v.pos : pl.pos, to = { x: f.x, y: f.y + (v ? 0.8 : pl.crouch ? 0.75 : 1.25), z: f.z }, d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z), dir = { x: (to.x - from.x) / d, y: (to.y - from.y) / d, z: (to.z - from.z) / d }, h = g.phys.hit(from, dir, d - 0.4, GROUPS.hitSolid); if (h && !(v && h.body?.handle === v.phys.body.handle)) return false;
    const on = Math.random() < hitChance(d, v ? Math.abs(v.speed) * 0.4 : pl.speed, pl.crouch, stars), miss = on ? 0 : 0.8, end = { x: to.x + (Math.random() - 0.5) * miss * 2, y: to.y + Math.random() * miss, z: to.z + (Math.random() - 0.5) * miss * 2 }; this.trace(from, end); g.fx.flash(from); g.audio.shot(from, 'pistol'); if (on) { if (v) { v.damage(dmg * 0.7); g.fx.sparks(end, 5); if (v.openTop) g.hurt(dmg * 0.6, true); } else g.hurt(dmg, true); } return true;
  }
  /** Reduces a hit for armour, blocking and dodging. */
  soften(n: number, melee: boolean) { const pl = this.g.player, d = this.g.state.d; if (pl.rolling) return 0; if (melee && this.blocking) n *= 0.25; const r = absorb(d.armour, n); d.armour = r.armour; return r.dmg; }
}
