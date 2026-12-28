import type { Game } from '../game/game';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { Color3, Quaternion, StandardMaterial, Vector3 } from '../gfx/babylon';
import { Surface } from '../gfx/surface';
import { Animated, RigSet } from '../entities/animated';
import { GROUPS, RAPIER } from '../physics/physics';
import { heightAt } from '../world/terrain';
import { clamp, damp, dist2, wrapAngle, type V3 } from '../core/math';
import { DINOS, flank, notice, think, type Def, type Kind, type Mode } from './brain';
import { PEN, at, isSafe } from './layout';
import type { Target } from '../game/combat';

export interface Dino { def: Def; a: Animated; x: number; y: number; z: number; yaw: number; v: number; mode: Mode; t: number; hp: number; home: { x: number; z: number; r: number }; goal: { x: number; z: number }; group: number; i: number; n: number; lost: number; loud: number; hurt: number; sense: number; seen: boolean; bend: number; bendT: number; hit: boolean; darts: number; gone: number; penned: boolean; body: RAPIER.RigidBody | null; pitch: number; scale: number }
/** Where each group lives: kind, count, place and roaming distance, relative to the island's centre. */
const GROUPS_AT: [Kind, number, number, number, number, boolean?][] = [['apato', 3, 40, 170, 80], ['trike', 4, 0, 70, 60], ['para', 5, -20, 265, 70], ['stego', 3, 340, -110, 60], ['raptor', 3, 230, -300, 90], ['raptor', 3, 380, -230, 80], ['raptor', 3, 90, -110, 24, true], ['rex', 1, -340, 40, 130]];
/** Scales per metre of skin. */
const CELLS: Record<Kind, number> = { rex: 30, raptor: 110, trike: 26, stego: 32, apato: 20, para: 40 };
export class Dinos {
  list: Dino[] = []; rig: RigSet; ready = false; private roarT = 0; onSleep: ((d: Dino) => void) | null = null;
  constructor(private g: Game) { this.rig = new RigSet(g.scene, this.skin(14)); this.rig.keepAlpha = true; g.bus.on('crime', ({ type, at: p }) => { if (type === 'shots') this.noise(p.x, p.z, 110); }); g.bus.on('explode', ({ at: p }) => this.noise(p.x, p.z, 180)); }
  private skins = new Map<number, StandardMaterial>();
  private skin(cells: number) { let m = this.skins.get(cells); if (!m) { m = new StandardMaterial('dino' + cells, this.g.scene); m.specularColor = Color3.Black(); m.sideOrientation = 1; new Surface(m, 'scaly', cells); this.skins.set(cells, m); } return m; }
  async load() { await this.rig.load('dinos'); }
  *populate(): Generator<null> {
    let k = 0; for (const [kind, n, lx, lz, r, pen] of GROUPS_AT) { const h = at(lx, lz), def = DINOS[kind]; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + k, x = h.x + Math.cos(a) * Math.min(r * 0.6, 8 + def.long), z = h.z + Math.sin(a) * Math.min(r * 0.6, 8 + def.long), scale = 0.9 + ((i * 37 + k * 11) % 10) * 0.02; this.list.push(this.make(def, x, z, { ...h, r }, k, i, n, !!pen, scale)); yield null; } k++; }
    this.ready = true;
  }
  private make(def: Def, x: number, z: number, home: Dino['home'], group: number, i: number, n: number, penned: boolean, scale: number): Dino {
    const mat = this.skin(CELLS[def.id]), a = new Animated(this.rig, this.rig.body(def.id, '', undefined, mat), def.id, scale, this.g.cast.shadow), L = def.long * 0.75; a.mesh.setBoundingInfo(new BoundingInfo(new Vector3(-L, -0.5, -L), new Vector3(L, def.tall * 1.5, L))); a.addFar(this.rig.body(def.id + '/lo', '', undefined, mat));
    return { def, a, x, y: heightAt(x, z), z, yaw: Math.random() * 6.28, v: 0, mode: 'graze', t: 0, hp: def.hp, home, goal: { x, z }, group, i, n, lost: 99, loud: 0, hurt: 0, sense: Math.random(), seen: false, bend: 0, bendT: 0, hit: false, darts: 0, gone: 0, penned, body: null, pitch: 0, scale };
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
        d.sense = 0.22; const to = Math.atan2(f.x - d.x, f.z - d.z), range = notice(def, { crouch: pl.crouch && !veh, speed: fast, night: g.sky.night, behind: Math.abs(wrapAngle(to - d.yaw)) > 1.9, vehicle: !!veh }); d.seen = !off && !d.penned && dist < range && (dist < 9 || g.phys.ray({ x: d.x, y: d.y + def.tall * 0.8, z: d.z }, { x: f.x - d.x, y: f.y + 1 - d.y - def.tall * 0.8, z: f.z - d.z }, 1) == null); if (d.seen) d.lost = 0;
        const far = dist2(f.x, f.z, d.home.x, d.home.z) > d.home.r + 170, m = think(def, d.mode, d.t, { dist: Math.max(0, dist - def.wide), seen: d.seen, lost: d.lost, loud: d.loud > 0 && !d.penned, hurt: d.hurt > 0, off: off || far || d.penned }); this.set(d, m); if (d.v > 0.5 && cam < 140) this.probe(d);
      }
      this.move(d, dt, f, dist, veh != null); this.knock(d, dist); this.show(d, dt, cam);
    }
  }
  private move(d: Dino, dt: number, f: V3, dist: number, veh: boolean) {
    const def = d.def; let want = 0, tx = d.goal.x, tz = d.goal.z; const to = Math.atan2(f.x - d.x, f.z - d.z);
    if (d.mode === 'graze') { const r = dist2(d.x, d.z, tx, tz); if (r > def.long * 0.6 + 2) want = d.home.r * 1.6 < dist2(d.x, d.z, d.home.x, d.home.z) ? def.run * 0.7 : def.walk; else if (d.t > 5 + d.i * 2) { d.t = Math.random() * 3; const a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * d.home.r; d.goal = { x: d.home.x + Math.cos(a) * q, z: d.home.z + Math.sin(a) * q }; } }
    else if (d.mode === 'flee') { tx = d.x - Math.sin(to) * 20 + (d.home.x - d.x) * 0.12; tz = d.z - Math.cos(to) * 20 + (d.home.z - d.z) * 0.12; want = def.run; }
    else if (d.mode === 'hunt' || d.mode === 'charge') { const a = to + (def.type === 'pack' ? flank(d.i, d.n, dist) : 0); tx = d.x + Math.sin(a) * 10; tz = d.z + Math.cos(a) * 10; want = def.run; }
    else if (d.mode === 'alert') { tx = f.x; tz = f.z; }
    else if (d.mode === 'strike') { tx = f.x; tz = f.z; if (!d.hit && d.t > 0.42) { d.hit = true; if (dist < def.reach + def.wide + (veh ? 2 : 0.6)) this.bite(d, veh); } }
    d.bendT -= dt; if (d.mode !== 'down' && d.mode !== 'sleep') { const a = Math.atan2(tx - d.x, tz - d.z) + (d.bendT > 0 ? d.bend : 0), turn = def.turn * (d.mode === 'graze' ? 0.6 : 1) * dt; if (want || d.mode === 'alert' || d.mode === 'strike') d.yaw += clamp(wrapAngle(a - d.yaw), -turn, turn); }
    d.v += (want - d.v) * damp(want > d.v ? 1.8 : 4, dt); let nx = d.x + Math.sin(d.yaw) * d.v * dt, nz = d.z + Math.cos(d.yaw) * d.v * dt; if (d.penned) { nx = clamp(nx, PEN.x - PEN.hx + 3, PEN.x + PEN.hx - 3); nz = clamp(nz, PEN.z - PEN.hz + 3, PEN.z + PEN.hz - 3); }
    const h = heightAt(nx, nz); if (h > 0.4 && !(isSafe(nx, nz) && (def.type === 'pack' || def.type === 'apex'))) { d.x = nx; d.z = nz; } else if (d.mode === 'graze') d.goal = { x: d.home.x, z: d.home.z };
    d.y += clamp(heightAt(d.x, d.z) - d.y, -8 * dt, 8 * dt); const L = def.long * 0.3, sx = Math.sin(d.yaw) * L, sz = Math.cos(d.yaw) * L; d.pitch += (-Math.atan2(heightAt(d.x + sx, d.z + sz) - heightAt(d.x - sx, d.z - sz), L * 2) - d.pitch) * damp(5, dt);
  }
  /** Looks ahead for trees, rocks, walls and water, and bends the path around them. */
  private probe(d: Dino) { const reach = 3 + d.def.long * 0.45 + d.v * 0.4, o = { x: d.x, y: d.y + Math.min(1.4, d.def.tall * 0.6), z: d.z }, free = (a: number) => { const x = Math.sin(a), z = Math.cos(a); return heightAt(d.x + x * reach, d.z + z * reach) > 0.6 && this.g.phys.ray(o, { x, y: 0, z }, reach) == null; }; if (free(d.yaw)) return; for (const k of [0.6, -0.6, 1.2, -1.2, 2]) if (free(d.yaw + k)) { d.bend = k; d.bendT = 0.7; return; } d.bend = 2.6; d.bendT = 0.9; }
  private bite(d: Dino, inside: boolean) {
    const g = this.g, pl = g.player, v = pl.vehicle, s = Math.sin(d.yaw), c = Math.cos(d.yaw); g.audio.thud(d, 14); if (inside && v) { v.damage(d.def.dmg * 0.9); const m = v.phys.body.mass(), k = d.def.type === 'apex' ? 5 : d.def.type === 'charger' ? 4 : 0.6; v.phys.body.applyImpulse({ x: s * m * k, y: m * k * 0.4, z: c * m * k }, true); g.camera.kick(0.5); if (v.openTop) g.hurt(d.def.dmg * 0.7, true); return; }
    g.hurt(d.def.dmg, true, true); if (!pl.rolling) pl.shove(s * (d.def.dmg > 20 ? 9 : 3), d.def.dmg > 20 ? 5 : 1.5, c * (d.def.dmg > 20 ? 9 : 3), d.def.dmg > 20 ? 0.9 : 0.25); g.camera.kick(0.4);
  }
  /** Cars hitting small animals, and big animals nudging people aside. */
  private knock(d: Dino, dist: number) {
    const g = this.g, pl = g.player; if (d.mode === 'down' || d.mode === 'sleep') return this.solid(d, false); const big = d.def.wide > 1; this.solid(d, big && dist < 90); if (!big) for (const v of g.fleet.list) { const q = v.pos, sp = Math.abs(v.speed); if (sp > 5 && dist2(q.x, q.z, d.x, d.z) < v.radius + 0.4 && Math.abs(q.y - d.y) < 3) { this.hurt(d, sp * 4, 'melee'); g.audio.thud(d, sp); break; } }
    if (big && !pl.vehicle && dist < d.def.wide + 0.5 && Math.abs(pl.pos.y - d.y) < d.def.tall) { pl.vel.x += ((pl.pos.x - d.x) / (dist || 1)) * 1.6; pl.vel.z += ((pl.pos.z - d.z) / (dist || 1)) * 1.6; }
  }
  private solid(d: Dino, on: boolean) {
    const w = this.g.phys.world; if (!on) { if (d.body) { w.removeRigidBody(d.body); d.body = null; } return; } const y = d.y + d.def.tall * 0.5; if (!d.body) { d.body = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(d.x, y, d.z)); w.createCollider(RAPIER.ColliderDesc.cuboid(d.def.wide * 0.8, d.def.tall * 0.45, d.def.long * 0.28).setCollisionGroups(GROUPS.beast), d.body); } d.body.setNextKinematicTranslation({ x: d.x, y, z: d.z }); d.body.setNextKinematicRotation({ x: 0, y: Math.sin(d.yaw / 2), z: 0, w: Math.cos(d.yaw / 2) });
  }
  private show(d: Dino, dt: number, cam: number) {
    const a = d.a, vis = cam < this.g.sky.viewDist * 0.7; a.setVisible(vis); if (!vis) return; const def = d.def; a.detail(cam < 14 + def.long * 2.2); if (!a.acting && d.mode !== 'down' && d.mode !== 'sleep') { if (d.v > def.walk * 1.7) a.play('run', d.v / def.run); else if (d.v > 0.3) a.play('walk', d.v / def.walk); else a.play('idle'); }
    a.lazy = cam < 45 ? 1 : !this.g.inView(d.x, d.z) ? 8 : cam < 110 ? 2 : 4; if (!((d.mode === 'down' || d.mode === 'sleep') && !a.acting)) a.update(dt); a.root.position.set(d.x, d.y, d.z); Quaternion.RotationYawPitchRollToRef(d.yaw, d.pitch, 0, a.root.rotationQuaternion!);
  }
  nearest(x: number, z: number, r: number, ok: (d: Dino) => boolean) { let best: Dino | null = null, bd = r; for (const d of this.list) { const q = dist2(d.x, d.z, x, z) - d.def.wide; if (q < bd && d.gone <= 0 && ok(d)) { bd = q; best = d; } } return best; }
}
