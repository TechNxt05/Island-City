import type { Vehicle } from '../entities/vehicle';
import { clamp, wrapAngle, type V2 } from '../core/math';

/** Follows a list of points. Shared by traffic, police and racers. */
export class PathFollower {
  i = 0; stuck = 0; reverse = 0; private side = 1;
  constructor(public pts: V2[], public loop = false) {}
  set(pts: V2[]) { this.pts = pts; this.i = 0; }
  get done() { return !this.loop && this.i >= this.pts.length - 1; }
  at(k: number): V2 { const n = this.pts.length; return this.loop ? this.pts[(k + n) % n] : this.pts[Math.min(n - 1, k)]; }
  advance(p: V2) { // move to the closest upcoming point
    const n = this.pts.length; let best = this.i, bd = Infinity; for (let k = 0; k < 9; k++) { const j = this.i + k; if (!this.loop && j >= n) break; const q = this.at(j), d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; best = j; } } this.i = this.loop ? best % n : best; return Math.sqrt(bd);
  }
  /** Sharpest upcoming bend as a safe speed. */
  cornerSpeed(ahead: number, grip: number) {
    let s = 200; for (let k = 1; k < ahead; k++) { const a = this.at(this.i + k - 1), b = this.at(this.i + k), c = this.at(this.i + k + 1); const h1 = Math.atan2(b.x - a.x, b.z - a.z), h2 = Math.atan2(c.x - b.x, c.z - b.z), t = Math.abs(wrapAngle(h2 - h1)), L = Math.hypot(c.x - b.x, c.z - b.z) || 1; if (t > 0.02) { const v = Math.sqrt((grip * L) / t); s = Math.min(s, Math.sqrt(v * v + 2 * 9 * k * L * 0.8)); } } return s;
  }
  /** Sets the controls to reach `want` m/s along the path. */
  drive(v: Vehicle, want: number, dt: number, look = 7, offset = 0) {
    const p = v.pos, c = v.phys.controls, sp = v.speed; this.advance(p); let d = look + Math.abs(sp) * 0.42, k = this.i, t = this.at(k + 1), prev: V2 = p;
    for (let n = 0; n < 40; n++) { t = this.at(k + 1); const L = Math.hypot(t.x - prev.x, t.z - prev.z); d -= L; if (d <= 0 || (!this.loop && k + 1 >= this.pts.length - 1)) break; prev = t; k++; }
    if (offset) { const a = this.at(k), b = this.at(k + 2), L = Math.hypot(b.x - a.x, b.z - a.z) || 1; t = { x: t.x - ((b.z - a.z) / L) * offset, z: t.z + ((b.x - a.x) / L) * offset }; }
    const err = wrapAngle(Math.atan2(t.x - p.x, t.z - p.z) - v.yaw);
    if (this.reverse > 0) { this.reverse -= dt; c.throttle = -0.8; c.steer = clamp(err * 1.5, -1, 1) * 1; c.brake = 0; c.handbrake = false; return err; }
    c.steer = clamp(-err * 2.1, -1, 1); const diff = want - sp; c.handbrake = false; c.brake = 0; if (want < 0.5) { c.throttle = 0; c.brake = sp > 0.3 ? 0.7 : 0.4; } else c.throttle = diff > 0 ? clamp(diff * 0.35, 0.12, 1) : clamp(diff * 0.16, -1, 0) * (sp > 2 ? 1 : 0);
    if (want > 3 && Math.abs(sp) < 0.8) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2); if (this.stuck > 1.8) { this.stuck = 0; this.reverse = 1.5; this.side *= -1; } return err;
  }
}
