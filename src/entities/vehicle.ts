import { takesWing, wing } from './wings';
import { sandWheel } from './duneCars';
import { FACES } from './funCars';
import { Quaternion, TransformNode, Vector3, type InstancedMesh, type Scene } from '../gfx/babylon';
import type { Bank } from '../gfx/bank';
import { part, partKeys } from '../gfx/models';
import type { RGB } from '../gfx/geo';
import { BUILT, HELM, SPIN, bikeWheel } from './craftModels';
import { DEFS, type VehicleDef } from './vehicleDefs';
import { CarBody, type CarSpec, type Drivable } from '../physics/car';
import { CraftBody, attitude, type Env } from '../physics/craft';
import type { Physics } from '../physics/physics';
import { hex } from '../gfx/geo';
import { clamp, rotate, yawOf, type Q4, type V3 } from '../core/math';

export type Driver = 'none' | 'player' | 'traffic' | 'police' | 'racer';
let nextId = 1;
const SHIRTS: RGB[] = [[60, 84, 130], [190, 190, 186], [120, 44, 44], [52, 54, 60], [96, 116, 82], [186, 150, 96]];

export class Vehicle {
  /** Stands on a trailer or a truck, so nobody can board it. */ stowed = false;
  id = nextId++; def: VehicleDef; phys: Drivable; root: TransformNode; health: number; driver: Driver = 'none';
  /** Set once the vehicle has been taken by the player or belongs to a mission, so it is not cleaned up. */
  /** Seconds for which its driver stands still, because somebody is at the door. */ held = 0; keep = false; owned = false; dead = false; siren = false; horn = 0; burning = 0; lastHit = 0;
  /** Upgrade levels bought at the garage. */
  mods = { engine: 0, armour: 0, grip: 0 };
  /** Called with the speed change in m/s. */
  onCrash: ((dv: number, x: number, z: number) => void) | null = null;
  radius: number; length: number; seatY: number;
  private meshes: InstancedMesh[] = []; private wheels: { m: InstancedMesh; i: number; pos: Vector3; /** Height the suspension left it at. */ y?: number }[] = []; private low: InstancedMesh[] = []; private levels: InstancedMesh[][] = []; private person: InstancedMesh | null = null; private under: InstancedMesh | null = null; /** Roads are drawn a little above the ground the wheels stand on; this lifts the picture to match. */ raise = 0; private up = 0; private lod = -1; private rotors: { m: InstancedMesh; axis: Vector3; rate: number; a: number; blur?: boolean }[] = [];
  private p0: V3; private p1: V3; private q0: Q4; private q1: Q4; private lastV: V3 = { x: 0, y: 0, z: 0 }; private spinA = 0; private body!: InstancedMesh; private lean = 0; private trim = 0; private bodyNode: TransformNode;
  wheelR = 0.4; private still = false;

