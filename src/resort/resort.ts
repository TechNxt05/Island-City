import type { Game } from '../game/game';
import { Statics } from '../world/statics';
import { Crowd } from './crowd';
import type { Halcyon } from './halcyon';
import { SAILORS, Voyage } from './voyage';
import { SHIP } from './plan';
import { HAL, HAL_PLACES } from './isleplan';

type State = 'far' | 'building' | 'ready';
/** The cruise ship and Halcyon Isle. Both are built a few milliseconds per frame once the game is running. */
export class Resort {
  private work: Generator<null> | null = null; private queue: (() => Generator<null>)[] = []; ship: State = 'far'; isle: State = 'far'; halcyon: Halcyon | null = null; voyage: Voyage; private crew: Crowd; private failed = 0; worst = 0;
  constructor(private g: Game) { this.voyage = new Voyage(g, () => void this.sail(0)); this.crew = new Crowd(g); this.crew.list = SAILORS; }
  private *lay(make: (s: Statics) => Generator<null>, done: () => void): Generator<null> { const g = this.g, s = new Statics(g.phys); yield* make(s); for (const m of s.pieces(g.scene, g.mats, g.preset.near)) { g.addCells([m], true); yield null; } done(); }
  private step(ms: number) { const t0 = performance.now(); for (;;) { if (!this.work) { const n = this.queue.shift(); if (!n) return; this.work = n(); } const a = performance.now(); if (this.work.next().done) this.work = null; const b = performance.now(); this.worst = Math.max(this.worst, b - a); if (b - t0 > ms) return; } }
  private async startShip() { this.ship = 'building'; try { const { buildShip } = await import('./ship'); this.queue.push(() => this.lay(buildShip, () => { this.ship = 'ready'; })); } catch (e) { console.warn('The cruise ship did not load', e); this.ship = 'far'; this.failed = 20; } }
  private async startIsle() { this.isle = 'building'; try { const [{ buildHalcyon }, { Halcyon: H }] = await Promise.all([import('./halbuild'), import('./halcyon')]), g = this.g, me = this; this.queue.push(function* () { yield* buildHalcyon(g); const h = new H(g); yield* h.rides.prepare(); yield* h.waters.prepare(); me.halcyon = h; me.isle = 'ready'; }); } catch (e) { console.warn('Halcyon Isle did not load', e); this.isle = 'far'; this.failed = 20; } }
  private async finish(what: 'ship' | 'isle') { if (this[what] === 'far') await (what === 'ship' ? this.startShip() : this.startIsle()); for (let i = 0; i < 1500 && this[what] !== 'ready'; i++) { if (this[what] === 'far') return false; this.step(24); await new Promise((r) => setTimeout(r)); } return this[what] === 'ready'; }
  /** Finishes building straight away, behind a fade. */
  ensureShip() { return this.finish('ship'); } ensureIsle() { return this.finish('isle'); }
  get here() { const f = this.g.focus; return this.isle === 'ready' && Math.hypot(f.x - HAL.x, f.z - HAL.z) < 620; }
  private busy() { const g = this.g; if (g.police.wanted.stars) g.toast('Lose the police first', 'bad'); else if (g.story.run) g.toast('Finish your mission first', 'bad'); else return false; return true; }
  /** Crosses to the island, by ferry or on the ship. */
  async sail(fare: number) { const g = this.g; if (this.busy()) return; if (!g.state.spend(fare)) return g.toast('Not enough money', 'bad'); if (this.isle !== 'ready') { g.toast('Casting off', 'info'); if (!(await this.ensureIsle())) { g.state.earn(fare); return g.toast('The sea is too rough. Try again soon.', 'bad'); } } if (!fare) g.audio.shipHorn(); void g.hud.fade('', HAL.name, 'Comet Fair, Blue Canyon, Emberwood Vale and Tideglass Harbour', () => { if (g.player.vehicle) g.toggleVehicle(); const p = HAL_PLACES[0]; g.player.teleport({ x: p.x, y: g.groundAt(p.x, p.z, 4) + 0.1, z: p.z + 3 }, 0); g.camera.yaw = 0; g.camera.cut(); g.sky.hour = (g.sky.hour + 0.4) % 24; }, 900); }
  async visit() { const g = this.g; if (this.busy()) return; if (!(await this.ensureShip())) return g.toast('The gangway is closed. Try again soon.', 'bad'); this.voyage.menu(); }
  option() { const g = this.g; if (g.inside) return null; if (this.here) { const o = this.halcyon!.option(); if (o) return o; } if (this.ship !== 'ready') return null; const o = this.voyage.option(); if (o) return o; if (g.player.vehicle) return null; const q = this.crew.live.length ? this.crew.nearest(2) : null; return q?.e.line ? { text: `Talk to the ${q.e.name!.replace(/^(Captain) .*/, '$1').toLowerCase()}`, run: () => { q.c.act('talk', 1); g.toast(`${q.e.name}: ${q.e.line}`, 'info'); } } : null; }
  update(dt: number) {
    const g = this.g, f = g.focus; this.failed -= dt; if (g.started && this.failed <= 0 && !g.inside) { if (this.ship === 'far' && Math.hypot(f.x - SHIP.x, f.z - SHIP.z) < 900) void this.startShip(); if (this.isle === 'far' && Math.hypot(f.x - HAL.x, f.z - HAL.z) < 900) void this.startIsle(); } if (this.work || this.queue.length) this.step(this.isle === 'building' && Math.hypot(f.x - HAL.x, f.z - HAL.z) < 500 ? 7 : 2.5);
    if (this.ship === 'ready' && this.voyage.near(40)) this.crew.update(dt); else if (this.crew.live.length) this.crew.clear(); if (this.halcyon) { if (this.here) { this.halcyon.update(dt); this.was = true; } else if (this.was) { this.was = false; this.halcyon.hide(); } }
  } private was = false;
}
