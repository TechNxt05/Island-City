import { Color3, Mesh, StandardMaterial, VertexBuffer, VertexData, type Scene } from '../gfx/babylon';
import type { Statics } from './statics';
import { NODES } from './layout';
import { SLAB } from './city';
import { light } from '../game/traffic';

const OFF = 8.6, Y = 6 + SLAB;
/** Far right corner for each approach. dx, dz is the direction of travel; right of it is (-dz, dx). */
const HEADS = Object.values(NODES).filter((n) => n.light).flatMap((n) => [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dz]) => ({ id: n.id, ns: dz !== 0, dx, dz, x: n.x + dx * OFF - dz * OFF, z: n.z + dz * OFF + dx * OFF })));
export function buildSignals(s: Statics) { for (const h of HEADS) { const g = s.near(h.x, h.z); g.cyl(h.x, Y, h.z, 0.09, 0.07, 4.6, [58, 60, 70], { seg: 6 }); g.box(h.x, Y + 4.4, h.z, 0.24, 0.62, 0.24, [38, 40, 48]); s.phys.cylinder(h.x, Y + 1.5, h.z, 1.5, 0.12); } }
const ON: Record<string, [number, number, number]> = { red: [1, 0.16, 0.12], amber: [1, 0.68, 0.1], green: [0.2, 1, 0.45] };
/** The coloured lamps: one mesh, recoloured when a light changes. */
export class Signals {
  private m: Mesh; private col: Float32Array; private last: string[] = [];
  constructor(scene: Scene) {
    const P: number[] = [], I: number[] = []; for (const h of HEADS) ['red', 'amber', 'green'].forEach((_c, k) => { const y = Y + 4.78 - k * 0.38, cx = h.x - h.dx * 0.26, cz = h.z - h.dz * 0.26, rx = -h.dz * 0.15, rz = h.dx * 0.15, o = P.length / 3; for (let a = 0; a < 6; a++) { const u = Math.cos((a / 6) * 6.2832), v = Math.sin((a / 6) * 6.2832) * 0.15; P.push(cx + rx * u, y + v, cz + rz * u); } for (let a = 1; a < 5; a++) I.push(o, o + a, o + a + 1); });
    const v = new VertexData(); this.col = new Float32Array((P.length / 3) * 4).fill(1); v.positions = P; v.indices = I; v.colors = this.col; this.m = new Mesh('signals', scene); v.applyToMesh(this.m, true); const t = new StandardMaterial('signals', scene); t.disableLighting = true; t.emissiveColor = Color3.White(); t.backFaceCulling = false; this.m.material = t; this.m.isPickable = false; this.m.hasVertexAlpha = false;
  }
  update(t: number) {
    let dirty = false; HEADS.forEach((h, i) => { const s = light(h.id, h.ns, t); if (this.last[i] === s) return; this.last[i] = s; dirty = true; ['red', 'amber', 'green'].forEach((c, k) => { const on = c === s, q = ON[c]; for (let a = 0; a < 6; a++) this.col.set([q[0] * (on ? 1 : 0.14), q[1] * (on ? 1 : 0.14), q[2] * (on ? 1 : 0.14), 1], ((i * 3 + k) * 6 + a) * 4); }); });
    if (dirty) this.m.updateVerticesData(VertexBuffer.ColorKind, this.col);
  }
}
