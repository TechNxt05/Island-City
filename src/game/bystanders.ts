import type { Game } from './game';
import { Character } from '../entities/character';
import { Reel, type Body, type MoveDef, type Outcome } from './brawl';
import { damp, dist2, wrapAngle } from '../core/math';

interface Hurt { b: Body; c: Character; r: Reel; hp: number; /** How far they have been moved from their own place. */ ox: number; oz: number; mode: 'fight' | 'back' | 'home' | 'out'; t: number; cd: number }
const OUCH = ['Ow! What was that for?', 'Hey! Stop that!', 'Are you out of your mind?', 'Leave me alone!'], MAD = ['You want trouble? You got it.', 'That was a mistake.', 'Right. Come here!'];
const one = (a: string[]) => a[Math.floor(Math.random() * a.length)];
/** Everybody who has a place of their own, such as guests, travellers, staff and performers. Whoever moves them keeps doing so; a blow takes them over until they have calmed down. */
export class Bystanders {
  private hurt = new Map<Character, Hurt>();
  constructor(private g: Game, private known: () => Iterable<Character>) { g.combat.sources.push(() => this.targets()); }
  private targets() {
    const g = this.g, p = g.player.pos, skip = new Set(this.known()); skip.add(g.player.char); const o = []; for (const c of Character.all) { if (skip.has(c) || !c.root.isEnabled() || c.root.parent || (c.busy && !this.hurt.has(c)) || /^(die|swim|tread|sleep)/.test(c.current)) continue; const q = c.root.position; if (dist2(q.x, q.z, p.x, p.z) > 90 || Math.abs(q.y - p.y) > 30) continue;
      o.push({ x: q.x, y: q.y, z: q.z, hurt: (dmg: number, d: { x: number; z: number }, how: 'melee' | 'shot' | 'sleep', _h: boolean, m?: MoveDef): Outcome | void => this.take(c, how === 'sleep' ? 99 : dmg, d, m?.poise ?? 45, m?.high ?? false, how) }); } return o;
  }
  private take(c: Character, dmg: number, d: { x: number; z: number }, poise: number, high: boolean, how: string): Outcome | void {
    const g = this.g, p = c.root.position, q = c.root.rotationQuaternion!; let h = this.hurt.get(c); if (!h) { const yaw = 2 * Math.atan2(q.y, q.w); c.taken = { x: p.x, y: p.y, z: p.z, yaw }; h = { c, b: { c, x: p.x, y: p.y, z: p.z, yaw, vx: 0, vz: 0 }, r: new Reel(), hp: 60, ox: 0, oz: 0, mode: 'back', t: 0, cd: 0.6 }; this.hurt.set(c, h); } if (h.mode === 'out') return;
    return c.mine(() => { h.hp -= dmg; const o = h.r.take(h.b, h.hp, poise, d, high); if (o === 'down' || o === 'ko') g.audio.thud(h.b, 7); if (o === 'ko') { h.mode = 'out'; h.t = 16; g.bus.emit('ko', { at: { x: h.b.x, y: h.b.y, z: h.b.z }, cop: false }); } else { if (h.mode !== 'fight') h.mode = how !== 'shot' && Math.random() < 0.5 ? 'fight' : 'back'; h.t = h.mode === 'fight' ? 10 : 7; if (Math.random() < 0.7) g.manners.say(c, one(h.mode === 'fight' ? MAD : OUCH)); } g.peds.scare(h.b.x, h.b.z, how === 'shot' ? 30 : 10); g.bus.emit('crime', { type: how === 'shot' ? 'shootPed' : 'punch', at: { x: h.b.x, y: h.b.y, z: h.b.z } }); return o; });
  }
  update(dt: number) {
    const g = this.g, pl = g.player; for (const h of [...this.hurt.values()]) { const { c, b, r } = h, home = c.taken; if (!home || c.mesh.isDisposed()) { this.hurt.delete(c); continue; }
      c.mine(() => { /* their own place may be moving, such as a train or a float */ b.x = home.x + h.ox; b.z = home.z + h.oz; const base = (): number => { const y = g.inside ? home.y : g.groundY({ x: b.x, y: home.y + 0.4, z: b.z }); return Math.abs(y - home.y) < 1 ? y : home.y; }, keep = () => { h.ox = b.x - home.x; h.oz = b.z - home.z; }; b.y = base(); h.t -= dt; h.cd -= dt;
        if (h.mode === 'out') { if (c.current === 'fall_back' || c.acting) { const k = damp(5, dt); b.vx -= b.vx * k; b.vz -= b.vz * k; b.x += b.vx * dt; b.z += b.vz * dt; keep(); } if (h.t <= 0) { h.hp = 40; h.mode = 'home'; h.r.reset(); h.r.floor(0.01); } c.update(dt); c.place(b.x, b.y, b.z, b.yaw); return; }
        if (r.step(dt, b, base)) return keep(); const far = Math.hypot(h.ox, h.oz), P = pl.pos, d = dist2(P.x, P.z, b.x, b.z); let tx = home.x, tz = home.z, sp = 0;
        if (h.mode === 'fight') { tx = P.x; tz = P.z; sp = d > 1.25 && !r.winding && far < 9 ? (d > 4 ? 4.2 : 2.2) : 0; if (d < 5) c.upper('guard', 1.6, false); if (d < 8) g.combat.alarm(3); if (r.lands(dt) && d < 1.75 && g.combat.struck(b, 6, false) === 'parry') { r.poise = 5; r.stun = 0.9; c.flinch(0, -1, 1, true); } if (d < 1.5 && h.cd <= 0 && !pl.vehicle && Math.abs(P.y - b.y) < 1.5 && g.combat.turn()) { h.cd = 1.3 + Math.random() * 0.7; const jab = Math.random() < 0.5; c.upper(''); c.act(jab ? 'jab' : 'cross', jab ? 0.75 : 1); r.windUp(jab ? 0.26 : 0.29); } if (h.t <= 0 || d > 14 || pl.dead || pl.vehicle) { h.mode = 'home'; c.upper(''); } }
        else if (h.mode === 'back') { const a = Math.atan2(b.x - P.x, b.z - P.z); if (far < 6 && d < 7 && g.phys.ray({ x: b.x, y: b.y + 1, z: b.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 0.9) == null) { tx = b.x + Math.sin(a) * 3; tz = b.z + Math.cos(a) * 3; sp = 3.6; } else { tx = P.x; tz = P.z; } if (h.t <= 0) h.mode = 'home'; }
        else { sp = far > 0.12 ? 1.5 : 0; if (!sp) { const to = wrapAngle(home.yaw - b.yaw); b.yaw += to * damp(7, dt); h.ox *= 1 - damp(6, dt); h.oz *= 1 - damp(6, dt); if (Math.abs(to) < 0.08) { c.upper(''); c.taken = null; this.hurt.delete(c); c.place(home.x, home.y, home.z, home.yaw); } } }
        if (c.taken) { const a = Math.atan2(tx - b.x, tz - b.z); if (sp || h.mode !== 'home') b.yaw += wrapAngle(a - b.yaw) * damp(8, dt); const k = damp(8, dt); b.vx += (Math.sin(b.yaw) * sp - b.vx) * k; b.vz += (Math.cos(b.yaw) * sp - b.vz) * k; if (sp) { b.x += b.vx * dt; b.z += b.vz * dt; } keep(); const s = sp ? Math.hypot(b.vx, b.vz) : 0; if (!c.acting) c.play(s > 2.4 ? 'jog' : s > 0.3 ? 'walk' : 'idle', s > 2.4 ? s / 3.4 : s > 0.3 ? s / 1.5 : 1); c.update(dt); c.place(b.x, b.y, b.z, b.yaw); } });
    }
  }
  clear() { for (const h of this.hurt.values()) { h.c.taken = null; h.c.upper(''); } this.hurt.clear(); }
}
