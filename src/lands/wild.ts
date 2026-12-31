import type { Game } from '../game/game';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { Color3, Quaternion, StandardMaterial, Vector3 } from '../gfx/babylon';
import { Surface } from '../gfx/surface';
import { Animated, RigSet } from '../entities/animated';
import { live, newLife, swell, swing, type Life } from '../dino/alive';
import { GROUPS, RAPIER } from '../physics/physics';
import { heightAt } from '../world/terrain';
import { clamp, damp, dist2, wrapAngle } from '../core/math';
import { BEASTS, STOP, next, type Act, type Beast, type BeastDef, type Herd } from './beasts';

/** A folk-tale creature on the bones of a real animal. */
export interface Form { id: string; name: string; note: string; scale: number; recolor?: (c: Uint8Array) => void; /** Adds wings, horns and the like, and returns what moves them. */ dress: (a: Animated, g: Game) => ((dt: number, run: number) => void) | null }
interface One { extra: ((dt: number, run: number) => void) | null; def: BeastDef; a: Animated; life: Life; x: number; y: number; z: number; yaw: number; v: number; act: Act; t: number; sense: number; home: { x: number; z: number; r: number }; goal: { x: number; z: number }; herd: number; i: number; n: number; scale: number; pitch: number; bend: number; bendT: number; loud: number; turned: number; faced: number; body: RAPIER.RigidBody | null; bite: number }
/** Herds that graze, wander, look up, run or warn you off. Nobody here is harmed, and nobody harms you. */
export class Wild {
  list: One[] = []; private rig: RigSet; private skins = new Map<number, StandardMaterial>(); private callT = 9; private bones!: { neck: number[]; head: number[]; tail: number[]; chest: number; ears: number[] }; /** Called the first time an animal is seen from close by. */ met: ((d: BeastDef, form?: Form) => void) | null = null;
  constructor(private g: Game, private cx: number, private cz: number, private herds: Herd[], /** Ground they will not cross. */ private bar: (x: number, z: number) => boolean, private forms?: Form[]) { this.rig = new RigSet(g.scene, this.skin(180)); this.rig.keepAlpha = true; g.bus.on('crime', ({ type, at: p }) => { if (type === 'shots') this.noise(p.x, p.z, 120); }); g.bus.on('explode', ({ at: p }) => this.noise(p.x, p.z, 200)); }
  private skin(cells: number) { let m = this.skins.get(cells); if (!m) { m = new StandardMaterial('beast' + cells, this.g.scene); m.specularColor = Color3.Black(); m.sideOrientation = 1; new Surface(m, 'scaly', cells); this.skins.set(cells, m); } return m; }
  noise(x: number, z: number, r: number) { for (const b of this.list) if (dist2(b.x, b.z, x, z) < r) b.loud = 3; }
  async load() { await this.rig.load('animals'); const B = this.rig.data.file.bones, ix = (r: RegExp) => B.flatMap((b, i) => (r.test(b) ? [i] : [])); this.bones = { neck: ix(/^(Neck\d?|Head|Ear\..|Snout2?)$/), head: ix(/^(Head|Ear\..|Snout2?)$/), tail: ix(/^Tail/), chest: B.indexOf('Torso'), ears: ix(/^Ear/) }; }
  *populate(): Generator<null> {
    for (const [k, [kind, n, hx, hz, r]] of this.herds.entries()) for (let i = 0; i < n; i++) {
      const form = this.forms?.[k], paint = form?.recolor, tag = paint ? form!.id : '', def = BEASTS[kind], a = i * 2.4 + k, d = i ? Math.min(r * 0.7, def.long * (0.9 + i * 0.35)) : 0, x = this.cx + hx + Math.cos(a) * d, z = this.cz + hz + Math.sin(a) * d, young = n > 3 && i === n - 1 && kind !== 'fox', scale = (young ? 0.55 : 0.93 + ((i * 37 + k * 11) % 10) * 0.016) * (form?.scale ?? 1), m = this.skin(def.cells), an = new Animated(this.rig, this.rig.body(kind, tag, paint, m), kind, scale, this.g.cast.shadow), L = def.long * 0.75;
      an.mesh.setBoundingInfo(new BoundingInfo(new Vector3(-L, -0.4, -L), new Vector3(L, def.tall * 1.3, L))); an.addFar(this.rig.body(kind + '/lo', tag, paint, m)); const life = newLife(Math.random()), last = this.rig.data.n * 16, B = this.bones, o: One = { extra: form?.dress(an, this.g) ?? null, def, a: an, life, x, y: heightAt(x, z), z, yaw: Math.random() * 6.28, v: 0, act: 'graze', t: Math.random() * 6, sense: Math.random(), home: { x: this.cx + hx, z: this.cz + hz, r }, goal: { x, z }, herd: k, i, n, scale, pitch: 0, bend: 0, bendT: 0, loud: 0, turned: 0, faced: 0, body: null, bite: 0 }, effort = () => clamp((o.v - def.walk) / Math.max(1, def.run - def.walk), 0, 1);
      an.layer = (p) => { swing(p, B.neck, life.look * 0.5, life.nod); swing(p, B.head, life.look * 0.4, life.nod * 0.6); for (let q = 0; q < B.tail.length; q++) swing(p, B.tail.slice(q), Math.sin(life.t * 2.1 - q * 0.8) * 0.16 * (1 - effort() * 0.6), 0); if (def.id !== 'elephant') for (const e of B.ears) swing(p, [e], Math.sin(life.t * 1.7 + e) > 0.94 ? 0.35 : 0); };
      an.after = (mt, j) => { const b = Math.sin(life.breath) * (0.013 + effort() * 0.012); swell(mt, j, B.chest, 1 + b, 1 + b * 0.6); mt[last] = 1 - life.shut; }; an.setVisible(false); this.list.push(o); yield null;
    }
    /* coats are prepared now, so nobody is missing at the first meeting */ for (const m of this.skins.values()) { const a = this.list.find((o) => o.a.mesh.material === m); if (a) void m.forceCompilationAsync(a.a.mesh).catch(() => {}); }
  }
  private set(o: One, m: Act) { if (o.act === m) return; o.act = m; o.t = 0; if (m === 'warn') { this.g.audio.roar(o, o.def.id === 'rhino' ? 0.6 : o.def.id === 'wolf' ? 0.12 : 0.42); } }
  update(dt: number) {
    const g = this.g, pl = g.player, f = g.focus, eye = g.camera.eye, veh = pl.vehicle, speed = veh ? Math.abs(veh.speed) : pl.speed, off = !g.started || pl.dead || f.y - heightAt(f.x, f.z) > 14 || !!g.inside;
    for (const o of this.list) {
      const d = o.def, cam = dist2(o.x, o.z, eye.x, eye.z), dist = dist2(o.x, o.z, f.x, f.z); if (cam > 330) { o.a.setVisible(false); this.solid(o, false); continue; } o.t += dt; o.loud = Math.max(0, o.loud - dt); o.sense -= dt;
      if (o.sense <= 0) { o.sense = 0.25; this.set(o, next(d, o.act, o.t, { dist, speed, crouch: pl.crouch && !veh, vehicle: !!veh, loud: o.loud > 0, off })); if (o.act === 'flee' && o.t < 0.3) for (const q of this.list) if (q.herd === o.herd && q.def.mood === 'shy' && dist2(q.x, q.z, o.x, o.z) < 18) this.set(q, 'flee'); if (o.v > 0.3 && cam < 130) this.probe(o); if (!off && dist < 22 + d.long * 2 && cam < 60 && g.inView(o.x, o.z)) this.met?.(d, this.forms?.[o.herd]); }
      this.move(o, dt, f); this.solid(o, d.wide >= 0.7 && dist < 60); if (d.wide < 0.7 && !veh && dist < d.wide + 0.45 && Math.abs(pl.pos.y - o.y) < d.tall) { pl.vel.x += ((pl.pos.x - o.x) / (dist || 1)) * 1.2; pl.vel.z += ((pl.pos.z - o.z) / (dist || 1)) * 1.2; } this.show(o, dt, cam, f);
    }
    this.callT -= dt; if (this.callT <= 0) { this.callT = 16 + Math.random() * 26; const l = this.list.filter((o) => /elephant|lion|tiger|bear/.test(o.def.id) && dist2(o.x, o.z, f.x, f.z) < 190), o = l[Math.floor(Math.random() * l.length)]; if (o) g.audio.roar(o, o.def.id === 'elephant' ? 0.34 : 0.5); }
  }
  private move(o: One, dt: number, f: { x: number; z: number }) {
    const d = o.def, to = Math.atan2(f.x - o.x, f.z - o.z), dist = dist2(o.x, o.z, f.x, f.z); let want = 0, aim: number | null = null;
    if (o.act === 'graze') { const r = dist2(o.x, o.z, o.goal.x, o.goal.z), away = dist2(o.x, o.z, o.home.x, o.home.z) > o.home.r * 1.5; if (r > d.long * 0.5 + 1.2) { want = away ? d.run * 0.55 : d.walk; aim = Math.atan2(o.goal.x - o.x, o.goal.z - o.z); } else if (o.t > 9 + o.i * 2.3) { o.t = Math.random() * 4; const lead = this.list.find((q) => q.herd === o.herd && q.i === 0)!, a = Math.random() * 6.28; let x = o.home.x + Math.cos(a) * o.home.r * Math.sqrt(Math.random()), z = o.home.z + Math.sin(a) * o.home.r * Math.sqrt(Math.random()); if (o.i && d.mood !== 'bold') { const k = (o.i / o.n) * 6.28 + Math.random(), q = d.long * (0.8 + 0.22 * o.n); x = lead.goal.x + Math.cos(k) * q; z = lead.goal.z + Math.sin(k) * q; } if (!this.bar(x, z)) o.goal = { x, z }; } }
    else if (o.act === 'flee') { const hx = (o.home.x - o.x) * 0.03, hz = (o.home.z - o.z) * 0.03; aim = Math.atan2(-Math.sin(to) + hx + (o.i % 3 - 1) * 0.2, -Math.cos(to) + hz); want = d.run; o.goal = { x: o.x, z: o.z }; } else if (o.act === 'warn') { aim = to; want = o.t > 0.7 && o.t < 2 && dist > STOP + d.long * 0.5 ? d.run * 0.8 : 0; } else if (o.act === 'alert') aim = d.mood === 'calm' ? null : to;
    o.bendT -= dt; if (aim != null) { const a = aim + (o.bendT > 0 ? o.bend : 0), k = d.turn * (o.act === 'graze' ? 0.55 : 1.2) * dt; o.yaw += clamp(wrapAngle(a - o.yaw), -k, k); if (Math.abs(wrapAngle(a - o.yaw)) > 1.3) want *= 0.35; } o.v += (want - o.v) * damp(want > o.v ? 1.8 : 3.5, dt);
    const nx = o.x + Math.sin(o.yaw) * o.v * dt, nz = o.z + Math.cos(o.yaw) * o.v * dt; if (!this.bar(nx, nz)) { o.x = nx; o.z = nz; } else { o.v *= 0.5; o.goal = { x: o.home.x, z: o.home.z }; if (o.act === 'flee') { o.bend = 1.6; o.bendT = 0.8; } }
    o.y += clamp(heightAt(o.x, o.z) - o.y, -7 * dt, 7 * dt); const L = d.long * 0.32, sx = Math.sin(o.yaw) * L, sz = Math.cos(o.yaw) * L; o.pitch += (-Math.atan2(heightAt(o.x + sx, o.z + sz) - heightAt(o.x - sx, o.z - sz), L * 2) - o.pitch) * damp(5, dt);
  }
  /** Looks ahead for trees and rocks and bends the path round them. */
  private probe(o: One) { const reach = 1.6 + o.def.long * 0.6 + o.v * 0.5, from = { x: o.x, y: o.y + Math.min(1.1, o.def.tall * 0.6), z: o.z }, free = (a: number) => { const x = Math.sin(a), z = Math.cos(a); return !this.bar(o.x + x * reach, o.z + z * reach) && this.g.phys.ray(from, { x, y: 0, z }, reach, GROUPS.hitSolid) == null; }; if (free(o.yaw)) return; for (const k of [0.6, -0.6, 1.2, -1.2, 2]) if (free(o.yaw + k)) { o.bend = k; o.bendT = 0.7; return; } o.bend = 2.6; o.bendT = 0.9; }
  private solid(o: One, on: boolean) { const w = this.g.phys.world; if (!on) { if (o.body) { w.removeRigidBody(o.body); o.body = null; } return; } const y = o.y + o.def.tall * 0.45 * o.scale; if (!o.body) { o.body = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(o.x, y, o.z)); w.createCollider(RAPIER.ColliderDesc.cuboid(o.def.wide * 0.6 * o.scale, o.def.tall * 0.4 * o.scale, o.def.long * 0.3 * o.scale).setCollisionGroups(GROUPS.beast), o.body); } o.body.setNextKinematicTranslation({ x: o.x, y, z: o.z }); o.body.setNextKinematicRotation({ x: 0, y: Math.sin(o.yaw / 2), z: 0, w: Math.cos(o.yaw / 2) }); }
  private show(o: One, dt: number, cam: number, f: { x: number; z: number }) {
    const a = o.a, d = o.def, on = cam < this.g.sky.viewDist * 0.5; a.setVisible(on); if (!on) return; a.detail(cam < 16 + d.long * 3); const [w, r] = d.gait; if (!a.acting) { if (o.v > d.walk * 1.8) a.play('run', o.v / r / o.scale); else if (o.v > 0.15) a.play('walk', o.v / w / o.scale); else a.play(o.act === 'graze' && o.t > 2.5 && (o.i * 3 + Math.floor(o.t / 7)) % 4 !== 3 ? 'eat' : 'idle', 1); }
    o.turned += (wrapAngle(o.yaw - o.faced) / Math.max(dt, 0.001) - o.turned) * damp(6, dt); o.faced = o.yaw; const dist = dist2(f.x, f.z, o.x, o.z); live(o.life, dt, d.tall, clamp((o.v - d.walk) / Math.max(1, d.run - d.walk), 0, 1), dist < 20 ? wrapAngle(Math.atan2(f.x - o.x, f.z - o.z) - o.yaw) : null, o.turned, false); a.lazy = cam < 40 ? 1 : !this.g.inView(o.x, o.z) ? 8 : cam < 100 ? 2 : 4; a.update(dt); o.extra?.(dt, clamp((o.v - d.walk) / Math.max(1, d.run - d.walk), 0, 1)); a.root.position.set(o.x, o.y, o.z); Quaternion.RotationYawPitchRollToRef(o.yaw, o.pitch, 0, a.root.rotationQuaternion!);
  }
  hide() { for (const o of this.list) { o.a.setVisible(false); this.solid(o, false); } }
}
export type { Beast };
