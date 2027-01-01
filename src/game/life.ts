import { STEP } from '../world/floors';
import type { Game } from './game';
import { Reel, type Body, type Outcome } from './brawl';
import type { Target } from './combat';
import type { Character } from '../entities/character';
import type { Vehicle } from '../entities/vehicle';
import type { InstancedMesh } from '../gfx/babylon';
import type { Spot } from './missions';
import { Gangs } from './gangs';
import { DEFS } from '../entities/vehicleDefs';
import { roads } from '../world/roads';
import { heightAt } from '../world/terrain';
import { ATMS, PARTY, TREASURE, placeById, ROOF } from '../world/layout';
import { GANGS, GANG_IDS, HOURS, LOOT, PROPS, SKILLS, Timing, boost, chop, favour, hostile, isOpen, opens, ready, train, waitFor, type GangId, type LootKind, type Skill } from './underworld';
import { clamp, dist2, pick, wrapAngle } from '../core/math';
import { cotOf } from '../world/cottageRooms';

/** Cars the chop shop asks for, all common in traffic. */
export const ORDERS = ['sedan', 'hatch', 'suv', 'suvlux', 'cruiser', 'pickup', 'van', 'taxi', 'sports', 'muscle', 'gtr', 'delivery'];
/** Packages float here, well offshore. */
export const DROPS_AT_SEA: Spot[] = [{ x: -620, z: 1160 }, { x: 1180, z: -260 }, { x: -1160, z: -420 }, { x: 420, z: 1200 }];
export const HIDEOUTS: Spot[] = [{ x: -424, z: -404 }, { x: 440, z: 548 }, { x: 118, z: 716 }, { x: -520, z: -250 }, { x: 210, z: -440 }];
type Kind = 'boost' | 'smuggle' | 'bounty' | 'turf';
interface Job { kind: Kind; text: string; goal: Spot | null; r: number; time: number; id?: string; gang?: GangId; stage: number; pay: number }
interface Happening { kind: 'mugging' | 'wallet' | 'van'; p: Spot; t: number; v?: Vehicle }
interface Person { c: Character; clip: string; every?: string; t: number }
/** Staff and visitors indoors, who can be hit and who cower. */
interface Staff extends Person, Body { r: Reel; hp: number }
type Option = { text: string; run: () => void };
const rnd = Math.random;

/** City life: hold-ups, jobs, jail, nights out, businesses, skills and things that happen in the street. */
export class Life {
  gangs: Gangs; timing: Timing | null = null; private timed: ((ok: boolean) => void) | null = null; hold: { kind: LootKind; key: string; got: number; t: number; at: Spot; loud: boolean } | null = null; job: Job | null = null; event: Happening | null = null; place = ''; unlocked = false; dancing = false; drinks = 0;
  /** Everybody dancing here, without the DJ. */ get dancers() { return [...this.people.filter((p, i) => p.clip === 'dance' && p.hp > 0 && !p.r.busy && !(i === 0 && this.room === 'club')).map((p) => p.c), ...this.guests.filter((p, i) => i && p.clip === 'dance').map((p) => p.c)]; }
  /** Those in this room who already know how to take a blow. */ get struckable() { return this.home ? [] : this.people.map((p) => p.c); }
  /** Whoever is in this room. */ get folk() { return this.people; }
  private people: Staff[] = []; private room = ''; private eventT = 60; private blockT = 8; private blocks: Vehicle[] = []; private guests: Person[] = []; private crate: InstancedMesh | null = null; private floor: InstancedMesh[] = []; private wasHit = false;
  constructor(private g: Game) { this.gangs = new Gangs(g); g.combat.sources.push(() => this.staff()); g.bus.on('crime', ({ type }) => { if (type === 'shots' && this.people.length && !this.home) { this.cower(); this.hot(2); } }); }
  /** Your own rooms and the great houses, where nobody gets hurt. */
  private get home() { const id = this.g.inside?.room.id; return !id || id === 'home' || id === 'nest' || id === 'suite' || id === 'jail' || !!this.g.homes.find(id); }
  /** Everyone in the room gets down. */
  private cower() { for (const p of this.people) if (p.hp > 0 && p.clip !== 'crouch') { p.clip = 'crouch'; p.every = undefined; } }
  private staff(): Target[] { if (!this.g.inside || this.home) return []; return this.people.filter((p) => p.hp > 0).map((p) => ({ x: p.x, y: p.y, z: p.z, hurt: (dmg, d, how, _head, m): Outcome | void => { if (how === 'sleep') { p.hp = 0; p.clip = ''; p.c.act('die', 1); return 'ko'; } p.hp -= dmg; const o = p.r.take(p, p.hp, m?.poise ?? 45, { x: d.x * 0.6, z: d.z * 0.6 }, m?.high ?? false); if (o === 'ko') { p.clip = ''; this.g.bus.emit('ko', { at: { x: p.x, y: p.y, z: p.z }, cop: false }); } this.cower(); this.hot(how === 'shot' ? 3 : 1); return o; } })); }
  get l() { return this.g.state.d.life; }
  get busy() { return !!this.g.story.run || !!this.job || !!this.g.jobs.kind || this.g.races.active; }
  get goals() { return this.job?.goal ? [{ p: this.job.goal, r: this.job.r }] : this.event ? [{ p: this.event.v ? { x: this.event.v.pos.x, z: this.event.v.pos.z } : this.event.p, r: 3 }] : []; }
  get text() { return this.hold ? `Filling the bag: $${Math.round(this.hold.got)}` : this.job?.text ?? (this.event ? { mugging: 'Stop the mugging', wallet: 'Someone dropped a wallet', van: 'Cash van nearby. Stop it to take the money.' }[this.event.kind] : ''); }
  get time() { return this.hold ? 0 : this.job?.time ?? this.event?.t ?? 0; }
  /** Game hours that go by without playing, such as sleep or a sentence. */
  pass(h: number) { this.l.hours += h; }
  dance() { this.dancing = true; }
  respect(n: number) { this.l.respect = Math.max(0, this.l.respect + n); }
  private grow(s: Skill, n: number) { if (train(this.l, s, n)) this.g.toast(`${SKILLS[s].name} is now ${Math.floor(this.l.skills[s])}`, 'good'); }
  /** Raises the wanted level to at least n stars. */
  hot(n: number) { const w = this.g.police.wanted; if (w.stars < n) { w.set(n); this.g.bus.emit('wanted', n); } }

