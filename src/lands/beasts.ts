/** The animals of the sanctuary and the forest: how they live and where. Pure rules, tested without a browser. */
export type Beast = 'elephant' | 'giraffe' | 'zebra' | 'lion' | 'lioness' | 'tiger' | 'rhino' | 'bear' | 'panda' | 'sheep' | 'stag' | 'deer' | 'fox' | 'wolf' | 'horse' | 'cow' | 'alpaca' | 'camel';
export interface BeastDef { id: Beast; name: string; /** shy ones run, bold ones warn you off, calm ones do not mind. */ mood: 'shy' | 'bold' | 'calm'; long: number; tall: number; wide: number; walk: number; /** Top speed of the real animal, metres per second. */ run: number; /** How fast the feet travel in the walking and running moves. */ gait: [number, number]; turn: number; note: string; cells: number }
const D = (id: Beast, name: string, mood: BeastDef['mood'], long: number, tall: number, wide: number, walk: number, run: number, gait: [number, number], turn: number, cells: number, note: string): BeastDef => ({ id, name, mood, long, tall, wide, walk, run, gait, turn, cells, note });
export const BEASTS: Record<Beast, BeastDef> = Object.fromEntries([
  D('elephant', 'Elephant', 'calm', 4.5, 3.2, 1.3, 0.8, 10, [0.46, 2], 0.7, 26, 'Drinks up to 200 litres a day and never forgets a water hole.'), D('giraffe', 'Giraffe', 'calm', 3.3, 5.2, 0.7, 1.2, 16, [0.99, 3.88], 0.9, 180, 'Sleeps for minutes at a time, often standing up.'), D('zebra', 'Zebra', 'shy', 2.2, 1.85, 0.55, 1.2, 17.8, [1.09, 3.96], 2.2, 180, 'No two wear the same stripes.'),
  D('lion', 'Lion', 'bold', 2.9, 1.45, 0.6, 1, 14, [1.24, 3.14], 1.8, 180, 'His roar carries eight kilometres.'), D('lioness', 'Lioness', 'bold', 2.8, 1.3, 0.55, 1.1, 16, [1.39, 3.38], 1.9, 180, 'She does most of the hunting.'), D('tiger', 'Tiger', 'bold', 2.7, 1.3, 0.55, 1, 15.5, [1.27, 3.08], 1.8, 180, 'Loves water, and swims for fun.'),
  D('rhino', 'Rhino', 'bold', 3.4, 1.9, 1, 0.8, 15, [0.57, 2.17], 1.1, 26, 'Sees poorly but hears everything.'), D('bear', 'Brown bear', 'bold', 2.3, 1.4, 0.8, 0.7, 13, [0.4, 1.63], 1.4, 180, 'Can smell food from kilometres away.'), D('panda', 'Panda', 'calm', 2.2, 1.4, 0.8, 0.55, 6, [0.33, 1.34], 1.1, 180, 'Eats bamboo for twelve hours a day.'),
  D('sheep', 'Sheep', 'shy', 1.4, 1, 0.45, 0.7, 9, [0.48, 2.02], 2.2, 100, 'Remembers fifty other faces for years.'), D('stag', 'Red stag', 'shy', 2, 2.2, 0.55, 1.1, 17, [1.07, 4.46], 2.2, 180, 'Grows a new crown of antlers every year.'), D('deer', 'Spotted deer', 'shy', 1.5, 1.45, 0.4, 0.95, 18, [0.86, 3.61], 2.6, 180, 'Calls out to warn the whole forest.'),
  D('fox', 'Red fox', 'shy', 1.3, 0.62, 0.25, 0.8, 13, [0.59, 2.19], 3, 180, 'Uses its tail as a blanket.'), D('wolf', 'Grey wolf', 'shy', 1.9, 1, 0.35, 1.1, 17, [0.93, 3.45], 2.4, 180, 'The pack travels in a single line to save strength.'), D('horse', 'Wild horse', 'shy', 2.6, 2.25, 0.6, 1.3, 19, [1.17, 4.71], 2, 180, 'Can sleep standing and gallop within an hour of birth.'),
  D('camel', 'Camel', 'calm', 2.8, 2.3, 0.7, 1.1, 18, [0.72, 2.93], 1.4, 180, 'Can go for two weeks without a drink, then empty a bathtub in ten minutes.'), D('cow', 'Dairy cow', 'calm', 2.8, 1.6, 0.7, 0.8, 8, [0.89, 3.56], 1.2, 180, 'Has a best friend in the herd.'), D('alpaca', 'Alpaca', 'calm', 1.3, 1.65, 0.4, 0.7, 13, [0.58, 2.83], 2, 100, 'Hums when it is content.'),
].map((d) => [d.id, d])) as Record<Beast, BeastDef>;
/** Kind, how many, middle and reach of their ground. */
export type Herd = [Beast, number, number, number, number];
export const HERDS: Herd[] = [
  ['elephant', 4, 140, 262, 34], ['giraffe', 4, 180, 214, 44], ['zebra', 7, 78, 214, 40], ['zebra', 4, 214, 292, 34], ['rhino', 2, 232, 246, 34], ['lion', 1, -88, 284, 16], ['lioness', 3, -112, 286, 20], ['tiger', 2, -196, 128, 26],
  ['panda', 4, -276, 58, 26], ['stag', 2, -62, 22, 26], ['deer', 6, -98, 48, 34], ['deer', 4, -212, -14, 26], ['bear', 2, -52, -132, 22], ['fox', 2, -26, 44, 24], ['wolf', 3, -150, 84, 28],
  ['sheep', 9, 176, -96, 32], ['sheep', 8, 268, -78, 34], ['sheep', 6, 312, -126, 26], ['horse', 4, 212, 8, 34], ['cow', 4, 302, -28, 26], ['alpaca', 4, 214, -80, 20],
];
/** What an animal does when somebody comes too near. Hunters stalk, chase and eat. Proud ones put up with you for a while, warn you, and then charge. The rest never hurt anybody. */
export type Temper = 'hunter' | 'proud' | 'gentle';
/* wolves are wary of people and keep away */ const HUNTS: Beast[] = ['lion', 'lioness', 'tiger'], PROUD: Partial<Record<Beast, number>> = { elephant: 60, rhino: 55, bear: 50, giraffe: 38, stag: 26, horse: 30, cow: 18 };
export const temperOf = (b: Beast): Temper => (HUNTS.includes(b) ? 'hunter' : PROUD[b] ? 'proud' : 'gentle');
/** Health a charge costs. */ export const blow = (b: Beast) => PROUD[b] ?? 0;
/** The chase. Nobody outruns a big cat, but it is a sprinter: metres at which it sets off, seconds of full speed, its pace afterwards, and when it gives up. `nerve` is how long it stares back at somebody who faces it, before it leaves. */
export const CHASE = { range: 15, time: 9, far: 60, roam: 120, wind: 4, tired: 5, rest: 18, nerve: 5 };
/** Somebody who is at least this many metres away when it sets off, and runs, gets away. */
export const headStart = (d: BeastDef, v: number) => CHASE.wind * (d.run - v);
export type Act = 'graze' | 'alert' | 'flee' | 'warn' | 'rest' | 'stalk' | 'hunt' | 'tired' | 'eat' | 'charge';
export interface Around { dist: number; /** Metres per second of the player. */ speed: number; crouch: boolean; vehicle: boolean; loud: boolean; /** The player looks straight at it. */ facing?: boolean; /** The player is elsewhere: up in the air, under water or indoors. */ off: boolean }
/** How near you can come before it takes notice. Creeping up works; engines do not. */
export const notice = (d: BeastDef, a: Around) => (d.mood === 'shy' ? 18 : d.mood === 'bold' ? 12 : 8) * (a.vehicle ? 1.35 : a.crouch ? 0.45 : a.speed > 4 ? 1.3 : 1) + d.wide;
/** How much of its patience a proud animal loses in one second. Standing close wears it down, running about, engines and shots much more; keeping away calms it. */
export function temper(d: BeastDef, a: Around): number {
  if (a.off) return -0.5; const gap = a.dist - d.long * 0.5; let k = a.loud ? 0.9 : 0; if (gap < 1.6) k += a.crouch ? 0.1 : 0.3; else if (gap < 3.4) k += a.crouch ? 0 : 0.12; if (gap < 5 && (a.speed > 4 || a.vehicle)) k += 0.25; return k || (gap > 7 ? -0.12 : -0.03);
}
/** The moves of hunters and of proud animals. `roam` is how far it has come from home, `anger` runs from 0 to 1. Nothing when it behaves as any other animal. */
export function prowl(d: BeastDef, m: Act, t: number, a: Around, roam: number, anger: number): Act | null {
  const kind = temperOf(d.id); if (kind === 'gentle') return null; if (m === 'eat') return t < 6 ? m : 'tired'; if (m === 'flee') return t < 6 ? m : 'tired'; if (m === 'tired') return t < CHASE.rest ? m : 'graze'; if (a.off) return m === 'hunt' || m === 'stalk' || m === 'charge' ? 'tired' : null;
  if (kind === 'proud') { if (m === 'charge') return t > 5 ? 'alert' : m; if (anger >= 1 && a.dist < 16) return 'charge'; if (m === 'warn') return t < 2.6 ? m : 'alert'; if (anger > 0.45 && a.dist < 11 && !(m === 'alert' && t < 1.5)) return 'warn'; return null; }
  /* a shot sends hunters running, and nobody gets at people in a car */ if (a.loud) return 'flee'; if (a.vehicle) return m === 'hunt' || m === 'stalk' ? 'tired' : null;
  const reach = CHASE.range * (a.crouch ? 0.45 : a.speed > 4 ? 1.35 : 1); if (m === 'hunt') return t > CHASE.time || a.dist > CHASE.far || roam > CHASE.roam ? 'tired' : m; /* running sets a cat off. Face it and keep calm, and it loses its nerve */ const brave = a.facing && a.speed < 2.4; if (m === 'stalk') return brave && a.dist > 3.2 ? (t > CHASE.nerve ? 'tired' : m) : a.dist < 6 || a.speed > 4 || (a.dist < reach && t > 2.4) ? 'hunt' : a.dist > reach * 1.9 ? 'graze' : m; return a.dist < reach ? 'stalk' : null;
}
/** What it does next. `t` is how long it has been doing the present thing. */
export function next(d: BeastDef, m: Act, t: number, a: Around): Act {
  if (a.off) return m === 'rest' && t < 30 ? m : m === 'graze' ? m : 'graze'; const see = a.dist < notice(d, a), close = a.dist < notice(d, a) * 0.5;
  if (a.loud && d.mood !== 'bold') return m === 'flee' && t > 7 ? 'graze' : 'flee'; if (d.mood === 'shy') { if (m === 'flee') return t > 5 && !close ? 'graze' : m; if (close && (a.speed > 2.2 || a.vehicle)) return 'flee'; return see ? 'alert' : 'graze'; }
  if (d.mood === 'bold') { if (m === 'warn') return t > 3.2 ? 'alert' : m; if (close && (m === 'alert' ? t > 1.4 : m === 'graze')) return m === 'alert' ? 'warn' : 'alert'; return see || a.loud ? 'alert' : m === 'rest' ? (t > 40 ? 'graze' : m) : 'graze'; }
  return see && (m === 'alert' ? t < 6 : t > 14) ? 'alert' : m === 'alert' ? 'graze' : m;
}
/** Bold animals stop their charge here: they mean to frighten, not to hurt. */ export const STOP = 3.4;
/** What the rangers pay for a first sighting. */ export const SIGHTING = 60, ALL_SEEN = 1500;
