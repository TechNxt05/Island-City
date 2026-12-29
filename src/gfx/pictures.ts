import { download } from '../core/download';
import { RawTexture, Texture, type Scene } from './babylon';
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
/** A decoded picture kept in memory for painting with. The oldest are let go. */
const bits = new Map<string, Promise<ImageBitmap>>(), here = new Map<string, ImageBitmap>();
export function bitmap(name: string): Promise<ImageBitmap> {
  let p = bits.get(name); if (p) { bits.delete(name); bits.set(name, p); return p; } const paint = name.includes('paint-');
  p = (async () => { const blob = new Blob([await download(name + '.webp')], { type: 'image/webp' }), o: ImageBitmapOptions = { premultiplyAlpha: paint ? 'premultiply' : 'none', colorSpaceConversion: 'none' }; let b = await createImageBitmap(blob, o); if (small && !paint) { const w = b.width >> 1, h = b.height >> 1; b.close(); b = await createImageBitmap(blob, { ...o, resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' }); } here.set(name, b); return b; })();
  bits.set(name, p); p.catch(() => bits.delete(name)); for (const k of bits.keys()) { if (bits.size <= 48) break; const b = here.get(k); if (!b) continue; b.close(); here.delete(k); bits.delete(k); } return p;
}
bitmap.now = (name: string) => here.get(name) ?? null;
/** Left, top, width and height as shares of the whole. */
export type Cell = [number, number, number, number];
/** Registers a picture made here under a name, unless it exists already. */
export function own(name: string, make: () => BaseTexture) { if (!done.has(name)) { const t = make(); done.set(name, t); have.set(name, Promise.resolve(t)); } }
/** One picture put together from several, straight on the graphics card so that see-through parts keep their colour. */
export function sheet(scene: Scene, W: number, H: number, cells: [string, Cell][] | null, whole?: HTMLCanvasElement | ImageBitmap, plain?: number[]): BaseTexture {
  if (small) { W >>= 1; H >>= 1; } if (whole) { W = whole.width; H = whole.height; } const fill = new Uint8Array(W * H * 4); if (plain) for (let i = 0; i < fill.length; i++) fill[i] = plain[i & 3];
  const t = RawTexture.CreateRGBATexture(fill, W, H, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE), e = scene.getEngine() as unknown as { _gl: WebGL2RenderingContext; _bindTextureDirectly(target: number, t: unknown, force?: boolean): void; _unpackFlipY(v: boolean): void }, g = e._gl;
  e._bindTextureDirectly(g.TEXTURE_2D, t.getInternalTexture(), true); e._unpackFlipY(false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); const put = (b: TexImageSource, x: number, y: number) => g.texSubImage2D(g.TEXTURE_2D, 0, x, y, g.RGBA, g.UNSIGNED_BYTE, b);
  if (whole) put(whole, 0, 0); for (const [n, c] of cells ?? []) { const b = bitmap.now(n); if (b) put(b, Math.round(c[0] * W), Math.round(c[1] * H)); } g.generateMipmap(g.TEXTURE_2D); e._bindTextureDirectly(g.TEXTURE_2D, null, true); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; t.anisotropicFilteringLevel = 4; return t;
}