  /** Starts a timing game. E or Space stops the marker. */
  play(t: Timing, done: (ok: boolean) => void) { this.timing = t; this.timed = done; }
  press() { const t = this.timing; if (!t) return; if (t.press()) this.g.audio.check(); else this.g.audio.beep(180, 0.15); if (t.done != null) this.finish(t.done); }
  private finish(ok: boolean) { const f = this.timed; this.timing = null; this.timed = null; f?.(ok); }

  // ---- Rooms -------------------------------------------------------------
  /** Opens the door if the place is open. */
  /** Passes the time on the pavement until a closed place opens. */
  private waitOpen(place: string) { const g = this.g; if (g.story.run?.time != null || this.job) return g.toast(opens(place), 'info'); const to = HOURS[place][0]; void g.hud.fade('', 'Waiting', opens(place), () => { this.pass((to - g.sky.hour + 24) % 24); g.sky.hour = to + 0.02; }, 700); }
  door(place: string, room: string) { const g = this.g; if (g.police.wanted.stars) return g.toast('Lose the police first', 'bad'); if (!isOpen(place, g.sky.hour)) return this.waitOpen(place); this.place = place; g.enterRoom(room); }
  private setRoom(id: string) {
    const g = this.g; for (const p of this.people) p.c.dispose(); this.people = []; for (const f of this.floor) g.bank.release(f); this.floor = []; if (this.timing) this.finish(false); this.hold = null; this.dancing = false; this.room = id; const r = g.inside?.room; if (!r) return; const up = r.floors ? g.level * STEP : 0;
    for (const e of r.people ?? []) { if ((e.f ?? 0) !== g.level) continue; const c = g.cast.make(e.skin, false, e.v ?? 0); c.place(r.x + e.x, r.y + up, r.z + e.z, e.yaw); c.lazy = 2; this.people.push({ x: r.x + e.x, y: r.y + up, z: r.z + e.z, yaw: e.yaw, vx: 0, vz: 0, r: new Reel(), hp: 45, c, clip: e.clip ?? 'idle', every: e.every, t: rnd() * 6 }); }
    if (id === 'club') for (const k of [0, 1]) this.floor.push(g.bank.instance('floor' + k, (b) => { const C: [number, number, number][] = [[255, 80, 190], [90, 160, 255], [255, 200, 80], [120, 240, 170]]; for (let i = -4; i < 4; i++) for (let j = -3; j < 3; j++) b.box(i + 0.5, 0.03, j + 0.5, 0.47, 0.02, 0.47, (i + j + k) & 1 ? C[(i * 3 + j * 5 + k * 2 + 60) % 4] : [44, 40, 62], { flag: (i + j + k) & 1 ? 254 : undefined }); }));
    for (const f of this.floor) f.position.set(r.x, r.y, r.z);
  }
  /** What E does at a marked spot, or null when there is nothing to do there now. */
  spot(room: string, id: string, text: string, at: Spot): Option | null {
    const g = this.g, st = g.state, l = this.l, step = g.story.run?.step, key = `${room}:${id}`, need = step?.t === 'note' && step.kind === 'spot' && step.ids.includes(key) && !g.story.run!.found.has(step.ids.indexOf(key)); if (this.hold) return null;
    if (need) return { text, run: () => (id === 'vault' ? this.play(new Timing('Vault', 5, 0.62, 0.17, 4), (ok) => { if (ok) { g.audio.cash(); g.story.note('spot', key); } else { g.toast('The lock reset. Try again.', 'bad'); } }) : g.story.note('spot', key)) };
    if (id === 'camera' || id === 'door' || (id === 'vault' && l.heists === 0)) return null; if (id === 'vault') return { text: 'The vault is empty for now', run: () => {} };
    const pay = (n: number, f: () => void, free = false) => () => { if (!free && !st.spend(n)) return g.toast('Not enough money', 'bad'); if (!free) g.audio.cash(); f(); }, own = (p: string) => p in l.own;
    switch (id) {
      case 'rob': return this.holdOption(room as LootKind, room === 'store' ? this.place : room, text, at);
      case 'snack': return { text, run: pay(10, () => { g.player.health = Math.min(100, g.player.health + 20); g.toast('A little better', 'good'); }) };
      case 'ramen': return { text, run: pay(15, () => { g.player.health = Math.min(100, g.player.health + 40); g.player.stamina = 1; g.toast('Hot, salty and very good', 'good'); }) };
      case 'slurp': return { text, run: pay(20, () => this.play(new Timing('Noodle contest', 6, 0.7, 0.19, 3), (ok) => { if (ok) { st.earn(80); g.audio.win(); g.toast('Empty bowl first! You win $80', 'good'); } else g.toast('Somebody else finished first', 'info'); })) };
      case 'medicine': return { text, run: pay(40, () => { g.player.health = 100; g.toast('Patched up and as good as new', 'good'); }) };
      case 'vitamins': return { text, run: pay(20, () => { g.player.stamina = 1; g.player.health = Math.min(100, g.player.health + 10); g.toast('You feel full of energy', 'good'); }) };
      case 'mix': return { text, run: pay(10, () => this.play(new Timing('Turntables', 6, 0.75, 0.18, 3), (ok) => { if (ok) { st.earn(45); this.respect(2); g.audio.win(); g.toast('The whole shop is nodding along. You get $45', 'good'); } else g.toast('The needle slipped', 'info'); })) };
      case 'claw': return { text, run: pay(5, () => this.play(new Timing('Claw machine', 3, 0.9, 0.13, 2), (ok) => { if (ok) { st.earn(30); g.audio.win(); g.toast('You won a plush whale and sold it for $30', 'good'); } else g.toast('So close. It fell at the last moment', 'info'); })) };
      case 'drink': { const free = own(room === 'club' ? 'club' : 'bar'); return { text: free ? 'Have a drink on the house' : text, run: pay(15, () => { this.drinks = Math.min(6, this.drinks + 1); g.player.health = Math.min(100, g.player.health + 5); g.toast(this.drinks > 2 ? 'Better not drive after this one' : 'Cheers', 'info'); }, free) }; }
      case 'dance': return { text: ready(l, 'dance') ? 'Join the dance-off' : 'Dance', run: () => { this.dancing = true; if (ready(l, 'dance')) { waitFor(l, 'dance', 8); this.play(new Timing('Dance-off', 6, 0.75, 0.2, 3), (ok) => { if (ok) { st.earn(400); this.respect(12); g.audio.win(); g.toast('You won the dance-off, $400', 'good'); } else g.toast('Out of step this time', 'info'); }); } } };
      case 'boss': return { text, run: () => g.lifeMenus.gang('owls') };
      case 'slots': case 'blackjack': case 'roulette': return { text, run: () => g.lifeMenus[id]() };
      case 'darts': return { text, run: pay(50, () => this.play(new Timing('Darts', 3, 1, 0.12, 2), (ok) => { if (ok) { st.earn(130); g.toast('Bullseye, you win $130', 'good'); } else g.toast('You lost the game', 'info'); })) };
      case 'rumour': return { text, run: () => { const i = TREASURE.findIndex((_, k) => !st.d.treasure.includes(k)); if (i < 0) return g.toast('Nothing new to hear', 'info'); if (!st.spend(40)) return g.toast('Not enough money', 'bad'); g.audio.cash(); g.travel.head({ name: 'A rumoured gem', x: TREASURE[i].x, z: TREASURE[i].z }); g.toast('A gem is hidden near your new waypoint', 'good'); } };
      case 'rest': { const free = room === 'hotel' && own('suite'); return free ? { text: 'Go up to your penthouse', run: () => g.enterRoom('suite') } : { text, run: pay(120, () => g.sleep()) }; }
      /* in the village cottages everything is free, but kindness has its limits */
      case 'treat': { const c = cotOf(room), k = 'treat:' + room; if (!c) return null; return { text, run: () => { if (!ready(l, k)) return void g.manners.tell('Leave some for the others!'); waitFor(l, k, 2); g.player.health = Math.min(100, g.player.health + 25); g.toast('Delicious. You feel better', 'good'); g.manners.tell(pick(rnd, c.tales)); } }; }
      case 'fireside': return { text, run: () => void g.hud.fade('', 'By the fire', 'An hour goes by.', () => { this.pass(1); g.sky.hour = (g.sky.hour + 1) % 24; g.player.health = Math.min(100, g.player.health + 40); g.player.stamina = 1; }, 800) };
      case 'nap': return { text, run: () => void g.hud.fade('', 'A short nap', 'You wake up two hours later.', () => { this.pass(2); g.sky.hour = (g.sky.hour + 2) % 24; g.player.health = 100; g.player.stamina = 1; }, 900) };
      case 'lend': { const k = 'lend:' + room; return { text, run: () => { if (!ready(l, k)) return void g.manners.tell('All done for today, thank you!'); this.play(new Timing(text, 5, 0.6, 0.2, 3), (ok) => { waitFor(l, k, ok ? 12 : 1); if (ok) { st.earn(60); this.respect(2); g.audio.win(); g.toast('Good work. You get $60', 'good'); g.manners.tell('You have a real gift for this!'); } else g.manners.tell('Never mind. It takes practice.'); }); } }; }
      case 'piano': return { text, run: () => g.audio.piano() };
      case 'bath': return { text, run: () => void g.hud.fade('', 'A long hot bath', 'You feel wonderful.', () => { g.player.health = 100; g.player.stamina = 1; }, 1000) };
      case 'lounge': return { text, run: pay(40, () => { g.player.health = 100; g.player.stamina = 1; g.toast('You feel looked after', 'good'); }) };
      case 'lift': return this.gym('strength', 'Weights', text); case 'bag': return this.gym('strength', 'Heavy bag', text); case 'run': return this.gym('stamina', 'Treadmill', text);
      case 'petdogs': case 'petcats': case 'pettreat': return g.pets.spot(id, text);
      case 'arcade': return { text, run: pay(5, () => this.play(new Timing('Star Hopper', 5, 0.8, 0.17, 3), (ok) => { if (ok) { st.earn(25); g.audio.win(); g.toast('New high score. You win $25 in vouchers', 'good'); } else g.toast('Game over', 'info'); })) };
      case 'files': return !ready(l, 'files') ? { text: 'You already have these files', run: () => {} } : { text, run: () => this.play(new Timing('Firewall', 5, 0.7, 0.17, 3), (ok) => { waitFor(l, 'files', 24); if (ok) { st.earn(900); g.audio.cash(); g.toast('A rival firm pays $900 for the files', 'good'); } else { this.hot(1); g.toast('Security noticed you', 'bad'); } }) };
      case 'safe': return !ready(l, 'safe') ? { text: 'The safe is empty', run: () => {} } : { text, run: () => this.play(new Timing('Safe', 6, 0.62, 0.15, 3), (ok) => { waitFor(l, 'safe', 48); if (ok) { st.earn(3200); this.respect(8); g.audio.cash(); g.toast('You took $3,200 from the safe', 'good'); this.hot(2); } else { this.hot(2); g.audio.beep(880, 0.6); g.toast('The alarm is ringing', 'bad'); } }) };
      case 'cell': return this.unlocked ? null : { text, run: () => this.play(new Timing('Cell lock', 4, 0.6, 0.16, 3), (ok) => { if (ok) { this.unlocked = true; g.player.teleport({ x: at.x, y: g.inside!.room.y + 0.05, z: at.z + 2 }, 0); g.toast('The cell is open. Get to the door.', 'good'); } else { g.toast('A guard heard you', 'bad'); this.sentence(3); g.leaveRoom(); } }) };
    } return null;
  }
  private gym(s: Skill, name: string, text: string): Option { const g = this.g, l = this.l; return { text, run: () => { if (!ready(l, 'gym')) return g.toast('Your muscles need a rest. Come back in a few hours.', 'info'); if (g.inside?.room.id !== 'nest' && !g.state.spend(20)) return g.toast('Not enough money', 'bad'); this.play(new Timing(name, 8, 0.6, 0.2, 4), (ok) => { waitFor(l, 'gym', 6); this.grow(s, ok ? 9 : 4); g.toast(ok ? 'Great session' : 'You did what you could', ok ? 'good' : 'info'); g.save(); }); } }; }

