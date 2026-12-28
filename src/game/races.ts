import type { Game } from './game';
import type { Vehicle } from '../entities/vehicle';
import { PAINTS } from '../entities/vehicleDefs';
import { PathFollower } from './driver';
import { medal, raceById, type RaceDef } from './raceDefs';
import { dist2, type V2 } from '../core/math';

interface Racer { v: Vehicle; path: PathFollower; name: string; prog: number; done: number; lane: number; pace: number; last: number }
const NAMES = ['Dex', 'Ines', 'Kofi', 'Yuki', 'Marco', 'Lena'];
/** Counts laps and progress from the nearest point on the racing line, allowing no large skips. */
export class Progress {
  idx: number; laps = 0; total = 0; constructor(private line: V2[], private start: number, private loop: boolean) { this.idx = start; }
  update(p: V2) { const n = this.line.length; let best = 0, bd = Infinity; for (let k = -6; k <= 16; k++) { const j = this.loop ? (this.idx + k + n) % n : this.idx + k; if (j < 0 || j >= n) continue; const q = this.line[j], d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; best = k; } } if (bd > 45 * 45) return Math.sqrt(bd); this.idx = this.loop ? (this.idx + best + n) % n : this.idx + best; this.total += best; if (this.loop) this.laps = Math.floor(this.total / n); else this.laps = this.idx >= n - 2 ? 1 : 0; void this.start; return Math.sqrt(bd); }
}
export class Races {
  def: RaceDef | null = null; racers: Racer[] = []; me!: Progress; count = 0; time = 0; lapStart = 0; bestLap = 0; score = 0; combo = 0; hold = 0; private onDone: ((won: boolean) => void) | null = null; private lent: Vehicle | null = null; finished = false; wrong = 0; private lastLap = 0; private wrongIdx = 0;
  constructor(private g: Game) {}
  get active() { return !!this.def; }
  get place() { return 1 + this.racers.filter((r) => (r.done ? !this.finished || r.done < this.time : r.prog > this.me.total)).length; }
  /** Grid slots: staggered pairs behind the line. */
  private slot(k: number) { const d = this.def!, n = d.line.length, back = 1 + Math.floor(k / 2) * 1.5 + (k % 2) * 0.6, i = d.loop ? (d.start - Math.round(back) + n) % n : 0, a = d.line[i], b = d.line[(i + 1) % n], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, o = (k % 2 ? 1 : -1) * d.width * 0.2, s = d.loop ? 0 : 0; return { x: a.x - dz * o + dx * s, z: a.z + dx * o + dz * s, yaw: Math.atan2(dx, dz), i }; }
  start(id: string, done?: (won: boolean) => void): boolean {
    const g = this.g, d = raceById(id); if (this.def) this.stop(); const own = g.player.vehicle, needs = d.id === 'grandprix'; this.def = d; this.onDone = done ?? null; this.finished = false; this.time = 0; this.score = this.combo = 0; this.bestLap = 0; this.lastLap = 0; this.wrong = 0;
    g.traffic.density = 0; g.traffic.clear(); g.police.enabled = false; g.police.clear(); for (const q of [...g.fleet.list]) if (q !== own && !g.reserved.has(q) && d.line.some((p) => dist2(p.x, p.z, q.pos.x, q.pos.z) < 13)) g.fleet.remove(q); // nothing left standing on the track
    let v = own && own.kind === 'car' && !own.dead && !needs ? own : null; const me = this.slot(d.rivals); if (!v) { if (own) g.toggleVehicle(); v = g.fleet.spawnAt(needs ? 'formula' : 'sports', me.x, me.z, me.yaw, '#f0b429'); this.lent = v; g.reserved.add(v); g.board(v); }
    v.place({ x: me.x, y: g.groundAt(me.x, me.z) + 0.3, z: me.z }, me.yaw); g.camera.cut(); this.me = new Progress(d.line, me.i, d.loop); this.me.total = d.loop ? -((d.start - me.i + d.line.length) % d.line.length) : 0; this.wrongIdx = this.me.total;
    for (let k = 0; k < d.rivals; k++) { const s = this.slot(k), q = g.fleet.spawnAt(d.cars[k % d.cars.length], s.x, s.z, s.yaw, PAINTS[(k * 5 + 1) % PAINTS.length]); q.driver = 'racer'; g.reserved.add(q); const path = new PathFollower(d.line, d.loop); path.i = s.i; this.racers.push({ v: q, path, name: NAMES[k], prog: d.loop ? -((d.start - s.i + d.line.length) % d.line.length) : 0, done: 0, lane: ((k % 3) - 1) * d.width * 0.16, pace: d.skill + (k === 0 ? 0.03 : -k * 0.012), last: s.i }); }
    this.count = 3.99; g.hud?.big('Get ready', 1.4); return true;
  }
  update(dt: number) {
    const d = this.def, g = this.g; if (!d) return; const v = g.player.vehicle;
    if (this.count > 0) { const b = Math.floor(this.count); this.count -= dt; const n = Math.floor(this.count); if (n !== b) { g.audio?.beep(n > 0 ? 440 : 880, n > 0 ? 0.15 : 0.5); g.hud?.big(n > 0 ? String(n) : 'Go!', 0.9); } if (v) { v.phys.controls.brake = 1; v.phys.controls.throttle = 0; } for (const r of this.racers) { r.v.phys.controls.brake = 1; r.v.phys.controls.throttle = 0; } if (this.count > 1) { g.frozen = true; return; } g.frozen = false; this.count = 0; this.time = 0; this.lapStart = 0; }
    if (!v || v.dead) { this.hold += dt; g.hud?.warn(v ? 'Vehicle destroyed' : 'Get back in your vehicle'); if (this.hold > (v ? 1.5 : 12)) return this.finish(false, 'You left the race'); } else this.hold = 0; if (!this.finished) this.time += dt;
    const n = d.line.length;
    for (const r of this.racers) { r.path.advance(r.v.pos); let k = r.path.i - r.last; if (d.loop) { if (k < -n / 2) k += n; if (k > n / 2) k -= n; } r.prog += k; r.last = r.path.i; const goal = d.loop ? n * d.laps : n - 2; if (!r.done && r.prog >= goal) r.done = this.time;
      const gap = r.prog - this.me.total, rubber = r.done ? 0.6 : gap > 14 ? 0.92 : gap < -18 ? 1.07 : 1, h = r.v.def.handling!; let want = r.path.cornerSpeed(16, h.grip * 7.4) * r.pace * rubber; want = Math.min(want, h.top * r.pace * rubber); let lane = r.lane; for (const o of g.fleet.list) if (o !== r.v) { const dx = o.pos.x - r.v.pos.x, dz = o.pos.z - r.v.pos.z, a = dx * Math.sin(r.v.yaw) + dz * Math.cos(r.v.yaw), b = dx * Math.cos(r.v.yaw) - dz * Math.sin(r.v.yaw); if (a > 2 && a < 15 && Math.abs(b) < 2.3 && o.speed < r.v.speed + 1) lane += (b > 0 ? 1 : -1) * 3; } if (d.kind === 'drag') want = 200; r.path.drive(r.v, r.done && !d.loop ? 0 : want, dt, 7, Math.max(-d.width * 0.32, Math.min(d.width * 0.32, lane))); if (r.v.dead || r.path.stuck > 1.7) { const q = d.line[r.path.i], w = d.line[(r.path.i + 1) % n]; if (dist2(q.x, q.z, g.focus.x, g.focus.z) > 25) { r.v.repair(); r.v.place({ x: q.x, y: g.groundAt(q.x, q.z) + 0.5, z: q.z }, Math.atan2(w.x - q.x, w.z - q.z)); r.path.stuck = 0; } } }
    if (!v || this.finished) return; const off = this.me.update(v.pos); this.wrong = this.me.total < this.wrongIdx - 5 ? this.wrong + dt : 0; if (this.me.total > this.wrongIdx) this.wrongIdx = this.me.total; if (this.wrong > 1) g.hud?.warn('Wrong way'); else if (off > d.width + 14) g.hud?.warn('Return to the track');
    if (d.loop && this.me.laps > this.lastLap && this.me.laps > 0) { const lap = this.time - this.lapStart; this.lapStart = this.time; this.lastLap = this.me.laps; if (!this.bestLap || lap < this.bestLap) this.bestLap = lap; if (this.me.laps < d.laps) { g.audio?.beep(660, 0.12); g.toast(`Lap ${this.me.laps}: ${clock(lap)}`, 'info'); } }
    if (d.kind === 'drift') { const s = Math.abs(v.phys.slip), sp = Math.abs(v.speed); if (s > 3.5 && sp > 6 && v.phys.grounded > 1 && off < d.width) { this.combo += s * sp * dt * 0.62; this.hold = 0; } else if (this.combo > 0) { this.score += this.combo; if (this.combo > 150) g.toast(`Drift +${Math.round(this.combo)}`, 'good'); this.combo = 0; } }
    if (d.time && this.time >= d.time) { if (d.kind === 'drift') { this.score += this.combo; return this.finish(this.score >= d.medals![2]); } return this.finish(false, 'Out of time'); }
    if (this.me.laps >= d.laps) { this.finished = true; const won = d.kind === 'race' || d.kind === 'drag' ? this.place === 1 : !d.medals || medal(d, this.time) > 0; this.finish(won); }
  }
  /** Direction hints: the next few points of the line. */
  ahead(k: number) { const d = this.def!; const i = this.me.idx + k; return d.loop ? d.line[(i + d.line.length) % d.line.length] : d.line[Math.min(d.line.length - 1, i)]; }
  finish(won: boolean, why = '') {
    const d = this.def!, g = this.g, st = g.state, place = this.place, value = d.kind === 'drift' ? Math.round(this.score) : this.time; let pay = 0, title = '', sub = ''; const ok = !why;
    if (d.kind === 'race' || d.kind === 'drag') { pay = ok ? Math.round(d.prize * ([1, 0.5, 0.25][place - 1] ?? 0)) : 0; title = ok ? (place === 1 ? 'You win!' : `Finished ${ordinal(place)}`) : 'Race lost'; } else { const m = ok ? medal(d, value) : 0; pay = Math.round(d.prize * [0, 0.35, 0.65, 1][m]); title = ok ? ['No medal', 'Bronze medal', 'Silver medal', 'Gold medal'][m] : 'Race lost'; }
    if (ok) { const rec = st.record(d.id, d.kind === 'drift' ? value : +value.toFixed(3), d.kind !== 'drift'); if (this.bestLap && d.where === 'raceway' && d.kind !== 'drift') st.record('lap', +this.bestLap.toFixed(3)); sub = d.kind === 'drift' ? `${value} points` : clock(value); if (rec) sub += ' · new record'; if (won) st.count('races'); g.onRecord?.(d.id, value); } else sub = why; if (pay) { st.earn(pay); sub += ` · $${pay}`; }
    g.hud?.big(title, 3.5, sub); (won ? g.audio?.win : g.audio?.lose)?.call(g.audio); const cb = this.onDone; this.stop(); cb?.(won); g.save();
  }
  stop() { const g = this.g; if (!this.def) return; for (const r of this.racers) { g.reserved.delete(r.v); r.v.driver = 'none'; r.v.phys.controls.throttle = 0; r.v.phys.controls.brake = 0.6; } this.racers = []; this.def = null; this.onDone = null; g.frozen = false; g.traffic.density = 1; g.police.enabled = true; if (this.lent) { g.reserved.delete(this.lent); this.lent = null; } }
}
export const clock = (t: number) => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`; };
export const ordinal = (n: number) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th');
