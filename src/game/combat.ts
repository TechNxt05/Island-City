import type { Game } from './game';
import type { Animated } from '../entities/animated';
import { TransformNode, Vector3, type InstancedMesh } from '../gfx/babylon';
import { partKeys } from '../gfx/models';
import { GROUPS } from '../physics/physics';
import { dist2, wrapAngle, type V3 } from '../core/math';
import { COMBO_GAP, GUARDED, MOVES, choose, type MoveDef, type Outcome } from './brawl';
import { FIT, ORDER, WEAPONS, absorb, blast, drop, falloff, hitChance, hitPerson, loadTime, recoil, reload, spreadOf, through, tuned, zone, type WeaponId } from './weapons';
import { EYES_FOV } from './views';

/** Anyone who can be hit: people, officers, and later gangs and animals. */
export interface Target { x: number; y: number; z: number; tall?: number; wide?: number; hurt(dmg: number, dir: V3, how: 'melee' | 'shot' | 'sleep', head: boolean, /** Set for blows struck by hand. */ blow?: MoveDef): Outcome | void }
export type TargetSource = () => Target[];

/** The player's fighting: weapons, aiming, blocking, dodging, and shots fired by others. */
export class Combat {
  current: WeaponId = 'fists'; aiming = false; blocking = false; sources: TargetSource[] = [];
  private raise = 0; private cd = 0; private heat = 0; private loadT = 0; private wasFire = false; private hitT = 0; private node: TransformNode | null = null; private owner: Animated | null = null; private mesh: InstancedMesh | null = null; private slide: InstancedMesh | null = null; private mag: InstancedMesh | null = null; private hold: TransformNode | null = null; private sinceShot = 9; private pending = false; private dropped = false; private debris: { m: InstancedMesh; v: V3; w: number; t: number; floor: number; rest: boolean }[] = []; private tracers: { m: InstancedMesh; t: number }[] = []; private threat = 0;
  private blow: { m: MoveDef; t: number; at: number; done: boolean; who: Target | null; yaw: number } | null = null; private step = 0; private since = 9; private buffer = 0; private wantKick = false; private limbs: Record<string, TransformNode> = {}; private freeze = 0; private slowT = 0; private slow = 1; private orbit = 1; private guardT = 9; private lastFoe = -9; /** Seconds the fight is still counted as going on. */ private heatT = 0;
  /** Shots in this burst, and the climb still to be given back. */ private burst = 0; private up = 0; private across = 0; private loadLen = 1; private extra: InstancedMesh[] = []; private sight: InstancedMesh | null = null; private glass = 0; private breath = 1; private swayT = 0; private flying: { m: InstancedMesh; id: WeaponId; p: V3; v: V3; t: number; rest: boolean; puff: number }[] = []; clouds: { x: number; y: number; z: number; t: number; puff: number }[] = []; private lob = 0; /** Half the angle that shots can stray by just now, in radians. */ bloom = 0;
  constructor(private g: Game) {}
  /** The numbers of what is in hand, with its parts. */
  get def() { return tuned(this.current, this.held?.parts); } /** Magnification while looking through a scope, or 0. */ get scoped() { return this.glass > 0.16 && this.aiming ? this.def.zoom ?? 0 : 0; } /** Breath left for holding still, 0 to 1. */ get air() { return this.breath; } get held() { return this.g.state.d.weapons[this.current]; } get reloading() { return this.loadT > 0; } get marked() { return this.hitT > 0; }
  has(id: WeaponId) { return id === 'fists' || !!this.g.state.d.weapons[id]; }
  equip(id: WeaponId) { if (!this.has(id) || id === this.current) return; this.current = id; this.loadT = 0; this.cd = 0.25; this.burst = 0; this.up = this.across = 0; this.glass = 0; this.blow = null; this.heatT = Math.max(this.heatT, 7); this.dress(); }
  /** Q and the gamepad cycle through what you own. */
  next(step = 1) { let i = ORDER.indexOf(this.current); do i = (i + step + ORDER.length) % ORDER.length; while (!this.has(ORDER[i])); this.equip(ORDER[i]); }
  holster() { this.current = 'fists'; this.loadT = 0; this.heatT = 0; this.blow = null; this.aiming = this.blocking = false; this.dress(); }
  /** Builds a weapon model that can be placed in a hand. */
  model(id: WeaponId): InstancedMesh | null {
    return id === 'fists' ? null : this.g.bank.piece('gun/' + id, 'low');
  }
  /** Shows a part that was just fitted or taken off. */
  refit() { this.dress(); }
  /** Puts the current weapon in the player's hand, also after a change of clothes. */
  private dress() {
    const c = this.g.player.char, id = this.current; for (const m of [this.mesh, this.slide, this.mag, this.sight, ...this.extra]) if (m) this.g.bank.release(m); this.mesh = this.slide = this.mag = this.sight = null; this.extra = []; if (this.owner !== c) { this.owner = c; this.limbs = {}; this.node = c.grip('Hand.R'); this.hold = new TransformNode('hold', this.g.scene); this.hold.parent = this.node; this.hold.position.set(-0.1, -0.02, 0.02); }
    if (id !== 'fists') { const has = partKeys('gun/' + id), piece = (k: string) => { if (!has.includes(k)) return null; const m = this.g.bank.piece('gun/' + id, k); m.parent = this.hold; return m; }; this.mesh = piece('body'); this.slide = piece('slide'); this.mag = piece('mag'); const f = FIT[id], on = this.held?.parts ?? [], add = (k: string, x: number, y: number) => { const m = this.g.bank.piece('gun/' + k, 'body'); m.parent = this.hold; m.position.set(-x, 0, y); this.extra.push(m); }; if (!on.includes('scope')) this.sight = piece('sight'); if (f) { if (on.includes('suppressor')) add('suppressor', f.muzzle[0] - 0.006, f.muzzle[1]); if (f.top && on.includes('reflex')) add('reflex', f.top[0], f.top[1]); if (f.top && on.includes('scope')) add('scope', f.top[0], f.top[1]); if (f.under && on.includes('foregrip')) add('foregrip', f.under[0], f.under[1]); } }
    const f = FIT[id]; this.sinceShot = 9; c.stance = f?.left ? { right: [-0.15, 0.0, 0.3], left: [0, 0, 0] } : null; c.upper('');
  }
  /** Moves the slide, bolt or pump, the magazine and both hands. */
  private work(dt: number) {
    const c = this.g.player.char, f = FIT[this.current]; this.sinceShot += dt; for (const d of [...this.debris]) { d.t -= dt; if (d.t <= 0) { this.g.bank.release(d.m); this.debris.splice(this.debris.indexOf(d), 1); continue; } if (d.rest) continue; d.v.y -= 13 * dt; const p = d.m.position; p.x += d.v.x * dt; p.y += d.v.y * dt; p.z += d.v.z * dt; d.m.rotation.x += d.w * dt; d.m.rotation.z += d.w * 0.7 * dt; if (p.y < d.floor) { p.y = d.floor; if (Math.abs(d.v.y) < 1.2) { d.rest = true; d.m.rotation.set(Math.PI / 2, d.m.rotation.y, 0); } d.v.x *= 0.5; d.v.z *= 0.5; d.v.y *= -0.32; d.w *= 0.5; } }
    this.lob = Math.max(0, this.lob - dt); if (!f) { if (this.def.thrown) this.mesh?.setEnabled(this.mesh.isEnabled() && (this.held?.mag ?? 0) > 0); return; } const q = (this.sinceShot - f.wait) / f.time, open = this.held?.mag === 0 && this.current === 'pistol' && this.loadT <= 0 ? 1 : q > 0 && q < 1 ? Math.sin(q * Math.PI) : 0, back = open * f.travel; if (this.slide) this.slide.position.x = back;
    if (f.wait && this.pending && q > 0.4) { this.pending = false; this.g.audio.reload(); if (f.shell) this.eject(f.shell); }
    const r = this.loadT > 0 ? 1 - this.loadT / this.loadLen : 1; if (this.mag) { this.mag.setEnabled(!!this.mesh?.isEnabled() && (r < 0.2 || r > 0.62) && (this.current !== 'tranq' || (this.held?.mag ?? 0) > 0)); if (r >= 0.2 && r < 1 && !this.dropped) { this.dropped = true; if (this.current !== 'tranq') this.throwOff('mag', 0.4); } if (r >= 1) this.dropped = false; }
    if (c.stance?.left && f.left) { const k = this.sinceShot < 0.18 ? 1 - this.sinceShot / 0.18 : 0; c.stance.right = [-0.11, -0.01 + k * 0.012, 0.2 - k * 0.045]; c.stance.left = [-(0.1 + f.left[0] - (this.current === 'shotgun' ? back : 0) - 0.1), -0.02, 0.02 + f.left[1] - 0.05]; }
    /* through your own eyes the weapon is held up in front of you, and comes to the middle when aiming */ if (this.g.camera.eyes) { const s = (c.stance ??= { right: [0, 0, 0], left: null }), S = c.root.scaling.x, k = this.sinceShot < 0.18 ? 1 - this.sinceShot / 0.18 : 0, two = !!f.left; this.raise += ((this.aiming ? 1 : 0) - this.raise) * Math.min(1, dt * 14); const h = this.raise, sway = Math.sin(this.g.time * 1.3) * 0.003 * (1 - h) + Math.sin(this.g.time * 9) * 0.004 * Math.min(1, this.g.player.speed / 4) * (1 - h); s.eye = [0, (this.g.player.eyeLevel - c.heels - (this.g.player.crouch ? 0.6 : 0)) / S, 0.12]; s.right = [two ? -0.12 + h * 0.113 : -0.14 + h * 0.166, (two ? -0.155 + h * 0.063 : -0.15 + h * 0.09) + sway + k * 0.012, (two ? 0.26 : 0.4 + h * 0.06) - k * 0.05]; if (!two) s.left = null; c.stanceK += ((this.loadT > 0 ? 0.35 : 1) - c.stanceK) * Math.min(1, dt * 12); return; } if (c.stance?.eye) { c.stance.eye = undefined; if (!f.left) c.stance = null; }
    c.stanceK += ((this.loadT > 0 && f.left ? 0.0 : f.left ? 1 : 0) - c.stanceK) * Math.min(1, dt * 12);
  }
  /** A point on the weapon in the world: forward, right, up. */
  private spot(f: number, r: number, u: number): V3 { const h = this.hold!; h.computeWorldMatrix(true); const p = Vector3.TransformCoordinates(new Vector3(-f, r, u), h.getWorldMatrix()); return { x: p.x, y: p.y, z: p.z }; }
  private loose(m: InstancedMesh, at: V3, v: V3, t: number) { if (this.debris.length > 15) { const o = this.debris.shift()!; this.g.bank.release(o.m); } m.parent = null; m.rotationQuaternion = null; m.position.set(at.x, at.y, at.z); m.rotation.set(0, this.g.player.yaw + Math.PI / 2, 0); this.debris.push({ m, v, t, w: 9 + Math.random() * 14, floor: this.g.groundY(this.g.player.pos) + 0.012, rest: false }); }
  private eject(kind: 'shell' | 'cartridge') { const p = FIT[this.current]!.port, y = this.g.player.yaw, s = 1.5 + Math.random() * 0.8; this.loose(this.g.bank.piece('gun/' + kind, 'body'), this.spot(p[1], p[0] + 0.01, p[2]), { x: -Math.cos(y) * s, y: 1.6 + Math.random() * 0.8, z: Math.sin(y) * s }, 5); }
  private throwOff(part: string, down: number) { this.loose(this.g.bank.piece('gun/' + this.current, part), this.spot(0, 0, 0), { x: 0, y: -down, z: 0 }, 7); }
  private dir(yaw: number, pitch: number): V3 { const c = Math.cos(pitch); return { x: Math.sin(yaw) * c, y: -Math.sin(pitch), z: Math.cos(yaw) * c }; }
  private targets() { const l: Target[] = []; for (const s of this.sources) l.push(...s()); return l; }

