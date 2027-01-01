import { HAL, NACRE } from '../resort/isleplan';
import type { Game } from './game';
import { clamp, damp, wrapAngle, type V3 } from '../core/math';
import { heightAt } from '../world/terrain';
import { landAt } from '../sea/course';
import { chart, shoreAway } from '../world/shores';
import { Herd, type Creature } from '../world/swim';
import type { Target } from './combat';
import { Gardens } from './garden';

const R = Math.random, TAU = Math.PI * 2, deep = (x: number, z: number) => -heightAt(x, z);
/** Splitmix-style hash, so the same coral always grows in the same place. */
const hash = (a: number, b: number, c: number) => { let h = (a * 374761393 + b * 668265263 + c * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
interface Fish { a: number; r: number; h: number; f: number; tint: number; size: number; x: number; y: number; z: number; yaw: number; pitch: number; ph: number }
interface Shoal { kind: 'reef' | 'silver'; x: number; y: number; z: number; yaw: number; t: number; fish: Fish[]; live: boolean; scare: number }
interface Shark { x: number; y: number; z: number; yaw: number; pitch: number; ph: number; mood: 'roam' | 'circle' | 'strike' | 'leave' | 'dead'; t: number; health: number; live: boolean; turn: number }
/** Sharks, dolphins and whales live far out: at least this far from every shore. */
export const FAR_OUT = 1000;
/** A shark also wants deep water under it. */
export const SHARK = { deep: 24, clear: FAR_OUT, edge: 20, chance: 0.4, wait: 36 };
/** `floor` is the depth they turn back at. */
export const OFFSHORE = { dolphin: { deep: 15, clear: FAR_OUT, floor: 12 }, whale: { deep: 30, clear: FAR_OUT, floor: 24 } };
/** True where the sea is at least `depth` deep and no shore is nearer than `r` metres. */
export const offshore = (x: number, z: number, r: number, depth: number) => shoreAway(x, z) >= r && -landAt(x, z) >= depth;
interface Pod { x: number; z: number; yaw: number; live: boolean; list: Dolphin[] }
interface Dolphin { x: number; y: number; z: number; yaw: number; pitch: number; ph: number; vy: number; jump: number; air: boolean; slot: number }

/** Everything that lives in the sea. Animals are only kept near the player, and nothing runs when the sea is out of reach. */
export class SeaLife {
  private herd = {} as Record<Creature, Herd>; private shoals: Shoal[] = []; private sharks: Shark[] = []; private pods: Pod[]; private whale = { x: 0, z: 0, y: -20, yaw: 0, pitch: 0, roll: 0, ph: 0, t: 0, live: false, breach: false, blew: 0, splash: false }; private rays: { x: number; y: number; z: number; yaw: number; ph: number; live: boolean }[] = [];
  private t = 0; private look = 0; private on = false; private reefAt = [1e9, 1e9]; private seen = new Set<string>(); private warned = 0;
  gardens: Gardens;
  constructor(private g: Game) {
    this.gardens = new Gardens(g);
    for (const [k, n] of [['shark', 4], ['dolphin', 14], ['whale', 1], ['ray', 3], ['reef', 90], ['silver', 80], ['coral', 90], ['brain', 60], ['kelp', 80]] as [Creature, number][]) this.herd[k] = new Herd(g.scene, k, n);
    for (let i = 0; i < 5; i++) { const kind = i < 3 ? 'reef' : 'silver', tint = [0.1, 0.4, 0.6][i] ?? 0; this.shoals.push({ kind, x: 0, y: 0, z: 0, yaw: 0, t: 0, live: false, scare: 0, fish: Array.from({ length: kind === 'reef' ? 26 : 38 }, () => ({ a: R() * TAU, r: 0.5 + R() * (kind === 'reef' ? 2.4 : 3.4), h: (R() - 0.5) * 2, f: 0.5 + R() * 0.7, tint: i === 2 && R() < 0.3 ? 0.9 : tint, size: 0.8 + R() * 0.6, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, ph: R() * TAU })) }); }
    for (let i = 0; i < 1; i++) this.sharks.push({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, ph: 0, mood: 'roam', t: 0, health: 140, live: false, turn: 0 }); for (let i = 0; i < 2; i++) this.rays.push({ x: 0, y: 0, z: 0, yaw: 0, ph: 0, live: false });
    this.pods = [5, 4].map((n) => ({ x: 0, z: 0, yaw: 0, live: false, list: Array.from({ length: n }, (_, i) => ({ x: 0, y: -2, z: 0, yaw: 0, pitch: 0, ph: i, vy: 0, jump: 2 + i * 1.3, air: false, slot: i })) })); g.combat.sources.push(() => (this.on ? this.targets() : []));
  }
  /** Animals that can be shot at. Only sharks: the rest are harmless. */
  private targets(): Target[] { const g = this.g; return this.sharks.filter((s) => s.live && s.mood !== 'dead' && Math.hypot(s.x - g.player.pos.x, s.z - g.player.pos.z) < 90).map((s) => ({ x: s.x, y: s.y - 0.4, z: s.z, tall: 1, wide: 1.1, hurt: (d) => { s.health -= d; s.mood = s.health <= 0 ? 'dead' : 'leave'; s.t = 0; } })); }
  private spot(e: V3, near: number, far: number, min: number, max = 99): { x: number; z: number } | null { for (let i = 0; i < 14; i++) { const a = R() * TAU, r = near + R() * (far - near), x = e.x + Math.cos(a) * r, z = e.z + Math.sin(a) * r, d = deep(x, z); if (d > min && d < max && deep(x + Math.cos(a) * 12, z + Math.sin(a) * 12) > min * 0.7) return { x, z }; } return null; }
  /** Turns an animal away from land ahead of it. */
  private steer(o: { x: number; z: number; yaw: number }, want: number, rate: number, min: number, dt: number, ahead = 14, out = false) { const here = out ? shoreAway(o.x, o.z) : 0, free = (y: number) => { const x = o.x + Math.sin(y) * ahead, z = o.z + Math.cos(y) * ahead; if (out) { const w = shoreAway(o.x + Math.sin(y) * 90, o.z + Math.cos(y) * 90); if (w < FAR_OUT + 20 && w < here + 30) return false; } return deep(x, z) > min; }; if (!free(o.yaw)) { want = o.yaw + 1.6; for (const k of [0.6, -0.6, 1.3, -1.3, 2.2, -2.2, Math.PI]) if (free(o.yaw + k)) { want = o.yaw + k; break; } rate *= 2.4; } const d = clamp(wrapAngle(want - o.yaw), -rate * dt, rate * dt); o.yaw += d; return d / Math.max(dt, 1e-4); }
  private meet(id: string, text: string, d: number, far: number) { if (d < far && this.g.camera.eye.y < 40 && !this.seen.has(id)) { this.seen.add(id); this.g.toast(text, 'info'); } }

  update(dt: number, eye: V3) {
    const g = this.g; if (g.started) chart(); this.look -= dt; if (this.look <= 0) { this.look = 0.7; const on = g.started && !g.inside && eye.y < 120 && g.water.near(eye); if (this.on && !on) { this.gardens.hide(); for (const h of Object.values(this.herd)) h.hide(); } this.on = on; } if (!this.on || dt <= 0) return; this.t += dt; const was = this.gardens.here; this.gardens.update(dt, eye, g.water.glow); if (was !== this.gardens.here) this.reefAt = [1e9, 1e9];
    const light = g.water.glow, H = this.herd; for (const k of ['shark', 'dolphin', 'whale', 'ray', 'reef', 'silver'] as Creature[]) H[k].n = 0;
    if (eye.y < 30) { this.fish(dt, eye); this.glide(dt, eye); } this.hunt(dt, eye); this.play(dt, eye); this.giant(dt, eye); const grown = this.grow(eye);
    for (const k in H) H[k as Creature].draw(eye, this.t, light, k === 'coral' || k === 'brain' || k === 'kelp' ? grown : true);
  }
  private fish(dt: number, e: V3) {
    const p = this.g.player.pos; for (const s of this.shoals) {
      const reef = s.kind === 'reef', d = Math.hypot(s.x - e.x, s.z - e.z); if (!s.live || d > 95) { const q = this.spot(e, s.live ? 45 : 12, 75, reef ? 3 : 6, reef ? 24 : 99); s.live = !!q; if (!q) continue; s.x = q.x; s.z = q.z; s.yaw = R() * TAU; const f = -deep(q.x, q.z); s.y = reef ? f + 1.6 + R() * 1.4 : Math.max(f + 2, -2.5 - R() * 5); for (const k of s.fish) { k.x = s.x; k.y = s.y; k.z = s.z; } }
      s.t += dt; const pd = Math.hypot(p.x - s.x, p.y + 1 - s.y, p.z - s.z); s.scare += ((pd < 6 ? 1 : 0) - s.scare) * damp(pd < 6 ? 5 : 0.6, dt); const run = reef ? 0.5 + s.scare * 4 : 1.7 + s.scare * 5; this.steer(s, s.scare > 0.4 ? Math.atan2(s.x - p.x, s.z - p.z) : s.yaw + Math.sin(s.t * 0.23 + s.fish[0].a) * 0.8, 0.8 + s.scare * 4, reef ? 2.6 : 5, dt, 8); s.x += Math.sin(s.yaw) * run * dt; s.z += Math.cos(s.yaw) * run * dt; const f = -deep(s.x, s.z); s.y += (clamp(reef ? f + 2 : s.y, f + 1.4, -1.3) - s.y) * damp(0.8, dt);
      const wide = 1 - s.scare * 0.35; for (const k of s.fish) { const a = k.a + s.t * k.f * (reef ? 0.55 : 0.35), r = k.r * wide * (1 + 0.25 * Math.sin(s.t * 0.7 * k.f + k.a * 3)), tx = s.x + Math.cos(a) * r * 1.3, tz = s.z + Math.sin(a) * r, ty = Math.min(-0.35, s.y + k.h * (reef ? 0.8 : 1.3) + Math.sin(s.t * k.f + k.a) * 0.3), u = damp(2.6, dt), vx = (tx - k.x) * u, vy = (ty - k.y) * u, vz = (tz - k.z) * u, sp = Math.hypot(vx, vz) / Math.max(dt, 1e-4); k.x += vx; k.y += vy; k.z += vz; if (sp > 0.05) { k.yaw += wrapAngle(Math.atan2(vx, vz) - k.yaw) * damp(9, dt); k.pitch += (clamp(vy / Math.max(dt, 1e-4) / (sp + 0.5), -0.6, 0.6) - k.pitch) * damp(5, dt); } k.ph += dt * (6 + sp * 5); this.herd[s.kind].put(k.x, k.y, k.z, k.yaw, k.pitch, 0, k.size * (reef ? 1.15 : 1), k.ph, 0.7 + Math.min(1, sp * 0.3), k.tint); }
    }
  }
  private glide(dt: number, e: V3) { for (const r of this.rays) { if (!r.live || Math.hypot(r.x - e.x, r.z - e.z) > 130) { const q = this.spot(e, 30, 100, 8); r.live = !!q; if (!q) continue; r.x = q.x; r.z = q.z; r.yaw = R() * TAU; r.y = -deep(q.x, q.z) + 2.5; } const k = this.steer(r, r.yaw + Math.sin(this.t * 0.17 + r.ph) * 0.5, 0.45, 6, dt); r.x += Math.sin(r.yaw) * 1.8 * dt; r.z += Math.cos(r.yaw) * 1.8 * dt; r.y += (Math.min(-1.5, -deep(r.x, r.z) + 2.4 + Math.sin(this.t * 0.3) * 0.8) - r.y) * damp(0.5, dt); r.ph += dt * 1.9; this.herd.ray.put(r.x, r.y, r.z, r.yaw, 0, -k * 0.5, 1, r.ph, 1); } }
  /** Seconds until a shark may turn up again. */ private rare = 20;
  /** Open water all round, with no beach near. */
  private open(x: number, z: number) { return offshore(x, z, SHARK.clear, SHARK.edge); }
  private hunt(dt: number, e: V3) {
    const g = this.g, pl = g.player, p = pl.pos, prey = shoreAway(p.x, p.z) > FAR_OUT - 60 && pl.swimming && !pl.dead && !pl.vehicle && !g.story.run && !g.sports.busy && deep(p.x, p.z) > SHARK.edge; this.warned = Math.max(0, this.warned - dt);
    for (const s of this.sharks) {
      let d = Math.hypot(s.x - e.x, s.z - e.z); if (!s.live || d > 190 || shoreAway(s.x, s.z) < FAR_OUT - 80 || (s.mood === 'dead' && s.t > 40)) { s.live = false; if ((this.rare -= dt) > 0) continue; this.rare = SHARK.wait; if (R() > SHARK.chance) continue; const q = this.spot(e, 70, 150, SHARK.deep); s.live = !!q && this.open(q.x, q.z); if (!q || !s.live) continue; Object.assign(s, { x: q.x, z: q.z, y: -4, yaw: R() * TAU, mood: 'roam', t: 0, health: 140 }); d = 99; }
      s.t += dt; const dx = p.x - s.x, dz = p.z - s.z, pd = Math.hypot(dx, dz), to = Math.atan2(dx, dz); let sp = 2.4, want = s.yaw + Math.sin(this.t * 0.21 + s.x * 0.01) * 0.7, y = -3.2 + Math.sin(this.t * 0.16 + s.z) * 2.6, rate = 0.7; const floor = -deep(s.x, s.z) + 1.4;
      if (s.mood === 'dead') { s.y += (-0.35 - s.y) * damp(0.4, dt); this.herd.shark.put(s.x, s.y + g.water.heightAt(s.x, s.z) * 0.8, s.z, s.yaw, 0, Math.min(Math.PI, s.t * 1.4), 1, s.ph, 0); continue; }
      if (!prey && (s.mood === 'circle' || s.mood === 'strike')) { s.mood = 'roam'; s.t = 0; }
      if (s.mood === 'roam' && prey && pd < 34 && s.t > 9) { s.mood = 'circle'; s.t = 0; if (!this.warned) { this.warned = 30; g.toast('Shark! Get out of the water, or fight it off', 'bad'); g.audio.beep(160, 0.5); } }
      if (s.mood === 'circle') { sp = 4.2; rate = 1.5; want = to + (pd > 13 ? 0.5 : 1.75); y = -0.75; if (s.t > 7 && pd < 26) { s.mood = 'strike'; s.t = 0; } }
      else if (s.mood === 'strike') { sp = 7.6; rate = 2.6; want = to; y = p.y + 0.7; if (pd < 2.1 && Math.abs(s.y - p.y - 0.7) < 1.8) { g.fate = { title: 'Eaten', text: 'The shark got you' }; g.hurt(999); if (!pl.dead) g.fate = null; g.fx.splash({ x: p.x, y: 0.1, z: p.z }, 46); g.audio.splash(); g.camera.kick(0.9); s.mood = 'leave'; s.t = 0; } else if (s.t > 9) { s.mood = 'leave'; s.t = 0; } }
      else if (s.mood === 'leave') { sp = 6; rate = 1.6; want = to + Math.PI; y = -5; if (s.t > 7) { s.mood = 'roam'; s.t = 0; } }
      const k = this.steer(s, want, rate, SHARK.edge, dt, 16, true); s.turn += (k - s.turn) * damp(4, dt); s.x += Math.sin(s.yaw) * sp * dt; s.z += Math.cos(s.yaw) * sp * dt; const vy = (Math.max(floor, Math.min(-0.62, y)) - s.y) * damp(1.3, dt); s.y += vy; s.pitch += (clamp(vy / (sp * dt + 1e-4), -0.6, 0.6) - s.pitch) * damp(3, dt); s.ph += dt * (2 + sp * 0.75); this.herd.shark.put(s.x, s.y + g.water.heightAt(s.x, s.z) * clamp(1 + s.y * 0.15, 0, 1), s.z, s.yaw, s.pitch, -s.turn * 0.25, 1, s.ph, 0.7 + sp * 0.08); this.meet('shark', 'A shark. Keep your distance if you swim', d, 35);
    }
  }
  private play(dt: number, e: V3) { for (const [i, q] of this.pods.entries()) this.school(dt, e, q, i); }
  private school(dt: number, e: V3, q: Pod, nth: number) {
    const g = this.g, pl = g.player, swims = pl.swimming && !pl.vehicle && !pl.dead && !nth; if (!q.live || Math.hypot(q.x - e.x, q.z - e.z) > (nth ? 330 : 240) || shoreAway(q.x, q.z) < FAR_OUT - 80) { const s = this.spot(e, nth ? 120 : 45, nth ? 280 : 130, OFFSHORE.dolphin.deep); q.live = !!s && offshore(s.x, s.z, OFFSHORE.dolphin.clear, OFFSHORE.dolphin.deep); if (!q.live) return; if (!s) return; q.x = s.x; q.z = s.z; q.yaw = R() * TAU; for (const o of q.list) { o.x = s.x + o.slot * 2.6; o.z = s.z + (o.slot % 2) * 3; o.y = -2; o.yaw = q.yaw; o.vy = 0; o.air = false; } }
    const v = g.player.vehicle ?? g.sea.boat, boat = v && v.kind === 'boat' && v.speed > 6 ? v : null, bd = boat ? Math.hypot(boat.pos.x - q.x, boat.pos.z - q.z) : 999, ride = !!boat && !nth && bd < 130; let sp = 5; /* a fast boat attracts them, and they race along at its bow */
    if (ride && boat) { const b = boat.pos, ax = b.x + Math.sin(boat.yaw) * 9, az = b.z + Math.cos(boat.yaw) * 9; sp = Math.min(30, boat.speed + clamp(Math.hypot(ax - q.x, az - q.z) - 4, -3, 14)); this.steer(q, bd > 16 ? Math.atan2(ax - q.x, az - q.z) : boat.yaw, 2.4, 9, dt, 24, true); } else if (swims && Math.hypot(pl.pos.x - q.x, pl.pos.z - q.z) < 60) { /* curious about a swimmer: they come and circle */ const dx = pl.pos.x - q.x, dz = pl.pos.z - q.z, far = Math.hypot(dx, dz); sp = 3.4; this.steer(q, Math.atan2(dx, dz) + (far > 11 ? 0.25 : 1.6), 1.1, OFFSHORE.dolphin.floor, dt, 16, true); } else { /* they pass far out, where a good pair of eyes on the beach can just see them */ const dx = e.x - q.x, dz = e.z - q.z, far = Math.hypot(dx, dz); this.steer(q, far > 110 ? Math.atan2(dx, dz) : q.yaw + Math.sin(this.t * 0.13 + nth) * 0.5, 0.5, OFFSHORE.dolphin.floor, dt, 40, true); } q.x += Math.sin(q.yaw) * sp * dt; q.z += Math.cos(q.yaw) * sp * dt; let near = 999;
    for (const o of q.list) { const wing = o.slot - 1.5, side = ride && boat ? Math.sign(wing) * (boat.def.craft!.half.x + 2.2 + (Math.abs(wing) > 1 ? 2.6 : 0)) : wing * 2.7, back = (o.slot % 2) * 2.6, tx = q.x + Math.cos(q.yaw) * side - Math.sin(q.yaw) * back, tz = q.z - Math.sin(q.yaw) * side - Math.cos(q.yaw) * back, u = damp(2.4, dt), ox = o.x, oz = o.z; o.x += (tx - o.x) * u; o.z += (tz - o.z) * u; if (v && v.kind === 'boat') { /* they part around the hull */ const h = v.def.craft!.half, sn = Math.sin(v.yaw), cs = Math.cos(v.yaw), dx = o.x - v.pos.x, dz = o.z - v.pos.z, across = dx * cs - dz * sn, along = dx * sn + dz * cs, room = h.x + 1.3; if (Math.abs(across) < room && Math.abs(along) < h.z + 2.5) { const push = ((across < 0 ? -room : room) - across) * damp(30, dt); o.x += cs * push; o.z -= sn * push; } } const run = Math.max(1, Math.hypot(o.x - ox, o.z - oz) / Math.max(dt, 1e-4)); o.yaw += wrapAngle(q.yaw - o.yaw) * damp(4, dt); o.jump -= dt * (ride ? 2 : 1); const surf = g.water.heightAt(o.x, o.z);
      if (o.air) { o.vy -= 9.8 * dt; o.y += o.vy * dt; if (o.y < surf - 0.2) { o.air = false; g.fx.splash({ x: o.x, y: surf, z: o.z }, 16); o.jump = 3 + R() * 6; } } else { const goal = o.jump < 0.7 ? -2.2 : surf - 0.75 + Math.sin(this.t * 1.5 + o.slot * 1.3) * 0.62; o.vy += ((goal - o.y) * 2.2 - o.vy) * damp(3, dt); if (o.jump <= 0 && deep(o.x, o.z) > 5) { o.vy = 7.4 + R() * 1.6; o.air = true; o.y = Math.max(o.y, surf - 0.6); g.fx.splash({ x: o.x, y: surf, z: o.z }, 12); } o.y += o.vy * dt; }
      o.pitch += (Math.atan2(o.vy, Math.max(run, 5)) - o.pitch) * damp(o.air ? 9 : 5, dt); o.ph += dt * (4 + run * 0.5); this.herd.dolphin.put(o.x, o.y, o.z, o.yaw, o.pitch, 0, 1.05, o.ph, o.air ? 0.4 : 1); near = Math.min(near, Math.hypot(o.x - e.x, o.z - e.z)); }
    this.meet('dolphin', 'Dolphins. Race them in a fast boat and they will follow', near, 55);
  }
  private giant(dt: number, e: V3) {
    const g = this.g, w = this.whale; let d = Math.hypot(w.x - e.x, w.z - e.z); if (!w.live || d > 330 || shoreAway(w.x, w.z) < FAR_OUT - 80) { const s = this.spot(e, 90, 240, OFFSHORE.whale.deep); w.live = !!s && offshore(s.x, s.z, OFFSHORE.whale.clear, OFFSHORE.whale.deep); if (!w.live) return; if (!s) return; w.x = s.x; w.z = s.z; w.yaw = R() * TAU; w.t = R() * 12; w.y = -14; d = 200; }
    /* One round takes 40 seconds: rise, breathe twice at the surface, then dive with the tail up. Now and then it leaps out instead. */
    w.t += dt; if (w.t > 40) { w.t = 0; w.breach = R() < 0.45; w.blew = 0; w.splash = false; } const t = w.t, surf = g.water.heightAt(w.x, w.z), floor = -deep(w.x, w.z) + 3; let y: number, sp = 2.6, pitch: number, roll = 0;
    if (w.breach && t > 9 && t < 14) { const k = t - 9, v0 = 16.4; y = -9 + v0 * k - 5 * k * k; pitch = clamp(1.05 - k * 0.42, -0.5, 1.05); roll = clamp((k - 1) * 0.9, 0, 2.2); sp = 5; if (!w.splash && k > 1.7 && y < 0.5) { w.splash = true; for (let i = 0; i < 9; i++) g.fx.splash({ x: w.x + (R() - 0.5) * 9, y: surf, z: w.z + (R() - 0.5) * 9 }, 60); if (d < 160) { g.audio.splash(); if (d < 40) g.camera.kick(0.3); } } }
    else if (t < 9) { y = -13 + (w.breach ? 4 : 11.8) * (t / 9); pitch = 0.16; } else if (t < 27) { y = -1.15 + Math.sin(t * 0.8) * 0.3; pitch = Math.cos(t * 0.8) * 0.04; if (w.breach) y = -6 + clamp((t - 14) / 5, 0, 1) * 4.8; if (((w.blew < 1 && t > (w.breach ? 20 : 10.5)) || (w.blew < 2 && t > 24)) && d < 260) { w.blew++; g.fx.spout({ x: w.x + Math.sin(w.yaw) * 3.7, y: surf + 0.5, z: w.z + Math.cos(w.yaw) * 3.7 }); if (d < 70) g.audio.splash(); } } else { const k = t - 27; y = -1.15 + Math.sin(Math.min(k, 1.6) * 0.98) * 0.7 - Math.max(0, k - 1.2) * 1.05; pitch = -clamp(k * 0.28, 0, 0.62) + clamp((k - 6) * 0.12, 0, 0.62); }
    y = Math.max(y, Math.min(floor, -3)); const k = this.steer(w, w.yaw + Math.sin(this.t * 0.05) * 0.3, 0.16, OFFSHORE.whale.floor, dt, 60, true); w.x += Math.sin(w.yaw) * sp * dt; w.z += Math.cos(w.yaw) * sp * dt; w.y += (y - w.y) * (w.breach && t > 9 && t < 14 ? damp(14, dt) : damp(3, dt)); w.pitch += (pitch - w.pitch) * damp(2.2, dt); w.roll += (roll - k * 0.3 - w.roll) * damp(2, dt); w.ph += dt * (0.9 + sp * 0.12); this.herd.whale.put(w.x, w.y + surf * clamp(1 + w.y * 0.1, 0, 1), w.z, w.yaw, w.pitch, w.roll, 1, w.ph, 0.9); if (w.y > -3) this.meet('whale', 'A humpback whale', d, 130);
  }
  /** Coral on shallow ground and kelp a little deeper, laid out on a grid round the player. */
  private grow(e: V3) {
    const C = 5, N = 13, cx = Math.floor(e.x / C), cz = Math.floor(e.z / C); if (cx === this.reefAt[0] && cz === this.reefAt[1]) return false; this.reefAt = [cx, cz]; const H = this.herd; H.coral.n = H.brain.n = H.kelp.n = 0; if (e.y > 25 || this.gardens.here) return true;
    for (let r = 0; r <= N; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const a = cx + i, b = cz + j, bed = hash(Math.floor(a / 6), Math.floor(b / 6), 9), h = hash(a, b, 1); if (bed < 0.45 || h > 0.62) continue; const x = (a + hash(a, b, 2)) * C, z = (b + hash(a, b, 3)) * C; if (Math.hypot(x - HAL.x - NACRE.x, z - HAL.z - NACRE.z) < 14) continue; const d = deep(x, z); if (d < 2.6 || d > 34) continue; const s = 0.7 + hash(a, b, 4) * 0.9, tint = hash(a, b, 5), yaw = tint * TAU; if (d > 5.5 && bed > 0.72) H.kelp.put(x, -d - 0.1, z, yaw, 0, 0, Math.min(1.5, (d - 1) / 4) * (0.7 + tint * 0.6), tint * 9, 1, tint); else if (h < 0.3) H.coral.put(x, -d - 0.05, z, yaw, 0, 0, s * 1.3, 0, 0, [0.02, 0.09, 0.86, 0.75, 0.55][Math.floor(tint * 5)]); else H.brain.put(x, -d - 0.12, z, yaw, 0, 0, s * 1.4, 0, 0, tint); }
    return true;
  }
}
