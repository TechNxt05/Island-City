import { Color3, StandardMaterial, TransformNode, type InstancedMesh, type Scene } from '../gfx/babylon';
import { SURF, Surface } from '../gfx/surface';
import type { Bank } from '../gfx/bank';
import { downloadJson } from '../core/download';
import { dropPicture, picture, pictureNow } from '../gfx/pictures';
import type { Casters } from '../gfx/casters';
import { Animated, RigSet } from './animated';
import { rest, sway, tilt, twist, type Pose } from './rig';
import { wrapAngle } from '../core/math';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { DYES, readLook } from '../game/looks';
import { isMade, readRecipe, writeRecipe } from '../game/recipe';
import { Tailor } from './tailor';

/** Outfit names are kept from the first version of the game so old saves still work. */
const LOOKS: Record<string, string> = { 'male-a': 'men/Casual', 'male-b': 'men/Casual2', 'male-c': 'men/Suit', 'male-d': 'men/Punk', 'male-e': 'men/Beach', 'male-f': 'men/Adventurer', 'female-a': 'women/Casual', 'female-b': 'women/Formal', 'female-c': 'women/Suit', 'female-d': 'women/Punk', 'female-e': 'women/Worker', 'female-f': 'women/Soldier', worker: 'men/Worker', swat: 'men/Swat', police: 'men/Police' };
/** More people for the streets, fetched one by one once the game runs. */
export const MORE = ['men/Sport', 'women/Denim', 'men/Polo', 'women/Sundress', 'men/Elder', 'women/Smart', 'men/Waistcoat', 'women/Cardigan', 'men/Hoodie', 'women/Sport', 'men/Shore', 'women/Elder'];
const SHADES = ['aviator', 'wayfarer', 'wayfarer', 'sporty', 'moon'];
export const SKINS = Object.keys(LOOKS).filter((k) => k !== 'worker' && k !== 'swat' && k !== 'police');
/** Those most needed come first. */
const ORDER = ['men/Police', 'men/Casual', 'women/Casual', 'men/Casual2', 'women/Denim', 'men/Suit', 'women/Punk', 'men/Punk', 'women/Formal', 'men/Worker', 'women/Suit', ...Object.values(LOOKS), ...MORE].filter((v, i, a) => a.indexOf(v) === i);
type RGB = [number, number, number]; type Paint = (c: Uint8Array) => void;
/* What a point is made of is stored with its colour: kind + 16 * slot. */
const SKIN = 1, HAIR = 2;
const TONES: RGB[] = [[236, 196, 168], [222, 174, 142], [198, 146, 112], [164, 114, 84], [120, 80, 58], [86, 57, 43]], LOCKS: RGB[] = [[42, 34, 31], [74, 52, 38], [118, 84, 56], [186, 148, 100], [128, 66, 42], [158, 156, 154]];
/** Everyday clothes colours: tops, trousers, shoes. */
const TOPS: RGB[] = [[62, 78, 104], [128, 52, 50], [196, 190, 178], [66, 84, 70], [54, 54, 60], [150, 122, 84], [98, 124, 146], [120, 96, 122], [170, 140, 62], [88, 60, 52]], LEGS: RGB[] = [[62, 82, 116], [46, 50, 62], [128, 112, 88], [92, 116, 148], [66, 66, 68], [84, 76, 62]], FEET: RGB[] = [[222, 220, 214], [48, 46, 48], [116, 78, 54], [150, 150, 154]];
const SUITS: RGB[] = [[52, 58, 74], [72, 72, 76], [40, 40, 44], [92, 88, 82], [58, 64, 92], [84, 70, 60]];
/** Which part a point belongs to: skin, hair, or a garment by its slot. Points with a photograph start at 128. */
const part = (t: number) => (t > 127 ? ((t & 7) === 0 ? 129 : (t & 7) === 4 ? 0 : (t & 7) === 1 || (t & 7) === 5 ? HAIR : t & 112) : (t & 15) === SKIN ? SKIN : (t & 15) === HAIR ? HAIR : t & 240);
/** Gives a copy its own skin, hair and clothes, keeping the shadows baked into the colours. */
function vary(n: number, salt: number): Paint {
  return (c) => {
    const k = n * 7 + salt * 3, want: Record<number, RGB> = { [SKIN]: TONES[k % 6], [HAIR]: LOCKS[(k * 5 + n) % (k % 6 > 3 ? 2 : 6)], 16: TOPS[(k * 3 + salt * 4) % 10], 32: LEGS[(k + salt) % 6], 48: FEET[(k + n) % 4], 64: SUITS[(k + n) % 6] }, top = new Map<number, number>(), key = part;
    for (let i = 0; i < c.length; i += 4) { const q = key(c[i + 3]); if (want[q]) top.set(q, Math.max(top.get(q) ?? 1, c[i], c[i + 1], c[i + 2])); }
    for (let i = 0; i < c.length; i += 4) { const q = key(c[i + 3]), w = want[q]; if (!w || (n % 2 && c[i + 3] > 127 && !(c[i + 3] & 8))) continue; /* patterned clothes keep their own colours half the time */ const m = Math.max(c[i], c[i + 1], c[i + 2]) / top.get(q)!; for (let a = 0; a < 3; a++) c[i + a] = w[a] * m; if (c[i + 3] > 127) c[i + 3] |= 8; }
  };
}

