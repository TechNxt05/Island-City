import { Quaternion, TransformNode, type InstancedMesh, type AbstractMesh } from '../gfx/babylon';
import { hex, type Geo } from '../gfx/geo';
import type { Markers } from '../gfx/markers';
import { mixStrike, type Strike } from '../entities/rig';
import type { Vehicle } from '../entities/vehicle';
import type { Character } from '../entities/character';
import { RAPIER, GROUPS } from '../physics/physics';
import { Breaker } from '../world/breaker';
import { heightAt } from '../world/terrain';
import { placeById } from '../world/layout';
import { SITES, SPECIES } from '../world/reefs';
import { clamp, damp, dist2, lerp, smooth, wrapAngle, type V3 } from '../core/math';
import { CHUTE, GLIDER, board, buoy, fin, helmet, mask, pack, ramp, seat, tank, target, wingModel } from './sportGear';
import { GATES, LAND, MEDALS, PARA, PARA_START, RAMPS, SKY_START, THERMALS, skyRings, PRICE, PRIZE, WAVE, WINGS, bullseye, faceAt, crest, broken, fall, flight, grade, landing, liftAt, surf, surfer, wing, type Flight, type Ring, type SportId, type Surfer } from './sportRules';
import { clock } from './races';
import { Matches } from './matches';
import { SnowPlay } from './snowplay';
import type { Game } from './game';

type Phase = 'fall' | 'wing' | 'wait' | 'surf' | 'dive';
const P = (o: Partial<Strike> & Pick<Strike, 'hips' | 'hand' | 'foot'>): Strike => ({ lean: 0, toe: 0.12, look: [0, 0], ...o });
/** Bodies in the air and the water, standing upright; the sport then tips the whole figure over. */
const POSE = {
  belly: P({ hips: [0.95, 0.04], lean: -0.2, hand: [[0.62, 1.62, -0.12], [-0.62, 1.62, -0.12]], foot: [[0.34, 0.28, -0.42], [-0.34, 0.28, -0.42]], toe: 1.1, look: [0, -0.55], elbow: [0.7, -0.6, -0.2] }),
  track: P({ hips: [0.95, 0], lean: 0.05, hand: [[0.36, 0.86, -0.22], [-0.36, 0.86, -0.22]], foot: [[0.14, 0.03, -0.1], [-0.14, 0.03, -0.1]], toe: 1.2, look: [0, -0.4], elbow: [0.6, 0.1, -0.7] }),
  hang: P({ hips: [0.95, 0], hand: [[0.27, 1.82, 0.08], [-0.27, 1.82, 0.08]], foot: [[0.12, 0.12, 0.16], [-0.12, 0.1, 0.05]], toe: 0.7, elbow: [1, -0.4, 0.25] }),
  seat: P({ hips: [0.93, -0.06], lean: -0.12, hand: [[0.27, 1.78, 0.1], [-0.27, 1.78, 0.1]], foot: [[0.13, 0.62, 0.66], [-0.13, 0.6, 0.7]], toe: 0.5, look: [0, 0.18], elbow: [1, -0.4, 0.25], knee: [0.15, 1, 0.5] }),
  surf: P({ hips: [0.7, -0.1], lean: 0.24, hand: [[0.62, 1.12, 0.22], [-0.6, 1.2, 0.02]], foot: [[0.4, 0.06, 0.02], [-0.38, 0.06, -0.04]], toe: 0.02, look: [1.05, 0], knee: [0.45, 0.4, 1] }),
  prone: P({ hips: [0.94, 0.02], lean: -0.13, hand: [[0.34, 1.62, 0.3], [-0.34, 1.62, 0.3]], foot: [[0.1, 0.04, -0.03], [-0.1, 0.04, -0.03]], toe: 1.3, look: [0, -0.6] }),
  swim: P({ hips: [0.95, 0], lean: 0.05, hand: [[0.22, 1.05, 0.24], [-0.22, 1.05, 0.24]], foot: [[0.11, 0.06, 0], [-0.11, 0.06, 0]], toe: 1.25, look: [0, -0.35], elbow: [0.9, -0.3, -0.5] }),
};
/** Skydiving, paragliding, surfing, scuba diving and the jet ski course. */
export class Sports {
  active: SportId | 'free' | null = null; phase: Phase | null = null; text = ''; panel: [string, string][] = []; /** What Jump does now, for the touch button. */ label = '';
  private f: Flight = flight(0); private pose: Strike = POSE.belly; private t = 0; private score = 0; private rings: Ring[] = []; private next = 0; private opened = 0; private clear = 99; private lookT = 0; private wings = {} as Record<'chute' | 'glider', InstancedMesh>; private gear: { node: TransformNode; kind: string }[] = []; private owner: Character | null = null; private seatM: InstancedMesh | null = null; private bull: InstancedMesh | null = null; private plane: Vehicle | null = null;
  private q: Surfer = surfer(0); private wave: Breaker | null = null; private waveOn = false; private waveT = 0; private boardM: InstancedMesh | null = null; private won = 0; private top = 0; private after = 0; private boat: Vehicle | null = null; private pitch = 0; private kick = 0; private bubT = 0; private low = false; private ski: Vehicle | null = null; private buoys: AbstractMesh[] = []; private gate = 0; private skiT = 0; private airT = 0; private flew = 0; private hot = false;
  constructor(private g: Game) { this.match = new Matches(g); this.snow = new SnowPlay(g); }
  /** Skis, skates, snowmen and snowballs. */ readonly snow: SnowPlay;
  /** The player is flying, surfing or diving, so walking, shooting and doors are off. */
  /** Stadium games share the same screens and buttons. */ readonly match: Matches;
  get busy() { return !!this.phase || !!this.match.id || !!this.snow.mode; }
  get diving() { return this.phase === 'dive'; }
  /** The next thing to aim for, shown on the map. */
  get goal(): V3 | null { if (this.phase === 'fall' || this.phase === 'wing') { if (this.active === 'free') return null; const r = this.rings[this.next]; return r ?? { ...LAND[this.active as 'sky' | 'para'], y: 0 }; } if (this.active === 'ski' && !this.phase) { const q = GATES[this.gate % GATES.length]; return { x: q[0], y: 0, z: q[1] }; } return null; }

