import type { Game } from '../game/game';
import type { Character } from '../entities/character';
import { damp, dist2, pick, wrapAngle, type V3 } from '../core/math';
import { beside, foot, pose, type Line, type Where } from './lines';
import { down, edge, follow, offset, out, spots, type Mark, type Spot } from './seats';
import { heightAt } from './terrain';

const rnd = Math.random, HALF = Math.PI / 2;
interface Rider { c: Character; train: number; car: number; spot: number; /** Carried by the train, waiting at a stop, or on their feet between the two. */ mode: 'aboard' | 'wait' | 'in' | 'out' | 'come'; stop: number; at: Mark & { i: number }; way: Mark[]; yaw: number; lane: number; t: number; pace: number }
/** Travellers: they sit and stand in the trains, wait on the platforms, and get on and off at the stops. */
export class Passengers {
  private list: Rider[] = []; private pool: Character[] = []; private filled = new Set<number>(); private stood = new Map<number, number>(); private timer = 0; private places: Spot[]; private feet: { a: number; drop: number }[] = [];
  constructor(private g: Game, private l: Line) { this.places = spots(l.mono); }
  private get most() { return this.g.preset.peds < 10 ? 5 : Math.round(this.g.preset.peds * 1.1); }
  private make() { return this.pool.pop() ?? this.g.cast.make(pick(rnd, this.g.cast.crowd), false, 1 + Math.floor(rnd() * 4)); }
  private leave(p: Rider) { this.list.splice(this.list.indexOf(p), 1); p.c.setVisible(false); if (this.pool.length < 8) this.pool.push(p.c); else p.c.dispose(); }
  clear() { for (const p of [...this.list]) this.leave(p); this.filled.clear(); }
  private free(train: number, sit: boolean) { const used = new Set(this.list.filter((p) => p.train === train && p.mode !== 'out').map((p) => p.car * 100 + p.spot)), o: [number, number][] = []; for (let c = 0; c < this.l.cars; c++) this.places.forEach((s, i) => { if (s.sit === sit && !used.has(c * 100 + i)) o.push([c, i]); }); return o.length ? pick(rnd, o) : null; }
  private add(o: Partial<Rider>): Rider { const p: Rider = { c: this.make(), train: -1, car: 0, spot: 0, mode: 'aboard', stop: 0, at: { a: 0, o: 0, y: 0, i: 0 }, way: [], yaw: 0, lane: (rnd() - 0.5) * 0.8, t: rnd() * 8, pace: 1.25 + rnd() * 0.45, ...o }; p.c.setVisible(true); p.c.upper(''); this.list.push(p); return p; }
  private drop(stop: number) { return (this.feet[stop] ??= (() => { const l = this.l, q = l.stops[stop], f = foot(l, q, heightAt); return { a: f.a, drop: pose(l, q.s).y + l.floor + 0.05 - f.y }; })()); }
  private spotAt(stop: number, m: Mark): V3 { const l = this.l, q = l.stops[stop], p = pose(l, q.s); return beside(p, q.side, m.a, m.o, l.floor + 0.03 + m.y); }

