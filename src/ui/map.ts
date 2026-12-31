import type { Game } from '../game/game';
import { ICON } from './icons';
import { LAKE, BLOCKS, BRIDGE, CITY_X, CITY_Z, DECKS, HALF, IND_X, IND_Z, PLACES, RUNWAY, SUB_X, SUB_Z, TAXI } from '../world/layout';
import { circuitLine, navPath, roads } from '../world/roads';
import { GRID, CELL } from '../world/layout';
import { heights } from '../world/terrain';
import { groundColor } from '../world/ground';
import type { V2 } from '../core/math';
import { DINO, isleGround, onIsle } from '../dino/layout';
import type { Land } from '../lands/ways';
import { LANDS } from '../lands/lands';
import { VEY, tarnAt, veyColor, veyHeight } from '../veyra/plan';
import { COASTER_PTS, HAL, halGround, inLoop, inPool, track } from '../resort/isleplan';

const S = 1600, K = S / (HALF * 2); // map pixels per metre
export interface Blip { x: number; z: number; color: string; icon?: string; letter?: string; edge?: boolean; size?: number; yaw?: number; kind?: string; id?: string; name?: string; note?: string; /** Set when this symbol stands for several places close together. */ group?: Blip[] }
const paths = new Map<string, Path2D>(); const icon = (n: string) => { let p = paths.get(n); if (!p) paths.set(n, (p = new Path2D(ICON[n]))); return p; };
/** Puts places that would lie on top of each other into one numbered symbol. Zooming in, or pointing at one kind in the key, takes them apart again. */
export function gather(blips: Blip[], scale: number, focus = ''): Blip[] {
  const near = 30 / scale, out: Blip[] = [], heaps: { x: number; z: number; list: Blip[] }[] = []; for (const b of blips) { if (!b.id || b.kind === focus) { out.push(b); continue; } const h = heaps.find((q) => Math.hypot(q.x - b.x, q.z - b.z) < near); if (h) { h.list.push(b); h.x += (b.x - h.x) / h.list.length; h.z += (b.z - h.z) / h.list.length; } else heaps.push({ x: b.x, z: b.z, list: [b] }); }
  const places = heaps.flatMap((h): Blip[] => { if (h.list.length < 3) return h.list; const names = [...new Set(h.list.map((q) => q.name ?? ''))]; return [{ x: h.x, z: h.z, color: '#ffe2b8', size: 11 + Math.min(5, h.list.length * 0.4), kind: 'group', group: h.list, name: `${h.list.length} places here`, note: names.slice(0, 5).join(', ') + (names.length > 5 ? ` and ${names.length - 5} more` : '') + '.' }]; }); return [...places, ...out];
}
export class GameMap {
  base: HTMLCanvasElement; way: V2 | null = null; route: V2[] = []; private routeT = 0; private routeKey = '';
  constructor(private g: Game) {
    const c = (this.base = document.createElement('canvas')); c.width = c.height = S; const x = c.getContext('2d')!, n = 320, t = document.createElement('canvas'); t.width = t.height = n; const q = t.getContext('2d')!, im = q.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = i * 2, b = j * 2, k = b * GRID + a, h = heights[k], o = (j * n + i) * 4; let r, g2, u; if (Math.hypot((a * CELL - HALF - LAKE.x) / LAKE.rx, (b * CELL - HALF - LAKE.z) / LAKE.rz) < 1.04) { r = 58; g2 = 142; u = 170; } else if (h < 0) { const d = Math.max(0, 1 + h / 30); r = 26 + d * 40; g2 = 78 + d * 72; u = 116 + d * 60; } else { const l = heights[k] - heights[Math.min(GRID * GRID - 1, k + GRID + 1)], w = groundColor(a * CELL - HALF, b * CELL - HALF, h, 0), s = 0.86 + Math.max(-0.3, Math.min(0.3, l * 0.06)); r = w[0] * 235 * s; g2 = w[1] * 225 * s; u = w[2] * 225 * s; } im.data.set([r, g2, u, 255], o); }
    q.putImageData(im, 0, 0); x.imageSmoothingEnabled = true; x.drawImage(t, 0, 0, S, S); const P = (v: number) => (v + HALF) * K, rect = (x0: number, z0: number, x1: number, z1: number, col: string) => { x.fillStyle = col; x.fillRect(P(x0), P(z0), (x1 - x0) * K, (z1 - z0) * K); };
    rect(RUNWAY.x - 21, RUNWAY.z0, RUNWAY.x + 21, RUNWAY.z1, '#5a5d68'); rect(TAXI.x - 10, RUNWAY.z0 + 30, -520, 430, '#6d717d'); rect(400, -90, 800, -42, '#6d717d'); for (const d of DECKS) rect(d.x - d.hx, d.z - d.hz, d.x + d.hx, d.z + d.hz, d.wood ? '#a57b52' : '#8f929c');
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) rect(CITY_X[i] + 6, CITY_Z[j] + 6, CITY_X[i + 1] - 6, CITY_Z[j + 1] - 6, { park: '#6fae5a', police: '#8fa8d8', hospital: '#e4a5a5' }[BLOCKS[`${i},${j}`] as 'park'] ?? '#b9bac2'); for (let i = 0; i < 4; i++) rect(SUB_X[i] + 6, SUB_Z[1] + 6, SUB_X[i + 1] - 6, SUB_Z[0] - 6, '#9cc487'); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) rect(IND_X[i] + 7, IND_Z[j] + 7, IND_X[i + 1] - 7, IND_Z[j + 1] - 7, '#a9a39b');
    const line = (pts: V2[], w: number, col: string, dash: number[] = []) => { x.lineWidth = w * K; x.strokeStyle = col; x.lineJoin = x.lineCap = 'round'; x.setLineDash(dash); x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(P(p.x), P(p.z)) : x.moveTo(P(p.x), P(p.z)))); x.stroke(); x.setLineDash([]); };
    for (const r of roads) if (r.kind === 'dirt') line(r.pts, 8, '#a07a50', [5, 4]); for (const r of roads) if (r.kind !== 'dirt') line(r.pts, 17, '#2d3340'); for (const r of roads) if (r.kind !== 'dirt') line(r.pts, 12, r.kind === 'highway' ? '#ffe2b8' : '#f7f7fa'); line([...circuitLine, circuitLine[0]], 20, '#b03a34'); line([...circuitLine, circuitLine[0]], 14, '#3d404b'); this.extras(x, line);
  }
  /** The bridge and the raised railway, drawn over the finished map. */
  private extras(x: CanvasRenderingContext2D, line: (p: V2[], w: number, c: string, d?: number[]) => void) { void x; line([BRIDGE.a, BRIDGE.b], 17, '#2d3340'); line([BRIDGE.a, BRIDGE.b], 11, '#e08a6a'); const l = this.g.rail?.line; if (l) { line([...l.pts, l.pts[0]], 5, '#2d3340'); line([...l.pts, l.pts[0]], 4, '#c8d2da', [3, 3]); } }
  /** Halcyon Isle, drawn while it builds, or at once if the big map needs it first. */
  private hal: HTMLCanvasElement | null = null;
  private halMap() { if (!this.hal) for (const _ of this.drawHal()); return this.hal!; }
  *drawHal(): Generator<null> {
    if (this.hal) return; const n = 192, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, im = x.createImageData(n, n), st = (HAL.half * 2) / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = i * st - HAL.half, b = j * st - HAL.half, q = halGround(a, b), h = q.h, o = (j * n + i) * 4; let r, g, u; if (inPool(a, b)) { r = 96; g = 200; u = 222; } else if (h < 0) { const d = Math.max(0, 1 + h / 30); r = 26 + d * 40; g = 78 + d * 72; u = 116 + d * 60; } else if (q.s) { r = 214; g = 196; u = 170; } else if (h < 2.6) { r = 226; g = 206; u = 156; } else { r = 92; g = 146; u = 78; } im.data.set([r, g, u, h < -30 ? 0 : 255], o); if (i === n - 1 && j % 6 === 5) yield null; }
    x.putImageData(im, 0, 0); const t = track(COASTER_PTS, true, 4, inLoop); x.strokeStyle = '#ff9a3c'; x.lineWidth = 1.4; x.beginPath(); for (const p of t.pts) x.lineTo((p.x + HAL.half) / st, (p.z + HAL.half) / st); x.closePath(); x.stroke(); this.hal = c;
  }
  /** Veyra Island, drawn the same way. */
  private vey: HTMLCanvasElement | null = null;
  private veyMap() { if (!this.vey) for (const _ of this.drawVey()); return this.vey!; }
  *drawVey(): Generator<null> {
    if (this.vey) return; const n = 192, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, im = x.createImageData(n, n), st = (VEY.half * 2) / n, H = new Float32Array(n * n); for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) H[j * n + i] = veyHeight(i * st - VEY.half, j * st - VEY.half); if (j & 1) yield null; }
    for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) { const a = i * st - VEY.half, b = j * st - VEY.half, h = H[j * n + i], e = h - H[Math.min(n - 1, j + 1) * n + Math.min(n - 1, i + 1)], o = (j * n + i) * 4, s = 0.9 + Math.max(-0.3, Math.min(0.3, e * 0.03)); let q: number[]; if (h < 0) { const d = Math.max(0, 1 + h / 30); q = [26 + d * 40, 78 + d * 72, 116 + d * 60]; } else if (tarnAt(a, b) != null) q = [58, 142, 170]; else { const w = veyColor(VEY.x + a, VEY.z + b, h, Math.abs(e) / st); q = [w[0] * 240 * s, w[1] * 235 * s, w[2] * 235 * s]; } im.data.set([q[0], q[1], q[2], h < -30 ? 0 : 255], o); } if (j & 1) yield null; }
    x.putImageData(im, 0, 0); this.vey = c;
  }
  /** The other far islands. */
  private lands = new Map<string, HTMLCanvasElement>();
  private landMap(l: Land) { if (!this.lands.has(l.id)) for (const _ of this.drawLand(l)); return this.lands.get(l.id)!; }
  *drawLand(l: Land): Generator<null> {
    if (this.lands.has(l.id)) return; const n = 192, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, im = x.createImageData(n, n), st = (l.half * 2) / n, H = new Float32Array(n * n); for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) H[j * n + i] = l.ground(i * st - l.half, j * st - l.half).h; yield null; }
    for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) { const a = i * st - l.half, b = j * st - l.half, h = H[j * n + i], e = h - H[Math.min(n - 1, j + 1) * n + Math.min(n - 1, i + 1)], o = (j * n + i) * 4, s = 0.9 + Math.max(-0.3, Math.min(0.3, e * 0.03)); let q: number[]; if (h < 0) { const d = Math.max(0, 1 + h / 30); q = [26 + d * 40, 78 + d * 72, 116 + d * 60]; } else if (l.water(a, b) != null) q = [58, 142, 170]; else { const w = l.color(l.x + a, l.z + b, h, Math.abs(e) / st); q = [w[0] * 240 * s, w[1] * 235 * s, w[2] * 235 * s]; } im.data.set([q[0], q[1], q[2], h < -30 ? 0 : 255], o); } yield null; }
    x.putImageData(im, 0, 0); this.lands.set(l.id, c);
  }
  /** Dino Island, drawn a few rows at a time while the island builds, or all at once if the big map needs it first. */
  private isle: HTMLCanvasElement | null = null;
  private isleMap() { if (!this.isle) for (const _ of this.drawIsle()); return this.isle!; }
  *drawIsle(): Generator<null> {
    if (this.isle) return; const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!, im = x.createImageData(n, n), st = (DINO.half * 2) / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = i * st - DINO.half, b = j * st - DINO.half, q = isleGround(a, b), h = q.h, o = (j * n + i) * 4; let r, g, u; if (h < 0) { const d = Math.max(0, 1 + h / 30); r = 26 + d * 40; g = 78 + d * 72; u = 116 + d * 60; } else if (q.s) { r = 206; g = 176; u = 128; } else if (h < 2.6) { r = 226; g = 206; u = 156; } else { const k = Math.min(1, h / 130), s = 1 + Math.max(-0.25, Math.min(0.25, (h - isleGround(a + st, b + st).h) * 0.05)); r = (84 + k * 30) * s; g = (138 - k * 50) * s; u = (72 + k * 20) * s; } im.data.set([r, g, u, 255], o); if (i === n - 1 && j % 4 === 3) yield null; }
    x.putImageData(im, 0, 0); this.isle = c;
  }
  setWay(p: V2 | null) { this.way = p; this.routeT = 0; if (!p) this.route = []; }
  /** Keeps the GPS line up to date a couple of times a second. */
  update(dt: number, goal: V2 | null) {
    this.routeT -= dt; const f = this.g.focus, t = goal ?? this.way; if (this.way && Math.hypot(this.way.x - f.x, this.way.z - f.z) < 14) this.way = null; if (!t) { this.route = []; return; } const key = `${Math.round(t.x / 5)},${Math.round(t.z / 5)}`; if (this.routeT > 0 && key === this.routeKey) return; this.routeT = 0.8; this.routeKey = key; const k = this.g.player.vehicle?.kind; this.route = (k && k !== 'car') || onIsle(f.x, f.z) || onIsle(t.x, t.z) ? [f, t] : navPath(f, t);
  }
  /** Kinds switched off in the key, the kind being pointed at, and where each symbol was last drawn. */
  hidden = new Set<string>(); focusKind = ''; hits: { x: number; y: number; r: number; b: Blip }[] = [];
  places(): Blip[] { return PLACES.map((p) => ({ x: p.x, z: p.z, color: '#f7f7fa', icon: p.icon, size: 9 })); }
  private mark(c: CanvasRenderingContext2D, x: number, y: number, b: Blip) {
    const s = b.size ?? 8; if (b.group) { c.beginPath(); c.arc(x, y, s, 0, 7); c.fillStyle = '#ffe2b8'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#10151f'; c.stroke(); c.fillStyle = '#10151f'; c.font = `700 ${s * 1.15}px "Barlow Condensed",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(b.group.length), x, y + 1); return; }
    if (b.yaw != null) { c.save(); c.translate(x, y); c.rotate(-b.yaw + Math.PI); c.fillStyle = b.color; c.strokeStyle = '#10151f'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -s * 1.25); c.lineTo(s * 0.85, s); c.lineTo(0, s * 0.5); c.lineTo(-s * 0.85, s); c.closePath(); c.stroke(); c.fill(); c.restore(); return; }
    c.beginPath(); c.arc(x, y, s, 0, 7); c.fillStyle = b.icon ? '#10151f' : b.color; c.fill(); if (b.icon || b.letter) { c.lineWidth = 1.5; c.strokeStyle = b.icon ? b.color : '#10151f'; c.stroke(); } if (b.icon) { c.save(); c.translate(x - s * 0.68, y - s * 0.68); c.scale((s * 1.36) / 24, (s * 1.36) / 24); c.fillStyle = b.color; c.fill(icon(b.icon), 'evenodd'); c.restore(); } if (b.letter) { c.fillStyle = '#10151f'; c.font = `700 ${s * 1.5}px "Barlow Condensed",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.letter, x, y + 0.5); }
  }
  /** Rotating minimap centred on the player. */
  mini(c: CanvasRenderingContext2D, w: number, h: number, heading: number, zoom: number, blips: Blip[], cone: number) {
    const f = this.g.focus, z = zoom, px = w / 2, py = h * 0.6; c.clearRect(0, 0, w, h); c.save(); c.translate(px, py); c.rotate(heading - Math.PI); c.scale(z / K, z / K); c.translate(-(f.x + HALF) * K, -(f.z + HALF) * K); c.fillStyle = '#1a4e74'; c.fillRect((f.x + HALF) * K - 3000, (f.z + HALF) * K - 3000, 6000, 6000); if (Math.abs(f.x) < 2200 && Math.abs(f.z) < 2200) c.drawImage(this.base, 0, 0); if (this.hal && Math.abs(f.z - HAL.z) < 1100) c.drawImage(this.hal, (HAL.x - HAL.half + HALF) * K, (HAL.z - HAL.half + HALF) * K, HAL.half * 2 * K, HAL.half * 2 * K); if (this.vey && Math.hypot(f.x - VEY.x, f.z - VEY.z) < 1500) c.drawImage(this.vey, (VEY.x - VEY.half + HALF) * K, (VEY.z - VEY.half + HALF) * K, VEY.half * 2 * K, VEY.half * 2 * K); for (const l of LANDS) { const m = this.lands.get(l.id); if (m && Math.hypot(f.x - l.x, f.z - l.z) < 1500) c.drawImage(m, (l.x - l.half + HALF) * K, (l.z - l.half + HALF) * K, l.half * 2 * K, l.half * 2 * K); } if (this.isle && Math.hypot(f.x - DINO.x, f.z - DINO.z) < 1700) c.drawImage(this.isle, (DINO.x - DINO.half + HALF) * K, (DINO.z - DINO.half + HALF) * K, DINO.half * 2 * K, DINO.half * 2 * K);
    if (this.route.length > 1) { c.lineWidth = (5 / z) * K; c.strokeStyle = '#ff7a45'; c.lineJoin = c.lineCap = 'round'; c.beginPath(); this.route.forEach((p, i) => (i ? c.lineTo((p.x + HALF) * K, (p.z + HALF) * K) : c.moveTo((p.x + HALF) * K, (p.z + HALF) * K))); c.stroke(); } c.restore();
    const co = Math.cos(heading - Math.PI), si = Math.sin(heading - Math.PI); for (let b of blips) { const dx = (b.x - f.x) * z, dy = (b.z - f.z) * z; let x = px + dx * co - dy * si, y = py + dx * si + dy * co; b = { ...b, size: (b.size ?? 8) * 1.75 }; const m = b.size! + 3; if (x < m || y < m || x > w - m || y > h - m) { if (!b.edge) continue; const ex = x - px, ey = y - py, k = Math.min(ex > 0 ? (w - m - px) / ex : ex < 0 ? (m - px) / ex : 9, ey > 0 ? (h - m - py) / ey : ey < 0 ? (m - py) / ey : 9); x = px + ex * k; y = py + ey * k; } this.mark(c, x, y, b.yaw != null ? { ...b, yaw: b.yaw - heading + Math.PI } : b); }
    this.mark(c, px, py, { x: 0, z: 0, color: '#fff', yaw: cone - heading + Math.PI, size: 14 });
  }
  /** Full map, north up. */
  full(c: CanvasRenderingContext2D, w: number, h: number, view: { x: number; z: number; s: number }, blips: Blip[], labels: { x: number; z: number; text: string }[]) {
    c.fillStyle = '#1a4e74'; c.fillRect(0, 0, w, h); const X = (x: number) => w / 2 + (x - view.x) * view.s, Y = (z: number) => h / 2 + (z - view.z) * view.s; c.imageSmoothingEnabled = true; c.drawImage(this.base, X(-HALF), Y(-HALF), HALF * 2 * view.s, HALF * 2 * view.s); c.drawImage(this.halMap(), X(HAL.x - HAL.half), Y(HAL.z - HAL.half), HAL.half * 2 * view.s, HAL.half * 2 * view.s); c.drawImage(this.veyMap(), X(VEY.x - VEY.half), Y(VEY.z - VEY.half), VEY.half * 2 * view.s, VEY.half * 2 * view.s); for (const l of LANDS) c.drawImage(this.landMap(l), X(l.x - l.half), Y(l.z - l.half), l.half * 2 * view.s, l.half * 2 * view.s); c.drawImage(this.isleMap(), X(DINO.x - DINO.half), Y(DINO.z - DINO.half), DINO.half * 2 * view.s, DINO.half * 2 * view.s);
    if (this.route.length > 1) { c.lineWidth = 5; c.strokeStyle = '#ff7a45'; c.lineJoin = c.lineCap = 'round'; c.beginPath(); this.route.forEach((p, i) => (i ? c.lineTo(X(p.x), Y(p.z)) : c.moveTo(X(p.x), Y(p.z)))); c.stroke(); }
    blips = gather(blips.filter((b) => !b.kind || !this.hidden.has(b.kind)), view.s, this.focusKind); const at = blips.map((b) => ({ x: X(b.x), y: Y(b.z), r: (b.size ?? 8) * 1.25, fix: !b.icon && !b.letter && !b.group }));
    // Symbols that would overlap are nudged apart so each stays readable.
    for (let n = 0; n < 24; n++) for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) { const p = at[i], q = at[j]; if (p.fix || q.fix) continue; const dx = p.x - q.x || 0.1, dy = p.y - q.y || 0.1, d = Math.hypot(dx, dy), k = (p.r + q.r + 3 - d) / 2 / d; if (k > 0) { p.x += dx * k; p.y += dy * k; q.x -= dx * k; q.y -= dy * k; } }
    // Names of districts look for a free spot above or below the symbols.
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 18px "Barlow Condensed",sans-serif'; for (const l of labels) { const x = X(l.x), w2 = c.measureText(l.text).width / 2 + 4, y0 = Y(l.z), y = [0, -20, 20, -34, 34, -48].map((d) => y0 + d).find((q) => !at.some((p) => Math.abs(p.x - x) < w2 + p.r && Math.abs(p.y - q) < 10 + p.r)); if (y == null) continue; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(16,21,31,.8)'; c.fillStyle = '#fff'; c.strokeText(l.text, x, y); c.fillText(l.text, x, y); }
    this.hits = blips.map((b, i) => ({ x: at[i].x, y: at[i].y, r: at[i].r, b }));
    blips.forEach((b, i) => { const on = !this.focusKind || b.kind === this.focusKind; c.globalAlpha = on ? 1 : 0.18; this.mark(c, at[i].x, at[i].y, { ...b, size: at[i].r * (this.focusKind && on ? 1.35 : 1) }); }); c.globalAlpha = 1;
  }
  /** The symbol under a point of the full map. */
  pick(x: number, y: number): Blip | null { let best: Blip | null = null, bd = 6; for (const h of this.hits) { const d = Math.hypot(h.x - x, h.y - y) - h.r; if (d < bd && h.b.kind) { bd = d; best = h.b; } } return best;
  }
}