  /** What happens at one of the sport places. */
  menu(id: SportId) {
    const g = this.g, m = g.menus, best = (k: keyof typeof MEDALS) => { const b = g.state.d.best['sport-' + k], v = MEDALS[k], f = (n: number) => (k === 'ski' ? clock(n) : String(n)); return `Gold ${f(v[0])}, silver ${f(v[1])}, bronze ${f(v[2])}.${b != null ? ` Your best: ${f(Math.round(b * 10) / 10)}.` : ''}`; };
    if (id === 'dive') { m.choose('Dive Centre', SITES.map((s, i) => ({ name: s.name, note: `$${PRICE.dive}. ${s.about}`, run: () => this.start('dive', i) }))); return; }
    const T: Record<Exclude<SportId, 'dive'>, [string, string, string]> = { sky: ['Skydive Island City', 'Jump from 1,100 m', 'Steer through the rings, open the canopy, and land on the target at the beach.'], para: ['Ember Paragliding', 'Fly from the summit', 'Circle in rising air to stay up, and glide to the target on the airfield.'], surf: ['Surf Shack', 'Take a board out', 'Stay just ahead of the breaking part. Tubes, turns and airs score.'], ski: ['Jet Ski Hire', 'Ride the course', 'Twelve gates and two ramps. Each good jump takes a second off.'] }, [title, name, note] = T[id];
    m.choose(title, [{ name: `${name}, $${PRICE[id]}`, note: `${note} ${best(id)}`, run: () => this.start(id) }]);
  }
  /** The list in the phone. */
  app() { const g = this.g, L: [string, string][] = [['skydive', 'Skydiving'], ['paraglide', 'Paragliding'], ['surfshack', 'Surfing'], ['divecentre', 'Scuba diving'], ['jetski', 'Jet ski course'], ['snowhut', 'Skiing, sledging and skating']]; g.menus.choose('Adventure sports', L.map(([id, name]) => { const p = placeById(id); return { name, note: `${p.name}. A free shuttle takes you there.`, run: () => this.shuttle(id) }; })); }
  private shuttle(id: string) { const g = this.g; if (g.life.busy || g.story.run || g.isle.here || g.player.vehicle || this.busy) return g.toast(g.player.vehicle ? 'Get out of your vehicle first' : g.isle.here ? 'The shuttle only runs on the main island' : 'Finish what you are doing first', 'bad'); const p = placeById(id); void g.hud.fade('', p.name, '', () => { g.player.teleport({ x: p.x, y: g.groundAt(p.x, p.z) + 0.1, z: p.z }, p.yaw); g.camera.cut(); }, 400); }
  start(id: SportId, option = 0) {
    const g = this.g, pl = g.player; if (g.police.wanted.stars) return g.toast('Lose the police first', 'bad'); if (g.story.run || g.life.busy || g.jobs.kind || g.races.active) return g.toast('Finish what you are doing first', 'bad'); if (pl.vehicle) return g.toast('Get out of your vehicle first', 'bad'); if (!g.state.spend(PRICE[id])) return g.toast('Not enough money', 'bad');
    this.stop(); g.audio.cash(); void g.hud.fade('', { sky: '1,100 metres up', para: 'Mount Ember', surf: 'Paddling out', dive: SITES[option].name, ski: 'Jet ski course' }[id], '', () => { this.won = this.top = 0; ({ sky: () => this.sky(), para: () => this.para(), surf: () => this.paddle(), dive: () => this.dive(option), ski: () => this.course() })[id](); g.camera.cut(); }, 500);
  }

