import { Quaternion, TransformNode, type InstancedMesh } from '../gfx/babylon';
import { hex, type Geo } from '../gfx/geo';
import type { Markers } from '../gfx/markers';
import { mixStrike, type Strike } from '../entities/rig';
import type { Character } from '../entities/character';
import { RAPIER, GROUPS } from '../physics/physics';
import { heightAt, normalAt, surfaceAt } from '../world/terrain';
import { ICE, LAKE, placeById } from '../world/layout';
import { PISTE, pisteAt } from '../world/winter';
import { clamp, damp, dist2, lerp, type V3 } from '../core/math';
import { angel, ball, blade, dress, gatePole, goggles, pole, ski, toboggan, trimmings } from './snowGear';
import { BALLS, MISS, RIM, RUN_MEDALS, RUN_PRIZE, SKIS, SLED, SNOW_GATES, grow, rim, runGrade, skate, slide, slider, type Slider } from './snowRules';
import { clock } from './races';
import type { Game } from './game';

type Mode = 'ski' | 'sled' | 'skate' | 'angel';
const P = (o: Partial<Strike> & Pick<Strike, 'hips' | 'hand' | 'foot'>): Strike => ({ lean: 0, toe: 0.05, look: [0, 0], ...o });
const POSE = {
  ski: P({ hips: [0.78, -0.08], lean: 0.34, hand: [[0.34, 0.95, 0.34], [-0.34, 0.95, 0.34]], foot: [[0.13, 0.06, 0.02], [-0.13, 0.06, 0.02]], elbow: [0.8, -0.5, -0.3] }),
  tuck: P({ hips: [0.6, -0.2], lean: 0.85, hand: [[0.13, 0.92, 0.52], [-0.13, 0.92, 0.52]], foot: [[0.14, 0.06, 0.02], [-0.14, 0.06, 0.02]], look: [0, -0.7], elbow: [0.8, -0.5, -0.2] }),
  plough: P({ hips: [0.72, -0.16], lean: 0.3, hand: [[0.44, 0.9, 0.3], [-0.44, 0.9, 0.3]], foot: [[0.3, 0.06, -0.04], [-0.3, 0.06, -0.04]], elbow: [0.9, -0.3, -0.2] }),
  sled: P({ hips: [0.4, -0.16], lean: -0.14, hand: [[0.17, 0.56, 0.26], [-0.17, 0.56, 0.26]], foot: [[0.17, 0.32, 0.62], [-0.17, 0.32, 0.62]], toe: -0.2, knee: [0.15, 1, 0.3] }),
  skate: P({ hips: [0.84, -0.06], lean: 0.24, hand: [[0.42, 0.95, -0.1], [-0.42, 0.95, 0.2]], foot: [[0.1, 0.13, 0.04], [-0.1, 0.13, -0.02]], elbow: [0.8, -0.5, -0.3] }),
  spin: P({ hips: [0.97, 0], hand: [[0.1, 1.28, 0.2], [-0.1, 1.28, 0.2]], foot: [[0.05, 0.13, 0.02], [-0.05, 0.13, -0.02]], toe: 0.3, elbow: [0.9, 0.1, 0] }),
  lie: P({ hips: [0.95, 0], hand: [[0.7, 1.4, 0], [-0.7, 1.4, 0]], foot: [[0.14, 0.06, 0], [-0.14, 0.06, 0]], toe: 0.5 }),
};
interface Snowman { x: number; y: number; z: number; yaw: number; balls: InstancedMesh[]; bits: InstancedMesh[]; size: number; col: ReturnType<Game['phys']['world']['createCollider']> }
interface Shot { m: InstancedMesh; p: V3; v: V3; t: number }
const HIT = ['Hey! Right, this means war!', 'Ha! Good throw.', 'That went down my collar!', 'You will regret that. Probably.', 'Cold, cold, cold!'];
/** Everything there is to do in the snow: skis, a sledge, skates, snowmen, snowballs and snow angels. */
export class SnowPlay {
  mode: Mode | null = null; text = ''; panel: [string, string][] = []; label = ''; private s: Slider = slider(0, 0, 0, 0); private pose: Strike = POSE.ski; private t = 0; private gate = 0; private missed = 0; private timed = false; private top = 0; private spin = 0; private spins = 0; private fallT = 0; private gear: { node: TransformNode; kind: string }[] = []; private owner: Character | null = null; private sledM: InstancedMesh | null = null; private poles: InstancedMesh[] = [];
  private roll: { m: InstancedMesh; r: number; x: number; z: number; turn: number } | null = null; private men: Snowman[] = []; private balls = 0; private shots: Shot[] = []; private cd = 0; private prints: InstancedMesh[] = []; private ice: ReturnType<Game['phys']['world']['createCollider']> | null = null; private still = 0; private back: V3 | null = null;
  constructor(private g: Game) {}
  /** Depth of snow under a point, 0 to 1. Roads are cleared in the lowlands. */
  at(p: V3) { const g = this.g; if (g.inside || g.player.deck) return 0; const h = heightAt(p.x, p.z); return p.y - h > 0.6 || h < 0.4 || (surfaceAt(p.x, p.z) && surfaceAt(p.x, p.z) !== 2) ? 0 : g.sky.snow(p.x, h, p.z); }
  private get keys() { return !this.g.input.touching; }

