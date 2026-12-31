import type { Game } from '../game/game';
import { cash } from './hud';
import { el } from './menus';
import { ALL_PLACES, PLACES } from '../world/layout';
import { GANGS, GANG_IDS, HOURS, INCOME_CAP, PROPS, SKILLS, bail, collect, isOpen, mood, owed, rank, type GangId, type Skill } from '../game/underworld';
import { BETS, Blackjack, REDS, REELS, cardName, roll, roulettePay, slotPay, spin, total, type Wager } from '../game/casino';
import { dist2 } from '../core/math';

/** Phone, businesses, gang talk, jail and the casino tables. */
export class LifeMenus {
  private bet = BETS[0];
  constructor(private g: Game) {}
  private poor() { this.g.toast('Not enough money', 'bad'); }
  phone() {
    const g = this.g, l = g.state.d.life, m = g.menus, due = owed(l), job = g.life.busy ? g.life.job : null;
    m.handset([
      { icon: 'car', tint: '#2f8f84', name: 'Vehicles', note: 'Bring one here or sell it.', run: () => m.owned() }, { icon: 'taxi', tint: '#c99318', name: 'Cab', note: 'Go straight to any place you know.', run: () => this.cab() }, { icon: 'pin', tint: '#d85a2c', name: 'Go to', note: 'Rides, tours, sports, matches, nature: pick one and the way is shown.', run: () => m.pause('map') },
      { icon: 'chute', tint: '#3a7fc4', name: 'Sports', note: 'Skydive, paraglide, surf, scuba dive or race a jet ski.', run: () => g.sports.app() }, { icon: 'skull', tint: '#6a4a9c', name: 'Rook', note: 'Car orders, smuggling and bounties.', run: () => this.fixer() }, { icon: 'key', tint: '#4e8a3c', name: 'Business', note: 'What you own and what is for sale.', run: () => this.estate() },
      { icon: 'star', tint: '#b8415c', name: 'About you', note: `${rank(l.respect)}. Skills and gang standing.`, run: () => this.about() }, { icon: 'music', tint: '#a2458f', name: 'What is on', note: 'Opening hours around the island.', run: () => this.hours() }, { icon: 'heart', tint: '#c2477a', name: 'People', note: 'Who you know, and where to find them.', run: () => g.romance.people() }, { icon: 'flag', tint: '#49566f', name: 'Missions', note: 'What you can do next.', run: () => m.pause('missions') },
    ], [...(due ? [{ text: `Your businesses have ${cash(due)} ready to collect`, run: () => this.estate() }] : []), ...(job ? [{ text: `Current job: ${job.text}. Tap here to give it up.`, run: () => g.life.endJob(false, 'Job dropped') }] : [])]);
  }
  private cab() {
    const g = this.g, f = g.focus; if (g.life.busy || g.isle.here || g.player.vehicle) return g.toast(g.isle.here ? 'No cabs out here' : g.player.vehicle ? 'Get out of your vehicle first' : 'Finish what you are doing first', 'bad'); g.menus.choose('Call a cab', PLACES.map((p) => { const d = dist2(p.x, p.z, f.x, f.z), c = 8 + Math.round(d * 0.05); return { d, name: p.name, note: `${cash(c)}, ${Math.round(d)} m away`, run: () => { if (!g.state.spend(c)) return this.poor(); g.audio.cash(); void g.hud.fade('', p.name, '', () => { g.player.teleport({ x: p.x, y: g.groundAt(p.x, p.z) + 0.1, z: p.z }, p.yaw); g.camera.cut(); g.life.pass(0.3); g.sky.hour = (g.sky.hour + 0.3) % 24; }, 500); } }; }).filter((q) => q.d > 40).sort((a, b) => a.d - b.d));
  }
  private jobs(gang?: GangId) { const L = this.g.life; return [{ name: 'Car order', note: 'Steal a set model. Undamaged cars pay more.', run: () => L.startBoost(gang) }, { name: 'Smuggling run', note: '$2,600. You need a boat or an aircraft.', run: () => L.startSmuggle(gang) }, { name: 'Bounty', note: '$2,200, or more if the target is asleep.', run: () => L.startBounty(gang) }]; }
  private fixer() { this.g.menus.choose('Rook', this.jobs()); }
  gang(id: GangId) {
    const g = this.g, l = g.state.d.life, q = GANGS[id], own = l.turf.includes(id); g.menus.choose(`${q.name}: ${mood(l.gangs[id])}`, [...this.jobs(id), ...(own ? [] : [{ name: 'Challenge them for this corner', note: 'Two waves. Win and the corner pays you every hour.', run: () => g.life.startTurf(id) }]), ...(l.gangs[id] < 0 ? [{ name: 'Make peace', note: `${cash(800)} settles things.`, run: () => { if (!g.state.spend(800)) return this.poor(); l.gangs[id] = 5; g.toast('You are on good terms again', 'good'); } }] : [])]);
  }
  estate() {
    const g = this.g, st = g.state, l = st.d.life, w = el('div'), due = owed(l), gr = el('div', '', { cls: 'grid' }); w.append(el('p', `Each business stores up to ${INCOME_CAP} hours of income. An hour in the game is a minute of play.`), el('button', due ? `Collect ${cash(due)}` : 'Nothing to collect yet', { cls: 'btn go', dis: !due, on: () => { st.earn(collect(l)); g.audio.cash(); void g.save(); this.estate(); } })); gr.style.marginTop = '16px';
    for (const p of PROPS) { const has = p.id in l.own; gr.append(el('button', `<b>${p.name}</b><span>${p.note}</span><span>${cash(p.hourly)} an hour</span><em>${has ? 'Yours' : cash(p.price)}</em>`, { cls: 'card' + (has ? ' on' : st.money < p.price ? ' no' : ''), dis: has, on: () => { if (!isOpen('estate', g.sky.hour)) return g.toast('Island Estates answers between 08:00 and 20:00', 'info'); if (!st.spend(p.price)) return this.poor(); l.own[p.id] = l.hours; g.life.respect(20); g.audio.win(); void g.save(); this.estate(); } })); } w.append(gr, el('h3', 'Homes'), g.nests.list()); g.menus.shell('Businesses', w);
  }
  about() {
    const l = this.g.state.d.life, w = el('div', `<h3>${rank(l.respect)}</h3><p>${Math.round(l.respect)} respect. Missions, jobs and good deeds raise it.</p><h3>Skills</h3>`); for (const [k, s] of Object.entries(SKILLS) as [Skill, { name: string; note: string }][]) w.append(el('div', `<div class="k">${s.name}<small>${s.note}</small></div><div class="skill"><div class="meter"><i style="width:${Math.round(l.skills[k])}%"></i></div></div>`, { cls: 'row' })); w.append(el('h3', 'Gangs')); for (const id of GANG_IDS) w.append(el('div', `<div class="k">${GANGS[id].name}</div><div>${l.turf.includes(id) ? 'You run their corner' : mood(l.gangs[id])}</div>`, { cls: 'row' })); this.g.menus.shell('About you', w);
  }
  private hours() { const g = this.g, h = (n: number) => String(n).padStart(2, '0') + ':00', row = (n: string, id: string) => `<tr><td>${n}</td><td>${h(HOURS[id][0])} to ${h(HOURS[id][1])}${isOpen(id, g.sky.hour) ? ', open now' : ''}</td></tr>`; g.menus.shell('What is on', el('div', `<table>${Object.keys(HOURS).map((id) => row(id === 'party' ? 'Sunset Beach party' : ALL_PLACES.find((p) => p.id === id)!.name, id)).join('')}</table><p style="margin-top:14px">Everything else is open day and night.</p>`)); }
  /** Shown after an arrest with three stars or more. Closing it pays bail. */
  jail(stars: number) {
    const g = this.g, st = g.state, c = bail(stars, st.money); let chosen = false; const pick = (f: () => void) => () => { chosen = true; g.menus.close(); f(); }, w = el('div', '', { cls: 'grid' }); w.append(el('button', `<b>Pay bail</b><span>Leave now.</span><em>${cash(c)}</em>`, { cls: 'card', on: pick(() => { st.lose(c); g.audio.cash(); }) }), el('button', `<b>Serve your time</b><span>${stars * 12} hours pass and you lose your armour. It costs nothing.</span>`, { cls: 'card', on: pick(() => g.life.sentence(stars)) }), el('button', '<b>Break out</b><span>Pick the lock and slip past the guard. The police will come after you.</span>', { cls: 'card', on: pick(() => g.life.breakOut()) })); g.menus.shell('Under arrest', w, { close: () => { if (!chosen) st.lose(c); } });
  }