  update(dt: number) {
    const g = this.g, i = g.input, pl = g.player, a = i.axes; this.cd -= dt; this.heat = Math.max(0, this.heat - dt * 1.6); this.fly(dt); this.settle(dt); this.hitT = Math.max(0, this.hitT - dt); for (const t of this.tracers) if (t.t > 0 && (t.t -= dt) <= 0) t.m.setEnabled(false);
    const able = !pl.vehicle && !pl.dead && !pl.swimming && !pl.chute && pl.stun <= 0 && !g.races.active; if (this.owner !== pl.char) this.dress(); const seen = able && pl.char.root.isEnabled() && !this.scoped; for (const m of [this.mesh, this.slide, this.mag, this.sight, ...this.extra]) m?.setEnabled(seen); this.work(dt);
    this.since += dt; this.buffer -= dt; this.heatT -= dt; this.guardT += dt; if (able && i.pick != null && ORDER[i.pick] && !g.life.timing && g.inside?.room.id !== 'jail') this.draw(ORDER[i.pick]);
    if (!able || g.life.timing || g.inside?.room.id === 'jail') { this.blow = null; this.aiming = this.blocking = false; pl.aim = null; pl.crouch = false; pl.char.upper(''); this.wasFire = a.fire; if (this.loadT > 0) this.loadT = 0; return; }
    if (i.hit('weapon')) { if (i.touching) g.arsenal.show(); else this.next(); } if (i.hit('crouch')) pl.crouch = !pl.crouch; if (i.hit('dodge')) { this.blow = null; if (!(a.y < -0.3 && Math.abs(a.x) < 0.5 && pl.backflip(g.camera.yaw))) pl.dodge(g.camera.yaw, a); }
    if (i.touching && a.aim && this.def.gun) this.assist(dt);
    const w = this.def, h = this.held, press = (a.fire && !this.wasFire) || i.hit('attack'); this.wasFire = a.fire; this.aiming = w.gun && a.aim && !pl.rolling; this.look(dt); const was = this.blocking; this.blocking = !w.gun && a.aim && !pl.rolling && !this.blow; if (this.blocking && !was) this.guardT = 0; if (this.aiming || this.blocking) this.heatT = Math.max(this.heatT, 4); pl.aim = this.blow ? this.blow.yaw : this.aiming || (w.gun && a.fire && !pl.rolling) ? g.camera.yaw : this.blocking ? g.camera.yaw : null; pl.char.pitch += ((this.aiming || a.fire || (g.camera.eyes && w.gun) ? -g.camera.pitch : w.gun && this.loadT <= 0 ? -0.38 : 0) - pl.char.pitch) * Math.min(1, dt * 14);
    this.strike(dt); if (i.hit('kick')) { this.buffer = 0.3; this.wantKick = true; } else if (press && !w.gun) { this.buffer = 0.3; this.wantKick = false; } if (this.buffer > 0 && this.cd <= 0 && !pl.rolling && this.loadT <= 0) { this.buffer = 0; this.swing(this.wantKick); }
    if (this.blow && w.gun) pl.char.upper(''); else if (w.gun && h) {
      if (this.loadT > 0 && (this.loadT -= dt) <= 0) { reload(w.id, h); g.audio.reload(); } else if (w.single && this.loadT > 0) { /* shells go in one by one, and firing stops it */ const due = Math.floor((this.loadLen - this.loadT - 0.35) / 0.36), put = this.shells; if (due > put) { this.shells = due; reload(w.id, h, 1); g.audio.reload(); } if (press && h.mag > 0) { this.loadT = 0; this.cd = Math.max(this.cd, 0.12); } } if (i.hit('flip') && this.loadT <= 0 && h.mag < w.mag) this.startReload();
      if ((w.auto ? a.fire : press) && this.cd <= 0 && this.loadT <= 0 && !pl.rolling) { if (h.mag > 0) this.shoot(); else if (h.ammo > 0) this.startReload(); else if (press) { g.audio.click(); g.toast(w.thrown ? `No more ${w.name} charges. Harbour Arms sells them.`.replace('Sea fog charges', 'Sea fog') : 'Out of ammo. Buy more at Harbour Arms.', 'bad'); } }
      if (w.thrown) pl.char.upper(this.lob > 0 ? 'attack' : this.aiming ? 'aim' : '', 1.6, this.lob <= 0); else if (this.loadT > 0) pl.char.upper('reload', pl.char.rigData.length('reload') / this.loadLen, false); else if (this.aiming || a.fire || this.cd > 0 || g.life.hold || g.camera.eyes) pl.char.upper('aim'); else /* a pistol hangs at the side, where it can be seen from behind */ pl.char.upper(w.id === 'pistol' || w.id === 'shrike' ? '' : 'pistol');
      if (this.aiming) { this.threat -= dt; if (this.threat <= 0) { this.threat = 0.5; g.peds.threaten(pl.pos, g.camera.yaw); } }
    } else {
      if (this.blow) pl.char.upper(''); else if (this.blocking) pl.char.upper('guard', 1.6, false); else if (w.range > 2 && !w.gun) pl.char.upper('armed'); else pl.char.upper('');
    }
  }
  /** Thumbs are less exact than a mouse: while aiming, the view eases onto somebody already close to the crosshair. */
  private assist(dt: number) { const c = this.g.camera, e = c.eye; let best = 0.13, dy = 0, dp = 0; for (const t of this.targets()) { const d = dist2(t.x, t.z, e.x, e.z); if (d < 3 || d > 60) continue; const y = wrapAngle(Math.atan2(t.x - e.x, t.z - e.z) - c.yaw), p = Math.atan2(e.y - (t.y + (t.tall ?? 1.8) * 0.62), d) - c.pitch, off = Math.hypot(y, p); if (off < best) { best = off; dy = y; dp = p; } } const k = Math.min(1, dt * 5); c.yaw = wrapAngle(c.yaw + dy * k); c.pitch += dp * k; }
  private startReload() { const h = this.held; if (!h || !h.ammo) return; this.loadT = this.loadLen = loadTime(this.def, h); this.shells = 0; this.burst = 0; this.g.player.char.upper(''); }
  /** Takes out a weapon, or says where to get one. */
  draw(id: WeaponId) { const g = this.g, w = WEAPONS[id]; if (this.has(id)) { this.equip(id); this.heatT = Math.max(this.heatT, 7); } else g.toast(`${w.name}: buy it at Harbour Arms for $${w.price.toLocaleString('en-US')}`, 'info'); }
  /** The best thing to point at somebody, for a hold-up. False when there is nothing. */
  arm() { if (this.current !== 'fists') return true; const id = (['pistol', 'shrike', 'sandpiper', 'shotgun', 'rifle', 'kestrel', 'cassowary', 'albatross', 'machete', 'bat'] as WeaponId[]).find((q) => this.has(q)); if (!id) return false; this.equip(id); return true; }
  /** Keeps the fight going: called when somebody attacks the player. */
  alarm(s = 6) { this.heatT = Math.max(this.heatT, s); }
  /** Whether the keys for fighting are worth showing. */
  get fighting() { return this.heatT > 0 || this.current !== 'fists'; }
  /** Finds who a blow is meant for: near, and close to where the player looks or walks. */
  private foe(reach: number, wide: number): Target | null { const g = this.g, pl = g.player, p = pl.pos, a = g.input.axes, look = Math.hypot(a.x, a.y) > 0.3 ? Math.atan2(-a.x, a.y) + g.camera.yaw : g.camera.yaw; let best: Target | null = null, bs = 1e9; for (const t of this.targets()) { const d = dist2(t.x, t.z, p.x, p.z) - (t.wide ?? 0.36) + 0.36; if (d > reach || Math.abs(t.y - p.y) > 1.6) continue; const to = Math.atan2(t.x - p.x, t.z - p.z), off = Math.min(Math.abs(wrapAngle(to - look)), Math.abs(wrapAngle(to - pl.yaw))); if (off > wide) continue; const s = d + off * 1.4; if (s < bs) { bs = s; best = t; } } return best; }
  private swing(kick: boolean) {
    const g = this.g, pl = g.player, p = pl.pos; if (this.since > COMBO_GAP) this.step = 0; const id = choose(kick, this.current, this.step, pl.speed > 4.6), m = MOVES[id], who = this.foe(m.reach + 1.7, 1.25), at = m.at / m.rate; if (!kick && this.current === 'fists') this.step++; else if (kick) this.step = 0; this.since = 0; this.cd = m.next; this.heatT = Math.max(this.heatT, 6);
    const yaw = who ? Math.atan2(who.x - p.x, who.z - p.z) : g.input.touching ? pl.yaw : g.camera.yaw, d = who ? dist2(who.x, who.z, p.x, p.z) - (who.wide ?? 0.36) + 0.36 : 0, gap = m.limb.startsWith('Foot') ? 1.25 : id === 'bat' || id === 'machete' ? 1.35 : 0.98, v = who ? Math.max(-1.5, Math.min(8, (d - gap) / at)) : 1.6; pl.lunge(Math.sin(yaw) * v, Math.cos(yaw) * v, at); pl.planted = m.next; pl.crouch = false; pl.char.upper(''); pl.char.act(m.clip, m.rate); this.blow = { m, t: 0, at, done: false, who, yaw }; g.audio.whoosh(m.heavy);
  }
  /** Follows a blow through: the trail behind it, the moment it lands, and the end of it. */
  private strike(dt: number) {
    const b = this.blow, g = this.g, pl = g.player; if (!b) return; if (pl.rolling || pl.stun > 0) { this.blow = null; return; } b.t += dt; const m = b.m; if (b.t > b.at - 0.13 && b.t < b.at + 0.12) { if (m.limb) { const n = (this.limbs[m.limb] ??= pl.char.grip(m.limb)), q = n.getAbsolutePosition(), up = m.limb.startsWith('Foot') ? 0.16 : 0.09; g.fx.swipe({ x: q.x, y: q.y - up, z: q.z }, { x: q.x, y: q.y + up, z: q.z }); } else g.fx.swipe(this.spot(0.16, 0, 0.02), this.spot(this.current === 'bat' ? 0.72 : 0.56, 0, 0.02)); }
    if (!b.done && b.t >= b.at) { b.done = true; this.land(b); } if (b.t > Math.max(m.next, b.at + 0.12)) this.blow = null;
  }
  private land(b: { m: MoveDef; yaw: number; who: Target | null }) {
    const g = this.g, pl = g.player, p = pl.pos, m = b.m, sx = Math.sin(b.yaw), sz = Math.cos(b.yaw), base = m.limb.startsWith('Foot') ? m.dmg : this.def.gun ? 16 : this.def.dmg * m.dmg, dmg = base * g.life.power('strength'); let best: Target | null = null, bd = m.reach; for (const t of this.targets()) { const d = dist2(t.x, t.z, p.x, p.z) - (t.wide ?? 0.36) + 0.36; if (d < bd && Math.abs(t.y - p.y) < 1.6 && Math.abs(wrapAngle(Math.atan2(t.x - p.x, t.z - p.z) - b.yaw)) < 0.95) { bd = d; best = t; } }
    if (!best) return; const o = best.hurt(dmg, { x: sx * m.push, y: 0, z: sz * m.push }, 'melee', false, m), at = { x: best.x - sx * 0.2, y: best.y + (m.high ? 1.52 : 1.08) * Math.min(1.3, (best.tall ?? 1.8) / 1.8), z: best.z - sz * 0.2 };
    if (o === 'block') { g.audio.block(best, !m.limb); g.fx.sparks(at, m.limb ? 4 : 14); g.camera.kick(0.12); this.freeze = 0.03; pl.jolt(-sx * 1.6, -sz * 1.6); return; }
    this.hitT = 0.15; g.audio.hit(best, m.heavy ? 1 : 0.35); g.fx.impact(at, m.heavy); g.camera.kick(m.heavy ? 0.42 : 0.24); this.freeze = m.heavy ? 0.085 : 0.05; if (o === 'down' || o === 'ko') { g.camera.punch(0.09); if (o === 'ko' && this.last()) { this.slowT = 0.55; this.orbit = Math.random() < 0.5 ? -1 : 1; } }
  }
  /** True when nobody is left who wants to fight. */
  private last() { const g = this.g; return !g.life.gangs.list.some((t) => t.mad && !t.down) && !g.peds.list.some((p) => p.mode === 'fight' && !p.down) && !g.police.wanted.stars; }
  /** How fast time runs: it stops for a moment when a blow lands, and slows for the one that ends a fight, then snaps back. */
  ramp(raw: number): number {
    if (this.g.inside && this.g.life.timing) return 1; if (this.freeze > 0) { this.freeze -= raw; return 0.04; } const on = this.slowT > 0 && this.g.settings.action && !this.g.settings.steady; if (this.slowT > 0) { this.slowT -= raw; if (on) { if (!this.g.camera.eyes && !this.g.settings.steady) this.g.camera.yaw += raw * 0.9 * this.orbit; if (this.slowT <= 0) this.g.camera.punch(0.12); } }
    this.slow += ((on ? 0.28 : 1) - this.slow) * Math.min(1, raw * (on ? 30 : 16)); if (!on && this.slow > 0.985) this.slow = 1; return this.slow;
  }
  /** Lets attackers take turns, so a crowd does not land every blow at once. */
  turn() { if (this.g.time - this.lastFoe < 0.55) return false; this.lastFoe = this.g.time; return true; }
  /** Somebody's blow reaches the player. A guard raised just in time throws them off balance: that returns 'parry'. */
  struck(from: { x: number; z: number }, dmg: number, heavy: boolean): 'miss' | 'block' | 'parry' | 'hit' {
    const g = this.g, pl = g.player, p = pl.pos, dx = p.x - from.x, dz = p.z - from.z, L = Math.hypot(dx, dz) || 1, x = dx / L, z = dz / L; this.alarm(); if (pl.dead || pl.rolling) { g.audio.whoosh(heavy); return 'miss'; } const c = Math.cos(pl.yaw), s = Math.sin(pl.yaw), lx = x * c - z * s, lz = x * s + z * c, at = { x: p.x - x * 0.3, y: p.y + 1.4, z: p.z - z * 0.3 };
    if (this.blocking && lz < 0.2) { const quick = this.guardT < 0.28; g.hurt(quick ? 0 : dmg, true, true); g.audio.block(p, quick); g.fx.sparks(at, quick ? 16 : 4); pl.char.flinch(lx, lz, 0.3, false); pl.jolt(x * (quick ? 0.5 : 2), z * (quick ? 0.5 : 2)); g.camera.kick(0.14); this.freeze = quick ? 0.08 : 0.02; return quick ? 'parry' : 'block'; }
    g.hurt(dmg, true, true); g.audio.hit(p, heavy ? 0.9 : 0.4, false); g.fx.impact(at, heavy); pl.char.flinch(lx, lz, heavy ? 1.2 : 0.8, true); if (!pl.dead) { if (!this.blow || heavy) { this.blow = null; this.cd = Math.max(this.cd, heavy ? 0.45 : 0.2); pl.char.act('hithead', heavy ? 0.9 : 1.4); } pl.jolt(x * (heavy ? 5 : 2.4), z * (heavy ? 5 : 2.4)); } g.camera.kick(heavy ? 0.5 : 0.3); this.freeze = heavy ? 0.06 : 0.03; return 'hit';
  }
  /** Position of the barrel's end. */
  private muzzle(): V3 { const pl = this.g.player, s = Math.sin(pl.yaw), c = Math.cos(pl.yaw), y = pl.pos.y + (pl.crouch ? 0.95 : 1.42); return { x: pl.pos.x + s * 0.75 - c * 0.12, y, z: pl.pos.z + c * 0.75 + s * 0.12 }; }
  private shells = 0;
  /** Lets the view fall back after a burst, unless the player has already pulled it down. */
  private settle(dt: number) {
    const c = this.g.camera, i = this.g.input, w = this.def; if (i.lookY > 0) this.up = Math.max(0, this.up - i.lookY); if (i.lookX * this.across < 0) this.across = Math.abs(i.lookX) > Math.abs(this.across) ? 0 : this.across + i.lookX;
    if (this.sinceShot > w.gap + 0.05) { const k = Math.min(1, dt * 7), u = this.up * k, s = this.across * k; c.pitch += u; c.yaw = wrapAngle(c.yaw + s); this.up -= u; this.across -= s; } if (this.sinceShot > w.gap + 0.26) this.burst = 0;
    const strict = this.aiming ? 1 : w.hip ?? 2.4; this.bloom = w.gun && !w.thrown ? spreadOf(w, { speed: this.g.player.speed * (this.current === 'sandpiper' ? 0.45 : 1), crouch: this.g.player.crouch, heat: this.heat }) * strict * this.g.life.power('shooting') : 0;
  }
  /** Raising a scope to the eye: the view moves behind the glass but keeps pointing at the same thing. It drifts with the player's breath. */
  private look(dt: number) {
    const g = this.g, w = this.def, c = g.camera, pl = g.player, was = this.scoped; this.glass = this.aiming && w.zoom && this.loadT <= 0 && !this.blow ? this.glass + dt : 0; const z = this.scoped; c.scope = z || 1;
    if (z && !was && !c.eyes) { const d = this.dir(c.yaw, c.pitch), e = c.eye, s = Math.max(0.5, c.gap - 0.2), o = { x: e.x + d.x * s, y: e.y + d.y * s, z: e.z + d.z * s }; let far = g.phys.hit(o, d, w.range, GROUPS.hitSolid)?.t ?? w.range; for (const t of this.targets()) { const q = hitPerson(o, d, t, t.tall, t.wide); if (q && q.t < far) far = q.t; } if (far > 1.5) { const x = o.x + d.x * far - pl.pos.x, y = o.y + d.y * far - (pl.pos.y + pl.eyeLevel - (pl.crouch ? 0.6 : 0)), v = o.z + d.z * far - pl.pos.z; c.yaw = Math.atan2(x, v); c.pitch = -Math.atan2(y, Math.hypot(x, v)); } g.audio.click(); }
    const i = g.input; if (!z) { this.breath = Math.min(1, this.breath + dt * 0.4); return; } i.lookX *= 1.25 / z; i.lookY *= 1.25 / z; const hold = i.axes.sprint && this.breath > 0; this.breath = Math.max(0, Math.min(1, this.breath + dt * (hold ? -0.28 : i.axes.sprint ? 0 : 0.3))); const k = (g.settings.steady ? 0.3 : 1) * (hold ? 0.06 : pl.crouch ? 0.45 : 1) * (1 + pl.speed), a = this.swayT; this.swayT += dt; const f = (t: number) => [Math.sin(t * 0.9) + Math.sin(t * 2.1) * 0.35, Math.sin(t * 1.25 + 1) + Math.sin(t * 2.7) * 0.3], p = f(a), q = f(this.swayT); c.yaw += (q[0] - p[0]) * 0.0042 * k; c.pitch += (q[1] - p[1]) * 0.0036 * k;
  }
  /** Half the angle of the view, for drawing the crosshair to scale. */
  get lens() { return (this.g.camera.cam.fov || EYES_FOV) / 2; }
  /** Sends a charge or a canister on its way. */
  private toss() {
    const g = this.g, pl = g.player, w = this.def, d = this.dir(g.camera.yaw, g.camera.pitch - 0.16), h = this.held!; h.mag--; this.cd = w.gap; this.lob = 0.35; const s = Math.sin(pl.yaw), c = Math.cos(pl.yaw), m = g.bank.piece('gun/' + w.id, 'body'), p = { x: pl.pos.x + s * 0.4 - c * 0.2, y: pl.pos.y + (pl.crouch ? 1 : 1.55), z: pl.pos.z + c * 0.4 + s * 0.2 }, v = this.aiming ? 19 : 14; m.parent = null; g.audio.whoosh(false); this.flying.push({ m, id: w.id, p, v: { x: d.x * v, y: d.y * v + 1.5, z: d.z * v }, t: w.id === 'seafog' ? 1.4 : 2.1, rest: false, puff: 0 }); if (h.ammo > 0) this.startReload();
  }
  /** Moves thrown things, sets them off, and keeps the smoke going. */
  private fly(dt: number) {
    const g = this.g; for (const f of [...this.flying]) {
      f.t -= dt; if (!f.rest) { f.v.y -= 14 * dt; const L = Math.hypot(f.v.x, f.v.y, f.v.z), n = { x: f.v.x / L, y: f.v.y / L, z: f.v.z / L }, h = L > 0.01 ? g.phys.hit(f.p, n, L * dt + 0.06, GROUPS.hitSolid) : null; if (h) { const k = f.v.x * h.n.x + f.v.y * h.n.y + f.v.z * h.n.z, at = Math.max(0, h.t - 0.06); f.p.x += n.x * at; f.p.y += n.y * at; f.p.z += n.z * at; f.v.x = (f.v.x - 1.45 * k * h.n.x) * 0.72; f.v.y = (f.v.y - 1.45 * k * h.n.y) * 0.72; f.v.z = (f.v.z - 1.45 * k * h.n.z) * 0.72; if (Math.abs(k) > 2) g.audio.thud(f.p, 2); if (h.n.y > 0.6 && Math.hypot(f.v.x, f.v.y, f.v.z) < 0.9) f.rest = true; } else { f.p.x += f.v.x * dt; f.p.y += f.v.y * dt; f.p.z += f.v.z * dt; } f.m.rotation.x += dt * 9; f.m.rotation.z += dt * 5; }
      f.m.rotationQuaternion ??= null; f.m.position.set(f.p.x, f.p.y, f.p.z); if (f.t > 0 && f.p.y > -30) continue; this.flying.splice(this.flying.indexOf(f), 1); g.bank.release(f.m); if (f.id === 'seafog') { this.clouds.push({ ...f.p, t: 14, puff: 0 }); g.audio.whoosh(true); } else this.burstAt(f.p);
    }
    for (const c of [...this.clouds]) { c.t -= dt; c.puff -= dt; if (c.t <= 0) { this.clouds.splice(this.clouds.indexOf(c), 1); continue; } if (c.puff <= 0) { c.puff = 0.12; g.fx.fog({ x: c.x, y: c.y + 0.4, z: c.z }, c.t > 12.5 ? 14 : 4); } }
  }
  private burstAt(p: V3) {
    const g = this.g, w = WEAPONS.thunderclap, open = (x: number, y: number, z: number) => { const d = { x: x - p.x, y: y - p.y - 0.3, z: z - p.z }, L = Math.hypot(d.x, d.y, d.z); return L < 1 || !g.phys.hit({ x: p.x, y: p.y + 0.3, z: p.z }, { x: d.x / L, y: d.y / L, z: d.z / L }, L - 0.5, GROUPS.hitSolid); }; g.fx.explosion({ x: p.x, y: p.y + 0.5, z: p.z }); g.audio.boom(p); const pl = g.player.pos, near = Math.hypot(pl.x - p.x, pl.y - p.y, pl.z - p.z); g.camera.kick(Math.max(0, 0.7 - near * 0.02)); g.peds.scare(p.x, p.z, w.loud); g.bus.emit('crime', { type: 'shots', at: p });
    for (const t of this.targets()) { const d = Math.hypot(t.x - p.x, t.y + 0.9 - p.y, t.z - p.z), n = blast(w, d); if (n > 0 && open(t.x, t.y + 1, t.z)) { const L = Math.hypot(t.x - p.x, t.z - p.z) || 1; t.hurt(n, { x: ((t.x - p.x) / L) * 7, y: 3, z: ((t.z - p.z) / L) * 7 }, 'shot', false); this.hitT = 0.2; } }
    for (const v of g.fleet.list) { const n = blast(w, Math.max(0, Math.hypot(v.pos.x - p.x, v.pos.y - p.y, v.pos.z - p.z) - v.radius * 0.6)); if (n > 0) { v.damage(n * 0.8); v.lastHit = g.time; if (v.phys.body.isDynamic()) v.phys.body.applyImpulse({ x: 0, y: v.phys.body.mass() * n * 0.02, z: 0 }, true); } }
    const mine = blast(w, near); if (mine > 0 && !g.player.vehicle && open(pl.x, pl.y + 1, pl.z)) g.hurt(mine * 0.6);
  }
  private shoot() {
    if (this.def.thrown) return this.toss();
    const g = this.g, pl = g.player, w = this.def, cam = g.camera; this.held!.mag--; this.cd = w.gap; const out = this.bloom; this.heat = Math.min(1, this.heat + w.kick * 9);
    // Find what the crosshair points at, starting beside the player so nothing behind them is hit.
    const look = this.dir(cam.yaw, cam.pitch), e = cam.eye, skip = Math.max(0.5, cam.gap - 0.2), o = { x: e.x + look.x * skip, y: e.y + look.y * skip, z: e.z + look.z * skip }, people = this.targets(), wall = g.phys.hit(o, look, w.range, GROUPS.hitSolid); let far = wall?.t ?? w.range; for (const t of people) { const q = hitPerson(o, look, t, t.tall, t.wide); if (q && q.t < far) far = q.t; }
    const m = this.muzzle(), at = { x: o.x + look.x * far, y: o.y + look.y * far, z: o.z + look.z * far }, L = Math.hypot(at.x - m.x, at.y - m.y, at.z - m.z) || 1, base = L < 1.2 ? look : { x: (at.x - m.x) / L, y: (at.y - m.y) / L, z: (at.z - m.z) / L };
    const fall = L > 100 ? drop(w, L) : 0; if (fall) { base.y -= fall / L; } const fit = FIT[w.id]!, tip = this.scoped ? { x: m.x, y: m.y - 0.1, z: m.z } : this.spot(fit.muzzle[0] + (w.silent ? 0.145 : 0), 0, fit.muzzle[1]); this.sinceShot = 0; this.pending = true; this.heatT = Math.max(this.heatT, 6); if (!fit.wait && fit.shell) this.eject(fit.shell);
    for (let k = 0; k < w.pellets; k++) {
      const j = () => (Math.random() + Math.random() - 1) * out, d = { x: base.x + j(), y: base.y + j(), z: base.z + j() }, n = Math.hypot(d.x, d.y, d.z); d.x /= n; d.y /= n; d.z /= n; const hit = g.phys.hit(m, d, w.range, GROUPS.hitSolid); let t = hit?.t ?? w.range, who: Target | null = null, high = 0; for (const p of people) { const q = hitPerson(m, d, p, p.tall, p.wide); if (q && q.t < t) { t = q.t; who = p; high = q.h; } }
      const end = { x: m.x + d.x * t, y: m.y + d.y * t, z: m.z + d.z * t }, dmg = w.dmg * falloff(w, t); if (k < 3 && w.dmg) this.trace(tip, end);
      if (who) { const part = high / (who.tall ?? 1.8), head = part > 0.85; this.hitT = 0.2; who.hurt(dmg * zone(w, part), { x: d.x * 2.5, y: 0, z: d.z * 2.5 }, w.id === 'tranq' ? 'sleep' : 'shot', head); }
      else if (hit) { if (hit.body?.isDynamic()) { if (k < 4) g.fx.sparks(end, 5); } else if (w.dmg) { g.fx.hole(end, hit.n, w.id === 'shotgun' ? 0.035 : 0.05); if (k < 4) g.fx.dust(end, hit.n); } const v = hit.body && g.fleet.list.find((q) => q.phys.body.handle === hit.body!.handle); if (v && w.dmg) { v.damage(dmg * 0.55); v.lastHit = g.time; g.bus.emit('crime', { type: v.driver === 'police' ? 'policeCar' : 'hitCar', at: v.pos }); this.hitT = 0.12; } }
    }
    if (w.dmg && !w.silent) g.fx.flash(tip); else g.fx.smoke(tip, 0.1, 1); g.audio.shot(m, w.silent ? 'silent' : w.id); cam.kick(Math.min(0.32, w.kick * 5)); const r = recoil(w, this.burst++), hold = pl.crouch ? 0.8 : 1; cam.pitch -= r.up * hold; cam.yaw = wrapAngle(cam.yaw - r.side * hold); this.up += r.up * hold * 0.85; this.across += r.side * hold * 0.85; if (w.loud > 20) { g.peds.scare(m.x, m.z, w.loud); g.bus.emit('crime', { type: 'shots', at: m }); }
  }
  /** Thin bright line that shows where a shot went. */
  private trace(a: V3, b: V3) {
    const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (L < 3) return; let t = this.tracers.find((q) => q.t <= 0); if (!t) { if (this.tracers.length > 11) return; const m = this.g.bank.instance('tracer', (q) => q.box(0, 0, 0.5, 0.012, 0.012, 0.5, [255, 238, 190])); t = { m, t: 0 }; this.tracers.push(t); }
    t.t = 0.05; t.m.setEnabled(true); t.m.position.set(a.x, a.y, a.z); t.m.scaling.set(1, 1, L); t.m.rotationQuaternion = null; t.m.rotation.set(-Math.asin((b.y - a.y) / L), Math.atan2(b.x - a.x, b.z - a.z), 0);
  }
  /** Someone shoots at the player. Walls and parked cars stop the shot, so cover works. Returns false without a clear line. */
  incoming(from: V3, dmg: number, stars: number): boolean {
    const g = this.g, pl = g.player, v = pl.vehicle, f = v ? v.pos : pl.pos, to = { x: f.x, y: f.y + (v ? 0.8 : pl.crouch ? 0.75 : 1.25), z: f.z }, d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z), dir = { x: (to.x - from.x) / d, y: (to.y - from.y) / d, z: (to.z - from.z) / d }, h = g.phys.hit(from, dir, d - 0.4, GROUPS.hitSolid); if (this.clouds.some((c) => through(from, to, { x: c.x, y: c.y + 1.4, z: c.z }, Math.min(4, (14 - c.t) * 3)))) return false; if (h && !(v && h.body?.handle === v.phys.body.handle)) return false;
    const on = Math.random() < hitChance(d, v ? Math.abs(v.speed) * 0.4 : pl.speed, pl.crouch, stars), miss = on ? 0 : 0.8, end = { x: to.x + (Math.random() - 0.5) * miss * 2, y: to.y + Math.random() * miss, z: to.z + (Math.random() - 0.5) * miss * 2 }; this.trace(from, end); g.fx.flash(from); g.audio.shot(from, 'pistol'); this.alarm(); if (on) { if (!v) { const c = Math.cos(pl.yaw), q = Math.sin(pl.yaw); pl.char.flinch(dir.x * c - dir.z * q, dir.x * q + dir.z * c, 0.7, false); } if (v) { v.damage(dmg * 0.7); g.fx.sparks(end, 5); if (v.openTop) g.hurt(dmg * 0.6, true); } else g.hurt(dmg, true); } return true;
  }
  /** Reduces a hit for armour, blocking and dodging. */
  soften(n: number, melee: boolean) { const pl = this.g.player, d = this.g.state.d; if (pl.rolling) return 0; if (melee && this.blocking) n *= GUARDED; const r = absorb(d.armour, n); d.armour = r.armour; return r.dmg; }
}
