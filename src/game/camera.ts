import { TargetCamera, Vector3, type Scene } from '../gfx/babylon';
import { GROUPS, type Physics } from '../physics/physics';
import { clamp, damp, lerp, wrapAngle, type V3 } from '../core/math';
import type { Vehicle } from '../entities/vehicle';

/** Third-person orbit camera that trails vehicles and never clips through walls. */
export class CameraRig {
  cam: TargetCamera; yaw = 0; pitch = 0.22; private dist = 5; private zoom = [1, 1]; private idle = 0; mode = 0; private shake = 0; private focus = new Vector3(); private fov = 0.95; private snap = true; eye: V3 = { x: 0, y: 10, z: 0 };
  constructor(scene: Scene, private phys: Physics) { this.cam = new TargetCamera('cam', new Vector3(0, 20, 0), scene); this.cam.minZ = 0.25; this.cam.maxZ = 2600; this.cam.fov = 0.95; }
  /** Shoulder view amount while aiming, and distance from the player's head. */
  private over = 0; /** Heading of the train being ridden, or null. */ trail: number | null = null; aim = false; low = false; private dip = 0; get gap() { return this.dist; }
  /** A sport's own view: heading and height angle to drift back to, distance, how high to look, and the lowest the eye may go. Free means the mouse alone turns it. */ chase: { yaw: number; pitch: number; dist: number; lift: number; min: number; free?: boolean } | null = null;
  kick(n: number) { this.shake = Math.min(1, this.shake + n); }
  cut() { this.snap = true; }
  update(dt: number, target: V3, look: { x: number; y: number; zoom: number }, v: Vehicle | null, heading: number, floor: number) {
    const slot = v ? 1 : 0; this.zoom[slot] = clamp(this.zoom[slot] * (1 + look.zoom * 0.12), 0.5, 2.4); this.yaw = wrapAngle(this.yaw - look.x); this.pitch = clamp(this.pitch + look.y, -0.55, 1.35); this.idle = Math.abs(look.x) + Math.abs(look.y) > 0.0005 ? 0 : this.idle + dt;
    const speed = v ? Math.abs(v.speed) : 0;
    if (v && this.idle > 1.1 && speed > 3) { const back = v.speed < -3 && v.kind === 'car' ? heading + Math.PI : heading, k = damp(clamp(speed / 9, 0.5, 3.4), dt); this.yaw = wrapAngle(this.yaw + wrapAngle(back - this.yaw) * k); this.pitch = lerp(this.pitch, v.kind === 'plane' ? 0.16 : 0.2, damp(1.4, dt)); }
    if (this.trail != null && this.idle > 2) { this.yaw = wrapAngle(this.yaw + wrapAngle(this.trail + 0.5 - this.yaw) * damp(0.9, dt)); this.pitch = lerp(this.pitch, 0.16, damp(0.8, dt)); }
    const q = this.chase; if (q && !q.free && this.idle > 0.8) { this.yaw = wrapAngle(this.yaw + wrapAngle(q.yaw - this.yaw) * damp(2.6, dt)); this.pitch = lerp(this.pitch, q.pitch, damp(1.8, dt)); }
    const close = this.mode === 1, base = q ? q.dist * (close ? 0.6 : 1) : this.trail != null ? (close ? 3 : 12.5) : v ? (close ? v.length * 0.75 + 1.6 : v.length * 0.85 + 4 + speed * 0.03) : close ? 3 : 5.6, want = lerp(base * this.zoom[slot], 2.1, (this.over += ((this.aim && !v ? 1 : 0) - this.over) * damp(12, dt))), h = q ? q.lift : v ? v.seatY + 0.9 + v.length * 0.06 : 1.62;
    this.dip += ((this.low && !v ? 0.55 : 0) - this.dip) * damp(10, dt); const side = this.over * 0.55, f = new Vector3(target.x - Math.cos(this.yaw) * side, target.y + h - this.dip, target.z + Math.sin(this.yaw) * side); if (this.snap) { this.focus.copyFrom(f); this.yaw = heading; } const fk = v || q ? 1 : damp(26, dt); Vector3.LerpToRef(this.focus, f, this.snap ? 1 : fk, this.focus);
    const cp = Math.cos(this.pitch), d = { x: -Math.sin(this.yaw) * cp, y: Math.sin(this.pitch), z: -Math.cos(this.yaw) * cp }, hit = this.phys.ray(this.focus, d, want + 0.4, GROUPS.hitWorld); const max = hit == null ? want : Math.max(0.6, hit - 0.35);
    this.dist = this.snap ? max : max < this.dist ? lerp(this.dist, max, damp(22, dt)) : lerp(this.dist, max, damp(5, dt)); this.shake = Math.max(0, this.shake - dt * 1.8); const s = this.shake * this.shake * 0.5, r = () => (Math.random() - 0.5) * s;
    this.eye = { x: this.focus.x + d.x * this.dist + r(), y: Math.max(this.focus.y + d.y * this.dist + r(), floor + 0.35, q ? q.min : -999), z: this.focus.z + d.z * this.dist + r() }; this.cam.position.set(this.eye.x, this.eye.y, this.eye.z); this.cam.setTarget(this.focus.clone()); this.fov = lerp(this.fov, 0.95 - this.over * 0.2 + clamp(speed / 75, 0, 1) * 0.3, damp(this.aim ? 12 : 3, dt)); this.cam.fov = this.fov; const reach = this.eye.y > 250 ? 12500 : 2600; if (this.cam.maxZ !== reach) this.cam.maxZ = reach; this.snap = false;
  }
}
