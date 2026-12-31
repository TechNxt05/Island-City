import type { Game } from './game';
import { blossoms } from '../world/flora';
import { inSeason } from '../world/sky';
import { Birds } from '../world/flock';
import { heightAt } from '../world/terrain';
import { SHIP } from '../resort/plan';
import { STEAM } from '../world/quarters';

/** Small things in the air around the player: petals under cherry trees in spring, and steam from the streets downtown. */
export class Ambient {
  private wait = 0; private puff = 0; private near: { x: number; y: number; z: number; h: number }[] = []; private look = 0;
  private birds: Birds | null = null; private t = 0;
  constructor(private g: Game) {}
  /** Gulls by the shore all day, and dark flocks turning over the city as the sun goes down. */
  private fly(dt: number) {
    const g = this.g, f = g.focus, s = g.sky, ok = !g.inside && !s.underwater && !s.indoor && f.y > -3 && s.wet < 0.35 && s.night < 0.6 && g.settings.quality !== 'low'; if (!ok) return this.birds?.hide(); this.t += dt; const e = g.camera.eye, ground = heightAt(f.x, f.z);
    const shore = ground < 6, dusk = s.hour > 17 && s.hour < 20 || s.hour > 5.5 && s.hour < 8; if (!shore && !dusk) return this.birds?.hide(); this.birds ??= new Birds(g.scene); const v = g.player.vehicle, home = { x: f.x + 26 * Math.sin(this.t * 0.03), y: Math.max(ground, 0) + (shore ? 20 : 48), z: f.z - 38 };
    this.birds.update(dt, this.t, shore ? 'gull' : 'dark', home, Math.max(ground, 0), e, v && v.pos.y > ground + 8 ? v.pos : null);
  }
  update(dt: number) {
    this.fly(dt); const g = this.g, e = g.camera.eye; if (g.inside || e.y < 0) return; const bloom = inSeason(g.sky.season, 0);
    this.look -= dt; if (this.look <= 0) { this.look = 0.8; this.near = bloom > 0.15 ? blossoms.filter((b) => Math.abs(b.x - e.x) < 34 && Math.abs(b.z - e.z) < 34 && Math.abs(b.y - e.y) < 24) : []; }
    this.wait -= dt; if (this.wait <= 0 && this.near.length) { /* rain knocks them down faster */ this.wait = (g.sky.wet > 0.3 ? 0.16 : 0.3) / bloom; const b = this.near[Math.floor(Math.random() * this.near.length)]; g.fx.petals({ x: b.x, y: b.y + b.h * 0.75, z: b.z }, 2, 3.4); }
    this.puff -= dt; if (this.puff <= 0) { this.puff = 0.24; if (g.sea.away || Math.hypot(SHIP.x + 46 - e.x, SHIP.z - e.z) < 480) g.fx.funnel(g.sea.away ? g.sea.out({ x: SHIP.x + (Math.random() < 0.5 ? 42.7 : 35.7), y: SHIP.top + 10.8, z: SHIP.z }) : { x: SHIP.x + (Math.random() < 0.5 ? 42.7 : 35.7), y: SHIP.top + 10.8, z: SHIP.z }); for (const [x, z] of STEAM) if (Math.hypot(x - e.x, z - e.z) < 75) g.fx.steam({ x, y: g.groundAt(x, z) + 0.1, z }); }
  }
}
