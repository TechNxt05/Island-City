import type { Game } from './game';
import { QAD, sands } from '../lands/qadira';
import { inTube } from '../world/crossings';
import { Vehicle } from '../entities/vehicle';
import { Riders } from './riders';
import { DEFS } from '../entities/vehicleDefs';
import { CarBody } from '../physics/car';
import type { CraftBody } from '../physics/craft';
import { dist2, lerp, rotate, type V3 } from '../core/math';
import { PADS, RUNWAY, TAXI } from '../world/layout';
import { NAV } from '../entities/craftModels';
import { lampWorks } from '../entities/lamps';
import { Color3 } from '../gfx/babylon';
import { heightAt, surfaceAt } from '../world/terrain';

/** Airfield and raceway yard surfaces, which are drawn over plain ground. */
const onTarmac = (x: number, z: number) => (Math.abs(x - RUNWAY.x) < RUNWAY.w / 2 && z > RUNWAY.z0 && z < RUNWAY.z1) || (x > TAXI.x - TAXI.w / 2 && x < -520 && z > -110 && z < 420) || (x > 400 && x < 800 && z > -90 && z < -42);
const onPavedPad = (x: number, z: number) => PADS.some((p) => p.ground !== 'grass' && p.ground !== 'suburb' && Math.abs(x - p.x) < p.hx && Math.abs(z - p.z) < p.hz);
/** Owns every vehicle in the world: spawning, damage, fires and explosions. */
export class Fleet {
  list: Vehicle[] = [];
  constructor(private g: Game) {}
  spawn(def: string, pos: V3, yaw: number, paint: string | null = null): Vehicle {
    const g = this.g, v = new Vehicle(g.scene, g.bank, g.phys, g.env, def, pos, yaw, paint); this.list.push(v);
    v.onCrash = (dv, hx, hz) => {
      if (v.dead) return; const lamps = this.lamps(v); if (Math.hypot(hx, hz) > 2.6) v.dent(hx, hz, (dv - 2.6) / 14); this.shed(v, dv, hx, hz, lamps); const p = v.pos, near = dist2(p.x, p.z, g.player.pos.x, g.player.pos.z) < 60; if (g.time - v.lastHit > 0.15 && near && dv > 4) { const f = rotate(v.phys.body.rotation(), { x: 0, y: 0.6, z: Math.sign(v.speed || 1) * v.length * 0.5 }); g.fx.sparks({ x: p.x + f.x, y: p.y + f.y, z: p.z + f.z }, Math.min(40, dv * 2)); }
      if (dv > Riders.THROW && v.driver !== 'racer' && g.riders.fall(v, true)) v.driver = 'none';
      v.lastHit = g.time; v.damage((dv - 3.2) * (g.races.active ? 0.5 : v.driver === 'player' ? 2 * g.life.power('driving') : 1.5) * (v.def.cls === 'air' ? 1.5 : 1)); g.bus.emit('crash', { v, dv });
      if (v.driver === 'player') { g.camera.kick(dv / 22); if (dv > 11) g.hurt((dv - 11) * (v.def.cls === 'bike' ? 3 : 1.5)); }
    };
    return v;
  }
  /** How many lamps still work at the front and at the back. */
  private lamps(v: Vehicle) { return [true, false].map((front) => [1, -1].filter((s) => lampWorks(v.dents, front, s, v.id)).length); }
  /** Glass from a lamp that has just broken, and scraps of bodywork after a hard hit. hx and hz point towards the blow. */
  private shed(v: Vehicle, dv: number, hx: number, hz: number, was: number[]) {
    const g = this.g, p = v.pos, H = Math.hypot(hx, hz); if (!v.def.handling || H < 0.1 || dist2(p.x, p.z, g.player.pos.x, g.player.pos.z) > 70) return; const now = this.lamps(v), broke = v.def.cls !== 'bike' && now.some((n, i) => n < was[i]), n = dv > 7 ? Math.min(9, Math.round((dv - 5) * 1.1)) : 0; if (!broke && !n) return;
    const x = hx / H, z = hz / H, r = v.length * 0.5, at = { x: p.x + x * r, y: p.y + 0.6, z: p.z + z * r }, away = { x: x * 1.4, y: 0, z: z * 1.4 }, floor = g.groundAt(at.x, at.z) + v.raise; if (broke) g.fx.bits.toss(at, away, 14, 0.13, [0.85, 0.93, 1], floor); if (n) { const c = Color3.FromHexString(v.paint ?? '#8a8f98'); g.fx.bits.toss(at, away, n, 0.42, [c.r, c.g, c.b], floor); g.fx.bits.toss(at, away, Math.ceil(n / 2), 0.26, [0.07, 0.07, 0.08], floor); }
  }
  /** Drops a vehicle on the ground, or on the sea for boats. */
  spawnAt(def: string, x: number, z: number, yaw: number, paint: string | null = null) { const k = DEFS[def].craft?.kind, y = k === 'boat' || k === 'sub' ? 0.2 : this.g.groundAt(x, z) + 0.25; return this.spawn(def, { x, y, z }, yaw, paint); }
  remove(v: Vehicle) { const i = this.list.indexOf(v); if (i >= 0) { this.list.splice(i, 1); this.g.riders.drop(v); this.g.cabin.gone(v); this.g.bonnet.gone(v); v.dispose(); } }
  nearest(p: V3, max: number, ok: (v: Vehicle) => boolean = () => true) { let best: Vehicle | null = null, bd = max; for (const v of this.list) { const q = v.pos, d = Math.hypot(q.x - p.x, (q.y - p.y) * 0.6, q.z - p.z) - v.length * 0.32; if (d < bd && ok(v)) { bd = d; best = v; } } return best; }

