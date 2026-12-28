import { at } from '../dino/layout';
import type { VehicleClass } from '../entities/vehicleDefs';

export interface Spot { x: number; z: number; y?: number }
export interface Line { who: string; text: string }
export type Need = 'any' | 'foot' | 'mission' | VehicleClass;
export type Step =
  | { t: 'talk'; lines: Line[] }
  | { t: 'go'; to: Spot; r?: number; need?: Need; text: string; time?: number; stop?: boolean }
  | { t: 'board'; id: string; at: Spot; yaw: number; paint?: string; text: string; crime?: boolean }
  | { t: 'points'; pts: Spot[]; r?: number; need?: Need; text: string; time?: number; ring?: boolean }
  | { t: 'collect'; pts: Spot[]; r?: number; need?: Need; text: string; time?: number }
  | { t: 'stars'; n: number }
  | { t: 'escape'; text: string }
  | { t: 'hunt'; id: string; at: Spot; paint: string; text: string; time?: number }
  | { t: 'race'; race: string; text: string }
  /** Something done on Dino Island: photograph or put to sleep each listed animal. */
  | { t: 'note'; kind: 'photo' | 'sedate' | 'spot' | 'clear'; ids: string[]; near: Spot; text: string; time?: number; crew?: number };
export interface Mission { id: string; name: string; giver: string; at: string; intro: string; steps: Step[]; reward: number; needs?: string[] }

const say = (who: string, ...text: string[]): Step => ({ t: 'talk', lines: text.map((q) => ({ who, text: q })) });