  /* ---------------------------------------------------------------- flying */
  private begin(id: SportId | 'free', phase: Phase, tips: string) { this.active = id; this.phase = phase; this.t = 0; this.score = 0; this.next = 0; this.opened = 0; this.clear = 99; this.lookT = 0; if (tips) this.g.toast(tips, 'info'); const pl = this.g.player; pl.stage = (p, dt) => this.stage(p, dt); pl.ghost = false; pl.dance = false; this.g.combat.holster(); }
  private sky() {
    const g = this.g, { x, y, z, yaw: a } = SKY_START, q = LAND.sky; g.player.teleport({ x, y, z }, a); this.f = flight(a, 24, -4); this.pose = POSE.belly; this.begin('sky', 'fall', g.input.touching ? 'Push the stick forward to dive, sideways to turn. Tap Open for the canopy.' : 'W dives, S slows down, A and D turn. Space opens the canopy.');
    this.rings = skyRings(); this.show(q);
    const v = (this.plane = g.fleet.spawn('prop', { x: x - Math.sin(a) * 3, y: 1104, z: z - Math.cos(a) * 3 }, a)); v.keep = true; v.phys.body.setGravityScale(0, true); this.mover();
  }
  private para() {
    const g = this.g, { x, y, z, yaw: a } = PARA_START; g.player.teleport({ x, y: Math.max(y, g.groundAt(x, z) + 7), z }, a); this.f = flight(a, 10, 0); this.pose = POSE.hang; this.begin('para', 'wing', g.input.touching ? 'Steer with the stick. Forward is faster, back brakes. Circle in the blue columns to climb.' : 'A and D steer, W is faster, S brakes. Circle in the blue columns to climb.'); this.opened = 0.6;
    this.rings = [...PARA]; this.show(LAND.para); this.mover();
  }
  private show(q: { x: number; z: number }) { this.bull ??= this.g.bank.instance('bullseye', target); this.bull.position.set(q.x, this.g.groundAt(q.x, q.z) + 0.05, q.z); this.bull.setEnabled(true); }
  private mover() {
    const pl = this.g.player, f = this.f; pl.mover = (dt, m) => {
      const s = { x: m.x, y: m.y }; if (this.phase === 'fall') fall(f, s, dt); else wing(f, s, dt, WINGS[this.active === 'para' ? 'glider' : 'chute'], this.active === 'para' ? liftAt(THERMALS, pl.pos.x, pl.pos.z) : 0); pl.yaw = f.yaw; return { x: f.vx, y: f.vy, z: f.vz };
    };
  }
  private open() { const g = this.g; this.phase = 'wing'; this.opened = 0; g.audio.splash(); g.audio.thud(g.player.pos, 6); g.camera.kick(0.45); if (this.active !== 'free') g.toast(g.input.touching ? 'Steer to the target. Pull back just before you land.' : 'Steer to the target. Hold S just before you land.', 'info'); }
  private fly(dt: number) {
    const g = this.g, pl = g.player, p = pl.pos, f = this.f, sky = this.phase === 'fall', id = this.active!; this.lookT -= dt; if (this.lookT <= 0) { this.lookT = 0.1; const d = g.phys.ray({ x: p.x, y: p.y + 0.3, z: p.z }, { x: 0, y: -1, z: 0 }, 400, GROUPS.hitWorld), sea = p.y - g.water.heightAt(p.x, p.z); this.clear = Math.min(d == null ? p.y - Math.max(0, heightAt(p.x, p.z)) : d - 0.3, sea); }
    this.label = sky ? 'Open' : ''; if (sky && (g.input.hit('jump') || this.clear < 95)) this.open(); if (!sky) this.opened = Math.min(1, this.opened + dt / 1.3);
    if (this.plane && !g.fleet.list.includes(this.plane)) this.plane = null; /* the streets clear away whatever is far off and has no driver */ if (this.plane) { const v = this.plane; v.phys.body.setLinvel({ x: Math.sin(v.yaw) * 46, y: 1.5, z: Math.cos(v.yaw) * 46 }, true); v.phys.body.setAngvel({ x: 0, y: 0, z: 0 }, true); if (this.t > 7) { g.fleet.remove(v); this.plane = null; } }
    const r = this.rings[this.next]; if (r) { const d = Math.hypot(p.x - r.x, p.y + 1 - r.y, p.z - r.z); if (d < r.r + 1) { this.next++; this.score += 75; g.audio.check(); g.hud.big(`+75`, 0.8); } else if (id === 'sky' ? p.y < r.y - 20 : dist2(p.x, p.z, LAND.para.x, LAND.para.z) < dist2(r.x, r.z, LAND.para.x, LAND.para.z) - 35) { this.next++; g.audio.beep(220, 0.1); } }
    const wind = clamp(Math.hypot(f.vx, f.vy, f.vz) / 70, 0, 1); if (sky) { if (wind > 0.5) g.camera.kick(dt * 1.5 * wind); } g.audio.wind(wind);
    this.panel = [[`${Math.max(0, Math.round(this.clear > 390 ? p.y : this.clear))} m`, 'height'], [`${Math.round(Math.hypot(f.vx, f.vy, f.vz) * 3.6)}`, 'km/h'], ...(id === 'free' ? [] : [[String(this.score), 'points'] as [string, string]])]; if (id === 'para') { const up = f.vy; this.panel.splice(1, 0, [`${up > 0 ? '+' : ''}${up.toFixed(1)}`, 'climb, m/s']); this.score += dt * 2.2; this.score = Math.round(this.score * 10) / 10; this.panel[3][0] = String(Math.round(this.score)); if (up > 0.6 && ((this.bubT -= dt) <= 0)) { this.bubT = clamp(0.7 - up * 0.13, 0.14, 0.7); g.audio.beep(520 + up * 90, 0.06); } }
    this.text = id === 'free' ? '' : r ? `Fly through the rings, ${this.rings.length - this.next} left` : 'Land on the red and white target';
    g.camera.chase = { yaw: f.yaw, pitch: sky ? 0.62 + f.dive * 0.3 : id === 'para' ? 0.3 : 0.42, dist: sky ? 5.4 : id === 'para' ? 15 : 11.5, lift: sky ? 1 : 3, min: 0.5 };
    const wet = p.y < g.water.heightAt(p.x, p.z) - 0.35; if ((pl.grounded || wet || this.clear < 0.12) && this.t > 1.2) this.touch(wet);
  }
  private touch(wet: boolean) {
    const g = this.g, pl = g.player, id = this.active, vy = this.f.vy, hard = this.phase === 'fall' ? 200 : landing(vy), p = pl.pos; let pts = 0; if (id === 'sky' || id === 'para') { const q = LAND[id], d = dist2(p.x, p.z, q.x, q.z); pts = wet ? 0 : bullseye(d); this.score = Math.round(this.score + pts + (pts && vy > -4.6 ? 75 : 0)); }
    const run = Math.min(4, this.f.v); this.stop(); pl.vel = { x: Math.sin(pl.yaw) * run, y: 0, z: Math.cos(pl.yaw) * run }; if (wet) { g.audio.splash(); g.fx.splash({ x: p.x, y: 0.2, z: p.z }, 40); } else { g.audio.thud(p, 5); g.fx.dust({ x: p.x, y: p.y + 0.1, z: p.z }, { x: 0, y: 1, z: 0 }); if (hard > 0) g.hurt(hard); }
    if (id === 'sky' || id === 'para') this.result(id, this.score, wet ? 'You missed the land' : pts >= 400 ? 'Bullseye' : pts ? 'On target' : 'Down safely');
  }
  /** A jump from somewhere high turns into a proper free fall, with a canopy on your back. */
  private notice() { const g = this.g, pl = g.player; if (pl.chute) { pl.chute = false; this.loose('wing'); return; } if (pl.grounded || pl.swimming || pl.vehicle || pl.dead || pl.carried || g.inside || pl.vel.y > -13) return; const d = pl.pos.y - Math.max(0, heightAt(pl.pos.x, pl.pos.z)); if (d > 45 && g.phys.ray({ x: pl.pos.x, y: pl.pos.y, z: pl.pos.z }, { x: 0, y: -1, z: 0 }, 45, GROUPS.hitWorld) == null) this.loose('fall'); }
  private loose(phase: 'fall' | 'wing') { const g = this.g, pl = g.player, v = pl.vel; this.f = flight(pl.yaw, Math.hypot(v.x, v.z), v.y); this.pose = POSE.belly; this.begin('free', phase, phase === 'fall' ? (g.input.touching ? 'Tap Open for your canopy' : 'Space opens your canopy') : ''); this.rings = []; this.mover(); if (phase === 'wing') this.open(); }

