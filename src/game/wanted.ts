import type { Crime } from '../core/events';
/** Heat added per crime. Stars follow from heat. */
export const HEAT: Record<Crime, number> = { hitCar: 4, theft: 14, punch: 12, hitPed: 30, hitCop: 55, policeCar: 45, explosion: 60, redLight: 0, restricted: 30, shots: 9, shootPed: 45, shootCop: 65 };
export const STAR_AT = [25, 70, 140, 240, 370];
export const starsFor = (heat: number) => STAR_AT.filter((h) => heat >= h).length;
/** Seconds out of sight needed to lose the police. */
export const evadeTime = (stars: number) => [0, 9, 14, 20, 27, 35][stars];
export const policeUnits = (stars: number) => [0, 1, 2, 3, 4, 5][stars];
export const fine = (stars: number, money: number) => Math.min(money, Math.round(150 * stars * stars + money * 0.05));

/** Wanted level: pure state, so the rules can be tested without a browser. */
export class Wanted {
  heat = 0; hidden = 0; lastSeen: { x: number; z: number } | null = null; multiplier = 1;
  get stars() { return starsFor(this.heat); }
  /** Unwitnessed crimes count far less. */
  crime(type: Crime, witnessed = true) { const before = this.stars; this.heat = Math.min(420, this.heat + HEAT[type] * (witnessed ? 1 : 0.35) * this.multiplier); if (this.stars) this.hidden = 0; return this.stars - before; }
  update(dt: number, visible: boolean, at: { x: number; z: number }) {
    if (!this.stars) { this.heat = Math.max(0, this.heat - dt * 1.2); this.hidden = 0; return false; }
    if (visible) { this.hidden = 0; this.lastSeen = { ...at }; this.heat = Math.min(420, this.heat + dt * 0.35); return false; }
    this.hidden += dt; if (this.hidden >= evadeTime(this.stars)) { this.clear(); return true; } return false;
  }
  clear() { this.heat = 0; this.hidden = 0; this.lastSeen = null; }
  set(stars: number) { this.heat = stars ? STAR_AT[stars - 1] + 1 : 0; this.hidden = stars ? -12 : 0; /* time for the police to arrive */ }
}
