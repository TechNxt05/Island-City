import { RAPIER, GROUPS, type Physics } from './physics';
import { rolling } from '../entities/solid';
import { approach, clamp, dot3, rotate, yawQuat, type Q4, type V3 } from '../core/math';

export interface CarSpec {
  mass: number;
  /** Chassis collider half extents. */
  half: V3;
  /** Collider centre above the origin. The origin sits on the ground between the wheels. */
  cy: number;
  wheelR: number; track: number; front: number; rear: number;
  /** Peak drive acceleration in m/s². */
  accel: number;
  /** Top speed in m/s. */
  top: number;
  brake: number;
  /** Max steering angle at low speed, radians. */
  steer: number;
  grip: number;
  drive: 'rear' | 'front' | 'all';
  /** Extra grip away from tarmac, 0..1. */
  offroad: number;
  suspension?: number;
  /** How stiff the springs are. Worked out from the car's grip when left out: racing cars ride hard, family cars ride soft. */
  spring?: number;
  bike?: boolean;
}
export interface Controls { throttle: number; steer: number; brake: number; handbrake: boolean; boost?: boolean; /** Climb or dive, for aircraft and submarines. */ lift: number }
export const noControls = (): Controls => ({ throttle: 0, steer: 0, brake: 0, handbrake: false, lift: 0 });

/** What every drivable thing offers, whatever moves it. */
export interface Drivable {
  body: RAPIER.RigidBody; controls: Controls; speed: number; slip: number; grounded: number; power: number;
  step(dt: number): void; upright(): void; place(p: V3, yaw: number): void; dispose(): void;
}

/** What one tyre is doing: weight on it and forces in newtons, share of its grip in use, spring from 0 hanging to 1 squeezed. */
export interface Tyre { load: number; drive: number; side: number; used: number; spring: number; touch: boolean }
/** The world pulls a little harder than the real one, so jumps stay lively. */
export const PULL = 14;
/** A tyre pressed twice as hard grips less than twice as much, so weight thrown onto one end costs grip overall. */
export const loadGrip = (load: number, usual: number) => clamp(1 - 0.11 * (load / usual - 1), 0.8, 1.08);
export const springOf = (s: Pick<CarSpec, 'grip' | 'spring' | 'bike'>) => s.spring ?? (s.bike ? 34 : clamp(34 + (s.grip - 2.2) * 13, 30, 54));

/** Wheel order: front left, front right, rear left, rear right. Left is +X when facing +Z. */
export class CarBody implements Drivable {
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  vc: RAPIER.DynamicRayCastVehicleController;
  controls = noControls();
  steerAngle = 0;
  /** Signed forward speed, m/s. */
  speed = 0;
  /** Sideways speed, m/s. Used for skids and drift scoring. */
  slip = 0;
  grounded = 0;
  /** Grip multiplier of the surface under the car. */
  surface = 1;
  /** Scales engine output, reduced by damage. */
  power = 1;
  readonly tyres: Tyre[] = [0, 1, 2, 3].map(() => ({ load: 0, drive: 0, side: 0, used: 0, spring: 0, touch: false }));
  /** Push felt by the driver, in g: to the left and ahead. */
  gSide = 0; gAhead = 0;
  private idle = 0;
  /** Somebody leaning on it: force in newtons on the ground. Used up in the next step. */
  shove: { x: number; z: number } | null = null;

  constructor(private phys: Physics, public spec: CarSpec, pos: V3, yaw = 0) {
    const s = spec, w = phys.world;
    this.body = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(yawQuat(yaw))
      .setLinearDamping(0.02).setAngularDamping(0.6).setCcdEnabled(true));
    this.collider = w.createCollider(RAPIER.ColliderDesc.roundCuboid(s.half.x - 0.1, s.half.y - 0.1, s.half.z - 0.1, 0.1)
      .setTranslation(0, s.cy, 0).setFriction(0.25).setRestitution(0.1).setCollisionGroups(GROUPS.dynamic).setMass(0), this.body);
    // Low centre of mass keeps arcade cornering from rolling the car.
    const I = (a: number, b: number) => (s.mass / 3) * (a * a + b * b);
    const h = Math.max(s.half.y, 0.5);
    this.body.setAdditionalMassProperties(s.mass, { x: 0, y: s.wheelR * 0.85, z: 0 }, { x: I(h, s.half.z), y: I(s.half.x, s.half.z), z: I(s.half.x, h) * 1.6 }, { x: 0, y: 0, z: 0, w: 1 }, true);
    // Without this the body has no weight until the first step, and a wheel already touching a slope divides by zero.
    this.body.recomputeMassPropertiesFromColliders();
    this.vc = w.createVehicleController(this.body);
    this.vc.indexUpAxis = 1;
    this.vc.setIndexForwardAxis = 2;
    const rest = s.suspension ?? 0.3, tx = s.track;
    for (const [x, z] of [[tx, s.front], [-tx, s.front], [tx, s.rear], [-tx, s.rear]]) {
      this.vc.addWheel({ x, y: s.wheelR + rest * 0.75, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, rest, s.wheelR);
    }
    const stiff = springOf(s), damp = Math.sqrt(stiff / 34); // dampers matched to the springs
    for (let i = 0; i < 4; i++) {
      this.vc.setWheelSuspensionStiffness(i, stiff);
      this.vc.setWheelSuspensionCompression(i, 3.4 * damp);
      this.vc.setWheelSuspensionRelaxation(i, 4.4 * damp);
      this.vc.setWheelMaxSuspensionTravel(i, rest);
      this.vc.setWheelMaxSuspensionForce(i, s.mass * 60);
      this.vc.setWheelSideFrictionStiffness(i, 1);
    }
  }

