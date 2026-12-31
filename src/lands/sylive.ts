import type { Game } from '../game/game';
import { Crowd, type Extra } from '../resort/crowd';
import { inSeason } from '../world/sky';
import { buildSylvara } from './sylbuild';
import { ALL_SEEN, BEASTS, HERDS, SIGHTING, type BeastDef } from './beasts';
import { HOLLOW, LODGE, STEPS, SYL, pond, pondAt, PONDS, sylHeight, woods } from './sylvara';
import type { Living } from './visit';
import { Wild } from './wild';

const P = (x: number, z: number, yaw: number, skin: string, o: Partial<Extra> = {}): Extra => ({ x: SYL.x + x, y: sylHeight(x, z), z: SYL.z + z, yaw, skin, ...o });
export const LOCALS: Extra[] = [
  P(66, 78, 0.4, 'women/Sport', { v: 1, name: 'Ranger Imara', line: 'Walk slowly and the animals will stay. Crouch and they may not notice you at all.', talk: true }), P(74, 80, -0.6, 'men/Denim', { v: 2, name: 'Ranger Tomas', line: 'Seventeen kinds of animal live here. We pay for every first sighting.' }), P(80, 70, 2, 'men/Elder', { v: 1, talk: true }), P(81.4, 71, -1.4, 'women/Smart', { v: 2, talk: true }),
  P(-8, 2, -2.4, 'women/Cardigan', { v: 2, name: 'Gardener', line: 'The cherry trees bloom in spring, turn green in summer and burn orange in autumn.' }), P(-46, 3, 2.2, 'women/Sundress', { v: 1, talk: true }), P(-47, 4.4, 1, 'men/Polo', { v: 3, talk: true }), P(-139, -101, -2.5, 'men/Sport', { v: 1, name: 'Hiker', line: 'Swim up to the falls. The cold water is worth it.' }), P(228, -46, 1.2, 'men/Cardigan', { v: 1, name: 'Shepherd', line: 'Twenty-three sheep, or twenty-two. They never stand still for the counting.' }), P(384, 60, -1.2, 'women/Smart', { v: 3, name: 'Harbour master', line: 'The lodge is at the end of the road. Every trail starts there.' }), P(-234, 50, -1, 'women/Denim', { v: 3, name: 'Panda keeper', line: 'They eat twelve hours a day. I am a little jealous.' }),
];
/** True where animals will not walk: deep water, the sea, steep rock and the lodge. */
export const barred = (x: number, z: number) => { const h = sylHeight(x, z); return h < 2.4 || Math.hypot(x - LODGE.x, z - LODGE.z) < 33 || PONDS.some((p) => pondAt(p, x, z) < (p.id === 'hole' ? 0.86 : 1.06)) || Math.hypot(x - HOLLOW.x, z - HOLLOW.z) < 58; };
/** Runs Sylvara while the player is there: herds, rangers, mist, petals and fireflies. */
class Sylvara implements Living {
  crowd: Crowd; private mist = 0; private petal = 0; private mote = 0;
  constructor(private g: Game, public wild: Wild) { this.crowd = new Crowd(g, 50); this.crowd.list = LOCALS; wild.met = (d) => this.met(d); }
  private get seen() { return this.g.state.d.fun.filter((k) => k.startsWith('syl:')); }
  private met(d: BeastDef) { const g = this.g, id = 'syl:' + d.id, l = g.state.d.fun; if (l.includes(id)) return; l.push(id); const n = this.seen.length, all = Object.keys(BEASTS).length; g.state.earn(SIGHTING); g.toast(`${d.name} seen, ${n} of ${all}. ${d.note} +$${SIGHTING}`, 'good'); if (n === all) { g.state.earn(ALL_SEEN); g.toast(`Every animal on Sylvara seen. The rangers thank you with $${ALL_SEEN.toLocaleString('en-US')}.`, 'good'); } void g.save(); }
  option() { const g = this.g; if (g.player.vehicle) return null; const q = this.crowd.nearest(2); return q?.e.line ? { text: `Talk to ${q.e.name!.startsWith('Ranger') ? q.e.name! : 'the ' + q.e.name!.toLowerCase()}`, run: () => { q.c.act('talk', 1); g.toast(`${q.e.name}: ${q.e.line}`, 'info'); } } : null; }
  update(dt: number) {
    const g = this.g, e = g.camera.eye, x = e.x - SYL.x, z = e.z - SYL.z, fx = HOLLOW.x + Math.sin(HOLLOW.fall) * 27, fz = HOLLOW.z + Math.cos(HOLLOW.fall) * 27, d = Math.hypot(x - fx, z - fz), E = pond('emerald'); this.crowd.update(dt); this.wild.update(dt);
    this.mist -= dt; if (this.mist <= 0 && d < 170) { this.mist = 0.16; g.fx.mist({ x: SYL.x + fx, y: E.y + 0.4, z: SYL.z + fz }, 8, 1); g.fx.splash({ x: SYL.x + fx + (Math.random() - 0.5) * 11, y: E.y + 0.1, z: SYL.z + fz + (Math.random() - 0.5) * 5 }, 9); const s = STEPS[Math.floor(Math.random() * 3)]; if (Math.hypot(x - s.x, z - s.z) < 60) g.fx.splash({ x: SYL.x + s.x + Math.sin(s.yaw) * 1.4, y: s.foot + 0.1, z: SYL.z + s.z + Math.cos(s.yaw) * 1.4 }, 5); }
    let near = 1 - d / 130; for (const s of STEPS) near = Math.max(near, 0.55 - Math.hypot(x - s.x, z - s.z) / 60); g.audio.falls(Math.max(0, near));
    const p = pond('petal'), bloom = inSeason(g.sky.season, 0) * (g.sky.wet > 0.3 ? 1.6 : 1); this.petal -= dt; if (this.petal <= 0 && bloom > 0.2 && Math.hypot(x - p.x, z - p.z) < 75 && e.y < 40) { this.petal = 0.22 / bloom; g.fx.petals({ x: e.x, y: e.y + 2.5, z: e.z }, 2); } this.mote -= dt; if (this.mote <= 0 && woods(x, z) > 0.4 && e.y < 60 && g.sky.wet < 0.3) { this.mote = g.sky.night > 0.5 ? 0.14 : 0.4; g.fx.glows({ x: e.x, y: e.y, z: e.z }, 1); }
  }
  hide() { this.crowd.clear(); this.wild.hide(); this.g.audio.falls(0); }
}
export async function open(g: Game): Promise<() => Generator<null, Living>> { const wild = new Wild(g, SYL.x, SYL.z, HERDS, (x, z) => barred(x - SYL.x, z - SYL.z)); await wild.load(); return function* () { yield* buildSylvara(g); yield* wild.populate(); return new Sylvara(g, wild); }; }
