import { RAPIER, GROUPS } from '../physics/physics';
import type { V2, V3 } from '../core/math';
import { heightAt } from '../world/terrain';
import type { Game } from './game';

type Cell = { i: number; j: number; g: number; f: number; from: Cell | null; done: boolean };
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.415], [1, -1, 1.415], [-1, 1, 1.415], [-1, -1, 1.415]];
/** Shortest way over one-metre squares that are found as they are needed (A*). If the goal cannot be reached it leads to the nearest place that can. Corners that can be walked straight past are left out. */
export function findPath(a: V2, b: V2, solid: (x: number, z: number) => boolean, limit = 420, /** Clock time to stop at with the best way so far. */ until = Infinity): V2[] {
  const at = (i: number, j: number) => ({ x: a.x + i, z: a.z + j }), gi = Math.round(b.x - a.x), gj = Math.round(b.z - a.z), far = (i: number, j: number) => { const x = Math.abs(i - gi), z = Math.abs(j - gj); return Math.max(x, z) + 0.415 * Math.min(x, z); };
  const id = (i: number, j: number) => (i + 512) * 1024 + j + 512, seen = new Map<number, Cell>(), heap: Cell[] = [], blocked = new Map<number, boolean>(), wall = (i: number, j: number) => { const k = id(i, j); let w = blocked.get(k); if (w === undefined) { const p = at(i, j); blocked.set(k, (w = solid(p.x, p.z))); } return w; };
  const push = (c: Cell) => { let k = heap.push(c) - 1; while (k) { const p = (k - 1) >> 1; if (heap[p].f <= c.f) break; heap[k] = heap[p]; k = p; } heap[k] = c; };
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { let k = 0; for (;;) { let c = k * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= last.f) break; heap[k] = heap[c]; k = c; } heap[k] = last; } return top; };
  const first: Cell = { i: 0, j: 0, g: 0, f: far(0, 0), from: null, done: false }; seen.set(id(0, 0), first); push(first); let best = first;
  for (let n = 0; heap.length && n < limit; ) {
    const c = pop(); if (c.done) continue; if (performance.now() > until) break; c.done = true; n++; if (far(c.i, c.j) < far(best.i, best.j)) best = c; if (c.i === gi && c.j === gj) break;
    for (const [di, dj, w] of STEPS) { const i = c.i + di, j = c.j + dj; const k = id(i, j), g = c.g + w, o = seen.get(k); if ((o && o.g <= g) || wall(i, j) || (di && dj && (wall(c.i + di, c.j) || wall(c.i, c.j + dj)))) continue; const q: Cell = { i, j, g, f: g + far(i, j) * 1.15, from: c, done: false }; if (o) o.done = true; seen.set(k, q); push(q); }
  }
  const line: Cell[] = []; for (let c: Cell | null = best; c; c = c.from) line.unshift(c);
  const open = (p: Cell, q: Cell) => { const n = Math.ceil(Math.hypot(q.i - p.i, q.j - p.j) * 2.5); for (let k = 1; k < n; k++) { const x = p.i + ((q.i - p.i) * k) / n, z = p.j + ((q.j - p.j) * k) / n; for (const [u, v] of [[Math.floor(x), Math.floor(z)], [Math.ceil(x), Math.ceil(z)], [Math.floor(x), Math.ceil(z)], [Math.ceil(x), Math.floor(z)]]) if (wall(u, v)) return false; } return true; };
  const out: V2[] = []; for (let k = 0; k < line.length - 1; ) { let m = line.length - 1; while (m > k + 1 && !open(line[k], line[m])) m--; out.push(at(line[m].i, line[m].j)); k = m; }
  return out;
}

interface Walk { path: V2[]; i: number; look: number; plan: number }
/** Leads anyone who is chasing somebody around houses, walls and trees. Plans at most one route a frame. */
export class Paths {
  private walks = new WeakMap<object, Walk>(); private last = -1; private known = new Map<number, boolean>(); private ball = new Map<number, RAPIER.Ball>();
  constructor(private g: Game) {}
  /** Whether somebody r wide would stand in something solid here. y is the floor they are on. */
  private solid(x: number, z: number, y: number, r: number) {
    x = Math.round(x); z = Math.round(z); const k = (((x + 8192) * 16384 + z + 8192) * 256 + (Math.round(y / 2) & 127)) * 2 + (r > 0.5 ? 1 : 0); let s = this.known.get(k); if (s !== undefined) return s; let b = this.ball.get(r); if (!b) this.ball.set(r, (b = new RAPIER.Ball(r)));
    s = heightAt(x, z) < 0.3 && y < 3 ? true : this.g.phys.world.intersectionWithShape({ x, y: y + 0.55 + r, z }, { x: 0, y: 0, z: 0, w: 1 }, b, undefined, GROUPS.hitWorld) != null; if (this.known.size > 30000) this.known.clear(); this.known.set(k, s); return s;
  }
  /** The next place to head for, or null when the straight way is free and no advice is needed. */
  next(who: V3, to: V3, r = 0.38): V2 | null {
    const g = this.g, dx = to.x - who.x, dz = to.z - who.z, L = Math.hypot(dx, dz); if (L < 1.5 || L > 55) return null; let w = this.walks.get(who); if (!w) this.walks.set(who, (w = { path: [], i: 0, look: 0, plan: 0 }));
    if (g.time >= w.look) { w.look = g.time + 0.25 + Math.random() * 0.1; const sx = (-dz / L) * r * 0.8, sz = (dx / L) * r * 0.8, d = { x: dx / L, y: 0, z: dz / L }; if ([1, -1].every((k) => g.phys.ray({ x: who.x + sx * k, y: who.y + 0.8, z: who.z + sz * k }, d, L - 0.6) == null)) { w.path = []; w.plan = 0; } else if (g.time >= w.plan && g.time !== this.last) { this.last = g.time; w.plan = g.time + 0.9; const base = heightAt(who.x, who.z), on = who.y - base < 0.6; w.path = findPath(who, to, (x, z) => this.solid(x, z, on ? heightAt(x, z) : who.y, r), 420, performance.now() + 3); w.i = 0; } }
    while (w.i < w.path.length && Math.hypot(w.path[w.i].x - who.x, w.path[w.i].z - who.z) < 0.7) w.i++;
    return w.path[w.i] ?? null;
  }
}
