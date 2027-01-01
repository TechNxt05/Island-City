import type { IsleId } from '../world/trip';
import type { Markers } from '../gfx/markers';
import type { Game } from '../game/game';
import type { Land } from './ways';
import { LANDS, LAND_PLACES, landById } from './lands';

/** What an island does while somebody is on it. */
export interface Living { update(dt: number): void; hide(): void; option(): { text: string; run: () => void } | null; /** Lights on the ground that show the way. */ marks?(m: Markers): void }
type State = 'far' | 'building' | 'ready';
export const FERRY = 30;
/** Loads the far islands when you come near, runs the one you are on, and takes you there and back. */
export class Lands {
  private st = new Map<string, { state: State; live: Living | null; was: boolean; failed: number }>(LANDS.map((l) => [l.id, { state: 'far', live: null, was: false, failed: 0 }]));
  constructor(private g: Game, private queue: (f: () => Generator<null>) => void, private hurry: () => void) {}
  state(id: string) { return this.st.get(id)!.state; } live(id: string) { return this.st.get(id)!.live; }
  private async start(l: Land) { const q = this.st.get(l.id)!, g = this.g; q.state = 'building'; try { const { open } = await load(l.id), make = await open(g); this.queue(function* () { const live = yield* make(); q.live = live; q.state = 'ready'; g.solidify(l.id, { x: l.x, z: l.z }); return; }); } catch (e) { console.warn(`${l.name} did not load`, e); q.state = 'far'; q.failed = 20; } }
  /** Finishes building straight away, behind a fade. */
  async ensure(id: string) { const l = landById(id), q = this.st.get(id)!; if (q.state === 'far') await this.start(l); for (let i = 0; i < 1800 && q.state !== 'ready'; i++) { if (q.state === ('far' as State)) return false; this.hurry(); await new Promise((r) => setTimeout(r)); } return q.state === 'ready'; }
  get now(): Land | null { const f = this.g.focus; return LANDS.find((l) => this.state(l.id) === 'ready' && Math.hypot(f.x - l.x, f.z - l.z) < l.half + 250) ?? null; }
  /** An island being built very close by. */ get urgent() { const f = this.g.focus; return LANDS.some((l) => this.state(l.id) === 'building' && Math.hypot(f.x - l.x, f.z - l.z) < l.half + 60); }
  private put(l: Land, id: string, title: string, about: string, ms: number) { const g = this.g, p = l.spots.find((s) => s.id === id)!; void g.hud.fade('', title, about, () => { if (g.player.vehicle) g.toggleVehicle(); g.player.teleport({ x: l.x + p.x, y: g.groundAt(l.x + p.x, l.z + p.z) + 0.1, z: l.z + p.z }, p.yaw); g.camera.yaw = p.yaw; g.camera.cut(); }, ms); }
  async cross(id: string) { const g = this.g, l = landById(id); if (g.police.wanted.stars) return g.toast('Lose the police first', 'bad'); if (g.story.run) return g.toast('Finish your mission first', 'bad'); if (!g.state.spend(FERRY)) return g.toast('Not enough money', 'bad'); if (this.state(id) !== 'ready') { g.toast('Casting off', 'info'); if (!(await this.ensure(id))) { g.state.earn(FERRY); return g.toast('The sea is too rough. Try again soon.', 'bad'); } } this.put(l, 'dock', l.name, l.about, 1200); }
  /** What can be done at one of the marked places. */
  here(id: string) { const [land, spot] = id.split(':'), l = landById(land), p = l?.spots.find((s) => s.id === spot); return !p || this.state(land) !== 'ready' ? null : { text: p.name, run: () => this.menu(l, p.id) }; }
  menu(l: Land, at?: string) { const g = this.g, p = l.spots.find((s) => s.id === at); g.menus.choose(p?.name ?? l.name, [...l.spots.filter((q) => q.id !== at).map((q) => ({ name: q.name, note: q.about, run: () => this.put(l, q.id, q.name, q.about, 400) })), ...g.travel.tickets('ferry', l.id as IsleId), ...g.travel.tickets('seaplane', l.id as IsleId), g.travel.shuttle(l.id as IsleId, true)]); }
  marks(m: Markers) { const l = this.now; if (l) this.live(l.id)!.marks?.(m); }
  option() { const l = this.now; return l ? this.live(l.id)!.option() : null; }
  update(dt: number) {
    const g = this.g, f = g.focus, here = this.now; for (const l of LANDS) { const q = this.st.get(l.id)!; q.failed -= dt; if (g.started && !g.inside && q.state === 'far' && q.failed <= 0 && Math.hypot(f.x - l.x, f.z - l.z) < l.half + 700) void this.start(l); if (!q.live) continue; if (here === l) { q.live.update(dt); q.was = true; } else if (q.was) { q.was = false; q.live.hide(); } }
  }
}
type Open = (g: Game) => Promise<() => Generator<null, Living>>;
const load = (id: string): Promise<{ open: Open }> => (id === 'syl' ? import('./sylive') : id === 'mir' ? import('./mirlive') : id === 'qad' ? import('./qadlive') : id === 'mer' ? import('./merlive') : import('./lanlive'));
export { LAND_PLACES };