  constructor(private scene: Scene, private bank: Bank, physics: Physics, env: Env, defId: string, pos: V3, yaw: number, public paint: string | null = null) {
    const d = (this.def = DEFS[defId]); this.health = d.health; this.root = new TransformNode('veh', scene); this.root.rotationQuaternion = new Quaternion(); this.bodyNode = new TransformNode('vb', scene); this.bodyNode.parent = this.root;
    if (d.handling) {
      let spec: CarSpec; const h = d.handling;
      if (d.built && BUILT[d.built].four) { const q = BUILT[d.built].four!, r = (this.wheelR = BUILT[d.built].wheels!.r); spec = { ...h, half: { x: q.half[0], y: q.half[1], z: q.half[2] }, cy: q.cy, wheelR: r, track: q.track, front: q.front, rear: q.rear }; }
      else if (d.built) { const w = BUILT[d.built].wheels!; this.wheelR = w.r; spec = { ...h, half: { x: 0.32, y: 0.42, z: 0.98 }, cy: 0.82, wheelR: w.r, track: 0.2, front: 0.74, rear: -0.74, bike: true }; }
      else { const s = d.scale!, b = part(d.model!), keys = partKeys(d.model!), f = part(d.model!, keys.find((k) => k.includes('front'))!), r = part(d.model!, keys.find((k) => k.includes('back'))!); this.wheelR = f.max[1] * s[1];
        const fine = d.model!.startsWith('auto/'), hx = fine ? Math.abs(f.pivot[0]) + 0.13 /* without the mirrors */ : ((b.max[0] - b.min[0]) / 2) * s[0], hz = ((b.max[2] - b.min[2]) / 2) * s[2], bottom = this.wheelR * 0.75, top = b.max[1] * s[1] * 0.94; spec = { ...h, half: { x: hx * 0.94, y: (top - bottom) / 2, z: hz * 0.98 }, cy: (top + bottom) / 2, wheelR: this.wheelR, track: Math.abs(f.pivot[0]) * s[0] + (fine ? 0 : 0.12), front: f.pivot[2] * s[2], rear: r.pivot[2] * s[2] }; }
      this.phys = new CarBody(physics, spec, pos, yaw); this.radius = spec.half.x + 1.5; this.length = spec.half.z * 2; this.seatY = spec.cy;
    } else { const c = d.craft!; this.phys = new CraftBody(physics, c, env, pos, yaw); this.radius = c.half.x + 2.2; this.length = c.half.z * 2; this.seatY = c.cy; }
    this.p0 = this.p1 = { ...pos }; this.q0 = this.q1 = this.phys.body.rotation(); this.buildView(); this.view(1, 0);
  }

