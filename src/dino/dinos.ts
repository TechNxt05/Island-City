import type { Game } from '../game/game';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { Color3, Quaternion, StandardMaterial, Vector3, type TransformNode } from '../gfx/babylon';
import { Surface } from '../gfx/surface';
import { Animated, RigSet } from '../entities/animated';
import { GROUPS, RAPIER } from '../physics/physics';
import { heightAt, normalAt } from '../world/terrain';
import { clamp, damp, dist2, wrapAngle, type V3 } from '../core/math';
import { DINOS, flank, notice, think, type Def, type Kind, type Mode } from './brain';
import { PEN, at, isSafe } from './layout';
import { bend, live, newLife, partsOf, swell, type Life, type Parts } from './alive';
import { nearLine } from '../world/lines';
import type { Target } from '../game/combat';

export interface Dino { life: Life; /** How fast it is turning, and the heading it had. */ turned: number; faced: number; def: Def; a: Animated; x: number; y: number; z: number; yaw: number; v: number; mode: Mode; t: number; hp: number; home: { x: number; z: number; r: number }; goal: { x: number; z: number }; group: number; i: number; n: number; lost: number; loud: number; hurt: number; sense: number; seen: boolean; bend: number; bendT: number; hit: boolean; darts: number; gone: number; penned: boolean; body: RAPIER.RigidBody | null; pitch: number; scale: number; /** Metres walked since the last footfall. */ pace: number; foot?: boolean; jaw: TransformNode | null }
/** Where each group lives: kind, count, place and roaming distance, relative to the island's centre. */
const GROUPS_AT: [Kind, number, number, number, number, boolean?][] = [['apato', 4, 110, 285, 65], ['trike', 4, 0, 70, 60], ['para', 6, -20, 265, 70], ['stego', 3, 340, -110, 60], ['raptor', 3, 230, -300, 90], ['raptor', 3, 380, -230, 80], ['raptor', 3, 90, -110, 24, true], ['rex', 1, -285, 118, 120]];
/** Scales per metre of skin. */
const CELLS: Record<Kind, number> = { rex: 40, raptor: 135, trike: 34, stego: 42, apato: 30, para: 52 };
export class Dinos {
  private parts: Parts | null = null; list: Dino[] = []; rig: RigSet; ready = false; private roarT = 0; private callT = 12; /** Set while an animal has the player in its jaws. */ prey: Dino | null = null; onSleep: ((d: Dino) => void) | null = null;
  constructor(private g: Game) { this.rig = new RigSet(g.scene, this.skin(14)); this.rig.keepAlpha = true; g.bus.on('crime', ({ type, at: p }) => { if (type === 'shots') this.noise(p.x, p.z, 110); }); g.bus.on('explode', ({ at: p }) => this.noise(p.x, p.z, 180)); }
  private skins = new Map<number, StandardMaterial>();
  private skin(cells: number) { let m = this.skins.get(cells); if (!m) { m = new StandardMaterial('dino' + cells, this.g.scene); m.specularColor = Color3.Black(); m.sideOrientation = 1; new Surface(m, 'scaly', cells); this.skins.set(cells, m); } return m; }
  async load() { await this.rig.load('dinos'); }
  *populate(): Generator<null> {
    let k = 0; for (const [kind, n, lx, lz, r, pen] of GROUPS_AT) { const h = at(lx, lz), def = DINOS[kind]; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + k, x = h.x + Math.cos(a) * Math.min(r * 0.6, 8 + def.long), z = h.z + Math.sin(a) * Math.min(r * 0.6, 8 + def.long), young = i === n - 1 && (kind === 'apato' || kind === 'trike' || kind === 'para'), scale = (young ? 0.52 : 0.92 + ((i * 37 + k * 11) % 10) * 0.018) * def.size; this.list.push(this.make(def, x, z, { ...h, r }, k, i, n, !!pen, scale)); yield null; } k++; }
    this.ready = true;
  }
  private make(def: Def, x: number, z: number, home: Dino['home'], group: number, i: number, n: number, penned: boolean, scale: number): Dino {
    const mat = this.skin(CELLS[def.id]), a = new Animated(this.rig, this.rig.body(def.id, '', undefined, mat), def.id, scale, this.g.cast.shadow), L = def.long * 0.75; a.mesh.setBoundingInfo(new BoundingInfo(new Vector3(-L, -0.5, -L).scaleInPlace(1 / def.size), new Vector3(L, def.tall * 1.5, L).scaleInPlace(1 / def.size))); a.addFar(this.rig.body(def.id + '/lo', '', undefined, mat));
    const life = newLife(Math.random()), parts = (this.parts ??= partsOf(this.rig.data.file.bones)), last = this.rig.data.n * 16, effort = () => clamp((d.v - def.walk) / Math.max(1, def.run - def.walk), 0, 1), d: Dino = { life, turned: 0, faced: 0, def, a, x, y: heightAt(x, z), z, yaw: Math.random() * 6.28, v: 0, mode: 'graze', t: 0, hp: def.hp, home, goal: { x, z }, group, i, n, lost: 99, loud: 0, hurt: 0, sense: Math.random(), seen: false, bend: 0, bendT: 0, hit: false, darts: 0, gone: 0, penned, body: null, pitch: 0, scale, pace: 0, jaw: null }; d.faced = d.yaw;
    a.layer = (p) => { if (d.mode !== 'down') bend(p, life, parts, effort(), def.type === 'giant'); }; a.after = (m, j) => { const b = d.mode === 'down' ? 0 : Math.sin(life.breath) * (0.016 + effort() * 0.014); for (const k of parts.chest) swell(m, j, k, 1 + b, 1 + b * 0.6); m[last] = 1 - (d.mode === 'down' ? 1 : life.shut); }; return d;
  }
  noise(x: number, z: number, r: number) { for (const d of this.list) if (dist2(d.x, d.z, x, z) < r) d.loud = 2.5; }
  /** Everything combat can hit. */
  targets(): Target[] { return this.list.filter((d) => d.mode !== 'down' && d.mode !== 'sleep' && d.gone <= 0).map((d) => ({ x: d.x, y: d.y, z: d.z, tall: d.def.tall, wide: d.def.wide, hurt: (dmg, dir, how) => this.hurt(d, dmg, how, dir) })); }
  hurt(d: Dino, dmg: number, how: 'melee' | 'shot' | 'sleep', _dir?: V3) {
    if (how === 'sleep') { d.darts++; d.hurt = 2.5; if (d.darts >= d.def.darts) { this.set(d, 'sleep'); d.gone = 0; this.onSleep?.(d); } else this.g.toast(`${d.def.name}: ${d.def.darts - d.darts} more dart${d.def.darts - d.darts > 1 ? 's' : ''}`, 'info'); return; }
    d.hp -= dmg; d.hurt = 2.5; for (const o of this.list) if (o.group === d.group) o.loud = Math.max(o.loud, 1.5); if (d.hp <= 0) this.set(d, 'down');
  }
  private set(d: Dino, m: Mode) { if (d.mode === m) return; const was = d.mode; d.mode = m; d.t = 0; d.hit = false; if (m === 'down' || m === 'sleep') { d.a.act('die', 1); d.v = 0; } if (m === 'alert' && (d.def.type === 'apex' || d.def.type === 'pack') && this.roarT <= 0) { this.roarT = 4; d.a.act(d.def.type === 'apex' ? 'attack' : 'jump', 0.8); this.g.audio.roar(d, d.def.type === 'apex' ? 1 : 0.35); const p = this.g.focus, r = dist2(p.x, p.z, d.x, d.z); if (d.def.type === 'apex' && r < 90) this.g.camera.kick(0.7 * (1 - r / 110)); } if (m === 'strike') d.a.act('attack', d.def.type === 'pack' ? 1.2 : 1.1); void was; }
  /** Wakes everything up and closes the pen. */
  reset(d: Dino) { d.hp = d.def.hp; d.darts = 0; d.hurt = d.loud = 0; d.mode = 'graze'; d.t = 0; d.gone = 0; d.x = d.home.x + (Math.random() - 0.5) * 16; d.z = d.home.z + (Math.random() - 0.5) * 16; d.goal = { x: d.x, z: d.z }; d.y = heightAt(d.x, d.z); d.a.act('idle', 4); }
  update(dt: number) {
    const g = this.g, pl = g.player, veh = pl.vehicle, f = g.focus, eye = g.camera.eye, fast = veh ? Math.abs(veh.speed) : pl.speed, high = f.y - heightAt(f.x, f.z) > 14, off = pl.dead || high || !g.started || isSafe(f.x, f.z) || f.y < -1; this.roarT -= dt;
    for (const d of this.list) {
      const def = d.def, dist = dist2(d.x, d.z, f.x, f.z), cam = dist2(d.x, d.z, eye.x, eye.z);
      if (d.gone > 0) { d.gone -= dt; if (d.gone <= 0 && dist > 60) this.reset(d); else d.gone = Math.max(d.gone, 0.01); d.a.setVisible(false); this.solid(d, false); continue; }
      if (cam > 420 && d.mode === 'graze') { d.a.setVisible(false); this.solid(d, false); continue; } d.t += dt; d.loud = Math.max(0, d.loud - dt); d.hurt = Math.max(0, d.hurt - dt); d.lost += dt;
      if ((d.mode === 'down' || d.mode === 'sleep') && d.t > (d.mode === 'sleep' ? 45 : 60) && !(cam < 60 && g.inView(d.x, d.z))) this.reset(d);
      d.sense -= dt; if (d.sense <= 0) {
        d.sense = 0.22; const to = Math.atan2(f.x - d.x, f.z - d.z), range = notice(def, { crouch: pl.crouch && !veh, speed: fast, night: g.sky.night, behind: Math.abs(wrapAngle(to - d.yaw)) > 1.9, vehicle: !!veh }); d.seen = !off && !d.penned && dist < range && (dist < 9 || g.phys.ray({ x: d.x, y: d.y + def.tall * 0.8, z: d.z }, { x: f.x - d.x, y: f.y + 1 - d.y - def.tall * 0.8, z: f.z - d.z }, 1) == null); if (d.seen) d.lost = 0; if ((def.type === 'herd' || def.type === 'charger') && d.mode !== 'flee') for (const o of this.list) if ((o.def.type === 'pack' || o.def.type === 'apex') && !o.penned && o.gone <= 0 && o.mode !== 'down' && o.mode !== 'sleep' && dist2(o.x, o.z, d.x, d.z) < 30) { d.loud = 1.5; break; }
        const far = dist2(f.x, f.z, d.home.x, d.home.z) > d.home.r + 170, m = think(def, d.mode, d.t, { fast: fast > 5 || !!veh, dist: Math.max(0, dist - def.wide), seen: d.seen, lost: d.lost, loud: d.loud > 0 && !d.penned, hurt: d.hurt > 0, off: off || far || d.penned }); this.set(d, m); if (d.v > 0.5 && cam < 140) this.probe(d);
      }
      this.move(d, dt, f, dist, veh != null); this.knock(d, dist); this.show(d, dt, cam); this.tread(d, dt, dist);
    }
    this.callT -= dt; if (this.callT <= 0) { this.callT = 14 + Math.random() * 22; const near = this.list.filter((d) => d.gone <= 0 && d.mode === 'graze' && dist2(d.x, d.z, f.x, f.z) < 240); if (near.length) { const d = near[Math.floor(Math.random() * near.length)]; g.audio.roar(d, d.def.type === 'apex' ? 0.9 : d.def.type === 'giant' ? 0.75 : d.def.type === 'pack' ? 0.2 : 0.45); } }
  }
  private move(d: Dino, dt: number, f: V3, dist: number, veh: boolean) {
    const def = d.def; let want = 0, tx = d.goal.x, tz = d.goal.z; const to = Math.atan2(f.x - d.x, f.z - d.z);
    if (d.mode === 'graze') { const r = dist2(d.x, d.z, tx, tz); if (r > def.long * 0.6 + 2) want = d.home.r * 1.6 < dist2(d.x, d.z, d.home.x, d.home.z) ? def.run * 0.7 : def.walk; else if (d.t > (def.type === 'giant' ? 22 : 9) + d.i * 2) { d.t = Math.random() * 3; const lead = this.list.find((o) => o.group === d.group && o.i === 0)!; let a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * d.home.r, x = d.home.x, z = d.home.z; if (d.i && lead.gone <= 0 && lead.mode !== 'down' && lead.mode !== 'sleep' && def.type !== 'pack') { x = lead.goal.x; z = lead.goal.z; a = (d.i / d.n) * 6.28; q = def.long * 0.8 + 3; } d.goal = { x: x + Math.cos(a) * q, z: z + Math.sin(a) * q }; if (def.type !== 'pack' && def.type !== 'apex' && Math.random() < 0.5) d.a.act('attack', def.type === 'giant' ? 0.3 : 0.45); } }
    else if (d.mode === 'flee') { tx = d.x - Math.sin(to) * 20 + (d.home.x - d.x) * 0.12; tz = d.z - Math.cos(to) * 20 + (d.home.z - d.z) * 0.12; want = def.run; }
    else if (d.mode === 'hunt' || d.mode === 'charge') { const a = to + (def.type === 'pack' ? flank(d.i, d.n, dist) : 0); tx = d.x + Math.sin(a) * 10; tz = d.z + Math.cos(a) * 10; want = def.run; const way = def.type === 'pack' ? this.g.paths.next(d, f, 0.7) : null; if (way) { tx = way.x; tz = way.z; } }
    else if (d.mode === 'stalk') { const a = to + flank(d.i, d.n, dist); tx = d.x + Math.sin(a) * 10; tz = d.z + Math.cos(a) * 10; want = 2.1; }
    else if (d.mode === 'alert' || d.mode === 'eat') { tx = f.x; tz = f.z; }
    else if (d.mode === 'strike') { tx = f.x; tz = f.z; if (!d.hit && d.t > 0.42) { d.hit = true; if (dist < def.reach + def.wide + (veh ? 2 : 0.6)) this.bite(d, veh); } }
    d.bendT -= dt; if (d.mode !== 'down' && d.mode !== 'sleep') { const a = Math.atan2(tx - d.x, tz - d.z) + (d.bendT > 0 ? d.bend : 0), turn = def.turn * (d.mode === 'graze' ? 0.6 : 1) * dt; if (want || (d.mode === 'alert' && def.type !== 'giant') || d.mode === 'strike') d.yaw += clamp(wrapAngle(a - d.yaw), -turn, turn); }
    d.v += (want - d.v) * damp(want > d.v ? 1.8 : 4, dt); let nx = d.x + Math.sin(d.yaw) * d.v * dt, nz = d.z + Math.cos(d.yaw) * d.v * dt; if (d.penned) { nx = clamp(nx, PEN.x - PEN.hx + 3, PEN.x + PEN.hx - 3); nz = clamp(nz, PEN.z - PEN.hz + 3, PEN.z + PEN.hz - 3); }
    const h = heightAt(nx, nz); if (h > 0.4 && !(isSafe(nx, nz) && (def.type === 'pack' || def.type === 'apex'))) { d.x = nx; d.z = nz; } else if (d.mode === 'graze') d.goal = { x: d.home.x, z: d.home.z };
    d.y += clamp(heightAt(d.x, d.z) - d.y, -8 * dt, 8 * dt); const L = def.long * 0.3, sx = Math.sin(d.yaw) * L, sz = Math.cos(d.yaw) * L; d.pitch += (-Math.atan2(heightAt(d.x + sx, d.z + sz) - heightAt(d.x - sx, d.z - sz), L * 2) - d.pitch) * damp(5, dt);
  }
  /** Looks ahead for trees, rocks, walls and water, and bends the path around them. */
  private probe(d: Dino) { const reach = 3 + Math.min(11, d.def.long * 0.45) + d.v * 0.4, line = d.def.tall > 5 ? this.g.isle.mono?.line : null, under = !!line && nearLine(line, d.x, d.z, 9), o = { x: d.x, y: d.y + Math.min(1.4, d.def.tall * 0.6), z: d.z }, free = (a: number) => { const x = Math.sin(a), z = Math.cos(a); return !(line && !under && nearLine(line, d.x + x * reach, d.z + z * reach, 9)) && heightAt(d.x + x * reach, d.z + z * reach) > 0.6 && this.g.phys.ray(o, { x, y: 0, z }, reach) == null; }; if (free(d.yaw)) return; for (const k of [0.6, -0.6, 1.2, -1.2, 2]) if (free(d.yaw + k)) { d.bend = k; d.bendT = 0.7; return; } d.bend = 2.6; d.bendT = 0.9; }
  private bite(d: Dino, inside: boolean) {
    const g = this.g, pl = g.player, v = pl.vehicle, s = Math.sin(d.yaw), c = Math.cos(d.yaw); g.audio.thud(d, 14); if (inside && v) { v.damage(d.def.dmg * 0.9); const m = v.phys.body.mass(), k = d.def.type === 'apex' ? 5 : d.def.type === 'charger' ? 4 : 0.6; v.phys.body.applyImpulse({ x: s * m * k, y: m * k * 0.4, z: c * m * k }, true); g.camera.kick(0.5); if (v.openTop) g.hurt(d.def.dmg * 0.7, true); return; }
    const hunter = d.def.type === 'pack' || d.def.type === 'apex'; if (hunter) g.fate = { title: 'Eaten', text: `The ${d.def.name} got you` }; g.hurt(d.def.dmg, true, true); if (hunter && pl.dead) { this.set(d, 'eat'); this.prey = d; g.audio.roar(d, d.def.type === 'apex' ? 1 : 0.35); g.camera.kick(0.8); for (const o of this.list) if (o !== d && o.group === d.group && o.mode === 'hunt') this.set(o, 'graze'); return; } g.fate = null; if (!pl.rolling) pl.shove(s * (d.def.dmg > 20 ? 9 : 3), d.def.dmg > 20 ? 5 : 1.5, c * (d.def.dmg > 20 ? 9 : 3), d.def.dmg > 20 ? 0.9 : 0.25); g.camera.kick(0.4);
  }
  /** Heavy feet are heard, and felt close by. */
  private tread(d: Dino, dt: number, dist: number) { if (d.def.wide < 1 || dist > 60) return; d.pace += d.v * dt; const s = d.def.step * d.scale; if (d.pace < s) return; d.pace %= s; const k = (d.def.tall * d.scale) / d.def.size; this.g.audio.thud(d, k * 1.6); const side = (d.foot = !d.foot) ? 1 : -1, w = d.def.wide * 0.32 * side, x = d.x + Math.cos(d.yaw) * w, z = d.z - Math.sin(d.yaw) * w, y = heightAt(x, z); if (y > 0.2) { this.g.fx.paw({ x, y: y + 0.03, z }, normalAt(x, z), 0.16 + k * 0.085, d.yaw); if (this.g.sky.wet < 0.4) this.g.fx.dirt({ x, y: y + 0.1, z }, 2 + Math.round(k * 0.5), k > 3 ? 1.7 : 1); } if (dist < 16 + k * 3) this.g.camera.kick(0.02 * k * (1 - dist / (16 + k * 3))); }
  /** Where the player hangs while being eaten: from the jaws of the big one, on the ground under the small ones. */
  held(): V3 | null { const d = this.prey; if (!d || d.mode !== 'eat' || !this.g.player.dead) { this.prey = null; return null; } if (d.def.type !== 'apex') return null; const p = (d.jaw ??= d.a.grip('Head')).getAbsolutePosition(), k = 1.1 * d.scale; return { x: p.x + Math.sin(d.yaw) * k, y: p.y - 0.75, z: p.z + Math.cos(d.yaw) * k }; }
  /** Cars hitting small animals, and big animals nudging people aside. */
  private knock(d: Dino, dist: number) {
    const g = this.g, pl = g.player; if (d.mode === 'down' || d.mode === 'sleep') return this.solid(d, false); const big = d.def.wide > 1; this.solid(d, big && dist < 90); if (!big) for (const v of g.fleet.list) { const q = v.pos, sp = Math.abs(v.speed); if (sp > 5 && dist2(q.x, q.z, d.x, d.z) < v.radius + 0.4 && Math.abs(q.y - d.y) < 3) { this.hurt(d, sp * 4, 'melee'); g.audio.thud(d, sp); break; } }
    if (big && !pl.vehicle && dist < d.def.wide + 0.5 && Math.abs(pl.pos.y - d.y) < d.def.tall) { pl.vel.x += ((pl.pos.x - d.x) / (dist || 1)) * 1.6; pl.vel.z += ((pl.pos.z - d.z) / (dist || 1)) * 1.6; }
  }
  private solid(d: Dino, on: boolean) {
    const w = this.g.phys.world; if (!on) { if (d.body) { w.removeRigidBody(d.body); d.body = null; } return; } const y = d.y + d.def.tall * 0.5; if (!d.body) { d.body = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(d.x, y, d.z)); w.createCollider(RAPIER.ColliderDesc.cuboid(d.def.wide * 0.8, d.def.tall * 0.45, d.def.long * 0.28).setCollisionGroups(GROUPS.beast), d.body); } d.body.setNextKinematicTranslation({ x: d.x, y, z: d.z }); d.body.setNextKinematicRotation({ x: 0, y: Math.sin(d.yaw / 2), z: 0, w: Math.cos(d.yaw / 2) });
  }
  private show(d: Dino, dt: number, cam: number) {
    const a = d.a, vis = cam < this.g.sky.viewDist * 0.7; a.setVisible(vis); if (!vis) return; const def = d.def; a.detail(cam < Math.min(62, 14 + def.long * 2)); if (!a.acting && d.mode !== 'down' && d.mode !== 'sleep') { const [w, r] = def.gait; if (d.mode === 'eat') a.play('attack', 0.7); else if (r && d.v > Math.max(def.walk * 1.7, 2.3)) a.play('run', d.v / r / d.scale); else if (d.v > 0.2) a.play('walk', d.v / w / d.scale); else a.play('idle', 1); }
    d.turned += (wrapAngle(d.yaw - d.faced) / Math.max(dt, 0.001) - d.turned) * damp(6, dt); d.faced = d.yaw; { const f = this.g.focus, near = dist2(f.x, f.z, d.x, d.z) < 16 + def.long; live(d.life, dt, def.tall, clamp((d.v - def.walk) / Math.max(1, def.run - def.walk), 0, 1), near && !this.g.player.dead ? wrapAngle(Math.atan2(f.x - d.x, f.z - d.z) - d.yaw) : null, d.turned, d.mode === 'sleep'); }
    a.lazy = cam < 45 ? 1 : !this.g.inView(d.x, d.z) ? 8 : cam < 110 ? 2 : 4; if (!((d.mode === 'down' || d.mode === 'sleep') && !a.acting)) a.update(dt); a.root.position.set(d.x, d.y, d.z); Quaternion.RotationYawPitchRollToRef(d.yaw, d.pitch, 0, a.root.rotationQuaternion!);
  }
  nearest(x: number, z: number, r: number, ok: (d: Dino) => boolean) { let best: Dino | null = null, bd = r; for (const d of this.list) { const q = dist2(d.x, d.z, x, z) - d.def.wide; if (q < bd && d.gone <= 0 && ok(d)) { bd = q; best = d; } } return best; }
}
