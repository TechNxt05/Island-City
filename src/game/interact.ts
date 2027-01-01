import type { IsleId } from '../world/trip';
import type { Game } from './game';
import { PARKS } from '../resort/isleplan';
import { VEY_SPOTS } from '../veyra/plan';
import { ALL_PLACES, ROOF, type Place } from '../world/layout';
import { FRONT } from '../world/parade';
import { nearestDoor } from '../world/doorsteps';
import { homeOf } from '../world/homesteads';
import { MEAL } from './state';
import { isOpen, opens } from './underworld';
import type { SportId } from './sportRules';
import { WEAPONS } from './weapons';
import { dist2 } from '../core/math';
import { nestById } from './nestRules';
import { BEACH_HOTEL } from '../world/country';

/** Where the glass doors to the pool are. */
const SEA_DOOR = BEACH_HOTEL.hotel.z + 9.4;

export interface Option { text: string; run: () => void }
/** Works out what the E key does where the player stands. */
export class Interact {
  constructor(private g: Game) {}
  private place(p: Place): Option | null {
    const g = this.g, v = g.player.vehicle, m = g.menus, hot = g.police.wanted.stars > 0, enter = (id: string, text: string): Option | null => (v ? null : { text, run: () => (hot ? g.toast('Lose the police first', 'bad') : g.enterRoom(id)) }), busy = !!g.story.run;
    const race = (id: string) => ({ name: 'Races', note: 'Pick an event and earn prize money.', run: () => m.raceList(id) }), ok = (o: Option): Option => (busy ? { text: o.text, run: () => g.toast('Finish your mission first', 'bad') } : o);
    const trip = g.travel.board(p.id); if (trip) return ok(trip);
    const door = (id: string, text: string) => (isOpen(id, g.sky.hour) ? text : `${p.name} is closed. Wait until ${opens(id).slice(-5)}`);
    const sport = { skydive: 'sky', paraglide: 'para', surfshack: 'surf', divecentre: 'dive', jetski: 'ski' }[p.id] as SportId | undefined; if (sport) return v ? null : ok({ text: p.name, run: () => g.sports.menu(sport) });
    if (p.id === 'snowhut') return v ? null : ok({ text: p.name, run: () => g.sports.snow.menu() });
    if (p.id === 'cricket' || p.id === 'football' || p.id === 'tennis') { const id = p.id; return v ? null : ok({ text: p.name, run: () => g.sports.match.menu(id) }); } if (p.id === 'tower') return v ? null : ok({ text: 'Take the tower lift', run: () => g.scenic.tower(0) });
    const look = g.scenic.view(p.id); if (look) return v ? null : ok({ text: look.name, run: () => g.scenic.menu(look) }); if (p.id === 'cable') return v ? null : ok({ text: 'Ride the cable car', run: () => g.scenic.board(0) });
    const nest = nestById(p.id); if (nest) return v ? null : ok({ text: nest.name, run: () => g.nests.menu(nest) });
    const great = g.homes.find(p.id); if (great) return v ? null : ok({ text: great.name, run: () => g.homes.menu(great) });
    if (p.id.endsWith('clinic')) return v ? null : ok({ text: `Enter ${p.name}`, run: () => (hot ? g.toast('Lose the police first', 'bad') : g.enterRoom('hospital', undefined, p.name)) });
    if (p.id.endsWith(':airport')) { const id = p.id.split(':')[0] as IsleId; return v || !g.airstrips.ready(id) ? null : ok({ text: p.name, run: () => m.choose(p.name, [...g.skyport.flights(id), ...g.travel.tickets('flight', id), g.travel.shuttle(id, false)]) }); }
    if (p.id.startsWith('hal')) return v || !g.resort.halcyon ? null : p.id === 'halcastle' ? { text: 'Morrowlight Castle', run: () => g.resort.halcyon!.dock() } : p.id === 'haldock' ? { text: 'Halcyon Isle', run: () => g.resort.halcyon!.dock() } : { text: p.name, run: () => g.resort.halcyon!.menu(PARKS.find((q) => 'hal' + q.id === p.id)) };
    if (p.id.startsWith('vey')) return v || !g.resort.veyra ? null : { text: p.name, run: () => g.resort.veyra!.menu(VEY_SPOTS.find((q) => 'vey' + q.id === p.id)) };
    if (p.id.includes(':')) return v ? null : g.resort.lands.here(p.id);
    if (p.id === 'cruise') return v ? null : ok({ text: 'Board the cruise ship', run: () => void g.resort.visit() });
    switch (p.id) {
      case 'home': return v ? null : { text: 'Your house', run: () => m.choose('Your house', [{ name: 'Go inside', note: 'Sleep, save or change clothes.', run: () => (hot ? g.toast('Lose the police first', 'bad') : g.enterRoom('home')) }, { name: 'Your garage', note: 'Walk among your cars, and customise them on the turntable.', run: () => (hot ? g.toast('Lose the police first', 'bad') : g.enterRoom('showroom')) }, { name: 'Your vehicles', note: 'Bring one here or sell it.', run: () => m.owned() }]) };
      case 'garage': return { text: 'Respray & Mods', run: () => (v ? m.garage() : m.choose('Respray & Mods', [{ name: 'Your garage', note: 'Walk among your cars, and customise them on the turntable.', run: () => (hot ? g.toast('Lose the police first', 'bad') : g.enterRoom('showroom')) }])) };
      case 'dealer': return { text: 'Island Motors', run: () => m.choose('Island Motors', [{ name: 'Buy a vehicle', note: 'Cars, trucks and motorbikes.', run: () => m.dealer('land') }, ...(busy ? [] : [race('dealer')])]) };
      case 'hospital': return enter('hospital', 'Enter the hospital'); case 'diner': return enter('diner', 'Enter the diner'); case 'clothes': return enter('clothes', 'Enter the shop');
      case 'police': return hot && !v ? { text: 'Turn yourself in', run: () => g.bus.emit('busted', undefined) } : null;
      case 'taxi': return g.jobs.kind === 'taxi' ? { text: 'End your taxi shift', run: () => g.jobs.stop('Shift over') } : ok({ text: 'Start a taxi shift', run: () => { if (v?.def.id !== 'taxi') { if (v) g.toggleVehicle(); const t = g.fleet.spawnAt('taxi', p.x + 9, p.z, 0); t.keep = true; g.board(t); g.camera.cut(); } g.jobs.startTaxi(); } });
      case 'depot': return ok({ text: 'Harbour Freight', run: () => m.choose('Harbour Freight', [{ name: 'Delivery run', note: 'Four parcels around the island in any car.', run: () => g.jobs.startDelivery() }, race('depot')]) });
      case 'raceway': return ok({ text: 'Island Raceway', run: () => m.raceList('raceway') });
      case 'airfield': return { text: 'Airfield', run: () => m.choose('Airfield', [{ name: 'Buy an aircraft', note: 'Helicopters and planes.', run: () => m.dealer('air') }, ...(busy ? [] : [...g.skyport.flights('main'), race('airfield'), ...g.travel.tickets('flight')])]) };
      case 'arms': return v ? null : { text: 'Harbour Arms', run: () => (hot ? g.toast('Lose the police first', 'bad') : m.arms()) };
      case 'marina': return { text: 'Marina', run: () => m.choose('Marina', [{ name: 'Buy a boat', note: 'Boats, jet skis and submarines.', run: () => m.dealer('sea') }, ...(busy ? [] : [...g.skyport.ferries(), ...g.travel.tickets('ferry')])]) };
      case 'bank': return v ? null : { text: door('bank', 'Enter Island Bank'), run: () => g.life.door('bank', 'bank') }; case 'jewel': return v ? null : { text: door('jewel', 'Enter Tidewater Jewels'), run: () => g.life.door('jewel', 'jewel') };
      case 'store1': case 'store2': case 'store3': return v ? null : { text: 'Enter the corner store', run: () => g.life.door(p.id, 'store') };
      case 'office': return enter('office', 'Enter Meridian Tower'); case 'mall': return enter('mall', 'Enter the Galleria');
      case 'seaside': return enter('seaside', 'Enter the Saltwind Hotel'); case 'bakery': case 'noodle': case 'pharmacy': case 'books': case 'records': case 'arcade': case 'petshop': case 'club': case 'casino': case 'bar': case 'hotel': case 'gym': return v ? null : { text: door(p.id, `Enter ${p.name}`), run: () => g.life.door(p.id, p.id) };
      case 'estate': return { text: 'Island Estates', run: () => g.lifeMenus.estate() }; case 'chop': return g.life.sell() ?? (v ? null : { text: 'Chop shop', run: () => g.toast('Bring a stolen car here to sell it', 'info') });
      case 'skyline': return v ? null : { text: 'Take the lift to the rooftop pool', run: () => (hot ? g.toast('Lose the police first', 'bad') : this.lift(true)) };
      case 'rail1': case 'rail2': case 'mono1': case 'mono2': case 'mono3': { const r = p.id.startsWith('rail') ? g.rail : g.isle.mono, name = { rail1: 'Foundry Street', rail2: 'Harbour Road', mono1: 'Visitor centre', mono2: 'Lagoon lookout', mono3: 'Island dock' }[p.id], i = r?.line.stops.findIndex((q) => q.name === name) ?? -1; return v || !r || i < 0 ? null : { text: 'Go up to the platform', run: () => r.up(i) }; }
      case 'dinodock': return ok({ text: 'Island dock', run: () => m.choose('Island dock', [...g.travel.tickets('ferry', 'dino'), ...g.travel.tickets('seaplane', 'dino'), g.travel.shuttle('dino', true)]) }); case 'dinocentre': return ok({ text: 'Visitor centre', run: () => g.isle.park.menu() });
    }
    return null;
  }
  /** The front door of a village cottage. */
  private knock(): Option | null { const g = this.g, p = g.player.pos, q = g.player.vehicle ? null : nearestDoor(p.x, p.z, 2); if (!q || Math.abs(p.y - q.y) > 1.6) return null; return { text: q.open ? `Enter ${q.name}` : `Knock at ${q.name}, home of ${homeOf(q.id)!.name}`, run: () => { if (g.police.wanted.stars > 0) return g.toast('Lose the police first', 'bad'); if (!q.open) g.audio.knock(); g.enterRoom(q.id, undefined, q.name); } }; }
  /** The lift back down from the rooftop pool. */
  private roof(): Option | null { const g = this.g, p = g.player.pos, h = g.player.vehicle || p.z < 600 || p.z > 700 ? null : FRONT.find((q) => dist2(p.x, p.z, q.x, q.z) < 2.4); if (h) return { text: `Enter the ${h.name}`, run: () => (g.police.wanted.stars > 0 ? g.toast('Lose the police first', 'bad') : g.enterRoom(h.id)) }; if (!g.player.vehicle && dist2(p.x, p.z, BEACH_HOTEL.hotel.x, SEA_DOOR) < 2.4) return { text: 'Go into the hotel', run: () => (g.police.wanted.stars > 0 ? g.toast('Lose the police first', 'bad') : g.enterRoom('seaside')) }; if (g.player.vehicle || Math.abs(p.y - ROOF.y) > 3 || dist2(p.x, p.z, ROOF.x + ROOF.lift.x, ROOF.z + ROOF.lift.z) > 2.4) return null; return { text: 'Take the lift down', run: () => this.lift(false) }; }
  private lift(up: boolean) { const g = this.g; g.audio.click(); void g.hud.fade('', up ? 'Skyline rooftop' : 'Street level', '', () => { if (up) g.player.teleport({ x: ROOF.x + ROOF.lift.x - 1, y: ROOF.y + 0.1, z: ROOF.z + ROOF.lift.z }, -Math.PI / 2); else g.player.teleport({ x: 0, y: g.groundAt(0, 290) + 0.1, z: 290 }, Math.PI); g.camera.cut(); }, 500); }
  private room(): Option | null {
    const g = this.g, i = g.inside!, r = i.room, p = g.player.pos, s = r.spots.find((q) => (q.f ?? 0) === g.level && dist2(q.x, q.z, p.x, p.z) < 2.2); if (!g.level && dist2(r.exit.x, r.exit.z, p.x, p.z) < 1.6 && (r.id !== 'jail' || g.life.unlocked)) return { text: 'Leave', run: () => g.leaveRoom() }; if (r.id === 'nest') return g.nests.option(); const car = r.id === 'showroom' ? g.showroom.option() : null; if (car) return car; if (!s) return null;
    const pay = (n: number, hp: number, msg: string) => { if (g.player.health >= 100) return g.toast('You are already in good shape', 'info'); if (!g.state.spend(n)) return g.toast('Not enough money', 'bad'); g.player.health = Math.min(100, g.player.health + hp); g.audio.cash(); g.toast(msg, 'good'); };
    if (s.id === 'floors') return { text: s.text, run: () => g.menus.choose('Which floor?', r.floors!.map((f, i) => ({ name: `${i ? 'Floor ' + i : 'Ground floor'}: ${f.name}`, note: i === g.level ? 'You are here' : f.about, run: () => { if (i !== g.level) g.liftTo(i); } })).concat(((h) => (h ? [{ name: 'Roof terrace', note: 'The party is up here', run: () => g.homes.up(h) }] : []))(g.homes.find(r.id)))) };
    if (s.id === 'pooldoor') return { text: s.text, run: () => { g.audio.click(); void g.hud.fade('', 'Pool garden', '', () => g.goOut({ x: BEACH_HOTEL.hotel.x, y: g.groundAt(BEACH_HOTEL.hotel.x, SEA_DOOR + 1.6) + 0.1, z: SEA_DOOR + 1.6 }, 0), 400); } };
    if (g.homes.find(r.id)) { const o = g.homes.spot(r.id, s.id, s.text); if (o) return o; }
    if (r.people && !['meal', 'heal', 'shop', 'wardrobe'].includes(s.id)) return g.life.spot(r.id, s.id, s.text, s); return { text: s.text, run: { sleep: () => g.sleep(), wardrobe: () => g.menus.wardrobe(false), shop: () => g.menus.wardrobe(true), meal: () => pay(MEAL, 50, 'That hit the spot'), heal: () => pay(60, 100, 'Good as new'), lift: () => g.enterRoom('showroom'), up: () => ('suite' in g.state.d.life.own ? g.enterRoom('suite') : g.toast('The lift goes to the Bayview penthouse. Buy it from Island Estates.', 'info')) }[s.id]! };
  }
  /** The available action, if any. */
  find(): Option | null {
    const g = this.g, f = g.focus, v = g.player.vehicle; if (!g.player.dead) { const d = g.partners.option() ?? g.romance.life.option() ?? g.balloons.option(); if (d) return d; } if (g.player.deck) return g.player.dead ? null : g.sea.option() ?? g.manners.option(); if (g.player.dead || g.races.active || (v && Math.abs(v.speed) > 3)) return null; const yard = g.inside ? null : g.garage.option(); if (yard) return yard; if (g.inside) return this.room() ?? g.manners.option() ?? g.pets.option() ?? g.romance.beside(); const beside = v ? null : g.manners.first() ?? g.entry.option(true); if (beside) return beside; const t = (v ? null : g.skyport.option()) ?? g.sports.option() ?? g.trainOption() ?? (v ? null : g.manners.first()) ?? this.roof() ?? this.knock() ?? g.homes.option() ?? g.scenic.option() ?? g.resort.option() ?? g.romance.option(); if (t) return t;
    if (v) { const d = g.drops.near(v.radius + 3.5); if (d) return { text: `Pick up the ${WEAPONS[d.id].name.toLowerCase()}`, run: () => g.drops.take(d) }; }
    const r = v ? 7 : 3; if (!g.story.run && !g.police.wanted.stars) for (const m of g.story.open) { const p = g.story.marker(m); if (dist2(p.x, p.z, f.x, f.z) < r) return { text: `Start mission: ${m.name}`, run: () => g.story.begin(m.id) }; }
    for (const p of ALL_PLACES) if (dist2(p.x, p.z, f.x, f.z) < r) { const o = this.place(p); if (o) return o; } return (g.isle.here ? g.isle.park.option() : g.life.street()) ?? (v ? null : g.bonnet.option() ?? g.beach.option() ?? g.manners.option() ?? g.entry.option(false) ?? g.sports.snow.option(true) ?? g.pets.option() ?? g.romance.beside());
  }
  update() {
    const g = this.g; if (g.life.timing) { g.hud.prompt = { key: 'E', text: 'Stop the marker inside the zone' }; if (g.input.hit('interact')) g.life.press(); return; }
    const o = this.find(), v = g.player.vehicle; if (o) { g.hud.prompt = { key: 'E', text: o.text }; if (g.input.hit('interact')) o.run(); return; }
    g.hud.prompt = !g.input.locked && !g.input.gamepad && !g.input.touching && g.time - g.startedAt < 12 && !v ? { key: 'Click', text: 'Look around with the mouse' } : null;
  }
}