  /* --------------------------------------------------------------- surfing */
  private paddle() {
    const g = this.g; this.wave ??= new Breaker(g.scene); this.active = 'surf'; this.waveOn = true; this.after = 0; this.waveT = -0.2; const u = -WAVE.half + 34; this.q = surfer(u); this.q.s = 5.4; g.player.teleport({ x: WAVE.x + u, y: 0.4, z: WAVE.from - 5.4 }, Math.PI); this.pose = POSE.prone; this.begin('surf', 'wait', this.top ? '' : g.input.touching ? 'Left thumb steers: right goes up the wave, left goes down. Forward pumps for speed.' : 'D turns up the wave, A turns down, W pumps for speed. Leave the top fast to fly, and turn in the air.'); g.player.ghost = true;
    let last = { ...g.player.pos }; g.player.mover = (dt, m) => { /* the board follows the wave, so the speed is worked out from where it should be next */
      const q = this.q, k = this.size(), c = this.curl(); this.waveT += dt; if (this.phase === 'surf') surf(q, { x: m.x, y: m.y }, dt, c, k); else { q.u += 5.5 * dt; q.s = lerp(q.s, 2.4, damp(1.6, dt)); }
      const H = crest(q.u, c, k), hollow = smooth(-0.6, 0.7, broken(q.u, c)), y = Math.max(g.water.heightAt(g.player.pos.x, g.player.pos.z) + 0.06, (q.air > 0 ? q.y : H * faceAt(q.s, hollow)) - 0.02), to = { x: WAVE.x + q.u, y, z: this.crestZ() - q.s }; last = g.player.pos; return { x: (to.x - last.x) / dt, y: (to.y - last.y) / dt, z: (to.z - last.z) / dt };
    };
  }
  private crestZ() { return WAVE.from - WAVE.speed * Math.max(-1, this.waveT); }
  private curl() { return -WAVE.half + 12 + WAVE.peel * Math.max(0, this.waveT - 1.2); }
  private size() { const end = (WAVE.from - WAVE.to) / WAVE.speed; return smooth(-3, 1.4, this.waveT) * (1 - smooth(end - 3.5, end + 1.5, this.waveT)); }
  private ride(dt: number) {
    const g = this.g, q = this.q, p = g.player.pos; if (this.phase === 'wait' && this.waveT > 1.6) { this.phase = 'surf'; q.v = 8.2; q.a = 0.35; g.audio.splash(); }
    const zc = this.crestZ(), sp = q.v, yaw = Math.PI / 2; g.camera.chase = q.tube > 0.25 ? { yaw: yaw - 0.05, pitch: 0.02, dist: 4.4, lift: 0.95, min: 0.45 } : { yaw: yaw - 0.42, pitch: 0.13, dist: 7.2, lift: 1.35, min: 0.9 }; g.audio.wind(0.25 + sp * 0.02);
    if (this.phase === 'surf' && !q.air) { if (Math.random() < dt * 22) g.fx.spray({ x: p.x - Math.cos(q.a) * 0.7, y: p.y + 0.12, z: p.z + Math.sin(q.a) * 0.7 }, Math.atan2(-Math.cos(q.a), 0.5), sp * 0.8); }
    const cu = this.curl(); if (Math.random() < dt * 14) g.fx.splash({ x: WAVE.x + cu - 3 - Math.random() * 14, y: 1.1, z: zc - 3 - Math.random() * 3 }, 14); if (q.say) { g.hud.big(q.say, 1.2); g.audio.check(); }
    this.score = Math.round(q.score); this.panel = [[String(this.score), 'points'], [`${Math.round(sp * 3.6)}`, 'km/h'], [q.tube > 0.2 ? 'Barrel' : q.air ? 'Air' : `${Math.max(0, Math.round(q.u - cu))} m`, q.tube > 0.2 || q.air ? 'now' : 'ahead']]; this.text = this.phase === 'wait' ? 'Here it comes' : 'Stay ahead of the white water, but close to it'; this.label = '';
    if (!q.end && zc < WAVE.to + 4) q.end = 'shore'; if (q.end) this.wiped();
  }
  private wiped() {
    const g = this.g, pl = g.player, q = this.q, p = { ...pl.pos }, fell = q.end === 'caught' || q.end === 'fell', pts = Math.round(q.score + (q.end === 'shore' ? 120 : 0)); this.unhook(); pl.teleport({ x: p.x, y: Math.max(-1.1, heightAt(p.x, p.z) + 0.05), z: p.z }, pl.yaw); if (fell) { pl.stun = 0.9; g.camera.kick(0.6); g.audio.splash(); g.fx.splash({ x: p.x, y: 0.6, z: p.z }, 60); }
    if (this.boardM) { this.boardM.setEnabled(true); this.boardM.position.set(p.x + 1.2, 0.08, p.z - 0.8); this.boardM.rotationQuaternion = Quaternion.RotationYawPitchRoll(2, 0, 0); } this.after = 30; this.active = 'surf'; this.top = Math.max(this.top, pts); this.result('surf', pts, { caught: 'The white water got you', fell: 'Wiped out', lost: 'You lost the wave', shore: 'All the way to the beach', '': '' }[q.end]); this.text = '';
  }

