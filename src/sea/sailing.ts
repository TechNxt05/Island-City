import { Quaternion, TransformNode, type InstancedMesh, type Mesh } from '../gfx/babylon';
import type { Game } from '../game/game';
import type { Option } from '../game/interact';
import { Statics } from '../world/statics';
import { Crowd, type Extra } from '../resort/crowd';
import { ISLES, isleById, roomy, seaWay, type IsleId } from '../world/trip';
import { SHIP, aboard } from '../resort/plan';
import { clamp, damp, lerp, rotate, smooth, wrapAngle, type V3 } from '../core/math';
import { Frame, type Pose } from './frame';
import { Course, Flight, JetFlight, sail, tourOf } from './course';
import { gear, liner, wings } from '../world/liner';
import type { Seat } from './ferry';


export type Craft = 'ferry' | 'plane' | 'jet' | 'ship'; const flies = (c: Craft) => c === 'plane' || c === 'jet';
/** Pose of the great ship at the quay. */
export const QUAY = { x: SHIP.x, y: 0, z: SHIP.z, yaw: -Math.PI / 2 };
export interface Cruise { id: string; name: string; note: string; past: IsleId[] }
export const CRUISES: Cruise[] = [
  { id: 'near', name: 'Halcyon and Veyra', note: 'Past four parks and a white castle. You land on Veyra, under its snowy mountain.', past: ['hal', 'vey'] },
  { id: 'dunes', name: 'Round to the dunes', note: 'Past the snowy mountain. You land on Qadira, the island of sand.', past: ['vey', 'qad'] },
  { id: 'towns', name: 'Ten towns', note: 'Past four parks. You land on Meridia, where ten small towns share one island.', past: ['hal', 'mer'] },
  { id: 'far', name: 'Lanterns and wonders', note: 'Past the canal city. You land on Mirabilia, the isle of wonders.', past: ['lan', 'mir'] },
  { id: 'wild', name: 'Forest and dinosaurs', note: 'Past the great trees of Sylvara. You land on Dino Island.', past: ['syl', 'dino'] },
];
interface Vessel { craft: Craft; frame: Frame; seen: Frame; root: TransformNode; meshes: { m: Mesh; frozen: boolean }[]; folk: Crowd | null; seats: Seat[]; stern: number; half: number; long: number; high: number }
interface Trip { /** The round trip to go back to after a turn at the wheel. */ tour: Course | null; v: Vessel; to: IsleId | null; title: string; course: Course; s: number; speed: number; top: number; pose: Pose; was: Pose; t: number; steer: boolean; out: boolean; ending: boolean; /** The wheels are on the ground again. */ touched?: boolean; /** Keep the first view while landing. */ plain?: boolean; film?: boolean; /** The side it is seen from, with the island behind. */ side?: number; foot: Game['camera']['foot'] }
/** Journeys that are really made: by ferry, by seaplane and on the cruise ship, with the player free to walk about on board. */
export class Sailing {
  on: Trip | null = null; private made: Partial<Record<Craft, Vessel>> = {}; private busy = false; private look = { yaw: 0, pitch: 0.25 }; private props: InstancedMesh[] = []; private spinning = 0; private foam = 0;
  constructor(private g: Game) {}
  /** Whether the great ship is out at sea. */ get away() { return this.on?.v.craft === 'ship'; }
  /** Where something on board really is just now. */
  out(p: V3): V3 { return this.on ? this.on.v.seen.out(p) : p; }
  /** The boat the player stands on, for dolphins that like to race it. */
  get boat() { const o = this.on; return o && !flies(o.v.craft) ? { kind: 'boat', speed: Math.min(o.speed, 24), yaw: o.pose.yaw, pos: o.pose, def: { craft: { half: { x: o.v.half, z: o.v.long } } } } : null; }
  /** What its engines sound like. */
  get sound() { const o = this.on; return o && o.v.craft !== 'jet' && !this.g.paused ? { id: -7, def: { engine: o.v.craft === 'plane' ? 'prop' : 'boat', craft: { top: o.v.craft === 'plane' ? 60 : 50 } }, speed: o.speed, rev: 0.3, loud: o.v.craft === 'plane' ? 0.4 : 0.16 } : null; }

