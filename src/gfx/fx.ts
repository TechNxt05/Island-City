import { Color4, DynamicTexture, Mesh, ParticleSystem, StandardMaterial, Color3, Vector3, VertexBuffer, VertexData, type Scene } from './babylon';
import type { V3 } from '../core/math';

/** Pooled smoke, fire, sparks and splashes, tyre marks and rain. */
export class Fx {
  private tex: DynamicTexture; private pools = new Map<string, { s: ParticleSystem; free: number }[]>(); private t = 0;
  private skid: Mesh; private sp = new Float32Array(3 * 4 * 400); private si = 0; private skidDirty = false; private last = new Map<string, V3>(); rain: ParticleSystem;
  constructor(private scene: Scene) {
    this.tex = new DynamicTexture('puff', 64, scene, false); const c = this.tex.getContext(), g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g as unknown as string; c.fillRect(0, 0, 64, 64); this.tex.update(); this.tex.hasAlpha = true;
    this.skid = new Mesh('skid', scene); const v = new VertexData(), idx: number[] = []; for (let i = 0; i < 400; i++) idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3); v.positions = this.sp; v.indices = idx; v.normals = new Float32Array(this.sp.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)); v.applyToMesh(this.skid, true);
    const m = new StandardMaterial('skid', scene); m.diffuseColor = Color3.Black(); m.specularColor = Color3.Black(); m.alpha = 0.42; m.zOffset = -3; m.backFaceCulling = false; this.skid.material = m; this.skid.alwaysSelectAsActiveMesh = true; this.skid.isPickable = false;
    const r = (this.rain = new ParticleSystem('rain', 1400, scene)); r.particleTexture = this.tex; r.minSize = 0.028; r.maxSize = 0.04; r.minScaleY = 16; r.maxScaleY = 24; r.minScaleX = 0.5; r.maxScaleX = 0.5; r.color1 = r.color2 = new Color4(0.75, 0.82, 0.95, 0.22); r.colorDead = new Color4(0.75, 0.82, 0.95, 0.3); r.minLifeTime = 0.5; r.maxLifeTime = 0.7; r.minEmitBox = new Vector3(-16, 11, -16); r.maxEmitBox = new Vector3(16, 14, 16); r.direction1 = new Vector3(-1, -24, 0); r.direction2 = new Vector3(1, -27, 0); r.minEmitPower = r.maxEmitPower = 1; r.gravity = Vector3.Zero(); r.emitRate = 0; r.billboardMode = ParticleSystem.BILLBOARDMODE_Y; r.updateSpeed = 1 / 60; r.start();
  }
  private burst(kind: string, make: (s: ParticleSystem) => void, cap: number, p: V3, count: number, hold = 1) {
    let pool = this.pools.get(kind); if (!pool) this.pools.set(kind, (pool = [])); let e = pool.find((q) => q.free <= this.t);
    if (!e) { if (pool.length > 9) return; const s = new ParticleSystem(kind, cap, this.scene); s.particleTexture = this.tex; s.emitRate = 0; s.updateSpeed = 1 / 60; make(s); s.start(); pool.push((e = { s, free: 0 })); }
    e.free = this.t + hold; (e.s.emitter as Vector3) = new Vector3(p.x, p.y, p.z); e.s.manualEmitCount = count;
  }
  smoke(p: V3, dark = 0.5, n = 2) { const k = dark > 0.7 ? 'black' : dark < 0.2 ? 'white' : 'grey', v = k === 'black' ? 0.09 : k === 'white' ? 0.92 : 0.5; this.burst('smoke' + k, (s) => { s.minSize = 0.5; s.maxSize = 1.1; s.minLifeTime = 0.6; s.maxLifeTime = 1.5; s.color1 = new Color4(v, v, v, 0.5); s.color2 = new Color4(v * 0.8, v * 0.8, v * 0.8, 0.35); s.colorDead = new Color4(v, v, v, 0); s.direction1 = new Vector3(-0.6, 1.2, -0.6); s.direction2 = new Vector3(0.6, 2.6, 0.6); s.minEmitPower = 0.6; s.maxEmitPower = 1.2; s.gravity = new Vector3(0, 0.6, 0); s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.minEmitBox = new Vector3(-0.2, 0, -0.2); s.maxEmitBox = new Vector3(0.2, 0.1, 0.2); }, 160, p, n, 0.05); }
  sparks(p: V3, n = 14) { this.burst('spark', (s) => { s.minSize = 0.05; s.maxSize = 0.14; s.minLifeTime = 0.15; s.maxLifeTime = 0.5; s.color1 = new Color4(1, 0.85, 0.4, 1); s.color2 = new Color4(1, 0.55, 0.15, 1); s.colorDead = new Color4(0.6, 0.1, 0, 0); s.direction1 = new Vector3(-4, 1, -4); s.direction2 = new Vector3(4, 5, 4); s.gravity = new Vector3(0, -12, 0); s.blendMode = ParticleSystem.BLENDMODE_ADD; }, 120, p, n, 0.2); }
  fire(p: V3, n = 3) { this.burst('fire', (s) => { s.minSize = 0.5; s.maxSize = 1.3; s.minLifeTime = 0.3; s.maxLifeTime = 0.8; s.color1 = new Color4(1, 0.75, 0.25, 0.9); s.color2 = new Color4(1, 0.35, 0.08, 0.8); s.colorDead = new Color4(0.25, 0.05, 0, 0); s.direction1 = new Vector3(-0.7, 2, -0.7); s.direction2 = new Vector3(0.7, 4, 0.7); s.gravity = new Vector3(0, 2, 0); s.blendMode = ParticleSystem.BLENDMODE_ADD; s.minEmitBox = new Vector3(-0.7, 0, -0.9); s.maxEmitBox = new Vector3(0.7, 0.4, 0.9); }, 160, p, n, 0.05); }
  splash(p: V3, n = 16) { this.burst('splash', (s) => { s.minSize = 0.2; s.maxSize = 0.65; s.minLifeTime = 0.3; s.maxLifeTime = 0.8; s.color1 = new Color4(0.95, 0.98, 1, 0.7); s.color2 = new Color4(0.8, 0.92, 1, 0.5); s.colorDead = new Color4(0.9, 0.95, 1, 0); s.direction1 = new Vector3(-2.4, 2, -2.4); s.direction2 = new Vector3(2.4, 5, 2.4); s.gravity = new Vector3(0, -10, 0); s.blendMode = ParticleSystem.BLENDMODE_STANDARD; s.minEmitBox = new Vector3(-0.6, 0, -0.6); s.maxEmitBox = new Vector3(0.6, 0.1, 0.6); }, 200, p, n, 0.05); }
  flash(p: V3) { this.burst('flash', (s) => { s.minSize = 0.22; s.maxSize = 0.5; s.minLifeTime = 0.03; s.maxLifeTime = 0.07; s.color1 = new Color4(1, 0.92, 0.6, 1); s.color2 = new Color4(1, 0.7, 0.3, 1); s.colorDead = new Color4(1, 0.4, 0.1, 0); s.direction1 = new Vector3(-0.4, -0.2, -0.4); s.direction2 = new Vector3(0.4, 0.4, 0.4); s.blendMode = ParticleSystem.BLENDMODE_ADD; s.minEmitBox = s.maxEmitBox = Vector3.Zero(); }, 40, p, 5, 0.05); }
  explosion(p: V3) { this.burst('boom', (s) => { s.minSize = 1.2; s.maxSize = 4; s.minLifeTime = 0.3; s.maxLifeTime = 0.9; s.color1 = new Color4(1, 0.85, 0.4, 1); s.color2 = new Color4(1, 0.4, 0.1, 0.9); s.colorDead = new Color4(0.15, 0.08, 0.05, 0); s.direction1 = new Vector3(-6, 1, -6); s.direction2 = new Vector3(6, 9, 6); s.gravity = new Vector3(0, -2, 0); s.blendMode = ParticleSystem.BLENDMODE_ADD; }, 200, p, 110, 1); this.smoke(p, 1, 26); this.sparks(p, 60); }
  /** Creates one of each effect far below the map, so the first crash or splash does not stall the game. */
  warm() { const p = { x: 0, y: -400, z: 0 }; this.smoke(p, 0.9, 1); this.smoke(p, 0.5, 1); this.smoke(p, 0.1, 1); this.sparks(p, 1); this.fire(p, 1); this.splash(p, 1); this.flash(p); this.explosion(p); }
  /** Lays a tyre mark from the last point for this wheel. */
  mark(id: string, x: number, y: number, z: number, w = 0.11) {
    const a = this.last.get(id); this.last.set(id, { x, y, z }); if (!a) return; const dx = x - a.x, dz = z - a.z, L = Math.hypot(dx, dz); if (L < 0.25) { this.last.set(id, a); return; } if (L > 3) return;
    const nx = (-dz / L) * w, nz = (dx / L) * w, o = this.si * 12; this.sp.set([a.x + nx, a.y, a.z + nz, a.x - nx, a.y, a.z - nz, x + nx, y, z + nz, x - nx, y, z - nz], o); this.si = (this.si + 1) % 400; this.skidDirty = true;
  }
  lift(id: string) { this.last.delete(id); }
  update(dt: number, eye: V3, wet: number) {
    this.t += dt; if (this.skidDirty) { this.skid.updateVerticesData(VertexBuffer.PositionKind, this.sp); this.skidDirty = false; }
    (this.rain.emitter as Vector3) = new Vector3(eye.x, eye.y - 4, eye.z); this.rain.emitRate = wet > 0.15 && eye.y > 0 ? wet * 1900 : 0;
  }
}