  /** `where` says where each train is; trains out of sight carry nobody. */
  update(dt: number, where: Where[]) {
    const l = this.l, g = this.g, e = g.camera.eye; if (!g.cast.arrived) return; const near = (s: number) => { const p = pose(l, s); return Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z); };
    where.forEach((w, t) => {
      const d = near(w.s), mine = this.list.filter((p) => p.train === t);
      if (d > 170) { for (const p of mine) if (p.mode === 'aboard') this.leave(p); this.filled.delete(t); }
      else if (d < 150 && !this.filled.has(t)) { this.filled.add(t); const n = Math.round(this.most * (0.7 + rnd() * 0.3)); for (let k = 0; k < n; k++) { const f = this.free(t, k % 4 !== 3); if (f) this.add({ train: t, car: f[0], spot: f[1], yaw: this.places[f[1]].yaw }); } }
      const was = this.stood.get(t) ?? -1; if (w.at >= 0 && was !== w.at && this.filled.has(t)) this.change(t, w.at); this.stood.set(t, w.at);
    });
    this.timer -= dt; if (this.timer <= 0) { this.timer = 1.5; l.stops.forEach((q, i) => { const d = near(q.s), here = this.list.filter((p) => p.stop === i && (p.mode === 'wait' || p.mode === 'come')); if (d > 160) { for (const p of here) this.leave(p); return; } if (here.length >= Math.max(1, Math.round(this.most / 4)) || rnd() < 0.5) return; const lane = (rnd() - 0.5) * 0.8, a = offset(l, Math.floor(rnd() * l.cars)) + (rnd() < 0.5 ? -2.5 : 2.5) + (rnd() - 0.5) * 1.6, end = { a, o: edge(l) + 1.3 + rnd() * 0.9, y: 0 }, far = d > 70 || !g.inView(pose(l, q.s).x, pose(l, q.s).z);
      if (far) this.add({ mode: 'wait', stop: i, lane, at: { ...end, i: 0 }, yaw: -q.side * HALF }); else { const way = [...down(l, this.drop(i), lane)].reverse(); const s = this.spotAt(i, way[0]); if (dist2(s.x, s.z, e.x, e.z) > 12) this.add({ mode: 'come', stop: i, lane, way: [...way, end], at: { ...way[0], i: 1 } }); } }); }
    for (const p of [...this.list]) this.move(p, dt, where, e);
  }
  /** At a stop: some get off, those waiting get on. */
  private change(train: number, stop: number) {
    const l = this.l, side = l.stops[stop].side, aboard = this.list.filter((p) => p.train === train && p.mode === 'aboard'), waiting = this.list.filter((q) => q.stop === stop && q.mode === 'wait').length, n = Math.min(aboard.length, Math.max(1, waiting + aboard.length - Math.round(this.most * 0.85)));
    for (let k = 0; k < n; k++) { const p = aboard.splice(Math.floor(rnd() * aboard.length), 1)[0]; p.way = [...out(l, p.car, side, this.places[p.spot], p.lane * 0.5), ...down(l, this.drop(stop), p.lane)]; p.mode = 'out'; p.stop = stop; p.at = { ...p.way[0], i: 1 }; p.t = rnd() * 1.2; }
    for (const p of this.list.filter((q) => q.stop === stop && q.mode === 'wait')) { const f = this.free(train, rnd() < 0.75) ?? this.free(train, true); if (!f) break; p.train = train; [p.car, p.spot] = f; p.mode = 'in'; p.way = out(l, p.car, side, this.places[p.spot], p.lane * 0.5).reverse(); p.at.i = 0; p.t = 1.6 + rnd() * 1.4; }
  }
  private move(p: Rider, dt: number, where: Where[], e: V3) {
    const l = this.l, g = this.g, c = p.c, w = p.train >= 0 ? where[p.train] : null; let at: V3, yaw: number, clip = 'idle', rate = 1; p.t -= dt;
    if ((p.mode === 'in' || (p.mode === 'out' && p.at.i < 4)) && w && w.at !== p.stop) { /* the train has left: whoever is inside stays inside */ if (p.at.o < edge(l)) p.mode = 'aboard'; else if (p.mode === 'in') { p.mode = 'wait'; p.train = -1; } }
    if (p.mode === 'aboard' && w) {
      const s = this.places[p.spot], q = pose(l, w.s - (p.car - (l.cars - 1) / 2) * l.gap); at = beside(q, 1, s.z, s.x, l.floor + 0.02 - Math.sin(q.pitch) * s.z); p.yaw += wrapAngle(s.yaw - p.yaw) * damp(7, dt); yaw = q.yaw + p.yaw; clip = s.sit ? 'sit' : 'idle';
    } else {
      const q = l.stops[p.stop], yaw0 = pose(l, q.s).yaw, a0 = p.at.a, o0 = p.at.o; let going = false; if (p.mode !== 'wait' && !(p.t > 0 && p.mode !== 'come')) { const done = follow(p.at, p.way, p.pace * dt); going = !done; const da = p.at.a - a0, d0 = (p.at.o - o0) * q.side; if (Math.hypot(da, d0) > 1e-4) p.yaw += wrapAngle(Math.atan2(d0, da) - p.yaw) * damp(9, dt);
        if (done) { if (p.mode === 'in') p.mode = 'aboard'; else if (p.mode === 'come') { p.mode = 'wait'; p.train = -1; } else { const s = this.spotAt(p.stop, p.at); if (dist2(s.x, s.z, e.x, e.z) > 14 || !g.inView(s.x, s.z)) { this.leave(p); return; } } } }
      else if (p.mode === 'wait') p.yaw += wrapAngle(-q.side * HALF - p.yaw) * damp(4, dt);
      at = this.spotAt(p.stop, p.at); yaw = yaw0 + p.yaw; if (going) { clip = 'walk'; rate = p.pace / 1.5; }
    }
    if (!c.acting) { if (clip === 'idle' && p.t < 0 && !p.way.length && rnd() < dt * 0.05) c.act('talk', 1); else c.play(clip, rate, true, 0.3); } const d = Math.hypot(at.x - e.x, at.y - e.y, at.z - e.z), seen = d < 130; c.setVisible(seen); if (!seen) return; c.lazy = d < 18 ? 1 : !g.inView(at.x, at.z) ? 8 : clip === 'walk' ? (d < 50 ? 2 : 4) : d < 40 ? 3 : 8; c.update(dt); c.place(at.x, at.y, at.z, yaw);
  }
}