  // ---- Hold-ups ----------------------------------------------------------
  private holdOption(kind: LootKind, key: string, text: string, at: Spot): Option {
    const g = this.g, l = this.l; return { text, run: () => { if (this.busy && kind !== 'store') return g.toast('Finish your mission first', 'bad'); if (key === 'store1' && 'store' in l.own) return g.toast('You own this shop', 'info'); if (!ready(l, 'rob:' + key)) return g.toast('They have nothing left to take. Try again another day.', 'info'); if (!g.combat.arm()) { g.toast('You need a weapon. Buy one at Harbour Arms.', 'info'); return; } waitFor(l, 'rob:' + key, LOOT[kind].wait); this.hold = { kind, key, got: 0, t: 0, at: { ...at }, loud: false }; this.cower(); g.toast('Stay close while the bag fills. Leave when you have enough.', 'info'); } };
  }
  private rob(dt: number) {
    const g = this.g, h = this.hold!, L = LOOT[h.kind], p = g.player.pos; h.t += dt; h.got = Math.min(L.cap, h.got + L.rate * dt); if (!h.loud && h.t > L.alarm) { h.loud = true; this.hot(L.stars); g.audio.beep(880, 0.6); g.toast('The alarm is ringing', 'bad'); }
    if (h.got >= L.cap || dist2(p.x, p.z, h.at.x, h.at.z) > 2.9 || g.player.dead) { this.hold = null; const n = Math.round(h.got); g.state.earn(n); this.respect(6 + n / 400); this.hot(h.loud ? L.stars : 1); g.audio.cash(); g.toast(`You took $${n}. Get out of here.`, 'good'); }
  }
  /** Breaking into a cash machine. */
  private atm(i: number): Option { const g = this.g, l = this.l; return { text: 'Break into the cash machine', run: () => { if (!ready(l, 'atm' + i)) return g.toast('This machine is empty', 'info'); this.play(new Timing('Cash machine', 3, 0.7, 0.16, 2), (ok) => { waitFor(l, 'atm' + i, 24); g.bus.emit('crime', { type: 'restricted', at: g.player.pos }); if (ok) { const n = 180 + Math.round(rnd() * 260); g.state.earn(n); g.audio.cash(); g.toast(`You took $${n}`, 'good'); } else g.toast('The machine locked itself', 'bad'); }); } }; }

