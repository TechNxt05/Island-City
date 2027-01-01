import { isMade } from '../game/recipe';
import { RAPIER, GROUPS, type Physics } from '../physics/physics';
import type { Cast, Character } from './character';
import type { Vehicle } from './vehicle';
import { lean, spin, type Frame } from '../sea/frame';
import { EFFORT, sidestep, type Bulk } from './solid';
import { clamp, damp, lerp, smooth, wrapAngle, yawQuat, type V3 } from '../core/math';

const R = 0.34, HH = 0.54, TALL = (R + HH) * 2;
export interface Move { x: number; y: number; camYaw: number; sprint: boolean; jump: boolean; up: number }

export class Player {
  body: RAPIER.RigidBody; col: RAPIER.Collider; private ctl: RAPIER.KinematicCharacterController; char: Character;
  /** Feet position. */
  pos: V3; private prev: V3; yaw = 0; vel: V3 = { x: 0, y: 0, z: 0 }; grounded = false; swimming = false; health = 100; stamina = 1; air = 1; vehicle: Vehicle | null = null; dead = false; stun = 0; chute = false; crouch = false; dance = false; /** Stamina used while running, lower with training. */ fit = 1; /** Direction faced while aiming or blocking, or null. */ aim: number | null = null; /** Direction to keep facing while moving any way, in first person. */ face: number | null = null; private roll = 0; private rollYaw = 0; private fallFrom = 0; private jumpBuf = 0; private coyote = 0; skin: string;
  /** Height of whatever is underfoot at a place. */ floor: ((x: number, z: number) => number) | null = null;
  onFall: ((speed: number) => void) | null = null; onSplash: (() => void) | null = null;
  constructor(phys: Physics, private cast: Cast, pos: V3, skin: string) {
    this.pos = { ...pos }; this.prev = { ...pos }; const w = phys.world; this.skin = skin;
    this.body = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(pos.x, pos.y + TALL / 2, pos.z)); this.col = w.createCollider(RAPIER.ColliderDesc.capsule(HH, R).setCollisionGroups(GROUPS.player), this.body);
    this.ctl = w.createCharacterController(0.03); this.ctl.enableAutostep(0.45, 0.2, true); this.ctl.enableSnapToGround(0.4); this.ctl.setMaxSlopeClimbAngle(0.95); this.ctl.setMinSlopeSlideAngle(1.05); this.ctl.setApplyImpulsesToDynamicBodies(false);
    this.char = cast.make(skin);
  }
  /** Everybody near enough to bump into. */ folk: (() => Bulk[]) | null = null; private squeeze = 0;
  /** Leaning against something that can move: the body, the way pushed and the effort in newtons. */ onPush: ((body: RAPIER.RigidBody, x: number, z: number, effort: number, dt: number) => void) | null = null; /** Arm strength from training. */ might = 1; /** Seconds of pushing in a row. */ pushing = 0;
  /** Speed over the ground after walls and people had their say. */ going = 0;
  /** A step into a blow: speed and seconds left. */ private dash = { x: 0, z: 0, t: 0 }; /** Seconds during which the feet stay planted. */ planted = 0; /** Held in a pose that counts from the ground, so high heels lift them. */ lift = false; private flips = false;
  /** Steps forward while striking. */
  lunge(x: number, z: number, t: number) { this.dash = { x, z, t }; }
  /** A backflip away from where the camera looks. */
  backflip(camYaw: number) { if (this.roll > 0 || !this.grounded || this.stamina < 0.25 || this.swimming || this.stun > 0) return false; this.stamina -= 0.25; this.roll = 0.82; this.flips = true; this.rollYaw = wrapAngle(camYaw + Math.PI); this.yaw = camYaw; this.char.upper(''); this.char.act('flip', 1.65); return true; }
  /** Thrown back by a blow without losing their feet. */
  jolt(x: number, z: number) { this.vel.x += x; this.vel.z += z; this.dash.t = 0; }
  /** Short tumble that avoids hits. */
  dodge(camYaw: number, m: { x: number; y: number }) { if (this.roll > 0 || !this.grounded || this.stamina < 0.2 || this.swimming || this.stun > 0) return; this.stamina -= 0.2; this.flips = false; this.roll = 0.62; this.rollYaw = Math.hypot(m.x, m.y) > 0.1 ? Math.atan2(-m.x, m.y) + camYaw : this.yaw; this.char.upper(''); this.char.act('roll', this.char.rigData.length('roll') / 0.66); }
  get rolling() { return this.roll > 0; }
  /** Changes at once when the look is here, otherwise as soon as it has arrived. */
  setSkin(s: string) { this.skin = s; if (this.cast.ready(s)) this.change(s); else void this.cast.want(s).then((ok) => { if (ok && this.skin === s) this.change(s); }); }
  private worn = ''; /** Sunglasses for the people who are not made in the creator. */ shades = '';
  wearShades(id: string) { this.shades = id; const w = isMade(this.worn) ? '' : id; if (this.char.shaded !== w) this.cast.glasses(this.char, w); }
  private change(s: string) { if (s === this.worn) return; this.worn = s; if (this.cast.redress(this.char, s)) return this.wearShades(this.shades); const on = this.char.root.isEnabled(); this.char.dispose(); this.char = this.cast.make(s); this.wearShades(this.shades); this.char.setVisible(on); if (this.vehicle) this.attach(this.vehicle); }
  /** The last move ran into something other than the ground itself. */
  struck() { for (let i = 0; i < this.ctl.numComputedCollisions(); i++) { const c = this.ctl.computedCollision(i), n = c?.normal1; if (c?.collider && n && Math.abs(n.y) < 0.5 && c.collider.shape.type !== RAPIER.ShapeType.HeightField) return true; } return false; }
  /** Nothing but level ground was touched by the last move. */
  private floorOnly() { for (let i = 0; i < this.ctl.numComputedCollisions(); i++) { const n = this.ctl.computedCollision(i)?.normal1; if (n && Math.abs(n.y) < 0.9) return false; } return true; }
  /** Deep snow holds the legs back: 1 on firm ground. */ slow = 1;
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  /** Height of the eyes above the feet, for this person in these shoes. */
  get eyeLevel() { const c = this.char; return (c.sex === 'women' || this.skin.startsWith('female') ? 1.57 : 1.66) * c.root.scaling.x * (c.current === 'sit' ? 0.74 : 1) + c.heels; }
  teleport(p: V3, yaw = this.yaw) { this.carried = false; this.led = null; this.deck = null; this.perch = null; this.pos = { ...p }; this.prev = { ...p }; this.vel = { x: 0, y: 0, z: 0 }; this.yaw = yaw; this.fallFrom = p.y; this.squeeze = this.pushing = 0; this.body.setTranslation({ x: p.x, y: p.y + TALL / 2, z: p.z }, true); }

  /** A sport that flies, surfs or dives the player: gives the speed to move at. `ghost` ignores obstacles. */ mover: ((dt: number, m: Move, water: number) => V3) | null = null; ghost = false; /** Places the body after its move is chosen. */ stage: ((p: V3, dt: number) => void) | null = null;
  /** The boat or plane being walked about on, and the place on it as if it lay at rest. */ deck: Frame | null = null; home: V3 = { x: 0, y: 0, z: 0 }; /** A seat or post on it that holds the player. */ perch: { at: V3; yaw: number; clip: string; off?: V3 } | null = null;
  /** Where the player stands, on board or on land, in the frame that walls and fittings are built in. */ get here() { return this.deck ? this.home : this.pos; }
  /** The deck as it is drawn, between two steps. */ lying: Frame | null = null;
  /** Takes up the place given by `home`. */
  settle() { const h = this.home; this.vel = { x: 0, y: 0, z: 0 }; this.fallFrom = h.y; if (this.deck) { this.pos = this.deck.out(h); this.prev = { ...this.pos }; } this.body.setTranslation({ x: h.x, y: h.y + TALL / 2, z: h.z }, true); }
  /** Led by the hand to a point, through doors and round cars, at a pace in metres per second. Without a `yaw` they look where they walk. */ led: { at: V3; pace: number; yaw: number | null } | null = null;
  /** Where something holds the player off the ground, such as a pair of jaws. */ hold: V3 | null = null;
  /** True while a train carries the player. */
  carried = false; /** Water that carries a swimmer along. */ current: { x: number; z: number } | null = null;
  ride(p: V3, yaw: number) { this.carried = true; this.pos = { ...p }; this.prev = { ...p }; this.vel = { x: 0, y: 0, z: 0 }; this.yaw = yaw; this.fallFrom = p.y; this.grounded = true; this.swimming = false; this.crouch = false; }
  /** Nothing bumps into the player while they are led. */ private slim = false;
  enter(v: Vehicle) { this.vehicle = v; this.slim = false; this.col.setEnabled(false); this.attach(v); }
  private attach(v: Vehicle) { const c = this.char, s = v.seat; if (s && v.openTop) { c.setVisible(true); c.root.parent = v.anchor; c.riding = v.ride; if (c.riding) c.place(0, 0, 0, 0); else c.place(s[0], s[1], s[2], 0); c.play(v.def.cls === 'boat' && !v.ride ? 'idle' : 'drive'); } else c.setVisible(false); }
  leave(p: V3, yaw: number) { this.vehicle = null; this.char.riding = null; this.char.posing = null; this.char.root.parent = null; this.char.setVisible(true); this.slim = false; this.col.setEnabled(true); this.teleport(p, yaw); }

  step(dt: number, m: Move, water: number) {
    const f = this.deck; if (!f) return this.walk(dt, m, water); const was = this.pos, a = f.turn, p = this.perch;
    if (p) { this.home = { ...p.at }; this.vel = { x: 0, y: 0, z: 0 }; this.yaw = p.yaw + a; this.fallFrom = p.at.y; this.grounded = true; this.swimming = false; this.body.setNextKinematicTranslation({ x: p.at.x, y: p.at.y + TALL / 2, z: p.at.z }); }
    else { this.pos = this.home; spin(this.vel, -a); this.yaw -= a; if (this.face != null) this.face -= a; this.walk(dt, { ...m, camYaw: m.camYaw - a }, water); this.home = this.pos; spin(this.vel, a); this.yaw += a; if (this.face != null) this.face += a; }
    this.pos = f.out(this.home); this.prev = was;
  }
  /** Distance straight down to something solid, from a point and no further than `max`. */ below: ((from: V3, max: number) => number | null) | null = null;
  /** Hauling oneself out of the water: from where to where, and how far along. */ private haul: { a: V3; b: V3; t: number } | null = null; get hauling() { return !!this.haul; }
  /** Looks for something in front that a swimmer can pull up on: a pool rim, a jetty, a bank, or a step under the water. The highest within reach wins. */
  private edge(water: number): V3 | null {
    if (!this.below) return null; const sx = Math.sin(this.yaw), sz = Math.cos(this.yaw); let best: V3 | null = null;
    for (const r of [0.55, 0.8, 1.1]) { const x = this.pos.x + sx * r, z = this.pos.z + sz * r, d = this.below({ x, y: water + 1.9, z }, 3.6); if (d == null || d < 0.3) continue; const y = water + 1.9 - d; if (y > water + 1.5 || y < this.pos.y + 0.25) continue;
      const q = { x: x + sx * 0.45, y, z: z + sz * 0.45 }, e = this.below({ x: q.x, y: y + 1.75, z: q.z }, 2.3); /* room to stand, on the flat */ if (e == null || e < 1.2 || Math.abs(y + 1.75 - e - y) > 0.5) continue; const top = y + 1.75 - e + 0.04; if (!best || top > best.y) best = { x: q.x, y: top, z: q.z }; }
    return best;
  }
  private walk(dt: number, m: Move, water: number) {
    if (this.haul) { /* hands on the rim: first up, then over */ const h = this.haul; h.t += dt / 0.85; const up = smooth(0, 0.62, h.t), on = smooth(0.42, 1, h.t); this.prev = { ...this.pos }; this.pos = { x: lerp(h.a.x, h.b.x, on), y: lerp(h.a.y, h.b.y, up), z: lerp(h.a.z, h.b.z, on) }; this.vel = { x: 0, y: 0, z: 0 }; this.fallFrom = this.pos.y; this.swimming = false; this.grounded = h.t >= 1; if (h.t >= 1 || this.dead) this.haul = null; this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + TALL / 2, z: this.pos.z }); return; }
    if (this.carried) { this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + TALL / 2, z: this.pos.z }); return; } this.prev = { ...this.pos }; if (this.vehicle) return; /* being led through a door the body passes close by the car, and must not push it */ if ((!!this.led && !this.dead) !== this.slim) { this.slim = !this.slim; this.col.setEnabled(!this.slim); } if (this.led && !this.dead) { const q = this.led, x = q.at.x - this.pos.x, z = q.at.z - this.pos.z, D = Math.hypot(x, z), s = Math.min(D, q.pace * dt), k = D > 1e-4 ? s / D : 0; this.pos = { x: this.pos.x + x * k, y: this.pos.y + (D > 0.02 ? (q.at.y - this.pos.y) * Math.max(k, damp(4, dt)) : (q.at.y - this.pos.y) * damp(9, dt)), z: this.pos.z + z * k }; this.vel = { x: (x * k) / dt, y: 0, z: (z * k) / dt }; this.going = s / dt; const to = q.yaw ?? (D > 0.03 ? Math.atan2(x, z) : this.yaw); this.yaw += wrapAngle(to - this.yaw) * damp(13, dt); this.fallFrom = this.pos.y; this.grounded = true; this.swimming = this.chute = false; this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + TALL / 2, z: this.pos.z }); return; } if (this.hold) { const k = damp(14, dt), h = this.hold; this.pos = { x: lerp(this.pos.x, h.x, k), y: lerp(this.pos.y, h.y, k), z: lerp(this.pos.z, h.z, k) }; this.vel = { x: 0, y: 0, z: 0 }; this.fallFrom = this.pos.y; this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + TALL / 2, z: this.pos.z }); return; }
    if (this.mover) { const v = this.mover(dt, m, water); this.vel = { ...v }; this.fallFrom = this.pos.y; this.crouch = this.chute = false; if (this.ghost) this.pos = { x: this.pos.x + v.x * dt, y: this.pos.y + v.y * dt, z: this.pos.z + v.z * dt }; else { this.ctl.computeColliderMovement(this.col, { x: v.x * dt, y: v.y * dt, z: v.z * dt }, undefined, GROUPS.player); const d = this.ctl.computedMovement(); this.grounded = this.ctl.computedGrounded(); this.pos = { x: this.pos.x + d.x, y: this.pos.y + d.y, z: this.pos.z + d.z }; } this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + TALL / 2, z: this.pos.z }); return; }
    const v = this.vel; this.stun = Math.max(0, this.stun - dt); this.roll = Math.max(0, this.roll - dt); this.planted = Math.max(0, this.planted - dt); this.dash.t -= dt; if (this.swimming) this.crouch = false;
    const mag = this.dead || this.stun > 0 ? 0 : Math.min(1, Math.hypot(m.x, m.y)), deep = water - this.pos.y, was = this.swimming; this.swimming = deep > (was ? 1.15 : 1.35); if (this.swimming && !was && v.y < -4) this.onSplash?.();
    const run = m.sprint && this.aim == null && this.stamina > 0.02 && mag > 0.1; this.stamina = clamp(this.stamina + dt * (run ? -0.07 * this.fit : 0.16), 0, 1);
    const top = this.swimming ? (run ? 4.2 : 2.6) : run ? 7.6 : this.crouch ? 1.7 : this.aim != null ? 2.5 : 3.4, dir = Math.atan2(-m.x, m.y) + m.camYaw, slow = (this.planted > 0 ? 0.12 : 1) * (this.swimming ? 1 : this.slow), tx = mag > 0.05 ? Math.sin(dir) * top * mag * slow : 0, tz = mag > 0.05 ? Math.cos(dir) * top * mag * slow : 0, a = damp(this.swimming ? 4 : this.grounded ? 14 : 3, dt);
    if (run) this.crouch = false; if (this.roll > 0) { const q = this.flips ? 4.6 : 6.8; v.x = Math.sin(this.rollYaw) * q; v.z = Math.cos(this.rollYaw) * q; if (!this.flips) this.yaw += wrapAngle(this.rollYaw - this.yaw) * damp(20, dt); } else if (this.dash.t > 0) { v.x = this.dash.x; v.z = this.dash.z; } else { const c = this.swimming ? this.current : null; v.x += (tx + (c?.x ?? 0) - v.x) * a; v.z += (tz + (c?.z ?? 0) - v.z) * a; }
    if (this.roll > 0) { /* direction is fixed */ } else if (this.aim != null) this.yaw += wrapAngle(this.aim - this.yaw) * damp(18, dt); else if (this.face != null) this.yaw += wrapAngle(this.face - this.yaw) * damp(22, dt); else if (mag > 0.05) this.yaw += wrapAngle(dir - this.yaw) * damp(13, dt);
    if (this.swimming) this.chute = false; if (this.swimming) { const want = m.up !== 0 ? m.up * 3 : 0, surf = deep - 1.3; this.dives = surf > 0.45 || (m.up < -0.2 && surf > -0.1); v.y = lerp(v.y, want < 0 || surf > 0.4 ? (want || Math.min(1.6, surf * 1.2)) : (surf) * 3, damp(5, dt)); if (surf < 0.05 && v.y > 0.6) v.y = 0.6; if (m.jump && surf < 0.3) v.y = 6.4; this.fallFrom = this.pos.y; /* at the edge, swimming on or jumping climbs out */ this.press = mag > 0.3 && this.ahead < 0.9 ? this.press + dt : 0; if (!this.dead && this.stun <= 0 && surf < 0.5 && (m.jump || this.press > 0.28)) { const e = this.edge(water); if (e) { this.press = 0; this.haul = { a: { ...this.pos }, b: e, t: 0 }; return; } } }
    else {
      this.jumpBuf = m.jump ? 0.14 : Math.max(0, this.jumpBuf - dt); this.coyote = this.grounded ? 0.1 : Math.max(0, this.coyote - dt); v.y -= 20 * dt; /* only a light press downwards, or every stair and slope would halve the step; snapping keeps the feet down */ if (this.grounded && v.y < -0.35) v.y = -0.35; if (this.grounded || this.dead) this.chute = false; else if (m.jump && !this.chute && v.y < -9) { this.chute = true; this.jumpBuf = 0; } if (this.chute) { v.y = Math.max(v.y, -4.2); this.fallFrom = this.pos.y; v.x += Math.sin(this.yaw) * dt * 9; v.z += Math.cos(this.yaw) * dt * 9; }
      if (this.jumpBuf > 0 && this.coyote > 0 && !this.dead) { v.y = 7.2; this.jumpBuf = this.coyote = 0; this.fallFrom = this.pos.y; }
    }
    this.air = deep > 2 ? Math.max(0, this.air - dt / 28) : Math.min(1, this.air + dt / 3);
    const step = { x: v.x * dt, z: v.z * dt }, near = this.dead || this.stun > 0 || this.swimming ? null : this.folk?.(), wall = near?.length ? sidestep(this.pos, step, near, dt, clamp((this.squeeze - 1.6) / 0.6, 0, 1)) : null; this.squeeze = wall && mag > 0.3 ? this.squeeze + dt : Math.max(0, this.squeeze - dt * 1.5);
    this.ctl.computeColliderMovement(this.col, { x: step.x, y: v.y * dt, z: step.z }, undefined, GROUPS.player); let d = this.ctl.computedMovement(), g = this.ctl.computedGrounded();
    /* now and then the flat floor under the feet swallows a step, most of all on wide decks and quays. Then the step is taken again without pressing down. */ if (this.grounded && g && v.y <= 0 && Math.hypot(step.x, step.z) > 1e-3) { const far = (q: V3) => (q.x * step.x + q.z * step.z) / (step.x * step.x + step.z * step.z); if (far(d) < 0.9 && this.floorOnly()) for (const up of [0, 0.004, 0.02]) { this.ctl.computeColliderMovement(this.col, { x: step.x, y: up, z: step.z }, undefined, GROUPS.player); const q = this.ctl.computedMovement(); if (far(q) > far(d) + 0.05) d = q; if (far(d) > 0.9 || !this.floorOnly()) break; } }
    this.lean(dt, mag, run);
    this.going += (Math.hypot(d.x, d.z) / dt - this.going) * damp(18, dt); /* how far the way one faces, which a current along the wall does not hide */ this.ahead += ((d.x * Math.sin(this.yaw) + d.z * Math.cos(this.yaw)) / dt - this.ahead) * damp(18, dt);
    if (g && !this.grounded && !this.swimming) { const drop = this.fallFrom - this.pos.y; if (drop > 5) this.onFall?.(drop); } if (g) this.fallFrom = this.pos.y; else this.fallFrom = Math.max(this.fallFrom, this.pos.y);
    this.grounded = g; if (v.y > 0 && d.y < v.y * dt * 0.3) v.y = 0; this.pos = { x: this.pos.x + d.x, y: this.pos.y + d.y, z: this.pos.z + d.z }; this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + TALL / 2, z: this.pos.z });
  }
  /** Pushing a car takes a moment to get going, costs breath, and depends on how hard the player leans in. */
  private lean(dt: number, mag: number, run: boolean) {
    let on = false; if (mag > 0.3 && this.grounded && this.onPush) for (let i = 0; i < this.ctl.numComputedCollisions(); i++) { const c = this.ctl.computedCollision(i), b = c?.collider?.parent(); if (!c || !b || !b.isDynamic()) continue; const n = c.normal2 ?? c.normal1, L = Math.hypot(n.x, n.z), s = this.speed; if (L < 0.5 || s < 0.3) continue; let x = -n.x / L, z = -n.z / L; const k = (x * this.vel.x + z * this.vel.z) / s; if (k < 0) { x = -x; z = -z; } if (Math.abs(k) < 0.4) continue; on = true; this.onPush(b, x, z, (run ? EFFORT.run : EFFORT.walk) * this.might * Math.abs(k) * clamp((this.pushing - 0.45) / 0.7, 0, 1), dt); break; }
    this.pushing = on ? this.pushing + dt : Math.max(0, this.pushing - dt * 3); if (on && run) this.stamina = Math.max(0, this.stamina - dt * 0.09);
  }
  /** Pushes the player over, for example when hit by a car. */
  shove(x: number, y: number, z: number, t = 0.7) { this.vel.x += x; this.vel.y = Math.max(this.vel.y, y); this.vel.z += z; this.grounded = false; this.stun = t; }

  view(alpha: number, dt: number) {
    const c = this.char; c.ground = this.grounded && !this.vehicle && !this.dead && !this.carried && !this.stage && !this.deck ? this.floor : null; c.update(dt); if (this.vehicle) return; const p = this.at(alpha), s = this.grounded && !this.swimming ? Math.min(this.speed, this.going + 0.25) : this.speed; if (this.stage) return this.stage(p, dt); c.place(p.x, p.y - 0.02 - (this.swimming ? 0.35 : 0) + (this.lift ? c.heels : 0), p.z, this.yaw); if (this.deck) lean(c.root, this.lying ?? this.deck, this.yaw);
    if (this.perch && !this.dead) { c.play(this.perch.clip); return; }
    if (this.dead) { if (c.current !== 'die') c.act('die', 1); return; } if (this.stun > 0) { c.play('fall', 1); return; }
    if (this.haul) { c.play(this.haul.t < 0.55 ? 'jump' : 'sneak', 0.8); return; }
    if (this.swimming) c.play(s > 0.6 || this.dives ? 'swim' : 'tread', 1.1); else if (this.chute) c.play('fall', 0.5); else if (!this.grounded && Math.abs(this.vel.y) > 2.5) c.play(this.vel.y > 0 ? 'jump' : 'fall', 1); else if (this.crouch) { if (s > 0.3) c.play('sneak', this.back(s / 1.2)); else c.play('crouch'); } else if (s > 4.6) c.play('sprint', s / 6.6); else if (s > 2.3) c.play('jog', this.back(s / 3.4)); else if (s > 0.3) c.play('walk', this.back(s / 1.5)); else c.play(this.dance ? 'dance' : 'idle');
  }
  /** Steps play backwards when retreating from an aimed target. */
  private press = 0; private ahead = 0; /** Under the surface, or on the way down. */ dives = false;
  private back(k: number) { return (this.aim != null || this.face != null) && this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw) < -0.2 ? -k : k; }
  at(alpha: number): V3 { return { x: lerp(this.prev.x, this.pos.x, alpha), y: lerp(this.prev.y, this.pos.y, alpha), z: lerp(this.prev.z, this.pos.z, alpha) }; }
  get quat() { return yawQuat(this.yaw); }
}
