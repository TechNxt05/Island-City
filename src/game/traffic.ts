import type { Game } from './game';
import type { Vehicle } from '../entities/vehicle';
import { PAINTS, TRAFFIC } from '../entities/vehicleDefs';
import { NODES } from '../world/layout';
import { lanePts, links, type Link } from '../world/roads';
import { parking } from '../world/city';
import { PathFollower } from './driver';
import { dist2, pick, rotate, wrapAngle, type V2 } from '../core/math';

const LANE = 2.5; const rnd = Math.random;
/** Signals: north-south and east-west alternate, with an amber gap. */
export const PERIOD = 18;
export function light(node: string, ns: boolean, t: number): 'green' | 'amber' | 'red' { const p = (t + (NODES[node].x + NODES[node].z) * 0.01 + 1e4) % PERIOD, q = ns ? p : (p + PERIOD / 2) % PERIOD; return q < 6.5 ? 'green' : q < 8.2 ? 'amber' : 'red'; }

interface Car { v: Vehicle; path: PathFollower; link: Link; next: Link | null; angry: number; wait: number; jam: number; cruise: number; /** Seconds left of driving around something, and to which side. */ dodge: number; side: number; past: Vehicle | null }
export class Traffic {
  cars: Car[] = []; parked: Vehicle[] = []; private timer = 0; density = 1; private usedSpots = new Map<number, Vehicle>();
  constructor(private g: Game) { g.bus.on('enter', (v) => { this.cars = this.cars.filter((c) => c.v !== v); this.parked = this.parked.filter((p) => p !== v); }); }
  private choose(l: Link): Link { const o = links[l.to].filter((q) => q.road !== l.road && q.road.kind !== 'dirt'); return o.length ? pick(rnd, o) : { road: l.road, to: l.rev ? l.road.b : l.road.a, rev: !l.rev }; }
  /** Lane points of a link plus a smooth turn into the next one. */
  private lay(l: Link, n: Link, from?: V2): V2[] {
    const a = lanePts(l, LANE), b = lanePts(n, LANE), cut = 2, A = from ? a : a.slice(cut), out: V2[] = A.slice(0, Math.max(1, A.length - cut)), p = out[out.length - 1], q = b[Math.min(cut, b.length - 1)], e = a[a.length - 1], s = b[0];
    const m = { x: (e.x + s.x) / 2, z: (e.z + s.z) / 2 }; for (const t of [0.25, 0.5, 0.75]) { const u = 1 - t; out.push({ x: u * u * p.x + 2 * u * t * m.x + t * t * q.x, z: u * u * p.z + 2 * u * t * m.z + t * t * q.z }); } out.push({ x: q.x, z: q.z }); return out;
  }
  private spawn(near: number, far: number) {
    const g = this.g, c = g.focus, opts: { l: Link; i: number }[] = [];
    for (const id of Object.keys(links)) for (const l of links[id]) { if (l.road.kind === 'dirt') continue; const n = l.road.pts.length; for (let i = 3; i < n - 3; i += 3) { const p = l.road.pts[l.rev ? n - 1 - i : i], d = dist2(p.x, p.z, c.x, c.z); if (d > near && d < far) opts.push({ l, i }); } }
    for (let t = 0; t < 6 && opts.length; t++) {
      const { l, i } = pick(rnd, opts), pts = lanePts(l, LANE), p = pts[i], q = pts[i + 1]; if (g.fleet.list.some((v) => dist2(v.pos.x, v.pos.z, p.x, p.z) < 14)) continue; if (g.inView(p.x, p.z) && dist2(p.x, p.z, c.x, c.z) < 170) continue;
      const zone = Math.abs(p.x) < 330 && p.z > -100 && p.z < 420 ? 'city' : p.x > 440 && p.z > 150 ? 'industrial' : 'country', id = pick(rnd, TRAFFIC[zone]), v = g.fleet.spawnAt(id, p.x, p.z, Math.atan2(q.x - p.x, q.z - p.z), pick(rnd, PAINTS)); v.driver = 'traffic'; v.dirt = rnd() ** 3 * (zone === 'country' ? 0.9 : 0.5); v.phys.body.setLinvel({ x: (q.x - p.x) * 1.2, y: 0, z: (q.z - p.z) * 1.2 }, true);
      const next = this.choose(l), path = new PathFollower(this.lay(l, next)); path.i = Math.max(0, i - 2); this.cars.push({ v, path, link: l, next, angry: 0, wait: 0, jam: 0, cruise: 0.85 + rnd() * 0.3, dodge: 0, side: 1, past: null }); return;
    }
  }
  private park() {
    const g = this.g, c = g.focus; for (const [k, v] of this.usedSpots) if (v.dead && !g.fleet.list.includes(v)) this.usedSpots.delete(k);
    for (let t = 0; t < 8; t++) { const k = Math.floor(rnd() * parking.length), s = parking[k], d = dist2(s.x, s.z, c.x, c.z); if (this.usedSpots.has(k) || d < 45 || d > 190 || (d < 120 && g.inView(s.x, s.z)) || g.fleet.list.some((v) => dist2(v.pos.x, v.pos.z, s.x, s.z) < 5)) continue; const pol = s.z === 100 - 50.5 && s.x > -150 && s.x < -90, v = g.fleet.spawnAt(pol ? 'police' : pick(rnd, s.zone === 'industrial' ? TRAFFIC.industrial : ['sedan', 'hatch', 'suv', 'pickup', 'van', 'sports', 'suvlux', 'streetbike', 'sedan']), s.x, s.z, s.yaw, pick(rnd, PAINTS)); this.parked.push(v); this.usedSpots.set(k, v); return; }
  }
  update(dt: number) {
    const g = this.g, f = g.focus, max = Math.round(g.preset.traffic * this.density); this.timer -= dt;
    if (this.timer <= 0) { this.timer = 0.25; const high = g.camera.eye.y > 90; if (this.cars.length < (high ? max * 0.6 : max)) this.spawn(this.cars.length < 3 ? 50 : 90, 250); if (this.parked.length < g.preset.traffic * this.density) this.park(); }
    for (const v of [...this.parked]) if (v.gone || (!v.keep && dist2(v.pos.x, v.pos.z, f.x, f.z) > 250)) { /* a mission or a race may have cleared it away */ this.parked = this.parked.filter((p) => p !== v); for (const [k, q] of this.usedSpots) if (q === v) this.usedSpots.delete(k); g.fleet.remove(v); }
    for (const c of [...this.cars]) {
      const v = c.v, p = v.pos, d = dist2(p.x, p.z, f.x, f.z); if (v.gone || v.dead || v.health <= 0 || v.driver !== 'traffic') { this.cars.splice(this.cars.indexOf(c), 1); if (v.driver === 'traffic') v.driver = 'none'; continue; } if (d > 330 || (d > 130 && c.jam > 12 && !g.inView(p.x, p.z)) || p.y < 0) { this.cars.splice(this.cars.indexOf(c), 1); g.fleet.remove(v); continue; }
      this.think(c, dt);
    }
    // Left behind wrecks and stolen cars fade once far away.
    this.hold(dt); for (const v of [...g.fleet.list]) if (v.driver === 'none' && !v.owned && !this.parked.includes(v) && dist2(v.pos.x, v.pos.z, f.x, f.z) > (v.dead ? 160 : 260) && !g.reserved.has(v)) g.fleet.remove(v);
  }
  private think(c: Car, dt: number) {
    const g = this.g, v = c.v, p = v.pos, city = c.link.road.kind === 'street'; if (c.path.i >= c.path.pts.length - 3) { const n = c.next ?? this.choose(c.link); const nn = this.choose(n); c.link = n; c.next = nn; c.path.set(this.lay(n, nn)); }
    let want = Math.min((city ? 12 : 20) * c.cruise, v.def.handling!.top * 0.7, c.path.cornerSpeed(7, 7)); const fwd = rotate(v.phys.body.rotation(), { x: 0, y: 0, z: 1 });
    if (c.angry > 0) { c.angry -= dt; want = 26; }
    else { // red lights
      const n = NODES[c.link.to]; if (n.light) { const dn = Math.hypot(n.x - p.x, n.z - p.z), ns = Math.abs(fwd.z) > Math.abs(fwd.x), s = light(n.id, ns, g.time); if (s !== 'green' && dn > 9 && dn < 30 && (n.x - p.x) * fwd.x + (n.z - p.z) * fwd.z > 0) want = Math.min(want, Math.max(0, (dn - 13) * 0.7)); }
    }
    // Keep clear of whatever is in the lane ahead.
    let stop: Vehicle | null = null, stopOff = 0, ahead = 99; const reach = 7 + Math.abs(v.speed) * 1.3, half = v.length / 2; let block = false; const test = (x: number, z: number, r: number, sp: number, o: Vehicle | null = null) => { const dx = x - p.x, dz = z - p.z, a = dx * fwd.x + dz * fwd.z - half; if (a < -1 || a > reach) return; const off = dx * fwd.z - dz * fwd.x, lat = Math.abs(off); if (lat < 1.25 + r) { if (o && a < 3.5 && a < ahead) { ahead = a; stop = o; stopOff = off; } want = Math.min(want, Math.max(0, (a - r - 2.2) * 0.8 + Math.max(0, sp) * 0.7)); block = true; } };
    for (const o of g.fleet.list) if (o !== v && !(c.dodge > 0 && o === c.past) && Math.abs(o.pos.y - p.y) < 3) { const q = o.pos, h = wrapAngle(o.yaw - v.yaw); if (Math.abs(q.x - p.x) + Math.abs(q.z - p.z) < 60) test(q.x, q.z, Math.abs(Math.sin(h)) * o.length * 0.4 + 0.5, o.speed * Math.cos(h), o); }
    if (!g.player.vehicle) test(g.player.pos.x, g.player.pos.z, 0.6, 0); for (const q of g.peds.list) if (!q.down) test(q.x, q.z, 0.4, 0);
    if (c.angry > 0 && want < 4) want = 6; c.jam = Math.abs(v.speed) < 0.6 ? c.jam + dt : 0; if (block && c.jam > 4 && rnd() < dt * 0.25) v.horn = 0.5; if (c.jam > 9) { want = 4; c.jam = rnd() * 4; }
    // Nose to nose with something that will not move: back off, then go around it. Cars waiting in the same lane are left alone.
    c.dodge -= dt; const q = stop as Vehicle | null; if (q && c.jam > 2.5 && c.dodge <= 0 && Math.abs(q.speed) < 0.5 && !(q.driver === 'traffic' && Math.abs(wrapAngle(q.yaw - v.yaw)) < 1.2)) { c.past = q; c.side = stopOff > 0 ? 1 : -1; c.dodge = 6.5; c.jam = 0; if (!this.behind(v, fwd)) c.path.reverse = 1.3; }
    if (c.dodge > 0) want = Math.min(want, 5);
    c.path.drive(v, want, dt, 4.5, c.dodge > 0 ? c.side * 3.2 : 0);
  }
  /** Whether something stands right behind a car. */
  private behind(v: Vehicle, f: V2) { const p = v.pos; return this.g.fleet.list.some((o) => { if (o === v) return false; const x = o.pos.x - p.x, z = o.pos.z - p.z, a = -(x * f.x + z * f.z) - v.length / 2 - o.length / 2; return a > -2 && a < 3.5 && Math.abs(x * f.z - z * f.x) < 1.9; }); }
  /** Stands still for whoever is at the door. */
  private hold(dt: number) { for (const c of this.cars) if (c.v.held > 0) { c.v.held -= dt; Object.assign(c.v.phys.controls, { throttle: 0, brake: 1, handbrake: false }); } }
  /** Frightened drivers speed away. */
  scare(x: number, z: number, r: number) { for (const c of this.cars) if (dist2(c.v.pos.x, c.v.pos.z, x, z) < r) c.angry = 9; }
  clear() { for (const c of this.cars) this.g.fleet.remove(c.v); for (const v of this.parked) this.g.fleet.remove(v); this.cars = []; this.parked = []; this.usedSpots.clear(); }
}
