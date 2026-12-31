import type { Game } from './game';
import type { Option } from './interact';
import type { Vehicle } from '../entities/vehicle';
import { Quaternion, TransformNode, Vector3, type InstancedMesh } from '../gfx/babylon';
import { part, partKeys } from '../gfx/models';
import { HOODS, bay, coat, panel, skinOf, split, type Bay, type Hood } from '../entities/hoods';
import { ENGINES, engine, spinner, type Spinner } from '../entities/engines';
import { clamp, rotate, type V3 } from '../core/math';

const TAU = Math.PI * 2;
/** Turns of each engine that has been built, by car. */
const turning = new Map<string, Spinner[]>();
/** How much of its strength a tune-up by the roadside can bring a car back to. */
export const MENDED = 0.7;
/** One car at a time stands with its bonnet up. Closed cars cost nothing: the panel is cut out and the engine built when somebody first lifts it. */
export class Bonnet {
  car: Vehicle | null = null; private hood!: Hood; private bits: InstancedMesh[] = []; private lids: InstancedMesh[] = []; private rods: InstancedMesh[] = []; private wheels: { m: InstancedMesh; s: Spinner; a: number }[] = []; private motor: InstancedMesh | null = null; private hinge: TransformNode | null = null; private hid: InstancedMesh | null = null; private pane: InstancedMesh | null = null;
  private job: Generator<null> | null = null; private up = 0; private to = 0; private t = 0; private revs = 0; private gas = 0; private mending = false;
  constructor(private g: Game) {}
  private hoodOf(v: Vehicle) { const n = v.def.model; return n?.startsWith('auto/') && ENGINES[v.def.id] ? HOODS[n.slice(5)] : undefined; }
  /** Where somebody stands to lift the bonnet: at the end of the car, or beside a lorry. */
  private spot(v: Vehicle, h: Hood, p: V3): V3 { const b = v.pos, q = v.phys.body.rotation(), l = h.stand ? rotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, { x: p.x - b.x, y: 0, z: p.z - b.z }) : null, o = rotate(q, l ? { x: Math.sign(l.x) * h.stand![0], y: 0, z: h.stand![1] } : { x: 0, y: 0, z: h.end * (v.length / 2 + 0.45) }); return { x: b.x + o.x, y: b.y + o.y, z: b.z + o.z }; }
  private at(): Vehicle | null {
    const g = this.g, p = g.player.pos; let best: Vehicle | null = null, bd = 1.15; for (const v of g.fleet.list) { if (v.dead || v.driver !== 'none' || Math.abs(v.speed) > 0.4) continue; const h = this.hoodOf(v); if (!h) continue; const s = this.spot(v, h, p), d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd && Math.abs(s.y - p.y) < 1.6) { bd = d; best = v; } } return best;
  }
  option(): Option | null {
    const g = this.g, v = g.player.vehicle || g.inside || g.police.wanted.stars ? null : this.at(); if (!v || this.mending) return null; const d = ENGINES[v.def.id], h = this.hoodOf(v)!, what = h.low && !h.bare && h.half > 0.5 ? 'cab' : h.end < 0 ? 'engine cover' : 'bonnet';
    if (this.car !== v || !this.to) return { text: what === 'cab' ? 'Tip the cab forward' : `Open the ${what}`, run: () => { this.face(v); g.player.char.act('interact', 1.2); this.open(v); g.toast(`${d.name}: ${d.n} cylinders, ${d.litres.toFixed(1)} litres, ${d.power} horsepower`, 'info'); } };
    if (this.up < 0.9) return null; const hurt = v.health < v.maxHealth * MENDED;
    return { text: 'Work on the engine', run: () => { this.face(v); g.menus.choose(d.name, [
      { name: v.idle ? 'Switch it off' : 'Start the engine', note: v.idle ? 'Peace and quiet' : d.about, run: () => { v.idle = !v.idle; if (v.idle) this.gas = 0.5; g.player.char.act('interact', 1.2); } },
      ...(v.idle ? [{ name: 'Rev it', note: 'Listen to it sing', run: () => { this.gas = 1.1; g.player.char.act('interact', 1.2); } }] : []),
      { name: 'Check the oil and belts', note: hurt ? 'Gets a damaged car going again' : 'It is in good shape', run: () => this.mend(v) },
      { name: `Close the ${what === 'cab' ? 'cab' : what}`, note: 'Mind your fingers', run: () => { g.player.char.act('interact', 1.2); this.shut(); } }]); } };
  }
  private face(v: Vehicle) { const p = this.g.player, h = this.hoodOf(v)!, b = v.pos, o = rotate(v.phys.body.rotation(), { x: 0, y: 0, z: h.stand?.[1] ?? 0 }); p.yaw = Math.atan2(b.x + o.x - p.pos.x, b.z + o.z - p.pos.z); }
  private mend(v: Vehicle) { const g = this.g; v.idle = false; this.mending = true; g.player.char.act('fix', 1); void (async () => { await new Promise((r) => setTimeout(r, 2600)); this.mending = false; if (v.dead || g.player.dead) return; if (v.health < v.maxHealth * MENDED) { v.health = v.maxHealth * MENDED; g.toast('It will hold until you reach a garage', 'good'); } else g.toast('Oil full, belts tight. Nothing to do', 'good'); g.audio.check(); g.manners.act(g.player.char, 'thumb'); })(); }
  open(v: Vehicle) { if (this.car !== v) { this.drop(); this.car = v; this.job = this.build(v); } this.to = 1; this.g.audio.click(); }
  shut() { this.to = 0; if (this.car) this.car.idle = false; }
  /** Cuts the body and builds the engine over a few frames, so nothing stutters. */
  private *build(v: Vehicle): Generator<null> {
    const b = this.g.bank, name = v.def.model!, h = (this.hood = this.hoodOf(v)!), id = v.def.id, key = 'hood|' + id, d = ENGINES[id]; let top: ReturnType<typeof skinOf> | null = null, two: ReturnType<typeof split> | null = null; const cutting = () => { top ??= skinOf(part(name), h); return (two ??= split(part(name), h, top)); };
    const has = b.has(key + '#rest'); if (!has) { top = skinOf(part(name), h); yield null; cutting(); yield null; } b.source(key + '#rest', (g) => g.part(cutting().rest, { x: 0, y: 0, z: 0 })); if (!has) yield null; b.source(key + '#lid', (g) => panel(g, cutting().lid, h)); if (!has) yield null;
    let room: Bay | null = null; b.source(key + '#bay', (g) => { const l = cutting().lid; room = bay(g, h, top!, coat(l)); }); if (!has) yield null; b.source(key + '#motor', (g) => turning.set(key, engine(g, d, room!))); if (!has) yield null;
    const see = partKeys(name).includes('glass') && (h.end < 0 || (h.low && !h.bare)); const glass = see ? split(part(name, 'glass'), h.end < 0 ? { ...h, skin: undefined, low: 0.6 } : h, () => 0) : null; if (glass && !has) yield null;
    const hinge = (this.hinge = new TransformNode('hinge', this.g.scene)); hinge.parent = v.anchor; hinge.rotationQuaternion = new Quaternion(); const put = (m: InstancedMesh, on: TransformNode = v.anchor) => { m.parent = on; this.bits.push(m); return m; }, tone = v.shell.instancedBuffers.tone, wear = v.shell.instancedBuffers.wear;
    const rest = put(b.instance(key + '#rest', () => {})), lid = put(b.instance(key + '#lid', () => {}), hinge); this.lids = [rest, lid]; if (!h.bare) this.lids.push(put(b.instance(key + '#bay', () => {}))); for (const m of this.lids) { m.instancedBuffers.tone = tone; m.instancedBuffers.wear = wear; }
    if (glass) { for (const [k, q, on] of [['#gr', glass.rest, v.anchor], ['#gl', glass.lid, hinge]] as const) if (q.idx.length) put(b.sheer(key + k, (g) => g.part(q, { x: 0, y: 0, z: 0 })), on); this.pane = v.glass; }
    lid.position.set(0, -h.hinge[0], -h.hinge[1]); for (const m of this.bits) if (m.parent === hinge) m.position.copyFrom(lid.position); hinge.position.set(0, h.hinge[0], h.hinge[1]);
    this.motor = put(b.instance(key + '#motor', () => {})); for (const s of turning.get(key)!) { const m = put(b.instance(`spin|${s.kind}|${s.axis}|${s.r.toFixed(3)}`, (g) => spinner(g, s))); m.position.set(s.at.x, s.at.y, s.at.z); m.rotationQuaternion = new Quaternion(); this.wheels.push({ m, s, a: 0 }); }
    for (let i = 0; i < 2; i++) { const m = put(b.instance('hoodrod', (g) => { g.surf = 7; g.cyl(0, 0, 0, 0.007, 0.007, 1, [206, 210, 216], { seg: 8 }); g.surf = 8; g.cyl(0, 0, 0, 0.012, 0.012, 0.5, [24, 24, 27], { seg: 8 }); g.surf = 0; })); m.rotationQuaternion = new Quaternion(); this.rods.push(m); }
    this.hid = v.shell; this.hid.isVisible = false; if (this.pane) this.pane.isVisible = false;
  }
  update(dt: number) {
    const v = this.car; if (!v) return; const g = this.g, f = g.focus; if (this.job) { if (v.dead || !g.fleet.list.includes(v)) return this.drop(); if (!this.job.next().done) return; this.job = null; }
    /* a car that is driven off, wrecked, repainted or left behind closes by itself */ if (v.dead || !g.fleet.list.includes(v) || v.shell !== this.hid || v.driver !== 'none' || Math.hypot(v.pos.x - f.x, v.pos.z - f.z) > 28 || g.inside) return this.drop();
    this.t += dt; const h = this.hood; this.up = clamp(this.up + (this.to ? dt / 1.05 : -dt / 0.8), 0, 1); if (!this.to && !this.up) { g.audio.shut(); return this.drop(); } const k = this.up * this.up * (3 - 2 * this.up), a = -h.open * k; Quaternion.RotationAxisToRef(Vector3.Right(), a, this.hinge!.rotationQuaternion!);
    /* gas struts follow the panel */ const [r0, r1] = h.rod, dy = r1.y - h.hinge[0], dz = r1.z - h.hinge[1], c = Math.cos(a), s = Math.sin(a), ty = h.hinge[0] + dy * c - dz * s, tz = h.hinge[1] + dy * s + dz * c; this.rods.forEach((m, i) => { const x = i ? -r0.x : r0.x, y = ty - r0.y, z = tz - r0.z, L = Math.hypot(y, z) || 0.01; m.position.set(x, r0.y, r0.z); m.scaling.y = L; Quaternion.RotationAxisToRef(Vector3.Right(), Math.atan2(z, y), m.rotationQuaternion!); });
    this.gas = Math.max(0, this.gas - dt); const want = v.idle ? 1 + (this.gas > 0 ? 3.4 : 0) : 0; this.revs += (want - this.revs) * Math.min(1, dt * (want > this.revs ? 4 : 2.2)); if (this.revs < 0.01) this.revs = 0; v.rev = clamp((this.revs - 1) / 3.4, 0, 1);
    if (this.revs) { for (const w of this.wheels) { w.a = (w.a + w.s.rate * Math.min(2.2, this.revs) * dt) % TAU; Quaternion.RotationAxisToRef(w.s.axis === 'z' ? Vector3.Forward(true) : Vector3.Right(), w.a, w.m.rotationQuaternion!); } const old = ENGINES[v.def.id].power < 90 ? 2.2 : 1; this.motor!.position.set(Math.sin(this.t * 71) * 0.0011 * old, Math.sin(this.t * 93) * 0.0009 * old * (1 + v.rev), 0); }
  }
  /** Puts the car back as it was, at once. */
  drop() { const v = this.car; this.job = null; this.car = null; this.up = this.to = this.revs = 0; if (this.hid) this.hid.isVisible = true; if (this.pane) this.pane.isVisible = true; this.hid = this.pane = null; if (v) { v.idle = false; v.rev = 0; } for (const m of this.bits) this.g.bank.release(m); this.bits = []; this.lids = []; this.rods = []; this.wheels = []; this.motor = null; this.hinge?.dispose(); this.hinge = null; }
  gone(v: Vehicle) { if (this.car === v) this.drop(); }
}