  get pos() { return this.body.translation(); }
  get rot(): Q4 { return this.body.rotation(); }

  step(dt: number) {
    const s = this.spec, b = this.body, c = this.controls;
    const active = Math.abs(c.throttle) > 0.01 || c.brake > 0.01 || Math.abs(c.steer) > 0.01;
    const lean = this.shove; this.shove = null; if (lean) b.wakeUp();
    if (b.isSleeping() && !active) {
      // A resting car that another one moves is given its suspension back at once, or it would sink through its wheels.
      const m = b.linvel(); if (Math.hypot(m.x, m.y, m.z) < 0.03) { this.speed = this.slip = 0; return; } b.wakeUp(); this.idle = 0;
    }
    if (active) b.wakeUp();

    const q = b.rotation(), vel = b.linvel();
    const fwd = rotate(q, { x: 0, y: 0, z: 1 }), left = rotate(q, { x: 1, y: 0, z: 0 }), up = rotate(q, { x: 0, y: 1, z: 0 });
    this.speed = dot3(vel, fwd);
    this.slip = dot3(vel, left);
    const v = Math.abs(this.speed);

    // Steering narrows with speed so the car stays controllable flat out.
    const maxSteer = s.steer / (1 + (v / 17) ** 1.45);
    const target = -c.steer * maxSteer;
    this.steerAngle = approach(this.steerAngle, target, dt * (Math.abs(target) < Math.abs(this.steerAngle) ? 3.6 : 2.4));

    let drive = 0, brake = c.brake * s.brake;
    if (c.throttle > 0) {
      if (this.speed < -1) brake = s.brake;
      else drive = c.throttle * s.accel * (c.boost ? 1.35 : 1) * Math.max(0, 1 - (v / (s.top * (c.boost ? 1.12 : 1))) ** 2.2);
    } else if (c.throttle < 0) {
      if (this.speed > 1) brake = -c.throttle * s.brake;
      else drive = c.throttle * s.accel * 0.6 * Math.max(0, 1 - v / (s.top * 0.28));
    } else brake = Math.max(brake, v < 0.6 ? 6 : 0.9 + v * 0.02); // standing cars hold on a slope
    if (lean && !active) { brake = 0.02; const f = rolling(s.mass, Math.hypot(lean.x, lean.z), (lean.x * fwd.x + lean.z * fwd.z) / (Math.hypot(lean.x, lean.z) || 1), this.speed); if (f) b.applyImpulse({ x: fwd.x * f * dt, y: 0, z: fwd.z * f * dt }, true); else brake = 2; }
    drive *= this.power * (0.55 + 0.45 * this.surface);

    const front = s.drive !== 'rear', rear = s.drive !== 'front', n = (front ? 2 : 0) + (rear ? 2 : 0);
    const grip = s.grip * this.surface;
    this.grounded = 0; const usual = (s.mass * PULL) / 4;
    for (let i = 0; i < 4; i++) {
      const press = s.bike || !this.tyres[i].touch ? 1 : loadGrip(this.tyres[i].load, usual);
      const isFront = i < 2, driven = isFront ? front : rear;
      this.vc.setWheelSteering(i, isFront ? this.steerAngle : 0);
      this.vc.setWheelEngineForce(i, driven ? (drive * s.mass) / n : 0);
      const hb = c.handbrake && !isFront && !lean;
      this.vc.setWheelBrake(i, (hb ? s.brake * 0.6 : brake * (isFront ? 1.15 : 0.85)) * s.mass * dt * 0.25);
      this.vc.setWheelFrictionSlip(i, press * (hb ? grip * 0.42 : grip * (isFront ? 1 : 1.06)));
      if (this.vc.wheelIsInContact(i)) this.grounded++;
    }
    this.vc.updateVehicle(dt, undefined, GROUPS.hitSolid, (col) => col.parent()?.handle !== b.handle);
    this.feel(dt);
    const after = b.linvel(), turn = b.angvel();
    if (!Number.isFinite(after.x + after.y + after.z + turn.x + turn.y + turn.z)) { b.setLinvel(vel, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); }
    if (!b.isEnabled()) b.setEnabled(true); // the engine switches off a body with an invalid speed

    if (this.grounded >= 2) {
      // Downforce plus a yaw assist that settles slides.
      b.applyImpulse({ x: -up.x * v * s.mass * 0.09 * dt, y: -up.y * v * s.mass * 0.09 * dt, z: -up.z * v * s.mass * 0.09 * dt }, true);
      const w = b.angvel(), damp = c.handbrake ? 0.4 : 1.8;
      b.setAngvel({ x: w.x, y: w.y * (1 - damp * dt * clamp(v / 25, 0, 1)), z: w.z }, true);
    }
    if (!s.bike && (this.grounded === 0 || (this.grounded < 4 && up.y < 0.94)) && up.y > -0.2) {
      // Rights itself in the air or when tipping. The axis is up × world up.
      const w = b.angvel(), k = (this.grounded ? 9 : 5) * dt;
      b.setAngvel({ x: w.x * (1 - 1.2 * dt) - up.z * k, y: w.y, z: w.z * (1 - 1.2 * dt) + up.x * k }, true);
    }
    // Back on its wheels after two seconds on the roof or side, if somebody is driving.
    this.flipped = active && up.y < 0.3 && v < 4 && this.power > 0 ? this.flipped + dt : 0;
    if (this.flipped > 2) { this.flipped = 0; this.upright(); }
    if (s.bike) { // Two-wheelers are balanced for the rider.
      const w = b.angvel(), along = dot3(w, fwd), want = -left.y * 9; // replace the roll rate outright
      b.setAngvel({ x: w.x + fwd.x * (want - along), y: w.y + fwd.y * (want - along), z: w.z + fwd.z * (want - along) }, true);
    }

    this.idle = !active && v < 0.15 && this.grounded === 4 ? this.idle + dt : 0;
    if (this.idle > 1.2) { this.idle = 0; if (!this.jostled()) b.sleep(); }
  }
  /** Reads back what each tyre did in this step. */
  private feel(dt: number) {
    const rest = this.spec.suspension ?? 0.3; let a = 0, f = 0; for (let i = 0; i < 4; i++) { const t = this.tyres[i], vc = this.vc; t.touch = vc.wheelIsInContact(i) ?? false; t.load = t.touch ? vc.wheelSuspensionForce(i) ?? 0 : 0; t.drive = t.touch ? (vc.wheelForwardImpulse(i) ?? 0) / dt : 0; t.side = t.touch ? (vc.wheelSideImpulse(i) ?? 0) / dt : 0; const most = t.load * (vc.wheelFrictionSlip(i) ?? 1); t.used = most > 1 ? Math.min(1, Math.hypot(t.drive, t.side) / most) : 0; t.spring = clamp(1.25 - (vc.wheelSuspensionLength(i) ?? rest) / (rest * 1.6), 0, 1); a += t.side; f += t.drive; }
    const k = Math.min(1, dt * 12), m = this.spec.mass * 9.81; this.gSide += (a / m - this.gSide) * k; this.gAhead += (f / m - this.gAhead) * k;
  }
  /** Touching something that is still moving or being driven. Resting then would switch off the suspension while the other one keeps this body awake. */
  private jostled() { let on = false; this.phys.world.contactPairsWith(this.collider, (c) => { const o = c.parent(); if (o && o.isDynamic() && !o.isSleeping()) on = true; }); return on; }

  private flipped = 0;
  /** Puts the car upright where it stands. */
  upright() {
    const p = this.pos, f = rotate(this.rot, { x: 0, y: 0, z: 1 });
    this.place({ x: p.x, y: p.y + 1, z: p.z }, Math.atan2(f.x, f.z));
  }
  place(p: V3, yaw: number) {
    this.body.setTranslation(p, true); this.body.setRotation(yawQuat(yaw), true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.steerAngle = 0;
  }
  dispose() { this.phys.world.removeVehicleController(this.vc); this.phys.world.removeRigidBody(this.body); }
}