  surface(v: Vehicle, x: number, z: number, y: number) { const off = v.def.handling?.offroad ?? 1, s = surfaceAt(x, z), wet = (1 - this.g.sky.wet * 0.16) * (1 - this.g.sky.cover * 0.2 * (1 - off * 0.4)); if (s === 1 || s === 3 || onPavedPad(x, z) || y > heightAt(x, z) + 0.6) return wet; const sea = x > QAD.x - QAD.half && Math.abs(z - QAD.z) < QAD.half && x < QAD.x + QAD.half ? sands(x - QAD.x, z - QAD.z) : 0; /* deep sand swallows the wheels of a road car */ return (s === 2 ? lerp(0.82, 1, off) : lerp(0.6 - sea * 0.16, 1, off)) * wet; }
  step(dt: number) { for (const v of this.list) { const p = v.pos; v.step(dt, v.phys instanceof CarBody ? this.surface(v, p.x, p.z, p.y) : 1); if (v.phys instanceof CarBody) v.soil(dt, !surfaceAt(p.x, p.z) && !onTarmac(p.x, p.z) && !onPavedPad(p.x, p.z), this.g.sky.wet); if (v.phys instanceof CarBody) v.raise = p.y > heightAt(p.x, p.z) + 0.5 ? 0 : surfaceAt(p.x, p.z) ? 0.07 : onTarmac(p.x, p.z) ? 0.055 : 0; } }
  afterStep(dt: number) {
    const g = this.g; g.garage?.carry(); for (const v of [...this.list]) {
      v.afterStep(); const p = v.pos;
      if (v.phys instanceof CarBody && !v.dead && p.y + 0.9 < g.water.heightAt(p.x, p.z) && !inTube(p.x, p.y + 1, p.z)) { v.damage(dt * 60); if (v.health <= 0) v.wreck(); }
      if (v.health <= 0 && !v.dead) { v.burning += dt; if (v.burning > 4) this.explode(v); }
      if (p.y < -70) { if (v.driver !== 'player') this.remove(v); }
    }
  }
  explode(v: Vehicle) {
    const g = this.g, at = v.pos; if (v.dead) return; g.riders.fall(v, true); v.wreck(); g.fx.explosion({ x: at.x, y: at.y + 1, z: at.z }); g.bus.emit('explode', { v, at }); v.phys.body.applyImpulse({ x: 0, y: 7 * v.phys.body.mass(), z: 0 }, true); v.phys.body.applyTorqueImpulse({ x: v.phys.body.mass() * 2, y: 0, z: v.phys.body.mass() * 3 }, true);
    for (const o of this.list) if (o !== v) { const p = o.pos, d = Math.hypot(p.x - at.x, p.z - at.z); if (d < 9) { o.damage((9 - d) * 14); const m = o.phys.body.mass(); o.phys.body.applyImpulse({ x: ((p.x - at.x) / (d + 0.5)) * m * 6, y: m * 4, z: ((p.z - at.z) / (d + 0.5)) * m * 6 }, true); } }
    const pd = Math.hypot(g.player.pos.x - at.x, g.player.pos.z - at.z); if (pd < 40) g.camera.kick(1 - pd / 45); if (g.player.vehicle === v) g.hurt(999); else if (pd < 9) { g.hurt((9 - pd) * 14); g.player.shove((g.player.pos.x - at.x) * 1.5, 6, (g.player.pos.z - at.z) * 1.5); }
  }
  view(alpha: number, dt: number) {
    const g = this.g, e = g.camera.eye, far = g.preset.view * 0.75;
    for (const v of this.list) {
      const p = v.pos, d = Math.hypot(p.x - e.x, p.z - e.z), vis = d < far || v === g.player.vehicle; /* the camera follows the drawn car, so the player's own must never be skipped */ v.setVisible(vis); if (!vis) continue; v.detail(d); v.view(alpha, dt); if (d > 130) continue;
      if (v.health < v.maxHealth * 0.3 || v.dead) { const o = rotate(v.phys.body.rotation(), { x: 0, y: 0.9, z: v.length * 0.36 }), q = { x: p.x + o.x, y: p.y + o.y, z: p.z + o.z }; if (v.dead ? Math.random() < dt * 5 : Math.random() < dt * 14) g.fx.smoke(q, v.health <= 0 ? 1 : 0.5, 1); if (v.burning > 0 && !v.dead) g.fx.fire(q, 2); }
      const c = v.phys; if (c instanceof CarBody) { const slide = Math.abs(c.slip) > 4 || (c.controls.handbrake && Math.abs(c.speed) > 5), rut = d < 60 && !v.dead && Math.abs(c.speed) > 1 && v.raise === 0 && surfaceAt(p.x, p.z) !== 1 && p.y < heightAt(p.x, p.z) + 1.6 && !onPavedPad(p.x, p.z); for (let i = 2; i < 4; i++) { const id = v.id + ':' + i; if (slide && c.vc.wheelIsInContact(i)) { const q = c.vc.wheelContactPoint(i); if (q) { g.fx.mark(id, q.x, q.y + 0.09, q.z); const hot = Math.min(1, (Math.abs(c.slip) - 2) / 9 + (c.controls.handbrake ? 0.3 : 0)); if (d < 140 && hot > 0 && Math.random() < dt * (14 + hot * 26)) { const u = c.body.linvel(); g.fx.tyre({ x: q.x, y: q.y + 0.18, z: q.z }, u.x * 0.3, u.z * 0.3, hot * (1 - g.sky.wet * 0.7)); } } } else if (rut && c.vc.wheelIsInContact(i)) { const q = c.vc.wheelContactPoint(i); if (q) g.fx.mark(id + 's', q.x, heightAt(q.x, q.z) + 0.05, q.z, v.def.cls === 'bike' ? 0.07 : 0.13, true); } else { g.fx.lift(id); g.fx.lift(id + 's'); } }
        if (d < 45 && !v.dead && v.driver !== 'none') { const s = Math.abs(c.speed), gas = Math.max(0, c.controls.throttle), sooty = v.def.engine === 'truck', at = (x: number, y: number, z: number) => { const o = rotate(c.body.rotation(), { x, y, z }); return { x: p.x + o.x, y: p.y + o.y, z: p.z + o.z }; }; if (d < 28 && s < 16 && Math.random() < dt * (3 + gas * (sooty ? 22 : 12))) g.fx.exhaust(at(v.def.cls === 'bike' ? 0.2 : 0.45, 0.32, -v.length / 2), sooty && gas > 0.4); if (s > 7 && c.grounded > 1 && g.sky.wet < 0.4 && !(d < 90 && g.sports.snow.at(p) > 0.3) && v.raise === 0 && !surfaceAt(p.x, p.z) && p.y < heightAt(p.x, p.z) + 1.6 && Math.random() < dt * Math.min(24, s)) { const sandy = p.y < 5 || g.isle.near; g.fx.dirt(at((Math.random() - 0.5) * 1.6, 0.15, -v.length * 0.36), sandy ? 3 : 1, 1, p.y < 5); } } }
      if (c instanceof CarBody && d < 90 && !v.dead && Math.abs(c.speed) > 2.5 && v.raise === 0) { /* snow flies from the wheels, more when they spin or slide, and off the nose when ploughing on */ const deep = g.sports.snow.at(p); if (deep > 0.3) { const s = Math.abs(c.speed), u = c.body.linvel(), hard = Math.min(1, deep * (s / 24 + Math.abs(c.slip) / 9 + (c.controls.throttle > 0 && s < 8 ? 0.35 : 0) + (c.controls.handbrake ? 0.3 : 0))); for (let i = 0; i < 4; i++) { if (!c.vc.wheelIsInContact(i) || Math.random() > dt * (i > 1 ? 16 + hard * 34 : hard * 22)) continue; const q = c.vc.wheelContactPoint(i); if (q) g.fx.plough({ x: q.x, y: q.y + 0.1, z: q.z }, u.x, u.z, i > 1 ? hard : hard * 0.7); } } }
      if (v.kind === 'plane' && v.phys.grounded === 0 && Math.abs(v.speed) > 34 && (p.y > 110 || Math.abs((c as CraftBody).controls.steer) > 0.3)) { const q = v.phys.body.rotation(), tip = [...(NAV[v.def.id] ?? [])].sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]))[0] ?? [v.def.craft!.half.x, 0.1, -0.6]; const l = v.phys.body.linvel(), back = { x: l.x * dt, y: l.y * dt, z: l.z * dt }; if (dt > 0) for (const e of [-1, 1]) { const o = rotate(q, { x: e * Math.abs(tip[0]), y: tip[1], z: tip[2] - 0.4 }); g.fx.vapour({ x: p.x + o.x, y: p.y + o.y, z: p.z + o.z }, back); } }
      else if (v.kind === 'boat' && v.phys.grounded > 0) { const h = v.def.craft!.half, q = v.phys.body.rotation(), s = Math.abs(v.speed), put = (x: number, z: number) => { const o = rotate(q, { x, y: 0, z }); return { x: p.x + o.x, y: g.water.heightAt(p.x + o.x, p.z + o.z), z: p.z + o.z }; }; const lit = 0.25 + 0.75 * g.water.glow, by = v.phys.body.linvel(); /* the bow wave starts beside the hull */ g.wakes.trail(v.id, put(0, h.z * 0.4), v.yaw, h.x, v.speed); /* a fast boat throws a plume up from the propeller */ if (s > 11 && Math.random() < dt * s * 1.6) g.fx.spray(put((Math.random() - 0.5) * h.x * 0.5, -h.z * 1.02), v.yaw + Math.PI, s * 0.6, 1.5, lit, by); if (s > 6 && s <= 11 && Math.random() < dt * 30) g.fx.splash(put(0, -h.z), 3); /* the bow throws spray to both sides */ if (s > 9) for (const e of [-1, 1]) if (Math.random() < dt * s * 1.8) g.fx.spray(put(e * h.x * 0.9, h.z * (0.15 + Math.random() * 0.35)), v.yaw + e * 1.15, s, 0.8, lit, by); }
      else if (v.kind === 'heli' && (c as CraftBody).running && p.y < g.water.heightAt(p.x, p.z) + 14 && heightAt(p.x, p.z) < -1 && Math.random() < dt * 40) { const a = Math.random() * 6.28, r = 4 + Math.random() * 3; g.fx.spray({ x: p.x + Math.sin(a) * r, y: g.water.heightAt(p.x, p.z), z: p.z + Math.cos(a) * r }, a, 9); }
    }
  }
}
