import type { Game } from './game';
import type { Option } from './interact';
import type { Ped } from './peds';
import type { Vehicle } from '../entities/vehicle';
import { Quaternion, TransformNode, Vector3, type InstancedMesh } from '../gfx/babylon';
import { part, partKeys } from '../gfx/models';
import { CAR_DOORS, cutDoor, leaf, pillar, type Cut, type Door } from '../entities/carDoors';
import { clamp, dist2, rotate, smooth, wrapAngle, type V3 } from '../core/math';
import { Doorways, type Doorway } from './doorways';

type Side = 1 | -1;
/** How many owners stand up for their car, and how many notice when a parked one is taken. */
export const DEFEND = 0.75, NOTICE = 0.55;
/** One door of one vehicle, while it moves. Closed doors cost nothing. */
class Swing {
  k = 0; to = 1; private bits: InstancedMesh[] = []; private hinge: TransformNode | null = null; private shell: InstancedMesh | null = null; private pane: InstancedMesh | null = null; private job: Generator<null> | null; private d: Door;
  constructor(private g: Game, public car: Vehicle, public side: Side) { this.d = CAR_DOORS[modelOf(car)!.split('/')[1]]; this.job = this.build(); }
  get ready() { return !this.job; }
  private *build(): Generator<null> {
    const b = this.g.bank, v = this.car, name = modelOf(v)!, d = this.d, s = this.side, key = `door|${name}|${s}`, see = partKeys(name).includes('glass') && !!v.glass; let body: Cut | null = null, pane: Cut | null = null; const B = () => (body ??= cutDoor(part(name), d, s)), P = () => (pane ??= cutDoor(part(name, 'glass'), d, s));
    const had = b.has(key + '#rest'); if (!had) { B(); yield null; } b.source(key + '#rest', (g) => g.part(B().rest, { x: 0, y: 0, z: 0 })); if (!had) yield null; b.source(key + '#leaf', (g) => leaf(g, B().lid, s)); if (!had) yield null;
    if (see && !b.has(key + '#gr')) { P(); yield null; b.source(key + '#gr', (g) => g.part(P().rest, { x: 0, y: 0, z: 0 }), true); b.source(key + '#gl', (g) => { if (P().lid.idx.length) g.part(P().lid, { x: 0, y: 0, z: 0 }); else g.box(0, -9, 0, 0.001, 0.001, 0.001, [0, 0, 0]); }, true); }
    const h = (this.hinge = new TransformNode('door', this.g.scene)); h.parent = v.anchor; h.rotationQuaternion = new Quaternion(); const at = new Vector3(s * (d.half - 0.05), 0, pillar(d, d.sill)); h.position.copyFrom(at); const tone = v.shell.instancedBuffers.tone, wear = v.shell.instancedBuffers.wear, put = (m: InstancedMesh, on: TransformNode) => { m.parent = on; if (on === h) m.position.set(-at.x, -at.y, -at.z); this.bits.push(m); return m; };
    for (const [k, on] of [['#rest', v.anchor], ['#leaf', h]] as const) { const m = put(b.instance(key + k, () => {}), on); m.instancedBuffers.tone = tone; m.instancedBuffers.wear = wear; } if (see) { put(b.sheer(key + '#gr', () => {}), v.anchor); put(b.sheer(key + '#gl', () => {}), h); this.pane = v.glass; this.pane!.isVisible = false; }
    this.shell = v.shell; this.shell.isVisible = false;
  }
  /** False once it is shut and put away. */
  update(dt: number): boolean {
    const v = this.car, f = this.g.focus; if (v.dead || !this.g.fleet.list.includes(v) || (this.shell && v.shell !== this.shell) || dist2(v.pos.x, v.pos.z, f.x, f.z) > 30) return this.drop();
    if (this.job) { if (!this.job.next().done) return true; this.job = null; this.g.audio.click(); } this.k = clamp(this.k + (this.to ? dt / 0.42 : -dt / 0.34), 0, 1); if (!this.to && !this.k) { this.g.audio.shut(); return this.drop(); }
    Quaternion.RotationAxisToRef(Vector3.Up(), -this.side * this.d.open * smooth(0, 1, this.k), this.hinge!.rotationQuaternion!); return true;
  }
  drop() { if (this.shell) this.shell.isVisible = true; if (this.pane) this.pane.isVisible = true; for (const m of this.bits) this.g.bank.release(m); this.bits = []; this.hinge?.dispose(); this.hinge = null; this.shell = this.pane = null; this.job = null; return false; }
}
const modelOf = (v: Vehicle) => { const n = v.def.model?.startsWith('auto/') ? v.def.model : 'craft/' + v.def.id; return CAR_DOORS[n.split('/')[1]] && partKeys(n).length ? n : null; };
interface Step { at: V3; pace: number }

