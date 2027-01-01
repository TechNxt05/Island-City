import { clamp, smooth, wrapAngle } from '../core/math';
import { DINO } from '../dino/layout';
import { HAL } from '../resort/isleplan';
import { VEY } from '../veyra/plan';
import { LANDS } from '../lands/lands';
import { offField } from './airfields';

/** The sea that can be crossed: a wide ring around each island and a broad lane between them. */
const VEY_R = 1150, MAIN_R = 2050, DINO_R = 1350, LANE = 900;
/** Metres past the border, negative inside it. */
export function beyond(x: number, z: number) {
  const L = DINO.x ** 2 + DINO.z ** 2, t = clamp((x * DINO.x + z * DINO.z) / L, 0, 1);
  return Math.min(offField(x, z) - 420, ...LANDS.map((l) => Math.hypot(x - l.x, z - l.z) - l.reach), Math.hypot(x, z) - MAIN_R, Math.hypot(x - VEY.x, z - VEY.z) - VEY_R, Math.hypot(x - DINO.x, z - DINO.z) - DINO_R, Math.hypot(x - DINO.x * t, z - DINO.z * t) - LANE);
}
/** Heading back to whichever island is nearer. */
export function homeward(x: number, z: number) { const main = Math.hypot(x, z) - MAIN_R; for (const l of LANDS) { const d = Math.hypot(x - l.x, z - l.z) - l.reach; if (d < Math.min(main, 200) && d < Math.hypot(x - DINO.x, z - DINO.z) - DINO_R) return Math.atan2(l.x - x, l.z - z); } if (Math.hypot(x - VEY.x, z - VEY.z) - VEY_R < Math.min(Math.hypot(x, z) - MAIN_R, 200)) return Math.atan2(VEY.x - x, VEY.z - z); const dino = Math.hypot(x - DINO.x, z - DINO.z) - DINO_R < Math.hypot(x, z) - MAIN_R, cx = dino ? DINO.x : 0, cz = dino ? DINO.z : 0; return Math.atan2(cx - x, cz - z); }
/** Distance from land, 0 near an island and 1 far out at sea, where nothing but water is in view. */
export const openSea = (x: number, z: number) => { const d = (cx: number, cz: number, h: number) => Math.hypot(Math.max(0, Math.abs(x - cx) - h), Math.max(0, Math.abs(z - cz) - h)); return smooth(80, 480, Math.min(d(0, 0, 1000), d(DINO.x, DINO.z, 560), d(HAL.x, HAL.z, 260), d(VEY.x, VEY.z, 400), ...LANDS.map((l) => d(l.x, l.z, l.dry)))); };

/** Warns before the border, takes over beyond it, and hands back control a little way inside. */
export class Border {
  /** Heading to follow while turning back, or null. */ home: number | null = null; near = false;
  update(x: number, z: number) { const d = beyond(x, z); this.near = d > -160; if (d > 0 || (this.home != null && d > -140)) this.home = homeward(x, z); else this.home = null; }
  /** Steering that brings a vehicle round to the way home. */
  steer(yaw: number) { return this.home == null ? 0 : clamp(-wrapAngle(this.home - yaw) * 1.6, -1, 1); }
}