  // ---- Jail --------------------------------------------------------------
  sentence(stars: number) { const g = this.g, h = stars * 12; this.pass(h); g.sky.hour = (g.sky.hour + h) % 24; g.state.d.armour = 0; this.unlocked = false; this.respect(-5); g.toast(`You served ${h} hours`, 'info'); }
  breakOut() { this.unlocked = false; this.place = 'police'; this.g.enterRoom('jail'); }

  // ---- Paid work ---------------------------------------------------------
  startBoost(gang?: GangId) { if (this.busy) return this.g.toast('Finish what you are doing first', 'bad'); const id = pick(rnd, ORDERS); this.job = { kind: 'boost', id, gang, text: '', goal: null, r: 6, time: 420, stage: 0, pay: 0 }; this.g.hud.big('Car order', 3, `Steal a ${DEFS[id].name} and take it to the chop shop`); }
  startSmuggle(gang?: GangId) { if (this.busy) return this.g.toast('Finish what you are doing first', 'bad'); this.job = { kind: 'smuggle', gang, text: 'Collect the package at sea', goal: pick(rnd, DROPS_AT_SEA), r: 9, time: 600, stage: 0, pay: 2600 }; this.g.hud.big('Smuggling run', 3, 'Take a boat or an aircraft to the drop'); }
  startBounty(gang?: GangId) { if (this.busy) return this.g.toast('Finish what you are doing first', 'bad'); this.job = { kind: 'bounty', gang, text: 'Find the target', goal: pick(rnd, HIDEOUTS), r: 6, time: 600, stage: 0, pay: 2200 }; this.g.hud.big('Bounty', 3, 'Knock the target out. A sleeping dart pays more.'); }
  startTurf(gang: GangId) { if (this.busy) return this.g.toast('Finish what you are doing first', 'bad'); const q = GANGS[gang]; this.gangs.hush(gang, 200); this.gangs.crew({ x: q.x, z: q.z }, 4, 'turf', 1, gang, true); favour(this.l, gang, -40); this.job = { kind: 'turf', gang, text: 'Defeat the crew', goal: { x: q.x, z: q.z }, r: 0.8, time: 0, stage: 0, pay: 1500 }; this.g.hud.big('Turf war', 3, q.name); }
  endJob(won: boolean, why: string, pay = 0) {
    const g = this.g, j = this.job; if (!j) return; this.job = null; this.gangs.clear('turf'); this.gangs.clear('bounty'); this.gangs.clear('mark'); if (this.crate) { g.bank.release(this.crate); this.crate = null; } if (won) { g.state.earn(pay); this.respect(15); if (j.gang && j.kind !== 'turf') favour(this.l, j.gang, 14); g.hud.big(why, 3, `$${pay.toLocaleString('en-US')}`); g.audio.win(); void g.save(); } else if (why) { g.toast(why, 'bad'); g.audio.lose(); }
  }
  /** Selling a car at the chop shop, ordered or not. */
  sell(): Option | null {
    const g = this.g, v = g.player.vehicle; if (!v || v.kind !== 'car' || v.dead || g.garage.ownedOf(v) || g.story.run) return null; const order = this.job?.kind === 'boost' && this.job.id === v.def.id, pay = chop(v.def.price, v.health / v.maxHealth, order);
    return { text: `Sell the ${v.def.name} for $${pay}`, run: () => { if (g.police.wanted.stars) return g.toast('Lose the police first', 'bad'); if (!order && !ready(this.l, 'chop')) return g.toast('They are not buying right now. Ask Rook for an order.', 'info'); g.toggleVehicle(); setTimeout(() => g.fleet.remove(v)); /* after this frame, which still reads it */ if (order) this.endJob(true, 'Order delivered', pay); else { waitFor(this.l, 'chop', 3); g.state.earn(pay); g.audio.cash(); } } };
  }
  private work(dt: number) {
    const g = this.g, j = this.job!, f = g.focus, v = g.player.vehicle; if (g.player.dead) return this.endJob(false, 'Job lost'); if (j.time > 0 && (j.time -= dt) <= 0) return this.endJob(false, 'You ran out of time');
    if (j.kind === 'boost') { const on = v?.def.id === j.id && !g.garage.ownedOf(v!), c = placeById('chop'); j.goal = on ? { x: c.x, z: c.z } : null; j.text = on ? (g.police.wanted.stars ? 'Lose the police' : 'Take it to the chop shop') : `Steal a ${DEFS[j.id!].name}`; }
    if (j.kind === 'smuggle') { const q = j.goal!, d = dist2(q.x, q.z, f.x, f.z); if (j.stage === 0) { if (!this.crate) this.crate = g.bank.instance('drop', (b) => { b.box(0, 0.3, 0, 0.8, 0.5, 0.8, [184, 132, 78]); b.box(0, 0.32, 0, 0.84, 0.1, 0.84, [70, 54, 40]); b.cyl(0, 0.8, 0, 0.05, 0.05, 1.6, [240, 240, 240], { seg: 6 }); b.box(0.35, 2.2, 0, 0.35, 0.22, 0.03, [255, 122, 69]); }); this.crate.setEnabled(d < 500); this.crate.position.set(q.x, g.water.heightAt(q.x, q.z) - 0.1, q.z); if (d < 16 && f.y < 14) { j.stage = 1; j.goal = { x: -200, z: 930 }; j.r = 9; j.text = 'Bring the package to the marina pier'; g.audio.check(); this.crate.setEnabled(false); if (rnd() < 0.6) { this.hot(2); g.toast('The coastguard spotted you', 'bad'); } } } else if (d < 24 && f.y < 16) { if (g.police.wanted.stars) j.text = 'Lose the police first'; else this.endJob(true, 'Package delivered', j.pay); } else j.text = 'Bring the package to the marina pier'; }
    if (j.kind === 'bounty') { const q = j.goal!, d = dist2(q.x, q.z, f.x, f.z); if (j.stage === 0 && d < 130) { j.stage = 1; this.gangs.crew(q, 1, 'mark', 2); this.gangs.crew(q, 3, 'bounty', 1); } if (j.stage === 1) { const m = this.gangs.of('mark')[0]; if (!m) { if (d > 240) j.stage = 0; } else { j.goal = { x: m.x, z: m.z }; j.r = 0.8; j.text = 'Take down the target'; if (m.mad || this.gangs.of('bounty').some((t) => t.mad)) { this.gangs.enrage('bounty'); this.gangs.enrage('mark'); } if (m.down) this.endJob(true, m.asleep ? 'Caught asleep' : 'Bounty collected', Math.round(j.pay * (m.asleep ? 1.6 : 1))); } } }
    if (j.kind === 'turf') { const id = j.gang!, q = GANGS[id]; if (dist2(q.x, q.z, f.x, f.z) > 130) return this.endJob(false, 'You left the corner'); if (!this.gangs.standing('turf')) { if (j.stage === 0) { j.stage = 1; this.gangs.crew({ x: q.x, z: q.z }, 5, 'turf', 2, id, true); g.hud.big('Second wave', 2, 'They called for help'); } else { this.l.turf.push(id); this.l.wait['turf:paid'] ??= this.l.hours; this.respect(40); this.endJob(true, `${q.name} corner is yours`, j.pay); } } }
  }

