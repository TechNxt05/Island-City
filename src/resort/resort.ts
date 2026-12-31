import type { Game } from '../game/game';
import { Statics } from '../world/statics';
import { Crowd } from './crowd';
import type { Halcyon } from './halcyon';
import type { Veyra } from '../veyra/veyra';
import { VEY, VEY_SPOTS } from '../veyra/plan';
import { SAILORS, Voyage } from './voyage';
import { SHIP } from './plan';
import { Lands } from '../lands/visit';
import { HAL, HAL_PLACES } from './isleplan';

type State = 'far' | 'building' | 'ready';
/** The cruise ship and Halcyon Isle. Both are built a few milliseconds per frame once the game is running. */
export class Resort {
  private work: Generator<null> | null = null; private queue: (() => Generator<null>)[] = []; ship: State = 'far'; isle: State = 'far'; vey: State = 'far'; veyra: Veyra | null = null; halcyon: Halcyon | null = null; voyage: Voyage; private crew: Crowd; private failed = 0; worst = 0;
  /** Sylvara and the other far islands. */ lands: Lands;
  constructor(private g: Game) { this.lands = new Lands(g, (f) => this.queue.push(f), () => this.step(24)); this.voyage = new Voyage(g, () => void this.sail(0)); this.crew = new Crowd(g); this.crew.list = SAILORS; }
  private *lay(make: (s: Statics) => Generator<null>, done: () => void): Generator<null> { const g = this.g, s = new Statics(g.phys); yield* make(s); for (const m of s.pieces(g.scene, g.mats, g.preset.near)) { g.addCells([m], true); yield null; } done(); }
  private step(ms: number) { const t0 = performance.now(); for (;;) { if (!this.work) { const n = this.queue.shift(); if (!n) return; this.work = n(); } const a = performance.now(); if (this.work.next().done) this.work = null; const b = performance.now(); this.worst = Math.max(this.worst, b - a); if (b - t0 > ms) return; } }
  private async startShip() { this.ship = 'building'; try { const { buildShip } = await import('./ship'); this.queue.push(() => this.lay(buildShip, () => { this.ship = 'ready'; })); } catch (e) { console.warn('The cruise ship did not load', e); this.ship = 'far'; this.failed = 20; } }
  private async startIsle() { this.isle = 'building'; try { const [{ buildHalcyon }, { Halcyon: H }] = await Promise.all([import('./halbuild'), import('./halcyon')]), g = this.g, me = this; this.queue.push(function* () { yield* buildHalcyon(g); const h = new H(g); yield* h.rides.prepare(); yield* h.waters.prepare(); yield* h.court.prepare(); yield* h.parade.prepare(); me.halcyon = h; me.isle = 'ready'; g.solidify('hal'); }); } catch (e) { console.warn('Halcyon Isle did not load', e); this.isle = 'far'; this.failed = 20; } }
  private async startVey() { this.vey = 'building'; try { const [{ buildVeyra }, { Veyra: V }] = await Promise.all([import('../veyra/build'), import('../veyra/veyra')]), g = this.g, me = this; this.queue.push(function* () { yield* buildVeyra(g); const v = new V(g); yield* v.rides.prepare(); me.veyra = v; me.vey = 'ready'; g.solidify('vey'); }); } catch (e) { console.warn('Veyra Island did not load', e); this.vey = 'far'; this.failed = 20; } }
  private async finish(what: 'ship' | 'isle' | 'vey') { if (this[what] === 'far') await (what === 'ship' ? this.startShip() : what === 'isle' ? this.startIsle() : this.startVey()); for (let i = 0; i < 1500 && this[what] !== 'ready'; i++) { if (this[what] === 'far') return false; this.step(24); await new Promise((r) => setTimeout(r)); } return this[what] === 'ready'; }
  /** Finishes building straight away, behind a fade. */
  ensureShip() { return this.finish('ship'); } ensureIsle() { return this.finish('isle'); } ensureVey() { return this.finish('vey'); }
  get onVey() { const f = this.g.focus; return this.vey === 'ready' && Math.hypot(f.x - VEY.x, f.z - VEY.z) < 800; }
  /** Speed of the ride the player is on, for the picture. */ get speed() { return this.halcyon?.rides.speed || this.veyra?.rides.speed || 0; }
  /** The ferry to Veyra Island. */
  async cross(fare: number) { const g = this.g, p = VEY_SPOTS[0]; if (this.busy()) return; if (!g.state.spend(fare)) return g.toast('Not enough money', 'bad'); if (this.vey !== 'ready') { g.toast('Casting off', 'info'); if (!(await this.ensureVey())) { g.state.earn(fare); return g.toast('The sea is too rough. Try again soon.', 'bad'); } } void g.hud.fade('', VEY.name, 'Mount Serac, Hollen, Pearl Sands and Obsidian Cove', () => { g.player.teleport({ x: VEY.x + p.x, y: g.groundAt(VEY.x + p.x, VEY.z + p.z) + 0.1, z: VEY.z + p.z }, p.yaw); g.camera.yaw = p.yaw; g.camera.cut(); }, 1200); }
  get here() { const f = this.g.focus; return this.isle === 'ready' && Math.hypot(f.x - HAL.x, f.z - HAL.z) < 620; }
  private busy() { const g = this.g; if (g.police.wanted.stars) g.toast('Lose the police first', 'bad'); else if (g.story.run) g.toast('Finish your mission first', 'bad'); else return false; return true; }
  /** Crosses to the island, by ferry or on the ship. */
  async sail(fare: number) { const g = this.g; if (this.busy()) return; if (!g.state.spend(fare)) return g.toast('Not enough money', 'bad'); if (this.isle !== 'ready') { g.toast('Casting off', 'info'); if (!(await this.ensureIsle())) { g.state.earn(fare); return g.toast('The sea is too rough. Try again soon.', 'bad'); } } if (!fare) g.audio.shipHorn(); void g.hud.fade('', HAL.name, 'Comet Fair, Blue Canyon, Emberwood Vale and Tideglass Harbour', () => { if (g.player.vehicle) g.toggleVehicle(); const p = HAL_PLACES[0]; g.player.teleport({ x: p.x, y: g.groundAt(p.x, p.z, 4) + 0.1, z: p.z + 3 }, 0); g.camera.yaw = 0; g.camera.cut(); g.sky.hour = (g.sky.hour + 0.4) % 24; }, 900); }
  async visit() { const g = this.g; if (this.busy()) return; if (!(await this.ensureShip())) return g.toast('The gangway is closed. Try again soon.', 'bad'); this.voyage.menu(); }
  option() { const g = this.g; if (g.inside) return null; { const o = this.lands.option(); if (o) return o; } if (this.onVey) return this.veyra!.option(); if (this.here) { const o = this.halcyon!.option(); if (o) return o; } if (this.ship !== 'ready') return null; const o = this.voyage.option(); if (o) return o; if (g.player.vehicle) return null; const q = this.crew.live.length ? this.crew.nearest(2) : null; return q?.e.line ? { text: `Talk to the ${q.e.name!.replace(/^(Captain) .*/, '$1').toLowerCase()}`, run: () => { q.c.act('talk', 1); g.toast(`${q.e.name}: ${q.e.line}`, 'info'); } } : null; }
  update(dt: number) {
    const g = this.g, f = g.focus; this.failed -= dt; if (g.started && this.failed <= 0 && !g.inside) { if (this.ship === 'far' && Math.hypot(f.x - SHIP.x, f.z - SHIP.z) < 900) void this.startShip(); if (this.isle === 'far' && Math.hypot(f.x - HAL.x, f.z - HAL.z) < 900) void this.startIsle(); if (this.vey === 'far' && Math.hypot(f.x - VEY.x, f.z - VEY.z) < 1500) void this.startVey(); } if (this.work || this.queue.length) this.step(this.lands.urgent || (this.isle === 'building' && Math.hypot(f.x - HAL.x, f.z - HAL.z) < 500) ? 7 : 2.5); this.lands.update(dt);
    if (this.ship === 'ready' && this.voyage.near(40)) this.crew.update(dt); else if (this.crew.live.length) this.crew.clear(); if (this.halcyon) { if (this.here) { this.halcyon.update(dt); this.was = true; } else if (this.was) { this.was = false; this.halcyon.hide(); } }
    if (this.veyra) { if (this.onVey) { this.veyra.update(dt); this.wasV = true; } else if (this.wasV) { this.wasV = false; this.veyra.hide(); } }
  } private wasV = false; private was = false;
}
