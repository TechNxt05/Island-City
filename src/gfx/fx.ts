import { Color4, DynamicTexture, Mesh, ParticleSystem, StandardMaterial, Color3, Vector3, VertexBuffer, VertexData, type Scene } from './babylon';
import type { V3 } from '../core/math';
import { Bits } from './bits';

/** Pooled smoke, fire, sparks and splashes, tyre marks and rain. */
export class Fx {
  private tex: DynamicTexture; private pools = new Map<string, { s: ParticleSystem; free: number }[]>(); private t = 0;
  private skid: Mesh; private sp = new Float32Array(3 * 4 * 400); private si = 0; private skidDirty = false; /** Tracks pressed into soft ground, kept apart so they do not push out the tyre marks on the road. */ private ruts: Mesh; private rp = new Float32Array(3 * 4 * 700); private ri = 0; private rutDirty = false; private last = new Map<string, V3>(); rain: ParticleSystem;
  bits: Bits; private snow: ParticleSystem | null = null;
  constructor(private scene: Scene) {
    this.bits = new Bits(scene);
    this.tex = new DynamicTexture('puff', 64, scene, false); const c = this.tex.getContext(), g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g as unknown as string; c.fillRect(0, 0, 64, 64); this.tex.update(); this.tex.hasAlpha = true;
    this.skid = new Mesh('skid', scene); const v = new VertexData(), idx: number[] = []; for (let i = 0; i < 400; i++) idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3); v.positions = this.sp; v.indices = idx; v.normals = new Float32Array(this.sp.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)); v.applyToMesh(this.skid, true);
    const m = new StandardMaterial('skid', scene); m.diffuseColor = Color3.Black(); m.specularColor = Color3.Black(); m.alpha = 0.42; m.zOffset = -3; m.backFaceCulling = false; this.skid.material = m; this.skid.alwaysSelectAsActiveMesh = true; this.skid.isPickable = false;
    this.ruts = new Mesh('ruts', scene); { const v = new VertexData(), idx: number[] = []; for (let i = 0; i < 700; i++) idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3); v.positions = this.rp; v.indices = idx; v.normals = new Float32Array(this.rp.length).map((_, i) => (i % 3 === 1 ? 1 : 0)); v.applyToMesh(this.ruts, true); const q = new StandardMaterial('ruts', scene); q.diffuseColor = new Color3(0.2, 0.15, 0.1); q.specularColor = Color3.Black(); q.alpha = 0.36; q.zOffset = -3; q.backFaceCulling = false; this.ruts.material = q; this.ruts.alwaysSelectAsActiveMesh = true; this.ruts.isPickable = false; this.ruts.setEnabled(false); }
    const r = (this.rain = new ParticleSystem('rain', 1400, scene)); r.particleTexture = this.tex; r.minSize = 0.028; r.maxSize = 0.04; r.minScaleY = 16; r.maxScaleY = 24; r.minScaleX = 0.5; r.maxScaleX = 0.5; r.color1 = r.color2 = new Color4(0.75, 0.82, 0.95, 0.22); r.colorDead = new Color4(0.75, 0.82, 0.95, 0.3); r.minLifeTime = 0.5; r.maxLifeTime = 0.7; r.minEmitBox = new Vector3(-16, 11, -16); r.maxEmitBox = new Vector3(16, 14, 16); r.direction1 = new Vector3(-1, -24, 0); r.direction2 = new Vector3(1, -27, 0); r.minEmitPower = r.maxEmitPower = 1; r.gravity = Vector3.Zero(); r.emitRate = 0; r.billboardMode = ParticleSystem.BILLBOARDMODE_Y; r.updateSpeed = 1 / 60; r.start();
  }
  private burst(kind: string, make: (s: ParticleSystem) => void, cap: number, p: V3, count: number, hold = 1, aim?: (s: ParticleSystem) => void) {
    let pool = this.pools.get(kind); if (!pool) this.pools.set(kind, (pool = [])); let e = pool.find((q) => q.free <= this.t);
    if (!e) { if (pool.length > 9) return; const s = new ParticleSystem(kind, cap, this.scene); s.particleTexture = this.tex; s.emitRate = 0; s.updateSpeed = 1 / 60; make(s); s.start(); pool.push((e = { s, free: 0 })); }
    e.free = this.t + hold; aim?.(e.s); (e.s.emitter as Vector3) = new Vector3(p.x, p.y, p.z); e.s.manualEmitCount = count;
  }
  smoke(p: V3, dark = 0.5, n = 2) { const k = dark > 0.7 ? 'black' : dark < 0.2 ? 'white' : 'grey', v = k === 'black' ? 0.09 : k === 'white' ? 0.92 : 0.5; this.burst('smoke' + k, (s) => { s.minSize = 0.5; s.maxSize = 1.1; s.minLifeTime = 0.6; s.maxLifeTime = 1.5; s.color1 = new Color4(v, v, v, 0.5); s.color2 = new Color4(v * 0.8, v * 0.8, v * 0.8, 0.35); s.colorDead = new Color4(v, v, v, 0); s.direction1 = new Vector3(-0.6, 1.2, -0.6); s.direction2 = new Vector3(0.6, 2.6, 0.6); s.minEmitPower = 0.6; s.maxEmitPower = 1.2; s.gravity = new Vector3(0, 0.6, 0); s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.minEmitBox = new Vector3(-0.2, 0, -0.2); s.maxEmitBox = new Vector3(0.2, 0.1, 0.2); }, 160, p, n, 0.05); }
  sparks(p: V3, n = 14) { this.burst('spark', (s) => { s.minSize = 0.05; s.maxSize = 0.14; s.minLifeTime = 0.15; s.maxLifeTime = 0.5; s.color1 = new Color4(1, 0.85, 0.4, 1); s.color2 = new Color4(1, 0.55, 0.15, 1); s.colorDead = new Color4(0.6, 0.1, 0, 0); s.direction1 = new Vector3(-4, 1, -4); s.direction2 = new Vector3(4, 5, 4); s.gravity = new Vector3(0, -12, 0); s.blendMode = ParticleSystem.BLENDMODE_ADD; }, 120, p, n, 0.2); }
  fire(p: V3, n = 3) { this.burst('fire', (s) => { s.minSize = 0.5; s.maxSize = 1.3; s.minLifeTime = 0.3; s.maxLifeTime = 0.8; s.color1 = new Color4(1, 0.75, 0.25, 0.9); s.color2 = new Color4(1, 0.35, 0.08, 0.8); s.colorDead = new Color4(0.25, 0.05, 0, 0); s.direction1 = new Vector3(-0.7, 2, -0.7); s.direction2 = new Vector3(0.7, 4, 0.7); s.gravity = new Vector3(0, 2, 0); s.blendMode = ParticleSystem.BLENDMODE_ADD; s.minEmitBox = new Vector3(-0.7, 0, -0.9); s.maxEmitBox = new Vector3(0.7, 0.4, 0.9); }, 160, p, n, 0.05); }
  splash(p: V3, n = 16) { this.burst('splash', (s) => { s.minSize = 0.2; s.maxSize = 0.65; s.minLifeTime = 0.3; s.maxLifeTime = 0.8; s.color1 = new Color4(0.95, 0.98, 1, 0.7); s.color2 = new Color4(0.8, 0.92, 1, 0.5); s.colorDead = new Color4(0.9, 0.95, 1, 0); s.direction1 = new Vector3(-2.4, 2, -2.4); s.direction2 = new Vector3(2.4, 5, 2.4); s.gravity = new Vector3(0, -10, 0); s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.minEmitBox = new Vector3(-0.6, 0, -0.6); s.maxEmitBox = new Vector3(0.6, 0.1, 0.6); }, 200, p, n, 0.05); }
  /** Water thrown sideways by a bow or a rotor. */
  spray(p: V3, yaw: number, speed: number) { const x = Math.sin(yaw), z = Math.cos(yaw), f = Math.min(1.5, speed / 18); this.burst('spray', (s) => { s.minSize = 0.25; s.maxSize = 0.9; s.minLifeTime = 0.35; s.maxLifeTime = 0.9; s.color1 = new Color4(0.96, 0.99, 1, 0.55); s.color2 = new Color4(0.85, 0.94, 1, 0.35); s.colorDead = new Color4(0.92, 0.96, 1, 0); s.gravity = new Vector3(0, -8, 0); s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.minEmitBox = new Vector3(-0.2, 0, -0.2); s.maxEmitBox = new Vector3(0.2, 0.1, 0.2); s.direction1 = new Vector3(-1, 1, -1); s.direction2 = new Vector3(1, 3, 1); }, 260, p, 5, 0.04, (s) => { s.direction1 = new Vector3(x * 3 * f - 0.6, 1 * f, z * 3 * f - 0.6); s.direction2 = new Vector3(x * 5.5 * f + 0.6, 3.6 * f, z * 5.5 * f + 0.6); }); }
  /** A whale's breath. */
  spout(p: V3) { this.burst('spout', (s) => { s.minSize = 0.5; s.maxSize = 1.7; s.minLifeTime = 0.8; s.maxLifeTime = 2.2; s.color1 = new Color4(0.97, 0.99, 1, 0.4); s.color2 = new Color4(0.9, 0.95, 1, 0.25); s.colorDead = new Color4(0.95, 0.97, 1, 0); s.direction1 = new Vector3(-0.8, 6, -0.8); s.direction2 = new Vector3(0.8, 11, 0.8); s.gravity = new Vector3(0, -6, 0); s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.minEmitBox = new Vector3(-0.15, 0, -0.15); s.maxEmitBox = new Vector3(0.15, 0.6, 0.15); }, 120, p, 70, 2); }
  bubbles(p: V3, n = 8) { this.burst('bubble', (s) => { s.minSize = 0.03; s.maxSize = 0.13; s.minLifeTime = 1.4; s.maxLifeTime = 3; s.color1 = new Color4(0.85, 0.97, 1, 0.7); s.color2 = new Color4(0.7, 0.92, 1, 0.5); s.colorDead = new Color4(0.8, 0.95, 1, 0); s.direction1 = new Vector3(-0.3, 1, -0.3); s.direction2 = new Vector3(0.3, 2.2, 0.3); s.minEmitPower = 0.6; s.maxEmitPower = 1.2; s.gravity = new Vector3(0, 0.5, 0); s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.minEmitBox = new Vector3(-0.1, 0, -0.1); s.maxEmitBox = new Vector3(0.1, 0.1, 0.1); }, 60, p, n, 1); }
  flash(p: V3) { this.burst('flash', (s) => { s.minSize = 0.1; s.maxSize = 0.28; s.minLifeTime = 0.03; s.maxLifeTime = 0.07; s.color1 = new Color4(1, 0.92, 0.6, 1); s.color2 = new Color4(1, 0.7, 0.3, 1); s.colorDead = new Color4(1, 0.4, 0.1, 0); s.direction1 = new Vector3(-0.4, -0.2, -0.4); s.direction2 = new Vector3(0.4, 0.4, 0.4); s.blendMode = ParticleSystem.BLENDMODE_ADD; s.minEmitBox = s.maxEmitBox = Vector3.Zero(); }, 40, p, 5, 0.05); }
  explosion(p: V3) { this.burst('boom', (s) => { s.minSize = 1.2; s.maxSize = 4; s.minLifeTime = 0.3; s.maxLifeTime = 0.9; s.color1 = new Color4(1, 0.85, 0.4, 1); s.color2 = new Color4(1, 0.4, 0.1, 0.9); s.colorDead = new Color4(0.15, 0.08, 0.05, 0); s.direction1 = new Vector3(-6, 1, -6); s.direction2 = new Vector3(6, 9, 6); s.gravity = new Vector3(0, -2, 0); s.blendMode = ParticleSystem.BLENDMODE_ADD; }, 200, p, 110, 1); this.smoke(p, 1, 26); this.sparks(p, 60); }
  /** Creates one of each effect far below the map, so the first crash or splash does not stall the game. */
  warm() { const p = { x: 0, y: -400, z: 0 }; this.smoke(p, 0.9, 1); this.smoke(p, 0.5, 1); this.smoke(p, 0.1, 1); this.sparks(p, 1); this.fire(p, 1); this.splash(p, 1); this.spray(p, 0, 9); this.spout(p); this.flash(p); this.dust(p, { x: 0, y: 1, z: 0 }); this.hole(p, { x: 0, y: 1, z: 0 }, 0.05); this.impact(p, true); this.swipe(p, { x: 0, y: -399, z: 0 }); this.swipe({ x: 1, y: -400, z: 0 }, { x: 1, y: -399, z: 0 }); this.streaks(); this.exhaust(p, false); this.dirt(p, 1); this.vapour(p, { x: 0, y: 0, z: 1 }); this.paw(p, { x: 0, y: 1, z: 0 }, 0.1, 0); this.shoe(p, { x: 0, y: 1, z: 0 }, 0); this.explosion(p); }
  /** Snow drifting down around the camera. */
  private flakes(eye: V3, k: number, gale: number) {
    if (!this.snow) { if (k <= 0) return; const s = (this.snow = new ParticleSystem('snow', 1100, this.scene)); s.particleTexture = this.tex; s.minSize = 0.04; s.maxSize = 0.1; s.color1 = s.color2 = new Color4(1, 1, 1, 0.95); s.colorDead = new Color4(1, 1, 1, 0); s.minLifeTime = 4; s.maxLifeTime = 6; s.minEmitBox = new Vector3(-10, -2, -10); s.maxEmitBox = new Vector3(10, 8, 10); s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.updateSpeed = 1 / 60; s.minEmitPower = s.maxEmitPower = 1; s.start(); }
    const s = this.snow; (s.emitter as Vector3) = new Vector3(eye.x, eye.y, eye.z); s.emitRate = k * 215; s.direction1 = new Vector3(-0.7 - gale * 5, -1.7, -0.7); s.direction2 = new Vector3(0.7 - gale * 2, -0.9, 0.7);
  }
  /** Lays a tyre mark from the last point for this wheel. */
  mark(id: string, x: number, y: number, z: number, w = 0.11, soft = false) {
    const a = this.last.get(id); this.last.set(id, { x, y, z }); if (!a) return; const dx = x - a.x, dz = z - a.z, L = Math.hypot(dx, dz); if (L < (soft ? 0.9 : 0.25)) { this.last.set(id, a); return; } if (L > 3) return;
    const nx = (-dz / L) * w, nz = (dx / L) * w, q = [a.x + nx, a.y, a.z + nz, a.x - nx, a.y, a.z - nz, x + nx, y, z + nz, x - nx, y, z - nz]; if (soft) { this.rp.set(q, this.ri * 12); this.ri = (this.ri + 1) % 700; this.rutDirty = true; return; } this.sp.set(q, this.si * 12); this.si = (this.si + 1) % 400; this.skidDirty = true;
  }
  private holes: Stamps | null = null; private paws: Stamps | null = null; private shoes: Stamps | null = null;
  /** A bullet mark on a wall or the ground. The oldest of 64 is replaced. */
  hole(p: V3, n: V3, r: number) {
    this.holes ??= new Stamps(this.scene, 'hole', 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(8,8,9,1)'); g.addColorStop(0.3, 'rgba(14,13,13,1)'); g.addColorStop(0.4, 'rgba(120,114,106,.85)'); g.addColorStop(0.62, 'rgba(70,66,62,.45)'); g.addColorStop(1, 'rgba(40,38,36,0)'); c.fillStyle = g; c.beginPath(); for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, q = i % 2 ? 20 : 31; c.lineTo(32 + Math.cos(a) * q, 32 + Math.sin(a) * q); } c.fill(); });
    this.holes.put(p, n, r * 1.4, Math.random() * 6.283);
  }
  /** The mark of a heavy three-toed foot, pressed into soft ground. */
  paw(p: V3, n: V3, r: number, yaw: number) {
    this.paws ??= new Stamps(this.scene, 'paw', 40, (c) => { c.fillStyle = 'rgba(24,16,8,.55)'; c.filter = 'blur(1.500px)'; c.beginPath(); c.ellipse(32, 42, 10, 11, 0, 0, 7); c.fill(); for (const [x, y, a] of [[32, 20, 0], [18, 25, -0.55], [46, 25, 0.55]]) { c.beginPath(); c.ellipse(x, y, 5, 13, a, 0, 7); c.fill(); } });
    this.paws.put(p, n, r, yaw);
  }
  /** A shoe print in sand. */
  shoe(p: V3, n: V3, yaw: number) {
    this.shoes ??= new Stamps(this.scene, 'shoe', 60, (c) => { c.fillStyle = 'rgba(60,40,18,.5)'; c.filter = 'blur(1px)'; c.beginPath(); c.ellipse(32, 20, 9, 14, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(32, 48, 7, 8, 0, 0, 7); c.fill(); });
    this.shoes.put(p, n, 0.16, yaw);
  }
  private haze(kind: string, size: [number, number], life: [number, number], rgb: [number, number, number], alpha: number, up: number, spread: number, grow: number, p: V3, n: number, hold: number, aim?: (s: ParticleSystem) => void) {
    this.burst(kind, (s) => { s.minSize = size[0]; s.maxSize = size[1]; s.minLifeTime = life[0]; s.maxLifeTime = life[1]; s.color1 = new Color4(...rgb, alpha); s.color2 = new Color4(rgb[0] * 0.85, rgb[1] * 0.85, rgb[2] * 0.85, alpha * 0.7); s.colorDead = new Color4(...rgb, 0); s.direction1 = new Vector3(-spread, up * 0.5, -spread); s.direction2 = new Vector3(spread, up, spread); s.gravity = Vector3.Zero(); s.minEmitPower = 0.6; s.maxEmitPower = 1; s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.minEmitBox = new Vector3(-0.05, 0, -0.05); s.maxEmitBox = new Vector3(0.05, 0.05, 0.05); if (grow > 1) { s.addSizeGradient(0, size[0], size[1]); s.addSizeGradient(1, size[0] * grow, size[1] * grow); } }, 160, p, n, hold, aim);
  }
  /** A thin puff from a tailpipe. */
  exhaust(p: V3, sooty: boolean, n = 1) { this.haze(sooty ? 'soot' : 'exhaust', [0.1, 0.18], [0.5, 1.1], sooty ? [0.16, 0.16, 0.17] : [0.72, 0.74, 0.78], sooty ? 0.3 : 0.16, 0.5, 0.18, 4, p, n, 0.12); }
  /** Dirt thrown up by wheels and heavy feet. */
  dirt(p: V3, n: number, big = 1, sand = false) { this.haze(sand ? 'sand' : big > 1.5 ? 'dirtbig' : 'dirt', [0.5 * big, 0.95 * big], [0.8, 1.9], sand ? [0.88, 0.78, 0.58] : [0.62, 0.52, 0.39], 0.5, 0.9 * big, 0.8 * big, 2.6, p, n, 0.12); }
  /** Damp air squeezed into white threads behind a wing tip. */
  vapour(p: V3, /** How far it has come since the last frame. */ back: V3) { this.haze('vapour', [0.2, 0.3], [1.4, 2.2], [0.96, 0.98, 1], 0.42, 0.02, 0.03, 4, p, Math.min(8, 1 + Math.round(Math.hypot(back.x, back.y, back.z) * 3)), 0.02, (s) => { s.startPositionFunction = (_m, at) => { const k = Math.random(); at.set(p.x - back.x * k, p.y - back.y * k, p.z - back.z * k); }; }); }
  private motes: ParticleSystem | null = null;
  /** Specks in the air among plants: pollen by day, fireflies by night. k is how many. */
  air(eye: V3, k: number, night: number) {
    if (!this.motes) { if (k <= 0) return; const s = (this.motes = new ParticleSystem('motes', 220, this.scene)); s.particleTexture = this.tex; s.minSize = 0.02; s.maxSize = 0.05; s.minLifeTime = 3; s.maxLifeTime = 6; s.minEmitBox = new Vector3(-11, -1.6, -11); s.maxEmitBox = new Vector3(11, 3, 11); s.direction1 = new Vector3(-0.35, -0.08, -0.35); s.direction2 = new Vector3(0.35, 0.22, 0.35); s.gravity = Vector3.Zero(); s.blendMode = ParticleSystem.BLENDMODE_ADD; s.updateSpeed = 1 / 60; s.addColorGradient(0, new Color4(0, 0, 0, 0)); s.addColorGradient(0.3, new Color4(1, 1, 1, 0.5)); s.addColorGradient(0.5, new Color4(0.4, 0.4, 0.4, 0.2)); s.addColorGradient(0.7, new Color4(1, 1, 1, 0.5)); s.addColorGradient(1, new Color4(0, 0, 0, 0)); s.start(); }
    const s = this.motes; (s.emitter as Vector3) = new Vector3(eye.x, eye.y, eye.z); s.emitRate = k * (night > 0.5 ? 26 : 14); const dark = night > 0.5; if (dark === this.dark) return; this.dark = dark; for (const g of s.getColorGradients() ?? []) { const v = g.gradient === 0.3 || g.gradient === 0.7 ? 1 : g.gradient === 0.5 ? 0.15 : 0; g.color1 = dark ? new Color4(0.75 * v, v, 0.3 * v, v) : new Color4(v * 0.9, v * 0.85, v * 0.65, v * 0.3); } s.maxSize = dark ? 0.11 : 0.045;
  }
  private dark: boolean | null = null;
  /** Puff of plaster or dirt where a shot lands. */
  dust(p: V3, n: V3) { this.burst('dust', (s) => { s.minSize = 0.06; s.maxSize = 0.22; s.minLifeTime = 0.2; s.maxLifeTime = 0.6; s.color1 = new Color4(0.62, 0.58, 0.52, 0.7); s.color2 = new Color4(0.5, 0.47, 0.42, 0.5); s.colorDead = new Color4(0.55, 0.52, 0.48, 0); s.direction1 = new Vector3(-0.9, -0.2, -0.9); s.direction2 = new Vector3(0.9, 1.6, 0.9); s.gravity = new Vector3(0, -2.5, 0); s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.minEmitBox = s.maxEmitBox = Vector3.Zero(); }, 60, { x: p.x + n.x * 0.05, y: p.y + n.y * 0.05, z: p.z + n.z * 0.05 }, 6, 0.1); }
  /** The jolt of a blow: a quick pale burst and a little dust. No blood. */
  impact(p: V3, big: boolean) { this.burst('impact', (s) => { s.minSize = 0.05; s.maxSize = 0.16; s.minLifeTime = 0.08; s.maxLifeTime = 0.24; s.color1 = new Color4(1, 0.97, 0.88, 0.95); s.color2 = new Color4(1, 0.86, 0.62, 0.8); s.colorDead = new Color4(0.8, 0.6, 0.4, 0); s.direction1 = new Vector3(-3.4, -1.6, -3.4); s.direction2 = new Vector3(3.4, 3, 3.4); s.gravity = new Vector3(0, -6, 0); s.blendMode = ParticleSystem.BLENDMODE_ADD; s.minEmitBox = s.maxEmitBox = Vector3.Zero(); }, 60, p, big ? 18 : 9, 0.1); if (big) this.dust(p, { x: 0, y: 1, z: 0 }); }
  private streak: Mesh | null = null; private kp = new Float32Array(18 * 6); private kc = new Float32Array(18 * 8); private edge: { a: V3; b: V3; t: number }[] = [];
  /** The trail behind a fist, foot or blade: call every frame of the swing with the two ends of what is moving. */
  swipe(a: V3, b: V3) { this.edge.unshift({ a, b, t: this.t }); if (this.edge.length > 18) this.edge.pop(); }
  private streaks() {
    while (this.edge.length && this.t - this.edge[this.edge.length - 1].t > 0.14) this.edge.pop(); const n = this.edge.length; if (n < 2) { this.streak?.setEnabled(false); return; }
    if (!this.streak) { const m = new StandardMaterial('streak', this.scene); m.disableLighting = true; m.emissiveColor = new Color3(1, 1, 1); m.specularColor = Color3.Black(); m.backFaceCulling = false; m.disableDepthWrite = true; const v = new VertexData(), idx: number[] = []; for (let i = 0; i < 17; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); v.positions = this.kp; v.colors = this.kc; v.indices = idx; v.normals = new Float32Array(18 * 6).fill(0.577); this.streak = new Mesh('streak', this.scene); v.applyToMesh(this.streak, true); this.streak.hasVertexAlpha = true; this.streak.material = m; this.streak.alwaysSelectAsActiveMesh = true; this.streak.isPickable = false; }
    for (let i = 0; i < 18; i++) { const e = this.edge[Math.min(i, n - 1)], k = i < n ? Math.max(0, 1 - (this.t - e.t) / 0.14) : 0; this.kp.set([e.a.x, e.a.y, e.a.z, e.b.x, e.b.y, e.b.z], i * 6); this.kc.set([1, 0.96, 0.88, k * 0.05, 1, 0.96, 0.88, k * 0.42], i * 8); } this.streak.updateVerticesData(VertexBuffer.PositionKind, this.kp); this.streak.updateVerticesData(VertexBuffer.ColorKind, this.kc); this.streak.setEnabled(true);
  }
  lift(id: string) { this.last.delete(id); }
  update(dt: number, eye: V3, wet: number, gale = 0, /** 1 where it is cold enough for snow. */ cold = 0) {
    this.bits.update(dt);
    this.t += dt; this.streaks(); if (this.skidDirty) { this.skid.updateVerticesData(VertexBuffer.PositionKind, this.sp); this.skidDirty = false; }
    if (this.rutDirty) { this.ruts.setEnabled(true); this.ruts.updateVerticesData(VertexBuffer.PositionKind, this.rp); this.rutDirty = false; }
    this.holes?.flush(); this.paws?.flush(); this.shoes?.flush();
    (this.rain.emitter as Vector3) = new Vector3(eye.x, eye.y - 4, eye.z); this.rain.emitRate = wet > 0.15 && eye.y > 0 ? wet * (1900 + gale * 700) * (1 - cold) : 0; this.flakes(eye, wet > 0.1 ? wet * cold : 0, gale); this.rain.direction1.x = -1 - gale * 8; this.rain.direction2.x = 1 - gale * 5;
  }
}

/** Flat marks on the ground or a wall, all in one mesh. The oldest is replaced. */
class Stamps {
  private m: Mesh; private p: Float32Array; private n: Float32Array; private i = 0; private dirty = false;
  constructor(scene: Scene, name: string, private count: number, paint: (c: CanvasRenderingContext2D) => void) {
    this.p = new Float32Array(count * 12); this.n = new Float32Array(count * 12); const t = new DynamicTexture(name, 64, scene, true), c = t.getContext() as CanvasRenderingContext2D; c.clearRect(0, 0, 64, 64); paint(c); t.update(); t.hasAlpha = true;
    const m = new StandardMaterial(name, scene); m.diffuseTexture = t; m.useAlphaFromDiffuseTexture = true; m.specularColor = Color3.Black(); m.zOffset = -2; m.backFaceCulling = false; const v = new VertexData(), idx: number[] = [], uv: number[] = []; for (let i = 0; i < count; i++) { idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); uv.push(0, 0, 1, 0, 1, 1, 0, 1); } v.positions = this.p; v.normals = this.n; v.uvs = uv; v.indices = idx; this.m = new Mesh(name, scene); v.applyToMesh(this.m, true); this.m.material = m; this.m.alwaysSelectAsActiveMesh = true; this.m.isPickable = false;
  }
  /** r is half the width; on the ground the top of the picture points along spin. */
  put(p: V3, n: V3, r: number, spin: number) {
    const N = new Vector3(n.x, n.y, n.z), flat = Math.abs(n.y) > 0.7, up = flat ? new Vector3(Math.sin(spin), 0, Math.cos(spin)) : new Vector3(0, 1, 0), right = Vector3.Cross(up, N).normalize(), top = Vector3.Cross(N, right), a = flat ? 0 : spin, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < 4; k++) { const [x, y] = q[k], u = (x * Math.cos(a) - y * Math.sin(a)) * r, w = (x * Math.sin(a) + y * Math.cos(a)) * r, o = (this.i * 4 + k) * 3; this.p.set([p.x + right.x * u + top.x * w + n.x * 0.006, p.y + right.y * u + top.y * w + n.y * 0.006, p.z + right.z * u + top.z * w + n.z * 0.006], o); this.n.set([n.x, n.y, n.z], o); } this.i = (this.i + 1) % this.count; this.dirty = true;
  }
  flush() { if (!this.dirty) return; this.m.updateVerticesData(VertexBuffer.PositionKind, this.p); this.m.updateVerticesData(VertexBuffer.NormalKind, this.n); this.dirty = false; }
}