/** Going in and out through doors: of cars and aircraft, of houses, and of trains. The player is led for a second or two. */
export class Entry {
  private swings: Swing[] = []; private job: Generator<null> | null = null; private t = 0; private dt = 0; private robbed = new WeakSet<Vehicle>(); private warned = new WeakSet<Vehicle>(); ways: Doorways;
  /** Where the player stood before walking in at a door. */ from: { pos: V3; yaw: number; way: Doorway } | null = null; private inward = false;
  constructor(private g: Game) { this.ways = new Doorways(g); }
  get busy() { return !!this.job; }
  /** Ends whatever was going on. */
  stop() { this.job = null; this.g.player.led = null; this.g.player.char.setVisible(!this.g.player.vehicle || this.g.player.vehicle.openTop); }
  private run(job: Generator<null>) { this.job = job; this.t = 0; this.g.player.crouch = false; this.g.player.char.upper(''); }
  update(dt: number) {
    this.dt = dt; const g = this.g, pl = g.player; for (const s of [...this.swings]) if (!s.update(dt)) this.swings.splice(this.swings.indexOf(s), 1); this.ways.update(dt);
    if (!this.job) return; this.t += dt; if (pl.dead || pl.stun > 0 || this.t > 9) return this.stop(); if (this.job.next().done) { this.job = null; pl.led = null; }
  }
  private *wait(s: number): Generator<null> { for (let t = 0; t < s; t += this.dt) yield null; }
  private *go(path: Step[], late = 4): Generator<null> { const pl = this.g.player; let t = 0; for (const s of path) { pl.led = { at: s.at, pace: s.pace, yaw: null }; while (pl.led && dist2(pl.pos.x, pl.pos.z, s.at.x, s.at.z) > 0.05 && t < late) { t += this.dt; yield null; } } pl.led = { at: { ...pl.pos }, pace: 1, yaw: null }; }
  private *turn(yaw: number, t = 0.25): Generator<null> { const pl = this.g.player; pl.led = { at: { ...pl.pos }, pace: 1, yaw }; yield* this.wait(t); }
  /** Walks along some points and then does something. */
  walk(path: Step[], then: () => void, before?: () => void) { const me = this; this.run((function* () { before?.(); yield* me.go(path); me.g.player.led = null; then(); })()); }

