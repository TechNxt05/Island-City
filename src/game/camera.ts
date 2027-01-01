import type { Frame } from '../sea/frame';
import { TargetCamera, Vector3, type Scene } from '../gfx/babylon';
import { GROUPS, type Physics } from '../physics/physics';
import { clamp, damp, lerp, wrapAngle, type V3 } from '../core/math';
import type { Vehicle } from '../entities/vehicle';
import { EYES_FOV, calmed, quarter, type Comfort, type View } from './views';

interface Look { x: number; y: number; zoom: number }
/** What the camera needs to know about the player on foot. */
export interface Body { yaw: number; speed: number; /** Height of the eyes above the feet. */ eyes: number; /** Set while moving, but not towards the camera. */ forward: boolean; grounded: boolean }
const NEAR = 0.25, CLOSE = 0.11;

/** Every view of the game: around, over the shoulder, through the eyes, from above and from the roadside. Never clips through walls. */
export class CameraRig {
  cam: TargetCamera; yaw = 0; pitch = 0.22; eye: V3 = { x: 0, y: 10, z: 0 };
  /** The chosen views. */ foot: View = 'free'; ride: View = 'free'; /** The one in use now, which aiming, trains and sports can change. */ now: View = 'free'; /** Which shoulder: 1 is the right one. */ side = 1;
  comfort: Comfort = { steady: false, shake: 0.5, tilt: false, centre: true, bob: false, width: 1 };
  private dist = 5; private zoom = [1, 1]; private idle = 0; /** Closer view for sports. */ mode = 0; private shake = 0; private focus = new Vector3(); private fov = 0.95; private snap = true;
  private over = 0; /** Heading of the train being ridden, or null. */ trail: number | null = null; aim = false; /** Magnification of the scope being looked through; 1 is none. */ scope = 1; low = false; private dip = 0;
  /** A sport's own view: heading and height angle to drift back to, distance, how high to look, and the lowest the eye may go. Free means the mouse alone turns it. */ chase: { yaw: number; pitch: number; dist: number; lift: number; min: number; free?: boolean } | null = null;
  /** The moving deck the player is on: walls are looked for where they really stand. */ deck: Frame | null = null; private feeler(o: V3, d: V3, max: number, groups?: number) { const f = this.deck; return this.phys.ray(f ? f.in(o) : o, f ? f.aim(d) : d, max, groups); }
  /** Set for a composed view, such as a sunset. */ shot: { eye: V3; at: V3; fov: number; /** The way up on a ride that turns over. */ up?: V3 } | null = null; /** Hanging back under power and wide-angle kicks. */ action = true;
  private bank = 0; private pull = 0; private was = 0; private wide = 0; private turn = 0; private rush = 0; private clear = 9; private stride = 0; private film: { at: V3; t: number; low: boolean; side: number } | null = null;
  constructor(scene: Scene, private phys: Physics) { this.cam = new TargetCamera('cam', new Vector3(0, 20, 0), scene); this.cam.minZ = NEAR; this.cam.maxZ = 2600; this.cam.fov = 0.95; }
  /** Distance from the player's head. */ get gap() { return this.dist; }
  /** Whether the player sees through their own eyes. */ get eyes() { return this.now === 'eyes' && !this.shot; }
  /** Widens the view for a moment. */
  punch(n: number) { if (this.action && !this.comfort.steady && !this.eyes) this.wide = Math.min(0.22, this.wide + n); }
  kick(n: number) { this.shake = Math.min(1, this.shake + n); }
  /** The water round a swimmer: its level, and whether they are below it. */ lid: { y: number; under: boolean } | null = null;
  cut() { this.snap = true; this.film = null; }

