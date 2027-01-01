import { placeById, PARTY } from '../world/layout';
import { isOpen, HOURS } from './underworld';
import { coming, until } from './fixtures';
import { PARADE } from '../resort/parade';

/** Shortcuts: things to do, each with the places it leads to. Several places make a tour, one after the other. */
export interface Aim { name: string; note: string; icon: string; stops: string[]; live?: boolean }
export interface Group { title: string; aims: Aim[] }
const a = (name: string, note: string, icon: string, ...stops: string[]): Aim => ({ name, note, icon, stops });
export const GROUPS: Group[] = [
  { title: 'Adventure', aims: [a('Scuba diving', 'Coral garden and a shipwreck', 'fish', 'divecentre'), a('Paragliding', 'From the top of Mount Ember', 'chute', 'paraglide'), a('Hot air balloon', 'Over the hills at sunrise or sunset', 'chute', 'balloon'), a('Skydiving', 'Jump from 1,100 metres', 'chute', 'skydive'), a('Surfing', 'Ride a breaking wave', 'wave', 'surfshack'), a('Skiing and skating', 'Alba run, sledges and Mirror Lake', 'flag', 'snowhut'), a('Jet skis', 'A timed course with ramps', 'wave', 'jetski'), a('Snow sled', 'Down Mount Serac', 'flag', 'veypeak'), a('Zip line', 'From the green cliffs', 'flag', 'veyledge'), a('Car racing', 'Circuit, drift and Grand Prix', 'flag', 'raceway')] },
  { title: 'Rides and parks', aims: [a('Roller coaster and big wheel', 'Comet Fair', 'flag', 'halfair'), a('Water slides', 'Blue Canyon Water Park', 'wave', 'halwater'), a('Lantern balloons', 'Emberwood Vale', 'flag', 'haltale'), a('Volcano train and sea palace', 'Tideglass Harbour', 'boat', 'halsea'), a('Cable car', 'Up to the top of Mount Alba', 'cable', 'cable'), a('Cruise ship', 'Pool, lounge and open decks', 'boat', 'cruise')] },
  { title: 'Tours', aims: [a('Glass tunnel', 'Drive under the sea to Halcyon Isle', 'fish', 'glasswater'), a('Great bridges', 'Ternhead to Sylvara, Harpstring to Veyra Island', 'flag', 'ternhead', 'harp'), a('Castle tour', 'Morrowlight, Thornwick and Sunstone Palace', 'home', 'halcastle', 'mir:castle', 'lan:palace'), a('Wonders tour', 'Arena, pyramid, treasury, serpent temple and the Long Wall', 'eye', 'mir:arena', 'mir:pyramid', 'mir:rose', 'mir:serpent', 'mir:wall'), a('City sights', 'Tower, old lake and the cable car', 'tower', 'tower', 'viewlake', 'cable'), a('Two old cities', 'Canals, bazaar, stepwell and Moonrise Mahal', 'eye', 'lan:ponte', 'lan:bazaar', 'lan:well', 'lan:mahal')] },
  { title: 'Nature', aims: [a('Waterfall', 'The great falls of Emerald Hollow', 'eye', 'syl:hollow'), a('Jungle and forest', 'Sylvara, from Fernlight Lodge', 'eye', 'syl:lodge'), a('Animal safari', 'Elephants, giraffes and lions', 'eye', 'syl:wild'), a('Pandas', 'Whisper Bamboo', 'eye', 'syl:bamboo'), a('Dinosaurs', 'A wild park across the sea', 'home', 'dinocentre'), a('Snowy mountain', 'Mount Serac station', 'eye', 'veypeak'), a('White beach', 'Pearl Sands', 'flag', 'veypearl'), a('Lake and cherry trees', 'Petal Pond', 'flag', 'syl:petal'), a('Hidden waterfall', 'Obsidian Cove', 'flag', 'veycove')] },
  { title: 'Matches', aims: [a('Cricket', 'Bat for an over', 'ball', 'cricket'), a('Football', 'Penalty shoot-out', 'ball', 'football'), a('Tennis', 'First to five points', 'ball', 'tennis')] },
  { title: 'A night out', aims: [a('Nightclub', 'Dance at Club Neon', 'music', 'club'), a('Beach party', 'By the sea after dark', 'music', 'party'), a('Casino', 'Slots and card tables', 'dice', 'casino'), a('Rooftop pool', 'Swim above the city', 'glass', 'skyline'), a('Wizard castle', 'Thornwick Castle', 'home', 'mir:castle')] },
];
export const stopAt = (id: string): { id: string; name: string; x: number; z: number } => { if (id === 'party') return { id, name: 'Sunset Beach party', x: PARTY.x, z: PARTY.z }; const p = placeById(id); return { id, name: p.name, x: p.x, z: p.z }; };
/** What is on now or starts soon. */
export function happening(hour: number): Aim[] {
  const out: Aim[] = coming(hour).map((q) => ({ ...a(q.f.name, `${until(q.wait)}. Prizes are doubled during the match`, 'ball', q.f.id), live: !q.wait })); const at = (from: number, to: number) => (hour >= from && hour < to ? 0 : (from - hour + 24) % 24);
  const parade = at(PARADE.from, PARADE.to); if (parade <= 3) out.push({ ...a('Lantern Parade', `${until(parade)}, on Halcyon Isle`, 'flag', 'halcastle'), live: !parade }); const fire = at(19.2, 22.5); if (fire <= 3) out.push({ ...a('Castle fireworks', `${until(fire)}, on Halcyon Isle`, 'star', 'halcastle'), live: !fire });
  const party = isOpen('party', hour) ? 0 : (HOURS.party[0] - hour + 24) % 24; if (party <= 3) out.push({ ...a('Beach party', until(party), 'music', 'party'), live: !party }); const sun = at(17, 19); if (sun <= 2) out.push({ ...a('Sunset', `${until(sun)}. Best from the western viewpoint`, 'eye', 'viewwest'), live: !sun });
  return out.sort((p, q) => Number(q.live) - Number(p.live)).slice(0, 5);
}