  /* ---------------------------------------------------------------- diving */
  private dive(i: number) {
    const g = this.g, s = SITES[i], pl = g.player; this.boat && g.fleet.remove(this.boat); const b = (this.boat = g.fleet.spawn('fishing', { x: s.x + 7, y: 0.4, z: s.z + 2 }, 0.6)); b.keep = true; pl.teleport({ x: s.x, y: -1.4, z: s.z }, 0); pl.air = 1; this.pose = POSE.swim; this.pitch = 0; this.low = false; this.begin('dive', 'dive', g.input.touching ? 'The stick swims where you look. Up and Down change depth.' : 'W swims where you look. Space goes up, Z goes down, Shift swims faster.');
    pl.mover = (dt, m, water) => {
      const cy = this.g.camera.yaw, cp = this.g.camera.pitch, fast = m.sprint, y = clamp(m.y, -1, 1), x = clamp(m.x, -1, 1), up = (m.up > 0 ? 1 : 0) - (g.input.key('KeyZ') || g.input.touch.dn ? 1 : 0), v = pl.vel, k = damp(2.4, dt), sp = fast ? 4.6 : 2.9; let tx = Math.sin(cy) * Math.cos(cp) * y - Math.cos(cy) * x * 0.7, ty = -Math.sin(cp - 0.12) * y + up * 0.8, tz = Math.cos(cy) * Math.cos(cp) * y + Math.sin(cy) * x * 0.7; const L = Math.max(1, Math.hypot(tx, ty, tz)); tx *= sp / L; ty *= sp / L; tz *= sp / L;
      const top = water - 1.3 - pl.pos.y; let vy = v.y + (ty - v.y) * k; if (top < 0.02 && vy > top * 4) vy = Math.max(-3, top * 4); else if (vy * dt > top) vy = top / dt; pl.swimming = true; const h = Math.hypot(tx, tz); if (h > 0.3) pl.yaw += wrapAngle(Math.atan2(tx, tz) - pl.yaw) * damp(3.4, dt); return { x: v.x + (tx - v.x) * k, y: vy, z: v.z + (tz - v.z) * k };
    };
  }
  private swim(dt: number) {
    const g = this.g, pl = g.player, p = pl.pos, d = g.water.heightAt(p.x, p.z) - p.y - 1, under = d > 0.9, v = Math.hypot(pl.vel.x, pl.vel.y, pl.vel.z), b = this.boat, bd = b ? dist2(b.pos.x, b.pos.z, p.x, p.z) : 999; pl.air = under ? Math.max(0, pl.air - (dt / 420) * (1 + d / 30) * (v > 3.4 ? 1.5 : 1)) : Math.min(1, pl.air + dt / (bd < 14 ? 4 : 40)); pl.stamina = 1;
    if (pl.air < 0.2 !== this.low) { this.low = !this.low; if (this.low) g.toast('Air is low. Come up by the boat to fill your tank.', 'bad'); } g.camera.chase = { yaw: 0, pitch: 0, dist: 4.6, lift: 1.05, min: under ? -99 : 0.35, free: true }; if (under && g.camera.pitch < 0 && p.y - heightAt(p.x, p.z) < 0.6) g.camera.pitch = Math.max(g.camera.pitch, -0.3);
    this.bubT -= dt; if (under && this.bubT <= 0) { this.bubT = 2.6 + Math.random(); const c = Math.cos(this.pitch), s = Math.sin(this.pitch); g.fx.bubbles({ x: p.x + Math.sin(pl.yaw) * s * 0.7, y: p.y + 1 + c * 0.7, z: p.z + Math.cos(pl.yaw) * s * 0.7 }, 9); g.audio.breath(); }
    const seen = g.state.d.sea.filter((k) => k in SPECIES).length; this.panel = [[`${Math.max(0, d).toFixed(0)} m`, 'depth'], [`${Math.round(pl.air * 100)}%`, 'air'], [`${seen}/${Object.keys(SPECIES).length}`, 'species']]; this.text = ''; this.label = ''; const find = g.sealife?.gardens.option(p); if (find) { g.hud.prompt = { key: 'E', text: find.text }; if (g.input.hit('interact')) find.run(); } else if (b && !b.dead && bd < 7 && d < 1.5) { g.hud.prompt = { key: 'E', text: 'Climb aboard and sail back' }; if (g.input.hit('interact')) this.home(); } else g.hud.prompt = null; if (g.water.heightAt(p.x, p.z) - heightAt(p.x, p.z) < 1.15) this.stop();
  }
  private home() { const g = this.g, p = placeById('divecentre'); void g.hud.fade('', 'Dive Centre', '', () => { this.stop(); const b = this.boat; this.boat = null; if (b && b !== g.player.vehicle) g.fleet.remove(b); g.player.teleport({ x: p.x, y: g.groundAt(p.x, p.z) + 0.1, z: p.z }, p.yaw); g.camera.cut(); }, 450); }

