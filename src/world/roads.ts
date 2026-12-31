import { dist2, type V2, type V3 } from '../core/math';
import { PARADE } from './quarters';
import { CIRCUIT, NODES, ROADS, type RoadDef, type RoadNode } from './layout';

/** Centripetal-ish Catmull-Rom through points, resampled to roughly even spacing. */
export function spline(pts: V2[], closed: boolean, spacing = 6): V2[] {
  const n = pts.length, raw: V2[] = [];
  if (n === 2 && !closed) raw.push(...pts);
  else {
    const at = (i: number) => (closed ? pts[(i + n) % n] : i < 0 ? { x: 2 * pts[0].x - pts[1].x, z: 2 * pts[0].z - pts[1].z } : i >= n ? { x: 2 * pts[n - 1].x - pts[n - 2].x, z: 2 * pts[n - 1].z - pts[n - 2].z } : pts[i]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      for (let k = 0; k < 24; k++) {
        const t = k / 24, f = (p: number, q: number, r: number, s: number) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
        raw.push({ x: f(a.x, b.x, c.x, d.x), z: f(a.z, b.z, c.z, d.z) });
      }
    }
    raw.push(closed ? { ...raw[0] } : { ...pts[n - 1] });
  }
  let total = 0; for (let i = 1; i < raw.length; i++) total += dist2(raw[i].x, raw[i].z, raw[i - 1].x, raw[i - 1].z);
  const count = Math.max(1, Math.round(total / spacing)), out: V2[] = [{ ...raw[0] }];
  let seg = 1, walked = 0;
  for (let k = 1; k < count; k++) {
    const want = (total * k) / count;
    for (;;) {
      const L = dist2(raw[seg].x, raw[seg].z, raw[seg - 1].x, raw[seg - 1].z);
      if (walked + L >= want || seg === raw.length - 1) { const t = L ? (want - walked) / L : 0; out.push({ x: raw[seg - 1].x + (raw[seg].x - raw[seg - 1].x) * t, z: raw[seg - 1].z + (raw[seg].z - raw[seg - 1].z) * t }); break; }
      walked += L; seg++;
    }
  }
  if (!closed) out.push({ ...raw[raw.length - 1] });
  return out;
}

export interface Road extends RoadDef { pts: V3[]; length: number }
export const roads: Road[] = ROADS.map((r) => {
  const pts = spline([NODES[r.a], ...r.via, NODES[r.b]], false).map((p) => ({ x: p.x, y: 0, z: p.z }));
  let length = 0; for (let i = 1; i < pts.length; i++) length += dist2(pts[i].x, pts[i].z, pts[i - 1].x, pts[i - 1].z);
  return { ...r, pts, length };
});
const front = roads.find((r) => r.id === 'beach>pier')!.pts;
/** Middle of the beach road at Flamingo Parade. */
export function paradeZ(x: number) { let i = 1; while (i < front.length - 1 && front[i].x < x) i++; const a = front[i - 1], b = front[i], t = Math.min(1, Math.max(0, (x - a.x) / (b.x - a.x))); return a.z + (b.z - a.z) * t; }
/** Paved or built on along the parade. */
export const onParade = (x: number, z: number, m = 0) => { if (x < PARADE.x0 - m || x > PARADE.x1 + m || z < 600 || z > 690) return false; const d = z - paradeZ(x); return d > -28 - m && d < 13.5 + m; };
export const circuitLine: V3[] = spline(CIRCUIT, true, 6).map((p) => ({ x: p.x, y: 0, z: p.z }));

export interface Link { road: Road; to: string; rev: boolean }
export const links: Record<string, Link[]> = {};
for (const id of Object.keys(NODES)) links[id] = [];
for (const r of roads) { links[r.a].push({ road: r, to: r.b, rev: false }); links[r.b].push({ road: r, to: r.a, rev: true }); }

/** Points of a link in travel order. */
export const linkPts = (l: Link) => (l.rev ? [...l.road.pts].reverse() : l.road.pts);

/** Centre-line points shifted to the right-hand lane. */
export function lanePts(l: Link, offset: number): V3[] {
  const p = linkPts(l);
  return p.map((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
    return { x: q.x - (dz / L) * offset, y: q.y, z: q.z + (dx / L) * offset };
  });
}

export function nearestNode(x: number, z: number, ok: (n: RoadNode) => boolean = () => true): RoadNode {
  let best = NODES.c22, d = Infinity;
  for (const n of Object.values(NODES)) { const e = dist2(x, z, n.x, n.z); if (e < d && ok(n)) { d = e; best = n; } }
  return best;
}
export function nearestRoad(x: number, z: number, dirt = false) {
  let best = { road: roads[0], i: 0, d: Infinity };
  for (const r of roads) { if (!dirt && r.kind === 'dirt') continue; for (let i = 0; i < r.pts.length; i++) { const d = dist2(x, z, r.pts[i].x, r.pts[i].z); if (d < best.d) best = { road: r, i, d }; } }
  return best;
}

/** Shortest road route, returned as the links to follow. */
export function route(from: string, to: string, dirt = true): Link[] {
  const D: Record<string, number> = { [from]: 0 }, prev: Record<string, { n: string; l: Link }> = {}, open = new Set([from]), done = new Set<string>();
  while (open.size) {
    let cur = ''; for (const o of open) if (!cur || D[o] < D[cur]) cur = o;
    if (cur === to) break;
    open.delete(cur); done.add(cur);
    for (const l of links[cur]) {
      if (done.has(l.to) || (!dirt && l.road.kind === 'dirt')) continue;
      const nd = D[cur] + l.road.length * (l.road.kind === 'dirt' ? 1.6 : 1);
      if (nd < (D[l.to] ?? Infinity)) { D[l.to] = nd; prev[l.to] = { n: cur, l }; open.add(l.to); }
    }
  }
  const out: Link[] = []; let c = to;
  while (c !== from) { const p = prev[c]; if (!p) return []; out.unshift(p.l); c = p.n; }
  return out;
}

/** Full point path for navigation: from a position, along roads, to a position. */
export function navPath(from: V2, to: V2, dirt = true): V2[] {
  const a = nearestRoad(from.x, from.z, dirt), b = nearestRoad(to.x, to.z, dirt);
  if (a.road === b.road) { const s = a.i <= b.i ? a.road.pts.slice(a.i, b.i + 1) : a.road.pts.slice(b.i, a.i + 1).reverse(); return [...s, to]; }
  let best: V2[] = [], bestLen = Infinity;
  for (const s of [a.road.a, a.road.b]) for (const e of [b.road.a, b.road.b]) {
    const mid = s === e ? [] : route(s, e, dirt); if (s !== e && !mid.length) continue;
    const head = s === a.road.a ? a.road.pts.slice(0, a.i + 1).reverse() : a.road.pts.slice(a.i);
    const tail = e === b.road.a ? b.road.pts.slice(0, b.i + 1) : b.road.pts.slice(b.i).reverse();
    const len = (head.length + tail.length) * 6 + mid.reduce((q, l) => q + l.road.length, 0);
    if (len < bestLen) { bestLen = len; best = [...head, ...mid.flatMap(linkPts), ...tail, to]; }
  }
  return best;
}
