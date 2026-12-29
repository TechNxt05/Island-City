import type { Game } from './game';
import type { Vehicle } from '../entities/vehicle';
import { MISSIONS, Runner, available, missionById, type Mission, type Spot, type World } from './missions';
import { PathFollower } from './driver';
import { placeById, NODES } from '../world/layout';
import { navPath } from '../world/roads';
import { dist2, pick } from '../core/math';

/** Connects the mission runner to the live world. */
export class Story implements World {
  run: Runner | null = null; private cars = new Map<number, Vehicle>(); private fleeing: { v: Vehicle; path: PathFollower } | null = null; lastFailed: string | null = null;
  constructor(private g: Game) {}
  get open(): Mission[] { return available(this.g.state.d.missionsDone); }
  /** Mission markers sit beside their place. */
  marker(m: Mission): Spot { const p = placeById(m.at), i = this.open.filter((q) => q.at === m.at).indexOf(m); return { x: p.x + (Math.abs(p.yaw) > 1 ? 0 : 8 + i * 6), z: p.z + (Math.abs(p.yaw) > 1 ? 8 + i * 6 : 0) }; }
  get total() { return MISSIONS.length; }
  begin(id: string) { if (this.run || this.g.races.active) return; const g = this.g, m = missionById(id); g.jobs.cancel(); g.hud?.big(m.name, 3, m.intro); this.run = new Runner(m, this); this.run.start(); this.settle(); }
  spawn(id: string, at: Spot, yaw: number, paint?: string) { const g = this.g; for (const v of [...g.fleet.list]) if (v.driver !== 'player' && dist2(v.pos.x, v.pos.z, at.x, at.z) < 5) g.fleet.remove(v); const v = g.fleet.spawnAt(id, at.x, at.z, yaw, paint ?? null); v.keep = true; g.reserved.add(v); this.cars.set(v.id, v); return v.id; }
  alive(i: number) { const v = this.cars.get(i); return !!v && !v.dead && this.g.fleet.list.includes(v); } health(i: number) { const v = this.cars.get(i); return v ? v.health / v.maxHealth : 0; } where(i: number) { const v = this.cars.get(i); return v ? { x: v.pos.x, y: v.pos.y, z: v.pos.z } : null; }
  flee(i: number) { const v = this.cars.get(i)!; v.driver = 'racer'; this.fleeing = { v, path: new PathFollower([v.pos]) }; }
  say(l: { who: string; text: string }[], done: () => void) { this.g.hud ? this.g.hud.talk(l, done) : done(); } stars(n: number) { this.g.police.wanted.set(n); this.g.bus.emit('wanted', n); } race(id: string, done: (w: boolean) => void) { this.g.races.start(id, done); } crime() { this.g.audio?.beep(300, 0.2); } collected() { this.g.audio?.check(); }
  private lastK = -1;
  update(dt: number) {
    const g = this.g, r = this.run; if (!r) return; const v = g.player.vehicle, f = g.focus; r.tick(dt, { x: f.x, y: f.y, z: f.z, speed: v ? v.speed : g.player.speed, vehicle: v?.id ?? null, cls: v?.def.cls ?? null, stars: g.police.wanted.stars, dead: g.player.dead }); const key = r.i * 100 + r.k; if (key !== this.lastK) { if (this.lastK >= 0 && r.phase === 'running') g.audio?.check(); this.lastK = key; }
    const st = r.step; if (st?.t === 'note' && st.kind === 'clear' && dist2(st.near.x, st.near.z, f.x, f.z) < 60 && !g.life.gangs.standing('story')) { r.note('clear', st.ids[0]); } const q = this.fleeing; if (q) { if (q.path.done || q.path.pts.length < 2) { const n = pick(Math.random, Object.values(NODES).filter((m) => dist2(m.x, m.z, q.v.pos.x, q.v.pos.z) > 200 && dist2(m.x, m.z, f.x, f.z) > 150)); q.path.set(navPath(q.v.pos, n, false)); } const d = dist2(q.v.pos.x, q.v.pos.z, f.x, f.z); q.path.drive(q.v, Math.min(d < 40 ? 27 : 19, q.path.cornerSpeed(10, 12)), dt); if (r.step?.t !== 'hunt') { q.v.driver = 'none'; q.v.phys.controls.throttle = 0; q.v.phys.controls.brake = 1; this.fleeing = null; } }
    this.fetch(r); this.settle();
  }
  /** Brings a mission vehicle back if it was knocked away or sank before the player got in. */
  private fetch(r: Runner) { const s = r.step, v = r.vehicle != null ? this.cars.get(r.vehicle) : null; if (s?.t !== 'board' || !v || v.dead || v === this.g.player.vehicle) return; const p = v.pos, y = v.kind === 'car' ? this.g.groundAt(s.at.x, s.at.z) + 0.4 : v.kind === 'boat' || v.kind === 'sub' ? 0.2 : null; if (y != null && (!(dist2(p.x, p.z, s.at.x, s.at.z) < 45) || p.y < y - 12)) v.place({ x: s.at.x, y, z: s.at.z }, s.yaw); }
  private settle() {
    const g = this.g, r = this.run; if (!r || r.phase === 'running') return; if (r.phase === 'won') { g.state.d.missionsDone.push(r.m.id); g.state.earn(r.m.reward); g.state.count('missions'); g.life.respect(20); if (r.m.id === 'vault') g.state.d.life.heists++; g.hud?.big('Mission passed', 4, `${r.m.name} · $${r.m.reward}`); g.audio?.win(); this.lastFailed = null; g.save(); } else if (r.phase === 'failed') { g.hud?.big('Mission failed', 4, r.why); g.audio?.lose(); this.lastFailed = r.m.id; } this.end();
  }
  private end() { for (const v of this.cars.values()) { this.g.reserved.delete(v); if (v.driver === 'racer') v.driver = 'none'; } this.cars.clear(); this.fleeing = null; this.run = null; this.g.life.gangs.clear('story'); this.lastK = -1; this.g.hud?.hush(); }
  crew(at: Spot, n: number, tag: string) { this.g.life.gangs.crew(at, n, tag, 1, null, false); }
  note(kind: string, id: string) { this.run?.note(kind, id); this.settle(); }
  abandon() { if (this.run) { this.run.fail('Mission abandoned'); if (this.g.races.active) this.g.races.stop(); this.settle(); } }
}