  // ---- Out in the street -------------------------------------------------
  /** What E does outdoors, away from marked places. */
  street(): Option | null {
    const g = this.g, f = g.focus; if (g.player.vehicle) return null; const e = this.event; if (e?.kind === 'wallet' && dist2(e.p.x, e.p.z, f.x, f.z) < 2.4) return { text: 'Pick up the wallet', run: () => { this.event = null; g.menus.choose('A lost wallet', [{ name: 'Hand it in', note: 'Finder’s reward, and people hear about it.', run: () => { g.state.earn(60); this.respect(15); g.toast('Kindness gets around', 'good'); } }, { name: 'Keep the cash', note: 'Nobody is looking.', run: () => { g.state.earn(320); this.respect(-10); } }]); } };
    if (g.police.wanted.stars === 0) for (const id of GANG_IDS) { const q = GANGS[id]; if (this.l.turf.includes(id) || dist2(q.x, q.z, f.x, f.z) > 7 || hostile(this.l.gangs[id]) || !this.gangs.standing('corner:' + id) || this.gangs.of('corner:' + id).some((t) => t.mad)) continue; return { text: `Talk to the ${q.name}`, run: () => g.lifeMenus.gang(id) }; }
    if (this.guests.length && dist2(this.venue!.x, this.venue!.z, f.x, f.z) < 5 && Math.abs(f.y - this.venue!.y) < 4) return { text: 'Dance', run: () => { this.dancing = true; if (ready(this.l, 'party')) { waitFor(this.l, 'party', 12); this.respect(5); g.toast('You are part of the party now', 'good'); } } };
    const i = ATMS.findIndex((a) => dist2(a.x, a.z, f.x, f.z) < 1.6); return i >= 0 && !this.busy ? this.atm(i) : null;
  }
  private happen(dt: number) {
    const g = this.g, f = g.focus, e = this.event; if (e) {
      e.t -= dt; const over = (msg = '') => { this.event = null; this.gangs.clear('mugger'); if (msg) g.toast(msg, 'info'); }; if (e.t <= 0 || this.busy || g.player.dead || dist2(e.p.x, e.p.z, f.x, f.z) > 330) return over();
      if (e.kind === 'mugging' && !this.gangs.standing('mugger')) { this.event = null; g.state.earn(250); this.respect(15); g.toast('You stopped the mugging, $250', 'good'); }
      if (e.kind === 'van') { const v = e.v!; if (!g.fleet.list.includes(v) || v.dead) return over(); e.p = { x: v.pos.x, z: v.pos.z }; if (v.driver === 'player' || v.health < v.maxHealth * 0.4) { this.event = null; const n = 1100 + Math.round(rnd() * 900); g.state.earn(n); this.hot(3); g.audio.cash(); g.toast(`You took $${n} from the cash van`, 'good'); } } return;
    }
    this.eventT -= dt; if (this.eventT > 0 || this.busy || g.inside || g.police.wanted.stars || g.isle.here || g.player.dead || f.y < 0 || g.state.d.missionsDone.length === 0) return; this.eventT = 95 + rnd() * 90;
    const near = g.peds.list.filter((p) => !p.down && p.mode === 'walk' && !p.fare).map((p) => ({ p, d: dist2(p.x, p.z, f.x, f.z) })).filter((q) => q.d > 22 && q.d < 90), k = rnd(); if (k < 0.35) { const c = g.traffic.cars.map((q) => q.v).find((v) => (v.def.id === 'van' || v.def.id === 'delivery') && v.driver === 'traffic' && dist2(v.pos.x, v.pos.z, f.x, f.z) < 160); if (c) this.event = { kind: 'van', p: { x: c.pos.x, z: c.pos.z }, t: 90, v: c }; } if (this.event || !near.length) return; const { p } = pick(rnd, near);
    if (k < 0.7) { p.mode = 'idle'; p.t = 40; this.gangs.crew({ x: p.x, z: p.z }, 2, 'mugger', 0); this.event = { kind: 'mugging', p: { x: p.x, z: p.z }, t: 50 }; } else this.event = { kind: 'wallet', p: { x: p.x, z: p.z }, t: 60 };
  }
  /** Two parties: on the beach, and by the rooftop pool. */
  private venue: { x: number; z: number; y: number; dj: { x: number; y: number; z: number; yaw: number } } | null = null;
  private party() {
    const g = this.g, f = g.focus, open = isOpen('party', g.sky.hour), high = f.y > ROOF.y - 12 && f.y < ROOF.y + 60; if (this.guests.length) { const v = this.venue!; if (g.inside || !open || dist2(v.x, v.z, f.x, f.z) > 150 || (v.y > 20 && !high)) { for (const p of this.guests) p.c.dispose(); this.guests = []; } return; }
    if (g.inside || !open || g.sky.wet >= 0.3) return; const R = { x: ROOF.x + ROOF.dance.x, z: ROOF.z + ROOF.dance.z }, roof = high && dist2(R.x, R.z, f.x, f.z) < 90; if (!roof && dist2(PARTY.x, PARTY.z, f.x, f.z) > 130) return;
    const v = (this.venue = roof ? { ...R, y: ROOF.y, dj: { x: R.x, y: ROOF.y + 0.5, z: R.z - 7.9, yaw: 0 } } : { ...PARTY, y: heightAt(PARTY.x, PARTY.z), dj: { x: PARTY.x, y: heightAt(PARTY.x, PARTY.z) + 0.65, z: PARTY.z + 9.6, yaw: Math.PI } });
    const add = (x: number, y: number, z: number, yaw: number, i: number, clip: string) => { const c = g.cast.make(pick(rnd, ['male-e', 'female-a', 'female-b', 'male-a', 'female-d', 'male-b']), false, 1 + (i % 4)); c.place(x, y, z, yaw); c.lazy = 2; this.guests.push({ c, clip, t: rnd() * 4 }); };
    add(v.dj.x, v.dj.y, v.dj.z, v.dj.yaw, 0, 'dance'); for (let i = 1; i < 8; i++) { const a = i * 0.898, r = 2.1 + (i % 3) * 0.75, x = v.x + Math.sin(a) * r * 1.3, z = v.z + Math.cos(a) * r; add(x, roof ? ROOF.y + 0.03 : g.groundAt(x, z), z, a + 3 + rnd(), i, 'dance'); } if (roof) for (const [i, z] of [1.4, 4, 6.4].entries()) add(ROOF.x + 13.9, ROOF.y + 0.02, ROOF.z + z, Math.PI / 2, i, 'idle');
  }
  /** Police park across the road ahead of a fast car at three stars or more. */
  private roadblocks(dt: number) {
    const g = this.g, f = g.focus, v = g.player.vehicle, stars = g.police.wanted.stars; for (const b of [...this.blocks]) if (!g.fleet.list.includes(b) || dist2(b.pos.x, b.pos.z, f.x, f.z) > (stars ? 300 : 130)) { this.blocks.splice(this.blocks.indexOf(b), 1); g.reserved.delete(b); if (b !== v) g.fleet.remove(b); }
    if (stars < 3 || !v || v.kind !== 'car' || Math.abs(v.speed) < 12 || g.races.active || !g.police.enabled) { this.blockT = Math.max(this.blockT, 4); return; } this.blockT -= dt; if (this.blockT > 0 || this.blocks.length) return; this.blockT = 16; let best: { x: number; z: number; yaw: number } | null = null, bd = 0.45;
    for (const r of roads) { if (r.kind === 'dirt') continue; for (let i = 2; i < r.pts.length - 2; i += 2) { const p = r.pts[i], d = dist2(p.x, p.z, f.x, f.z); if (d < 130 || d > 230) continue; const a = Math.abs(wrapAngle(Math.atan2(p.x - f.x, p.z - f.z) - v.yaw)); if (a < bd) { bd = a; const q = r.pts[i + 1]; best = { x: p.x, z: p.z, yaw: Math.atan2(q.x - p.x, q.z - p.z) }; } } }
    if (!best) return; const b = best; if (g.fleet.list.some((q) => dist2(q.pos.x, q.pos.z, b.x, b.z) < 9)) return; for (const s of [-1, 1]) { const q = g.fleet.spawnAt('police', b.x + Math.cos(b.yaw) * 2.9 * s, b.z - Math.sin(b.yaw) * 2.9 * s, b.yaw + Math.PI / 2 + s * 0.25); q.siren = true; q.keep = true; q.phys.controls.handbrake = true; g.reserved.add(q); this.blocks.push(q); }
  }
  /** Skill effects are read by the systems they belong to. */
  power(s: Skill) { return boost[s](this.l.skills[s]); }