  /* --------------------------------------------------------------- jet ski */
  private course() {
    const g = this.g, [x, z] = [252, 962]; if (this.ski && this.ski !== g.player.vehicle) g.fleet.remove(this.ski); const v = (this.ski = g.fleet.spawn('jetski', { x, y: 0.5, z }, Math.atan2(GATES[0][0] - x, GATES[0][1] - z), '#ffc94d')); v.keep = true; g.board(v); this.lay(); this.active = 'ski'; this.gate = 0; this.skiT = 0; this.flew = this.airT = 0; this.t = 0; this.hot = false; g.toast('Pass between the buoys. The clock starts at the first gate.', 'info');
  }
  private lay() {
    if (this.buoys.length) { for (const b of this.buoys) b.setEnabled(true); return; } const g = this.g, n = GATES.length; GATES.forEach(([x, z], i) => { const a = GATES[(i + n - 1) % n], b = GATES[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; for (const s of [-1, 1]) { const m = g.bank.instance(s < 0 ? 'buoyR' : 'buoyG', (q: Geo) => buoy(q, s < 0 ? hex('#e0453a') : hex('#2fa36b'))); m.position.set(x + nx * 8 * s, 0, z + nz * 8 * s); this.buoys.push(m); } });
    for (const [x, z, yaw] of RAMPS) { const m = g.bank.instance('skiramp', (q: Geo) => ramp(q, 3.2, 5.5, 2)); m.position.set(x, 0, z); m.rotationQuaternion = Quaternion.RotationYawPitchRoll(yaw, 0, 0); const a = Math.atan2(2.5, 11), pts: number[] = []; for (const s of [-1, 1]) pts.push(s * 3.2, -0.5, -5.5, s * 3.2, 2, 5.5, s * 3.2, -0.9, 5.5, s * 3.2, -0.9, -5.5); const c = RAPIER.ColliderDesc.convexHull(new Float32Array(pts))!; void a; g.phys.world.createCollider(c.setTranslation(x, 0, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setFriction(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setCollisionGroups(GROUPS.static)); this.buoys.push(m); }
  }
  private slalom(dt: number) {
    const g = this.g, v = this.ski, w = g.water; this.buoys.forEach((b, i) => { if (i < GATES.length * 2) { b.position.y = w.heightAt(b.position.x, b.position.z); b.rotationQuaternion = null; b.rotation.x = Math.sin(g.time * 1.3 + i) * 0.09; b.rotation.z = Math.cos(g.time * 1.1 + i * 2) * 0.09; } }); if (!v || v.dead || g.player.vehicle !== v) { if (this.gate > 0 || this.t > 4) { if (this.hot || this.t > 4) g.toast('Course over', 'info'); this.stop(); } return; }
    const [x, z] = GATES[this.gate % GATES.length], d = dist2(v.pos.x, v.pos.z, x, z); if (this.hot) this.skiT += dt; if (d < 8.5) { this.gate++; g.audio.check(); this.hot = true; if (this.gate > GATES.length) { const t = Math.max(1, this.skiT - this.flew); this.stop(); this.result('ski', +t.toFixed(1), this.flew ? `Jumps took off ${this.flew} s` : 'Finished'); return; } }
    if (v.phys.grounded === 0 && v.speed > 9) this.airT += dt; else { if (this.airT > 0.75) { this.flew++; g.hud.big(`Jump! ${this.airT.toFixed(1)} s in the air`, 1.3); g.audio.check(); g.fx.splash({ x: v.pos.x, y: 0.3, z: v.pos.z }, 50); } this.airT = 0; }
    this.panel = [[`${Math.min(this.gate, GATES.length)}/${GATES.length}`, 'gate'], [clock(this.skiT), 'time'], [`${this.flew}`, 'jumps']]; this.text = this.hot ? 'Next gate at the orange light. Ramps take a second off.' : 'Ride through the first gate';
  }

  /* ----------------------------------------------------------------- shared */
  private result(id: keyof typeof MEDALS, v: number, note: string) {
    const g = this.g, m = grade(id, v), rec = g.state.record('sport-' + id, v, id === 'ski'), prize = Math.max(0, PRIZE[m] - this.won); this.won = Math.max(this.won, PRIZE[m]); if (prize) g.state.earn(prize); if (m) g.audio.win(); g.hud.big(m ? ['', 'Bronze', 'Silver', 'Gold'][m] : note, 3, `${m ? note + '. ' : ''}${id === 'ski' ? clock(v) : `${v} points`}${rec && v > 0 ? ', your best yet' : ''}${prize ? `. $${prize}` : ''}`); void g.save();
  }
  private unhook() { const g = this.g, pl = g.player; pl.mover = pl.stage = null; pl.ghost = false; pl.char.posing = null; pl.swimming = false; g.camera.chase = null; this.phase = null; this.panel = []; this.text = this.label = ''; for (const w of Object.values(this.wings)) w.setEnabled(false); this.seatM?.setEnabled(false); this.boardM?.setEnabled(false); this.wear([]); g.audio.wind(0); }
  /** Ends whatever is going on, wherever the player is. */
  stop() { this.match.stop(); this.snow.stop(); if (this.phase) this.unhook(); this.panel = []; this.text = this.label = ''; this.active = null; this.after = 0; if (this.waveOn) { this.waveOn = false; this.wave?.hide(); this.g.water.mesh.alphaIndex = Number.MAX_VALUE; } this.boardM?.setEnabled(false); this.bull?.setEnabled(false); if (this.plane) { this.g.fleet.remove(this.plane); this.plane = null; } this.rings = []; }
  /** Puts gear on the player's body, and takes off what is not listed. */
  private wear(want: string[]) {
    const g = this.g, c = g.player.char; if (this.owner !== c) { this.gear = []; this.owner = c; } const M: Record<string, [string, (q: Geo) => void]> = { pack: ['Chest', pack], helmet: ['Head', (q) => helmet(q, hex('#f4f1e8'))], tank: ['Chest', tank], mask: ['Head', mask], finL: ['Foot.L', fin], finR: ['Foot.R', fin] };
    for (const k of want) if (!this.gear.some((q) => q.kind === k)) { const node = c.grip(M[k][0]), m = g.bank.instance('gear-' + k, M[k][1]); m.parent = node; this.gear.push({ node, kind: k }); } for (const q of this.gear) q.node.setEnabled(want.includes(q.kind));
  }
  private turn(yaw: number, pitch: number, roll: number, spin = 0) { const q = Quaternion.RotationYawPitchRoll(yaw, pitch, roll); if (!spin) return q; return q.multiply(new Quaternion(0, Math.sin(spin / 2), 0, Math.cos(spin / 2))); }
  /** Tips the whole figure about a point `h` above the feet. */
  private put(n: TransformNode, p: V3, q: Quaternion, h: number) { const x = 2 * (q.x * q.y - q.w * q.z), y = 1 - 2 * (q.x * q.x + q.z * q.z), z = 2 * (q.y * q.z + q.w * q.x); n.position.set(p.x - x * h, p.y + h - y * h, p.z - z * h); (n.rotationQuaternion ??= new Quaternion()).copyFrom(q); }
  private stage(p: V3, dt: number) {
    const g = this.g, c = g.player.char, f = this.f, t = g.time; let want: Strike, q: Quaternion, h = 1; if (g.player.dead) { c.posing = null; return; }
    if (this.phase === 'fall') { want = mixStrike(POSE.belly, POSE.track, smooth(0.1, 0.9, f.dive)); const w = Math.sin(t * 9) * 0.02; want.hand = want.hand.map(([x, y, z], i) => [x, y + Math.sin(t * 13 + i) * 0.02, z + w]) as Strike['hand']; q = this.turn(f.yaw, 1.42 + f.dive * 0.62 + Math.sin(t * 1.7) * 0.03, 0, f.bank * 0.9); this.wear(['pack', 'helmet']); }
    else if (this.phase === 'wing') {
      const para = this.active === 'para', kind = para ? 'glider' : 'chute', pull = clamp(-g.input.axes.y, 0, 1), L = clamp(-g.input.axes.x, 0, 1) + pull, R = clamp(g.input.axes.x, 0, 1) + pull, base = para ? POSE.seat : POSE.hang; want = { ...base, hand: [[0.27, base.hand[0][1] - 0.42 * Math.min(1, L), 0.1], [-0.27, base.hand[1][1] - 0.42 * Math.min(1, R), 0.1]] }; if (this.clear < 7) want = mixStrike(want, { ...POSE.hang, hand: want.hand, foot: [[0.13, 0.03, 0.2], [-0.13, 0.05, 0.08]], toe: 0.1 }, smooth(7, 3, this.clear));
      const sway = Math.sin(t * 0.9) * 0.03; h = 1.4; q = this.turn(f.yaw, clamp((f.v - 9.5) * -0.02, -0.1, 0.12) + sway, -f.bank * (para ? 0.75 : 1) + Math.sin(t * 0.7) * 0.02); const w = (this.wings[kind] ??= g.bank.instance('wing-' + kind, (s: Geo) => wingModel(s, para ? GLIDER : CHUTE))), k = smooth(0, 1, this.opened); w.setEnabled(true); w.position.set(p.x, p.y + 1.4, p.z); (w.rotationQuaternion ??= new Quaternion()).copyFrom(q); w.scaling.set(0.12 + 0.88 * k ** 2, 0.55 + 0.45 * Math.min(1, k * 1.6), 0.2 + 0.8 * k); this.wear(para ? ['helmet'] : ['pack', 'helmet']);
      if (para) { const s = (this.seatM ??= g.bank.instance('paraseat', seat)); s.setEnabled(this.clear > 4); s.position.set(p.x, p.y + 1.4, p.z); (s.rotationQuaternion ??= new Quaternion()).copyFrom(q); }
    } else if (this.phase === 'wait' || this.phase === 'surf') {
      const s = this.q, up = this.phase === 'surf', yaw = up ? Math.atan2(Math.cos(s.a), -Math.sin(s.a)) : Math.PI * 0.72, H = crest(s.u, this.curl(), this.size()), tilt = s.air ? -0.25 : clamp((H / WAVE.face) * 2.3 * (1 - s.s / WAVE.face), 0, 0.85), nose = tilt * Math.sin(s.a), edge = tilt * Math.cos(s.a) * 0.8, b = (this.boardM ??= g.bank.instance('surfboard', board)); b.setEnabled(true); const bq = this.turn(yaw, nose, edge + clamp(-g.input.axes.x, -1, 1) * -0.18); this.put(b, { x: p.x, y: p.y + 0.07, z: p.z }, bq, 0);
      if (up) { const low = clamp(s.v / 14, 0, 1) * 0.12 + (s.tube > 0.1 ? 0.2 : 0); want = { ...POSE.surf, hips: [POSE.surf.hips[0] - low + (s.air ? -0.1 : 0), -0.1], lean: 0.24 + low * 1.2, hand: [[0.62, 1.1 - low * 1.5 + Math.sin(t * 3) * 0.04, 0.24], [-0.58, 1.2 - low + Math.cos(t * 2.6) * 0.05, -0.02 + g.input.axes.x * 0.2]] }; q = bq.multiply(new Quaternion(0, Math.sin(-0.74), 0, Math.cos(-0.74))); h = 0; p = { x: p.x, y: p.y + 0.05, z: p.z }; } else { const a = t * 4.6; want = { ...POSE.prone, hand: [[0.36, 1.5 + Math.sin(a) * 0.32, 0.2 + Math.max(0, Math.cos(a)) * 0.3], [-0.36, 1.5 - Math.sin(a) * 0.32, 0.2 + Math.max(0, -Math.cos(a)) * 0.3]] }; q = this.turn(yaw, 1.5, 0); h = 0; p = { x: p.x - Math.sin(yaw) * 0.95, y: p.y + 0.2, z: p.z - Math.cos(yaw) * 0.95 }; }
      this.wear([]);
    } else { const v = g.player.vel, flat = Math.hypot(v.x, v.z), sp = Math.hypot(flat, v.y), go = smooth(0.25, 1.3, sp), aim = Math.PI / 2 - Math.atan2(v.y, Math.max(0.4, flat)); this.pitch += (lerp(0.55, clamp(aim, 0.15, 2.7), go) - this.pitch) * damp(3, dt); this.kick += dt * (3 + sp * 2.1); const a = Math.sin(this.kick) * (0.12 + go * 0.14); want = { ...POSE.swim, foot: [[0.11, 0.07, a], [-0.11, 0.07, -a]], hips: [0.95, 0], hand: go > 0.5 ? POSE.swim.hand : [[0.5, 1.0 + Math.sin(t * 1.6) * 0.06, 0.3], [-0.5, 1.0 - Math.sin(t * 1.6) * 0.06, 0.3]] }; q = this.turn(g.player.yaw, this.pitch, 0); this.wear(['tank', 'mask', 'finL', 'finR']); }
    this.pose = mixStrike(this.pose, want, damp(this.phase === 'surf' ? 9 : 6, dt)); c.posing = this.pose; this.put(c.root, p, q, h);
  }
  /** Beams and rings in the world. */
  marks(m: Markers) {
    this.snow.marks(m);
    const g = this.g; if ((this.phase === 'fall' || this.phase === 'wing') && this.active !== 'free') { const eye = g.camera.eye; this.rings.slice(this.next, this.next + 3).forEach((r, i) => m.ring(r, r.r, i ? '#ffd9a0' : '#ff7a45', eye)); const q = LAND[this.active as 'sky' | 'para']; m.beam({ x: q.x, y: g.groundAt(q.x, q.z), z: q.z }, 2.4, '#ff7a45', 90); if (this.active === 'para') for (const t of THERMALS) if (dist2(t.x, t.z, eye.x, eye.z) < 700) m.beam({ x: t.x, y: heightAt(t.x, t.z), z: t.z }, t.r * 0.55, '#8fd4ff', 150); }
    if (this.active === 'ski' && !this.phase) for (const i of [0, 1]) { const [x, z] = GATES[(this.gate + i) % GATES.length]; m.beam({ x, y: 0, z }, i ? 1 : 2.2, i ? '#ffd9a0' : '#ff7a45', i ? 6 : 14); }
  }
  /** Once per frame while playing. Returns true when it has taken over the controls. */
  update(dt: number) {
    if (this.match.id) { this.match.update(dt); return true; } const sn = this.snow; sn.tick(dt); if (sn.mode) { sn.update(dt); this.panel = sn.panel; this.text = sn.text; this.label = sn.label; return !!sn.mode; } if (!this.active) { sn.foot(dt); this.text = sn.text; this.panel = []; }
    const g = this.g, pl = g.player; this.t += dt; if (this.waveOn && this.wave) { if (!this.phase) this.waveT += dt; g.water.mesh.alphaIndex = 1; this.wave.update(this.crestZ(), this.curl(), this.size(), g.time, g.water.glow, g.camera.eye, { x: pl.pos.x, y: pl.pos.y + 0.9, z: pl.pos.z }); if (!this.phase && this.size() < 0.03) { this.waveOn = false; this.wave.hide(); g.water.mesh.alphaIndex = Number.MAX_VALUE; } }
    if (pl.dead) { if (this.active) this.stop(); return false; } if (!this.phase) { if (this.active === 'ski') this.slalom(dt); if (this.after > 0) { this.after -= dt; if (this.after <= 0) this.stop(); } this.notice(); return !!this.phase; }
    if (this.phase === 'fall' || this.phase === 'wing') { g.hud.prompt = null; this.fly(dt); } else if (this.phase === 'dive') this.swim(dt); else { g.hud.prompt = null; this.ride(dt); } return !!this.phase;
  }
  /** Offered after a wave: go again or not. */
  option() { const sn = this.snow.option(); if (sn) return sn; return this.active === 'surf' && !this.phase && this.after > 0 ? { text: 'Catch another wave', run: () => { const g = this.g; void g.hud.fade('', 'Paddling out', '', () => { this.paddle(); g.camera.cut(); }, 300); } } : null; }
}
