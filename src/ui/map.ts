import type { Game } from '../game/game';
import { SPANS } from '../world/crossings';
import { ICON } from './icons';
import { levelOf, shows, type Cat, catOf } from './mapKey';
import { BLOCKS, BRIDGE, CELL, CITY_X, CITY_Z, DECKS, GRID, HALF, IND_X, IND_Z, LAKE, RUNWAY, SUB_X, SUB_Z, TAXI } from '../world/layout';
import { circuitLine, roads } from '../world/roads';
import { heights } from '../world/terrain';
import { groundColor } from '../world/ground';
import { clamp, fbm, lerp, smooth, type V2 } from '../core/math';
import { VEY, tarnAt, veyColor } from '../veyra/plan';
import { COASTER_PTS, HAL, inLoop, inPool, track } from '../resort/isleplan';
import { LANDS } from '../lands/lands';
import { AIRFIELDS, CORE, PLATE, ROAD } from '../world/airfields';
import { ISLES, isleOf, plan, type By, type IsleId, type Plan, type Step } from '../world/trip';

const S = 1600, K = S / (HALF * 2); // map pixels per metre
const DEEP = [47, 111, 151], SHORE = [126, 190, 211];
export interface Blip { x: number; z: number; color: string; icon?: string; letter?: string; edge?: boolean; size?: number; yaw?: number; kind?: string; id?: string; name?: string; note?: string }
export interface Label { x: number; z: number; text: string; /** An island's name, shown from far out. */ big?: boolean }
const paths = new Map<string, Path2D>(); const icon = (n: string) => { let p = paths.get(n); if (!p) paths.set(n, (p = new Path2D(ICON[n]))); return p; };
/** The few calm colours of the map: meadow, wood, sand, bare rock, snow and dark sand. */
const CLASS: [number, number, number][] = [[158, 199, 130], [116, 168, 106], [240, 222, 176], [176, 170, 160], [243, 246, 250], [112, 104, 106], [206, 186, 128]];
const REAL: [number, number, number][] = [[0.42, 0.62, 0.26], [0.2, 0.4, 0.16], [0.9, 0.82, 0.62], [0.45, 0.44, 0.45], [0.95, 0.965, 1], [0.17, 0.16, 0.18], [0.62, 0.6, 0.3]];
/** The colour of a patch of land: the nearest calm colour, with a hint of the real ground and of the slope. */
export function tint(w: readonly number[], rise: number): [number, number, number] { let k = 0, bd = 9; REAL.forEach((q, i) => { const d = (q[0] - w[0]) ** 2 + (q[1] - w[1]) ** 2 + (q[2] - w[2]) ** 2; if (d < bd) { bd = d; k = i; } }); const s = 0.98 + clamp(rise, -0.16, 0.12), c = CLASS[k]; return [0, 1, 2].map((i) => (c[i] * 0.82 + w[i] * 235 * 0.18) * s) as [number, number, number]; }
const seaTint = (h: number, k = 1) => { const t = clamp(1 + h / 24, 0, 1) ** 1.6 * k; return [0, 1, 2].map((i) => lerp(DEEP[i], SHORE[i], t)); };
/** Which places to draw. Important ones come first and win the space; the rest appear as you zoom in, or when you pick their kind. */
export function choose(blips: Blip[], scale: number, only: Cat | '' = ''): Blip[] {
  const rank = (b: Blip) => (b.id ? 10 + levelOf(b.id, b.kind ?? '') : 0), keep = blips.filter((b) => !b.id || (only ? catOf(b.kind ?? '') === only && scale > 0.05 : shows(levelOf(b.id, b.kind ?? ''), scale))).sort((a, b) => rank(a) - rank(b)), out: Blip[] = [], near = (only ? 13 : 24) / scale; for (const b of keep) if (!b.id || !out.some((q) => q.id && Math.hypot(q.x - b.x, q.z - b.z) < near)) out.push(b); return out;
}
export class GameMap {
  base: HTMLCanvasElement; way: V2 | null = null; route: V2[] = []; /** Every leg of the way to the goal. */ plan: Plan | null = null; by: By = 'ferry'; private routeT = 0; private routeKey = '';
  constructor(private g: Game) {
    const c = (this.base = document.createElement('canvas')); c.width = c.height = S; const x = c.getContext('2d')!, n = 640, t = document.createElement('canvas'); t.width = t.height = n; const q = t.getContext('2d')!, im = q.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * GRID + i, h = heights[k], o = (j * n + i) * 4, a = i * CELL - HALF, b = j * CELL - HALF, p = Math.hypot((a - LAKE.x) / LAKE.rx, (b - LAKE.z) / LAKE.rz) < 1.04 ? SHORE : h < 0 ? seaTint(h) : tint(groundColor(a, b, h, 0), (h - heights[k + GRID + 1]) * 0.05); im.data.set([p[0], p[1], p[2], 255], o); }
    q.putImageData(im, 0, 0); x.imageSmoothingEnabled = true; x.drawImage(t, 0, 0, S, S); x.setTransform(K, 0, 0, K, HALF * K, HALF * K); this.town(x);
  }
  /** Runway, taxiway and stands, in the measures of the city airport. */
  private apron(c: CanvasRenderingContext2D) { const R = (x0: number, z0: number, x1: number, z1: number, col: string) => { c.fillStyle = col; c.fillRect(x0, z0, x1 - x0, z1 - z0); }; R(TAXI.x - 10, RUNWAY.z0 + 30, -520, 430, '#cfd2d6'); R(RUNWAY.x - 21, RUNWAY.z0, RUNWAY.x + 21, RUNWAY.z1, '#8d939c'); c.save(); c.lineCap = 'butt'; c.lineWidth = 3; c.strokeStyle = '#f4f6f8'; c.setLineDash([16, 14]); c.beginPath(); c.moveTo(RUNWAY.x, RUNWAY.z0 + 12); c.lineTo(RUNWAY.x, RUNWAY.z1 - 12); c.stroke(); c.restore(); R(-558, 177, -532, 253, '#8fa3b8'); }
  /** The airports of the far islands, on a canvas measured in metres. */
  private strips(c: CanvasRenderingContext2D) { for (const f of AIRFIELDS) { const k = Math.cos(f.yaw), s = Math.sin(f.yaw); c.save(); c.translate(f.x, f.z); c.transform(k, -s, s, k, 0, 0); c.translate(-CORE.x, -CORE.z); c.fillStyle = '#a9c98f'; c.fillRect(PLATE.x0, PLATE.z0, PLATE.x1 - PLATE.x0, PLATE.z1 - PLATE.z0); c.fillStyle = '#ffffff'; c.fillRect(-520, ROAD.z - ROAD.half, PLATE.x1 + 520 + f.reach, ROAD.half * 2); this.apron(c); c.restore(); } }
  /** Streets, blocks and piers of the city island, drawn sharp at any size. The canvas must be measured in metres. */
  private town(x: CanvasRenderingContext2D) {
    const rect = (x0: number, z0: number, x1: number, z1: number, col: string) => { x.fillStyle = col; x.fillRect(x0, z0, x1 - x0, z1 - z0); }, line = (pts: readonly V2[], w: number, col: string, dash: number[] = []) => { x.lineWidth = w; x.strokeStyle = col; x.lineJoin = 'round'; x.lineCap = dash.length ? 'butt' : 'round'; x.setLineDash(dash); x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p.x, p.z) : x.moveTo(p.x, p.z))); x.stroke(); x.setLineDash([]); };
    this.apron(x); rect(400, -90, 800, -42, '#cfd2d6'); for (const d of DECKS) rect(d.x - d.hx, d.z - d.hz, d.x + d.hx, d.z + d.hz, d.wood ? '#c79a68' : '#b9bdc4');
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) rect(CITY_X[i] + 6, CITY_Z[j] + 6, CITY_X[i + 1] - 6, CITY_Z[j + 1] - 6, { park: '#93cc7c', police: '#c9d6ee', hospital: '#f2cfcf' }[BLOCKS[`${i},${j}`] as 'park'] ?? '#e2dfd8'); for (let i = 0; i < 4; i++) rect(SUB_X[i] + 6, SUB_Z[1] + 6, SUB_X[i + 1] - 6, SUB_Z[0] - 6, '#c3dfac'); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) rect(IND_X[i] + 7, IND_Z[j] + 7, IND_X[i + 1] - 7, IND_Z[j + 1] - 7, '#d5cdc3');
    for (const r of roads) if (r.kind === 'dirt') line(r.pts, 7, '#c4a476'); for (const r of roads) if (r.kind !== 'dirt') line(r.pts, 16, '#98a0ab'); line([BRIDGE.a, BRIDGE.b], 16, '#98a0ab'); for (const r of roads) if (r.kind !== 'dirt') line(r.pts, 12, r.kind === 'highway' ? '#ffd789' : '#ffffff'); line([BRIDGE.a, BRIDGE.b], 11, '#ffffff'); const loop = [...circuitLine, circuitLine[0]]; line(loop, 18, '#c4554e'); line(loop, 12, '#5a5f6b');
    const l = this.g.rail?.line; if (l) { const r = [...l.pts, l.pts[0]]; line(r, 5, '#5b6472'); line(r, 3, '#f2f4f7', [9, 9]); }
  }
  /** The far islands, each drawn a few rows at a time while it builds or while the big map is open. */
  private tiles = new Map<IsleId, HTMLCanvasElement>();
  *drawTile(id: IsleId): Generator<null> {
    if (id === 'main' || this.tiles.has(id)) return; const q = ISLES.find((o) => o.id === id)!, land = LANDS.find((l) => l.id === id), n = 240, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, im = x.createImageData(n, n), st = (q.half * 2) / n, H = new Float32Array(n * n), P = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) { const e = q.ground(i * st - q.half, j * st - q.half); H[j * n + i] = e.h; P[j * n + i] = e.s ? 1 : 0; } if (j % 3 === 2) yield null; }
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const a = i * st - q.half, b = j * st - q.half, k = j * n + i, h = H[k], fall = h - H[Math.min(n - 1, j + 1) * n + Math.min(n - 1, i + 1)], rim = smooth(1, 0.8, Math.max(Math.abs(a), Math.abs(b)) / q.half); let p: number[], show = 255;
        if (id === 'hal' && inPool(a, b)) p = SHORE; else if (id === 'vey' ? tarnAt(a, b) != null : land && land.water(a, b) != null && !P[k]) p = SHORE; else if (h < 0 && !P[k]) { p = seaTint(h, rim); show = 255 * smooth(-30, -18, h) * rim; } else if (P[k]) p = [246, 236, 212]; else { const w = id === 'vey' ? veyColor(VEY.x + a, VEY.z + b, h, Math.abs(fall) / st) : land ? land.color(q.x + a, q.z + b, h, Math.abs(fall) / st) : h < 2.6 ? REAL[2] : id === 'dino' && h > 70 ? REAL[3] : id === 'dino' && fbm(a / 110 + 5, b / 110 + 5, 3) > 0.52 ? REAL[1] : REAL[0]; p = tint(w, fall * 0.02); }
        im.data.set([p[0], p[1], p[2], show], k * 4);
      } if (j % 3 === 2) yield null;
    }
    x.putImageData(im, 0, 0); if (id === 'hal') { const t = track(COASTER_PTS, true, 4, inLoop); x.strokeStyle = '#e0702a'; x.lineWidth = 1.4; x.beginPath(); for (const p of t.pts) x.lineTo((p.x + HAL.half) / st, (p.z + HAL.half) / st); x.closePath(); x.stroke(); } this.tiles.set(id, c);
  }
  setWay(p: V2 | null) { this.way = p; this.routeT = 0; this.routeKey = ''; if (!p) { this.route = []; this.plan = null; } }
  /** Keeps the line up to date a couple of times a second. The way is worked out again only when it changes or you leave it. */
  update(dt: number, goal: V2 | null) {
    this.routeT -= dt; const f = this.g.focus, t = goal ?? this.way, v = this.g.player.vehicle, air = v?.kind === 'plane' || v?.kind === 'heli'; if (this.way && Math.hypot(this.way.x - f.x, this.way.z - f.z) < (air ? 60 : 14)) { this.way = null; this.g.travel.arrived(); return; } if (!t) { this.route = []; this.plan = null; return; }
    const here = isleOf(f.x, f.z)?.id ?? 'sea', key = `${Math.round(t.x / 5)},${Math.round(t.z / 5)},${v?.kind ?? ''},${this.by},${here}`; if (this.routeT > 0 && key === this.routeKey) return; this.routeT = 0.5;
    const leg = key === this.routeKey ? this.plan?.legs[0] : null; if (leg) { if (leg.how === 'air') { this.route = leg.pts = [{ x: f.x, z: f.z }, leg.pts[leg.pts.length - 1]]; return; } const n = along(leg.pts, f); if (n.d < (leg.how === 'sea' ? 90 : 34)) { /* the line always starts where you are */ this.route = n.d > 2 ? [{ x: f.x, z: f.z }, { ...n.at, off: true } as Step, ...leg.pts.slice(n.i)] : [{ x: f.x, z: f.z }, ...leg.pts.slice(n.i)]; return; } }
    this.routeKey = key; this.plan = plan({ x: f.x, z: f.z }, t, v?.kind, this.by); this.route = this.plan.legs[0].pts; this.routeT = 1.5;
  }
  /** The kind of place picked with the buttons, the kind being pointed at, and where each symbol was last drawn. */
  only: Cat | '' = ''; hits: { x: number; y: number; r: number; b: Blip }[] = [];
  private mark(c: CanvasRenderingContext2D, x: number, y: number, b: Blip) {
    const s = b.size ?? 8; if (b.yaw != null) { c.save(); c.translate(x, y); c.rotate(-b.yaw + Math.PI); c.fillStyle = b.color; c.strokeStyle = '#10151f'; c.lineWidth = s * 0.34; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -s * 1.25); c.lineTo(s * 0.85, s); c.lineTo(0, s * 0.5); c.lineTo(-s * 0.85, s); c.closePath(); c.stroke(); c.fill(); c.restore(); return; }
    c.beginPath(); c.arc(x, y, s, 0, 7); c.fillStyle = b.color; c.fill(); if (b.icon || b.letter) { c.lineWidth = Math.max(1.5, s * 0.17); c.strokeStyle = b.icon ? '#fff' : '#10151f'; c.stroke(); } if (b.icon) { c.save(); c.translate(x - s * 0.62, y - s * 0.62); c.scale((s * 1.24) / 24, (s * 1.24) / 24); c.fillStyle = '#fff'; c.fill(icon(b.icon), 'evenodd'); c.restore(); } if (b.letter) { c.fillStyle = '#10151f'; c.font = `700 ${s * 1.5}px "Barlow Condensed",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.letter, x, y + 0.5); }
  }
  /** Rotating minimap centred on the player. */
  mini(c: CanvasRenderingContext2D, w: number, h: number, heading: number, zoom: number, blips: Blip[], cone: number) {
    const f = this.g.focus, z = zoom, px = w / 2, py = h * 0.6; c.clearRect(0, 0, w, h); c.save(); c.translate(px, py); c.rotate(heading - Math.PI); c.scale(z, z); c.translate(-f.x, -f.z); c.fillStyle = `rgb(${DEEP})`; c.fillRect(f.x - 4000, f.z - 4000, 8000, 8000); if (Math.abs(f.x) < 2200 && Math.abs(f.z) < 2200) c.drawImage(this.base, -HALF, -HALF, HALF * 2, HALF * 2); drawSpans(c); for (const q of ISLES) { const m = this.tiles.get(q.id); if (m && Math.hypot(f.x - q.x, f.z - q.z) < q.half + 900) c.drawImage(m, q.x - q.half, q.z - q.half, q.half * 2, q.half * 2); } this.strips(c);
    if (this.route.length > 1) { c.lineJoin = c.lineCap = 'round'; for (const [wd, col] of [[9, '#fff'], [5.5, '#ff5a1f']] as const) { c.lineWidth = wd / z; c.strokeStyle = col; drawWay(c, this.route, (x) => x, (y) => y, wd === 9 ? 0 : 1 / z, this.plan?.legs[0].how === 'sea'); } } c.restore();
    const co = Math.cos(heading - Math.PI), si = Math.sin(heading - Math.PI); for (let b of blips) { const dx = (b.x - f.x) * z, dy = (b.z - f.z) * z; let x = px + dx * co - dy * si, y = py + dx * si + dy * co; b = { ...b, size: (b.size ?? 8) * 1.75 }; const m = b.size! + 3; if (x < m || y < m || x > w - m || y > h - m) { if (!b.edge) continue; const ex = x - px, ey = y - py, k = Math.min(ex > 0 ? (w - m - px) / ex : ex < 0 ? (m - px) / ex : 9, ey > 0 ? (h - m - py) / ey : ey < 0 ? (m - py) / ey : 9); x = px + ex * k; y = py + ey * k; } this.mark(c, x, y, b.yaw != null ? { ...b, yaw: b.yaw - heading + Math.PI } : b); }
    this.mark(c, px, py, { x: 0, z: 0, color: '#fff', yaw: cone - heading + Math.PI, size: 14 });
  }
  /** Full map, north up. `ink` is how many real pixels one map pixel has. */
  full(c: CanvasRenderingContext2D, w: number, h: number, view: { x: number; z: number; s: number }, blips: Blip[], labels: Label[], ink = 1, hot: Blip | null = null) {
    const s = view.s, X = (x: number) => w / 2 + (x - view.x) * s, Y = (z: number) => h / 2 + (z - view.z) * s, metres = () => c.setTransform(s * ink, 0, 0, s * ink, X(0) * ink, Y(0) * ink); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgb(${DEEP})`; c.fillRect(0, 0, w * ink, h * ink); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; metres(); c.drawImage(this.base, -HALF, -HALF, HALF * 2, HALF * 2); for (const q of ISLES) { const m = this.tiles.get(q.id); if (m) c.drawImage(m, q.x - q.half, q.z - q.half, q.half * 2, q.half * 2); } this.strips(c); drawSpans(c); if (s > 0.3) this.town(c); c.setTransform(ink, 0, 0, ink, 0, 0);
    /* the way there: a solid line for what comes first, dashes over the sea, dots through the air */
    const legs = this.plan ? this.plan.legs.map((l, i) => ({ how: l.how, pts: i ? l.pts : this.route, first: !i })) : this.route.length > 1 ? [{ how: 'land' as const, pts: this.route, first: true }] : []; c.lineJoin = 'round'; for (const l of legs) for (const [wd, col] of [[8, 'rgba(255,255,255,.95)'], [4.5, l.first ? '#ff5a1f' : '#d8431a']] as const) { if (l.how !== 'land' && wd === 8) continue; c.lineCap = 'round'; c.lineWidth = l.how === 'land' ? wd : 4; c.setLineDash(l.how === 'sea' ? [9, 9] : l.how === 'air' ? [1, 9] : []); c.strokeStyle = l.how === 'land' ? col : '#fff'; if (l.how === 'land') drawWay(c, l.pts, X, Y, wd === 8 ? 0 : 1); else { c.beginPath(); l.pts.forEach((p, i) => (i ? c.lineTo(X(p.x), Y(p.z)) : c.moveTo(X(p.x), Y(p.z)))); c.stroke(); } } c.setLineDash([]);
    const list = choose(blips, s, this.only), at = list.map((b) => ({ x: X(b.x), y: Y(b.z), r: (b.size ?? 8) * (b.id ? 1.15 : 1.2), w0: 0, b })); /* a small nudge keeps neighbours readable */ for (let n = 0; n < 12; n++) for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) { const p = at[i], q = at[j]; if (!p.b.id || !q.b.id) continue; const dx = p.x - q.x || 0.1, dy = p.y - q.y || 0.1, d = Math.hypot(dx, dy), k = (p.r + q.r + 2 - d) / 2 / d; if (k > 0) { p.x += dx * k; p.y += dy * k; q.x -= dx * k; q.y -= dy * k; } }
    const full: [number, number, number, number][] = at.map((p) => [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r]), free = (r: [number, number, number, number]) => !full.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]), text = (t: string, x: number, y: number, fill = '#fff') => { c.lineWidth = 3.5; c.lineJoin = 'round'; c.strokeStyle = 'rgba(16,24,36,.82)'; c.strokeText(t, x, y); c.fillStyle = fill; c.fillText(t, x, y); }; c.textBaseline = 'middle';
    c.textAlign = 'center'; for (const l of labels) { if (l.big ? s > 0.32 : s < 0.2 || s > 1.4) continue; const size = l.big ? 21 : 15; c.font = `700 ${size}px "Barlow Condensed",sans-serif`; const t = l.big ? l.text : l.text.toUpperCase(), wd = c.measureText(t).width / 2 + 3, x = X(l.x), y = [0, -18, 18, -32, 32].map((d) => Y(l.z) + d).find((q) => free([x - wd, q - size / 2, x + wd, q + size / 2])); if (y == null || x < -wd || x > w + wd) continue; full.push([x - wd, y - size / 2, x + wd, y + size / 2]); if (l.big) text(t, x, y); else { c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineJoin = 'round'; c.strokeText(t, x, y); c.fillStyle = '#3a4658'; c.fillText(t, x, y); } }
    /* names stand beside their symbols wherever there is room */ c.font = '600 14.5px "Barlow",sans-serif'; const names: [string, number, number, CanvasTextAlign][] = []; for (const p of at) { const b = p.b; if (!b.name || b.kind === 'you' || b.kind === 'police' || b.kind === 'enemy' || b.kind === 'drop' || (s < 0.15 && b.id)) continue; const wd = c.measureText(b.name).width + 4; for (const [dx, al] of [[p.r + 5, 'left'], [-p.r - 5, 'right']] as const) { const x = p.x + dx, r: [number, number, number, number] = al === 'left' ? [x, p.y - 8, x + wd, p.y + 8] : [x - wd, p.y - 8, x, p.y + 8]; if (r[0] < 2 || r[2] > w - 2 || !free(r)) continue; full.push(r); names.push([b.name, x, p.y, al]); break; } }
    this.hits = at.map((p) => ({ x: p.x, y: p.y, r: p.r, b: p.b })); for (const p of [...at].reverse()) this.mark(c, p.x, p.y, { ...p.b, size: p.r * (hot && hot.id && hot.id === p.b.id ? 1.3 : 1) }); for (const [t, x, y, al] of names) { c.textAlign = al; text(t, x, y); }
  }
  /** The symbol under a point of the full map. */
  pick(x: number, y: number): Blip | null { let best: Blip | null = null, bd = 6; for (const h of this.hits) { const d = Math.hypot(h.x - x, h.y - y) - h.r; if (d < bd && h.b.kind) { bd = d; best = h.b; } } return best; }
}
/** Bridges as roads, tunnels as a road seen through the water. */
function drawSpans(c: CanvasRenderingContext2D) { for (const q of SPANS) { const glass = q.c.kind === 'glass'; c.lineCap = 'butt'; for (const [w, col] of glass ? [[15, 'rgba(190,240,248,.9)'], [9, '#5fb6cc']] as const : [[17, '#98a0ab'], [12, '#ffd789']] as const) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(q.c.a.x, q.c.a.z); c.lineTo(q.c.b.x, q.c.b.z); c.stroke(); } } }
/** Draws a way: solid along roads and paths, dots where there is none. With `unit` 0 only the solid parts are drawn, as an edge under them. */
function drawWay(c: CanvasRenderingContext2D, pts: Step[], X: (x: number) => number, Y: (z: number) => number, unit: number, all = false) { let i = 1; while (i < pts.length) { const off = all || !!pts[i].off; c.beginPath(); c.moveTo(X(pts[i - 1].x), Y(pts[i - 1].z)); for (; i < pts.length && (all || !!pts[i].off === off); i++) c.lineTo(X(pts[i].x), Y(pts[i].z)); if (off && !unit) continue; c.setLineDash(off ? [0.5 * unit, 9 * unit] : []); c.stroke(); } c.setLineDash([]); }
/** The point of a line nearest to somebody: how far off it is, and the point of the line that comes next. */
export function along(p: V2[], f: V2) { let d = Infinity, i = 0, at = p[0]; for (let k = 1; k < p.length; k++) { const a = p[k - 1], b = p[k], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((f.x - a.x) * dx + (f.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), q = { x: a.x + dx * t, z: a.z + dz * t }, e = Math.hypot(q.x - f.x, q.z - f.z); if (e < d) { d = e; i = k; at = q; } } return { d, i, at }; }