/** Dyes the main garment, keeping its shadows. */
function dyed(w: RGB): Paint {
  return (c) => { const mine = (t: number) => part(t) === 16 || part(t) === 64; let top = 1; for (let i = 0; i < c.length; i += 4) if (mine(c[i + 3])) top = Math.max(top, c[i], c[i + 1], c[i + 2]); for (let i = 0; i < c.length; i += 4) if (mine(c[i + 3])) { const m = Math.max(c[i], c[i + 1], c[i + 2]) / top; for (let a = 0; a < 3; a++) c[i + a] = w[a] * m; if (c[i + 3] > 127) c[i + 3] |= 8; } };
}
/** Loads people and makes animated copies. */
export class Cast {
  /** Makes people for the character creator. */ tailor: Tailor;
  private rig: RigSet; shadow: Casters | null = null; private mask: Uint8Array | null = null;
  constructor(public scene: Scene) { this.tailor = new Tailor(scene); const m = new StandardMaterial('people', scene); m.specularColor = Color3.Black(); m.sideOrientation = 1; new Surface(m, 'skin'); this.rig = new RigSet(scene, m, { fetch: async (tex) => { await Promise.all(tex.map((t) => picture(scene, t))); }, drop: (tex) => tex.forEach(dropPicture), make: (tex) => { const pics = tex.map(pictureNow); if (pics.includes(null)) return null; const q = new StandardMaterial('person', scene); q.specularColor = Color3.Black(); q.sideOrientation = 1; q.backFaceCulling = false; new Surface(q, 'person').pics = pics as BaseTexture[]; return q; } }); this.rig.keepAlpha = true; }
  async load() { await this.rig.load('people'); const lower = ['Hips', 'Abdomen', 'UpperLeg', 'LowerLeg', 'Foot']; this.mask = Uint8Array.from(this.rig.data.file.bones, (b) => (lower.some((l) => b.startsWith(l)) ? 0 : 1)); }
  private coming = new Map<string, Promise<boolean>>();
  /** True once a look the player can wear has arrived. */
  ready(look: string) { if (isMade(look)) return this.rig.has(look); const l = readLook(look); return !!l && this.rig.has(`${l.who.id}/${l.wear.id}`); }
  /** Fetches a look the player can wear. False when it could not be had; asking again tries again. */
  want(look: string): Promise<boolean> { if (isMade(look)) return this.tailored(look); const l = readLook(look); if (!l) return Promise.resolve(false); const id = `${l.who.id}/${l.wear.id}`; let p = this.coming.get(id); if (!p) { p = this.rig.add(`cast/${l.who.id}-${l.wear.id}.bin`, id).then(() => true, (e) => { console.warn('Clothes did not load', id, e); this.coming.delete(id); return false; }); this.coming.set(id, p); } return p; }
  /** Makes somebody from the creator, once their parts are here. */
  private async tailored(look: string) { if (this.rig.has(look)) return true; const r = readRecipe(look); if (!r) return false; try { await this.tailor.gather(r); if (!this.rig.has(look)) { const { list, bin } = this.tailor.compose(r); this.tailor.paint(r); this.rig.put(look, list, bin); } return true; } catch (e) { console.warn('A made person did not load', e); return false; } }
  /** The text a made person is kept under, after dropping anything that does not exist. */
  async settle(look: string) { const r = readRecipe(look); if (!r) return look; await this.tailor.open(); return writeRecipe(this.tailor.settle(r)); }
  /** Changes a person into another look of the same build while they keep moving. False when that is not possible. */
  redress(c: Character, look: string) { const r = readRecipe(look), sex = r?.sex ?? readLook(look)?.who.sex; if (!sex || c.sex !== sex || !this.ready(look)) return false; const l = readLook(look), id = l ? `${l.who.id}/${l.wear.id}` : look, key = l ? 'd' + l.dye : 'me', paint = l?.dye ? dyed(DYES[l.dye - 1].rgb) : undefined; c.redress(this.rig.body(id, key, paint), this.rig.body(id + '#far', key, paint), () => { c.heels = this.rig.heels(id); c.face = this.rig.face(id); c.sit(); c.root.scaling.setAll(tallness(r?.shape.tall)); }); this.trim(id); return true; }
  private worn: string[] = [];
  /** Keeps the last few looks the player tried and frees older ones that nobody wears. */
  private trim(id: string) { this.worn = [...this.worn.filter((w) => w !== id), id]; for (const w of this.worn.slice(0, -5)) if (this.rig.drop(w)) { this.coming.delete(w); this.worn.splice(this.worn.indexOf(w), 1); } }
  private here: string[] = []; private few!: () => void;
  /** Settles once enough street people have arrived to fill a street. */
  first = new Promise<void>((ok) => { this.few = () => { this.arrived = true; ok(); }; });
  /** False until then: the streets stay empty rather than fill with stand-ins. */ arrived = false;
  /** Fetches the street people: three at a time until there are enough for a street, then one by one with a pause, to keep play smooth. */
  async more() {
    const list = [...ORDER], one = async (lead: boolean) => { for (;;) { if (this.here.length >= 8) { if (!lead) return; await new Promise((r) => setTimeout(r, 250)); } const id = list.shift(); if (!id) return; try { await this.rig.add(`cast/street-${id.replace('/', '-').toLowerCase()}.bin`, id); this.here.push(id); if (this.here.length === 8) this.few(); } catch (e) { console.warn('A street person did not load', id, e); } } };
    await Promise.all([one(true), one(false), one(false)]); this.few();
  }
  /** Everyone who can be met in the street right now. */
  get crowd(): string[] { const all = this.here.filter((h) => !['men/Worker', 'men/Swat', 'men/Police'].includes(h)); return all.length > 3 ? all : ['men/Casual', 'women/Casual']; }
  /** Someone of the same kind who has already arrived. */
  private stand(id: string, salt: number) { if (this.rig.has(id)) return id; const sex = id.split('/')[0], near = this.here.filter((h) => h.startsWith(sex) && !['men/Worker', 'men/Swat', 'men/Police'].includes(h)); return near.length ? near[salt % near.length] : sex + '/Casual'; }
  /** The pictures for a passer-by: some get another face. */
  private face(id: string, variant: number) { const tex = this.rig.pictures(id); if (!tex || !variant || variant % 2 || id.endsWith('Elder')) return tex; const sex = id.split('/')[0], all = [...new Set(this.here.filter((h) => h.startsWith(sex) && !h.endsWith('Elder')).map((h) => this.rig.pictures(h)![0]))]; return [all[(all.indexOf(tex[0]) + variant) % all.length], ...tex.slice(1)]; }
  /** variant 0 keeps the original colours. */
  make(skin: string, cop = false, variant = 0) { const c = this.build(skin, cop, variant), l = readLook(skin); c.who = { skin, v: variant, her: l ? l.who.sex === 'women' : (LOOKS[skin] ?? skin).startsWith('women') }; /* on a bright day some people wear sunglasses */ if (this.sunny && !cop && variant && !l && !isMade(skin) && c.face && Math.random() < 0.17) this.glasses(c, SHADES[Math.floor(Math.random() * SHADES.length)]); return c; }
  sunny = false; bank: Bank | null = null; private pairs: Record<string, { c: RGB; m: number; p: number[]; i: number[] }[]> | null = null; private asked: Promise<unknown> | null = null;
  /** Fetches the sunglasses once, and puts a pair on somebody. An empty name takes them off. */
  glasses(c: Character, id: string) {
    if (!id || !this.bank) return c.shade('', null); const on = () => { const q = this.pairs?.[id]; if (q && !c.mesh.isDisposed()) c.shade(id, this.bank!.instance('shades-' + id, (g) => { for (const s of q) g.raw(s.p, s.i, 1e-4, s.c, s.m ? SURF.chrome : SURF.paint); })); }; if (this.pairs) return on(); c.shaded = id; this.asked ??= downloadJson<NonNullable<Cast['pairs']>>('kit/shades.json').then((d) => { this.pairs = d; }, () => { this.asked = null; }); void this.asked.then(() => { if (c.shaded === id) on(); });
  }
  private build(skin: string, cop: boolean, variant: number) {
    if (!cop && isMade(skin)) { const r = readRecipe(skin); if (r && this.ready(skin)) { const c = new Character(this.rig, this.rig.body(skin, 'me'), r.sex, tallness(r.shape.tall), this.shadow, this.mask); c.sex = r.sex; c.sway = r.sex === 'women' ? 0.34 : 0.08; c.addFar(this.rig.body(skin + '#far', 'me')); c.heels = this.rig.heels(skin); c.face = this.rig.face(skin); this.trim(skin); return c; } skin = r?.sex === 'women' ? 'female-a' : 'male-a'; }
    const l = cop ? null : readLook(skin); if (l && this.ready(skin)) { const id = `${l.who.id}/${l.wear.id}`, key = 'd' + l.dye, paint = l.dye ? dyed(DYES[l.dye - 1].rgb) : undefined, c = new Character(this.rig, this.rig.body(id, key, paint), l.who.sex, 0.97, this.shadow, this.mask); c.addFar(this.rig.body(id + '#far', key, paint)); c.heels = this.rig.heels(id); c.face = this.rig.face(id); c.sex = l.who.sex; c.sway = l.who.sex === 'women' ? 0.34 : 0.08; this.trim(id); return c; }
    if (l) skin = l.who.sex === 'men' ? 'male-a' : 'female-a';
    const ask = cop ? LOOKS.police : LOOKS[skin] ?? (skin.includes('/') ? skin : LOOKS['male-a']), k = Object.values(LOOKS).indexOf(ask), salt = k < 0 ? 15 + MORE.indexOf(ask) : k, id = this.stand(ask, salt + variant), tall = variant ? 0.945 + ((variant * 7 + salt * 5) % 6) * 0.01 : 0.97, paint = variant ? vary(variant, salt) : undefined, tex = this.face(id, variant), key = 'v' + variant + '.' + salt, c = new Character(this.rig, this.rig.body(id, key, paint, tex), id.split('/')[0], tall, this.shadow, this.mask);
    c.addFar(this.rig.body(id + '#far', key, paint, tex)); c.heels = this.rig.heels(id); c.face = this.rig.face(id); c.sway = id.startsWith('women') ? 0.3 : 0.08; return c;
  }
}
/** At rest: how far the forearms roll, how far the arms come in, and how much of the wrist's bend is taken out. */
const ROLL = -0.15, INWARD = 0.09, STRAIGHT = 0.85;
const tallness = (v = 0) => 0.97 * (1 + 0.05 * v);
/** Swaps to a simpler body with distance. Zooming in brings the detail back. */
export class Character extends Animated {
  /** Everybody there is, so that nobody can be walked through. */ static all = new Set<Character>();
  constructor(...a: ConstructorParameters<typeof Animated>) { super(...a); Character.all.add(this); }
  override dispose() { Character.all.delete(this); super.dispose(); }
  /** On their feet or in a seat of their own, where somebody could bump into them. */ get stands() { return !this.busy && this.root.isEnabled() && !this.root.parent && !/^(die|fall|knock|down|sleep|swim|tread)/.test(this.current); }
  /** Somebody else has hold of this person for now. Whoever normally moves them keeps telling where they would be. */ taken: { x: number; y: number; z: number; yaw: number } | null = null; private my = false;
  /** Acts for the one who has taken hold. */ mine<T>(f: () => T): T { const was = this.my; this.my = true; try { return f(); } finally { this.my = was; } }
  override place(x: number, y: number, z: number, yaw: number) { if (this.taken && !this.my) { Object.assign(this.taken, { x, y, z, yaw }); return; } super.place(x, y, z, yaw); }
  override play(name: string, speed = 1, loop = true, fade = 0.16) { if (!this.taken || this.my) super.play(name, speed, loop, fade); }
  override act(name: string, speed = 1.3) { if (!this.taken || this.my) super.act(name, speed); }
  override upper(name: string, speed = 1, loop = true) { if (!this.taken || this.my) super.upper(name, speed, loop); }
  override update(dt: number) { if (this.taken && !this.my) return; const cam = this.mesh.getScene().activeCamera; if (cam && this.root.isEnabled()) { const p = cam.globalPosition, q = this.root.parent ? this.root.absolutePosition : this.root.position, d = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) * (cam.fov / 0.9); this.detail(d < (this.close ? 9.5 : 8.5)); this.close = d < 9.5; if (this.close && this.face) this.live(dt); if (d < 45) { this.layer ??= (q) => this.bearing(q); this.carry(dt); } else this.layer = null; } super.update(dt); }
  private specs: InstancedMesh | null = null; private brow: TransformNode | null = null; private there = false; /** Which sunglasses these are. */ shaded = '';
  /** Puts sunglasses on, or takes them off. */
  shade(id: string, pair: InstancedMesh | null) { this.specs?.dispose(); this.specs = pair; this.shaded = pair ? id : ''; if (!pair) return; pair.parent = this.brow ??= this.grip('Head'); this.sit(); }
  /** On the nose of whoever's face this is now. */
  sit() { const f = this.face; if (!this.specs || !f) return; const h = this.still('Head'); this.specs.position.set((f.l[0] + f.r[0]) / 2 - h[0], (f.l[1] + f.r[1]) / 2 - h[1], (f.l[2] + f.r[2]) / 2 - h[2]); }
  /** Not in front of the player's own eyes. */ peek(on: boolean) { if (!this.specs) return; /* nor in the air before the face is there */ if (!this.there) on ||= !(this.there = this.mesh.isReady(true)); if (this.specs.isEnabled(false) === on) this.specs.setEnabled(!on); }
  /** Set for the player's own people, so clothes can change in place. */ sex = ''; /** Which body this is. */ who = { skin: '', v: 0, her: false }; /** Somebody else moves them for now, such as a dance partner. */ busy = false;
  private wink = 1 + Math.random() * 3; private gaze = 0; private aim2: [number, number] = [0, 0]; private say = Math.random() * 9;
  /** Blinks, glances about, and moves the jaw while talking. */
  private live(dt: number) {
    const m = this.mood; this.wink -= dt; if (this.wink < -0.17) this.wink = Math.random() < 0.15 ? 0.12 : 1.8 + Math.random() * 3.8; const w = this.wink < 0 ? Math.sin((-this.wink / 0.17) * Math.PI) : 0; /* rested eyes are open a little wider than the scan */ m.shut = /^die/.test(this.current) ? 1 : Math.max(this.closed, -0.16 + w * 1.16); this.gaze -= dt; if (this.gaze < 0) { this.gaze = 0.6 + Math.random() * 2.4; const still = Math.random() < 0.55; this.aim2 = this.regard && Math.random() < 0.8 ? [(Math.random() - 0.5) * 0.06, 0] : still ? [0, 0] : [(Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.14]; if (!still && Math.random() < 0.3) this.wink = Math.min(this.wink, 0); }
    const k = Math.min(1, dt * 22); m.look[0] += (this.aim2[0] - m.look[0]) * k; m.look[1] += (this.aim2[1] - m.look[1]) * k; this.say += dt; const s = this.say, talk = this.current === 'talk' ? Math.max(0, Math.sin(s * 11) * 0.6 + Math.sin(s * 17.3) * 0.4) * (Math.sin(s * 1.7) > -0.55 ? 0.07 : 0) : 0; m.jaw += (talk - m.jaw) * Math.min(1, dt * 18); m.brow += ((this.current === 'talk' ? Math.max(0, Math.sin(s * 2.3)) * 0.0016 : 0) - m.brow) * Math.min(1, dt * 6);
  }
  private ease = 0; private close = true; override lift = 0.2;
  /** Somebody or something to look at, or null. */ regard: { x: number; y: number; z: number } | null = null;
  /** Somebody who waits looks about and puts the weight on one leg, then on the other. */ private restT = Math.random() * 3; private peer = [0, 0]; private hip = Math.random() < 0.5 ? 1 : -1; private lop = 0; private was = { x: 0, z: 0, yaw: 0, v: 0 }; private lean = [0, 0]; private neck = [0, 0]; private bones: Uint8Array[] | null = null;
  /** Leans into a start, a stop and a bend, and turns the head towards whatever is being looked at. */
  private carry(dt: number) {
    const r = this.root, q = r.rotationQuaternion!, yaw = 2 * Math.atan2(q.y, q.w), p = r.position, w = this.was, free = !r.parent && !this.posing && !this.riding, step = Math.max(dt, 0.004), v = Math.hypot(p.x - w.x, p.z - w.z) / step, a = (v - w.v) / step, spin = wrapAngle(yaw - w.yaw) / step, k = Math.min(1, dt * 5), ok = free && v < 12; w.x = p.x; w.z = p.z; w.yaw = yaw; w.v += (Math.min(v, 12) - w.v) * Math.min(1, dt * 9);
    this.lean[0] += ((ok ? Math.max(-0.1, Math.min(0.13, a * 0.011)) : 0) - this.lean[0]) * k; this.lean[1] += ((ok ? Math.max(-0.1, Math.min(0.1, spin * w.v * 0.008)) : 0) - this.lean[1]) * k;
    let ty = 0, tp = 0; const g = this.regard; if (g && free && !this.acting) { const dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz), to = wrapAngle(Math.atan2(dx, dz) - yaw); if (Math.abs(to) < 1.5) { ty = Math.max(-1.05, Math.min(1.05, to)); tp = Math.max(-0.35, Math.min(0.35, Math.atan2(p.y + 1.6 - g.y, Math.max(0.6, d)))); } } const waits = free && this.current === 'idle' && !this.acting && v < 0.2; if (waits && (this.restT -= dt) < 0) { this.restT = 1.6 + Math.random() * 3.6; this.peer = Math.random() < 0.3 ? [0, 0] : [(Math.random() - 0.5) * 1.5, (Math.random() - 0.4) * 0.3]; if (Math.random() < 0.5) this.hip = this.hip > 0 ? -1 : 1; } if (waits && !ty && !tp) [ty, tp] = this.peer; this.lop += ((waits ? this.hip : 0) - this.lop) * Math.min(1, dt * 1.8); const n = Math.min(1, dt * (this.regard ? 4.5 : 3)); this.neck[0] += (ty - this.neck[0]) * n; this.neck[1] += (tp - this.neck[1]) * n;
  }
  private bearing(p: Pose) {
    const [f, s] = this.lean, [y, n] = this.neck; const on = (r: RegExp) => Uint8Array.from(this.rigData.file.bones, (b) => (r.test(b) ? 1 : 0)), B = (this.bones ??= [on(/^(?!.*(Leg|Foot))/), on(/Neck|Head/), on(/^Head$/), on(/^Hips$/), on(/^(Abdomen|Torso)$/), on(/^(UpperArm|LowerArm|Hand)\.L$/), on(/^(UpperArm|LowerArm|Hand)\.R$/)]);
    if (Math.abs(f) + Math.abs(s) > 0.003) { tilt(p, f, B[0]); sway(p, s, B[0]); tilt(p, -f * 0.7, B[1]); } if (Math.abs(y) + Math.abs(n) > 0.004) { twist(p, y * 0.4, B[1]); twist(p, y * 0.6, B[2]); tilt(p, n * 0.8, B[2]); }
    this.ease += ((/^(idle|walk|talk)$/.test(this.current) && !this.posing && !this.riding && !this.clasp && this.handsFree ? 1 : 0) - this.ease) * 0.12; if (this.ease > 0.02) { sway(p, -INWARD * this.ease, B[5]); sway(p, INWARD * this.ease, B[6]); } if (this.ease > 0.02) rest(this.rigData, this.skel, p, ROLL * this.ease, STRAIGHT * this.ease);
    if (this.close && this.sway && this.current === 'walk') { const h = Math.max(-0.075, Math.min(0.075, this.lifted(p) * this.sway)); sway(p, h, B[3]); sway(p, -h * 0.45, B[4]); } if (Math.abs(this.lop) > 0.02) { const h = this.lop * 0.05; sway(p, h, B[4]); sway(p, -h * 0.8, B[1]); twist(p, h * 1.3, B[4]); } if (this.nod || this.bow) { tilt(p, this.bow * 0.5, B[0]); tilt(p, this.bow * 0.5, B[4]); tilt(p, this.nod, B[2]); } if (this.clasp) this.reach(p, this.clasp.side, this.clasp.at, this.claspK, this.clasp.roll, this.clasp.pole);
  }
  /** One hand held out to somebody, in metres from the feet. */ clasp: { side: 'L' | 'R'; at: [number, number, number]; roll?: number; /** The way the elbow points. */ pole?: [number, number, number] } | null = null; /** How much of the way there. */ claspK = 1; /** Head and back bent forward, in radians. */ nod = 0; bow = 0; /** Eyes closed, from 0 to 1. */ closed = 0;
  /** How much the hips swing in a walk. */ sway = 0;
  protected override gripOf(side: 'L' | 'R') { if (this.posing && !this.hands[0]) return 'wheel'; if (this.clasp?.side === side && !this.hands[side === 'L' ? 0 : 1] && !this.riding) return this.showing === 'wave' ? 'open' : this.showing === 'thumb' ? 'thumbsUp' : this.showing === 'shake' && this.claspK < 0.94 ? 'offer' : 'shake'; return super.gripOf(side); }
  /** The kind of gesture the held-out hand makes. */ showing = '';
}