  /** Which view applies: sports and trains have their own, and aiming needs a view that shows what is ahead. */
  private choose(v: Vehicle | null): View {
    if (this.chase) return 'free'; const w = v ? this.ride : this.foot; if (this.trail != null) return w === 'eyes' ? 'eyes' : 'free';
    if (this.scope > 1 && !v) return 'eyes'; if (this.aim && !v && w !== 'eyes') return 'shoulder'; return w;
  }
  update(dt: number, target: V3, look: Look, v: Vehicle | null, heading: number, floor: number, body: Body | null = null) {
    if (this.shot) { const q = this.shot; this.eye = { ...q.eye }; this.cam.minZ = NEAR; this.cam.position.set(q.eye.x, Math.max(q.eye.y, floor + 0.5), q.eye.z); this.cam.setTarget(new Vector3(q.at.x, q.at.y, q.at.z)); this.level(0, 0); if (q.up) { this.cam.upVector.set(q.up.x, q.up.y, q.up.z); this.cam.setTarget(new Vector3(q.at.x, q.at.y, q.at.z)); } this.cam.fov = this.fov = q.fov; this.cam.maxZ = q.eye.y > 60 ? 12500 : 2600; return; }
    const w = this.choose(v), c = calmed(this.comfort); if (w !== this.now) { if (w === 'eyes' || this.now === 'eyes') this.dist = w === 'eyes' ? 0.2 : 1.2; if ((w === 'eyes' && this.scope === 1) || w === 'bonnet') this.pitch = clamp(this.pitch, -0.2, w === 'eyes' && v?.def.cls === 'bike' ? 0.3 : 0.15); this.now = w; this.film = null; this.idle = 0; if (w === 'runner' || w === 'half' || w === 'bonnet' || (w === 'eyes' && v)) this.yaw = heading; }
    const slot = v ? 1 : 0; this.zoom[slot] = clamp(this.zoom[slot] * (1 + look.zoom * 0.12), 0.5, 2.4); this.idle = Math.abs(look.x) + Math.abs(look.y) > 0.0005 ? 0 : this.idle + dt; this.shake = Math.max(0, this.shake - dt * 1.8);
    if (this.snap) { this.yaw = heading; this.turn = heading; this.was = v?.speed ?? 0; } this.yaw = wrapAngle(this.yaw - look.x); this.pitch += look.y;
    const speed = v ? Math.abs(v.speed) : 0, acc = dt > 0 && v ? (speed - Math.abs(this.was)) / dt : 0, turned = wrapAngle(heading - this.turn), spin = dt > 0 && v ? turned / dt : 0; this.was = speed; this.turn = heading;
    if ((w === 'eyes' || w === 'bonnet') && v) this.seat(dt, v, heading, turned, speed, c, w === 'bonnet');
    else if (w === 'eyes') this.head(dt, target, body, c);
    else if (w === 'cinema' && v) this.cinema(dt, v, target, heading, speed, floor);
    else this.around(dt, target, v, heading, floor, body, w, c, speed, acc, spin);
    const reach = this.eye.y > 250 ? 12500 : 2600; if (this.cam.maxZ !== reach) this.cam.maxZ = reach; const near = w === 'eyes' || w === 'bonnet' ? CLOSE : NEAR; if (this.cam.minZ !== near) this.cam.minZ = near; this.snap = false;
  }
  /** Lets the picture lean with a deck that leans, so that the horizon tilts and the cabin does not. */
  tip(up: V3) { if (this.shot || this.now !== 'eyes' || !calmed(this.comfort).tilt) return; const e = this.eye, p = Math.cos(this.pitch); this.cam.upVector.set(up.x, up.y, up.z); this.cam.setTarget(new Vector3(e.x + Math.sin(this.yaw) * p, e.y - Math.sin(this.pitch), e.z + Math.cos(this.yaw) * p)); }
  /** Leans the picture. The engine only renews its idea of "up" when the lean changes, which left the horizon crooked after a lean, so it is set here every time. */
  private level(roll: number, yaw: number) { const s = -Math.sin(roll); this.cam.upVector.set(s * Math.cos(yaw), Math.cos(roll), -s * Math.sin(yaw)); }
  /** Points the camera along the present heading and height angle, from a place. */
  private put(e: V3, roll: number, fov: number, pitch = this.pitch, yaw = this.yaw) { const p = Math.cos(pitch), q = this.lid; if (q) e = { ...e, y: q.under ? Math.min(e.y, q.y - 0.22) : Math.max(e.y, q.y + 0.16) }; this.eye = e; this.cam.position.set(e.x, e.y, e.z); this.cam.setTarget(new Vector3(e.x + Math.sin(yaw) * p, e.y - Math.sin(pitch), e.z + Math.cos(yaw) * p)); this.level(roll, yaw); this.cam.fov = fov * this.comfort.width; }
  private jolt(c: Comfort) { const s = this.shake * this.shake * 0.5 * c.shake; return () => (Math.random() - 0.5) * s; }

