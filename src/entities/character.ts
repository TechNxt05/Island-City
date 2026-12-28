import { Color3, StandardMaterial, type Scene } from '../gfx/babylon';
import { Surface } from '../gfx/surface';
import type { Casters } from '../gfx/casters';
import { Animated, RigSet } from './animated';

/** Outfit names are kept from the first version of the game so old saves still work. */
const LOOKS: Record<string, string> = { 'male-a': 'men/Casual', 'male-b': 'men/Casual2', 'male-c': 'men/Suit', 'male-d': 'men/Punk', 'male-e': 'men/Beach', 'male-f': 'men/Adventurer', 'female-a': 'women/Casual', 'female-b': 'women/Formal', 'female-c': 'women/Suit', 'female-d': 'women/Punk', 'female-e': 'women/Worker', 'female-f': 'women/Soldier', worker: 'men/Worker', swat: 'men/Swat' };
export const SKINS = Object.keys(LOOKS).filter((k) => k !== 'worker' && k !== 'swat');
export const LOOK_NAMES: Record<string, string> = { 'male-a': 'Everyday', 'male-b': 'Layers', 'male-c': 'Sharp suit', 'male-d': 'Punk', 'male-e': 'Beach day', 'male-f': 'Explorer', 'female-a': 'Weekend', 'female-b': 'Evening', 'female-c': 'Executive', 'female-d': 'Street punk', 'female-e': 'Hard hat', 'female-f': 'Commando' };
type RGB = [number, number, number];
const TONES: RGB[] = [[241, 199, 165], [224, 172, 134], [198, 139, 100], [160, 105, 72], [118, 76, 52], [82, 53, 38]], HAIR: RGB[] = [[28, 22, 20], [62, 40, 26], [112, 72, 40], [176, 130, 74], [120, 48, 28], [150, 150, 154]];
const near = (c: Uint8Array, i: number) => Math.max(c[i], c[i + 1], c[i + 2]);
/** Gives a copy its own skin, hair and clothes colours. */
function vary(n: number) {
  return (c: Uint8Array) => {
    const t = TONES[(n * 5 + 1) % 6], h = HAIR[(n * 7 + 2) % 6], turn = (n * 0.37) % 1, base = new Map<number, number>(); for (const tag of [1, 2]) { let m = 1; for (let i = 0; i < c.length; i += 4) if (c[i + 3] === tag) m = Math.max(m, near(c, i)); base.set(tag, m); }
    for (let i = 0; i < c.length; i += 4) { const tag = c[i + 3]; if (tag === 1 || tag === 2) { const k = near(c, i) / base.get(tag)!, w = tag === 1 ? t : h; for (let a = 0; a < 3; a++) c[i + a] = w[a] * k; } else if (tag === 0) { const r = c[i], g = c[i + 1], b = c[i + 2], a = turn * 6.283, l = (r + g + b) / 3, u = Math.cos(a), v = Math.sin(a) * 0.577; const R = l + (r - l) * u + (b - g) * v, G = l + (g - l) * u + (r - b) * v, B = l + (b - l) * u + (g - r) * v; c[i] = Math.max(0, Math.min(255, R)); c[i + 1] = Math.max(0, Math.min(255, G)); c[i + 2] = Math.max(0, Math.min(255, B)); } }
  };
}
/** Dark blue uniform with a light shirt. */
const uniform = (c: Uint8Array) => { for (let i = 0; i < c.length; i += 4) if (c[i + 3] === 0) { const m = near(c, i), w: RGB = m > 170 ? [150, 178, 214] : m > 60 ? [38, 54, 98] : [26, 34, 62]; for (let a = 0; a < 3; a++) c[i + a] = w[a]; } };

/** Loads people and makes animated copies. */
export class Cast {
  private rig: RigSet; shadow: Casters | null = null; private mask: Uint8Array | null = null;
  constructor(public scene: Scene) { const m = new StandardMaterial('people', scene); m.specularColor = Color3.Black(); m.sideOrientation = 1; new Surface(m, 'skin'); this.rig = new RigSet(scene, m); }
  async load() { await this.rig.load('people'); const lower = ['Hips', 'Abdomen', 'UpperLeg', 'LowerLeg', 'Foot']; this.mask = Uint8Array.from(this.rig.data.file.bones, (b) => (lower.some((l) => b.startsWith(l)) ? 0 : 1)); }
  /** variant 0 keeps the original colours. */
  make(skin: string, cop = false, variant = 0) { const id = LOOKS[skin] ?? LOOKS['male-a'], body = this.rig.body(id, cop ? 'cop' : 'v' + variant, cop ? uniform : variant ? vary(variant) : undefined); return new Character(this.rig, body, id.split('/')[0], 0.97, this.shadow, this.mask); }
}
export class Character extends Animated {}
