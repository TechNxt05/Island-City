import type { Game } from './game';
import type { InstancedMesh } from '../gfx/babylon';
import type { Geo } from '../gfx/geo';
import { CABLE, TOWER, TOWER_FLOORS, VIEWS, placeById, type View } from '../world/layout';
import { cableAt } from '../world/alps';
import { heightAt } from '../world/terrain';
import { clamp, damp, dist2, lerp, smooth } from '../core/math';

/** Where the sun stands at an hour, as a heading to look along. */
export const sunYaw = (h: number) => { const a = ((h - 6) / 12) * Math.PI; return Math.atan2(Math.cos(a), 0.45); };
const RIDE = 34, IDLE = 60, DWELL = 9, SHOW = 26;
const cabin = (g: Geo) => { const R: [number, number, number] = [206, 48, 52], W: [number, number, number] = [244, 240, 230], D: [number, number, number] = [60, 62, 70]; g.box(0, -4.25, 0, 1.25, 0.12, 1.6, D); g.box(0, -3.75, 0, 1.25, 0.42, 1.6, R); g.box(0, -1.95, 0, 1.3, 0.12, 1.65, W); for (const x of [-1.2, 1.2]) for (const z of [-1.55, 0, 1.55]) g.box(x, -2.7, z, 0.05, 0.72, 0.05, W); g.box(0, -0.95, 0, 0.07, 0.95, 0.07, D); g.box(0, 0.05, 0, 0.12, 0.14, 0.7, D); };
/** Viewpoints with sunrise and sunset, the cable car, and slow motion for big jumps. */
export class Scenic {
  private show: { v: View; from: number; to: number; t: number; yaw: number; sun: boolean } | null = null; private cabins: InstancedMesh[] = []; private u = 0; private t = 0; private dir = 1; private riding: number | null = null; private tap = false; private hold = 0; private rest = 0; private slow = 1;
  constructor(private g: Game) { addEventListener('pointerdown', () => { this.tap = true; }); }
  get active() { return !!this.show; }
  view(id: string) { return VIEWS.find((v) => v.id === id); }
  menu(v: View) {
    const g = this.g, sun = (name: string, note: string, from: number, to: number) => ({ name, note, run: () => this.watch(v, from, to) }), fair = 'Skips ahead to the best light.';
    g.menus.choose(v.name, [...(v.when !== 'set' ? [sun('Watch the sunrise', fair, 5.5, 7.5)] : []), ...(v.when !== 'rise' ? [sun('Watch the sunset', fair, 17.1, 19.3)] : []), { name: 'Enjoy the view', note: v.about, run: () => this.watch(v, null, null) }, ...(v.id === 'viewalba' ? [{ name: 'Take the cable car down', note: 'Back to the lake.', run: () => this.board(1) }] : [])]);
  }
  private watch(v: View, from: number | null, to: number | null) {
    const g = this.g; if (g.police.wanted.stars) return g.toast('Lose the police first', 'bad'); if (g.story.run || g.life.busy) return g.toast('Finish what you are doing first', 'bad'); const go = () => { const h = g.sky.hour; if (from != null) { g.life.pass((from - h + 24) % 24); g.sky.weather = 'clear'; g.sky.wet = 0; g.holdWeather(240); } this.show = { v, from: from ?? h, to: to ?? h, t: 0, yaw: from != null && !v.face ? sunYaw((from + to!) / 2) : v.yaw, sun: from != null }; this.tap = false; g.hud.cinema(true); };
    if (from != null) void g.hud.fade('', v.name, from < 12 ? 'Sunrise' : 'Sunset', go, 700); else go();
  }
  private stop() { const s = this.show; this.show = null; this.g.hud.cinema(false); this.g.camera.shot = null; this.g.camera.yaw = s?.yaw ?? 0; this.g.camera.cut(); this.g.player.stamina = 1; this.g.player.health = Math.min(100, this.g.player.health + 20); }
  /** The tower's lift. `at` is where you are: 0 the garden, then the decks. */
  tower(at: number) { const g = this.g; if (g.police.wanted.stars) return g.toast('Lose the police first', 'bad'); const names = ['Garden', 'First deck', 'Second deck', 'Top deck'], notes = ['The pool and the fountains.', 'A cafe among the ironwork.', 'High above the rooftops.', '107 metres up. The place for a sunset.']; g.menus.choose('Aurora Tower', names.map((name, i) => ({ name, note: notes[i], i })).filter((q) => q.i !== at).map((q) => ({ name: q.name, note: q.note, run: () => void g.hud.fade('', q.name, '', () => { const p = placeById('tower'), h = q.i ? TOWER.y + TOWER_FLOORS[q.i - 1] : 0; g.goOut(q.i ? { x: TOWER.x, y: h + 0.06, z: TOWER.z + 2.9 } : { x: p.x, y: g.groundAt(p.x, p.z) + 0.1, z: p.z }, 0); }, 500) }))); }
  /** What E does on the decks: the lift by its doors, and the view from the rail. */
  option(): { text: string; run: () => void } | null {
    const g = this.g, p = g.player.pos, x = Math.abs(p.x - TOWER.x), z = Math.abs(p.z - TOWER.z); if (x > 14 || z > 14 || g.player.vehicle) return null; const i = TOWER_FLOORS.findIndex((h) => Math.abs(p.y - TOWER.y - h) < 1.5); if (i < 0) return null;
    if (x < 1.4 && z < 3.3) return { text: 'Take the lift', run: () => this.tower(i + 1) }; if (i === 2) return { text: 'Enjoy the view', run: () => this.menu(this.view('viewtower')!) }; return null;
  }
  /** The cable car, from the lake (0) or the top (1). */
  board(end: 0 | 1) { const g = this.g; if (g.player.vehicle || g.police.wanted.stars) return g.toast(g.player.vehicle ? 'Get out of your vehicle first' : 'Lose the police first', 'bad'); g.combat.holster(); void g.hud.fade('', end ? 'Down to the lake' : 'Up to Mount Alba', '', () => { this.u = end; this.t = 0; this.dir = end ? -1 : 1; this.riding = 0; g.player.carried = true; const f = cableAt(this.dir > 0 ? 1 : 0); g.camera.yaw = Math.atan2(f.x - g.player.pos.x, f.z - g.player.pos.z) + (end ? 0 : 0.5); }, 400); }
  /** Runs while a view is being watched; everything else waits. */
  update(dt: number): boolean {
    const g = this.g, q = this.show; if (!q) { this.tap = false; return false; } q.t += dt; const k = clamp(q.t / SHOW, 0, 1), i = g.input; if (q.sun) g.sky.hour = lerp(q.from, q.to, k);
    const pan = Math.sin((k - 0.5) * 2.2) * (q.sun ? 0.2 : 0.75), a = q.yaw + pan, y = q.v.y ?? heightAt(q.v.x, q.v.z), e = { x: q.v.x - Math.sin(a) * 3.2, y: y + 2.6 + smooth(0, 1, k) * q.v.rise, z: q.v.z - Math.cos(a) * 3.2 }; g.camera.shot = { eye: e, at: { x: e.x + Math.sin(a) * 100, y: e.y + q.v.tilt * 100, z: e.z + Math.cos(a) * 100 }, fov: lerp(0.86, 0.74, k) };
    if (q.t > SHOW || (q.t > 0.8 && (this.tap || i.hit('interact') || i.hit('jump') || i.hit('attack') || i.hit('enter'))) || g.player.dead) this.stop(); this.tap = false; return true;
  }
  /** Moves the two cabins, with the player in one of them when riding. */
  cable(dt: number) {
    const g = this.g, f = g.focus, near = !g.inside && dist2(f.x, f.z, CABLE.base.x, CABLE.base.z) < 700; if (near && !this.cabins.length) this.cabins = [0, 1].map(() => g.bank.instance('cabin', cabin)); for (const c of this.cabins) if (c.isEnabled() !== near) c.setEnabled(near); if (!near) return;
    if (this.riding != null && !g.player.carried) this.riding = null; const T = this.riding != null ? RIDE : IDLE; this.t += dt; if (this.riding != null) this.riding += dt; const wait = this.riding != null ? 1.5 : DWELL, p = clamp((this.t - wait) / T, 0, 1), e = smooth(0, 1, p) * 0.6 + p * 0.4; this.u = this.dir > 0 ? e : 1 - e; const yaw = Math.atan2(CABLE.top.x - CABLE.base.x, CABLE.top.z - CABLE.base.z);
    this.cabins.forEach((c, i) => { const q = cableAt(i ? 1 - this.u : this.u, i ? 1.8 : -1.8); c.position.set(q.x, q.y, q.z); c.rotationQuaternion = null; c.rotation.y = yaw; c.rotation.z = Math.sin(g.time * 0.9 + i * 2) * 0.012 * Math.sin(Math.PI * this.u); });
    if (this.riding != null) { const q = cableAt(this.u, -1.8), pl = g.player; pl.ride({ x: q.x, y: q.y - 4.13, z: q.z }, yaw + (this.dir > 0 ? 0 : Math.PI)); pl.char.play('idle'); if (p >= 1) { const end = this.dir > 0 ? 'viewalba' : 'cable', to = end === 'cable' ? { x: CABLE.stop.x, z: CABLE.stop.z } : this.view('viewalba')!; this.riding = null; this.dir = -this.dir; this.t = 0; pl.teleport({ x: to.x, y: g.groundAt(to.x, to.z) + 0.1, z: to.z }, yaw + Math.PI); g.camera.cut(); g.toast(end === 'cable' ? 'Mirror Lake' : 'Alba Lookout. Try the view at sunset.', 'info'); return; } }
    else if (p >= 1) { this.dir = -this.dir; this.t = 0; }
  }
  /** How fast time runs: a big jump by car slows for a moment, then snaps back. */
  ramp(raw: number): number {
    const g = this.g, v = g.player.vehicle, free = g.settings.action && !g.settings.steady && g.started && !g.races.active && !g.story.run && !g.inside && !g.police.wanted.stars; this.rest -= raw;
    if (free && v && v.kind === 'car' && !v.dead && v.phys.grounded === 0 && Math.abs(v.speed) > 17 && v.pos.y - g.groundAt(v.pos.x, v.pos.z, v.pos.y) > 1.7 && this.rest <= 0) { this.hold = 0.85; this.rest = 14; }
    const was = this.hold; this.hold = Math.max(0, this.hold - raw); if (was > 0 && (this.hold === 0 || !v || v.phys.grounded > 1)) { this.hold = 0; g.camera.punch(0.16); } const want = this.hold > 0 ? 0.32 : 1; this.slow += (want - this.slow) * damp(want < 1 ? 14 : 22, raw); if (want === 1 && this.slow > 0.985) this.slow = 1; return this.slow;
  }
  reset() { if (this.show) this.stop(); this.riding = null; }
}