  /* ------------------------------------------------------- hut and prompts */
  menu() {
    const g = this.g, best = g.state.d.best['sport-snow'], frozen = ICE.on; g.menus.choose('Alba Snow Sports', [
      { name: 'Ski run, $30', note: `From the top station down to the village, through ${SNOW_GATES.length} gates. Gold ${clock(RUN_MEDALS[0])}, silver ${clock(RUN_MEDALS[1])}, bronze ${clock(RUN_MEDALS[2])}.${best != null ? ` Your best: ${clock(best)}.` : ''}`, run: () => this.lift('ski', true) },
      { name: 'Free skiing, $20', note: 'No clock. Go where you like, as long as there is snow.', run: () => this.lift('ski', false) }, { name: 'Sledge, $10', note: 'The same slope, sitting down.', run: () => this.lift('sled', false) },
      { name: 'Ice skating, $10', note: frozen ? 'Mirror Lake is frozen hard. Skate and spin as long as you like.' : 'The ice is too thin now. Come back in winter or spring.', run: () => (frozen ? this.pay(10) && void g.hud.fade('', 'Mirror Lake', '', () => this.lace(), 400) : g.toast('The ice is too thin now', 'bad')) },
    ]);
  }
  private pay(n: number) { const g = this.g; if (g.police.wanted.stars) { g.toast('Lose the police first', 'bad'); return false; } if (g.story.run || g.life.busy || g.jobs.kind || g.races.active) { g.toast('Finish what you are doing first', 'bad'); return false; } if (!g.state.spend(n)) { g.toast('Not enough money', 'bad'); return false; } g.audio.cash(); return true; }
  private lift(mode: 'ski' | 'sled', timed: boolean) { if (!this.pay(mode === 'sled' ? 10 : timed ? 30 : 20)) return; void this.g.hud.fade('', 'The top of the run', '', () => { this.go(mode, timed, PISTE[3]); this.g.camera.cut(); }, 450); }
  /** What E does in the snow. `last` is asked when nothing else is near. */
  option(last = false): { text: string; run: () => void } | null {
    const g = this.g, pl = g.player, p = pl.pos; if (this.mode || pl.vehicle || pl.dead || pl.swimming || pl.deck || g.inside) return null;
    if (this.roll) { const r = this.roll, man = this.near(p, 2.6), n = man ? man.balls.length : 0, want = BALLS[n]; if (r.r >= want) return { text: n === 0 ? 'Set the ball down' : n === 1 ? 'Lift it on for the body' : 'Lift it on for the head', run: () => this.set(man) }; if (!last) return null; return { text: 'Leave the ball', run: () => this.drop() }; }
    if (!last) { const a = PISTE[3]; if (dist2(p.x, p.z, a.x, a.z) < 11 && this.at(p) > 0.5) return { text: 'Ski or sledge down', run: () => g.menus.choose('The Alba run', [{ name: 'Race through the gates, $30', note: 'Against the clock.', run: () => this.pay(30) && this.go('ski', true, a) }, { name: 'Ski freely, $20', note: 'No clock.', run: () => this.pay(20) && this.go('ski', false, a) }, { name: 'Sledge, $10', note: 'Sitting down, feet first.', run: () => this.pay(10) && this.go('sled', false, a) }]) }; const q = rim(p.x, p.z); if (ICE.on && q > 0.86 && q < 1.32 && !this.near(p, 3)) return { text: 'Put on ice skates, $10', run: () => this.pay(10) && this.lace() }; return null; }
    if (this.still < 0.8 || this.at(p) < 0.55) return null; return { text: 'Play in the snow', run: () => this.play() };
  }
  private play() {
    const g = this.g, man = this.near(g.player.pos, 4), n = man ? man.balls.length : 0; g.menus.choose('In the snow', [{ name: n && n < 3 ? 'Roll the next ball' : 'Build a snowman', note: 'Walk about to roll the ball until it is big enough. It takes three.', run: () => this.start() }, { name: 'Make snowballs', note: this.keys ? 'You get eight. Click to throw.' : 'You get eight. Tap the attack button to throw.', run: () => { this.balls = 8; g.combat.holster(); g.audio.click(); } }, { name: 'Make a snow angel', note: 'Lie down and wave your arms and legs.', run: () => this.lie() },
      ...(this.at(g.player.pos) > 0.55 && this.steep(g.player.pos) ? [{ name: 'Sledge from here, $10', note: 'This slope is steep enough.', run: () => { if (this.pay(10)) this.go('sled', false); } }, { name: 'Ski from here, $20', note: 'Off the run, between the trees.', run: () => { if (this.pay(20)) this.go('ski', false); } }] : [])]);
  }
  private steep(p: V3) { return 1 - normalAt(p.x, p.z, 2).y > 0.02; }
  private near(p: V3, r: number) { return this.men.find((m) => m.balls.length < 3 && dist2(m.x, m.z, p.x, p.z) < r) ?? null; }

