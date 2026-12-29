import { download } from '../core/download';
import { Texture, type Scene } from './babylon';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';

/** Photographs for people: skins, hair and clothes. Each is fetched once and shared by everyone who uses it. */
const have = new Map<string, Promise<BaseTexture>>(), done = new Map<string, BaseTexture>();
/** A picture that has already arrived. */
export const pictureNow = (name: string) => done.get(name) ?? null;
export function dropPicture(name: string) { done.get(name)?.dispose(); done.delete(name); have.delete(name); }
/** Half-size pictures, for phones. */
let small = false; export const smallPictures = (on: boolean) => { small = on; };
/** One picture goes to the graphics card per frame, so that arriving people never cause a stutter. */
let turn = Promise.resolve(); const frame = () => new Promise<void>((ok) => { const t = setTimeout(ok, 60); requestAnimationFrame(() => { clearTimeout(t); ok(); }); });
export function picture(scene: Scene, name: string): Promise<BaseTexture> {
  let p = have.get(name); if (p) return p;
  p = (async () => {
    const blob = new Blob([await download(`cast/${name}.webp`)], { type: 'image/webp' }), o: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let b = await createImageBitmap(blob, o);
    if (small) { const w = b.width >> 1, h = b.height >> 1; b.close(); b = await createImageBitmap(blob, { ...o, resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' }); }
    await (turn = turn.then(frame));
    // The engine takes a decoded picture at once, so the answer can come before the constructor returns.
    let t: Texture; await new Promise<void>((ok, no) => { t = new Texture('data:cast/' + name, scene, { invertY: false, buffer: b as never, samplingMode: Texture.TRILINEAR_SAMPLINGMODE, onLoad: () => ok(), onError: (m) => no(new Error(m || name)) }); });
    b.close(); t!.wrapU = t!.wrapV = Texture.CLAMP_ADDRESSMODE; t!.anisotropicFilteringLevel = 4; done.set(name, t!); return t!;
  })(); have.set(name, p); p.catch(() => have.delete(name)); return p;
}
