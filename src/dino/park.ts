import type { Game } from '../game/game';
import type { InstancedMesh } from '../gfx/babylon';
import type { Isle } from './isle';
import type { Dino, Dinos } from './dinos';
import type { Spot } from '../game/missions';
import { BREAKERS, DINO_PLACES, EGGS } from './layout';
import { DINOS, photoValue, type Kind } from './brain';
import { dist2, wrapAngle } from '../core/math';

export const FERRY = 40, EGG_PAY = 350;
/** Paid activities on the island. */
export class Park {
  event: { t: number; done: Set<number> } | null = null; private eggs: InstancedMesh[] = []; private snapCd = 0; private hintT = 0;
  constructor(private g: Game, private isle: Isle) {}
  wire(d: Dinos) { d.onSleep = (q) => { this.g.story.note('sedate', q.def.id); this.g.toast(`${q.def.name} is asleep. Go close and press E to call the lab.`, 'good'); }; }
  get text() { return this.event ? `Restart the fence (${this.event.done.size}/${BREAKERS.length})` : ''; }
  get goals(): { p: Spot; r: number }[] { return this.event ? BREAKERS.filter((_, i) => !this.event!.done.has(i)).map((p) => ({ p, r: 3.5 })) : []; }
  get save() { return this.g.state.d.dino; }
  async ferry(out: boolean) {
    const g = this.g; if (g.police.wanted.stars) return g.toast('Lose the police first', 'bad'); if (!g.state.spend(FERRY)) return g.toast('Not enough money', 'bad'); g.audio.cash(); const to = out ? DINO_PLACES[0] : { x: -185, z: 752 };
    if (out && this.isle.state !== 'ready') { g.toast('Boarding the ferry', 'info'); if (!(await this.isle.ensure())) { g.state.earn(FERRY); return g.toast('The ferry is not running. Try again soon.', 'bad'); } }
    void g.hud.fade('', out ? 'Dino Island' : 'Island City', out ? 'Keep your hands inside the boat' : '', () => { if (g.player.vehicle) g.toggleVehicle(); const yaw = out ? -Math.PI / 2 : Math.PI; g.player.teleport({ x: to.x, y: g.groundAt(to.x, to.z) + 0.1, z: to.z }, yaw); g.camera.yaw = yaw; g.camera.cut(); g.sky.hour = (g.sky.hour + 0.5) % 24; }, 900);
  }
  menu() {
    const g = this.g, d = this.save, kinds = Object.keys(DINOS).length; g.menus.choose('Visitor centre', [
      { name: 'Photo safari', note: `Press B to take photos. New animals pay the most. ${d.photos.length} of ${kinds} photographed.`, run: () => { g.toast(`Photographed ${d.photos.length} of ${kinds}. Follow the tracks and keep your distance.`, 'info'); } },
      { name: 'Egg rescue', note: `Bring back eggs from the wild nests, $${EGG_PAY} each. ${d.eggs.length} of ${EGGS.length} found.`, run: () => { const left = EGGS.find((_, i) => !d.eggs.includes(i)); if (left) { g.travel.head({ name: 'Wild nest', x: left.x, z: left.z }); g.toast('Nearest nest marked on your map', 'info'); } else g.toast('Every egg is safe. Thank you!', 'good'); } },
      { name: 'Capture contract', note: 'Put an animal to sleep with the tranquilliser, then call the lab with E.', run: () => { if (g.combat.has('tranq')) g.combat.equip('tranq'); else if (g.state.spend(300)) { g.state.d.weapons.tranq = { mag: 1, ammo: 6 }; g.combat.equip('tranq'); g.toast('You rented a tranquilliser for $300', 'good'); } else g.toast('A tranquilliser costs $300 here', 'bad'); } },
      { name: 'Fence failure', note: 'The raptors are out. Restart three switch boxes in time. $1,800.', run: () => this.startFence() }, { name: 'First aid', note: 'Free for park staff and visitors.', run: () => { g.player.health = 100; g.toast('Good as new', 'good'); } },
    ]);
  }
  startFence() { const g = this.g; if (this.event || g.story.run || g.jobs.kind) return g.toast('Finish what you are doing first', 'bad'); this.event = { t: 170, done: new Set() }; for (const d of this.isle.dinos!.list) if (d.penned) { d.penned = false; d.loud = 2; } g.audio.roar(g.focus, 0.4); g.hud.big('Fence failure', 3, 'Restart the three red switch boxes at the raptor pen'); }
  /** Puts the raptors back and ends the event. */
  private endFence(won: boolean) { const g = this.g; this.event = null; for (const d of this.isle.dinos!.list) if (d.group === 6) { d.penned = true; this.isle.dinos!.reset(d); } if (won) { g.state.earn(1800); g.hud.big('Fence restored', 3, '$1,800'); g.audio.win(); g.save(); } else { g.toast('The pen team took over', 'bad'); g.audio.lose(); } }
  away() { if (this.event && this.isle.dinos) this.endFence(false); for (const e of this.eggs) e?.setEnabled(false); }
  /** Photographs whatever is best framed. */
  photo() {
    const g = this.g; if (this.snapCd > 0 || !this.isle.near) return; this.snapCd = 1; g.audio.shutter(); g.hud.shutter(); const c = g.camera, e = c.eye; let best: Dino | null = null, bv = 0; for (const d of this.isle.dinos!.list) { if (d.gone > 0 || d.mode === 'down') continue; const dist = dist2(d.x, d.z, e.x, e.z), off = Math.abs(wrapAngle(Math.atan2(d.x - e.x, d.z - e.z) - c.yaw)), v = photoValue(d.def, dist, off, !this.save.photos.includes(d.def.id)); if (v > bv && g.phys.ray(e, { x: d.x - e.x, y: d.y + d.def.tall * 0.8 - e.y, z: d.z - e.z }, 0.97) == null) { bv = v; best = d; } }
    if (!best) return g.toast('Nothing worth keeping in that one', 'info'); const id = best.def.id, fresh = !this.save.photos.includes(id); if (fresh) this.save.photos.push(id); g.state.earn(bv); g.toast(`${best.def.name}, $${bv}`, 'good'); g.story.note('photo', id); if (fresh && this.save.photos.length === Object.keys(DINOS).length) { g.state.earn(4000); g.hud.big('Field guide complete', 4, 'Bonus $4,000'); g.audio.win(); } g.save();
  }
  /** What E does out in the field. */
  option(): { text: string; run: () => void } | null {
    const g = this.g, f = g.focus; if (!this.isle.near || g.player.vehicle) return null; const d = this.isle.dinos!.nearest(f.x, f.z, 4.5, (q) => q.mode === 'sleep'); if (!d) return null;
    return { text: `Send the ${d.def.name} to the lab ($${d.def.capture})`, run: () => { d.gone = 90; g.state.earn(d.def.capture); this.save.caught[d.def.id] = (this.save.caught[d.def.id] ?? 0) + 1; g.audio.cash(); g.hud.big('Captured', 2.5, `${d.def.name} · $${d.def.capture}`); g.save(); } };
  }
  update(dt: number) {
    const g = this.g, f = g.focus; this.snapCd -= dt; if (g.input.hit('photo')) this.photo();
    EGGS.forEach((e, i) => {
      const got = this.save.eggs.includes(i), near = !got && dist2(e.x, e.z, f.x, f.z) < 140; let m = this.eggs[i]; if (!m) { if (!near) return; m = this.eggs[i] = g.bank.instance('egg', (q) => { q.ball(0, 0.34, 0, 0.26, 0.36, 0.26, [232, 214, 178]); for (let k = 0; k < 9; k++) { const a = k * 0.698; q.box(Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55, 0.3, 0.08, 0.08, [116, 88, 56], { yaw: a + 1.3 }); } }); m.position.set(e.x, (e.y ?? g.groundAt(e.x, e.z)) - (e.y != null ? 1.6 : 0), e.z); m.scaling.setAll(1.4); } m.setEnabled(near);
      if (near && dist2(e.x, e.z, f.x, f.z) < (g.player.vehicle ? 7 : 2) && (e.y == null ? !g.player.vehicle || g.player.vehicle.kind === 'car' : Math.abs(f.y - e.y) < 8)) { this.save.eggs.push(i); m.setEnabled(false); g.state.earn(EGG_PAY); g.audio.check(); g.story.note('egg', String(i)); this.isle.dinos!.noise(f.x, f.z, 60); if (this.save.eggs.length === EGGS.length) { g.state.earn(3000); g.hud.big('Every egg rescued', 4, 'Bonus $3,000'); g.audio.win(); } else g.toast(`Egg ${this.save.eggs.length} of ${EGGS.length}, $${EGG_PAY}`, 'good'); g.save(); }
    });
    const ev = this.event; if (ev) { ev.t -= dt; for (const d of this.isle.dinos!.list) if (d.group === 6 && d.mode === 'graze') d.loud = 1; BREAKERS.forEach((b, i) => { if (!ev.done.has(i) && dist2(b.x, b.z, f.x, f.z) < 3.2 && !g.player.vehicle) { ev.done.add(i); g.audio.check(); g.fx.sparks({ x: b.x, y: f.y + 1.2, z: b.z }, 20); } }); if (ev.done.size === BREAKERS.length) this.endFence(true); else if (ev.t <= 0 || g.player.dead) this.endFence(false); }
    this.hintT -= dt; if (this.hintT <= 0 && this.isle.here && !g.state.d.seenHelp.includes('dino')) { this.hintT = 60; g.state.d.seenHelp.push('dino'); g.toast('Press B to photograph animals. Crouch with Z to stay hidden.', 'info'); }
  }
  static kinds = Object.keys(DINOS) as Kind[];
}