  /** Builds the vessel the first time it is needed. */
  private async ready(craft: Craft): Promise<Vessel | null> {
    const had = this.made[craft], g = this.g; if (had) return had;
    const wrap = (home: V3 & { yaw: number }, list: Mesh[], folk: Extra[] | null, seats: Seat[], size: Pick<Vessel, 'stern' | 'half' | 'long' | 'high'>): Vessel => { const frame = new Frame(home), seen = new Frame(home), root = new TransformNode('vessel-' + craft, g.scene); root.rotationQuaternion = new Quaternion(); const meshes = list.flatMap((m) => [m, ...m.getLODLevels().flatMap((l) => (l.mesh ? [l.mesh] : []))]).map((m) => ({ m, frozen: true })); let crowd: Crowd | null = null; if (folk) { crowd = new Crowd(g, 60); crowd.list = folk; crowd.frame = seen; } return (this.made[craft] = { craft, frame, seen, root, meshes, folk: crowd, seats, ...size }); };
    if (craft === 'ship') { if (!(await g.resort.ensureShip())) return null; g.resort.crew.frame = null; return wrap(QUAY, g.resort.shipMeshes, null, [], { stern: -SHIP.len, half: SHIP.half, long: SHIP.len, high: 9 }); }
    try {
      const s = new Statics(g.phys), mats = { ...g.mats, world: g.mats.deck } as typeof g.mats, build = async (gen: Generator<null>) => { for (const _ of gen) { void _; await new Promise((r) => setTimeout(r)); } const l = s.build(g.scene, mats, 400); g.addCells(l, true); return l; };
      if (craft === 'ferry') { const f = await import('./ferry'); return wrap(f.FERRY, await build(f.buildFerry(s)), f.FERRY_FOLK, f.FERRY_SEATS, { stern: -17, half: 4.8, long: 18, high: 4 }); }
      if (craft === 'jet') { const j = await import('./jet'), v = wrap(j.JET, await build(j.buildJet(s)), j.JET_FOLK, j.JET_SEATS, { stern: -6, half: 1.8, long: 15, high: 5.4 }); this.place = j.JET_PLACE; this.outer = [g.bank.instance('liner-wings', wings), g.bank.instance('liner', liner), g.bank.instance('liner-gear', gear)].map((m) => { m.parent = v.root; m.setEnabled(false); return m; }); return v; }
      const p = await import('./plane'), v = wrap(p.PLANE, await build(p.buildPlane(s)), p.PLANE_FOLK, p.PLANE_SEATS, { stern: -4, half: 1.5, long: 8, high: 2.5 }); this.props = p.HUBS.map((h) => { const m = g.bank.instance('sea-prop', p.propeller); m.parent = v.root; m.position.set(h.x - p.PLANE.x, h.y, h.z - p.PLANE.z); m.setEnabled(false); return m; }); return v;
    } catch (e) { console.warn('The boat did not load', e); return null; }
  }
  /** Lets the picture of a vessel follow its frame, or puts it back at rest. */
  private free(v: Vessel, on: boolean) { const h = v.frame.home; for (const q of v.meshes) { const m = q.m; m.unfreezeWorldMatrix(); m.parent = on ? v.root : null; if (on) m.position.set(-h.x, -h.y, -h.z); else m.position.set(0, 0, 0); if (!on) { m.computeWorldMatrix(true); m.freezeWorldMatrix(); } } if (v.craft === 'plane') for (const p of this.props) p.setEnabled(on); if (v.craft === 'jet') { for (const q of v.meshes) q.m.setEnabled(true); this.outer[0].setEnabled(on); this.outer[1].setEnabled(false); this.outer[2].setEnabled(false); if (!on) this.g.audio.jet(0); } }
  /** Wings of the airliner, and all of it for the view from outside. */ private outer: InstancedMesh[] = []; private place = 0;
  private show(v: Vessel) { const p = v.seen.at, q = v.seen.q; v.root.position.set(p.x, p.y, p.z); v.root.rotationQuaternion!.set(q.x, q.y, q.z, q.w); /* the frame turns things that lie as at home */ v.root.computeWorldMatrix(true); for (const o of v.meshes) o.m.computeWorldMatrix(true); }

