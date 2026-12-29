import { Color3, StandardMaterial, type Scene } from '../gfx/babylon';
import { Surface } from '../gfx/surface';
import type { Casters } from '../gfx/casters';
import { Animated, RigSet } from './animated';
import { DYES, readLook } from '../game/looks';

/** Outfit names are kept from the first version of the game so old saves still work. */
const LOOKS: Record<string, string> = { 'male-a': 'men/Casual', 'male-b': 'men/Casual2', 'male-c': 'men/Suit', 'male-d': 'men/Punk', 'male-e': 'men/Beach', 'male-f': 'men/Adventurer', 'female-a': 'women/Casual', 'female-b': 'women/Formal', 'female-c': 'women/Suit', 'female-d': 'women/Punk', 'female-e': 'women/Worker', 'female-f': 'women/Soldier', worker: 'men/Worker', swat: 'men/Swat', police: 'men/Police' };
/** More people for the streets, fetched one by one once the game runs. */
export const MORE = ['men/Sport', 'women/Denim', 'men/Polo', 'women/Sundress', 'men/Elder', 'women/Smart', 'men/Waistcoat', 'women/Cardigan', 'men/Hoodie', 'women/Sport', 'men/Shore', 'women/Elder'];
export const SKINS = Object.keys(LOOKS).filter((k) => k !== 'worker' && k !== 'swat' && k !== 'police');
type RGB = [number, number, number]; type Paint = (c: Uint8Array) => void;
/* What a point is made of is stored with its colour: kind + 16 * slot. */
const SKIN = 1, HAIR = 2;
const TONES: RGB[] = [[236, 196, 168], [222, 174, 142], [198, 146, 112], [164, 114, 84], [120, 80, 58], [86, 57, 43]], LOCKS: RGB[] = [[42, 34, 31], [74, 52, 38], [118, 84, 56], [186, 148, 100], [128, 66, 42], [158, 156, 154]];
/** Everyday clothes colours: tops, trousers, shoes. */
const TOPS: RGB[] = [[62, 78, 104], [128, 52, 50], [196, 190, 178], [66, 84, 70], [54, 54, 60], [150, 122, 84], [98, 124, 146], [120, 96, 122], [170, 140, 62], [88, 60, 52]], LEGS: RGB[] = [[62, 82, 116], [46, 50, 62], [128, 112, 88], [92, 116, 148], [66, 66, 68], [84, 76, 62]], FEET: RGB[] = [[222, 220, 214], [48, 46, 48], [116, 78, 54], [150, 150, 154]];
const SUITS: RGB[] = [[52, 58, 74], [72, 72, 76], [40, 40, 44], [92, 88, 82], [58, 64, 92], [84, 70, 60]];
/** Gives a copy its own skin, hair and clothes, keeping the shadows baked into the colours. */
function vary(n: number, salt: number): Paint {
  return (c) => {
    const k = n * 7 + salt * 3, want: Record<number, RGB> = { [SKIN]: TONES[k % 6], [HAIR]: LOCKS[(k * 5 + n) % (k % 6 > 3 ? 2 : 6)], 16: TOPS[(k * 3 + salt) % 10], 32: LEGS[(k + salt) % 6], 48: FEET[(k + n) % 4], 64: SUITS[(k + n) % 6] }, top = new Map<number, number>(), key = (t: number) => ((t & 15) === SKIN ? SKIN : (t & 15) === HAIR ? HAIR : t & 240);
    for (let i = 0; i < c.length; i += 4) { const q = key(c[i + 3]); if (want[q]) top.set(q, Math.max(top.get(q) ?? 1, c[i], c[i + 1], c[i + 2])); }
    for (let i = 0; i < c.length; i += 4) { const q = key(c[i + 3]), w = want[q]; if (!w) continue; const m = Math.max(c[i], c[i + 1], c[i + 2]) / top.get(q)!; for (let a = 0; a < 3; a++) c[i + a] = w[a] * m; }
  };
}

