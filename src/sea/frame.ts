import { rotate, type Q4, type V3 } from '../core/math';

const mul = (a: Q4, b: Q4): Q4 => ({ x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z });
export interface Pose extends V3 { yaw: number; /** Bow up. */ pitch: number; /** Leaning to starboard. */ roll: number }
/** Something people walk about on while it travels. Its walls and floors never move: they stand at `home`, and whatever happens there is shown where the thing really is. */
export class Frame {
  q: Q4 = { x: 0, y: 0, z: 0, w: 1 }; private back: Q4 = this.q; at: Pose;
  constructor(readonly home: V3 & { yaw: number }) { this.at = { ...home, pitch: 0, roll: 0 }; }
  /** How far it has turned since it lay at home. */
  get turn() { return this.at.yaw - this.home.yaw; }
  set(p: Pose) { this.at = { ...p }; const h = (a: number) => [Math.sin(a / 2), Math.cos(a / 2)], [ys, yc] = h(p.yaw), [ps, pc] = h(-p.pitch), [rs, rc] = h(p.roll), [hs, hc] = h(-this.home.yaw); this.q = mul(mul(mul({ x: 0, y: ys, z: 0, w: yc }, { x: ps, y: 0, z: 0, w: pc }), { x: 0, y: 0, z: rs, w: rc }), { x: 0, y: hs, z: 0, w: hc }); this.back = { x: -this.q.x, y: -this.q.y, z: -this.q.z, w: this.q.w }; }
  /** From the place at home to the place in the world. */
  out(p: V3): V3 { const d = rotate(this.q, { x: p.x - this.home.x, y: p.y - this.home.y, z: p.z - this.home.z }); return { x: this.at.x + d.x, y: this.at.y + d.y, z: this.at.z + d.z }; }
  /** From the world to the place at home. */
  in(p: V3): V3 { const d = rotate(this.back, { x: p.x - this.at.x, y: p.y - this.at.y, z: p.z - this.at.z }); return { x: this.home.x + d.x, y: this.home.y + d.y, z: this.home.z + d.z }; }
  /** A direction in the world, as it is at home. */
  aim(d: V3): V3 { return rotate(this.back, d); }
}
/** Turns a level direction by an angle. */
export const spin = (v: V3, a: number) => { const c = Math.cos(a), s = Math.sin(a), x = v.x; v.x = x * c + v.z * s; v.z = v.z * c - x * s; };
/** Stands somebody upright on a leaning deck, facing `yaw`. */
export function lean(root: { rotationQuaternion: { set(x: number, y: number, z: number, w: number): unknown } | null }, f: Frame, yaw: number) { const a = (yaw - f.at.yaw + f.home.yaw) / 2, q = mul(f.q, { x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) }); root.rotationQuaternion?.set(q.x, q.y, q.z, q.w); }
