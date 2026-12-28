import type { V2 } from '../core/math';
import { circuitLine, linkPts, links, spline } from '../world/roads';
import { NODES } from '../world/layout';
export type RaceKind = 'race' | 'trial' | 'drift' | 'drag' | 'checkpoint';
export interface RaceDef { id: string; name: string; kind: RaceKind; where: string; blurb: string; loop: boolean; laps: number; rivals: number; line: V2[]; /** index of the start line */ start: number; prize: number; /** gold, silver, bronze in seconds, or points for drift */ medals?: [number, number, number]; cars: string[]; skill: number; time?: number; width: number }

const through = (ids: string[]): V2[] => { const out: V2[] = []; for (let i = 0; i < ids.length - 1; i++) { const l = links[ids[i]].find((q) => q.to === ids[i + 1] && q.road.kind !== 'dirt') ?? links[ids[i]].find((q) => q.to === ids[i + 1]); if (!l) throw new Error(`No road from ${ids[i]} to ${ids[i + 1]}`); const p = linkPts(l); out.push(...(i ? p.slice(1) : p).map((q) => ({ x: q.x, z: q.z }))); } return out; };
/** Rounds off right-angle corners into a line a car can follow. */
const smoothLine = (p: V2[], loop: boolean, n = 3): V2[] => { let q = p; for (let k = 0; k < n; k++) q = q.map((c, i) => { const a = loop ? q[(i + q.length - 1) % q.length] : q[Math.max(0, i - 1)], b = loop ? q[(i + 1) % q.length] : q[Math.min(q.length - 1, i + 1)]; return { x: (a.x + c.x * 2 + b.x) / 4, z: (a.z + c.z * 2 + b.z) / 4 }; }); return q; };
const loopOf = (ids: string[]) => { const l = through([...ids, ids[0]]); l.pop(); return smoothLine(l, true); };
const N = (id: string) => ({ x: NODES[id].x, z: NODES[id].z });
const track = circuitLine.map((p) => ({ x: p.x, z: p.z })), nearIdx = (l: V2[], x: number, z: number) => l.reduce((b, p, i) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(l[b].x - x, l[b].z - z) ? i : b), 0), S = nearIdx(track, 610, -97);
const coast = loopOf(['air', 'sw', 'beach', 'pier', 'se', 'i02', 'i12', 'i11', 'i10', 'track', 'ne', 'pass', 'forest', 'west']);
const down = loopOf(['c11', 'c21', 'c31', 'c41', 'c42', 'c43', 'c33', 'c23', 'c13', 'c12']);

export const RACES: RaceDef[] = [
  { id: 'trial', name: 'Time Trial', kind: 'trial', where: 'raceway', blurb: 'Two laps alone against the clock.', loop: true, laps: 2, rivals: 0, line: track, start: S, prize: 600, medals: [108, 124, 148], cars: [], skill: 0, width: 15 },
  { id: 'clubrace', name: 'Club Race', kind: 'race', where: 'raceway', blurb: 'Three laps against five local drivers.', loop: true, laps: 3, rivals: 5, line: track, start: S, prize: 1500, cars: ['hatch', 'sports', 'sedan', 'hatch', 'sports'], skill: 0.86, width: 15 },
  { id: 'drift', name: 'Drift Challenge', kind: 'drift', where: 'raceway', blurb: 'Slide for points. 90 seconds.', loop: true, laps: 9, rivals: 0, line: track, start: S, prize: 900, medals: [6000, 3500, 1600], cars: [], skill: 0, time: 90, width: 15 },
  { id: 'grandprix', name: 'Island Grand Prix', kind: 'race', where: 'raceway', blurb: 'Four laps in Formula cars. A car is provided.', loop: true, laps: 4, rivals: 5, line: track, start: S, prize: 5000, cars: ['formula', 'formula', 'hyper', 'formula', 'hyper'], skill: 0.88, width: 15 },
  { id: 'downtown', name: 'Downtown Loop', kind: 'race', where: 'dealer', blurb: 'Two laps of the city centre against three racers.', loop: true, laps: 2, rivals: 3, line: down, start: nearIdx(down, 0, 40), prize: 1200, cars: ['sports', 'hatch', 'sports'], skill: 0.85, width: 9 },
  { id: 'coast', name: 'Coast Run', kind: 'checkpoint', where: 'dealer', blurb: 'One lap of the ring road before time runs out.', loop: true, laps: 1, rivals: 0, line: coast, start: nearIdx(coast, -60, 640), prize: 1800, medals: [112, 135, 165], cars: [], skill: 0, time: 190, width: 10 },
  { id: 'drag', name: 'Runway Drag', kind: 'drag', where: 'airfield', blurb: 'Flat out down the runway against one rival.', loop: false, laps: 1, rivals: 1, line: spline([{ x: -705, z: 440 }, { x: -705, z: -60 }], false, 8), start: 0, prize: 800, cars: ['sports'], skill: 1, width: 18 },
  { id: 'hill', name: 'Ember Hill Climb', kind: 'checkpoint', where: 'depot', blurb: 'Dirt road to the summit. Bring something with grip.', loop: false, laps: 1, rivals: 0, line: smoothLine(through(['pass', 'summit']), false, 2), start: 0, prize: 1600, medals: [57, 72, 98], cars: [], skill: 0, time: 130, width: 7 },
];
void N;
export const raceById = (id: string) => RACES.find((r) => r.id === id)!;
export const medal = (r: RaceDef, v: number): 0 | 1 | 2 | 3 => { if (!r.medals) return 0; const better = (a: number, b: number) => (r.kind === 'drift' ? a >= b : a <= b); return better(v, r.medals[0]) ? 3 : better(v, r.medals[1]) ? 2 : better(v, r.medals[2]) ? 1 : 0; };
