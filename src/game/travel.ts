import type { Game } from './game';
import type { Option } from './interact';
import { ISLES, counter, isleById, isleOf, lengthOf, type By, type IsleId } from '../world/trip';
import { heightAt } from '../world/terrain';
import { spoken } from '../ui/gps';
import { stopAt, type Aim } from './goto';
import { cash } from '../ui/hud';

export const FLIGHT = 60;
export interface Stop { name: string; x: number; z: number; id?: string }
/** Where the player has chosen to go, how, and the crossings between the islands. */
export class Travel {
  /** The place on the way now, and those still to come on a tour. */ to: Stop | null = null; next: Stop[] = []; private tour = ''; private going = false;
  constructor(private g: Game) {}
  /** Sets the way to a place. */
  head(s: Stop | null, by?: By) { const m = this.g.map; this.to = s; this.next = []; this.tour = ''; if (by) m.by = by; m.setWay(s ? { x: s.x, z: s.z } : null); m.update(1, null); }
  /** Follows a shortcut, through all its stops if it is a tour. */
  aim(a: Aim) { const [first, ...rest] = a.stops.map(stopAt); this.head(first); this.next = rest; this.tour = rest.length ? a.name : ''; }
  by(b: By) { const m = this.g.map; m.by = b; m.update(1, null); }
  arrived() { const g = this.g, at = this.to, n = this.next.shift(); if (n) { g.toast(`${at?.name}. Have a look around. Next stop: ${n.name}`, 'good'); this.to = n; g.map.setWay({ x: n.x, z: n.z }); return; } g.map.setWay(null); g.toast(this.tour ? `${this.tour} complete` : `You are here${at?.name && at.name !== 'Marked spot' ? `: ${at.name}` : ''}`, 'good'); this.to = null; this.tour = ''; }
  /** True when the place lies over the sea and there is a choice of how to cross. */
  get crossing() { const g = this.g, f = g.focus, v = g.player.vehicle?.kind, t = g.map.way; if (!t || (v && v !== 'car')) return false; const a = isleOf(f.x, f.z), b = isleOf(t.x, t.z); return !!a && !!b && a !== b; }
  /** The journey in plain steps. */
  steps(): string[] {
    const g = this.g, p = g.map.plan, t = this.to; if (!p || !g.map.way) return []; const name = t?.name ?? 'the marked spot', far = (i: number) => spoken(lengthOf(i ? p.legs[i].pts : g.map.route), g.settings.metric), car = !!g.player.vehicle?.def.handling, own = g.player.vehicle && !car, n = p.legs.length, f = g.focus, A = isleOf(f.x, f.z);
    if (n === 1) return [`${own ? (p.legs[0].how === 'air' ? 'Fly' : 'Sail') : p.legs[0].how === 'sea' ? 'Swim' : car ? 'Drive' : 'Follow the orange line'} to ${name}, ${far(0)}`]; if (own) return [`Sail to the pier, ${far(0)}`, `Walk to ${name}, ${far(1)}`];
    const out = [`${car ? 'Drive' : 'Go'} to the ${p.board?.by === 'flight' && A?.id === 'main' ? 'airfield' : g.map.by === 'fly' && !p.board ? 'helicopter' : 'pier'}, ${far(0)}`]; if (!p.board) out.push(p.then); else { let q = A!; p.legs.slice(1).filter((l) => l.how !== 'land').forEach((_, i, l) => { const to = i === l.length - 1 && t ? isleOf(t.x, t.z)! : ISLES[0]; out.push(`${p.board!.by === 'ferry' ? 'Ferry' : q.id === 'main' ? 'Flight' : 'Seaplane'} to ${to.name}, ${cash(this.fare(q.id, to.id, p.board!.by))}`); q = to; }); } if (p.legs[n - 1].how === 'land') out.push(`Walk to ${name}, ${far(n - 1)}`); return out;
  }
  /** One line for the corner of the screen. */
  get hint(): { title: string; line: string } | null { const g = this.g; if (g.sea.on) return null; const p = g.map.plan; if (!g.map.way || !p) return null; const s = this.steps(); return s.length ? { title: this.to?.name ?? 'Marked spot', line: s[0] + (p.then && s.length > 1 ? `. Then: ${p.then.charAt(0).toLowerCase() + p.then.slice(1)}` : '') } : null; }
  fare(a: IsleId, b: IsleId, by: 'ferry' | 'flight') { return by === 'flight' ? FLIGHT : isleById(a === 'main' ? b : a).fare; }
  /** The boat or plane to board, for somebody who is on a trip and stands at the right counter. */
  board(place: string): Option | null {
    const g = this.g, b = g.map.plan?.board, f = g.focus, A = b && g.map.way ? isleOf(f.x, f.z) : null; if (!b || !A || place !== (b.by === 'flight' && A.id === 'main' ? 'airfield' : A.dock)) return null; const c = counter(A, b.by); if (Math.hypot(c.x - f.x, c.z - f.z) > 12) return null;
    return { text: `Board the ${b.by === 'ferry' ? 'ferry' : A.id === 'main' ? 'flight' : 'seaplane'} to ${isleById(b.to).name} (${cash(this.fare(A.id, b.to, b.by))})`, run: () => void this.go(b.to, b.by) };
  }
  /** Tickets sold at a pier or at the airfield. */
  tickets(by: 'ferry' | 'flight', from: IsleId = 'main') { return ISLES.filter((q) => (from === 'main' ? q.id !== 'main' : q.id === 'main')).map((q) => ({ name: `${by === 'ferry' ? 'Ferry' : from === 'main' ? 'Flight' : 'Seaplane'} to ${q.name}`, note: `${cash(this.fare(from, q.id, by))}. ${q.about}.`, run: () => void this.go(q.id, by) })); }
  async ready(id: IsleId): Promise<boolean> { const g = this.g; if (id === 'main') return true; if (id === 'dino') return g.isle.state === 'ready' || g.isle.ensure(); if (id === 'hal') return !!(await g.resort.ensureIsle()); if (id === 'vey') return !!(await g.resort.ensureVey()); return g.resort.lands.ensure(id); }
  /** Asks whether to make the journey or to be there at once. */
  go(id: IsleId, by: 'ferry' | 'flight', /** Walks the player aboard first. */ lead: (then: () => void) => void = (then) => then()) { const g = this.g, q = isleById(id); g.menus.choose(`${by === 'ferry' ? 'Ferry' : id === 'main' ? 'Seaplane' : 'Flight'} to ${q.name}`, [{ name: by === 'ferry' ? 'Enjoy the crossing' : 'Enjoy the flight', note: by === 'ferry' ? 'About a minute. Window seats, a snack bar and an open sun deck. You can skip the rest at any time.' : 'About a minute, low over the islands, with a window for every seat. You can skip the rest at any time.', run: () => lead(() => void this.cross(id, by, true)) }, { name: 'Skip the ride', note: `Step off at ${q.name} straight away.`, run: () => lead(() => void this.cross(id, by, false)) }]); }
  /** Crosses the sea and steps off at the pier. */
  async cross(id: IsleId, by: 'ferry' | 'flight', ride: boolean) {
    const g = this.g, f = g.focus, A = isleOf(f.x, f.z)?.id ?? 'main', q = isleById(id); if (this.going) return; if (g.police.wanted.stars) return g.toast('Lose the police first', 'bad'); if (g.story.run) return g.toast('Finish your mission first', 'bad'); const cost = this.fare(A, id, by); if (!g.state.spend(cost)) return g.toast('Not enough money', 'bad'); g.audio.cash(); this.going = true;
    try { g.toast(by === 'ferry' ? 'Casting off' : 'Taking off', 'info'); if (!(await this.ready(id))) { g.state.earn(cost); return g.toast('The sea is too rough. Try again soon.', 'bad'); } if (ride && (await g.sea.cross(id, by === 'ferry' ? 'ferry' : A === 'main' ? 'jet' : 'plane', A))) return; await g.hud.fade('', q.name, q.about, () => this.land(id), 900); } finally { this.going = false; }
  }
  land(id: IsleId) { const g = this.g, q = isleById(id), p = q.pier, yaw = Math.atan2(q.x - p.x, (id === 'main' ? -400 : q.z) - p.z); if (g.player.vehicle) g.toggleVehicle(); g.player.teleport({ x: p.x, y: Math.max(heightAt(p.x, p.z), g.groundAt(p.x, p.z, 4)) + 0.1, z: p.z }, yaw); g.camera.yaw = yaw; g.camera.cut(); g.sky.hour = (g.sky.hour + 0.4) % 24; }
}