  /* ------------------------------------------------ skis, sledge and skates */
  private hook(mode: Mode) { const g = this.g, pl = g.player; g.sports.stop(); this.drop(); this.balls = 0; this.mode = mode; this.t = this.top = this.spin = this.spins = this.fallT = this.gate = this.missed = 0; g.combat.holster(); pl.dance = false; pl.stage = (p, dt) => this.stage(p, dt); this.pose = { ski: POSE.ski, sled: POSE.sled, skate: POSE.skate, angel: POSE.lie }[mode]; }
  private go(mode: 'ski' | 'sled', timed: boolean, from?: { x: number; z: number }) {
    const g = this.g, pl = g.player, p = from ?? pl.pos; let yaw: number; if (from) yaw = pisteAt(p.x, p.z).yaw; else { const n = normalAt(p.x, p.z, 2); yaw = Math.atan2(n.x, n.z); } const y = heightAt(p.x, p.z); pl.teleport({ x: p.x, y: y + 0.05, z: p.z }, yaw); this.hook(mode); this.timed = timed; this.s = slider(p.x, y, p.z, yaw); if (timed) this.flags();
    g.toast(this.keys ? (mode === 'ski' ? 'A and D turn, W pushes and tucks, S brakes, Space jumps. E takes the skis off.' : 'A and D lean, W pushes off, S drags your heels. E gets off.') : 'The stick steers. Forward tucks, back brakes. Tap Leave to stop.', 'info'); this.glide(mode === 'ski' ? SKIS : SLED);
  }
  private glide(r: typeof SKIS) {
    const g = this.g, pl = g.player; pl.mover = (dt, m) => {
      const s = this.s, was = { ...pl.pos }, went = Math.hypot(was.x - s.x, was.z - s.z); /* a tree or a wall stopped the body, though the skis wanted to go on */ if (this.t > 0.3 && went > 0.12 && went < 4) { const v = Math.hypot(s.vx, s.vz), hard = pl.struck(); if (hard && v > 7 && this.fallT <= 0) this.tumble(v); const k = hard ? 0.3 : 0.9; s.vx *= k; s.vz *= k; } s.x = was.x; s.z = was.z; if (s.air <= 0) s.y = heightAt(s.x, s.z); else s.y = was.y;
      const down = this.fallT > 0, land = slide(s, down ? { x: 0, y: -0.7, jump: false } : { x: m.x, y: m.y, jump: m.jump }, r, dt, heightAt, this.at({ x: s.x, y: heightAt(s.x, s.z), z: s.z })); if (land > 0.25) { g.audio.thud(s, 3 + land * 2); g.fx.powder({ x: s.x, y: s.y + 0.1, z: s.z }, 24); if (land > 1.1) g.hud.big(`${land.toFixed(1)} s in the air`, 1.2); if (land > 2.6 && !down) this.tumble(12); }
      pl.yaw = s.yaw; return { x: (s.x - was.x) / dt, y: (s.y - was.y) / dt, z: (s.z - was.z) / dt };
    };
  }
  private tumble(v: number) { const g = this.g, p = g.player.pos; this.fallT = 1.5; g.audio.thud(p, 7); g.camera.kick(0.5); g.fx.powder({ x: p.x, y: p.y + 0.4, z: p.z }, 70); if (v > 15) g.hurt((v - 15) * 1.6); }
  private lace() {
    const g = this.g, pl = g.player, p = pl.pos, a = Math.atan2((p.z - LAKE.z) / LAKE.rz, (p.x - LAKE.x) / LAKE.rx), x = LAKE.x + Math.cos(a) * LAKE.rx * 0.86, z = LAKE.z + Math.sin(a) * LAKE.rz * 0.86, yaw = Math.atan2(LAKE.x - x, LAKE.z - z); pl.teleport({ x, y: LAKE.y + 0.04, z }, yaw); g.camera.cut(); this.hook('skate'); this.s = slider(x, LAKE.y, z, yaw); g.toast(this.keys ? 'W pushes off, A and D turn, S brakes, Space spins. E takes the skates off.' : 'The stick steers and pushes. Tap Spin to spin. Tap Leave to stop.', 'info');
    pl.mover = (dt, m) => { const s = this.s, q = pl.pos; s.x = q.x; s.z = q.z; if (this.spin > 0) { this.spin -= dt; const k = Math.exp(-1.1 * dt); s.vx *= k; s.vz *= k; s.x += s.vx * dt; s.z += s.vz * dt; } else { if (m.jump && Math.hypot(s.vx, s.vz) > 2) { this.spin = 1.5; this.spins++; } skate(s, m, dt); } const e = rim(s.x, s.z); if (e > RIM * 0.97) { /* turned back along the shore */ const k = (RIM * 0.97) / e; s.x = LAKE.x + (s.x - LAKE.x) * k; s.z = LAKE.z + (s.z - LAKE.z) * k; s.vx *= 0.9; s.vz *= 0.9; } pl.yaw = s.yaw; return { x: (s.x - q.x) / dt, y: (LAKE.y + 0.02 - q.y) / dt, z: (s.z - q.z) / dt }; };
  }
  private lie() { const g = this.g, pl = g.player; this.hook('angel'); pl.vel = { x: 0, y: 0, z: 0 }; pl.mover = () => ({ x: 0, y: 0, z: 0 }); g.fx.powder(pl.pos, 30); }
  stop() { const g = this.g, pl = g.player; if (this.mode) { const y = heightAt(pl.pos.x, pl.pos.z), v = this.s; pl.mover = pl.stage = null; pl.char.posing = null; g.camera.chase = null; g.audio.wind(0); this.wear([]); this.sledM?.setEnabled(false); if (this.mode !== 'skate' && pl.pos.y < y + 0.5) pl.pos.y = y + 0.03; if (this.mode !== 'angel') pl.vel = { x: v.vx * 0.3, y: 0, z: v.vz * 0.3 }; this.mode = null; } this.text = this.label = ''; this.panel = []; for (const m of this.poles) m.setEnabled(false); this.drop(); this.balls = 0; }
  private finish() { const g = this.g, t = +(this.t + this.missed * MISS).toFixed(2), m = runGrade(t), had = g.state.d.best['sport-snow'], rec = g.state.record('sport-snow', t, true), prize = Math.max(0, RUN_PRIZE[m] - (had != null ? RUN_PRIZE[runGrade(had)] : 0)); if (prize) g.state.earn(prize); if (m) g.audio.win(); g.hud.big(['Finished', 'Bronze', 'Silver', 'Gold'][m], 3, `${clock(t)}${this.missed ? `, with ${this.missed} missed gate${this.missed > 1 ? 's' : ''}` : ', every gate'}${rec ? ', your best yet' : ''}${prize ? `. $${prize}` : ''}`); this.timed = false; for (const q of this.poles) q.setEnabled(false); void g.save(); }
  private flags() { if (!this.poles.length) SNOW_GATES.forEach((q, i) => { for (const k of [-1, 1]) { const red = i % 2 === 0, m = this.g.bank.instance(red ? 'gateR' : 'gateB', (b: Geo) => gatePole(b, hex(red ? '#e0453a' : '#2f6fd0'))), x = q.x + q.nx * 2.6 * k, z = q.z + q.nz * 2.6 * k; m.position.set(x, heightAt(x, z) - 0.1, z); m.rotationQuaternion = Quaternion.RotationYawPitchRoll(Math.atan2(q.nz, -q.nx), 0, 0); this.poles.push(m); } }); for (const m of this.poles) m.setEnabled(true); }

