import { RAPIER, GROUPS, type Physics } from './physics';
import { noControls, type Drivable } from './car';
import { approach, clamp, damp, dot3, rotate, yawQuat, type Q4, type V3 } from '../core/math';

export interface CraftSpec { kind: 'boat' | 'heli' | 'plane' | 'sub'; mass: number; half: V3; cy: number; accel: number; top: number; turn: number; /** Plane: speed needed to fly. */ stall?: number; climb?: number; /** Boat: how deep the hull sits. */ draft?: number }
export interface Env { water(x: number, z: number): number; ground(x: number, z: number): number }

const qmul = (a: Q4, b: Q4): Q4 => ({ w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w });
/** Yaw, then nose-up pitch, then right-bank roll. */
export function attitude(yaw: number, pitch: number, roll: number): Q4 {
  const p = { x: -Math.sin(pitch / 2), y: 0, z: 0, w: Math.cos(pitch / 2) }, r = { x: 0, y: 0, z: Math.sin(roll / 2), w: Math.cos(roll / 2) };
  return qmul(qmul(yawQuat(yaw), p), r);
}
/** Arcade craft: they steer toward an attitude and a velocity, and still collide as rigid bodies. */
export class CraftBody implements Drivable {
  body: RAPIER.RigidBody; controls = noControls(); speed = 0; slip = 0; grounded = 0; power = 1;
  /** True while someone is at the controls. */
  running = false;
  /** 0..1, how fast rotors or propellers spin. */
  spin = 0;
  /** Height above whatever is below, capped at 99. */
  clear = 0;
  private yaw: number; private pitch = 0; private roll = 0;
  constructor(private phys: Physics, public spec: CraftSpec, private env: Env, pos: V3, yaw = 0) {
    const s = spec, w = phys.world; this.yaw = yaw;
    this.body = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(yawQuat(yaw)).setAngularDamping(1.5).setLinearDamping(0.05).setCcdEnabled(true));
    w.createCollider(RAPIER.ColliderDesc.roundCuboid(s.half.x - 0.15, s.half.y - 0.15, s.half.z - 0.15, 0.15).setTranslation(0, s.cy, 0).setFriction(s.kind === 'plane' ? 0 : 0.5).setFrictionCombineRule(s.kind === 'plane' ? RAPIER.CoefficientCombineRule.Min : RAPIER.CoefficientCombineRule.Average).setRestitution(0.05).setMass(s.mass).setCollisionGroups(GROUPS.dynamic), this.body);
  }
  private aim(k: number) {
    const q = this.body.rotation(), t = attitude(this.yaw, this.pitch, this.roll); let e = qmul(t, { x: -q.x, y: -q.y, z: -q.z, w: q.w }); if (e.w < 0) e = { x: -e.x, y: -e.y, z: -e.z, w: -e.w };
    this.body.setAngvel({ x: e.x * 2 * k, y: e.y * 2 * k, z: e.z * 2 * k }, true);
  }
  private readYaw() { const f = rotate(this.body.rotation(), { x: 0, y: 0, z: 1 }); this.yaw = Math.atan2(f.x, f.z); }

  step(dt: number) {
    const s = this.spec, b = this.body, q = b.rotation(), v = b.linvel(), p = b.translation(), fwd = rotate(q, { x: 0, y: 0, z: 1 }), left = rotate(q, { x: 1, y: 0, z: 0 });
    this.speed = dot3(v, fwd); this.slip = dot3(v, left);
    this.spin = approach(this.spin, this.running ? 1 : 0, dt * 0.45);
    const water = this.env.water(p.x, p.z), low = p.y + s.cy - s.half.y;
    if (s.kind === 'boat') { this.boat(dt, fwd, left); return; }
    if (s.kind === 'sub') { this.sub(dt, water); return; }
    if (low < water - 0.6) { // ditched aircraft float for a moment, then sink slowly
      b.setLinvel({ x: v.x * (1 - 2 * dt), y: v.y + (12 - v.y * 2) * dt, z: v.z * (1 - 2 * dt) }, true); this.power = Math.max(0, this.power - dt * 0.4); return;
    }
    if (!this.running && this.spin < 0.05) { this.readYaw(); return; }
    const down = this.phys.ray({ x: p.x, y: low + 0.3, z: p.z }, { x: 0, y: -1, z: 0 }, 24, GROUPS.hitSolid, b);
    this.clear = down == null ? 99 : down - 0.3; this.grounded = this.clear < 0.8 + Math.abs(fwd.y) * s.half.z ? 1 : 0;
    if (s.kind === 'heli') this.heli(dt, v); else this.plane(dt, v);
  }

  private boat(dt: number, fwd: V3, left: V3) {
    const s = this.spec, b = this.body, c = this.controls, q = b.rotation(); let wet = 0;
    const F = { x: 0, y: 0, z: 0 }, T = { x: 0, y: 0, z: 0 }, p = b.translation(), lift = (s.mass * 14) / 4, draft = s.draft ?? 0.5, w = b.angvel(), v = b.linvel();
    for (const [a, d] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const r = rotate(q, { x: a * s.half.x * 0.9, y: 0, z: d * s.half.z * 0.85 }), x = p.x + r.x, z = p.z + r.z, depth = this.env.water(x, z) - (p.y + r.y - draft);
      if (depth <= 0 || this.env.ground(x, z) > this.env.water(x, z) + 0.3) continue; wet += 0.25;
      const vy = v.y + w.z * r.x - w.x * r.z, f = lift * clamp(depth / draft, 0, 2.6) - vy * s.mass * 0.8; // damped spring
      F.y += f; T.x += -r.z * f; T.z += r.x * f;
    }
    this.grounded = wet;
    if (wet > 0) {
      const top = s.top * (c.boost ? 1.15 : 1), drive = c.throttle * (c.throttle > 0 ? 1 : 0.45) * s.accel * this.power * Math.max(0, 1 - Math.abs(this.speed) / top) - this.speed * 0.12 - (c.handbrake ? this.speed * 0.6 : 0), hx = Math.hypot(fwd.x, fwd.z) || 1;
      F.x += (fwd.x / hx) * drive * s.mass * wet - left.x * this.slip * s.mass * 1.6 * wet; F.z += (fwd.z / hx) * drive * s.mass * wet - left.z * this.slip * s.mass * 1.6 * wet;
      const rate = -c.steer * s.turn * clamp(Math.abs(this.speed) / 7, 0, 1) * Math.sign(this.speed || 1);
      b.setAngvel({ x: w.x * (1 - 1.5 * dt), y: w.y + (rate - w.y) * damp(3.5, dt), z: w.z * (1 - 1.5 * dt) }, true);
    }
    b.applyImpulse({ x: F.x * dt, y: F.y * dt, z: F.z * dt }, true); b.applyTorqueImpulse({ x: T.x * dt * 0.35, y: 0, z: T.z * dt * 0.35 }, true);
  }

  private heli(dt: number, v: V3) {
    const s = this.spec, b = this.body, c = this.controls, up = clamp((this.spin - 0.7) / 0.3, 0, 1) * (0.3 + 0.7 * this.power);
    const onGround = this.grounded > 0 && c.lift <= 0.05 && v.y < 0.6;
    if (onGround) { this.pitch = this.roll = 0; b.setLinvel({ x: v.x * (1 - 4 * dt), y: v.y, z: v.z * (1 - 4 * dt) }, true); this.aim(4); return; }
    this.yaw += -c.steer * s.turn * dt * up; const k = damp(2.2, dt);
    this.pitch += (-c.throttle * 0.32 - this.pitch) * k; this.roll += (c.steer * 0.3 * clamp(Math.abs(this.speed) / 20, 0.15, 1) - this.roll) * k;
    const top = s.top * (c.boost ? 1.25 : 1), tx = Math.sin(this.yaw) * c.throttle * top, tz = Math.cos(this.yaw) * c.throttle * top, a = damp(s.accel / 14, dt), climb = (s.climb ?? 10) * c.lift;
    const ty = up < 0.15 ? v.y : climb - (1 - up) * 9 - Math.max(0, b.translation().y - 330) * 0.3;
    // Gravity is cancelled in proportion to rotor speed.
    b.setLinvel({ x: v.x + (tx - v.x) * a * up, y: v.y + 14 * dt * up + (ty - v.y) * damp(2.4, dt) * up, z: v.z + (tz - v.z) * a * up }, true); this.aim(6 * Math.max(0.2, up));
  }

  private plane(dt: number, v: V3) {
    const s = this.spec, b = this.body, c = this.controls, stall = s.stall ?? 28, p = b.translation(); const air = this.grounded === 0;
    // Airspeed carries through turns and climbs instead of bleeding off.
    let sp = air ? Math.max(this.speed, Math.hypot(v.x, v.y, v.z)) : Math.sign(this.speed) * Math.hypot(v.x, v.z);
    const thrust = c.throttle > 0 ? c.throttle * s.accel * this.spin * this.power * Math.max(0, 1 - (sp / (s.top * (c.boost ? 1.2 : 1))) ** 2) : 0;
    const cruise = air && c.throttle === 0 && this.running ? clamp((s.top * 0.62 - sp) * 0.25, 0, s.accel * 0.5) * this.power : 0; // holds height hands-off
    const drag = c.throttle < 0 ? (air ? 5 : 11) * -c.throttle : air ? 0.4 : 0.8;
    sp = Math.max(c.throttle < 0 && !air && sp < 2 ? -4 : 0, sp + (thrust + cruise - Math.sign(sp) * drag - Math.sin(this.pitch) * 5) * dt); if (c.throttle < 0 && !air && sp < 1) sp = approach(sp, -4, dt * 4);
    const lift = clamp((sp / stall) ** 2, 0, 1), k = damp(1.9, dt);
    if (!air) {
      this.roll += (0 - this.roll) * damp(6, dt); const rot = sp > stall * 0.85 && c.lift > 0 ? 0.24 * c.lift : 0; this.pitch += (rot - this.pitch) * k;
      this.yaw += -c.steer * 0.85 * clamp(sp / 12, -1, 1) * (1 - 0.6 * lift) * dt; this.aim(8);
      const f = rotate(b.rotation(), { x: 0, y: 0, z: 1 }), L = Math.hypot(f.x, f.z) || 1; b.setLinvel({ x: (f.x / L) * sp, y: v.y + 14 * dt * lift + (this.pitch > 0.05 ? Math.sin(this.pitch) * sp * 2 * dt : 0), z: (f.z / L) * sp }, true); return;
    }
    const ceil = p.y > 420 ? -0.2 : 1, // The nose only comes up as far as the airspeed can sustain.
      rise = clamp((sp - stall * 0.9) / (stall * 0.5), 0, 1), want = Math.max(lift < 0.6 ? -0.3 : c.lift > 0 ? Math.min(c.lift, ceil) * 0.62 * rise : c.lift * 0.62, -0.04 - this.clear * 0.022);
    // (The floor on `want` makes the plane flare by itself near the ground.)
    this.pitch += (want - this.pitch) * k; this.roll += (c.steer * 1.05 - this.roll) * damp(2.4, dt);
    this.yaw += -Math.sin(this.roll) * s.turn * dt * lift; this.aim(7);
    const f = rotate(b.rotation(), { x: 0, y: 0, z: 1 }), a = damp(4, dt);
    // Blend the direction of travel toward the nose, then apply speed in full.
    const d = { x: v.x + (f.x * sp - v.x) * a, y: v.y + (f.y * sp - v.y) * a, z: v.z + (f.z * sp - v.z) * a }, m = sp / (Math.hypot(d.x, d.y, d.z) || 1);
    b.setLinvel({ x: d.x * m, y: d.y * m + 14 * dt * lift - (1 - lift) * 14 * dt, z: d.z * m }, true);
  }

  private sub(dt: number, water: number) {
    const s = this.spec, b = this.body, c = this.controls, v = b.linvel(), p = b.translation(), depth = water - (p.y + s.cy);
    if (this.env.ground(p.x, p.z) > water + 0.2 && depth < 0) return;
    this.yaw += -c.steer * s.turn * dt * clamp(0.35 + Math.abs(this.speed) / 8, 0, 1); const k = damp(1.8, dt);
    const lift = this.running ? c.lift : 0.4; this.pitch += (clamp(lift, -1, depth < 1 ? 0 : 1) * 0.32 - this.pitch) * k; this.roll += (c.steer * 0.16 - this.roll) * k;
    const sp = c.throttle * s.top * (c.boost ? 1.3 : 1) * this.power, a = damp(s.accel / 10, dt), tx = Math.sin(this.yaw) * sp, tz = Math.cos(this.yaw) * sp;
    let ty = lift * (s.climb ?? 6); if (depth < 0.4) ty = Math.min(ty, (depth - 0.3) * 3); // cannot leave the water
    b.setLinvel({ x: v.x + (tx - v.x) * a, y: v.y + 14 * dt + (ty - v.y) * damp(2, dt), z: v.z + (tz - v.z) * a }, true); this.aim(4); this.grounded = 1;
  }

  upright() { const p = this.body.translation(); this.readYaw(); this.place({ x: p.x, y: p.y + 1, z: p.z }, this.yaw); }
  place(p: V3, yaw: number) { this.yaw = yaw; this.pitch = this.roll = 0; this.body.setTranslation(p, true); this.body.setRotation(yawQuat(yaw), true); this.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true); }
  dispose() { this.phys.world.removeRigidBody(this.body); }
}
