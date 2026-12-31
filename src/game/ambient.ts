import type { Game } from './game';
import { blossoms } from '../world/flora';
import { inSeason } from '../world/sky';
import { STEAM } from '../world/quarters';

/** Small things in the air around the player: petals under cherry trees in spring, and steam from the streets downtown. */
export class Ambient {
  private wait = 0; private puff = 0; private near: { x: number; y: number; z: number; h: number }[] = []; private look = 0;
  constructor(private g: Game) {}
  update(dt: number) {
    const g = this.g, e = g.camera.eye; if (g.inside || e.y < 0) return; const bloom = inSeason(g.sky.season, 0);
    this.look -= dt; if (this.look <= 0) { this.look = 0.8; this.near = bloom > 0.15 ? blossoms.filter((b) => Math.abs(b.x - e.x) < 34 && Math.abs(b.z - e.z) < 34 && Math.abs(b.y - e.y) < 24) : []; }
    this.wait -= dt; if (this.wait <= 0 && this.near.length) { /* rain knocks them down faster */ this.wait = (g.sky.wet > 0.3 ? 0.16 : 0.3) / bloom; const b = this.near[Math.floor(Math.random() * this.near.length)]; g.fx.petals({ x: b.x, y: b.y + b.h * 0.75, z: b.z }, 2, 3.4); }
    this.puff -= dt; if (this.puff <= 0) { this.puff = 0.24; for (const [x, z] of STEAM) if (Math.hypot(x - e.x, z - e.z) < 75) g.fx.steam({ x, y: g.groundAt(x, z) + 0.1, z }); }
  }
}
