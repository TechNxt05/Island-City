import { Color3, Mesh, StandardMaterial, VertexBuffer, VertexData, type Scene } from './babylon';
import type { V3 } from '../core/math';

export interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number; b: number; va: number; vb: number; w: number; l: number; floor: number; life: number; rgb: readonly number[] }
/** Moves one loose piece: it falls, bounces lower each time, and then lies flat. */
export function fall(b: Bit, dt: number) {
  b.life -= dt; if (b.y <= b.floor && !b.vy) return; b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.va * dt; b.b += b.vb * dt;
  if (b.y > b.floor) return; b.y = b.floor; b.vx *= 0.5; b.vz *= 0.5; b.va *= 0.4; b.vb *= 0.4; if (b.vy < -1.2) b.vy *= -0.32; else { b.vx = b.vy = b.vz = b.va = b.vb = 0; b.a = 0; }
}
const MAX = 72;
/** Bits of glass and bodywork knocked off in a crash. One mesh, hidden while there are none. */
export class Bits {
  private list: Bit[] = []; private m: Mesh; private p = new Float32Array(MAX * 12); private n = new Float32Array(MAX * 12); private c = new Float32Array(MAX * 16);
  constructor(scene: Scene) {
    const m = new StandardMaterial('bits', scene); m.specularColor = new Color3(0.5, 0.5, 0.5); m.backFaceCulling = false; m.twoSidedLighting = true; m.alpha = 0.999; m.zOffset = -2; const v = new VertexData(), idx: number[] = []; for (let i = 0; i < MAX * 4; i += 4) idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    v.positions = this.p; v.normals = this.n; v.colors = this.c; v.indices = idx; this.m = new Mesh('bits', scene); v.applyToMesh(this.m, true); this.m.material = m; this.m.hasVertexAlpha = false; this.m.isPickable = false; this.m.alwaysSelectAsActiveMesh = true; this.m.setEnabled(false);
  }
  /** Throws n pieces from p along dir. size is the longest side in metres. */
  toss(p: V3, dir: V3, n: number, size: number, rgb: readonly number[], floor: number) {
    const r = (k: number) => (Math.random() - 0.5) * k;
    for (let i = 0; i < n; i++) { if (this.list.length >= MAX) this.list.shift(); const l = size * (0.4 + Math.random() * 0.6); this.list.push({ x: p.x + r(0.7), y: p.y + r(0.3), z: p.z + r(0.7), vx: dir.x + r(4), vy: 1.6 + Math.random() * 3, vz: dir.z + r(4), a: r(6), b: r(6), va: r(18), vb: r(14), w: l * (0.35 + Math.random() * 0.4), l, floor: floor + 0.025, life: 14 + Math.random() * 6, rgb }); }
  }
  update(dt: number) {
    if (!this.list.length) { if (this.m.isEnabled()) this.m.setEnabled(false); return; } if (dt <= 0) return;
    this.list = this.list.filter((b) => b.life > 0); this.p.fill(0);
    this.list.forEach((b, i) => {
      fall(b, dt); const k = Math.min(1, b.life), ca = Math.cos(b.a), sa = Math.sin(b.a), cb = Math.cos(b.b), sb = Math.sin(b.b), w = b.w * k * 0.5, l = b.l * k * 0.5, ux = cb * ca, uy = sa, uz = -sb * ca, vx = sb, vz = cb;
      [[-1, -1], [1, -0.7], [0.6, 1], [-0.8, 0.8]].forEach(([s, t], j) => { const o = i * 12 + j * 3; this.p[o] = b.x + ux * l * s + vx * w * t; this.p[o + 1] = b.y + uy * l * s; this.p[o + 2] = b.z + uz * l * s + vz * w * t; this.n[o] = -cb * sa; this.n[o + 1] = ca; this.n[o + 2] = sb * sa; this.c.set([b.rgb[0], b.rgb[1], b.rgb[2], 1], i * 16 + j * 4); });
    });
    this.m.setEnabled(true); this.m.updateVerticesData(VertexBuffer.PositionKind, this.p); this.m.updateVerticesData(VertexBuffer.NormalKind, this.n); this.m.updateVerticesData(VertexBuffer.ColorKind, this.c);
  }
}