  // ---- Vehicles ------------------------------------------------------------
  /** A point of the vehicle's own space, out in the world. */
  private out(v: Vehicle, x: number, y: number, z: number): V3 { const b = v.pos, o = rotate(v.phys.body.rotation(), { x, y, z }); return { x: b.x + o.x, y: b.y + o.y, z: b.z + o.z }; }
  private into(v: Vehicle, p: V3) { const b = v.pos, q = v.phys.body.rotation(); return rotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, { x: p.x - b.x, y: p.y - b.y, z: p.z - b.z }); }
  private doorOf(v: Vehicle): Door | null { const n = modelOf(v); return n ? CAR_DOORS[n.split('/')[1]] : null; }
  /** Opens a door and keeps it open until told otherwise. */
  private open(v: Vehicle, side: Side) { let s = this.swings.find((q) => q.car === v && q.side === side); for (const o of this.swings.filter((q) => q.car === v && q !== s)) { o.drop(); this.swings.splice(this.swings.indexOf(o), 1); } if (this.g.bonnet.car === v) this.g.bonnet.drop(); if (!s) this.swings.push((s = new Swing(this.g, v, side))); s.to = 1; return s; }
  /** The vehicle key, or E beside a vehicle: get in, or out. */
  use() { const g = this.g; if (this.job) return; const v = g.player.vehicle; if (v) return this.leave(v); const n = g.nearVehicle(); if (n) this.enter(n); }
  private leave(v: Vehicle) {
    const g = this.g, pl = g.player, d = v.kind !== 'boat' ? this.doorOf(v) : null; if (!d || v.speed > 2.5 || v.speed < -2.5 || v.phys.grounded < 1) return g.toggleVehicle(); const was = v.pos; g.toggleVehicle(); const side: Side = this.into(v, pl.pos).x > 0 ? 1 : -1, s = this.open(v, side), to = { ...pl.pos }; void was; const me = this;
    this.run((function* () { const a = me.out(v, side * (d.half - 0.3), 0, (Math.max(d.back, -0.4) + pillar(d, d.belt)) / 2); pl.pos = { x: a.x, y: to.y, z: a.z }; pl.yaw = v.yaw + side * 1.57; pl.led = { at: { ...pl.pos }, pace: 1, yaw: pl.yaw }; pl.char.setVisible(false); while (!s.ready || s.k < 0.45) yield null; pl.char.setVisible(true); yield* me.go([{ at: to, pace: 1.9 }], 1.2); s.to = 0; })());
  }
  enter(v: Vehicle) {
    const g = this.g, pl = g.player, d = this.doorOf(v), was = v.driver, owner = was === 'traffic' && v.def.cls !== 'bike'; if (g.races.active || v.dead) return;
    if (!d) { /* no doors: bikes, boats, open cars */ if (was === 'traffic') this.rob(v, () => g.riders.fall(v, false)); else this.take(v); return; }
    const me = this, l = this.into(v, pl.pos), side: Side = owner || was === 'police' ? d.seat ?? 1 : l.x > 0 ? 1 : -1, mid = (Math.max(d.back, -0.5) + pillar(d, d.belt)) / 2, X = d.half + 0.62, stand = { x: side * X, z: mid - 0.25 }; if (owner || was === 'police') { v.phys.controls.throttle = 0; v.phys.controls.handbrake = true; }
    const P = (x: number, z: number): V3 => { const q = me.out(v, x, 0, z); return { ...q, y: g.groundY({ x: q.x, y: pl.pos.y + 0.3, z: q.z }) }; };
    this.run((function* () {
      /* round the nearer end when the door is on the far side */ const path: Step[] = [], L = v.length / 2 + 0.55; if (l.x * side < d.half * 0.8 && Math.abs(l.z) < L) { const e = l.z > mid ? L : -L; path.push({ at: P(-side * X, e), pace: 4.4 }, { at: P(side * X, e), pace: 4.4 }); } else if (l.x * side < d.half * 0.8) path.push({ at: P(side * X, Math.sign(l.z) * L), pace: 4.4 });
      path.push({ at: P(stand.x, stand.z), pace: path.length ? 4.4 : 2.6 }); if (owner) v.held = 6; yield* me.go(path, 3.2); if (dist2(pl.pos.x, pl.pos.z, me.out(v, stand.x, 0, stand.z).x, me.out(v, stand.x, 0, stand.z).z) > 1.6) return;
      yield* me.turn(v.yaw - side * 1.57, 0.12); pl.char.act('interact', 1.9); const s = me.open(v, side); while (!s.ready || s.k < 0.8) yield null;
      if (owner && v.driver === 'traffic') { /* somebody sits there */ me.rob(v, () => false); s.to = 0; return; }
      const seat = part(modelOf(v)!, partKeys(modelOf(v)!).includes('driver') ? 'driver' : 'body'), sit = me.out(v, side * Math.abs((seat.min[0] + seat.max[0]) / 2), 0, mid - 0.1); yield* me.go([{ at: { ...sit, y: pl.pos.y + 0.12 }, pace: 2.2 }], 0.5); pl.led = null; s.to = 0; me.take(v);
    })());
  }
  /** Sits down at the wheel. */
  private take(v: Vehicle) {
    const g = this.g, was = v.driver, parked = g.traffic.parked.includes(v), taken = (was === 'police' || parked) && !this.robbed.has(v); g.player.char.setVisible(true); g.board(v); if (!taken) return; this.robbed.add(v); g.state.count('stolen'); g.bus.emit('crime', { type: 'theft', at: v.pos });
    /* the owner may be close by */ if (parked && v.kind === 'car' && Math.random() < NOTICE) { const a = v.yaw + Math.PI + (Math.random() - 0.5) * 1.6, r = 9 + Math.random() * 6, x = v.pos.x + Math.sin(a) * r, z = v.pos.z + Math.cos(a) * r, y = g.groundY({ x, y: v.pos.y + 1, z }); if (Math.abs(y - v.pos.y) < 1.5 && g.cast.arrived && g.phys.ray({ x: v.pos.x, y: v.pos.y + 1.9, z: v.pos.z }, { x: x - v.pos.x, y: 0, z: z - v.pos.z }, 1) == null) this.claim(g.peds.owner(v, { x, y, z }, a + Math.PI), v, true); }
  }
  /** The driver comes out, and most of them will not have it. */
  private rob(v: Vehicle, fall: () => boolean) {
    const g = this.g; v.driver = 'none'; v.keep = true; Object.assign(v.phys.controls, { throttle: 0, steer: 0, brake: 0, handbrake: v.kind === 'car' }); this.robbed.add(v); g.state.count('stolen'); g.bus.emit('crime', { type: 'theft', at: v.pos }); const angry = Math.random() < DEFEND;
    if (fall()) { const p = g.peds.list[g.peds.list.length - 1]; if (angry) this.claim(p, v); else g.manners.say(p.c, 'Take it! Just leave me alone!'); return; } const d = this.doorOf(v), p = g.peds.owner(v, d ? this.out(v, (d.seat ?? 1) * (d.half + 0.15), 0.2, d.back + 0.1) : v.door(-1), v.yaw + 1.57); g.player.jolt(Math.sin(v.yaw + 1.57) * 2.2, Math.cos(v.yaw + 1.57) * 2.2); if (angry) this.claim(p, v); else { p.mode = 'flee'; g.manners.say(p.c, 'Help! They are taking my car!'); }
  }
  private claim(p: Ped, v: Vehicle, away = false) { p.mode = 'fight'; p.t = 16; p.car = v; p.hitCd = away ? 0 : 0.7; const L = away ? ['Hey! That is my car!', 'Stop! Get out of my car!', 'Oi! Where are you going with that?'] : ['Hey! Get your hands off my car!', 'What do you think you are doing?', 'You are not taking my car!']; this.g.manners.say(p.c, L[Math.floor(Math.random() * L.length)]); }
  /** An owner has caught up with the car and pulls the player out of it. */
  yank(p: Ped) { const g = this.g, v = p.car!, pl = g.player; if (pl.vehicle !== v) return; this.stop(); g.toggleVehicle(); const d = this.doorOf(v); if (d) { const s = this.open(v, this.into(v, pl.pos).x > 0 ? 1 : -1); setTimeout(() => (s.to = 0), 900); } const dx = pl.pos.x - v.pos.x, dz = pl.pos.z - v.pos.z, L = Math.hypot(dx, dz) || 1; pl.shove((dx / L) * 3.4, 2.2, (dz / L) * 3.4, 0.8); g.hurt(5, true, true); g.manners.say(p.c, 'Out! Get out!'); if (!this.warned.has(v)) { this.warned.add(v); g.toast('The owner pulled you out. Drive off faster, or settle it', 'bad'); } }
  /** What E does beside a vehicle. `close` only when the door is at hand. */
  option(close: boolean): Option | null {
    const g = this.g; if (this.job || g.player.vehicle || g.inside || g.player.swimming) return null; const v = g.nearVehicle(); if (!v) return null; if (close) { const d = this.doorOf(v), l = this.into(v, g.player.pos); if (!d || Math.abs(Math.abs(l.x) - d.half) > 1 || l.z > d.front + 0.3 || l.z < Math.max(d.back, -0.9) - 0.4) return null; }
    return { text: `${v.driver === 'traffic' ? 'Take' : 'Get in'} the ${v.def.name}`, run: () => this.enter(v) };
  }

  // ---- Buildings -------------------------------------------------------------
  /** Goes in at the nearest door. False when there is none here, or while already on the way through. */
  through(then: () => void): boolean {
    const g = this.g, pl = g.player; if (this.inward) return false; if (g.inside || pl.vehicle || pl.deck || pl.carried || pl.dead || this.job) return false; const w = this.ways.near(pl.pos); if (!w) return false; const me = this, P = (o: number): V3 => ({ x: w.x + Math.sin(w.yaw) * o, y: pl.pos.y, z: w.z + Math.cos(w.yaw) * o });
    this.from = { pos: { ...pl.pos }, yaw: w.yaw + Math.PI, way: w }; const call = () => { me.inward = true; try { then(); } finally { me.inward = false; } };
    this.run((function* () { const far = dist2(pl.pos.x, pl.pos.z, w.x, w.z); me.ways.open(w); if (far > 1.1) yield* me.go([{ at: P(0.95), pace: 2.6 + Math.max(0, far - 3) * 0.5 }], 3); yield* me.turn(w.yaw + Math.PI, 0.1); while (!me.ways.ready(w)) yield null; call(); yield* me.go([{ at: P(-0.55), pace: 2.4 }], 0.7); const t0 = me.t; while (!g.inside && me.t < t0 + 2) yield null; me.ways.shut(w); })()); return true;
  }
  /** Back out into the street through the same door. */
  emerge() { const f = this.from, g = this.g, pl = g.player; this.from = null; if (!f) return false; const w = f.way, me = this, y = g.groundY({ x: w.x, y: f.pos.y + 0.3, z: w.z }); this.ways.open(w, true); pl.teleport({ x: w.x - Math.sin(w.yaw) * 0.2, y: Math.min(y, f.pos.y + 0.4), z: w.z - Math.cos(w.yaw) * 0.2 }, w.yaw); g.camera.yaw = w.yaw; this.run((function* () { yield* me.go([{ at: { x: w.x + Math.sin(w.yaw) * 1.7, y: f.pos.y, z: w.z + Math.cos(w.yaw) * 1.7 }, pace: 2.4 }], 1.6); me.ways.shut(w); })()); return true; }
  /** The first steps into a room. */
  arrive(to: V3) { const me = this; this.run((function* () { yield* me.go([{ at: to, pace: 2.2 }], 1); })()); }
  reset() { this.stop(); for (const s of this.swings) s.drop(); this.swings = []; this.from = null; }
  face(x: number, z: number) { const p = this.g.player; p.yaw += wrapAngle(Math.atan2(x - p.pos.x, z - p.pos.z) - p.yaw); }
}
