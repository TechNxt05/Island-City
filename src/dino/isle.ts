import type { Game } from '../game/game';
import type { Dinos } from './dinos';
import { DINO, onIsle } from './layout';
import { Park } from './park';
import { Flyers } from './flyers';
import { monoLine } from './mono';
import { Rail } from '../world/rail';

/** Loads Dino Island when the player heads towards it, a few milliseconds per frame, then runs it. */
export class Isle {
  state: 'far' | 'building' | 'ready' = 'far'; dinos: Dinos | null = null; park: Park; private work: Generator<null> | null = null; private flyers: Flyers | null = null; private failed = 0; mono: Rail | null = null; progress = 0; worst = 0;
  constructor(private g: Game) { this.park = new Park(g, this); g.combat.sources.push(() => (this.near ? this.dinos!.targets() : [])); }
  /** The player is on or close to the island and it is ready. */
  get near() { const f = this.g.focus; return this.state === 'ready' && Math.hypot(f.x - DINO.x, f.z - DINO.z) < 1150; }
  get here() { const f = this.g.focus; return onIsle(f.x, f.z); }
  private async start() {
    this.state = 'building'; try { const [{ buildIsle }, { Dinos: D }] = await Promise.all([import('./build'), import('./dinos')]); const d = new D(this.g); await d.load(); this.dinos = d; const g = this.g, line = monoLine(); this.mono = new Rail(g, line); this.work = (function* () { yield* buildIsle(g, line); yield* d.populate(); })(); this.park.wire(d); }
    catch (e) { console.warn('Dino Island did not load', e); this.state = 'far'; this.failed = 20; }
  }
  private step(ms: number) { const t0 = performance.now(); while (this.work) { const a = performance.now(); if (this.work.next().done) { this.work = null; this.state = 'ready'; } const b = performance.now(); this.worst = Math.max(this.worst, b - a); this.progress++; if (b - t0 > ms) break; } }
  /** Finishes loading straight away, behind a fade. */
  async ensure() { for (let i = 0; i < 1500 && this.state !== 'ready'; i++) { if (this.state === 'far') await this.start(); if (this.work) this.step(24); await new Promise((r) => setTimeout(r)); if (this.failed > 0 && this.state === 'far') return false; } return this.state === 'ready'; }
  update(dt: number) {
    const f = this.g.focus, r = Math.hypot(f.x - DINO.x, f.z - DINO.z); this.failed -= dt; if (this.state === 'far' && this.failed <= 0 && r < 2050 && this.g.started && !this.g.inside) void this.start(); if (this.work) this.step(r < 1000 ? 7 : 2.5);
    if (this.near) { this.dinos!.update(dt); this.g.player.hold = this.dinos!.held(); this.park.update(dt); (this.flyers ??= new Flyers(this.g)).update(dt); } else { this.g.player.hold = null; this.park.away(); this.flyers?.hide(); }
  }
}