export const MISSIONS: Mission[] = [
  { id: 'fresh', name: 'Fresh Start', giver: 'Maya', at: 'home', intro: 'Collect your first car and take it to the garage.', reward: 300, steps: [
    say('Maya', 'Morning! Welcome to the island. It is Maya, from the garage in town.', 'I left you a car outside the house. It is not pretty, but it starts.'), { t: 'board', id: 'sedan', at: { x: -262, z: -204 }, yaw: -Math.PI / 2, paint: '#8d95a5', text: 'Get in the grey car' }, { t: 'go', to: { x: -240, z: 283 }, need: 'any', r: 8, stop: true, text: 'Drive to Respray & Mods' }, say('Maya', 'Still in one piece. I am impressed.', 'I have work if you want it. Look for the coloured letters on your map.')] },
  { id: 'crates', name: 'Hot Delivery', giver: 'Maya', at: 'garage', intro: 'Three deliveries across town, against the clock.', reward: 700, needs: ['fresh'], steps: [
    say('Maya', 'A supplier let me down. I need three crates delivered before lunch.', 'Take the van. Parts are fragile, so mind the lamp posts.'), { t: 'board', id: 'van', at: { x: -252, z: 283 }, yaw: Math.PI / 2, paint: '#ef7d34', text: 'Get in the orange van' }, { t: 'points', pts: [{ x: 66, z: -20 }, { x: 246, z: 100 }, { x: -66, z: 340 }], r: 7, need: 'mission', time: 150, text: 'Deliver the crates' }, say('Maya', 'All three? In this traffic? Here is your cut.')] },
  { id: 'exhaust', name: 'Loud Exhaust', giver: 'Dex', at: 'dealer', intro: 'Repossess a sports car, and shake off the police.', reward: 1500, needs: ['crates'], steps: [
    say('Dex', 'You drive for Maya, right? I am Dex. I run the night races.', 'A customer stopped paying for his Viento. I want it back. He will not be happy.'), { t: 'board', id: 'sports', at: { x: 184.6, z: 218 }, yaw: Math.PI, paint: '#7b52c7', text: 'Take the purple Viento downtown', crime: true }, { t: 'stars', n: 2 }, { t: 'escape', text: 'Lose the police' }, { t: 'go', to: { x: 240, z: 283 }, need: 'mission', r: 8, stop: true, text: 'Bring the Viento to Island Motors' }, say('Dex', 'Not a scratch. Well, hardly a scratch.', 'Come race with us. You have the hands for it.')] },
  { id: 'street', name: 'Street Legal', giver: 'Dex', at: 'dealer', intro: 'Beat Dex and his crew around the city.', reward: 2000, needs: ['exhaust'], steps: [say('Dex', 'City loop, two laps, no rules worth mentioning.', 'Bring something quick. Win and the money is yours.'), { t: 'race', race: 'downtown', text: 'Win the street race' }, say('Dex', 'I let you win. Obviously.')] },
  { id: 'trail', name: 'Paper Trail', giver: 'Officer Cole', at: 'police', intro: 'Stop a getaway car before it leaves the island.', reward: 2500, needs: ['street'], steps: [
    say('Officer Cole', 'I know who you are, and I know you can drive.', 'Someone just emptied the harbour office. My cars are too slow. Stop that vehicle and we forget the Viento.'), { t: 'hunt', id: 'suvlux', at: { x: 180, z: 70 }, paint: '#2b2d36', text: 'Ram the black Baron until it stops', time: 210 }, say('Officer Cole', 'That is what I call community service. We are even.')] },
  { id: 'summit', name: 'Dirt Work', giver: 'Rosa', at: 'depot', intro: 'Get medicine to the summit station by mountain road.', reward: 2200, needs: ['crates'], steps: [
    say('Rosa', 'The weather station crew needs medicine and the helicopter is down.', 'There is only the old mountain track. Take the Ridgeback, and do not look over the edge.'), { t: 'board', id: 'suv', at: { x: 652, z: 278 }, yaw: 0, paint: '#2fa36b', text: 'Get in the green Ridgeback' }, { t: 'go', to: { x: -146, z: -735 }, need: 'mission', r: 10, time: 240, text: 'Reach the summit of Mount Ember' }, say('Rosa', 'They have it! You are a lifesaver, and I mean that literally.')] },
  { id: 'salt', name: 'Salt and Steel', giver: 'Captain Flint', at: 'marina', intro: 'Run a speedboat through the buoys to the lighthouse.', reward: 2600, needs: ['trail'], steps: [
    say('Captain Flint', 'So you can drive. Can you handle something without brakes?', 'The lighthouse keeper is out of fuel. Follow the buoys and keep off the rocks.'), { t: 'board', id: 'speedboat', at: { x: -188, z: 925 }, yaw: 0, paint: undefined, text: 'Board the speedboat at the marina pier' }, { t: 'points', pts: [{ x: -90, z: 1010 }, { x: 60, z: 1070 }, { x: 230, z: 1110 }, { x: 420, z: 1040 }, { x: 600, z: 1010 }, { x: 760, z: 990 }, { x: 860, z: 940 }], r: 17, need: 'boat', time: 130, text: 'Follow the buoys to the lighthouse' }, say('Captain Flint', 'Ha! Salt in your hair and a full tank delivered. Good work.')] },
  { id: 'bird', name: "Bird's Eye", giver: 'Nova', at: 'airfield', intro: 'Learn to fly the Sparrow helicopter on a rescue.', reward: 3200, needs: ['summit'], steps: [
    say('Nova', 'Ever flown before? No? Perfect, no bad habits.', 'A hiker is stuck on the summit. Space climbs, Shift descends. Be gentle.'), { t: 'board', id: 'heli', at: { x: -590, z: 330 }, yaw: Math.PI, paint: '#f0b429', text: 'Board the yellow Sparrow' }, { t: 'go', to: { x: -146, z: -735 }, need: 'air', r: 22, stop: true, text: 'Land at the summit to pick up the hiker' }, { t: 'go', to: { x: 120, z: 0 }, need: 'air', r: 26, stop: true, time: 150, text: 'Fly the hiker to the hospital roof or car park' }, say('Nova', 'Smooth! The hiker only screamed twice.')] },
  { id: 'deep', name: 'Deep End', giver: 'Captain Flint', at: 'marina', intro: 'Dive to a shipwreck and recover its cargo.', reward: 4500, needs: ['salt'], steps: [
    say('Captain Flint', 'There is a wreck south of the pier. Nobody has touched her in sixty years.', 'I borrowed a submarine. Do not ask from whom.'), { t: 'board', id: 'sub', at: { x: -140, z: 975 }, yaw: Math.PI / 2, text: 'Board the submarine off the marina' }, { t: 'collect', pts: [{ x: 540, z: 1072, y: -34 }, { x: 583, z: 1108, y: -34 }, { x: 700, z: 1050, y: -34 }], r: 15, need: 'sub', text: 'Recover the cargo from the sea floor' }, { t: 'go', to: { x: 250, z: 1080 }, need: 'sub', r: 22, text: 'Bring the cargo back to the pier' }, say('Captain Flint', 'Silver! Real silver! Drinks are on me until we both sink.')] },
  { id: 'final', name: 'Last Flight Out', giver: 'Dex', at: 'raceway', intro: 'One final race, one very angry police force, one jet.', reward: 12000, needs: ['bird', 'deep', 'trail'], steps: [
    say('Dex', 'This is it. The Island Grand Prix. Win it, and the whole island knows your name.'), { t: 'race', race: 'grandprix', text: 'Win the Island Grand Prix' }, say('Dex', 'You won! Bad news: the prize money was not strictly legal. Run!'), { t: 'stars', n: 4 }, { t: 'go', to: { x: -590, z: 100 }, need: 'any', r: 16, text: 'Escape to the airfield' }, { t: 'board', id: 'jet', at: { x: -620, z: 60 }, yaw: Math.PI, paint: '#d8433f', text: 'Get in the Comet Jet' }, { t: 'points', pts: [{ x: -705, z: -520, y: 90 }, { x: -300, z: -900, y: 170 }, { x: 420, z: -760, y: 170 }, { x: 860, z: 0, y: 150 }, { x: 500, z: 760, y: 120 }, { x: 0, z: 900, y: 100 }], r: 42, ring: true, need: 'air', text: 'Take off and fly your victory lap' }, { t: 'stars', n: 0 }, say('Maya', 'We can see you from the garage! Come home, legend. The island is yours.')] },
  { id: 'lost', name: 'Lost Coast', giver: 'Dr. Vale', at: 'marina', intro: 'Cross the open sea to an island that is not on the map.', reward: 3500, needs: ['salt'], steps: [
    say('Dr. Vale', 'Captain Flint says you can handle rough water. Good.', 'North-west of here is an island. The animals on it should have died out long ago. They did not.', 'Take my boat. The visitor centre is up the hill from the dock.'), { t: 'board', id: 'speedboat', at: { x: -188, z: 925 }, yaw: 0, text: 'Board the speedboat at the marina pier' }, { t: 'go', to: at(630, 90), need: 'boat', r: 34, text: 'Cross the sea to Dino Island' }, { t: 'go', to: at(250, 84), r: 9, text: 'Go up to the visitor centre' }, say('Dr. Vale', 'You made it. Do not feed anything. Do not run from anything. Except the big one.')] },
  { id: 'census', name: 'Field Guide', giver: 'Dr. Vale', at: 'dinocentre', intro: 'Photograph the gentle giants of the plains.', reward: 2800, needs: ['lost'], steps: [
    say('Dr. Vale', 'We lost our survey when the old sector fell. I need new photographs.', 'Press B to take one. The plains are west of here, and the plant eaters are calm if you are.'), { t: 'note', kind: 'photo', ids: ['apato', 'trike', 'para'], near: at(10, 150), text: 'Photograph an Apatosaurus, a Triceratops and a Parasaurolophus' }, { t: 'go', to: at(250, 84), r: 9, text: 'Bring the camera back' }, say('Dr. Vale', 'Look at that one. It is smiling. They cannot smile, but it is.')] },
  { id: 'nests', name: 'Quiet Steps', giver: 'Dr. Vale', at: 'dinocentre', intro: 'Check the raptor nests without waking the pack.', reward: 4200, needs: ['census'], steps: [
    say('Dr. Vale', 'Poachers have been near the raptor nests. I need someone to check on them.', 'Crouch with Z. They hear running long before they see you.'), { t: 'collect', pts: [at(180, -260), at(250, -335), at(315, -245)], r: 5, need: 'foot', text: 'Check the three nests on foot' }, { t: 'go', to: at(250, 84), r: 9, text: 'Get back to the visitor centre' }, say('Dr. Vale', 'All the nests are safe, and so are you. I had money on the other result.')] },
  { id: 'tyrant', name: 'The Big One', giver: 'Dr. Vale', at: 'dinocentre', intro: 'The largest predator is sick. Get close enough to help it.', reward: 9000, needs: ['nests'], steps: [
    say('Dr. Vale', 'The old female in the abandoned sector is ill. The vets need her asleep.', 'It takes three darts. Rent a tranquilliser at the desk if you do not own one, and stay near your car.'), { t: 'go', to: at(-262, 42), r: 14, text: 'Go to the Old Sector' }, { t: 'note', kind: 'sedate', ids: ['rex'], near: at(-340, 40), text: 'Put the Tyrannosaurus to sleep with three darts' }, { t: 'board', id: 'heli', at: at(-300, 60), yaw: 0, paint: '#f0b429', text: 'Reach the vet team helicopter' }, { t: 'go', to: at(214, 40), need: 'air', r: 24, stop: true, text: 'Fly the samples to the visitor centre' }, say('Dr. Vale', 'She will be on her feet by morning. I am not sure that is good news for the rest of us, but thank you.')] },
  { id: 'casing', name: 'Window Shopping', giver: 'Rook', at: 'bar', intro: 'Take a careful look around Island Bank.', reward: 1500, needs: ['exhaust'], steps: [
    say('Rook', 'Everybody walks past that bank. Nobody looks at it.', 'Go in during the day. Find the camera, the side door and the vault, then walk out like you forgot your card.'), { t: 'go', to: { x: 49, z: 100 }, r: 7, text: 'Go to Island Bank, open 08:00 to 18:00' }, { t: 'note', kind: 'spot', ids: ['bank:camera', 'bank:door'], near: { x: 49, z: 100 }, text: 'Check the camera and the side door' }, { t: 'go', to: { x: -71, z: 220 }, r: 8, text: 'Tell Rook what you saw' }, say('Rook', 'One camera and one tired guard. I almost feel sorry for them.')] },
  { id: 'tools', name: 'Borrowed Tools', giver: 'Rook', at: 'bar', intro: 'The job needs a drill. The docks have one.', reward: 2600, needs: ['casing'], steps: [
    say('Rook', 'There is a van full of drilling gear in the industrial yard. Some people are looking after it.'), { t: 'note', kind: 'clear', ids: ['yard'], near: { x: 505, z: 262 }, crew: 4, text: 'Deal with the guards at the yard' }, { t: 'board', id: 'van', at: { x: 497, z: 276 }, yaw: 0, paint: '#2b2d36', text: 'Take the van', crime: true }, { t: 'stars', n: 2 }, { t: 'escape', text: 'Lose the police' }, { t: 'go', to: { x: 629, z: 400 }, need: 'mission', r: 8, stop: true, text: 'Leave the van at the chop shop' }, say('Rook', 'Lovely. Get some rest. Tomorrow we are bank people.')] },
  { id: 'vault', name: 'The Big Withdrawal', giver: 'Rook', at: 'bar', intro: 'Three weeks of planning, five minutes of work.', reward: 28000, needs: ['tools'], steps: [
    say('Rook', 'Camera is off, side door is wedged. You open the vault, I keep the boat warm.', 'The bank is open from 08:00 to 18:00. Stop the marker inside the zone, five times.'), { t: 'board', id: 'sports', at: { x: 53.4, z: 74 }, yaw: 0, paint: '#2b2d36', text: 'Bring the getaway car to the bank' }, { t: 'go', to: { x: 49, z: 100 }, need: 'foot', r: 5, text: 'Walk up to the bank' }, { t: 'note', kind: 'spot', ids: ['bank:vault'], near: { x: 49, z: 100 }, text: 'Open the vault' }, { t: 'stars', n: 4 }, { t: 'escape', text: 'Lose the police' }, { t: 'go', to: { x: -188, z: 745 }, r: 9, text: 'Meet Rook at the marina' }, say('Rook', 'Count it if you like. I already did, twice, and I sang the second time.')] },
  { id: 'guest', name: 'Guest List', giver: 'Sable', at: 'club', intro: 'Bring the headline act to Club Neon in one piece.', reward: 1900, needs: ['crates'], steps: [
    say('Sable', 'My DJ is at the airfield, and the doors open soon.', 'Drive smoothly. Those records are older than you.'), { t: 'board', id: 'suvlux', at: { x: 63.4, z: 238 }, yaw: 0, paint: '#7b52c7', text: 'Take the club car' }, { t: 'go', to: { x: -545, z: 164 }, need: 'mission', r: 8, stop: true, text: 'Pick up the DJ at the airfield', time: 150 }, { t: 'go', to: { x: 63.4, z: 222 }, need: 'mission', r: 8, stop: true, text: 'Drive back to Club Neon', time: 150 }, say('Sable', 'Not a scratch. You are on the list now, for as long as you behave.')] },
  { id: 'debt', name: 'Closing Time', giver: 'Sable', at: 'club', intro: 'A crew keeps leaning on Club Neon. Lean back.', reward: 3400, needs: ['guest'], steps: [
    say('Sable', 'Some people want a share of my door. They meet by the beach road.', 'Bring something heavier than good manners.'), { t: 'note', kind: 'clear', ids: ['beach'], near: { x: 118, z: 716 }, crew: 5, text: 'Take on the crew near the beach' }, { t: 'escape', text: 'Lose the police' }, { t: 'go', to: { x: 71, z: 220 }, r: 9, text: 'Return to Club Neon' }, say('Sable', 'Quiet night at the door. First one in months.')] },
  { id: 'cargo', name: 'Low Tide', giver: 'Shell', at: 'marina', intro: 'Collect crates at sea before the coastguard does.', reward: 3000, needs: ['salt'], steps: [
    say('Shell', 'Our crates broke loose last night. The tide has them now.', 'Take the race boat. Be back before anybody starts counting.'), { t: 'board', id: 'raceboat', at: { x: -214, z: 925 }, yaw: 0, paint: '#3fc1b0', text: 'Board the race boat' }, { t: 'collect', pts: [{ x: -420, z: 1080 }, { x: -260, z: 1190 }, { x: -40, z: 1150 }, { x: 90, z: 1240 }], r: 14, need: 'boat', text: 'Collect the crates', time: 170 }, { t: 'stars', n: 2 }, { t: 'escape', text: 'Lose the coastguard' }, { t: 'go', to: { x: -200, z: 968 }, need: 'boat', r: 20, text: 'Return to the marina' }, say('Shell', 'All four, and only slightly wet. Come and dance on the beach some night.')] },
];
export const missionById = (id: string) => MISSIONS.find((m) => m.id === id)!;
export const available = (done: string[]) => MISSIONS.filter((m) => !done.includes(m.id) && (m.needs ?? []).every((n) => done.includes(n)));