/** Dyes the main garment, keeping its shadows. */
function dyed(w: RGB): Paint {
  return (c) => { const mine = (t: number) => (t & 15) !== SKIN && (t & 15) !== HAIR && ((t & 240) === 16 || (t & 240) === 64); let top = 1; for (let i = 0; i < c.length; i += 4) if (mine(c[i + 3])) top = Math.max(top, c[i], c[i + 1], c[i + 2]); for (let i = 0; i < c.length; i += 4) if (mine(c[i + 3])) { const m = Math.max(c[i], c[i + 1], c[i + 2]) / top; for (let a = 0; a < 3; a++) c[i + a] = w[a] * m; } };
}
/** Loads people and makes animated copies. */
export class Cast {
  private rig: RigSet; shadow: Casters | null = null; private mask: Uint8Array | null = null;
  constructor(public scene: Scene) { const m = new StandardMaterial('people', scene); m.specularColor = Color3.Black(); m.sideOrientation = 1; new Surface(m, 'skin'); this.rig = new RigSet(scene, m); this.rig.keepAlpha = true; }
  async load() { await this.rig.load('people'); const lower = ['Hips', 'Abdomen', 'UpperLeg', 'LowerLeg', 'Foot']; this.mask = Uint8Array.from(this.rig.data.file.bones, (b) => (lower.some((l) => b.startsWith(l)) ? 0 : 1)); }
  private coming = new Map<string, Promise<boolean>>();
  /** True once a look the player can wear has arrived. */
  ready(look: string) { const l = readLook(look); return !!l && this.rig.has(`${l.who.id}/${l.wear.id}`); }
  /** Fetches a look the player can wear. False when it could not be had; asking again tries again. */
  want(look: string): Promise<boolean> { const l = readLook(look); if (!l) return Promise.resolve(false); const id = `${l.who.id}/${l.wear.id}`; let p = this.coming.get(id); if (!p) { p = this.rig.add(`cast/${l.who.id}-${l.wear.id}.bin`, id).then(() => true, () => { this.coming.delete(id); return false; }); this.coming.set(id, p); } return p; }
  /** Fetches the rest of the street people, one at a time. */
  async more() { for (const id of MORE) { try { await this.rig.add(`cast/street-${id.replace('/', '-').toLowerCase()}.bin`, id); this.here.push(id); } catch (e) { console.warn('Some street people did not load', e); return; } } }
  private here: string[] = [];
  /** Everyone who can be met in the street right now. */
  get crowd(): string[] { return [...SKINS.slice(0, 11), ...this.here]; }
  /** variant 0 keeps the original colours. */
  make(skin: string, cop = false, variant = 0) {
    const l = cop ? null : readLook(skin); if (l && this.ready(skin)) { const id = `${l.who.id}/${l.wear.id}`, key = 'd' + l.dye, paint = l.dye ? dyed(DYES[l.dye - 1].rgb) : undefined, c = new Character(this.rig, this.rig.body(id, key, paint), l.who.sex, 0.97, this.shadow, this.mask); c.addFar(this.rig.body(id + '#far', key, paint)); c.heels = this.rig.heels(id); return c; }
    if (l) skin = l.who.sex === 'men' ? 'male-a' : 'female-a';
    const id = cop ? LOOKS.police : LOOKS[skin] ?? (this.here.includes(skin) ? skin : LOOKS[skin === 'men/Waistcoat' ? 'male-c' : skin.startsWith('women/') ? 'female-b' : 'male-a']), k = Object.values(LOOKS).indexOf(id), salt = k < 0 ? 15 + MORE.indexOf(id) : k, tall = variant ? 0.945 + ((variant * 7 + salt * 5) % 6) * 0.01 : 0.97, paint = variant ? vary(variant, salt) : undefined, c = new Character(this.rig, this.rig.body(id, 'v' + variant, paint), id.split('/')[0], tall, this.shadow, this.mask);
    c.addFar(this.rig.body(id + '#far', 'v' + variant, paint)); c.heels = this.rig.heels(id); return c;
  }
}
/** Swaps to a simpler body with distance. Zooming in brings the detail back. */
export class Character extends Animated {
  override update(dt: number) { const cam = this.mesh.getScene().activeCamera; if (cam && this.root.isEnabled()) { const p = cam.globalPosition, q = this.root.position, d = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) * (cam.fov / 0.9); this.detail(d < (this.close ? 9.5 : 8.5)); this.close = d < 9.5; } super.update(dt); }
  private close = true; override lift = 0.2;
}