  /* --------------------------------------------------- snowmen and snowballs */
  private start() { const g = this.g, p = g.player.pos, m = g.bank.instance('snowball', ball); this.balls = 0; g.combat.holster(); this.roll = { m, r: 0.12, x: p.x, z: p.z, turn: 0 }; }
  private drop() { this.roll?.m.dispose(); this.roll = null; }
  private set(man: Snowman | null) {
    const g = this.g, r = this.roll; if (!r) return; const pl = g.player, n = man ? man.balls.length : 0, R = BALLS[n]; if (!man) { const x = pl.pos.x + Math.sin(pl.yaw) * 0.9, z = pl.pos.z + Math.cos(pl.yaw) * 0.9, y = heightAt(x, z), col = g.phys.world.createCollider(RAPIER.ColliderDesc.cylinder(0.5, 0.45).setTranslation(x, y + 0.5, z).setCollisionGroups(GROUPS.static)); man = { x, y, z, yaw: pl.yaw + Math.PI, balls: [], bits: [], size: 1, col }; this.men.push(man); if (this.men.length > 8) this.melted(this.men[0]); }
    r.r = R; man.balls.push(r.m); this.roll = null; g.audio.thud(pl.pos, 2); g.fx.powder({ x: man.x, y: man.y + 0.5 + n * 0.6, z: man.z }, 16);
    if (man.balls.length === 3) { man.bits = [g.bank.instance('snowface', dress), g.bank.instance('snowarms', trimmings)]; g.audio.win(); g.hud.big('A snowman!', 2, 'It will last as long as the cold does'); } this.stand(man); if (man.balls.length < 3) g.toast(man.balls.length === 1 ? 'Now a smaller ball for the body' : 'One more for the head', 'info'), this.start();
  }
  private stand(m: Snowman) { const k = m.size; let y = m.y - 0.05; const at: number[] = []; BALLS.forEach((R, i) => { const r = R * k; y += r * (i ? 0.84 : 0.92); at.push(y); const b = m.balls[i]; if (b) { b.position.set(m.x, y, m.z); b.rotationQuaternion = Quaternion.RotationYawPitchRoll(i * 1.3, i, 0); b.scaling.set(r * lerp(1.15, 1, k), r * lerp(0.8, 1, k), r * lerp(1.15, 1, k)); } y += r * 0.84; }); m.bits.forEach((b, i) => { b.position.set(m.x, at[i ? 1 : 2], m.z); b.rotationQuaternion = Quaternion.RotationYawPitchRoll(m.yaw, (1 - k) * 0.5 * (i ? 0 : 1), 0); b.scaling.setAll(Math.max(0.6, k)); }); }
  private melted(m: Snowman) { for (const b of [...m.balls, ...m.bits]) b.dispose(); this.g.phys.world.removeCollider(m.col, false); this.men.splice(this.men.indexOf(m), 1); }
  private throw() { const g = this.g, c = g.camera, pl = g.player; this.balls--; this.cd = 0.55; pl.yaw = c.yaw; pl.char.upper('attack', 1.7, true); g.audio.whoosh(false); const m = g.bank.instance('snowball', ball); m.scaling.setAll(0.055); const a = c.yaw, e = clamp(0.16 - c.pitch, -0.5, 0.9), p = { x: pl.pos.x + Math.sin(a) * 0.4 - Math.cos(a) * 0.25, y: pl.pos.y + 1.55, z: pl.pos.z + Math.cos(a) * 0.4 + Math.sin(a) * 0.25 }; this.shots.push({ m, p, t: 0, v: { x: Math.sin(a) * Math.cos(e) * 17, y: Math.sin(e) * 17 + 1.5, z: Math.cos(a) * Math.cos(e) * 17 } }); }
  private fly(dt: number) {
    const g = this.g; for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i], v = s.v, L = Math.hypot(v.x, v.y, v.z), d = g.phys.ray(s.p, { x: v.x / L, y: v.y / L, z: v.z / L }, L * dt + 0.05, GROUPS.hitWorld); s.p = { x: s.p.x + v.x * dt, y: s.p.y + v.y * dt, z: s.p.z + v.z * dt }; v.y -= 9.8 * dt; s.t += dt; s.m.position.set(s.p.x, s.p.y, s.p.z); const who = g.peds.list.find((q) => !q.down && Math.abs(s.p.y - q.y - 1) < 1 && dist2(q.x, q.z, s.p.x, s.p.z) < 0.5);
      if (who || d != null || s.t > 4 || s.p.y < heightAt(s.p.x, s.p.z)) { g.fx.powder(s.p, 14); g.audio.thud(s.p, 2); if (who) { who.c.act('hit', 1.2); who.yaw = Math.atan2(g.player.pos.x - who.x, g.player.pos.z - who.z); g.manners.say(who.c, HIT[Math.floor(Math.random() * HIT.length)]); } s.m.dispose(); this.shots.splice(i, 1); }
    }
  }

  /* ------------------------------------------------------------ every frame */
  /** Runs all the time, for the ice, slow steps and melting. */
  tick(dt: number) {
    const g = this.g, pl = g.player, p = pl.pos, on = g.sky.ice > 0.5 && !g.sky.tropic; if (!this.ice) { const pts: number[] = []; for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.2832; for (const y of [LAKE.y - 0.4, LAKE.y + 0.01]) pts.push(LAKE.x + Math.cos(a) * LAKE.rx * 1.15, y, LAKE.z + Math.sin(a) * LAKE.rz * 1.15); } this.ice = g.phys.world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(pts))!.setFriction(0.06).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setCollisionGroups(GROUPS.static)); this.ice.setEnabled(on); ICE.on = on; }
    if (on !== ICE.on && (on ? !pl.swimming && !(rim(p.x, p.z) < 1.2 && p.y < LAKE.y - 0.3) : true)) { ICE.on = on; this.ice.setEnabled(on); if (!on && this.mode === 'skate') { this.stop(); g.toast('The ice is breaking up', 'bad'); } }
    const snow = pl.vehicle || this.mode ? 0 : this.at(p), groomed = snow > 0.3 && pisteAt(p.x, p.z).d < 7; pl.slow = 1 - snow * (groomed ? 0.06 : 0.24); this.still = pl.speed < 0.3 ? this.still + dt : 0; const q = pl.vehicle?.pos ?? p, h = heightAt(q.x, q.z); g.fx.chill(this.mode != null || g.sky.snow(q.x, h, q.z) > 0.4);
    for (const m of [...this.men]) { const k = g.sky.snow(m.x, m.y, m.z); if (k < 0.3) { m.size -= (dt / 150) * (1 - g.sky.night * 0.8); if (m.size < 0.35) { this.melted(m); continue; } this.stand(m); } } if (this.shots.length) this.fly(dt);
  }
  /** While skis, skates or a sledge are on. */
  update(dt: number) {
    const g = this.g, pl = g.player, p = pl.pos, s = this.s, v = Math.hypot(s.vx, s.vz); this.t += dt; if (pl.dead) { this.stop(); return; } this.fallT = Math.max(0, this.fallT - dt); g.hud.prompt = null; this.top = Math.max(this.top, v);
    if (this.mode === 'angel') { this.text = 'Making a snow angel'; g.camera.chase = { yaw: pl.yaw + 0.5, pitch: 0.95, dist: 4.2, lift: 0.4, min: 0.6 }; if (this.t > 4.2) { const m = g.bank.instance('angel', angel), n = normalAt(p.x, p.z); m.position.set(p.x, heightAt(p.x, p.z) + 0.03, p.z); m.rotationQuaternion = Quaternion.RotationYawPitchRoll(pl.yaw + Math.PI, 0, 0); void n; this.prints.push(m); if (this.prints.length > 6) this.prints.shift()!.dispose(); this.stop(); g.audio.check(); } return; }
    g.audio.wind(clamp(v / 32, 0, 0.9)); const quit = g.input.hit('interact') || g.input.hit('enter'); this.label = this.mode === 'skate' ? 'Spin' : 'Jump'; const fast = this.mode === 'skate' ? 5.4 : 5.2 + v * 0.07; g.camera.chase = { yaw: s.yaw, pitch: this.mode === 'skate' ? 0.22 : 0.3, dist: fast, lift: 1.25, min: 0.5 };
    if (this.mode === 'skate') { this.panel = [[`${Math.round(v * 3.6)}`, 'km/h'], [`${this.spins}`, 'spins']]; this.text = ''; if (v > 1) this.track(0.1, 0.012, LAKE.y + 0.015); if (v > 3 && g.input.axes.y < -0.3) g.fx.powder({ x: p.x, y: p.y + 0.05, z: p.z }, 2); }
    else {
      if (s.air <= 0 && v > 1) { this.track(this.mode === 'ski' ? 0.13 : 0.25, 0.045); const spray = Math.abs(s.edge) * v * 0.09 + (g.input.axes.y < -0.2 ? v * 0.07 : 0); if (Math.random() < spray) g.fx.powder({ x: p.x - Math.sin(s.yaw) * 0.6, y: p.y + 0.06, z: p.z - Math.cos(s.yaw) * 0.6 }, 5); } const cover = this.at({ x: p.x, y: heightAt(p.x, p.z), z: p.z }), q = pisteAt(p.x, p.z);
      this.panel = [[`${Math.round(v * 3.6)}`, 'km/h'], ...(this.timed ? ([[clock(this.t + this.missed * MISS), 'time'], [`${this.gate}/${SNOW_GATES.length}`, 'gates']] as [string, string][]) : ([[`${Math.round(p.y)} m`, 'height']] as [string, string][]))]; this.text = this.timed ? 'Ski between the two flags' : cover < 0.3 ? 'No snow here' : '';
      if (this.timed) { const n = SNOW_GATES[this.gate]; if (n && q.i >= n.i) { const off = Math.abs((p.x - n.x) * n.nx + (p.z - n.z) * n.nz); if (off < 3.1) g.audio.check(); else { this.missed++; g.audio.beep(220, 0.12); g.hud.big(`+${MISS} s`, 0.8); } this.gate++; } if (q.i >= PISTE.length - 4 && q.d < 14) this.finish(); else if (q.d > 60) { this.timed = false; g.toast('You left the run', 'info'); for (const m of this.poles) m.setEnabled(false); } }
      if (cover < 0.15 && v < 0.6 && this.t > 2) { this.stop(); return; }
    }
    if (quit) this.stop();
  }
  /** On foot with a ball or a handful of snow. True while the click belongs to the snowballs. */
  foot(dt: number) {
    const g = this.g, pl = g.player; this.cd -= dt; if (pl.vehicle || pl.dead || g.inside || pl.swimming) { this.drop(); this.balls = 0; } const r = this.roll; if (r) {
      const q = { x: pl.pos.x + Math.sin(pl.yaw) * (r.r + 0.42), z: pl.pos.z + Math.cos(pl.yaw) * (r.r + 0.42) }, went = Math.hypot(pl.pos.x - r.x, pl.pos.z - r.z), y = heightAt(q.x, q.z), snow = this.at({ ...q, y }); r.x = pl.pos.x; r.z = pl.pos.z; if (went < 1) { r.r = Math.min(0.58, grow(r.r, went, snow)); r.turn += went / r.r; } r.m.position.set(q.x, y + r.r * 0.9, q.z); r.m.rotationQuaternion = Quaternion.RotationYawPitchRoll(pl.yaw, r.turn, 0); r.m.scaling.setAll(r.r); pl.char.upper(pl.speed > 0.3 ? 'push' : '', 1, true); pl.slow = Math.min(pl.slow, 0.72); const n = this.near(pl.pos, 9)?.balls.length ?? 0; this.text = r.r < BALLS[n] ? `Roll the ball through the snow: ${Math.round((r.r / BALLS[n]) * 100)}%` : n ? 'Take it to the snowman' : 'Big enough'; if (dist2(pl.pos.x, pl.pos.z, this.back?.x ?? pl.pos.x, this.back?.z ?? pl.pos.z) > 400) this.back = null;
    } else if (this.balls > 0) { this.text = `Snowballs: ${this.balls}`; const i = g.input; if (i.hit('attack') && this.cd <= 0) this.throw(); i.drop('attack'); i.axes.fire = i.axes.aim = false; } else this.text = '';
  }
  private track(gap: number, w: number, y?: number) { const s = this.s, c = Math.cos(s.yaw), n = Math.sin(s.yaw); for (const k of [-1, 1]) { const x = s.x + c * gap * k, z = s.z - n * gap * k; this.g.fx.mark('snow' + k, x, y ?? heightAt(x, z) + 0.025, z, w, true); } }
  private wear(want: string[]) {
    const g = this.g, c = g.player.char; if (this.owner !== c) { this.gear = []; this.owner = c; } const M: Record<string, [string, (q: Geo) => void]> = { goggles: ['Head', goggles], poleL: ['Hand.L', pole], poleR: ['Hand.R', pole], bladeL: ['Foot.L', blade], bladeR: ['Foot.R', blade] }; for (const k of want) if (!this.gear.some((q) => q.kind === k)) { const node = c.grip(M[k][0]), m = g.bank.instance('gear-' + k.replace(/[LR]$/, ''), M[k][1]); m.parent = node; this.gear.push({ node, kind: k }); } for (const q of this.gear) q.node.setEnabled(want.includes(q.kind)); for (const m of this.skis) m.setEnabled(want.includes('goggles') && this.mode === 'ski');
  }
  private skis: InstancedMesh[] = [];
  private stage(p: V3, dt: number) {
    const g = this.g, c = g.player.char, s = this.s, m = this.mode, v = Math.hypot(s.vx, s.vz), ax = g.input.axes, t = g.time; if (g.player.dead || !m) { c.posing = null; return; }
    if (m === 'angel') { const k = Math.sin(this.t * 4.2) * 0.5 + 0.5, a = lerp(0.35, 2.3, k); this.pose = { ...POSE.lie, hand: [[0.2 + Math.sin(a) * 0.58, 1.38 - Math.cos(a) * 0.58, 0], [-0.2 - Math.sin(a) * 0.58, 1.38 - Math.cos(a) * 0.58, 0]], foot: [[lerp(0.1, 0.42, k), 0.06, 0], [-lerp(0.1, 0.42, k), 0.06, 0]] }; c.posing = this.pose; this.put(c.root, { x: p.x - Math.sin(s.yaw) * 0, y: p.y + 0.13, z: p.z }, Quaternion.RotationYawPitchRoll(g.player.yaw, -Math.PI / 2, 0), 0); return; }
    const n = m === 'skate' || s.air > 0 ? { x: 0, y: 1, z: 0 } : normalAt(p.x, p.z, 1), f = n.x * Math.sin(s.yaw) + n.z * Math.cos(s.yaw), l = n.x * Math.cos(s.yaw) - n.z * Math.sin(s.yaw), down = this.fallT > 0, pitch = Math.asin(clamp(f, -0.9, 0.9)), roll = -Math.asin(clamp(l, -0.9, 0.9)); let want: Strike;
    if (m === 'sled') { want = POSE.sled; const b = (this.sledM ??= g.bank.instance('toboggan', toboggan)); b.setEnabled(true); b.position.set(p.x, p.y, p.z); (b.rotationQuaternion ??= new Quaternion()).copyFrom(Quaternion.RotationYawPitchRoll(s.yaw, pitch, roll - s.edge * 0.14)); this.wear(['goggles']); }
    else if (m === 'ski') {
      const k = clamp(ax.y, 0, 1), br = clamp(-ax.y, 0, 1), w = Math.sin(t * 6.5), slow = v < 4.5 && k > 0.1; want = mixStrike(mixStrike(POSE.ski, slow ? { ...POSE.ski, lean: 0.4 + w * 0.16, hand: [[0.34, 1.0 + w * 0.22, 0.42 - w * 0.2], [-0.34, 1.0 + w * 0.22, 0.42 - w * 0.2]] } : POSE.tuck, k), POSE.plough, br); if (s.air > 0) want = { ...want, hips: [0.84, -0.04], hand: [[0.6, 1.2, 0.2], [-0.6, 1.2, 0.2]] }; this.wear(['goggles', 'poleL', 'poleR']); if (!this.skis.length) this.skis = [1, -1].map(() => g.bank.instance('ski', ski));
      this.skis.forEach((q, i) => { const e = i ? -1 : 1, fo = this.pose.foot[i], x = fo[0], z = fo[2], yw = s.yaw - e * br * 0.3; q.position.set(p.x + Math.cos(s.yaw) * x + Math.sin(s.yaw) * z, p.y + 0.01 - (l * x), p.z - Math.sin(s.yaw) * x + Math.cos(s.yaw) * z); (q.rotationQuaternion ??= new Quaternion()).copyFrom(Quaternion.RotationYawPitchRoll(yw, pitch, roll - s.edge * 0.5)); });
    } else { const a = t * (3.2 + v * 0.25), go = clamp(ax.y, 0, 1), k = Math.sin(a) * go; want = this.spin > 0 ? POSE.spin : { ...POSE.skate, hand: [[0.46, 0.95 - k * 0.1, -0.05 + k * 0.38], [-0.46, 0.95 + k * 0.1, -0.05 - k * 0.38]], foot: [[0.1 + Math.max(0, k) * 0.34, 0.13 + Math.max(0, k) * 0.05, 0.04 - Math.max(0, k) * 0.34], [-0.1 - Math.max(0, -k) * 0.34, 0.13 + Math.max(0, -k) * 0.05, 0.04 - Math.max(0, -k) * 0.34]] }; this.wear(['bladeL', 'bladeR']); }
    this.pose = mixStrike(this.pose, want, damp(8, dt)); c.posing = this.pose; const whirl = m === 'skate' && this.spin > 0 ? (1.5 - this.spin) * 12.566 : 0, lean = m === 'sled' ? 0.1 : m === 'skate' ? 0.26 : 0.42; if (down && m !== 'skate') { const k = Math.min(1, (1.5 - this.fallT) * 4) * Math.min(1, this.fallT * 2.5); this.put(c.root, { x: p.x, y: p.y + 0.18 * k, z: p.z }, Quaternion.RotationYawPitchRoll(s.yaw, pitch, 1.35 * k), 0); } else this.put(c.root, p, Quaternion.RotationYawPitchRoll(s.yaw + whirl, pitch * (m === 'sled' ? 1 : 0.35), (m === 'sled' ? roll : 0) - s.edge * lean), 0);
  }
  private put(n: TransformNode, p: V3, q: Quaternion, h: number) { const x = 2 * (q.x * q.y - q.w * q.z), y = 1 - 2 * (q.x * q.x + q.z * q.z), z = 2 * (q.y * q.z + q.w * q.x); n.position.set(p.x - x * h, p.y + h - y * h, p.z - z * h); (n.rotationQuaternion ??= new Quaternion()).copyFrom(q); }
  marks(m: Markers) { if (this.mode !== 'ski' || !this.timed) return; for (const i of [0, 1]) { const q = SNOW_GATES[this.gate + i]; if (q) m.beam({ x: q.x, y: heightAt(q.x, q.z), z: q.z }, i ? 0.7 : 1.3, i ? '#ffd9a0' : '#ff7a45', i ? 5 : 9); } }
  /** The list in the phone goes to the hut. */ get place() { return placeById('snowhut'); }
}
