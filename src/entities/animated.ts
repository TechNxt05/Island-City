import { trimHems } from './hems';
import { DIGITS, GRIPS, findFingers, flex, type Fingers, type Grip, type GripName } from './fingers';
import { download, downloadJson } from '../core/download';
import { unzip } from '../gfx/models';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Bone } from '@babylonjs/core/Bones/bone';
import { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { Matrix, Mesh, Quaternion, TransformNode, Vector3, VertexBuffer, type Scene, type StandardMaterial } from '../gfx/babylon';
import type { Casters } from '../gfx/casters';
import { footAt, handAt, rollArm, reach, plant, Pose, RigData, mixPose, palette, pull, ride, sample, shoulder, tilt, strike, sway, twist, hipsAt, unpack, type Face, type Mood, type Outfit, type Ride, type RigFile, type Stance, type Strike } from './rig';

/** Hands our own bone matrices to the engine instead of letting it animate bones one by one. */
/** People and dinosaurs get the same bone count, so they share one shader and nothing has to compile during play. */
const BONES = 40;
/** The faces' six bones follow the body's own, and the fingers follow those. */ const FACE = 6;
/** Where the fingers of each body turn. */ const FINGERS = new WeakMap<Mesh, Fingers>();
class PosedSkeleton extends Skeleton {
  data: Float32Array; constructor(scene: Scene, n: number) { super('posed', 'posed', scene); this.useTextureToStoreBoneMatrices = false; for (let i = 0; i < n; i++) new Bone('b' + i, this, null, Matrix.Identity()); this.data = new Float32Array((n + 1) * 16); for (let i = 0; i <= n; i++) for (const k of [0, 5, 10, 15]) this.data[i * 16 + k] = 1; }
  override prepare() {} override getTransformMatrices() { return this.data; }
}
/** Downloads and unpacks a rig file: moves plus ready-to-draw bodies. */
export class RigSet {
  data!: RigData; private src = new Map<string, Mesh>();
  constructor(private scene: Scene, private mat: StandardMaterial, /** Gets the pictures for a body and makes the material that shows them. */ private dress?: { fetch(tex: string[]): Promise<void>; make(tex: string[]): StandardMaterial | null; drop(tex: string[]): void }) {}
  private skins = new Map<string, StandardMaterial>();
  /** Pictures a body normally uses. */ pictures(id: string) { return this.extra.get(id)?.o.tex; }
/** The material showing a set of pictures, once they have all arrived. */ private shown(tex: string[]) { const k = tex.join('|'); let m = this.skins.get(k) ?? null; if (!m && this.dress) { m = this.dress.make(tex); if (m) this.skins.set(k, m); } return m; }
  /** Frees a body nobody shows any more, with the pictures only it used. False while somebody still wears it. */
  drop(id: string) {
    const o = this.extra.get(id)?.o; if (!o?.tex) return false; const mine = (k: string) => k.startsWith(id + '|') || k.startsWith(id + '#far|'), srcs = [...this.src].filter(([k]) => mine(k)), geo = new Set(srcs.map(([, m]) => m.geometry)); if (this.scene.meshes.some((m) => m.name === 'person' && geo.has((m as Mesh).geometry))) return false;
    for (const [k, m] of srcs) { m.dispose(); this.src.delete(k); } this.extra.delete(id); this.extra.delete(id + '#far'); const kept = new Set([...this.extra.values()].flatMap((e) => e.o.tex ?? [])), gone = o.tex.filter((x) => !kept.has(x)); for (const [k, m] of this.skins) if (k.split('|').some((x) => gone.includes(x))) { m.dispose(); this.skins.delete(k); } this.dress?.drop(gone); return true;
  }
  /** The colour's fourth value says what the skin is made of (dinosaurs). */ keepAlpha = false;
  async load(name: string) { const [j, b] = await Promise.all([downloadJson<RigFile>(name + '.json'), download(name + '.bin').then(unzip)]); this.data = new RigData(j, b); }
  private extra = new Map<string, { o: Outfit; bin: ArrayBuffer }>();
  has(id: string) { return this.extra.has(id); }
  /** Height of the heels of a body, in metres. */
  heels(id: string) { return (this.extra.get(id)?.o ?? this.data.file.outfits[id])?.up ?? 0; }
  /** Adds bodies made here and now. */
  put(id: string, list: Record<string, Outfit>, bin: ArrayBuffer) { for (const [k, o] of Object.entries(list)) this.extra.set(id + k, { o, bin }); }
  /** Where the face of a body turns. */ face(id: string) { return this.extra.get(id)?.o.face ?? null; }
  /** Adds bodies from a small file of their own: length of the list, the list, then the points. */
  async add(file: string, as: string) { const all = await download(file).then(unzip), n = new DataView(all).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(all, 4, n))) as Record<string, Outfit>, bin = all.slice(4 + n); const t = Object.values(list)[0]?.tex; if (t) await this.dress?.fetch(t); for (const [k, m] of this.src) if (k.startsWith(as + '|') || k.startsWith(as + '#far|')) { m.dispose(); this.src.delete(k); } for (const [k, o] of Object.entries(list)) this.extra.set(k.includes('#') ? as + '#far' : as, { o, bin }); }
  /** Colours as stored: red, green, blue and what it is made of (people: kind + 16 * slot). */
  body(id: string, key: string, recolor?: (c: Uint8Array) => void, tex: string[] | StandardMaterial | undefined = this.pictures(id)): Mesh {
    const material = Array.isArray(tex) ? this.shown(tex) ?? this.mat : tex ?? this.mat;
    const k = id + '|' + key; let m = this.src.get(k); if (!m) {
      const own = this.extra.get(id), o: Outfit = own?.o ?? this.data.file.outfits[id], bin = own?.bin ?? this.data.bin, e = this.scene.getEngine(), P = new Float32Array(o.v * 3), raw = o.packed ? unpack(bin, o.pos, o.v, 3) : new Int16Array(bin, o.pos, o.v * 3); for (let i = 0; i < raw.length; i++) P[i] = raw[i] * (o.scale ?? 1 / 8192); const N = new Int8Array(o.v * 4), rn = new Int8Array(bin, o.nor, o.v * 3); for (let i = 0; i < o.v; i++) { N[i * 4] = rn[i * 3]; N[i * 4 + 1] = rn[i * 3 + 1]; N[i * 4 + 2] = rn[i * 3 + 2]; } const C = new Uint8Array(bin.slice(o.col, o.col + o.v * 4)); recolor?.(C); if (!this.keepAlpha) for (let i = 3; i < C.length; i += 4) C[i] = 255;
      m = new Mesh('body:' + k, this.scene); const vb = (d: Int8Array | Uint8Array, kind: string, size: number, type: number, norm: boolean) => m!.setVerticesBuffer(new VertexBuffer(e, d, kind, false, false, 4, false, 0, size, type, norm, true), false);
      m.setVerticesBuffer(new VertexBuffer(e, P, VertexBuffer.PositionKind, false), true, o.v); vb(N, VertexBuffer.NormalKind, 3, VertexBuffer.BYTE, true); vb(C, VertexBuffer.ColorKind, 4, VertexBuffer.UNSIGNED_BYTE, true); const canon = o.canon == null ? null : o.big ? new Int16Array(bin, o.canon, o.v * 4) : unpack(bin, o.canon, o.v, 3, 4), d = this.data, hand = canon && d.n === 20 && !id.includes('#far') ? findFingers(P, canon, new Uint8Array(bin, o.bone, o.v * 4), new Uint8Array(bin, o.weight, o.v * 4), [d.bone('Hand.L'), d.bone('Hand.R')], d.n + FACE, new Uint8Array(bin, o.col, o.v * 4), o.skel) : null; if (hand) FINGERS.set(m, hand.fingers); vb(hand?.bone ?? new Uint8Array(bin, o.bone, o.v * 4), VertexBuffer.MatricesIndicesKind, 4, VertexBuffer.UNSIGNED_BYTE, false); vb(hand?.weight ?? new Uint8Array(bin, o.weight, o.v * 4), VertexBuffer.MatricesWeightsKind, 4, VertexBuffer.UNSIGNED_BYTE, true); if (canon) m.setVerticesBuffer(new VertexBuffer(e, canon, 'canon', false, false, 8, false, 0, 4, VertexBuffer.SHORT, true, true), false); const tri = o.big ? /* short numbers, so made people share the shader of all the others */ Uint16Array.from(new Uint32Array(bin, o.idx, o.t)) : o.packed ? new Uint16Array(unpack(bin, o.idx, o.t, 1).buffer) : new Uint16Array(bin, o.idx, o.t); m.setIndices(o.tex || o.big ? trimHems(P, new Uint8Array(bin, o.col, o.v * 4), tri) : tri, o.v);
      m.material = material; m.hasVertexAlpha = false; m.numBoneInfluencers = 4; m.isPickable = false; m.setEnabled(false); this.src.set(k, m);
    } return m;
  }
}
/** For bodies without marks for a face: everything follows the head. */
const STILL: Face = { l: [0, 0, 0], r: [0, 0, 0], jaw: [0, 0, 0], shut: 0 }, REST: Mood = { shut: 0, jaw: 0, look: [0, 0], brow: 0 };
const LEADS = new Map<string, number>();
export class Animated {
  root: TransformNode; mesh: Mesh; private sk: PosedSkeleton; private pose: Pose; private from: Pose; private up: Pose; private joints: Float32Array; private cur = ''; private t = 0; private rate = 1; private loop = true; private once = 0; private blend = 1; private fadeT = 0.16; protected skel: string;
  private upClip = ''; private upT = 0; private upRate = 1; private upLoop = true; private upW = 0; private upOn = false; /** Up and down aim in radians. */ pitch = 0; private held: { node: TransformNode; bone: number }[] = [];
  constructor(protected rig: RigSet, body: Mesh, skel: string, scale: number, protected casters: Casters | null, private mask: Uint8Array | null = null, reach = 1.3) {
    const scene = body.getScene(), n = rig.data.n; this.skel = skel; this.fingers = FINGERS.get(body) ?? null; this.root = new TransformNode('char', scene); this.root.rotationQuaternion = new Quaternion(); this.root.scaling.setAll(scale); this.sk = new PosedSkeleton(scene, Math.max(n, BONES)); this.mesh = body.clone('person', this.root, true); this.mesh.setEnabled(true); this.mesh.skeleton = this.sk; this.mesh.isPickable = false; this.mesh.receiveShadows = false; this.box = new BoundingInfo(new Vector3(-reach, -0.2, -reach), new Vector3(reach, reach * 1.7, reach)); this.mesh.setBoundingInfo(this.box); this.mesh.doNotSyncBoundingInfo = false;
    const full = !!rig.data.get(skel).pos; this.pose = new Pose(n, full); this.from = new Pose(n, full); this.up = new Pose(n, full); this.joints = new Float32Array(n * 3); casters?.addShadowCaster(this.mesh); this.play('idle'); this.t = Math.random() * 3; this.apply();
  }
  private far: Mesh | null = null; private near = true;
  /** Adds a simpler body on the same bones for use at a distance. */
  addFar(body: Mesh) { const m = (this.far = body.clone('person', this.root, true)); m.skeleton = this.sk; m.isPickable = false; m.setBoundingInfo(this.mesh.getBoundingInfo()); m.doNotSyncBoundingInfo = false; m.setEnabled(false); this.casters?.addShadowCaster(m); }
  detail(near: boolean) { if (this.far && near !== this.near) { this.near = near; this.mesh.setEnabled(near); this.far.setEnabled(!near); } }
  /** Changes clothes without a break in the movement. */
  redress(body: Mesh, far: Mesh, then: () => void = () => {}) { const turn = ++this.dressing, go = () => { if (turn !== this.dressing || this.mesh.isDisposed() || !body.geometry || !far.geometry) return; const put = (from: Mesh, to: Mesh) => { from.geometry!.applyToMesh(to); to.releaseSubMeshes(); new SubMesh(0, 0, from.getTotalVertices(), 0, from.getTotalIndices(), to); to.material = from.material; to.setBoundingInfo(this.box); }; put(body, this.mesh); this.fingers = FINGERS.get(body) ?? null; if (this.far) put(far, this.far); then(); }; /* the old clothes stay on until the new ones can be drawn */ if (body.material!.isReady(this.mesh, true)) go(); else body.material!.forceCompilationAsync(this.mesh).then(go, go); }
  /** Extra movement laid over the pose, and over the finished bones. The value after the last bone is free for the shader. */ layer: ((p: Pose) => void) | null = null; after: ((bones: Float32Array, joints: Float32Array) => void) | null = null;
  private dressing = 0; /** Hides the head, for looking through these eyes. */ headless = false;
  private box: BoundingInfo;
  /** Set for people whose face can move. */ face: Face | null = null; mood: Mood = { shut: 0, jaw: 0, look: [0, 0], brow: 0 }; private headAt = -2;
  dispose() { if (this.far) { this.casters?.removeShadowCaster(this.far); this.far.dispose(); } this.casters?.removeShadowCaster(this.mesh); for (const h of this.held) h.node.dispose(); this.mesh.dispose(); this.sk.dispose(); this.root.dispose(); }
  private fingers: Fingers | null = null; private bent = new Float32Array(DIGITS * 2); private palms: [number, number] | null = null;
  /** What each hand does, left then right, when it is not simply following the movement. */ hands: [GripName | null, GripName | null] = [null, null];
  /** The grip a hand should have right now. */
  protected gripOf(side: 'L' | 'R'): GripName {
    const own = this.hands[side === 'L' ? 0 : 1]; if (own) return own; if (this.riding) return 'hold'; const up = this.upOn ? this.upClip : '', arms = up || this.cur; if (/^(jab|cross|guard|hit|hithead|hook|kick|round)$/.test(arms)) return 'fist'; if (/^(pistol|aim|shoot|reload)$/.test(up)) return side === 'R' ? 'gun' : 'hold';
    const b = this.rig.data.bone('Hand.' + side); if (this.held.some((h) => h.bone === b && h.node.getChildMeshes(false).some((m) => m.isEnabled() && m.isVisible))) return side === 'R' && this.stance?.left ? 'gun' : 'hold'; if (this.stance?.left && this.stanceK > 0.3) return 'hold'; if (arms === 'drive') return 'hold'; if (/^(swim|tread|fall|die)$/.test(arms)) return 'open'; if (/^(jog|sprint|roll|jump|flip)$/.test(arms)) return 'run'; return 'rest';
  }
  private squeeze(dt: number) { if (!this.fingers || !this.near) return; const k = Math.min(1, dt * 11), life = this.t * 0.9; for (let h = 0; h < 2; h++) { const name = this.gripOf(h ? 'R' : 'L'), g: Grip = GRIPS[name], loose = name === 'rest' ? 0.05 : 0; for (let i = 0; i < DIGITS; i++) { const a = h * DIGITS + i; this.bent[a] += (g[i] + Math.sin(life + i * 0.8 + h * 2) * loose - this.bent[a]) * k; } } }
  get current() { return this.cur; } get acting() { return this.once > 0; } get rigData() { return this.rig.data; }
  /** Draw every nth update only; used for people far away. */ lazy = 1; private skipN = 0;
  /** Both hands on a long weapon, and how fully the pose applies. */ stance: Stance | null = null; stanceK = 0;
  /** Set while sitting on something with handlebars. */ riding: Ride | null = null; /** Set while a sport decides where hands and feet go. */ posing: Strike | null = null;
  /** Height of the heels worn. */ heels = 0; private heelK = 1;
  /** Raises the head by this many radians while standing or strolling; the library's own poses look at the floor. */ lift = 0; private heads: [Uint8Array, Uint8Array] | null = null; /** Brings the feet closer together, so people stand at ease. */ private shins: Uint8Array[] | null = null;
  /** How far a blow has bent the body, sideways, forwards and round, and how fast. A spring pulls it back. */
  private bend = [0, 0, 0]; private bendV = [0, 0, 0]; private top = 0; private chain: Uint8Array[] | null = null;
  /** Jolts the body the way a blow travels, laid over whatever is playing. x is to their left, z is forwards. */
  flinch(x: number, z: number, power: number, high: boolean) { const v = this.bendV; v[0] += x * power * 9; v[1] += z * power * 9; v[2] += (Math.random() < 0.5 ? -1 : 1) * power * 5; this.top = high ? 1 : 0.35; }
  /** How far to move the body so that its hips stay put when a clip starts, in its own directions. */
  shift(clip: string) { const h = hipsAt(this.rig.data, this.skel, clip), k = this.root.scaling.x; return { x: (this.pose.h[0] - h[0]) * k, z: (this.pose.h[2] - h[2]) * k }; }
  play(name: string, speed = 1, loop = true, fade = 0.16) {
    if (!this.rig.data.has(name, this.skel)) return; if (this.cur === name && loop) { this.rate = speed; return; } if (this.once > 0 && loop) return;
    /* from one pace to another the same foot stays in front, so nobody stumbles */ const GAIT = /^(walk|jog|sprint)$/, step = loop && GAIT.test(name) && GAIT.test(this.cur); const at = step ? (((this.t / this.rig.data.length(this.cur, this.skel) - this.lead(this.cur)) % 1) + 1 + this.lead(name)) % 1 : 0; if (step) fade = Math.max(fade, 0.24);
    this.from.copy(this.pose); this.blend = this.cur ? 0 : 1; this.fadeT = fade; this.cur = name; this.t = at * this.rig.data.length(name, this.skel); this.rate = speed; this.loop = loop; this.once = loop ? 0 : this.rig.data.length(name, this.skel) / speed;
  }
  /** The point of a stride, from 0 to 1, at which the left foot is furthest forward. */
  private lead(clip: string) { const k = this.skel + clip; let v = LEADS.get(k); if (v == null) { const d = this.rig.data, p = new Pose(d.n, !!d.get(this.skel).pos), L = d.length(clip, this.skel); let best = -9; v = 0; for (let i = 0; i < 24; i++) { sample(d, this.skel, clip, (i / 24) * L, true, p); const z = footAt(d, this.skel, p, 'L')[2]; if (z > best) { best = z; v = i / 24; } } LEADS.set(k, v); } return v; }
  private free: Pose | null = null;
  /** Puts one hand at a point in metres from the feet, `k` of the way from where it is, and rolls the forearm. */
  protected reach(p: Pose, side: 'L' | 'R', at: [number, number, number], k = 1, roll = 0, pole?: [number, number, number]) { const d = this.rig.data, s = this.root.scaling.x; if (k >= 1 && !roll && !pole) return reach(d, this.skel, p, side, at, s); (this.free ??= new Pose(d.n, !!p.p)).copy(p); const h = handAt(d, this.skel, p, side); reach(d, this.skel, p, side, [0, 1, 2].map((i) => h[i] * s + (at[i] - h[i] * s) * k) as [number, number, number], s, pole); if (roll) rollArm(d, this.skel, p, side, roll); if (k < 1) mixPose(p, this.free, 1 - Math.min(1, k * 2.2)); }
  /** How much higher the left foot is than the right one, in the body's units. */
  protected lifted(p: Pose) { return footAt(this.rig.data, this.skel, p, 'L')[1] - footAt(this.rig.data, this.skel, p, 'R')[1]; }
  /** Plays once, then returns to normal animation. */
  act(name: string, speed = 1.3) { this.once = 0; this.play(name, speed, false, 0.08); }
  /** Plays on the upper body only, over whatever the legs are doing. Empty name lowers the arms again. */
  upper(name: string, speed = 1, loop = true) { if (!name) { this.upOn = false; return; } if (!this.rig.data.has(name, this.skel)) return; if (this.upClip !== name || !this.upOn) { this.upClip = name; this.upT = 0; } this.upRate = speed; this.upLoop = loop; this.upOn = true; }
  /** True while the hands hold nothing and no arm movement plays. */ protected get handsFree() { return !this.upOn && this.upW < 0.1 && !this.stance && !this.held.some((h) => h.bone !== this.headBone && h.node.getChildMeshes(false).some((m) => m.isEnabled() && m.isVisible)); }
  get upperDone() { return !this.upOn || (!this.upLoop && this.upT >= this.rig.data.length(this.upClip, this.skel)); }
  update(dt: number) { if (this.heels) this.heelK += ((this.riding || this.posing || /^(sit|drive|swim|die)/.test(this.cur) ? 0 : 1) - this.heelK) * Math.min(1, dt * 8); if (this.once > 0) this.once -= dt; this.t += dt * this.rate; this.upT += dt * this.upRate; this.blend = Math.min(1, this.blend + dt / this.fadeT); this.upW += ((this.upOn ? 1 : 0) - this.upW) * Math.min(1, dt * 14); for (let i = 0, h = Math.min(dt, 0.03); i < 3; i++) { this.bendV[i] += (-190 * this.bend[i] - 15 * this.bendV[i]) * h; this.bend[i] = Math.max(-0.8, Math.min(0.8, this.bend[i] + this.bendV[i] * h)); } if (this.root.isEnabled()) this.squeeze(dt); if (this.root.isEnabled() && ++this.skipN >= this.lazy) { this.skipN = 0; this.apply(); } }
  /** Height of the ground at a place, set for anyone whose feet should follow it. Null lets the feet move as animated. */ ground: ((x: number, z: number) => number) | null = null; private lie: [number, number] = [0, 0];
  private step(d: RigData) {
    const r = this.root, s = r.scaling.x, q = r.rotationQuaternion!, a = 2 * Math.atan2(q.y, q.w), sn = Math.sin(a), cs = Math.cos(a), on = /^(idle|walk|jog|talk|crouch|sneak|sprint)$/.test(this.cur) && this.once <= 0; (['L', 'R'] as const).forEach((e, i) => { let want = 0; if (on) { const f = footAt(d, this.skel, this.pose, e), x = f[0] * s, z = f[2] * s, y = this.ground!(r.position.x + x * cs + z * sn, r.position.z + z * cs - x * sn) - r.position.y; want = Math.abs(y) > 0.42 ? 0 : (y - 0.02) / s; if (Math.abs(want) < 0.012) want = 0; } this.lie[i] += (want - this.lie[i]) * 0.35; });
    if (Math.abs(this.lie[0]) + Math.abs(this.lie[1]) > 0.008) plant(d, this.skel, this.pose, this.lie);
  }
  private apply() {
    const d = this.rig.data; sample(d, this.skel, this.cur, this.t, this.loop, this.pose); if (this.riding) ride(d, this.skel, this.pose, this.riding, this.root.scaling.x); if (this.posing) strike(d, this.skel, this.pose, this.posing, this.root.scaling.x); if (this.blend < 1) { const k = this.blend * this.blend * (3 - 2 * this.blend); mixPose(this.pose, this.from, 1 - k); }
    if (this.upW > 0.01 && this.mask && this.upClip) { sample(d, this.skel, this.upClip, this.upT, this.upLoop, this.up); if (this.pitch) tilt(this.up, -this.pitch, this.mask); mixPose(this.pose, this.up, this.upW, this.mask); }
    if (this.lift && !this.posing && (this.cur === 'idle' || this.cur === 'talk' || this.cur === 'walk')) { const m = (this.heads ??= [Uint8Array.from(d.file.bones, (b) => (b === 'Neck' || b === 'Head' ? 1 : 0)), Uint8Array.from(d.file.bones, (b) => (b === 'Head' ? 1 : 0))]), k = this.lift * this.blend * 0.5; tilt(this.pose, -k, m[0]); tilt(this.pose, -k, m[1]); if (this.cur !== 'walk') { const g = (this.shins ??= ['.L', '.R'].map((e) => Uint8Array.from(d.file.bones, (b) => (b === 'UpperLeg' + e || b === 'LowerLeg' + e ? 1 : 0)))); sway(this.pose, -0.1 * this.blend, g[0]); sway(this.pose, 0.1 * this.blend, g[1]); } }
    if (this.stance && this.stanceK > 0.01 && this.once <= 0) shoulder(d, this.skel, this.pose, this.stance, this.pitch, this.stanceK * this.upW);
    const [bx, bz, by] = this.bend; if (this.mask && Math.abs(bx) + Math.abs(bz) + Math.abs(by) > 0.004) { const on = (r: RegExp) => Uint8Array.from(d.file.bones, (b) => (r.test(b) ? 1 : 0)), L = (this.chain ??= [on(/^(?!.*(Leg|Foot|Hips))/), on(/Neck|Head/)]); [0.75, 0.9 * this.top].forEach((k, i) => { tilt(this.pose, bz * k, L[i]); sway(this.pose, -bx * k, L[i]); twist(this.pose, by * k, L[i]); }); }
    if (this.ground && !this.riding && !this.posing) this.step(d);
    this.layer?.(this.pose); const up = this.heels * this.heelK; this.pose.h[1] += up; palette(d, this.skel, this.pose, this.sk.data, this.joints); this.pose.h[1] -= up; this.after?.(this.sk.data, this.joints); if (d.n === 20) { if (this.headAt < -1) this.headAt = d.bone('Head'); if (this.headAt >= 0) pull(this.sk.data, this.headAt, d.n, this.face ?? STILL, this.face ? this.mood : REST); if (this.near && this.fingers) flex(this.sk.data, (this.palms ??= [d.bone('Hand.L'), d.bone('Hand.R')]), d.n + FACE, this.fingers, this.bent); if (this.headless && this.headAt >= 0) { /* seen from inside: the head shrinks into the neck */ const m = this.sk.data, a = this.headAt * 16, j = d.bone('Neck') * 3; m.fill(0, a, a + 12); for (let i = 0; i < 3; i++) m[a + 12 + i] = this.joints[j + i]; } } for (const h of this.held) { const j = h.bone * 3, q = h.bone * 4; h.node.position.set(this.joints[j], this.joints[j + 1], this.joints[j + 2]); h.node.rotationQuaternion!.set(this.pose.q[q], this.pose.q[q + 1], this.pose.q[q + 2], this.pose.q[q + 3]); }
  }
  private get headBone() { return this.rig.data.bone('Head'); }
  /** Where a joint is while nothing moves. */ protected still(bone: string) { const r = this.rig.data.get(this.skel).rest, b = this.rig.data.bone(bone) * 3; return [r[b], r[b + 1], r[b + 2]]; }
  /** A point that follows a bone, for things held in the hand. */
  grip(bone: string) { const node = new TransformNode('grip', this.root.getScene()); node.parent = this.root; node.rotationQuaternion = new Quaternion(); const e = { node, bone: this.rig.data.bone(bone) }; this.held.push(e); return node; }
  place(x: number, y: number, z: number, yaw: number) { this.root.position.set(x, y, z); Quaternion.RotationYawPitchRollToRef(yaw, 0, 0, this.root.rotationQuaternion!); }
  setVisible(v: boolean) { if (this.root.isEnabled() !== v) this.root.setEnabled(v); }
}
