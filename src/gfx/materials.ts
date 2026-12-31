import { Color3, DynamicTexture, RawTexture, StandardMaterial, Texture, type Scene } from './babylon';
import { rng } from '../core/math';
import { Surface } from './surface';
import { leafTexture } from './leaves';

const std = (name: string, scene: Scene) => { const m = new StandardMaterial(name, scene); m.specularColor = Color3.Black(); m.maxSimultaneousLights = 3; m.sideOrientation = 1; /* our triangles are counter-clockwise */ return m; };

export function makeMaterials(scene: Scene) {
  // Night lights: cell 0 is black, the rest are lit or dark windows.
  const r = rng(5), px = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    if (i > 0 && i < 5) { px.set([[70, 58, 40, 255], [34, 32, 30, 255], [52, 56, 66, 255], [26, 26, 30, 255]][i - 1], i * 4); continue; } /* glass walls glow faintly */
    const on = i >= 8 && r() < 0.62, w = r(), c = !on ? [0, 0, 0] : w < 0.6 ? [255, 205, 130] : w < 0.85 ? [255, 235, 200] : [170, 205, 255], b = 0.55 + r() * 0.45;
    px.set([c[0] * b, c[1] * b, c[2] * b, 255], i * 4);
  }
  const lights = RawTexture.CreateRGBATexture(px, 256, 1, scene, false, false, Texture.NEAREST_SAMPLINGMODE);
  const world = std('world', scene); new Surface(world, 'world');
  world.emissiveTexture = lights; world.useEmissiveAsIllumination = true; lights.level = 0;
  /** The same for ships and planes that people walk about in. */
  const deck = std('deck', scene); new Surface(deck, 'world').sails = true; deck.emissiveTexture = lights; deck.useEmissiveAsIllumination = true;
  /** Vehicles, props that move, code-built craft. */
  const paint = std('paint', scene); paint.specularColor = new Color3(0.35, 0.35, 0.38); paint.specularPower = 48; new Surface(paint, 'vehicle');
  /** See-through vehicle windows and lamp covers. The shader sets the real opacity. */
  const glass = std('glass', scene); glass.alpha = 0.5; glass.specularColor = Color3.Black(); glass.zOffset = -2; new Surface(glass, 'glass');

  const tex = (name: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, alpha = false) => {
    const t = new DynamicTexture(name, { width: w, height: h }, scene, true); draw(t.getContext() as unknown as CanvasRenderingContext2D); t.update(false); t.hasAlpha = alpha; t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 8; return t;
  };
  const speckle = (c: CanvasRenderingContext2D, w: number, h: number, n: number, lo: number, hi: number, a: number) => { for (let i = 0; i < n; i++) { const v = (lo + r() * (hi - lo)) | 0; c.fillStyle = `rgba(${v},${v},${v},${a})`; const s = 1 + r() * 3; c.fillRect(r() * w, r() * h, s, s); } };

  const facade = std('facade', scene); new Surface(facade, 'facade');
  const leaves = leafTexture(scene), leafy = (n: 'leafy' | 'grass' | 'farleaf') => { const m = std(n, scene); new Surface(m, n); m.diffuseTexture = leaves; m.backFaceCulling = false; m.alphaCutOff = 0.42; m.transparencyMode = 1; m.maxSimultaneousLights = 2; return m; };
  const leaf = leafy('leafy'), grass = leafy('grass'), farleaf = leafy('farleaf');
  const ground = std('ground', scene); new Surface(ground, 'ground');
  ground.diffuseTexture = tex('groundT', 256, 256, (c) => { c.fillStyle = '#e9e9e9'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { const v = 205 + r() * 50; c.fillStyle = `rgba(${v},${v},${v},.35)`; c.beginPath(); c.arc(r() * 256, r() * 256, 2 + r() * 9, 0, 7); c.fill(); } });

  const roadTex = (kind: 'street' | 'highway' | 'plain' | 'track') => tex('road_' + kind, 256, 256, (c) => {
    c.fillStyle = kind === 'track' ? '#3b3c42' : '#6f6e6b'; c.fillRect(0, 0, 256, 256); speckle(c, 256, 256, 2600, kind === 'track' ? 50 : 84, kind === 'track' ? 110 : 140, 0.22);
    if (kind === 'plain') return;
    if (kind === 'track') { c.fillStyle = '#e8e8e8'; c.fillRect(4, 0, 6, 256); c.fillRect(246, 0, 6, 256); c.fillStyle = 'rgba(20,20,24,.28)'; c.fillRect(70, 0, 34, 256); c.fillRect(150, 0, 34, 256); return; }
    c.fillStyle = '#d9d9d4'; c.fillRect(8, 0, 4, 256); c.fillRect(244, 0, 4, 256);
    c.fillStyle = '#e8b93a'; if (kind === 'highway') { c.fillRect(121, 0, 4, 256); c.fillRect(131, 0, 4, 256); } else { c.fillRect(122, 0, 3, 256); c.fillRect(129, 0, 3, 256); }
  });
  const road = (kind: 'street' | 'highway' | 'plain' | 'track') => { const m = std('road_' + kind, scene); new Surface(m, 'road'); m.diffuseTexture = roadTex(kind); m.zOffset = -1; return m; };
  const dirt = std('dirt', scene); new Surface(dirt, 'dirt');
  dirt.diffuseTexture = tex('dirtT', 256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) { const e = 14 + Math.sin((y / 256) * Math.PI * 6) * 6 + Math.sin((y / 256) * Math.PI * 14) * 4; const g = c.createLinearGradient(0, 0, 256, 0); const f = e / 256; g.addColorStop(0, 'rgba(140,108,74,0)'); g.addColorStop(f, 'rgba(140,108,74,.5)'); g.addColorStop(f + 0.08, '#8c6c4a'); g.addColorStop(0.92 - f, '#8c6c4a'); g.addColorStop(1 - f, 'rgba(140,108,74,.5)'); g.addColorStop(1, 'rgba(140,108,74,0)'); c.fillStyle = g; c.fillRect(0, y, 256, 2); }
    c.fillStyle = 'rgba(92,70,48,.45)'; c.fillRect(66, 0, 30, 256); c.fillRect(160, 0, 30, 256);
  }, true);
  /* Cut, never blended: the picture's alpha also stores distance, and a blend with that turned far roads magenta. */ dirt.transparencyMode = 1; dirt.alphaCutOff = 0.45; dirt.zOffset = -1;
  const marks = std('marks', scene); new Surface(marks, 'road'); marks.zOffset = -2;
  const mats = { world, deck, facade, leaf, grass, farleaf, paint, glass, ground, street: road('street'), highway: road('highway'), plain: road('plain'), track: road('track'), dirt, marks };
  return { ...mats, lights };
}
/** Once shadows are set up, their settings never change, so the renderer can skip re-checking them. Call markDirty(true) after editing one. */
export function freezeMaterials(m: Mats) { for (const q of Object.values(m)) if (q instanceof StandardMaterial) q.freeze(); }
export type Mats = ReturnType<typeof makeMaterials>;
