import { ALL_PLACES } from '../world/layout';
import { HOURS, isOpen } from '../game/underworld';

/** What each map symbol means. `kind` ties a line of the key to the symbols on the map. */
export interface KeyLine { kind: string; name: string; what: string; icon?: string; color?: string; letter?: string; dot?: boolean }
const L = (kind: string, name: string, what: string, icon?: string, o: Partial<KeyLine> = {}): KeyLine => ({ kind, name, what, icon, ...o });
export const KEY: { title: string; lines: KeyLine[] }[] = [
  { title: 'Now', lines: [
    L('you', 'You', 'Where you are and the way you face.', undefined, { color: '#ffffff' }), L('mission', 'Mission', 'Someone has work for you. The letter is their initial.', undefined, { color: '#ffc94d', letter: 'M' }), L('goal', 'Goal', 'Where to go next.', 'pin', { color: '#ff7a45' }), L('way', 'Your waypoint', 'The orange line leads here.', 'pin', { color: '#ff7a45' }),
    L('mine', 'Your vehicle', 'The vehicle you last brought out.', 'car', { color: '#3fc1b0' }), L('police', 'Police', 'Officers looking for you.', undefined, { color: '#5b9bff', dot: true }), L('enemy', 'Attackers and rivals', 'People fighting you, or racers.', undefined, { color: '#ff5a52', dot: true }), L('drop', 'Dropped weapon', 'Walk over it before it disappears.', undefined, { color: '#ffd36b', dot: true }) ] },
  { title: 'Shops and services', lines: [
    L('home', 'Your house', 'Sleep, save, change clothes and call up your vehicles.', 'home'), L('garage', 'Respray and mods', 'New paint, repairs and upgrades.', 'spray'), L('dealer', 'Car dealer', 'Buy cars, trucks and motorbikes. Street races start here too.', 'car'), L('arms', 'Weapons', 'Weapons, ammo and armour.', 'target'), L('clothes', 'Clothes', 'Buy new outfits.', 'clothes'),
    L('view', 'Viewpoints', 'Stop and look, or watch the sun rise or set.', 'eye', { color: '#ffd36b' }), L('cable', 'Cable car', 'Rides between Mirror Lake and the top of Mount Alba.', 'cable', { color: '#8fd4ff' }), L('palace', 'Great houses', 'Crown Palace, Villa Azure and Ember Lodge. Look around, join the roof party, or buy one.', 'home'), L('store', 'Corner store', 'Buy a snack, or rob the till.', 'cart'), L('diner', 'Diner', 'A meal restores health.', 'food'), L('hospital', 'Hospital', 'Three floors, and full treatment.', 'health'), L('mall', 'Shopping mall', 'Clothes, games and a food court on three floors.', 'clothes'), L('office', 'Office tower', 'Four floors of desks, servers and one tempting safe.', 'key'), L('estate', 'Estate agent', 'Buy businesses that earn money every hour.', 'key'), L('policehq', 'Police station', 'Turn yourself in here.', 'police') ] },
  { title: 'Going out', lines: [
    L('club', 'Nightclub', 'Dance-offs, drinks, and Sable of the Night Owls.', 'music'), L('party', 'Beach party', 'Dance by the sea at night.', 'music', { color: '#ff8ac0' }), L('casino', 'Casino', 'Slots, blackjack and roulette with game money.', 'dice'), L('bar', 'Bar', 'Drinks, darts and rumours about hidden gems.', 'glass'), L('hotel', 'Hotel', 'Rent a room and rest.', 'bed'), L('gym', 'Gym', 'Train strength and stamina.', 'gym'), L('skyline', 'Rooftop pool', 'Swim above the city. The party starts after dark.', 'glass') ] },
  { title: 'Adventure sports', lines: [
    L('skydive', 'Skydiving', 'Jump from 1,100 m, fly through rings and land on the beach target.', 'chute', { color: '#8fd4ff' }), L('paraglide', 'Paragliding', 'Fly from the summit of Mount Ember.', 'chute', { color: '#8fd4ff' }), L('surfshack', 'Surfing', 'Ride a breaking wave off the beach.', 'wave', { color: '#8fd4ff' }), L('divecentre', 'Scuba diving', 'Trips to a coral garden and a shipwreck full of sea life.', 'fish', { color: '#8fd4ff' }), L('jetski', 'Jet ski hire', 'A timed course with ramps.', 'wave', { color: '#8fd4ff' }) ] },
  { title: 'Work and crime', lines: [
    L('taxi', 'Taxi depot', 'Drive a taxi shift.', 'taxi'), L('depot', 'Deliveries', 'Parcel runs, and the hill climb race.', 'box'), L('bank', 'Bank', 'Rob the counter, or plan something bigger.', 'bank'), L('jewel', 'Jeweller', 'Smash the display cases.', 'gem'), L('chop', 'Chop shop', 'Sells stolen cars, no questions asked.', 'wrench'), L('gang', 'Gang corner', 'Talk to the gang for jobs, or fight for the corner.', 'skull', { color: '#f0b429' }) ] },
  { title: 'Races and travel', lines: [
    L('raceway', 'Race track', 'Circuit races, drifting and the Grand Prix.', 'flag'), L('airfield', 'Airfield', 'Buy aircraft, or race on the runway.', 'plane'), L('marina', 'Marina and docks', 'Buy boats and submarines, or take the ferry.', 'boat'), L('station', 'Train station', 'Ride the raised railway, or the monorail on Dino Island.', 'train'), L('centre', 'Visitor centre', 'Dino Island: photo rewards, captures and advice.', 'home', { color: '#8fd06a' }) ] },
];
const OF: Record<string, string> = { store1: 'store', store2: 'store', store3: 'store', viewlake: 'view', viewalba: 'view', viewwest: 'view', vieweast: 'view', azure: 'palace', lodge: 'palace', police: 'policehq', dinodock: 'marina', dinocentre: 'centre', rail1: 'station', rail2: 'station', mono1: 'station', mono2: 'station', mono3: 'station' };
/** The key line a place belongs to. */
export const kindOf = (id: string) => OF[id] ?? id;
export const lineOf = (kind: string) => { for (const g of KEY) for (const l of g.lines) if (l.kind === kind) return l; return null; };
const h2 = (n: number) => String(n).padStart(2, '0') + ':00';
/** Opening hours in words, or an empty string for places that never close. */
export function hoursOf(id: string, hour: number) { const h = HOURS[id]; return h ? `${isOpen(id, hour) ? 'Open now' : 'Closed now'}, ${h2(h[0])} to ${h2(h[1])}` : ''; }
export const nameOf = (id: string) => ALL_PLACES.find((p) => p.id === id)?.name ?? '';