  // ---- Casino. Game money only. -------------------------------------------
  private table(name: string, body: HTMLElement) { const w = el('div', '<p>This uses game money only. It cannot be bought or cashed out.</p>'), b = el('div', '', { cls: 'bets' }); b.append(el('span', 'Bet')); for (const n of BETS) b.append(el('button', cash(n), { cls: 'btn' + (n === this.bet ? ' on' : ''), on: () => { this.bet = n; for (const q of b.querySelectorAll('.btn')) q.classList.toggle('on', q.textContent === cash(n)); } })); w.append(b, body); this.g.menus.shell(name, w); }
  /** Keeps the balance in the menu header current. */
  private money() { const e = document.querySelector('.panel header .cash'); if (e) e.textContent = cash(this.g.state.money); }
  private stake(n = this.bet) { if (!this.g.state.spend(n)) { this.poor(); return false; } this.money(); return true; }
  private pays(n: number) { if (n) { this.g.state.earn(n); this.g.state.d.earned -= n; this.g.audio.cash(); } this.money(); }
  slots() {
    const w = el('div', '', { cls: 'felt' }), face = el('div', REELS.map((r) => `<span>${r.s}</span>`).slice(0, 3).join(''), { cls: 'reels' }), msg = el('p', 'Three the same wins. Two cherries return your bet.'); let going = false; const go = el('button', 'Spin', { cls: 'btn go', on: () => { if (going) return; const bet = this.bet; if (!this.stake(bet)) return; going = true; const r = spin(); let n = 0; const t = setInterval(() => { n++; const s = [...face.children]; s.forEach((e, i) => { e.textContent = n > 5 + i * 5 ? REELS[r[i]].s : REELS[Math.floor(Math.random() * 5)].s; }); if (n % 3 === 0) this.g.audio.click(); if (n > 16) { clearInterval(t); going = false; const p = slotPay(r) * bet; this.pays(p); msg.textContent = p > bet ? `You win ${cash(p)}` : p ? 'Your bet is returned' : 'No win this time'; } }, 60); } }); w.append(face, msg, go); this.table('Slots', w);
  }
  roulette() {
    const w = el('div', '', { cls: 'felt' }), out = el('div', '–', { cls: 'ball' }), msg = el('p', 'Choose where to put your bet.'), gr = el('div', '', { cls: 'nums' }); let going = false; const place = (k: Wager) => () => { if (going) return; const bet = this.bet; if (!this.stake(bet)) return; going = true; const n = roll(); let i = 0; const t = setInterval(() => { const s = ++i > 18 ? n : roll(); out.textContent = String(s); out.className = 'ball ' + (s === 0 ? 'g' : REDS.has(s) ? 'r' : 'b'); if (i > 18) { clearInterval(t); going = false; const p = roulettePay(k, n) * bet; this.pays(p); msg.textContent = p ? `${n}. You win ${cash(p)}` : `${n}. No win this time`; } }, 70); };
    for (let n = 0; n <= 36; n++) gr.append(el('button', String(n), { cls: n === 0 ? 'g' : REDS.has(n) ? 'r' : 'b', on: place(n) })); const side = el('div', '', { cls: 'bets' }); for (const [t, k] of [['Red', 'red'], ['Black', 'black'], ['Odd', 'odd'], ['Even', 'even'], ['1 to 18', 'low'], ['19 to 36', 'high']] as [string, Wager][]) side.append(el('button', t, { cls: 'btn', on: place(k) })); w.append(out, msg, side, gr); this.table('Roulette', w);
  }
  blackjack() {
    const w = el('div', '', { cls: 'felt' }), hand = el('div'), acts = el('div', '', { cls: 'bets' }); let h: Blackjack | null = null; const cards = (l: { r: number; s: number }[], hide = false) => l.map((c, i) => `<span class="pc${c.s === 1 || c.s === 2 ? ' r' : ''}">${hide && i ? '?' : cardName(c)}</span>`).join('');
    const draw = () => { acts.innerHTML = ''; if (!h) hand.innerHTML = '<p>Get closer to 21 than the dealer without going over.</p>'; else { hand.innerHTML = `<h3>Dealer${h.over ? ` ${total(h.dealer)}` : ''}</h3><div>${cards(h.dealer, !h.over)}</div><h3>You ${total(h.me)}</h3><div>${cards(h.me)}</div>${h.over ? `<p>${{ win: `You win ${cash(h.payout)}`, blackjack: `Blackjack, ${cash(h.payout)}`, push: 'A draw. Your bet is returned.', lose: 'The dealer wins' }[h.result!]}</p>` : ''}`; } if (!h || h.over) acts.append(el('button', 'Deal', { cls: 'btn go', on: () => { if (!this.stake()) return; h = new Blackjack(this.bet); end(); } })); else acts.append(el('button', 'Hit', { cls: 'btn go', on: () => { h!.hit(); end(); } }), el('button', 'Stand', { cls: 'btn', on: () => { h!.stand(); end(); } }), el('button', 'Double', { cls: 'btn', dis: h.me.length !== 2 || this.g.state.money < h.bet, on: () => { if (!this.stake(h!.bet)) return; h!.double(); end(); } })); }, end = () => { if (h!.over) this.pays(h!.payout); draw(); };
    draw(); w.append(hand, acts); this.table('Blackjack', w);
  }
}
