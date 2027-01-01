import type { Game } from './game';
import type { Option } from './interact';
import { Quaternion, type InstancedMesh } from '../gfx/babylon';
import { RAPIER, GROUPS } from '../physics/physics';
import { ENTRY } from '../world/airport';
import { AIRFIELDS, CITY, arrivals, into, outOf, type Airfield } from '../world/airfields';
import { BOATS, GATES, boatAt, bound, mmss, number, planeAt, sails, type Boat, type BoatAt, type PlaneAt } from '../world/timetable';
import { LINER, RUN, STEPS, airstairs, boom, catamaran, gear, hatch, liner, plank, tug } from '../world/liner';
import { isleById, type IsleId } from '../world/trip';
import { clamp, dist2, smooth, type V3 } from '../core/math';
import { cash } from '../ui/hud';
import { Crowd, type Extra } from '../resort/crowd';

type Box = ReturnType<Game['phys']['world']['createCollider']>;
interface Jet { body: InstancedMesh; legs: InstancedMesh; door: InstancedMesh; stairs: InstancedMesh; ramp: Box[]; hull: Box[]; at: PlaneAt; folded: number }
interface Ship { b: Boat; m: InstancedMesh; way: InstancedMesh; hull: Box; at: BoatAt; wake: number }
const Y = 7.05, HP = Math.PI / 2;
const at = (x: number, z: number, yaw: number, skin: string, v = 0, o: Partial<Extra> = {}, y = Y): Extra => ({ x, y, z, yaw, skin, v, ...o });
/** Staff and travellers at an airport. */
const FOLK: Extra[] = [
  ...GATES.map((q, i) => at(q.x + 19.4, q.z + 4, -HP, 'worker', i, { name: 'Ground crew', line: 'Mind the engines. Use the stairs while the door is open.' })), ...[129, 167].map((z, i) => at(-580, z, HP, 'worker', i + 1, { way: [[-580, z], [-566, z - 1], [-574, z + 2]] })),
  at(-563, 120, HP, 'men/Suit', 1, { way: [[-563, 120], [-563, 172], [-561.5, 190], [-563, 150]] }), at(-562, 186, HP, 'women/Casual', 1, { way: [[-562, 186], [-576, 177], [-563, 168], [-562, 140]] }), at(-562, 205, -HP, 'male-e', 2, { talk: true }), at(-562.9, 205.9, 2.4, 'female-d', 1, { talk: true }), at(-562, 232, -HP, 'women/Smart', 1, { name: 'Airline clerk', line: 'Every flight is on the clock. The board at the airfield shows what leaves next.' }),
  at(-495.3, 160, HP, 'men/Police', 0, { name: 'Gate guard', line: 'The barrier opens by itself. Keep off the runway when something is landing.' }), at(-528, 184, HP, 'male-b', 2, { way: [[-528, 184], [-528, 238]] }), at(-527, 236, HP, 'female-a', 3, { way: [[-527, 236], [-527, 190], [-528.5, 212]] }),
];
/** On the quay and at the race track. */
const TOWN: Extra[] = [
  at(-222, 951, 0, 'female-d', 2, { name: 'Passenger', line: 'The Tern goes to Halcyon Isle and back all day.' }, 1.6), at(-223.2, 951.6, 1.2, 'male-e', 3, { talk: true }, 1.6), at(-206, 951.5, 0, 'worker', 2, { name: 'Dockhand', line: 'Wait for the gangway, then step aboard.' }, 1.6), at(-236, 948.5, HP, 'women/Casual', 2, { way: [[-236, 948.5], [-165, 948.5]] }, 1.6), at(-170, 950.5, -HP, 'men/Polo', 1, { way: [[-170, 950.5], [-228, 949.5]] }, 1.6),
  at(514, -66, 0, 'worker', 3, { name: 'Mechanic', line: 'Brake before the bend, not in it.' }), at(526, -65, 2.6, 'men/Polo', 2, { talk: true }), at(527, -66, -0.6, 'male-b', 1, { talk: true }), at(508, -64, HP, 'female-a', 2, { way: [[508, -64], [534, -62]] }),
];
/** One airport at work: airliners that come and go by the clock, baggage trains, the barrier at the gate, and people. */
class Port {
  private jets: Jet[] = []; private carts: InstancedMesh[] = []; private booms: InstancedMesh[] = []; private lift = [0, 0]; private cartT = [0, 62]; private was = true;
  private folk: Crowd; constructor(private g: Game, readonly f: Airfield) { this.folk = new Crowd(g, 75); }
  /** Seconds on the clock that the trains keep too. */ private get now() { return this.g.time + this.f.ahead; }
  private plane(k: number) { return planeAt(k, this.now); }
  private bound(p: PlaneAt): IsleId { return this.f === CITY ? bound(p) : 'main'; }
  private number(p: PlaneAt) { return this.f === CITY ? number(p) : `IC ${301 + AIRFIELDS.indexOf(this.f) * 60 + (p.flight % 60)}`; }
  private turn(m: InstancedMesh, yaw: number, pitch = 0, roll = 0) { (m.rotationQuaternion ??= new Quaternion()).copyFrom(Quaternion.RotationYawPitchRoll(yaw + this.f.yaw, pitch, roll)); }
  /** Where a point of the parked aircraft is: to its left, up, and towards the nose. */
  private of(k: number, x: number, y: number, z: number): V3 { const p = GATES[k]; /* the nose points east, so its left is north */ return { x: p.x + z, y: Y + y, z: p.z - x }; }
  /** From the measures of the city airport, in which everything here is worked out, to the world. */
  private w(p: V3): V3 { const o = outOf(this.f, p.x, p.z); return { x: o.x, y: p.y + this.f.top - 7, z: o.z }; }
  private home(p: V3): V3 { const o = into(this.f, p.x, p.z); return { x: o.x, y: p.y - this.f.top + 7, z: o.z }; }
  private put(m: InstancedMesh, x: number, y: number, z: number) { const p = this.w({ x, y, z }); m.position.set(p.x, p.y, p.z); }
  private box(x: number, y: number, z: number, hx: number, hy: number, hz: number) { const p = this.w({ x, y, z }), a = this.f.yaw / 2; return this.g.phys.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(p.x, p.y, p.z).setRotation({ x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) }).setCollisionGroups(GROUPS.static)); }
  private jet(k: number): Jet {
    const b = this.g.bank, d = LINER.door, j: Jet = { body: b.instance('liner', liner), legs: b.instance('liner-gear', gear), door: b.instance('liner-door', hatch), stairs: b.instance('airstairs', (g) => airstairs(g)), ramp: [], hull: [], at: this.plane(k), folded: 0 }, C = (x: number, y: number, z: number, hx: number, hy: number, hz: number) => { const p = this.of(k, x, y, z); return this.box(p.x, p.y, p.z, hz, hy, hx); };
    j.hull = [C(0, 3.5, 0, 1.75, 1.8, 15), C(0, 1, 11.2, 0.4, 1, 0.4), ...[-1, 1].flatMap((s) => [C(s * 2.5, 1.2, -1.2, 0.5, 1.2, 0.5), C(s * 4.7, 1.75, 2.4, 0.95, 0.95, 2.3)])]; const e = 1.35 + STEPS * RUN, len = Math.hypot(e - 1.1, d.y), m = this.of(k, d.x + (e + 1.1) / 2, d.y / 2 - 0.06, d.z), a = Math.atan2(d.y, e - 1.1), o = this.w(m), cy = Math.cos(this.f.yaw / 2), sy = Math.sin(this.f.yaw / 2), sa = Math.sin(a / 2), ca = Math.cos(a / 2); /* a slope under the steps, and the landing */
    j.ramp = [C(d.x + 0.6, d.y - 0.1, d.z, 0.62, 0.1, 0.75), this.g.phys.world.createCollider(RAPIER.ColliderDesc.cuboid(0.75, 0.06, len / 2).setTranslation(o.x, o.y, o.z).setRotation({ x: -sa * cy, y: ca * sy, z: sa * sy, w: ca * cy }).setCollisionGroups(GROUPS.static)), ...[-0.8, 0.8].map((s) => C(d.x + 1.6, d.y / 2 + 0.4, d.z + s, 1.6, d.y / 2 + 0.4, 0.04))]; return j;
  }
  /** Moves everything, and answers how loud the engines are. */
  update(dt: number): number {
    const g = this.g, f = this.home({ ...g.focus, y: 0 }), e = this.home(g.camera.eye), port = !g.inside && dist2(f.x, f.z, -640, 150) < 2600 && g.airstrips.ready(this.f.id), racing = this.f === CITY && g.races.active && g.races.def?.where === 'airfield'; let loud = 0; if (!port && !this.was) return 0; this.was = port;
    if (port && !this.jets.length && dist2(f.x, f.z, -640, 150) < 1500) { this.jets = GATES.map((_, k) => this.jet(k)); this.carts = [0, 1].flatMap(() => [g.bank.instance('tug', (q) => tug(q)), g.bank.instance('tugcart', (q) => tug(q, true)), g.bank.instance('tugcart', (q) => tug(q, true))]); this.booms = [0, 1].map(() => g.bank.instance('boom', boom)); }
    this.jets.forEach((j, k) => {
      const p = (j.at = this.plane(k)), d = Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z), seen = port && p.phase !== 'away' && !racing && d < 2200 && !(g.sea.on?.v.craft === 'jet' && p.phase !== 'gate'), parked = p.phase === 'gate', w = LINER.door; if (j.body.isEnabled() !== seen) j.body.setEnabled(seen); for (const c of j.hull) c.setEnabled(parked && seen); const ready = parked && seen && p.left > 5 && p.left < 118; for (const c of j.ramp) c.setEnabled(ready);
      if (!seen) { for (const m of [j.legs, j.door, j.stairs]) m.setEnabled(false); return; } this.put(j.body, p.x, p.y, p.z); this.turn(j.body, p.yaw, p.pitch, p.roll); const up = p.y - Y > 24 && p.phase === 'climb'; j.legs.setEnabled(!up); j.legs.position.copyFrom(j.body.position); this.turn(j.legs, p.yaw, p.pitch, p.roll);
      /* the door swings out and lies against the side; the stairs roll up once it stands still */ const open = parked ? smooth(1, 3, p.left) * smooth(118, 115, p.left) : 0, c = Math.cos(p.yaw), s = Math.sin(p.yaw), at = (x: number, y: number, z: number) => ({ x: p.x + x * c + z * s, y: p.y + y, z: p.z - x * s + z * c }), near = d < 260 && p.y < Y + 1; j.door.setEnabled(near); const h = at(w.x + 0.04 + open * 0.1, w.y + 1.05, w.z + 0.5 + open * 0.06); this.put(j.door, h.x, h.y, h.z); this.turn(j.door, p.yaw + open * -3.05 * 1); const back = parked ? 1 - smooth(5, 9, p.left) * smooth(119, 115, p.left) : 1, q = at(w.x + 0.04 + back * 7, w.y, w.z); j.stairs.setEnabled(parked && near); this.put(j.stairs, q.x, q.y, q.z); this.turn(j.stairs, p.yaw);
      if (p.phase !== 'gate') { const power = p.phase === 'roll' || p.phase === 'climb' ? 1 : p.phase === 'land' ? 0.55 : p.phase === 'brake' ? 0.8 : 0.3; loud = Math.max(loud, power * clamp(1 - d / (power > 0.5 ? 620 : 150), 0, 1)); this.clear(p); } if (p.phase === 'brake' && p.left > 11.6 && d < 500) for (const x of [-2.5, 2.5]) g.fx.dust(this.w({ x: p.x + x, y: Y + 0.1, z: p.z - 1 }), { x: 0, y: 1, z: 0 });
    });
    if (this.jets.length) this.ground(dt, port); if (!port || e.y > Y + 60) { if (this.folk.live.length) this.folk.clear(); } else { if (!this.folk.list.length && this.jets.length) this.folk.list = FOLK.map((q) => { const o = outOf(this.f, q.x, q.z), b = this.f.top + 1; return { ...q, x: o.x, z: o.z, yaw: q.yaw + this.f.yaw, way: q.way?.map(([x, z]) => { const w = outOf(this.f, x, z); return [w.x, w.z] as [number, number]; }), y: g.groundY({ x: o.x, y: b, z: o.z }) + 0.02 }; }); this.folk.update(dt); } return loud;
  }
  /** Nobody stays in the way of a moving aircraft. */
  private clear(p: PlaneAt) { const g = this.g, pl = g.player; if (p.y > Y + 3) return; const me = this.home(pl.pos), push = (x: number, z: number) => { const c = Math.cos(this.f.yaw), s = Math.sin(this.f.yaw); return { x: x * c + z * s, z: z * c - x * s }; }; const hit = (x: number, z: number, r: number) => { const dx = x - p.x, dz = z - p.z, c = Math.cos(p.yaw), s = Math.sin(p.yaw), a = dx * c - dz * s, b = dx * s + dz * c; return Math.abs(b) < 15 + r && Math.abs(a) < 2 + r ? { x: Math.sign(a || 1) * c, z: -Math.sign(a || 1) * s } : null; }; if (!pl.vehicle && !pl.dead && !pl.carried) { const o = hit(me.x, me.z, 0.5); if (o && me.y < Y + 4 && pl.stun <= 0) { const w = push(o.x, o.z); pl.shove(w.x * (6 + p.speed * 0.1), 4, w.z * (6 + p.speed * 0.1), 1); g.hurt(8 + p.speed * 0.5); } } for (const v of g.fleet.list) { const q = this.home(v.pos); if (Math.abs(q.x - p.x) > 22 || Math.abs(q.z - p.z) > 22 || q.y > Y + 5) continue; const o = hit(q.x, q.z, 1.6); if (o) { const w = push(o.x, o.z); v.phys.body.setLinvel({ x: w.x * 11, y: 2.5, z: w.z * 11 }, true); } } }
  /** Baggage trains and the barrier at the entrance. */
  private ground(dt: number, port: boolean) {
    const g = this.g, e = this.home(g.camera.eye), cars = g.fleet.list.map((v) => this.home(v.pos)), me = this.home(g.player.pos), seen = port && dist2(e.x, e.z, -566, 150) < 420; [0, 1].forEach((i) => { const L = [[-566.5, 96], [-566.5, 262], [-571, 262], [-571, 96]], len = 166 * 2 + 9, at = (s: number) => { s = ((s % len) + len) % len; if (s < 166) return { x: L[0][0], z: 96 + s, yaw: 0 }; if (s < 170.5) { const a = ((s - 166) / 4.5) * Math.PI; return { x: -568.75 + Math.cos(a) * 2.25, z: 262 + Math.sin(a) * 2.25, yaw: -a }; } if (s < 336.5) return { x: L[2][0], z: 262 - (s - 170.5), yaw: Math.PI }; const a = Math.PI + ((s - 336.5) / 4.5) * Math.PI; return { x: -568.75 + Math.cos(a) * 2.25, z: 96 + Math.sin(a) * 2.25, yaw: -a }; }; const head = at(this.cartT[i] * 1), stop = [...cars, me].some((q) => { const dx = q.x - head.x, dz = q.z - head.z, a = dx * Math.sin(head.yaw) + dz * Math.cos(head.yaw), b = Math.abs(dx * Math.cos(head.yaw) - dz * Math.sin(head.yaw)); return a > -1 && a < 5 && b < 1.5 && Math.abs(q.y - Y) < 3; }); const other = this.cartT[1 - i], gap = (((other - this.cartT[i]) % len) + len) % len; if (!stop && gap > 14) this.cartT[i] += dt * 3.6; for (let k = 0; k < 3; k++) { const m = this.carts[i * 3 + k], q = at(this.cartT[i] - k * 3); if (m.isEnabled() !== seen) m.setEnabled(seen); if (seen) { this.put(m, q.x, Y, q.z); this.turn(m, q.yaw); } } });
    const near = port && dist2(e.x, e.z, ENTRY.x, ENTRY.z) < 260; this.booms.forEach((m, i) => { const k = i ? 1 : -1, z = ENTRY.z + k * 1.4, mid = ENTRY.z + k * 6; const want = [me, ...cars].some((q) => Math.abs(q.x - ENTRY.x) < 15 && Math.abs(q.z - mid) < 6.5) ? 1 : 0; this.lift[i] = clamp(this.lift[i] + Math.sign(want - this.lift[i]) * dt * 1.1, 0, 1); if (Math.abs(want - this.lift[i]) < dt) this.lift[i] = want; if (m.isEnabled() !== near) m.setEnabled(near); this.put(m, ENTRY.x + 1.6, Y + 1.05, z); this.turn(m, k > 0 ? 0 : Math.PI, -smooth(0, 1, this.lift[i]) * 1.45); });
  }
  /** Boards whatever stands ready close by. */
  option(): Option | null {
    const g = this.g, p = g.player.pos;
    for (const j of this.jets) { const k = this.jets.indexOf(j), a = j.at; if (a.phase !== 'gate' || a.left < 7 || a.left > 114) continue; const d = LINER.door, foot = this.w(this.of(k, d.x + 1.35 + STEPS * RUN + 0.5, 0, d.z)), top = this.w(this.of(k, d.x + 1, 0, d.z)), to = isleById(this.bound(a)), me = this.f.id; if (dist2(foot.x, foot.z, p.x, p.z) > 3.2 && dist2(top.x, top.z, p.x, p.z) > 2) continue; const steps = [{ at: { ...foot, y: g.groundAt(foot.x, foot.z) }, pace: 3 }, { at: this.w(this.of(k, d.x + 1.1, d.y + 0.03, d.z)), pace: 2.4 }, { at: this.w(this.of(k, d.x - 0.7, d.y + 0.03, d.z)), pace: 1.8 }]; return { text: `Board ${this.number(a)} to ${to.name}, ${cash(g.travel.fare(me, to.id, 'flight'))}. Leaves in ${mmss(a.left)}`, run: () => g.travel.go(to.id, 'flight', (then) => g.entry.walk(steps, then)) }; }
    const q = this.folk.nearest(2); return q?.e.line ? { text: `Talk to the ${q.e.name!.toLowerCase()}`, run: () => { q.c.act('talk', 1); g.toast(`${q.e.name}: ${q.e.line}`, 'info'); } } : null;
  }
  /** What leaves next from here. */
  board(): { name: string; note: string; run: () => void }[] {
    const g = this.g; return GATES.map((_, k) => ({ k, p: this.plane(k) })).filter((o) => o.p.phase === 'gate').map((o) => ({ name: `${this.number(o.p)} to ${isleById(this.bound(o.p)).name}`, note: `Stand ${o.k + 1}, leaves in ${mmss(o.p.left)}. Shows the way to the aircraft.`, run: () => { const f = this.w(this.of(o.k, LINER.door.x + 1.35 + STEPS * RUN + 0.5, 0, LINER.door.z)); g.travel.head({ name: `Stand ${o.k + 1}`, x: f.x, z: f.z }); } }));
  }
}
/** The airports of all islands, and the harbour: ferries that come and go by the clock, and can be boarded while they stand. */
export class Skyport {
  private ports: Port[]; private ships: Ship[] = []; private noise = 0; private folk: Crowd;
  constructor(private g: Game) { this.folk = new Crowd(g, 75); this.folk.list = []; this.ports = [CITY, ...AIRFIELDS].map((f) => new Port(g, f)); }
  private get now() { return this.g.time; }
  private turn(m: InstancedMesh, yaw: number, pitch = 0, roll = 0) { (m.rotationQuaternion ??= new Quaternion()).copyFrom(Quaternion.RotationYawPitchRoll(yaw, pitch, roll)); }
  private box(x: number, y: number, z: number, hx: number, hy: number, hz: number) { return this.g.phys.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setCollisionGroups(GROUPS.static)); }
  update(dt: number) {
    const g = this.g, f = g.focus, port = !g.inside && Math.abs(f.x) < 1700 && Math.abs(f.z) < 1700, loud = Math.max(...this.ports.map((p) => p.update(dt)));
    if (g.sea.on?.v.craft === 'jet') this.noise = 0; else if (this.noise !== loud && (loud > 0 || this.noise > 0)) { this.noise = loud; g.audio.jet(loud); } this.sea(this.now, port);
    if (!port || g.camera.eye.y > Y + 60) { if (this.folk.live.length) this.folk.clear(); } else { if (!this.folk.list.length && this.ships.length) this.folk.list = TOWN.map((e) => ({ ...e, y: g.groundY({ x: e.x, y: e.y + 0.6, z: e.z }) + 0.02 })); this.folk.update(dt); }
  }
  private sea(t: number, port: boolean) {
    const g = this.g, e = g.camera.eye, sail = g.sea.on; if (!this.ships.length) { if (!port || g.time < 2) return; this.ships = BOATS.map((b): Ship => ({ b, m: g.bank.instance('catamaran', catamaran), way: g.bank.instance('gangplank', plank), hull: this.box(b.berth.x, 2.2, b.berth.z, 17, 2.6, 4.7), at: boatAt(b, t), wake: 0 })); }
    for (const s of this.ships) { const p = (s.at = boatAt(s.b, t)), d = dist2(p.x, p.z, e.x, e.z), here = p.at === 'main', seen = !g.inside && !g.sky.underwater && d < 1700 && !(sail && sail.v.craft === 'ferry' && dist2(sail.pose.x, sail.pose.z, p.x, p.z) < 70); if (s.m.isEnabled() !== seen) s.m.setEnabled(seen); s.hull.setEnabled(here && !sail); const lie = seen && here && p.left > 3 && d < 300; if (s.way.isEnabled() !== lie) s.way.setEnabled(lie); if (!seen) continue;
      const a = Math.sin(t * 0.7 + s.b.berth.x) * 0.012, run = clamp(p.speed / 22, 0, 1); s.m.position.set(p.x, Math.sin(t * 0.9 + s.b.berth.x) * 0.05 * (here ? 0.5 : 1) + run * 0.25, p.z); this.turn(s.m, p.yaw, a - run * 0.025, Math.sin(t * 0.55 + s.b.berth.z) * 0.014); if (lie) { s.way.position.set(s.b.berth.x - 2, this.deck(s.b) + 0.06, s.b.berth.z - 7.3); this.turn(s.way, 0); }
      if (p.speed > 5 && d < 500) { s.wake -= g.engine.getDeltaTime() / 1000; if (s.wake <= 0) { s.wake = 0.07; for (const k of [-3.5, 3.5]) { const c = Math.cos(p.yaw), n = Math.sin(p.yaw); g.fx.splash({ x: p.x + c * k - n * 18, y: 0.15, z: p.z - n * k - c * 18 }, 5); } } } if (here && p.left < 3.1 && p.left > 3 && d < 250) g.audio.shipHorn(); }
  }
  private deck(b: Boat) { return b.berth.z > 1000 ? 3.4 : 1.6; }

  /** Boards whatever stands ready close by. */
  option(): Option | null {
    const g = this.g, pl = g.player, p = pl.pos; if (pl.vehicle || pl.deck || g.story.run || g.sea.on) return null; for (const q of this.ports) { const o = q.option(); if (o) return o; }
    for (const s of this.ships) { const a = s.at, b = s.b.berth, y = this.deck(s.b), x = b.x - 2; if (a.at !== 'main' || a.left < 4 || dist2(x, b.z - 7.6, p.x, p.z) > 4 || Math.abs(p.y - y) > 1.5) continue; const to = isleById(a.to); return { text: `Board the ${s.b.name} to ${to.name}, ${cash(g.travel.fare('main', to.id, 'ferry'))}. Leaves in ${mmss(a.left)}`, run: () => g.travel.go(to.id, 'ferry', (then) => g.entry.walk([{ at: { x, y, z: b.z - 7.6 }, pace: 3 }, { at: { x, y: Math.max(y, 2.15) + 0.02, z: b.z - 3.2 }, pace: 2.2 }], then)) }; }
    const q = this.folk.nearest(2); return q?.e.line ? { text: `Talk to the ${q.e.name!.toLowerCase()}`, run: () => { q.c.act('talk', 1); g.toast(`${q.e.name}: ${q.e.line}`, 'info'); } } : null;
  }
  /** What leaves next, for the boards at an airport and at the marina. */
  flights(id: string) { return this.ports.find((p) => p.f.id === id)!.board(); }
  /** Where somebody who has flown in steps out. */
  arrival(id: string) { const f = this.ports.find((p) => p.f.id === id)!.f, a = arrivals(f); return { ...a, y: this.g.groundAt(a.x, a.z, f.top) + 0.05 }; }
  ferries(): { name: string; note: string; run: () => void }[] {
    const g = this.g, t = this.now;
    return BOATS.flatMap((b) => b.calls.map((to) => ({ b, to, w: sails(b, to, t) }))).sort((a, c) => a.w - c.w).slice(0, 3).map(({ b, to, w }) => ({ name: `${b.name} to ${isleById(to).name}`, note: `Leaves in ${mmss(w)} from the ${b.berth.z > 1000 ? 'end of the pleasure pier' : 'marina jetty'}. Shows the way.`, run: () => g.travel.head({ name: `${b.name}'s berth`, x: b.berth.x - 2, z: b.berth.z - 8 }) }));
  }
}
