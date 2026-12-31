import type { Game } from './game';
import type { Vehicle } from '../entities/vehicle';
import type { Strike } from '../entities/rig';
import { Color3, DynamicTexture, Mesh, Quaternion, StandardMaterial, VertexData, type InstancedMesh } from '../gfx/babylon';
import { part, partKeys } from '../gfx/models';
import type { Geo, Part } from '../gfx/geo';
import { furnish, refit, roomOf, steering, type Pane, type Room } from '../entities/interiors';
import { THEMES, themeOf, type Theme } from '../entities/themes';
import { drawCentre, drawCluster, SHEET, type Dials } from '../ui/gauges';
import { gearOf, nextTurn, spoken } from '../ui/gps';
import { clamp, damp, rotate, type V3 } from '../core/math';
import { heightAt } from '../world/terrain';

export const RAKE = 0.42;
export interface Grip { y: number; z: number; r: number; rake: number; /** How the hands hold on: a full wheel, a wheel that turns little, or a stick between the knees. */ hold: 'wheel' | 'yoke' | 'stick' }
/** Where the driver's body goes, seen from the driver's own eyes. `turn` is how far the wheel is turned, to the left. */
export function atWheel(e: V3, turn: number, k: Grip): Strike {
  const c = { y: k.y, z: k.z }, hand = (a: number): [number, number, number] => { const R = k.r + 0.03, x = Math.cos(a) * R, y = Math.sin(a) * R; return [x, c.y + y * Math.cos(k.rake) - 0.01, c.z + y * Math.sin(k.rake) - 0.055]; }, t = k.hold === 'yoke' ? turn * 0.4 : turn;
  const hands: [[number, number, number], [number, number, number]] = k.hold === 'stick' ? [[0.17, e.y - 0.56, e.z + 0.3], [-Math.sin(turn) * -0.1, k.y + 0.02, k.z - 0.03]] : [hand(0.25 + t), hand(Math.PI - 0.25 + t)];
  return { hips: [e.y - 0.7, e.z - 0.2], lean: -0.06, hand: hands, foot: [[0.13, e.y - 1.02, e.z + 0.55], [-0.1, e.y - 1.0, e.z + 0.6]], toe: -0.5, look: [0, 0], elbow: [0.6, -0.9, -0.1], knee: [0.15, 1, 0.3] };
}
interface Kit { key: string; name: string; theme: Theme; body: Part; room: Room; lit: Pane[]; aspect: number }
const BLANK: Dials = { speed: 0, unit: 'km/h', max: 200, gear: 'N', revs: 0, health: 1, clock: '10:00', heading: 0, pitch: 0, roll: 0, alt: 0, climb: 0, station: 'Radio off', turn: null, t: 0, beacon: false, km: 0 };
const kits = new Map<string, Kit | null>();
/** The fitted-out cabin of one kind of vehicle, worked out the first time somebody looks out of it. */
function* kitOf(v: Vehicle): Generator<null, Kit | null> {
  const id = v.def.id; let k = kits.get(id); if (k !== undefined) return k; const theme = themeOf(id), name = v.def.craft ? 'craft/' + id : v.def.model ?? ''; if (!theme || !partKeys(name).length) { kits.set(id, null); return null; }
  const body = refit(part(name), v.eyes, theme, id === 'cargoheli'); yield null; const room = roomOf(body, partKeys(name).includes('glass') ? part(name, 'glass') : null, v.eyes, theme); k = { key: 'cabin|' + id, name, theme, body, room, lit: [], aspect: 2 }; kits.set(id, k); return k;
}
/** The player's own arms, the wheel and the whole cabin around them, shown only when looking out from inside. */
export class Cabin {
  private in: Vehicle | null = null; private kit: Kit | null = null; private rim: InstancedMesh | null = null; private fit: InstancedMesh | null = null; private shell: InstancedMesh | null = null; private hid: InstancedMesh | null = null; private panes: Mesh | null = null; private turn = 0; private wait = 0; private from = 0; private lastY = 0; private climb = 0;
  private sheet: DynamicTexture | null = null; private mat: StandardMaterial | null = null; private lit = new Map<string, Mesh>(); private seated = false; private job: Generator<null> | null = null;
  constructor(private g: Game) {}
  update(dt: number, eyes: boolean) {
    const g = this.g, pl = g.player, v = pl.vehicle, c = pl.char, want = eyes && v && !v.dead ? v : null;
    if (want !== this.in || (want && this.seated && c.root.parent !== want.anchor) || (this.hid && want && want.shell !== this.hid)) { this.out(); if (want) this.enter(want); }
    if (!this.in) return; if (this.job?.next().done) this.job = null; const w = this.in, e = w.eyes, k = this.kit, stick = k?.theme.wheel === 'stick', r = k?.room.wheel, rake = k?.theme.layout === 'truck' ? 0.62 : k?.theme.layout === 'cockpit' || k?.theme.wheel === 'yoke' ? 0.2 : RAKE; this.turn += (clamp((w.phys.controls.steer ?? 0) * 1.1, -1.1, 1.1) - this.turn) * damp(9, dt); const hold = stick ? 'stick' : w.kind === 'car' && k?.theme.wheel !== 'yoke' && k?.theme.wheel !== 'formula' ? 'wheel' : 'yoke';
    if (this.seated) c.posing = atWheel(e, this.turn, { y: r?.y ?? e.y - 0.36, z: r?.z ?? e.z + 0.43, r: r?.r ?? 0.185, rake, hold });
    if (this.rim && r) { this.rim.position.set(e.x, r.y, r.z); const tilt = w.def.cls === 'air' ? clamp((w.phys.controls.throttle ?? 0) * 0.12, -0.15, 0.15) : 0; Quaternion.RotationYawPitchRollToRef(0, rake * (stick ? 0 : 1) + tilt, this.turn * (hold === 'wheel' ? 1 : stick ? 0.25 : 0.4), this.rim.rotationQuaternion!); }
    if (this.shell && this.hid) { this.shell.instancedBuffers.tone = this.hid.instancedBuffers.tone; this.shell.instancedBuffers.wear = this.hid.instancedBuffers.wear; }
    if (dt > 0) { const y = w.pos.y; this.climb += (clamp((y - this.lastY) / dt, -20, 20) - this.climb) * damp(3, dt); this.lastY = y; } this.from += Math.abs(w.speed) * dt; this.wait -= dt; if (this.panes && this.wait <= 0) { this.wait = 1 / 12; this.paint(w); }
  }
  private enter(v: Vehicle) {
    const c = this.g.player.char; this.in = v; this.from = 0; this.lastY = v.pos.y; this.climb = 0; this.wait = 0; this.seated = !v.openTop; if (this.seated) { c.root.parent = v.anchor; c.setVisible(true); c.upper(''); c.play('drive'); c.place(v.eyes.x, 0, 0, 0); }
    /* the first time in each vehicle this takes a few frames, so nothing stutters */ this.job = this.outfit(v);
  }
  private *outfit(v: Vehicle): Generator<null> {
    const b = this.g.bank, k = yield* kitOf(v); if (!k) return; const fresh = !this.lit.has(k.key); if (fresh) yield null; const t = k.theme, put = (m: InstancedMesh) => { m.parent = v.anchor; m.rotationQuaternion = new Quaternion(); return m; };
    if (fresh) { /* shapes first, one a frame */ const make: [string, (q: Geo) => void][] = [['#fit', (q) => { k.lit = furnish(q, k.room, t); }]]; if (t.wheel !== 'none') make.push(['#wheel', (q) => steering(q, t, k.room.wheel.r)]); if (t.layout !== 'helm') make.unshift(['#body', (q) => q.part(k.body, { x: 0, y: 0, z: 0 })]); for (const [n, f] of make) { b.source(k.key + n, f); yield null; } this.lit.set(k.key, this.glass(k)); this.lit.get(k.key)!.setEnabled(false); yield null; } this.kit = k;
    if (t.layout !== 'helm') { this.shell = put(b.instance(k.key + '#body', (q) => q.part(k.body, { x: 0, y: 0, z: 0 }))); this.hid = v.shell; this.hid.isVisible = false; if (fresh) yield null; } this.fit = put(b.instance(k.key + '#fit', (q) => { k.lit = furnish(q, k.room, t); })); if (fresh) yield null; if (t.wheel !== 'none') this.rim = put(b.instance(k.key + '#wheel', (q) => steering(q, t, k.room.wheel.r)));
    if (fresh) yield null; const m = this.lit.get(k.key)!; m.parent = v.anchor; m.setEnabled(true); this.panes = m;
  }
  /** The picture that all the instruments are drawn on. */
  private paper() {
    const s = this.g.scene; if (!this.sheet) { this.sheet = new DynamicTexture('dials', { width: SHEET.w, height: SHEET.h }, s, false); this.sheet.anisotropicFilteringLevel = 4; const t = (this.mat = new StandardMaterial('dials', s)); t.disableLighting = true; t.emissiveTexture = this.sheet; t.emissiveColor = Color3.Black(); t.diffuseColor = Color3.Black(); t.specularColor = Color3.Black(); t.backFaceCulling = false; t.fogEnabled = false; }
  }
  /** Prepares the lit material while the game loads, so getting in for the first time does not stutter. Returns a small sample to draw once. */
  sample(at: V3): Mesh { const m = this.glass({ lit: [{ at, hx: 0.5, hy: 0.3, tilt: 0, use: 'cluster' }], aspect: 2 }); const c = this.sheet!.getContext() as unknown as CanvasRenderingContext2D; for (const t of [THEMES.sedan, THEMES.wedge]) { drawCluster(c, t, BLANK, 520, SHEET.face); drawCentre(c, t, BLANK, 520, SHEET.face, () => {}); } this.sheet!.update(true); return m; }
  /** One mesh for all the lit parts of a cabin, which share one picture. */
  private glass(k: Pick<Kit, 'lit' | 'aspect'>): Mesh {
    const s = this.g.scene; this.paper();
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], line = SHEET.face / SHEET.h; for (const p of k.lit) { if (p.use === 'centre') k.aspect = p.hx / p.hy; const n = pos.length / 3, sy = Math.sin(p.tilt), cy = Math.cos(p.tilt), a = p.turn ?? 0; for (const [x, y] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const lx = x * p.hx, ly = y * p.hy * cy, lz = y * p.hy * sy; pos.push(p.at.x + lx * Math.cos(a) + lz * Math.sin(a), p.at.y + ly, p.at.z + lz * Math.cos(a) - lx * Math.sin(a)); if (p.use === 'glow') uv.push(0.5, 1 - (line + 1) / 2); else { const u = (x > 0 ? 0.001 : 0.499) + (p.use === 'centre' ? 0.5 : 0); uv.push(u, y > 0 ? 0.998 : 1 - line + 0.008); } } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const v = new VertexData(), m = new Mesh('dials', s); v.positions = pos; v.uvs = uv; v.indices = idx; v.applyToMesh(m); m.material = this.mat; m.isPickable = false; return m;
  }
  /** What the instruments read right now. */
  read(v: Vehicle): Dials {
    const g = this.g, mt = g.settings.metric, f = mt ? 3.6 : 2.237, car = !!v.def.handling, top = v.def.handling?.top ?? v.def.craft?.top ?? 60, gr = gearOf(v.speed, top), thr = Math.abs(v.phys.controls.throttle ?? 0), h = g.sky.hour, q = v.phys.body.rotation(), n = rotate(q, { x: 0, y: 0, z: 1 }), l = rotate(q, { x: 1, y: 0, z: 0 }), p = v.pos, r = g.map.route, turn = !g.inside && !g.races.active && r.length > 2 ? nextTurn(g.focus, r, Math.abs(v.speed) > 3 ? v.yaw : undefined) : null; const m = Math.floor((h % 1) * 60);
    return { speed: Math.abs(v.speed) * f, unit: mt ? 'km/h' : 'mph', max: Math.ceil((top * 1.15 * f) / 20) * 20, gear: car ? gr.gear : '', revs: car ? Math.max(0.1, gr.revs) : Math.min(1, 0.2 + (Math.abs(v.speed) / top) * 0.5 + thr * 0.25), health: v.health / v.maxHealth, clock: `${Math.floor(h) % 24}:${String(m).padStart(2, '0')}`, heading: Math.PI - v.yaw, pitch: Math.asin(clamp(n.y, -1, 1)), roll: Math.asin(clamp(l.y, -1, 1)), alt: v.def.cls === 'sub' ? p.y : p.y - Math.max(0, heightAt(p.x, p.z)), climb: this.climb, station: g.audio.stations[g.audio.station], turn: turn ? { way: turn.way, metres: spoken(turn.metres, mt) } : null, t: performance.now() / 1000, beacon: v.siren, km: this.from / 1000 };
  }
  private paint(v: Vehicle) {
    const k = this.kit!, t = k.theme, c = this.sheet!.getContext() as unknown as CanvasRenderingContext2D, d = this.read(v), H = SHEET.face, half = SHEET.w / 2, box = (x: number, W: number, draw: () => void) => { c.save(); c.beginPath(); c.rect(x, 0, half, H); c.clip(); c.translate(x, 0); c.scale(half / W, 1); draw(); c.restore(); };
    /* dimmer after dark */ this.sheet!.level = this.g.sky.hour < 6 || this.g.sky.hour > 19.5 ? 0.72 : 1; box(0, 520, () => drawCluster(c, t, d, 520, H)); const W = Math.max(330, H * k.aspect); box(half, W, () => drawCentre(c, t, d, W, H, (q, w, h) => this.g.map.mini(q, w, h, v.yaw, 0.45, [], v.yaw))); c.fillStyle = t.glow; c.fillRect(0, H, SHEET.w, SHEET.h - H); this.sheet!.update(true);
  }
  private out() {
    this.job = null;
    for (const m of [this.rim, this.fit, this.shell]) if (m) this.g.bank.release(m); this.rim = this.fit = this.shell = null; if (this.hid) { this.hid.isVisible = true; this.hid = null; } if (this.panes) { this.panes.parent = null; this.panes.setEnabled(false); this.panes = null; } this.kit = null;
    if (!this.in) return; this.in = null; this.turn = 0; if (!this.seated) return; this.seated = false; const pl = this.g.player, c = pl.char; c.posing = null; if (pl.vehicle && !pl.vehicle.openTop) { c.root.parent = null; c.setVisible(false); } else if (!pl.vehicle) c.root.parent = null;
  }
  /** Before a vehicle goes away its driver must have left it. */
  gone(v: Vehicle) { if (this.in === v) this.out(); }
}