/** What the runner needs from the world each tick. */
export interface Sense { x: number; y: number; z: number; speed: number; vehicle: number | null; cls: VehicleClass | null; stars: number; dead: boolean }
export interface World {
  spawn(id: string, at: Spot, yaw: number, paint?: string): number; alive(v: number): boolean; health(v: number): number; where(v: number): Spot | null; flee(v: number): void;
  say(l: Line[], done: () => void): void; stars(n: number): void; race(id: string, done: (won: boolean) => void): void; crime(): void; collected(i: number): void;
  /** Places opponents for a `clear` step. */
  crew?(at: Spot, n: number, tag: string): void;
}
export type Phase = 'idle' | 'running' | 'won' | 'failed';

/** Steps through a mission. Holds no rendering code. */
export class Runner {
  phase: Phase = 'idle'; i = -1; k = 0; time: number | null = null; why = ''; vehicle: number | null = null; target: number | null = null; private busy = false; found = new Set<number>(); outside = 0;
  constructor(public m: Mission, private w: World) {}
  get step(): Step | null { return this.phase === 'running' ? this.m.steps[this.i] ?? null : null; }
  start() { this.phase = 'running'; this.next(); }
  private next() {
    this.i++; this.k = 0; this.time = null; this.busy = false; this.found.clear(); const s = this.m.steps[this.i]; if (!s) { this.phase = 'won'; return; }
    if ('time' in s && s.time) this.time = s.time;
    if (s.t === 'talk') { this.busy = true; const now = this.i; this.w.say(s.lines, () => { if (this.i === now && this.phase === 'running') this.next(); }); }
    else if (s.t === 'board') this.vehicle = this.w.spawn(s.id, s.at, s.yaw, s.paint); else if (s.t === 'stars') { this.w.stars(s.n); this.next(); }
    else if (s.t === 'hunt') { this.target = this.w.spawn(s.id, s.at, 0, s.paint); this.w.flee(this.target); }
    else if (s.t === 'note') { if (s.crew) this.w.crew?.(s.near, s.crew, 'story'); } else if (s.t === 'race') { this.busy = true; const now = this.i; this.w.race(s.race, (won) => { if (this.i !== now || this.phase !== 'running') return; if (won) this.next(); else this.fail('You did not win the race'); }); }
  }
  /** Reports an animal photographed or put to sleep. */
  note(kind: string, id: string) { const q = this.step; if (q?.t !== 'note' || q.kind !== kind) return; const i = q.ids.indexOf(id); if (i < 0 || this.found.has(i)) return; this.found.add(i); this.w.collected(i); if (this.found.size === q.ids.length) this.next(); }
  fail(why: string) { if (this.phase !== 'running') return; this.phase = 'failed'; this.why = why; }
  w0(v: number) { return this.w.health(v); }
  private fits(n: Need | undefined, s: Sense) { return !n ? true : n === 'any' ? s.vehicle != null : n === 'foot' ? s.vehicle == null : n === 'mission' ? s.vehicle != null && s.vehicle === this.vehicle : s.cls === n; }
  /** True when the current step needs a different vehicle from the one in use. */
  wrongVehicle(s: Sense) { const q = this.step; return !!q && 'need' in q && !this.fits(q.need, s); }
  tick(dt: number, s: Sense) {
    const q = this.step; if (!q) return; if (s.dead) return this.fail('You did not make it'); const uses = 'need' in q && q.need === 'mission'; if (this.vehicle != null && (uses || q.t === 'board') && !this.w.alive(this.vehicle)) return this.fail('The vehicle was destroyed');
    if (this.time != null) { this.time -= dt; if (this.time <= 0) return this.fail('Out of time'); } if (this.busy) return;
    const near = (p: Spot, r: number) => Math.hypot(p.x - s.x, p.z - s.z) < r && (p.y == null || Math.abs(p.y - s.y) < r * 1.3);
    if (q.t === 'board') { if (s.vehicle === this.vehicle) { if (q.crime) this.w.crime(); this.next(); } }
    else if (q.t === 'go') { if (this.fits(q.need, s) && near(q.to, q.r ?? 6) && (!q.stop || Math.abs(s.speed) < 2.5)) this.next(); }
    else if (q.t === 'points') { if (this.fits(q.need, s) && near(q.pts[this.k], q.r ?? 7)) { this.k++; if (this.k >= q.pts.length) this.next(); } }
    else if (q.t === 'collect') { q.pts.forEach((p, i) => { if (!this.found.has(i) && this.fits(q.need, s) && near(p, q.r ?? 5)) { this.found.add(i); this.w.collected(i); } }); if (this.found.size === q.pts.length) this.next(); }
    else if (q.t === 'escape') { if (s.stars === 0) this.next(); }
    else if (q.t === 'hunt') { const t = this.target!; if (!this.w.alive(t) || this.w.health(t) < 0.35) return this.next(); const p = this.w.where(t); this.outside = p && Math.hypot(p.x - s.x, p.z - s.z) > 260 ? this.outside + dt : 0; if (this.outside > 9) this.fail('The target got away'); }
  }
  /** Where the player should head now, for the map and beacon. */
  goals(): { p: Spot; r: number; ring?: boolean }[] {
    const q = this.step; if (!q) return []; if (q.t === 'go') return [{ p: q.to, r: q.r ?? 6 }]; if (q.t === 'note') return [{ p: q.near, r: 5 }]; if (q.t === 'board') return [{ p: (this.vehicle != null && this.w.where(this.vehicle)) || q.at, r: 3 }];
    if (q.t === 'points') return q.pts.slice(this.k, this.k + 2).map((p) => ({ p, r: q.r ?? 7, ring: q.ring })); if (q.t === 'collect') return q.pts.filter((_, i) => !this.found.has(i)).map((p) => ({ p, r: 4 })); if (q.t === 'hunt') { const p = this.w.where(this.target!); return p ? [{ p, r: 3 }] : []; } return [];
  }
  get text() { const q = this.step; if (!q || q.t === 'talk' || q.t === 'stars') return ''; return q.t === 'points' ? `${q.text} (${this.k}/${q.pts.length})` : q.t === 'collect' ? `${q.text} (${this.found.size}/${q.pts.length})` : q.t === 'note' && q.ids.length > 1 ? `${q.text} (${this.found.size}/${q.ids.length})` : q.text; }
}