  /** Crosses to an island with the player on board. False if it could not be made ready. */
  async cross(to: IsleId, craft: 'ferry' | 'plane' | 'jet', from: IsleId): Promise<boolean> {
    const c = craft === 'ferry' ? sail(from, to) : craft === 'jet' ? JetFlight.between(from, to) : Flight.between(from, to), q = isleById(to); return this.leave(craft, to, `${craft === 'ferry' ? 'Ferry' : craft === 'jet' ? 'Flight' : 'Seaplane'} to ${q.name}`, c, craft === 'jet' ? clamp(c.length / 58, 58, 90) : craft === 'ferry' ? clamp(c.length / 70, 6.5, 36) : clamp(c.length / 62, 32, 58));
  }
  /** Takes the cruise ship out with everyone on board. */
  async cruise(c: Cruise | IsleId) { const g = this.g; if (g.police.wanted.stars) return g.toast('Lose the police first', 'bad'); if (g.story.run) return g.toast('Finish your mission first', 'bad'); if (this.away) { const o = this.on!; if (typeof c === 'string') this.steerFor(c); else { o.tour = tourOf(c.past); o.course = this.join(o.tour); o.s = 0; o.to = c.past[c.past.length - 1]; o.title = c.name; o.steer = false; } return; } g.audio.shipHorn(); if (typeof c === 'string') { const w = sail('main', c, true); await this.leave('ship', c, `${SHIP.name} to ${isleById(c).name}`, w, clamp(w.length / 80, 4, 22)); } else await this.leave('ship', c.past[c.past.length - 1], c.name, tourOf(c.past), 15, true); }
  private path(to: IsleId) { const p = this.on!.pose; return seaWay(p, isleById(to).pier, true).slice(0, -1); }
  /** From where the ship is now to the nearest part of a round trip, and on along it. */
  private join(t: Course) { const p = this.on!.pose, P = t.pts; let k = 0, d = 1e9; for (let i = 0; i < P.length; i++) { const r = Math.hypot(P[i].x - p.x, P[i].z - p.z); if (r < d) { d = r; k = i; } } k = Math.min(P.length - 1, k + 8); return new Course([...seaWay(p, P[k], true).slice(0, -1), ...P.slice(k)], 7); }
  /** Turns the ship towards another island. */
  private steerFor(to: IsleId) { const o = this.on!; o.course = new Course(this.path(to), 7); o.s = 0; o.to = to; o.tour = null; o.steer = false; o.top = 20; o.title = `${SHIP.name} to ${isleById(to).name}`; this.g.toast(`New course: ${isleById(to).name}`, 'good'); }

  private async leave(craft: Craft, to: IsleId | null, title: string, course: Course, top: number, tour = false): Promise<boolean> {
    if (this.busy || this.on) return true; this.busy = true; const g = this.g;
    try {
      const v = await this.ready(craft); if (!v) return false; const words = flies(craft) ? 'Fasten your seat belt' : 'Casting off';
      /* nothing sails before it can be seen */ await Promise.race([Promise.all(v.meshes.map(({ m }) => (m.material ? m.material.forceCompilationAsync(m) : null))), new Promise((r) => setTimeout(r, 9000))]).catch(() => {});
      await g.hud.fade('', title, words, () => {
        const pl = g.player; if (pl.vehicle) g.toggleVehicle(); g.combat.holster(); const h = v.frame.home, p = course.at(0), pose: Pose = { x: p.x, y: course instanceof JetFlight ? course.height(0) : 0, z: p.z, yaw: course.yaw(0), pitch: 0, roll: 0 }; v.frame.set(pose); v.seen.set(pose);
        /* people already on the ship stay where they stand */ const here = pl.pos, there = craft === 'ship' ? { ...aboard(66, 0), y: SHIP.deck + 0.06 } : craft === 'ferry' ? { x: h.x, y: 2.16, z: h.z + 10.6 } : craft === 'jet' ? { x: h.x, y: 2.56, z: h.z + 8 } : { x: h.x, y: 1.02, z: h.z + 0.9 }, still = craft === 'ship' && g.resort.voyage.aboard, at = still ? { ...here } : there;
        pl.teleport(v.frame.out(at), pose.yaw); pl.deck = v.frame; pl.lying = v.seen; pl.home = { ...at }; pl.settle();
        this.on = { tour: tour ? course : null, v, to, title, course, s: 0, speed: 0, top, pose, was: { ...pose }, t: 0, steer: false, out: false, ending: false, foot: g.camera.foot }; this.free(v, true); if (craft === 'ship') g.resort.crew.frame = v.seen; g.resort.crew.clear();
        if (flies(craft)) { this.sit(v.seats[craft === 'jet' ? this.place : v.seats.length - 3]); g.camera.foot = 'eyes'; this.face = 1.35; } g.camera.deck = v.seen; this.look = { yaw: 2.4, pitch: 0.25 }; g.camera.pitch = 0.12; g.camera.cut(); this.show(v);
      }, 700);
      g.toast(flies(craft) ? 'Look around, or stand up and walk down the aisle' : craft === 'ferry' ? 'Walk around, take a window seat, or climb to the sun deck' : 'The whole ship is yours. Walk anywhere, or press T for the deck guide', 'info'); return true;
    } finally { this.busy = false; }
  }
  /** Ends the journey at once, wherever it is, and steps off at the end of it. */
  skip() { const o = this.on; if (!o || o.ending) return; this.finish(o.steer ? this.closest() : o.to ?? this.closest()); }
  /** The island nearest to the vessel, for somebody who has been steering. */
  private closest(): IsleId { const p = this.on!.pose; return ISLES.map((q) => ({ id: q.id, d: Math.hypot(p.x - q.pier.x, p.z - q.pier.z) })).sort((a, b) => a.d - b.d)[0].id; }
  private finish(id: IsleId) { const o = this.on!, g = this.g, q = isleById(id); if (o.ending) return; o.ending = true; o.steer = false; void (async () => { const ok = await g.travel.ready(id); if (this.on !== o) return; const at = ok ? id : 'main'; await g.hud.fade('', isleById(at).name, q.about, () => { if (this.on === o) this.reset(); g.travel.land(at, o.v.craft === 'jet'); }, 800); })(); }
  /** Forgets the journey, for example when the player is suddenly somewhere else. */
  reset() { const o = this.on, g = this.g; if (!o) return; this.on = null; const v = o.v, pl = g.player; this.free(v, false); v.frame.set({ ...v.frame.home, pitch: 0, roll: 0 }); v.seen.set(v.frame.at); v.folk?.clear(); g.resort.crew.clear(); g.resort.crew.frame = null; if (pl.deck) { pl.deck = null; pl.perch = null; } g.camera.deck = null; g.camera.shot = null; g.camera.scope = 1; if (flies(v.craft)) g.camera.foot = o.foot; g.camera.cut(); }

