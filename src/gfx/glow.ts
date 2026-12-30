import { Color3, DynamicTexture, Mesh, StandardMaterial, VertexBuffer, VertexData, type Scene } from './babylon';
import type { V3 } from '../core/math';
import type { Vehicle } from '../entities/vehicle';
import { lampWorks } from '../entities/lamps';
import { NAV } from '../entities/craftModels';
import { heightAt } from '../world/terrain';

const MAX = 220;
/** Street lamps, headlights, tail lights and sirens as additive sprites in a single draw call. */
export class Glow {
  private turns = new WeakMap<Vehicle, { side: number; until: number }>();
  /** Which way a car is signalling: -1 right, 1 left, 0 not at all. It keeps signalling for a moment after the wheel straightens. */
  signal(v: Vehicle, time: number) { const c = v.phys.controls.steer, s = Math.abs(v.speed); let t = this.turns.get(v); if (!t) this.turns.set(v, (t = { side: 0, until: 0 })); if (Math.abs(c) > 0.4 && s > 1 && s < 14) { t.side = -Math.sign(c); t.until = time + 0.9; } return time < t.until ? t.side : 0; }
  private m: Mesh; private p = new Float32Array(MAX * 12); private c = new Float32Array(MAX * 16); private n = 0; private near: V3[] = []; private t = 0; private rx = 1; private rz = 0;
  constructor(scene: Scene, private lamps: { x: number; y: number; z: number }[]) {
    const tex = new DynamicTexture('glow', 64, scene, false), g = tex.getContext(), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.35, '#777'); q.addColorStop(1, '#000'); g.fillStyle = q as unknown as string; g.fillRect(0, 0, 64, 64); tex.update();
    const uv: number[] = [], idx: number[] = []; for (let i = 0; i < MAX; i++) { uv.push(0, 0, 1, 0, 1, 1, 0, 1); const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); } const v = new VertexData(); v.positions = this.p; v.uvs = uv; v.colors = this.c; v.indices = idx; this.m = new Mesh('glow', scene); v.applyToMesh(this.m, true);
    const t = new StandardMaterial('glow', scene); t.diffuseTexture = tex; t.disableLighting = true; t.emissiveColor = Color3.White(); t.alpha = 0.999; t.alphaMode = 1; t.disableDepthWrite = true; t.backFaceCulling = false; t.zOffset = -4; this.m.material = t; this.m.isPickable = false; this.m.applyFog = false; this.m.hasVertexAlpha = false; this.m.alwaysSelectAsActiveMesh = true;
  }
  private quad(v: number[], r: number, g: number, b: number) { if (this.n >= MAX) return; this.p.set(v, this.n * 12); for (let k = 0; k < 4; k++) this.c.set([r, g, b, 1], this.n * 16 + k * 4); this.n++; }
  private spot(x: number, y: number, z: number, s: number, r: number, g: number, b: number) { const a = this.rx * s, c = this.rz * s; this.quad([x - a, y - s, z - c, x + a, y - s, z + c, x + a, y + s, z + c, x - a, y + s, z - c], r, g, b); }
  private pool(x: number, z: number, fx: number, fz: number, L: number, W: number, lift: number, r: number, g: number, b: number) { const v: number[] = []; for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const px = x + fx * L * c - fz * W * a, pz = z + fz * L * c + fx * W * a; v.push(px, heightAt(px, pz) + lift, pz); } this.quad(v, r, g, b); }
  update(dt: number, eye: V3, camYaw: number, night: number, list: Vehicle[], time: number) {
    this.n = 0; this.rx = -Math.cos(camYaw); this.rz = Math.sin(camYaw); this.t -= dt; if (this.t <= 0) { this.t = 0.4; this.near = night > 0.05 ? this.lamps.filter((l) => Math.hypot(l.x - eye.x, l.z - eye.z) < 150).sort((a, b) => Math.hypot(a.x - eye.x, a.z - eye.z) - Math.hypot(b.x - eye.x, b.z - eye.z)).slice(0, 48) : []; }
    const k = night; if (k > 0.05) for (const l of this.near) { this.pool(l.x, l.z, 1, 0, 9, 9, 0.24, 0.5 * k, 0.38 * k, 0.2 * k); this.spot(l.x, l.y - 0.2, l.z, 0.9, 0.9 * k, 0.7 * k, 0.4 * k); }
    for (const v of list) {
      const p = v.root.position; if (Math.hypot(p.x - eye.x, p.z - eye.z) > 130) continue; const s = Math.sin(v.yaw), c = Math.cos(v.yaw), h = v.length / 2;
      if (k > 0.05 && v.def.handling && v.driver !== 'none' && !v.dead) { const w = v.def.cls === 'bike' ? 0 : v.radius - 1.95; const L = w ? +lampWorks(v.dents, true, 1, v.id) : 1, R = w ? +lampWorks(v.dents, true, -1, v.id) : 1, m = k * (L + R) * 0.5, o = (L - R) * 0.9; if (v.phys.grounded > 0 && m > 0) this.pool(p.x + s * (h + 7.5) + c * o, p.z + c * (h + 7.5) - s * o, s, c, 9, L && R ? 4.6 : 3.2, 0.26, 0.62 * m, 0.58 * m, 0.46 * m); const H = v.def.lamps?.head ?? [w, 0.72, h], T = v.def.lamps?.tail ?? [w, 0.8, -h]; for (const e of w ? [-1, 1] : [0]) { if (!e || lampWorks(v.dents, true, e, v.id)) this.spot(p.x + s * H[2] + c * H[0] * e, p.y + H[1], p.z + c * H[2] - s * H[0] * e, 0.34, k, 0.95 * k, 0.8 * k); if (e && !lampWorks(v.dents, false, e, v.id)) continue; const b = v.phys.controls.brake > 0 || v.phys.controls.throttle < 0 ? 1 : 0.5; this.spot(p.x + s * T[2] + c * T[0] * e, p.y + T[1], p.z + c * T[2] - s * T[0] * e, 0.3, b * k, 0.06 * k, 0.04 * k); } }
      if (v.def.handling && v.driver !== 'none' && !v.dead && v.def.cls !== 'bike') {
        const w = v.radius - 1.95, H = v.def.lamps?.head ?? [w, 0.72, h], T = v.def.lamps?.tail ?? [w, 0.8, -h], q = this.signal(v, time); if (q && (time * 1.5) % 1 < 0.55) for (const L of [H, T]) if (lampWorks(v.dents, L === H, q, v.id)) this.spot(p.x + s * L[2] + c * L[0] * q, p.y + L[1], p.z + c * L[2] - s * L[0] * q, 0.26, 0.95, 0.5, 0.06);
        if (k <= 0.05 && (v.phys.controls.brake > 0 || (v.phys.controls.throttle < 0 && v.speed > 1))) for (const e of [-1, 1]) if (lampWorks(v.dents, false, e, v.id)) this.spot(p.x + s * T[2] + c * T[0] * e, p.y + T[1], p.z + c * T[2] - s * T[0] * e, 0.24, 0.8, 0.05, 0.03);
      }
      if (k > 0.05 && !v.dead && v.driver !== 'none' && (v.kind === 'plane' || v.kind === 'heli')) { const y = p.y - Math.max(0, heightAt(p.x, p.z)), on = Math.max(0, 1 - y / 60) * k; if (on > 0.02) { const d = v.kind === 'plane' ? h + 9 + y * 1.5 : 3 + y * 0.4; this.pool(p.x + s * d, p.z + c * d, s, c, 8 + y * 0.35, 5 + y * 0.2, 0.3, 0.6 * on, 0.6 * on, 0.55 * on); this.spot(p.x + s * h * 0.9, p.y + 0.2, p.z + c * h * 0.9, 0.55, on, on, 0.92 * on); } }
      const nav = k > 0.05 && !v.dead && v.def.craft ? NAV[v.def.id] : null; if (nav) { const M = v.anchor.getWorldMatrix().m; for (const [x, y, z, hue, beat] of nav) { const on = (beat ? +(Math.sin(time * beat + v.id) > 0.75) : 1) * (v.driver === 'none' ? 0.35 : 1) * k; if (on > 0) this.spot(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14], hue === 'w' ? 0.42 : 0.3, hue === 'g' ? 0.05 * on : on, hue === 'r' ? 0.08 * on : on, hue === 'w' ? 0.85 * on : hue === 'g' ? 0.35 * on : 0.05 * on); } }
      if (v.siren && !v.dead) { const on = Math.sin(time * 14 + v.id) > 0, [bh, bf] = v.def.beacon ?? [1.75, 0]; this.spot(p.x + c * 0.45 + s * bf, p.y + bh, p.z - s * 0.45 + c * bf, on ? 1 : 0.2, on ? 1 : 0.2, 0.1, 0.1); this.spot(p.x - c * 0.45 + s * bf, p.y + bh, p.z + s * 0.45 + c * bf, on ? 0.2 : 1, 0.1, 0.2, on ? 0.2 : 1); }
    }
    this.p.fill(0, this.n * 12); this.m.setEnabled(this.n > 0); if (this.n) { this.m.updateVerticesData(VertexBuffer.PositionKind, this.p); this.m.updateVerticesData(VertexBuffer.ColorKind, this.c); }
  }
}