  /** Through the player's own eyes on foot. The height is smoothed so that steps and kerbs do not jolt. */
  private head(dt: number, target: V3, body: Body | null, c: Comfort) {
    if (this.trail != null) { if (this.railed != null) this.yaw = wrapAngle(this.yaw + wrapAngle(this.trail - this.railed)); } this.railed = this.trail; this.pitch = clamp(this.pitch, -1.35, 1.3); this.dip += ((this.low ? 0.6 : 0) - this.dip) * damp(9, dt); const high = target.y + (body?.eyes ?? 1.62) - this.dip, jump = Math.abs(high - this.focus.y) > 1.2, lead = 0.12 + Math.min(0.2, (body?.speed ?? 0) * 0.028), fresh = this.snap || jump || !!this.deck;
    this.focus.set(target.x, fresh ? high : lerp(this.focus.y, high, damp(body?.grounded ? 16 : 40, dt)), target.z); if (c.bob && body?.grounded) this.stride += dt * (body.speed * 1.9); const b = c.bob ? Math.min(1, (body?.speed ?? 0) / 5) : 0, r = this.jolt(c);
    // Leaning towards a wall must not put the eye through it.
    const f = { x: Math.sin(this.yaw), y: 0, z: Math.cos(this.yaw) }, hit = this.feeler(this.focus, f, lead + 0.25), l = hit == null ? lead : Math.max(0, hit - 0.25); this.dist = 0.2; this.over += ((this.aim ? 1 : 0) - this.over) * damp(12, dt); this.fov = this.scope > 1 ? 2 * Math.atan(Math.tan(EYES_FOV / 2) / this.scope) : EYES_FOV * (1 - this.over * 0.26);
    this.put({ x: this.focus.x + f.x * l + r() * 0.3, y: this.focus.y + Math.sin(this.stride * 2) * 0.028 * b + r() * 0.3, z: this.focus.z + f.z * l + r() * 0.3 }, 0, this.fov);
  }
  private v3 = new Vector3();
  /** From the driver's seat, the saddle or the front of the vehicle. The view turns with the vehicle and comes back to the road by itself. */
  private seat(dt: number, v: Vehicle, heading: number, turned: number, speed: number, c: Comfort, front: boolean) {
    this.yaw = quarter(wrapAngle(this.yaw + turned), heading, front ? 1.2 : 2.3); this.pitch = clamp(this.pitch, -0.9, 0.85); if (c.centre && this.idle > 1 && speed > 2) { this.yaw = wrapAngle(this.yaw + wrapAngle(heading - this.yaw) * damp(2.6, dt)); this.pitch = lerp(this.pitch, !front && v.def.cls === 'bike' ? 0.3 : 0.03, damp(1.6, dt)); }
    const p = front ? v.bonnet : v.eyes, m = v.anchor.computeWorldMatrix(true), at = Vector3.TransformCoordinatesToRef(this.v3.set(p.x, p.y, p.z), m, this.v3), q = v.root.rotationQuaternion!, nose = Math.asin(clamp(2 * (q.y * q.z - q.w * q.x), -1, 1)), lean = clamp(2 * (q.x * q.y + q.z * q.w), -1, 1);
    // Aircraft carry the horizon with them; on the road only part of the slope is passed on.
    const air = v.kind === 'plane' || v.kind === 'heli', off = wrapAngle(this.yaw - heading), k = c.steady ? 0.35 : air ? 0.85 : 0.7; this.bank += (nose * k - this.bank) * (this.snap ? 1 : damp(10, dt)); const roll = c.steady ? 0 : air ? lean * 0.75 : c.tilt ? lean * 0.6 : 0, r = this.jolt(c); this.dist = 0.2;
    this.fov = (front ? 1.05 : EYES_FOV * 0.94) + (this.action && !c.steady ? clamp(speed / 80, 0, 1) * 0.1 : 0); this.focus.copyFrom(at); this.put({ x: at.x + r() * 0.25, y: at.y + r() * 0.25, z: at.z + r() * 0.25 }, roll * Math.cos(off), this.fov, clamp(this.pitch - this.bank * Math.cos(off), -1.4, 1.4));
  }
  /** Film shots: from the roadside ahead, or low beside the vehicle. Cuts when the view is lost. */
  private cinema(dt: number, v: Vehicle, t: V3, heading: number, speed: number, floor: number) {
    const s = this.film, look = { x: t.x, y: t.y + v.seatY * 0.8, z: t.z }, see = (e: V3) => { const d = { x: look.x - e.x, y: look.y - e.y, z: look.z - e.z }, L = Math.hypot(d.x, d.y, d.z); return this.phys.ray(e, { x: d.x / L, y: d.y / L, z: d.z / L }, Math.max(0.1, L - v.length * 0.6)) == null; }; if (s) s.t -= dt;
    const e0 = s && !s.low ? s.at : null, far = e0 ? Math.hypot(e0.x - t.x, e0.z - t.z) : 0, ahead = e0 ? (e0.x - t.x) * Math.sin(heading) + (e0.z - t.z) * Math.cos(heading) : 0;
    if (!s || s.t <= 0 || (e0 && (far > 75 || ahead < -45 || !see(e0)))) {
      let next: typeof this.film = null; if (speed > 5 && !(s && !s.low)) for (let k = 0; k < 6 && !next; k++) { const a = 14 + speed * 1.5 + k * 3, b = (k % 2 ? 1 : -1) * (v.length * 0.6 + 3 + k), x = t.x + Math.sin(heading) * a + Math.cos(heading) * b, z = t.z + Math.cos(heading) * a - Math.sin(heading) * b, down = this.phys.ray({ x, y: t.y + 8, z }, { x: 0, y: -1, z: 0 }, 60), at = { x, y: (down == null ? t.y : t.y + 8 - down) + (k % 3 === 0 ? 0.9 : 2.6), z }; if (see(at)) next = { at, t: 9, low: false, side: 1 }; }
      this.film = next ?? { at: { ...t }, t: 6.5, low: true, side: -(s?.side ?? 1) }; this.dist = 1;
    }
    const f = this.film!; let e = f.at; if (f.low) { const L = v.length * 0.62 + 2.6, a = heading + f.side * (2.2 - (6.5 - f.t) * 0.14), d = { x: Math.sin(a), y: 0.16, z: Math.cos(a) }, hit = this.phys.ray(look, d, L + 0.3), l = hit == null ? L : Math.max(1, hit - 0.3); e = { x: look.x + d.x * l, y: Math.max(look.y + d.y * l, floor + 0.4), z: look.z + d.z * l }; }
    const D = Math.hypot(e.x - look.x, e.z - look.z) || 1; this.yaw = Math.atan2(look.x - e.x, look.z - e.z); this.pitch = Math.atan2(e.y - look.y, D); this.fov = clamp(1.25 * (v.length + 4) / D, 0.22, 0.85); this.dist = D; this.focus.set(look.x, look.y, look.z); this.put(e, 0, this.fov / this.comfort.width);
  }
  /** Everything that looks at the player from outside. */
  private around(dt: number, target: V3, v: Vehicle | null, heading: number, floor: number, body: Body | null, w: View, c: Comfort, speed: number, acc: number, spin: number) {
    const q = this.chase, lively = this.action && !c.steady; this.pitch = clamp(this.pitch, -0.55, 1.35);
    /* the camera hangs back a little under power and closes in under braking; hard launches widen the view */ this.pull += ((lively && v ? clamp(acc * 0.08, -0.6, 1.3) * clamp(v.length / 4.5, 0.6, 2) : 0) - this.pull) * damp(acc > 0 ? 1.8 : 2.6, dt); if (v && acc > 7.5 && speed > 5 && this.rush <= 0) { this.punch(0.05); this.rush = 2.5; } this.rush -= dt; this.wide *= 1 - damp(2.6, dt);
    const fly = !!v && (v.kind === 'plane' || v.kind === 'heli'), agl = fly ? target.y - Math.max(0, floor) : 99, low = lively && fly && speed > 24 ? clamp((26 - agl) / 18, 0, 1) : 0; if (low > 0.3) this.shake = Math.max(this.shake, 0.2 * low);
    const o = v?.root.rotationQuaternion, tilt = !v || !c.tilt ? 0 : fly && o ? clamp(2 * (o.x * o.y + o.z * o.w), -1, 1) * 0.42 : clamp(-spin * speed * 0.0042, -0.075, 0.075); this.bank += (-tilt - this.bank) * damp(3.5, dt);
    const back = v && v.speed < -3 && v.kind === 'car' ? heading + Math.PI : heading, ease = (to: number, k: number) => { this.yaw = wrapAngle(this.yaw + wrapAngle(to - this.yaw) * damp(k, dt)); };
    if (w === 'runner') { this.pitch = v ? 0.36 : 0.46; if (v) ease(heading, clamp(speed / 5, 2.5, 6)); else if (body?.forward && this.idle > 0.15) ease(heading, 2.6); }
    else if (w === 'half') { this.pitch = clamp(this.pitch, -0.1, 0.7); this.yaw = quarter(this.yaw, back); if (this.idle > 0.7 && (v ? speed > 1 : body?.forward)) { ease(back, v ? 3 : 2); this.pitch = lerp(this.pitch, 0.2, damp(1.4, dt)); } }
    else if (w === 'top') this.pitch = 1.42;
    else if (w === 'free') {
      if (v && c.centre && this.idle > 1.8 && speed > 3) { ease(back, clamp(speed / 12, 0.4, 2.4)); this.pitch = lerp(this.pitch, v.kind === 'plane' ? 0.16 : 0.2, damp(1.1, dt)); }
      if (this.trail != null && this.idle > 2) { ease(this.trail + 0.5, 0.9); this.pitch = lerp(this.pitch, 0.16, damp(0.8, dt)); } if (q && !q.free && this.idle > 0.8) { ease(q.yaw, 2.6); this.pitch = lerp(this.pitch, q.pitch, damp(1.8, dt)); }
    }
    const close = this.mode === 1, z = this.zoom[v ? 1 : 0], aimed = this.aim && !v, base = q ? q.dist * (close ? 0.6 : 1) : this.trail != null ? 12.5 : w === 'top' ? (v ? 20 + v.length * 1.6 + speed * 0.25 : 15) : v ? v.length * 0.85 + 4 + speed * 0.02 - low * 1.6 + this.pull + (w === 'runner' ? 2.2 : 0) : w === 'shoulder' ? 2.5 : w === 'runner' ? 6.6 : 5.6;
    this.over += ((aimed ? 1 : 0) - this.over) * damp(12, dt); const want = lerp(base * z, 2.1, this.over), beside = v || q ? 0 : Math.max(this.over, w === 'shoulder' ? 1 : 0) * 0.55 * this.side; this.off += (beside - this.off) * (this.snap ? 1 : damp(10, dt)); const h = q ? q.lift : v ? v.seatY + 0.9 + v.length * 0.06 : w === 'shoulder' ? 1.58 : 1.62;
    this.dip += ((this.low && !v ? 0.55 : 0) - this.dip) * damp(10, dt); const f = new Vector3(target.x - Math.cos(this.yaw) * this.off, target.y + h - this.dip, target.z + Math.sin(this.yaw) * this.off);
    // Sideways the camera keeps up exactly, so speed never makes it stutter; up and down it glides over kerbs and springs.
    const gap = Math.abs(f.y - this.focus.y), fy = this.snap || q || gap > 2.5 ? f.y : lerp(this.focus.y, f.y, damp((v ? 15 : 13) + gap * 14, dt)), fk = this.snap || v || q ? 1 : damp(30, dt); this.focus.set(lerp(this.focus.x, f.x, fk), fy, lerp(this.focus.z, f.z, fk));
    const cp = Math.cos(this.pitch), d = { x: -Math.sin(this.yaw) * cp, y: Math.sin(this.pitch), z: -Math.cos(this.yaw) * cp }, max = this.room(d, want);
    // Closer at once when something is in the way, further away again only after it has been clear for a moment.
    this.clear = max < this.dist - 0.05 ? 0 : this.clear + dt; this.dist = this.snap ? max : max < this.dist ? lerp(this.dist, max, damp(this.dist > this.hard ? 26 : 9, dt)) : lerp(this.dist, max, damp(this.clear > 0.35 ? 4 : 0.6, dt)); const r = this.jolt(c);
    this.eye = { x: this.focus.x + d.x * this.dist + r(), y: Math.max(this.focus.y + d.y * this.dist + r(), floor + 0.35, q ? q.min : -999), z: this.focus.z + d.z * this.dist + r() }; { const l = this.lid; if (l) this.eye.y = l.under ? clamp(this.focus.y + d.y * this.dist, target.y + 0.3, l.y - 0.22) : Math.max(this.eye.y, l.y + 0.3); } this.cam.position.set(this.eye.x, this.eye.y, this.eye.z); this.cam.setTarget(this.focus.clone());
    this.fov = lerp(this.fov, 0.95 - this.over * 0.2 + (lively ? clamp(speed / 75, 0, 1) * 0.16 + low * 0.14 : 0), damp(this.aim ? 12 : 2.4, dt)); this.cam.fov = (this.fov + this.wide) * this.comfort.width; this.level(this.bank, this.yaw);
  }
  private railed: number | null = null; private off = 0; /** Distance at which the view would really go through a wall. */ private hard = 99;
  /** How far back the camera can go. Feelers to both sides find walls before the view turns into them, so it draws in early and gently; lamp posts and trunks are passed over. */
  private room(d: V3, want: number) {
    const f = { x: this.focus.x, y: this.focus.y, z: this.focus.z }, feel = (a: number) => { const c = Math.cos(a), s = Math.sin(a), h = this.feeler(f, a ? { x: d.x * c + d.z * s, y: d.y, z: d.z * c - d.x * s } : d, want + 0.4, GROUPS.hitWorld); return h == null ? 99 : h - 0.35; };
    const side = [0.1, 0.24, 0.42, 0.62].map((a) => [a, feel(a), feel(-a)]), mid = feel(0), thin = mid > 1.2 && mid < want - 0.8 && side[0][1] > want && side[0][2] > want; let max = thin ? want : Math.min(want, mid); this.hard = max;
    // The further to the side a wall is, the less it counts. One hit alone with clear air further out is a post.
    for (const k of [1, 2]) side.forEach(([a, ...h], i) => { const q = h[k - 1], next = side[i + 1]?.[k] ?? 0, last = i ? side[i - 1][k] : mid; if (q < want && !(q > 1.2 && next > want && last > want)) max = Math.min(max, q + a * (0.8 + q * 1.5)); }); return Math.max(0.6, max);
  }
}