  /** Moves the vessel, sixty times a second, before the player takes a step on it. */
  step(dt: number) {
    const o = this.on, g = this.g; if (!o) return; const pl = g.player; if (pl.deck !== o.v.frame) return this.reset(); o.t += dt; o.was = { ...o.pose }; const p = o.pose, plane = flies(o.v.craft), jet = o.v.craft === 'jet', c = o.course;
    if (o.steer) this.helm(o, dt); else {
      const left = c.length - o.s, want = c.yaw(o.s, o.v.craft === 'ship' ? 60 : 20), off = wrapAngle(want - p.yaw), rate = jet ? 0.35 : o.v.craft === 'ship' ? 0.14 : plane ? 0.5 : 0.35; p.yaw += clamp(off * 1.5, -rate, rate) * dt; const goal = Math.min(o.top * Math.max(0.25, Math.cos(Math.min(1.5, Math.abs(off)))), jet ? Math.min(58 + Math.max(0, left - 700) * 0.03, Math.sqrt(2 * 5 * Math.max(0, left)) + 1.5) : Math.sqrt(2 * (plane ? 3 : 1.1) * Math.max(0, left)) + 1.2); o.speed += clamp(goal - o.speed, -(jet ? 7 : plane ? 4 : 1.6) * dt, (jet ? 9 : plane ? 5 : 1.4) * dt); o.s += o.speed * dt; const q = c.at(o.s); p.x = q.x; p.z = q.z; if (left < 3 && !o.ending) this.finish(o.to ?? 'main');
    }
    const calm = o.v.craft === 'ship' ? 0.16 : 1, sea = jet ? 0 : plane && c instanceof Flight ? clamp(1 - c.height(o.s) / 2, 0, 1) : 1, k = calm * sea * (0.5 + Math.min(1, o.speed / 16) * 0.5); let lift = 0, pitch = 0, roll = 0;
    if (jet && c instanceof JetFlight) { lift = c.height(o.s); pitch = clamp(c.slope(o.s), -0.12, 0.24); roll = clamp((-o.speed * o.speed * c.bend(o.s)) / 9.8, -0.4, 0.4) * clamp((lift - 9) / 30, 0, 1) + (lift > 20 ? Math.sin(o.t * 0.5) * 0.008 : 0); this.g.audio.jet(0.55 + 0.35 * clamp(1 - o.s / 1500, 0, 1)); if (o.s > c.touch && !o.touched) { o.touched = true; this.g.toast(`Welcome to ${isleById(o.to ?? 'main').name}`, 'good'); } }
    if (c instanceof Flight) { lift = c.height(o.s); pitch = clamp(c.slope(o.s) * 0.55, -0.16, 0.26) + (o.s > c.length / 2 ? 0.17 * clamp(1 - lift / 16, 0, 1) * clamp((o.speed - 7) / 12, 0, 1) : 0); /* the nose comes up before the keel touches, and sinks as she slows */ roll = clamp((-o.speed * o.speed * c.bend(o.s)) / 9.8, -0.42, 0.42) * clamp(lift / 25, 0, 1) + (1 - sea) * Math.sin(o.t * 0.5) * 0.012; }
    const u = damp(1.6, dt); p.y = lift - (c instanceof Flight ? sea * (0.12 + Math.max(0, p.pitch) * 2.4) : 0) + Math.sin(o.t * 0.9) * 0.1 * k + Math.sin(o.t * 0.53 + 1) * 0.07 * k; p.pitch += (pitch + (Math.sin(o.t * 0.8 + 0.6) * 0.011 + (plane ? 0 : Math.min(0.012, o.speed * 0.0007))) * k - p.pitch) * u; p.roll += (roll + Math.sin(o.t * 0.62) * 0.014 * k - p.roll) * u; o.v.frame.set(p);
  }
  /** The player at the wheel. The ship will not run aground: near a shore it turns itself to open water. */
  private helm(o: Trip, dt: number) {
    const i = this.g.input.axes, p = o.pose, free = (a: number) => [90, 170, 250].every((d) => roomy({ x: p.x + Math.sin(p.yaw + a) * d, z: p.z + Math.cos(p.yaw + a) * d })); let turn = -i.x * 0.11, top = clamp(o.top + i.y * 5 * dt, 0, 24); o.top = top;
    if (!free(0)) { const w = [0.3, -0.3, 0.7, -0.7, 1.2, -1.2, 1.8, -1.8, 2.6, -2.6, Math.PI].find(free) ?? 0; turn = Math.sign(w) * 0.13; top = Math.min(top, 6); if (o.t > this.foam + 9) { this.foam = o.t; this.g.toast('Shallow water ahead. The ship turns away', 'info'); } }
    this.spinning += (turn - this.spinning) * damp(1.2, dt); p.yaw += this.spinning * dt; o.speed += clamp(top - o.speed, -1.6 * dt, 1.1 * dt); const n = { x: p.x + Math.sin(p.yaw) * o.speed * dt, z: p.z + Math.cos(p.yaw) * o.speed * dt }; if (roomy(n) || !roomy(p)) { p.x = n.x; p.z = n.z; } else o.speed = Math.max(0, o.speed - 6 * dt);
  }
  /** Where the feet would have to be for the eyes to be right on a leaning deck. */
  head(p: V3, high: number): V3 { const f = this.on?.v.seen; if (!f || !this.g.player.deck) return p; const u = rotate(f.q, { x: 0, y: high, z: 0 }); return { x: p.x + u.x, y: p.y + u.y - high, z: p.z + u.z }; }
  /** Turns the first view towards the window, then leans the picture with the cabin. */
  tip() { const o = this.on, c = this.g.camera; if (!o) return; if (this.face) { if (o.t > 0.05) { c.yaw = o.pose.yaw + this.face; c.pitch = 0.1; this.face = 0; } } c.tip(rotate(o.v.seen.q, { x: 0, y: 1, z: 0 })); }
  private face = 0;
  /** Places everything for the picture, between two steps. */
  view(alpha: number, dt: number) {
    const o = this.on, g = this.g; if (!o) return; const a = o.was, b = o.pose, v = o.v, s = v.seen, turned = wrapAngle(s.at.yaw), L = (k: 'x' | 'y' | 'z' | 'pitch' | 'roll') => lerp(a[k], b[k], alpha); s.set({ x: L('x'), y: L('y'), z: L('z'), pitch: L('pitch'), roll: L('roll'), yaw: a.yaw + wrapAngle(b.yaw - a.yaw) * alpha }); g.camera.yaw = wrapAngle(g.camera.yaw + wrapAngle(s.at.yaw - turned)); this.show(v); if (v.craft === 'jet' && o.out) { if (v.folk?.live.length) v.folk.clear(); } else v.folk?.update(dt);
    const p = s.at, wet = p.y < 1.4; if (wet) { const e = v.long * 0.5; g.wakes.trail(-7, { x: p.x + Math.sin(p.yaw) * e, y: 0, z: p.z + Math.cos(p.yaw) * e }, p.yaw, v.half * (v.craft === 'ship' ? 0.95 : 1), o.speed); if (o.speed > 9 && v.craft !== 'ship' && Math.random() < dt * o.speed * 0.9) { const q = Math.random() < 0.5 ? 1 : -1, h = this.out({ x: v.frame.home.x + q * v.half * 0.95, y: 0.2, z: v.frame.home.z + v.long * (0.2 + Math.random() * 0.4) }); g.fx.spray({ x: h.x, y: g.water.heightAt(h.x, h.z), z: h.z }, p.yaw + (q * Math.PI) / 2, o.speed * 0.6, 0.7, 0.25 + 0.75 * g.water.glow, { x: Math.sin(p.yaw) * o.speed, z: Math.cos(p.yaw) * o.speed }); } }
    if (v.craft === 'plane') this.skim(o, p, dt);
    if (v.craft === 'jet') { this.outer[1].setEnabled(o.out); /* wheels are down near the ground only */ this.outer[2].setEnabled(o.out && s.at.y < 34); this.outer[0].setEnabled(!o.out); for (const q of v.meshes) if (q.m.isEnabled() === o.out) q.m.setEnabled(!o.out); }
    if (v.craft === 'plane') { const t = g.time * (8 + o.speed * 0.6); for (const m of this.props) m.rotation.set(0, 0, t % 6.2832); }
    const left = o.course.length - o.s, film = v.craft === 'plane' && !o.out && !o.plain && !o.ending && left < 330 && o.s > 400; if (film !== !!o.film) { o.film = film; const q = isleById(o.to ?? 'main'); o.side = Math.sin(Math.atan2(q.x - p.x, q.z - p.z) - p.yaw) > 0 ? -1 : 1; if (!film) { g.camera.shot = null; g.camera.cut(); } }
    if (film) { /* the landing as somebody flying low beside her would see it */ const k = 1 - smooth(30, 330, left), w = p.yaw + (o.side ?? 1) * lerp(2.55, 0.95, k), d = lerp(30, 19, smooth(0, 0.6, k)), ex = p.x + Math.sin(w) * d, ez = p.z + Math.cos(w) * d; g.camera.shot = { eye: { x: ex, y: Math.max(g.water.heightAt(ex, ez) + 1.3, p.y * 0.8 + lerp(5, 1.5, k)), z: ez }, at: { x: p.x + Math.sin(p.yaw) * 1.5, y: p.y + 1.9, z: p.z + Math.cos(p.yaw) * 1.5 }, fov: 0.82 }; }
    else if (o.out) { const i = g.input, K = this.look; K.yaw = wrapAngle(K.yaw - i.lookX); K.pitch = clamp(K.pitch + i.lookY, 0.03, 1.1); const w = p.yaw + K.yaw, d = v.long * (v.craft === 'ship' ? 1.55 : 2) + 8, c = Math.cos(K.pitch); g.camera.shot = { eye: { x: p.x - Math.sin(w) * c * d, y: p.y + v.high + Math.sin(K.pitch) * d, z: p.z - Math.cos(w) * c * d }, at: { x: p.x, y: p.y + v.high * 0.8, z: p.z }, fov: 0.85 }; } else if (g.camera.shot) { g.camera.shot = null; g.camera.cut(); }
  }
  private splashed = false; private drops = 0;
  /** Keel and floats on the water: a burst as they touch, then sheets of spray and three white lines behind. */
  private skim(o: Trip, p: Pose, dt: number) {
    const g = this.g, h = o.v.frame.home, home = (x: number, e: number) => { const q = this.out({ x: h.x + x, y: 0.1, z: h.z + e }); return { x: q.x, y: g.water.heightAt(q.x, q.z), z: q.z }; }, lit = 0.25 + 0.75 * g.water.glow, by = { x: Math.sin(p.yaw) * o.speed, z: Math.cos(p.yaw) * o.speed }, down = p.y < 0.75; if (p.y > 4) this.splashed = false; if (!down || o.speed < 2) return;
    for (const q of [-1, 1]) g.wakes.trail(q > 0 ? -8 : -9, home(q * 8, 0.6), p.yaw, 0.4, o.speed * 0.8); if (!this.splashed && o.s > 300) { this.splashed = true; g.audio.plunge(); for (const q of [-1, 1]) { for (let i = 0; i < 4; i++) g.fx.spray(home(q * 1.2, -2.5 + i), p.yaw + q * 1.3, o.speed * 0.9, 1.2, lit, by); g.fx.spray(home(q * 8, 0), p.yaw + q * 2.4, o.speed * 0.6, 0.9, lit, by); } }
    if ((this.drops -= dt) > 0 || o.speed < 5) return; this.drops = 0.03; const f = o.speed / 22, q = Math.random() < 0.5 ? 1 : -1; for (const e of [-1, 1]) g.fx.spray(home(e * 1.25, -3 + Math.random() * 3.4), p.yaw + e * (1.5 + Math.random() * 0.8), o.speed * 1.05, 0.5 + 0.55 * f, lit, by); if (Math.random() < 0.55) g.fx.spray(home(q * 8, -0.6), p.yaw + Math.PI - q * 0.5, o.speed * 0.45, 0.6, lit, by); if (Math.random() < 0.35 * f) g.fx.spray(home(0, -4.6), p.yaw + Math.PI, o.speed * 0.5, 1, lit, by);
  }
  /** Keys that work on every journey. */
  keys() { const o = this.on, i = this.g.input; if (!o || o.ending || this.g.busy) return; if (i.hit('flip')) return this.skip(); if (i.hit('shoulder')) { if (o.film) o.plain = true; else o.out = !o.out; } if (i.hit('phone') && o.v.craft === 'ship') return this.guide(); const h = this.g.player.home; if (h.y < 0.6 && !this.g.player.perch) { const pl = this.g.player; pl.home = o.v.craft === 'ship' ? { ...aboard(0, 9.9), y: SHIP.deck + 0.1 } : { x: o.v.frame.home.x, y: o.v.craft === 'jet' ? 2.56 : o.v.craft === 'plane' ? 1.02 : 2.2, z: o.v.frame.home.z + (o.v.craft === 'jet' ? 8 : o.v.craft === 'plane' ? 0.9 : -14) }; pl.settle(); this.g.toast('The crew pulls you back on board', 'info'); } if (this.g.player.perch && !o.steer && Math.hypot(i.axes.x, i.axes.y) > 0.6) this.stand(); }
  private taken(v: Vessel, s: Seat) { const h = v.frame.home; return !!v.folk?.list.some((e) => Math.abs(e.x - h.x - s.a) < 0.3 && Math.abs(e.z - h.z - s.e) < 0.4 && Math.abs(e.y - s.y) < 0.5); }
  private sit(s: Seat) { const o = this.g.player, h = this.on!.v.frame.home; o.perch = { at: { x: h.x + s.a + Math.sin(s.yaw) * 0.08, y: s.y + 0.02, z: h.z + s.e + (s.yaw ? 0 : 0.2) }, yaw: s.yaw, clip: 'sit' }; }
  stand() { const pl = this.g.player, p = pl.perch; if (!p) return; pl.perch = null; const o = this.on; if (o && o.v.craft !== 'ship') { const h = o.v.frame.home; pl.home = { x: h.x + (Math.abs(p.yaw) > 1 ? (p.at.x - h.x) * 0.72 : flies(o.v.craft) ? 0 : Math.sign(p.at.x - h.x) * 1), y: p.at.y + 0.05, z: p.at.z + (Math.abs(p.yaw) > 1 ? 0 : 0.32) }; if (!o.v.seats.some((s) => Math.hypot(s.a + h.x - p.at.x, s.e + h.z - p.at.z) < 0.3 && s.text === 'Sit at the bow')) { /* into the aisle */ } else pl.home = { x: p.at.x, y: p.at.y + 0.05, z: p.at.z + 0.8 }; } else if (p.off) pl.home = { ...p.off }; pl.settle(); }
  /** Hands over the wheel, or takes it back. */
  wheel() { const o = this.on, g = this.g; if (!o || !this.away) return; o.steer = !o.steer; if (o.steer) { const at = { ...aboard(38.55, 0), y: SHIP.top + 0.03 }; o.top = Math.max(8, o.speed); g.player.perch = { at, yaw: -Math.PI / 2, clip: 'idle', off: at }; g.camera.yaw = o.pose.yaw; g.toast('Left and right to steer, forward and back for the engines', 'info'); } else { this.stand(); o.course = o.tour ? this.join(o.tour) : new Course(this.path(o.to ?? 'main'), 7); o.s = 0; o.top = o.tour ? 15 : 20; g.toast('The captain takes over', 'info'); } }
  /** Leaves the ship for an island that is close by. */
  ashore() { const g = this.g, o = this.on; if (!o) return; const p = o.pose, near = ISLES.filter((q) => q.id !== 'main').map((q) => ({ q, d: Math.hypot(p.x - q.x, p.z - q.z) - q.half })).filter((e) => e.d < 420).sort((a, b) => a.d - b.d); g.menus.choose('Where do you want to step off?', [...near.map(({ q }) => ({ name: q.name, note: `Close by. A small boat takes you in. ${q.about}.`, run: () => this.finish(q.id) })), { name: 'Island City', note: 'Back to the marina.', run: () => this.finish('main') }]); }
  /** What E does on board. */
  option(): Option | null {
    const o = this.on, g = this.g, pl = g.player; if (!o || o.ending || o.out || o.film) return null; if (o.steer) return { text: 'Hand the wheel back to the captain', run: () => this.wheel() }; if (pl.perch) return { text: 'Stand up', run: () => this.stand() }; if (this.away) return g.resort.option();
    const h = o.v.frame.home, a = pl.home.x - h.x, e = pl.home.z - h.z, y = pl.home.y; let best: Seat | null = null, d = 1.25; for (const s of o.v.seats) { const r = Math.hypot(s.a - a, s.e - e); if (Math.abs(s.y - y) < 0.7 && r < d && !this.taken(o.v, s)) { best = s; d = r; } }
    if (o.v.craft === 'ferry' && y < 3 && Math.hypot(a - 2.1, e + 9.6) < 1.5) return { text: 'Order at the snack bar ($6)', run: () => { if (!g.state.spend(6)) return g.toast('Not enough money', 'bad'); pl.health = Math.min(100, pl.health + 25); pl.stamina = 1; g.audio.check(); g.toast('A warm pastry and hot chocolate', 'good'); } };
    const who = o.v.folk?.nearest(1.9), talk = who?.e.line ? { text: `Talk to the ${who.e.name!.toLowerCase()}`, run: () => { g.manners.local(who); } } : null; if (best) { const s = best; if (!talk || d < 0.9) return { text: s.text ?? 'Take a window seat', run: () => { this.sit(s); if (Math.abs(s.yaw) < 1) g.camera.yaw = o.pose.yaw + Math.sign(s.a) * 1.3; else g.camera.yaw = o.pose.yaw + s.yaw; g.camera.pitch = 0.05; } }; } return talk;
  }
  /** The card at the edge of the screen. */
  card(): string | null {
    const o = this.on, g = this.g; if (!o || o.ending) return null; const pad = g.input.gamepad, left = Math.max(0, (o.course.length - o.s) / Math.max(o.top * 0.93, 2)), when = o.steer ? `You are steering, ${Math.round(o.speed * 1.94)} knots` : `${left > 90 ? `About ${Math.round(left / 60)} minutes` : `${Math.max(5, Math.ceil(left / 5) * 5)} seconds`} to go`, b = (act: string, key: string, text: string) => `<button data-act="${act}"><kbd>${key}</kbd>${text}</button>`;
    return `<b>${o.title}</b><small>${when}</small><div>${b('skip', pad ? 'D-pad down' : 'R', `Skip to ${isleById(o.steer ? this.closest() : o.to ?? this.closest()).name}`)}${o.v.craft === 'ship' && !o.steer ? b('deck', 'T', 'Deck guide') : ''}${b('out', 'G', o.out || o.film ? 'Back on board' : 'See it from outside')}</div>`;
  }
  press(act: string) { const o = this.on; if (!o || o.ending) return; if (act === 'skip') this.skip(); else if (act === 'deck') this.guide(); else o.out = !o.out; }
  /** Straight to any part of the ship, for those who do not want to look for the stairs. */
  guide() { const g = this.g, go = (name: string, note: string, u: number, v: number, y: number) => ({ name, note, run: () => { const o = this.on, pl = g.player; if (!o || o.v.craft !== 'ship') return; if (o.steer) this.wheel(); pl.perch = null; pl.home = { ...aboard(u, v), y: y + 0.06 }; pl.settle(); g.camera.cut(); } }); g.menus.choose('Where on the ship?', [go('Pool deck', 'Pool, hot tub, mini golf and sun loungers. Top deck.', -4, 5.5, SHIP.top), go('Bridge', 'The captain, the charts and the wheel. Top deck.', 36.5, 0, SHIP.top), go('Grill and tennis court', 'Food and a game behind the funnels. Top deck.', -28, 4.5, SHIP.top), go('Lobby', 'Reception, and stairs up to the pool. Main deck.', 2, 0, SHIP.deck), go('Lounge', 'Dance floor, stage, piano and bar. Main deck.', 21, 0, SHIP.deck), go('Cabins', 'Twelve cabins along the corridor. Main deck.', -14, 0, SHIP.deck), go('Casino and stern', 'Tables under the canopy, and the wake behind. Main deck.', -65.5, 3, SHIP.deck), go('Bow', 'The best view ahead. Main deck.', 66, 0, SHIP.deck)]); }
}