  update(dt: number) {
    const g = this.g, pl = g.player, v = pl.vehicle, id = g.inside ? g.inside.room.id + (g.level ? '#' + g.level : '') : ''; this.l.hours += dt / 60; if (id !== this.room) this.setRoom(id); this.timing?.update(dt); if (this.timing && (g.input.hit('jump') || pl.dead)) { if (pl.dead) this.finish(false); else this.press(); }
    if (this.hold) this.rob(dt); if (this.people.length && g.combat.aiming && !this.home) this.cower();
    for (const p of this.people) { if (p.r.step(dt, p, () => p.y)) continue; if (p.hp <= 0) p.c.update(dt); }
    for (const p of [...this.people.filter((q) => q.hp > 0 && !q.r.busy), ...this.guests]) { if (p.c.busy) continue; p.t -= dt; if (p.every && p.t <= 0 && !p.c.acting) { p.t = 3 + rnd() * 5; p.c.act(p.every, 1); } if (!p.c.acting) p.c.play(p.clip); p.c.update(dt); } if (this.floor.length) { const k = Math.floor(g.time * 2) & 1; this.floor.forEach((f, i) => f.setEnabled(i === k)); }
    if (this.dancing && ((pl.speed > 0.5 && !g.partners.on) || v || pl.dead)) this.dancing = false; pl.dance = this.dancing; pl.fit = this.power('stamina'); pl.might = this.power('strength');
    this.drinks = Math.max(0, this.drinks - dt / 45); if (this.drinks > 2) g.camera.yaw += Math.sin(g.time * 1.3) * dt * 0.05 * this.drinks;
    if (!v && pl.speed > 5) this.grow('stamina', dt * 0.05); if (v?.kind === 'car' && Math.abs(v.speed) > 18) this.grow('driving', dt * 0.03); if (pl.crouch && pl.speed > 0.6) this.grow('stealth', dt * 0.07); const hit = g.combat.marked; if (hit && !this.wasHit) this.grow(g.combat.def.gun ? 'shooting' : 'strength', 0.5); this.wasHit = hit;
    if (this.job) this.work(dt); this.happen(dt); this.party(); this.roadblocks(dt); for (const p of PROPS) if (p.id in this.l.own) this.l.own[p.id] = clamp(this.l.own[p.id], 0, this.l.hours);
  }
}