  /** Bodywork state: dents at the front, back, left and right from 0 to 1, and dirt from 0 to 1. */
  dents = [0, 0, 0, 0]; dirt = 0; private shown = -1;
  /** Stripe pattern (0 to 5) and wheel colour chosen in the garage. */ look = { style: 0, rims: null as string | null, wing: 0 };
  setLook(o: { style?: number; rims?: string | null; wing?: number }) { this.look = { style: o.style ?? 0, rims: o.rims ?? null, wing: o.wing ?? 0 }; this.buildView(); }
  private showWear(force = false) { const [f, b, l, r] = this.dents, k = f + b * 7 + l * 49 + r * 343 + Math.round(this.dirt * 24) * 0.37; if (!force && Math.abs(k - this.shown) < 0.01) return; this.shown = k; for (const m of this.all()) { m.instancedBuffers.wear?.set(f, b, l, r); const t = m.instancedBuffers.tone; if (t) t.a = t.a > 0.5 ? 1 + this.dirt * 0.9 + 2 * Math.floor((t.a - 0.5) / 2) : -this.dirt * 0.9; } }
  /** Marks the side that was hit. x and z point from the middle of the vehicle towards the blow. */
  dent(x: number, z: number, n: number) { const q = this.phys.body.rotation(), l = rotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, { x, y: 0, z }), L = Math.hypot(l.x, l.z) || 1, a = l.x / L, c = l.z / L, add = (i: number, k: number) => { if (k > 0.35) this.dents[i] = Math.min(1, this.dents[i] + n * k); }; add(0, c); add(1, -c); add(2, a); add(3, -a); this.showWear(); }
  /** Good as new, and washed. */
  private polish() { this.dents.fill(0); this.dirt = 0; this.showWear(); }
  /** Picks up dirt off the road; rain rinses it off slowly. */
  soil(dt: number, rough: boolean, wet: number) { if (this.phys.grounded < 1) return; const v = Math.min(1, Math.abs(this.speed) / 14); this.dirt = clamp(this.dirt + dt * (rough ? v * (0.012 + wet * 0.02) : wet > 0.3 ? -0.006 * wet : v * 0.0004), 0, 1); this.showWear(); }

  private buildView() {
    this.still = false;
    const d = this.def, col: RGB | undefined = this.paint && d.paint !== false ? hex(this.paint) : undefined;
    for (const m of this.all()) this.bank.release(m); this.meshes = []; this.wheels = []; this.rotors = []; this.low = []; this.levels = []; this.person = this.under = null; this.lod = -1;
    if (d.built && d.cls === 'bike' && partKeys('auto/' + d.built).length) {
      const name = 'auto/' + d.built, r = BUILT[d.built].wheels!.r, c: RGB = col ?? hex('#2f6fd0'), B = (k: string, tone?: RGB) => { const m = this.bank.piece(name, k, tone, this.dead); m.parent = this.bodyNode; return m; };
      this.body = B('body', c); this.under = this.bank.shade(0.5, 1.9); this.under.parent = this.bodyNode; this.under.position.y = 0.012; const far = B('body1', c), near = [this.body, this.under]; this.meshes.push(this.body, this.under, far); const low = [far];
      for (const i of [0, 2]) for (const [k, set] of [['tyre', near], ['low-tyre', low]] as const) { const m = B(k); m.rotationQuaternion = new Quaternion(); this.wheels.push({ m, i, pos: new Vector3(0, r, i ? -0.74 : 0.74) }); set.push(m); }
      this.levels = [near, low, low]; this.detail(0);
    } else if (partKeys('craft/' + d.id).length) {
      const name = 'craft/' + d.id, keys = partKeys(name), c: RGB = col ?? hex(d.cls === 'sub' ? '#f0b429' : d.cls === 'air' ? '#d8433f' : '#2f6fd0'), B = (k: string, tone = c) => { const m = this.bank.piece(name, k, tone, this.dead); this.meshes.push(m); m.parent = this.bodyNode; return m; };
      this.body = B('body'); const near = [this.body]; if (!this.dead && keys.includes('glass')) near.push((this.pane = B('glass'))); if (!this.dead && keys.includes('driver')) { this.person = B('driver', SHIRTS[this.id % SHIRTS.length]); }
      if (d.cls === 'air') { this.under = this.bank.shade(this.radius * 0.9, this.length * 0.9); this.under.parent = this.bodyNode; this.under.position.y = 0.02; this.meshes.push(this.under); near.push(this.under); }
      for (const s of SPIN[d.id] ?? []) { const v = part(name, s.key).pivot, axis = new Vector3(+(s.axis === 'x'), +(s.axis === 'y'), +(s.axis === 'z')), add = (m: InstancedMesh, blur: boolean) => { m.position.set(v[0], v[1], v[2]); m.parent = this.bodyNode; m.rotationQuaternion = new Quaternion(); this.rotors.push({ m, axis, rate: s.rate, a: 0, blur }); }; add(this.bank.piece(name, s.key, c, this.dead), false); if (s.disc && !this.dead) add(this.bank.disc(s.disc, s.axis), true); }
      this.levels = [near, [B('body1')], [B('body2')]]; this.detail(0);
    } else if (d.built) {
      const b = BUILT[d.built], c: RGB = col ?? hex(d.cls === 'sub' ? '#f0b429' : d.cls === 'air' ? '#d8433f' : '#2f6fd0');
      this.body = this.bank.tone(this.bank.instance(`${d.built}|${this.dead}`, (g) => b.build(g, this.dead ? [50, 46, 44] : [246, 246, 246])), this.dead ? undefined : c); this.meshes.push(this.body);
      for (const r of b.rotors ?? []) { const m = this.bank.instance(`${d.built}:r${r.at}`, r.geo); m.position.set(...r.at); m.parent = this.bodyNode; m.rotationQuaternion = new Quaternion(); this.rotors.push({ m, axis: new Vector3(+(r.axis === 'x'), +(r.axis === 'y'), +(r.axis === 'z')), rate: r.rate, a: 0 }); }
      if (b.four) { const q = b.four; for (const i of [0, 1, 2, 3]) { const m = this.bank.instance(`sandwheel|${b.wheels!.r}|${b.wheels!.w}`, sandWheel(b.wheels!.r, b.wheels!.w)); m.parent = this.bodyNode; m.rotationQuaternion = new Quaternion(); this.wheels.push({ m, i, pos: new Vector3(i % 2 ? -q.track : q.track, b.wheels!.r, i < 2 ? q.front : q.rear) }); } }
      else if (b.wheels) for (const i of [0, 2]) { const m = this.bank.instance(`wheel|${b.wheels.r}|${b.wheels.w}`, bikeWheel(b.wheels.r, b.wheels.w)); m.parent = this.bodyNode; m.rotationQuaternion = new Quaternion(); this.wheels.push({ m, i, pos: new Vector3(0, b.wheels.r, i ? -0.74 : 0.74) }); }
    } else if (d.model!.startsWith('auto/')) {
      const B = (k: string, tone = col) => { const m = this.bank.piece(d.model!, k, tone, this.dead); this.meshes.push(m); m.parent = this.bodyNode; return m; }; this.body = B('body'); const near = [this.body]; this.under = this.bank.shade(this.phys instanceof CarBody ? this.phys.spec.half.x * 2 : 1.9, this.length); this.under.parent = this.bodyNode; this.under.position.y = 0.012; this.meshes.push(this.under); near.push(this.under);
      if (!this.dead) { if (partKeys(d.model!).includes('glass')) near.push((this.pane = B('glass'))); this.person = B('driver', SHIRTS[this.id % SHIRTS.length]); }
      for (const k of this.bank.wheels(d.model!)) { const p = part(d.model!, k), i = (k.includes('front') ? 0 : 2) + (k.endsWith('left') ? 0 : 1), pos = new Vector3(p.pivot[0], p.pivot[1], p.pivot[2]); for (const q of [k, 'low-' + k]) { const m = this.bank.piece(d.model!, d.twoSizes ? q : q.replace('back', 'front') /* front and back share one shape */, this.look.rims ? hex(this.look.rims) : undefined, this.dead); if (this.look.rims && !this.dead) m.instancedBuffers.tone.a = 19; m.parent = this.bodyNode; m.rotationQuaternion = new Quaternion(); this.wheels.push({ m, i, pos }); if (q === k) near.push(m); else this.low.push(m); } }
      const mid = [B('body1'), ...this.low]; if (this.look.wing && !this.dead && takesWing(d.model)) { const k = this.look.wing, m = this.bank.tone(this.bank.instance(`wing|${k}|${d.model}`, (g) => wing(g, d.model!, k)), col); m.parent = this.bodyNode; this.meshes.push(m); near.push(m); mid.push(m); }
      this.levels = [near, mid, [B('body2'), ...this.low]]; this.detail(0);
    } else {
      this.body = this.bank.model(d.model!, d.scale!, col, this.dead); this.meshes.push(this.body); const s = d.scale!;
      for (const k of this.bank.wheels(d.model!)) {
        const p = part(d.model!, k), left = p.pivot[0] > 0, front = k.includes('front'), i = (front ? 0 : 2) + (left ? 0 : 1);
        const m = this.bank.instance(`${d.model}|${k}|${s[0]}|${this.dead}`, (g) => g.part(p, { x: 0, y: 0, z: 0, s: [s[0], s[1], s[1]] }, undefined, this.dead ? [60, 56, 54] : undefined)); m.parent = this.bodyNode; m.rotationQuaternion = new Quaternion(); this.wheels.push({ m, i, pos: new Vector3(p.pivot[0] * s[0], p.pivot[1] * s[1], p.pivot[2] * s[2]) });
      }
    }
    if (FACES[d.id] && !this.dead) { const m = this.bank.tone(this.bank.instance('face|' + d.id, FACES[d.id]), col); m.parent = this.bodyNode; this.meshes.push(m); for (const l of this.levels) l.push(m); this.lod = -1; this.detail(0); }
    if (this.look.style && !this.dead) for (const m of this.meshes) { const t = m.instancedBuffers.tone; if (t && t.a > 0.5 && m !== this.person) t.a = 1 + 2 * this.look.style; }
    this.body.parent = this.bodyNode; this.showWear(true);
  }
  private all() { return [...this.meshes, ...this.wheels.map((w) => w.m), ...this.rotors.map((r) => r.m)]; }
  /** Picks the version of the model that suits its distance from the camera. */
  detail(d: number) {
    if (!this.levels.length) return; if (this.def.craft) d /= Math.max(1, this.length / 4.6); const k = this.lod, n = d < (k === 0 ? 34 : 30) ? 0 : d < (k === 1 ? 105 : 95) ? 1 : 2;
    if (n !== k) { this.lod = n; const on = new Set(this.levels[n]); for (const l of this.levels) for (const m of l) m.setEnabled(on.has(m)); }
    this.under?.setEnabled(n === 0 && (this.def.craft ? !(this.phys as CraftBody).running : this.phys.grounded > 1)); this.person?.setEnabled(n === 0 && this.driver !== 'none' && !this.cabin); if (this.pane && this.cabin) this.pane.setEnabled(false);
  }
  repaint(h: string) { this.paint = h; this.dirt = 0; this.buildView(); }
  setMods(m: { engine: number; armour: number; grip: number }) { this.mods = { ...m }; if (this.phys instanceof CarBody && this.def.handling) { const h = this.def.handling; Object.assign(this.phys.spec, { accel: h.accel * (1 + m.engine * 0.1), top: h.top * (1 + m.engine * 0.05), grip: h.grip * (1 + m.grip * 0.07) }); } }

  get pos(): V3 { return this.phys.body.translation(); }
  get yaw() { return yawOf(this.phys.body.rotation()); }
  get speed() { return this.phys.speed; }
  get kind() { return this.def.craft?.kind ?? 'car'; }
  get maxHealth() { return this.def.health; }
  private get helm() { return HELM[this.def.id] && partKeys('craft/' + this.def.id).length ? HELM[this.def.id] : undefined; }
  get ride() { const h = this.helm; if (h) return h.ride ?? null; return (this.def.built && BUILT[this.def.built].ride) || null; }
  get seat() { const h = this.helm; if (h) return h.seat; return this.def.built ? BUILT[this.def.built].seat : this.def.cls === 'boat' ? ([0, 0.75, -0.2] as [number, number, number]) : undefined; }
  get openTop() { return this.def.cls === 'boat' || !!(this.def.built && BUILT[this.def.built].open); }
  get anchor() { return this.bodyNode; } /** The near version of the bodywork. */ get shell() { return this.body; } get glass() { return this.pane; }
  /** Running while it stands, with nobody at the wheel, and how hard it is being revved from 0 to 1. */ idle = false; rev = 0;
  /** Seen from the driver's seat, so the driver is not drawn. */ cabin = false; private pane: InstancedMesh | null = null;
  /** Where the driver's eyes are, in the vehicle's own directions. */
  get eyes(): V3 {
    const m = this.def.model?.startsWith('auto/') ? this.def.model : 'craft/' + this.def.id, h = this.phys instanceof CarBody ? this.phys.spec : null;
    if (partKeys(m).includes('driver')) { const p = part(m, 'driver'); return { x: (p.min[0] + p.max[0]) / 2, y: Math.min(p.max[1] - (p.max[1] > 1.5 ? 0.11 : 0.02), part(m).max[1] - 0.14), z: (p.min[2] + p.max[2]) / 2 + 0.12 }; }
    const four = this.def.built ? BUILT[this.def.built].four : undefined; if (four) return { x: four.eye[0], y: four.eye[1], z: four.eye[2] }; const r = this.ride; if (r) return { x: 0, y: Math.max(r.hand[1] + 0.38, r.hips[0] + 0.55), z: Math.max(r.hand[2] - 0.4, r.hips[1] + 0.27) }; const s = this.seat; if (s && this.openTop) return { x: s[0], y: s[1] + 1.6, z: s[2] + 0.12 };
    return { x: h ? h.half.x * 0.4 : 0, y: (h ? h.cy + h.half.y : this.seatY + 0.5) * 0.92, z: this.length * 0.1 };
  }
  private perch: V3 | null = null;
  /** Just above the front of the bodywork. */
  get bonnet(): V3 {
    if (this.perch) return this.perch; const L = this.length / 2, at = this.def.craft ? L * 0.8 : L * 0.5; let y = 0; const name = this.def.model?.startsWith('auto/') ? this.def.model : 'craft/' + this.def.id;
    if (partKeys(name).length) { const p = part(name).pos; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < 0.6 && p[i + 2] > at - 0.35 && p[i + 2] < at + 0.5) y = Math.max(y, p[i + 1]); } if (!y) y = this.seatY; return (this.perch = { x: 0, y: y + 0.22, z: at });
  }
  /** Point beside the driver's door. */
  door(side = 1): V3 { const b = this.pos, o = rotate(this.phys.body.rotation(), { x: (this.radius - 0.4) * side, y: 0, z: 0.3 }); return { x: b.x + o.x, y: b.y + o.y, z: b.z + o.z }; }

  step(dt: number, surface: number) {
    if (this.phys instanceof CarBody) { this.phys.surface = surface; this.phys.power = this.dead ? 0 : this.health < this.maxHealth * 0.25 ? 0.6 : 1; if (this.dead) { this.phys.controls.throttle = 0; this.phys.controls.brake = 1; } }
    else { (this.phys as CraftBody).running = this.driver !== 'none' && !this.dead; if (this.dead) this.phys.power = 0; }
    this.phys.step(dt);
  }
  afterStep() {
    const b = this.phys.body; if (b.isSleeping() && !this.stowed) { if (this.p0 !== this.p1) { this.p0 = this.p1; this.q0 = this.q1; } return; }
    const at = b.translation(); if (!Number.isFinite(at.x + at.y + at.z)) { this.place({ ...this.p1, y: this.p1.y + 0.6 }, 0); return; } // never lose a vehicle to a bad collision
    const v = b.linvel(), ox = this.lastV.x - v.x, oz = this.lastV.z - v.z, dv = Math.hypot(v.x - this.lastV.x, (v.y - this.lastV.y) * (this.phys instanceof CarBody && this.phys.grounded > 0 ? 0.2 : 0.7) /* wheels soak up landings */, v.z - this.lastV.z); this.lastV = { x: v.x, y: v.y, z: v.z };
    this.p0 = this.p1; this.q0 = this.q1; this.p1 = b.translation(); this.q1 = b.rotation();
    if (dv > 3.2) this.onCrash?.(dv, ox, oz);
  }
  place(p: V3, yaw: number) { this.phys.place(p, yaw); this.still = false; this.p0 = this.p1 = { ...p }; this.q0 = this.q1 = this.phys.body.rotation(); this.lastV = { x: 0, y: 0, z: 0 }; }
  damage(n: number) { if (this.dead) return; this.health = Math.max(0, this.health - n / (1 + this.mods.armour * 0.35)); }
  repair() { this.polish(); this.health = this.maxHealth; this.burning = 0; if (this.dead) { this.dead = false; this.phys.power = 1; this.buildView(); } this.phys.power = 1; }
  wreck() { if (this.dead) return; this.dead = true; this.health = 0; this.buildView(); }

  /** Smoothed transform for drawing. */
  view(alpha: number, dt: number) {
    const still = this.phys.body.isSleeping() && this.p0 === this.p1; if (Math.abs(this.raise - this.up) > 0.001) { this.up += (this.raise - this.up) * (dt ? Math.min(1, dt * 12) : 1); this.bodyNode.position.y = this.up; } if (still && this.still && !this.rotors.length) return; this.still = still;
    const a = this.p0, b = this.p1; this.root.position.set(a.x + (b.x - a.x) * alpha, a.y + (b.y - a.y) * alpha, a.z + (b.z - a.z) * alpha);
    const q = this.root.rotationQuaternion!; Quaternion.SlerpToRef(new Quaternion(this.q0.x, this.q0.y, this.q0.z, this.q0.w), new Quaternion(this.q1.x, this.q1.y, this.q1.z, this.q1.w), alpha, q);
    if (this.phys instanceof CarBody) {
      const c = this.phys; this.spinA = (this.spinA + (c.speed / this.wheelR) * dt) % (Math.PI * 2);
      if (c.spec.bike) { const want = clamp(c.steerAngle * Math.abs(c.speed) * 0.16, -0.75, 0.75); this.lean += (want - this.lean) * Math.min(1, dt * 8); this.bodyNode.rotationQuaternion = Quaternion.RotationAxis(Vector3.Forward(true), -this.lean).normalize(); }
      for (const w of this.wheels) { const len = c.vc.wheelSuspensionLength(w.i) ?? c.vc.wheelSuspensionRestLength(w.i)!, rest = c.vc.wheelSuspensionRestLength(w.i)!, y = c.vc.wheelChassisConnectionPointCs(w.i)!.y - Math.min(len, rest * 1.15); if (!c.body.isSleeping()) w.y = Math.max(w.pos.y - 0.12, y + w.pos.y - this.wheelR /* bigger back wheels sit higher */); w.m.position.set(w.pos.x, w.y ?? w.pos.y, w.pos.z); Quaternion.RotationYawPitchRollToRef(w.i < 2 ? c.steerAngle : 0, this.spinA * (w.i < 2 ? 1 : this.wheelR / w.pos.y), 0, w.m.rotationQuaternion!); }
    }
    if (this.def.craft?.kind === 'boat') { const c = this.phys, on = c.grounded > 0 ? 1 : 0, sp = Math.max(0, c.speed) / this.def.craft.top, up = (sp * (1 - sp * 0.55) * 0.13 + Math.max(0, c.controls.throttle) * (1 - sp) * 0.05) * on, k = Math.min(1, dt * 2.5); /* the bow lifts under power and the hull leans into turns */ this.trim += (up - this.trim) * k; this.lean += (c.controls.steer * sp * (this.def.id === 'jetski' ? 0.62 : 0.3) * on - this.lean) * k; this.bodyNode.rotationQuaternion = new Quaternion(...(({ x, y, z, w }) => [x, y, z, w] as const)(attitude(0, this.trim, this.lean))); this.bodyNode.position.y = this.trim * 0.9; }
    const spin = this.phys instanceof CraftBody ? this.phys.spin : 0;
    for (const r of this.rotors) if (r.blur) { const on = spin > 0.45; if (r.m.isEnabled() !== on) r.m.setEnabled(on); } if (spin > 0.01) for (const r of this.rotors) { r.a += r.rate * spin * dt; Quaternion.RotationAxisToRef(r.axis, r.a, r.m.rotationQuaternion!); }
  }
  setVisible(v: boolean) { this.root.setEnabled(v); }
  /** Taken out of the world. Whoever still remembers it can go on asking where it was: reading a body that has been removed would stop the whole physics engine. */ gone = false;
  dispose() {
    if (this.gone) return; this.gone = true; const b = this.phys.body, at = { ...b.translation() }, q = { ...b.rotation() }, mass = b.mass(), zero = () => ({ x: 0, y: 0, z: 0 }), ask: Record<string, unknown> = { handle: -1, translation: () => ({ ...at }), rotation: () => ({ ...q }), linvel: zero, angvel: zero, mass: () => mass, isSleeping: () => true };
    for (const m of this.all()) this.bank.release(m); this.phys.dispose(); (this.phys as { body: unknown }).body = new Proxy(ask, { get: (t, k) => (k in t ? t[k as string] : () => undefined) }); this.bodyNode.dispose(); this.root.dispose(); this.dead = true; void this.scene;
  }
}
