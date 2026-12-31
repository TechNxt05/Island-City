import { Reel } from './brawl';
import type { Game } from './game';
import type { Ped } from './peds';
import type { Spot } from './missions';
import { CITY_X, CITY_Z, JUMPS, SUB_X, SUB_Z, TREASURE } from '../world/layout';
import { dist2, pick } from '../core/math';

/** Kerbside points on streets, clear of junctions. */
const KERBS: { x: number; z: number; px: number; pz: number }[] = []; for (const z of CITY_Z.slice(0, 4)) for (let i = 0; i < 5; i++) { const x = (CITY_X[i] + CITY_X[i + 1]) / 2 + 14; KERBS.push({ x, z: z + 3.2, px: x, pz: z + 8 }); } for (let i = 0; i < 4; i++) KERBS.push({ x: (SUB_X[i] + SUB_X[i + 1]) / 2, z: SUB_Z[0] - 3.2, px: (SUB_X[i] + SUB_X[i + 1]) / 2, pz: SUB_Z[0] - 8 });
const DROPS: Spot[] = [{ x: 66, z: -20 }, { x: -174, z: 100 }, { x: 246, z: 220 }, { x: 0, z: 406 }, { x: -240, z: -206 }, { x: 120, z: -206 }, { x: -480, z: 160 }, { x: 180, z: 640 }, { x: -60, z: 646 }, { x: 420, z: -66 }, { x: -294, z: 340 }, { x: 120, z: 154 }];
/** Repeatable work, collectibles and stunts. */
export class Jobs {
  kind: 'taxi' | 'delivery' | null = null; goal: Spot | null = null; time = 0; text = ''; streak = 0; left = 0; private fare: Ped | null = null; private stage: 'pick' | 'drop' = 'pick'; private pay = 0; private airT = 0; private from: { x: number; z: number } | null = null; private fell = 0; private airJump = -1;
  constructor(private g: Game) { g.bus.on('exit', () => { if (this.kind === 'taxi' && this.stage === 'drop') this.stop('Your passenger found another ride'); }); g.bus.on('crash', ({ v, dv }) => { if (v.driver === 'player' && this.kind) this.pay = Math.max(this.pay * 0.5, this.pay - dv * 2); }); }
  cancel() { if (this.kind) this.stop(''); }
  startTaxi() { this.kind = 'taxi'; this.streak = 0; this.nextFare(); this.g.hud?.big('Taxi shift', 2.5, 'Stop beside waiting passengers'); }
  private nextFare() { const g = this.g, f = g.focus, k = pick(Math.random, KERBS.filter((q) => { const d = dist2(q.x, q.z, f.x, f.z); return d > 60 && d < 330; }).concat(KERBS[0])); this.stage = 'pick'; this.goal = { x: k.x, z: k.z }; this.text = 'Pick up the passenger'; this.time = 0; const c = g.cast.make(pick(Math.random, g.cast.crowd), false, 1 + Math.floor(Math.random() * 4)); this.fare = { c, x: k.px, y: g.groundAt(k.px, k.pz), z: k.pz, yaw: Math.PI, vx: 0, vy: 0, vz: 0, loop: { pts: [{ x: k.px, z: k.pz }, { x: k.px + 9, z: k.pz }, { x: k.px + 9, z: k.pz }, { x: k.px, z: k.pz }] }, i: 0, dir: 1, mode: 'idle', t: 9e9, down: 0, hp: 40, speed: 1.4, hitCd: 0, fare: true, heed: 6, r: new Reel() }; }
  startDelivery() { this.kind = 'delivery'; this.left = 4; this.streak = 0; this.nextDrop(); this.g.hud?.big('Delivery run', 2.5, 'Four parcels, faster is better'); }
  private nextDrop() { const f = this.g.focus, d = pick(Math.random, DROPS.filter((q) => dist2(q.x, q.z, f.x, f.z) > 140)), L = dist2(d.x, d.z, f.x, f.z); this.goal = d; this.time = 22 + L / 9; this.pay = 60 + L * 0.35; this.text = `Deliver the parcel (${5 - this.left}/4)`; }
  stop(msg: string) { this.kind = null; this.goal = null; this.time = 0; if (this.fare) { this.fare.c.dispose(); this.fare = null; } if (msg) this.g.toast(msg, 'bad'); }
  update(dt: number) {
    const g = this.g, v = g.player.vehicle, f = g.focus; this.gems(); this.stunts(dt); if (!this.kind || !this.goal) return; if (g.police.wanted.stars > 1 && this.kind === 'taxi' && this.stage === 'drop') return this.stop('Your passenger ran from the police');
    if (this.fare) { const p = this.fare; if (p.c.current !== 'talk' && Math.random() < dt * 0.4) p.c.act('talk', 1); else if (!p.c.acting) p.c.play('idle'); p.c.update(dt); p.c.place(p.x, p.y, p.z, Math.atan2(f.x - p.x, f.z - p.z)); }
    if (this.time > 0) { this.time -= dt; if (this.time <= 0) return this.stop(this.kind === 'taxi' ? 'Too slow, the passenger left without paying' : 'The parcel arrived too late'); }
    const at = v && v.kind === 'car' && dist2(this.goal.x, this.goal.z, f.x, f.z) < 7 && Math.abs(v.speed) < 1.5; if (!at) return; const s = g.state;
    if (this.kind === 'taxi') { if (this.stage === 'pick') { this.fare?.c.dispose(); this.fare = null; const d = pick(Math.random, [...DROPS, ...KERBS].filter((q) => dist2(q.x, q.z, f.x, f.z) > 170)), L = dist2(d.x, d.z, f.x, f.z); this.goal = { x: d.x, z: d.z }; this.stage = 'drop'; this.time = 25 + L / 8.5; this.pay = 45 + L * 0.32; this.text = 'Drive the passenger to their stop'; g.audio?.check(); } else { this.streak++; const total = Math.round((this.pay + this.time * 1.5) * (1 + Math.min(1, this.streak * 0.08))); s.earn(total); s.count('fares'); g.toast(`Fare paid $${total}`, 'good'); g.audio?.cash(); g.save(); this.nextFare(); } }
    else { const total = Math.round(this.pay + this.time * 3); s.earn(total); s.count('deliveries'); g.toast(`Delivered, $${total}`, 'good'); g.audio?.cash(); this.left--; if (!this.left) { s.earn(250); this.kind = null; this.goal = null; g.hud?.big('Run complete', 3, 'Bonus $250'); g.audio?.win(); g.save(); } else this.nextDrop(); }
  }
  private gems() { const g = this.g, f = g.focus, got = g.state.d.treasure; TREASURE.forEach((t, i) => { if (got.includes(i)) return; const y = g.gemY(i); if (dist2(t.x, t.z, f.x, f.z) < (g.player.vehicle ? 4.5 : 1.8) && Math.abs(f.y - y) < 5) { got.push(i); g.state.earn(250); g.state.count('treasure'); g.audio?.cash(); const n = TREASURE.length; if (got.length === n) { g.state.earn(5000); g.hud?.big('All gems found', 4, 'Bonus $5000'); } else g.toast(`Gem ${got.length} of ${n}, $250`, 'good'); g.save(); } }); }
  private stunts(dt: number) {
    const g = this.g, v = g.player.vehicle; if (!v || v.kind !== 'car' || v.dead) { this.airT = 0; return; } const p = v.pos;
    if (v.phys.grounded === 0) { if (this.airT === 0) { this.from = { x: p.x, z: p.z }; this.airJump = JUMPS.findIndex((j) => dist2(j.x, j.z, p.x, p.z) < 11); } this.airT += dt; }
    else if (this.airT > 0 && v.phys.grounded >= 2) { const t = this.airT, d = this.from ? dist2(this.from.x, this.from.z, p.x, p.z) : 0, j = this.airJump; this.airT = 0; if (t < 0.55 || d < 12 || g.races.active) return; const done = g.state.d.jumps; if (j >= 0 && !done.includes(j) && d > 20) { done.push(j); g.state.earn(500); g.state.count('jumps'); g.hud?.big('Stunt jump', 3, `${d.toFixed(0)} m · ${done.length} of ${JUMPS.length} · $500`); g.audio?.win(); g.save(); } else if (t > 1.1 && g.time - this.fell > 6) { this.fell = g.time; const c = Math.round(d); g.state.earn(c); g.toast(`Big air: ${d.toFixed(0)} m, $${c}`, 'good'); } }
  }
}
