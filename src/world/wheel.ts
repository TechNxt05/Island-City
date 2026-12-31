import type { Bank } from '../gfx/bank';
import type { InstancedMesh } from '../gfx/babylon';
import type { RGB } from '../gfx/geo';
const X = 180, Y = 3.4, Z = 992, R = 13, H = 16, N = 12;
const COL: RGB[] = [[255, 122, 69], [63, 193, 176], [255, 201, 77], [244, 241, 234]];
/** The big wheel at the end of the pier. */
export class Wheel {
  private rim: InstancedMesh; private pods: InstancedMesh[] = [];
  constructor(bank: Bank) {
    this.rim = bank.instance('wheelRim', (g) => { for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832, L = Math.PI * R / 24; for (const z of [-1.1, 1.1]) g.box(Math.cos(a) * R, Math.sin(a) * R, z, 0.16, L + 0.05, 0.16, [244, 241, 234], { q: { x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) } }); } for (let i = 0; i < N / 2; i++) { const a = (i / N) * 6.2832; for (const z of [-1.1, 1.1]) g.box(0, 0, z, R, 0.09, 0.09, [255, 122, 69], { q: { x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) } }); } g.box(0, 0, 0, 0.7, 0.7, 1.6, [70, 72, 84]); });
    this.rim.position.set(X, Y + H, Z); this.rim.rotationQuaternion = null;
    const legs = bank.instance('wheelLegs', (g) => { for (const s of [-1, 1]) for (const z of [-2, 2]) { const a = s * 0.36; g.box(s * 3, H / 2, z, 0.22, H * 0.54, 0.22, [70, 72, 84], { q: { x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) } }); } }); legs.position.set(X, Y, Z);
    for (let i = 0; i < N; i++) { const c = COL[i % 4]; this.pods.push(bank.instance('wheelPod' + (i % 4), (g) => { g.box(0, -1.5, 0, 0.95, 0.5, 0.85, c); g.box(0, -0.15, 0, 1.05, 0.09, 0.95, c); for (const x of [-0.85, 0.85]) for (const z of [-0.75, 0.75]) g.box(x, -0.6, z, 0.05, 0.5, 0.05, [70, 72, 84]); })); }
  }
  /** Where a cabin hangs at a time. */
  pod(t: number, i: number) { const b = t * 0.11 + (i / N) * 6.2832; return { x: X + Math.cos(b) * R, y: Y + H + Math.sin(b) * R, z: Z }; }
  update(t: number, far: boolean) { const a = t * 0.11; for (const m of [this.rim, ...this.pods]) if (m.isEnabled() === far) m.setEnabled(!far); if (far) return; this.rim.rotation.z = a; this.pods.forEach((p, i) => { const b = a + (i / N) * 6.2832; p.position.set(X + Math.cos(b) * R, Y + H + Math.sin(b) * R, Z); }); }
}
