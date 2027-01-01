import type { Game } from './game';
import type { Character } from '../entities/character';
import type { Partner, Heart } from './romanceRules';
import { CALLS, GIFTS, GIFT_REST, RIDES, TREATS_FOR_YOU, callFor, cool, seen, stage } from './togetherRules';
import { dist2 } from '../core/math';

const one = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
export interface Lover { p: Partner; h: Heart; name: string }
/** Everyday life as a couple: calls, talk on the road, small presents, and somebody at home. */
export class Together {
  private wait = 150; private ring: { l: Lover; t: number; next: number } | null = null; private last = -1; private word = 25; private treatAt = 0; private missed = false; private hour = -1; private crash = 0;
  private home: { c: Character; x: number; y: number; z: number; room: string } | null = null; private v = 0;
  constructor(private g: Game, private r: { lover: () => Lover | null; say: (p: Partner, text: string, then?: () => void) => void; along: (p: Partner, at?: { x: number; y: number; z: number }, c?: Character) => void; out: (p: Partner) => void; body: (p: Partner) => Promise<Character | null>; with: () => string | null; quiet: () => boolean }) {}
  /** The phone rings: pick it up. */
  option(): { text: string; run: () => void } | null { const q = this.ring; if (q) return { text: `Answer ${q.l.name}`, run: () => this.answer() }; const h = this.home, l = this.r.lover(); if (h && l && !this.g.player.vehicle && dist2(h.x, h.z, this.g.player.pos.x, this.g.player.pos.z) < 2.3) return { text: `${l.name} is home`, run: () => this.atHome(l) }; return null; }
  /** Rings them, or answers them. */
  talk(l: Lover, i = this.pickCall(l)) {
    const g = this.g, c = CALLS[i]; this.last = i; this.missed = false; g.menus.choose(`${l.name}: “${c.say}”`, c.replies.map((q) => ({ name: q.text, note: '', run: () => { seen(l.h, this.now, this.now - l.h.chat >= 2 ? q.warm : 0); if (this.now - l.h.chat >= 2) l.h.chat = this.now; this.r.say(l.p, q.back, () => this.after(l)); } })));
  }
  private get now() { return this.g.state.d.life.hours; }
  private pickCall(l: Lover) { const g = this.g, h = g.sky.hour; return callFor({ rain: g.sky.wet > 0.4, night: h > 21 || h < 4, morning: h > 6 && h < 10, far: Math.hypot(g.focus.x, g.focus.z) > 1300, miss: this.now - l.h.seen > 30, wed: l.h.ring }, Math.random(), this.last); }
  private after(l: Lover) {
    const g = this.g; g.menus.choose(l.name, [{ name: 'Say goodbye', note: 'With a kiss down the line.', run: () => this.r.say(l.p, one(['Love you. Bye!', 'Come home safe.', 'You hang up. No, you!'])) }, { name: 'Talk a little longer', note: '', run: () => this.talk(l) },
      ...(this.r.with() === l.p.id ? [] : [{ name: 'Come and join me', note: g.player.vehicle ? 'They get in when you stop.' : 'They know a short cut.', run: () => this.r.say(l.p, 'I thought you would never ask!', () => this.r.along(l.p)) }]), { name: 'Let us go out together', note: 'Choose where to.', run: () => this.r.out(l.p) }]);
  }
  private answer() { const q = this.ring; if (!q) return; this.ring = null; this.wait = 330 + Math.random() * 240; this.talk(q.l); }
  /** Breakfast, a talk, and off together. */
  private atHome(l: Lover) {
    const g = this.g; seen(l.h, this.now); g.menus.choose(`${l.name}, at home`, [{ name: 'Eat together', note: 'Something good is on the stove.', run: () => { if (this.now - this.treatAt > 6) { this.treatAt = this.now; seen(l.h, this.now, 2); } void g.hud.fade('', 'A table for two', `${l.name} cooked. You do the dishes.`, () => { g.life.pass(1); g.sky.hour = (g.sky.hour + 1) % 24; g.player.health = 100; g.player.stamina = 1; }, 1000); } }, { name: 'Talk', note: '', run: () => this.talk(l) },
      { name: 'Come out with me', note: 'They take their coat.', run: () => { const h = this.home; if (!h) return; this.home = null; this.r.along(l.p, h, h.c); } }, { name: 'Give a present', note: '', run: () => this.gift(l) }, { name: 'See you later', note: '', run: () => this.r.say(l.p, 'I will be here.') }]);
  }
  gift(l: Lover) { const g = this.g; g.menus.choose(`A present for ${l.name}`, GIFTS.map((q) => ({ name: q.name, note: `${q.cost ? '$' + q.cost : 'Free'}. ${q.note}`, run: () => { if (this.now - l.h.gift < GIFT_REST) return this.r.say(l.p, 'You spoil me! The last one is still on the table.'); if (!g.state.spend(q.cost)) return g.toast('Not enough money', 'bad'); if (q.cost) g.audio.cash(); l.h.gift = this.now; seen(l.h, this.now, q.warm); const p = g.player.pos; g.hearts.burst({ x: p.x, y: p.y + 1.8, z: p.z }, 4, false, 0.5); this.r.say(l.p, q.say); } }))); }
  private line(l: Lover, k: keyof typeof RIDES) { this.g.toast(`${l.name}: “${one(RIDES[k])}”`, 'info'); this.word = 45 + Math.random() * 45; }
  reset() { this.ring = null; this.home?.c.dispose(); this.home = null; }
  update(dt: number) {
    const g = this.g, l = this.r.lover(), now = this.now, pl = g.player; if (!l) { this.ring = null; if (this.home) this.reset(); return; }
    const dh = this.hour < 0 ? 0 : Math.max(0, now - this.hour); this.hour = now; const here = this.r.with() === l.p.id; if (here) { const was = Math.floor(l.h.seen / 2); l.h.seen = now; if (Math.floor(now / 2) > was && l.h.fond < 85) l.h.fond += 1; } else if (cool(l.h, now, dh) && !this.missed) { this.missed = true; this.wait = Math.min(this.wait, 20); }
    /* the phone */ const q = this.ring, calm = !this.r.quiet() && !g.hud.talking && !g.police.wanted.stars && !pl.dead;
    if (q) { q.t -= dt; if ((q.next -= dt) <= 0) { q.next = 2.2; g.audio.ringing(); } if (!calm || q.t <= 0 || here) { this.ring = null; this.wait = 200 + Math.random() * 120; if (q.t <= 0) g.toast(`Missed call from ${l.name}. Find them under People on your phone`, 'info'); } }
    else if (!here && !this.home && calm && (this.wait -= dt) <= 0) { this.ring = { l, t: 15, next: 0 }; g.toast(`${l.name} is calling`, 'info'); }
    /* on the road together */ const v = pl.vehicle; if (here && v) { const s = Math.abs(v.speed), hit = this.v - s; this.v = s; this.word -= dt; this.crash -= dt; if (hit > 5 && this.crash <= 0) { this.crash = 25; this.line(l, 'bump'); } else if (this.word <= 0 && calm) this.line(l, v.def.cls === 'air' && !v.phys.grounded ? 'air' : v.def.cls === 'boat' ? 'sea' : s > 34 ? 'fast' : g.sky.wet > 0.4 ? 'rain' : g.sky.night > 0.5 && Math.random() < 0.6 ? 'night' : 'calm'); } else this.v = 0;
    /* something for you, once in a while */ if (here && !v && calm && stage(l.h) >= 1 && now - this.treatAt > 20 && pl.speed < 0.5 && !g.inside) { this.treatAt = now; const t = one(TREATS_FOR_YOU); if (t.health) pl.health = 100; if (t.money) { g.state.d.money += t.money; g.audio.cash(); } g.toast(`${l.name}: “${t.say}”${t.money ? ` +$${t.money}` : ''}`, 'good'); }
    this.dwell(l, dt);
  }
  /** In your own home they are there, unless they came with you. */
  private dwell(l: Lover, dt: number) {
    const g = this.g, r = g.inside?.room, mine = !!r && (['home', 'suite', 'nest'].includes(r.id) || g.homes.owns(r.id)) && !g.level, want = mine && l.h.lives && this.r.with() !== l.p.id; if (this.home && (!want || this.home.room !== r!.id)) { this.home.c.dispose(); this.home = null; } if (!want || !r) return;
    if (!this.home) { if (this.coming) return; this.coming = true; const id = r.id, e = r.exit; void this.r.body(l.p).then((c) => { this.coming = false; if (!c) return; if (g.inside?.room.id !== id || this.home) return c.dispose(); for (let n = 0; n < 30; n++) { const x = e.x + Math.sin(n * 2.4) * (1.4 + n * 0.16), z = e.z - 2.2 - Math.abs(Math.cos(n * 1.9)) * (1 + n * 0.14), y = g.groundY({ x, y: r.y + 0.4, z }); if (Math.abs(y - r.y) > 0.12 || [0, 1.57, 3.14, 4.71].some((a) => g.phys.ray({ x, y: y + 0.6, z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 0.45) != null)) continue; this.home = { c, x, y, z, room: id }; c.place(x, y, z, 0); g.manners.say(c, 'Welcome home!'); return; } c.dispose(); }).catch(() => { this.coming = false; }); return; }
    const h = this.home, p = g.player.pos, d = dist2(h.x, h.z, p.x, p.z); this.yaw += Math.atan2(Math.sin(Math.atan2(p.x - h.x, p.z - h.z) - this.yaw), Math.cos(Math.atan2(p.x - h.x, p.z - h.z) - this.yaw)) * Math.min(1, dt * 3); h.c.regard = d < 7 ? { x: p.x, y: p.y + 1.55, z: p.z } : null; h.c.play('idle'); h.c.place(h.x, h.y, h.z, this.yaw); h.c.update(dt);
  }
  private coming = false; private yaw = 0;
}
