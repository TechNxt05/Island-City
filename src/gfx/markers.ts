import { Color3, DynamicTexture, Mesh, StandardMaterial, VertexData, Vector3, type Scene } from './babylon';
import type { V3 } from '../core/math';
/** Glowing beacons on the ground and rings in the sky, reused every frame. */
export class Markers {
  private pool: { beam: Mesh; ring: Mesh; mat: StandardMaterial }[] = []; private used = 0; private t = 0;
  constructor(private scene: Scene) {}
  private make() {
    const s = this.scene, beam = new Mesh('beam', s), v = new VertexData(), P: number[] = [], U: number[] = [], I: number[] = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * 6.2832; P.push(Math.cos(a), 0, Math.sin(a), Math.cos(a), 1, Math.sin(a)); U.push(i / 24, 0, i / 24, 1); if (i < 24) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } v.positions = P; v.uvs = U; v.indices = I; v.applyToMesh(beam);
    const ring = new Mesh('ring', s), w = new VertexData(), p: number[] = [], q: number[] = []; for (let i = 0; i <= 36; i++) for (let j = 0; j <= 6; j++) { const a = (i / 36) * 6.2832, b = (j / 6) * 6.2832, r = 1 + Math.cos(b) * 0.035; p.push(Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * 0.035); if (i < 36 && j < 6) { const k = i * 7 + j; q.push(k, k + 7, k + 1, k + 1, k + 7, k + 8); } } w.positions = p; w.indices = q; w.applyToMesh(ring);
    const tex = new DynamicTexture('beamT', { width: 4, height: 64 }, s, false), c = tex.getContext(), g = c.createLinearGradient(0, 64, 0, 0); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.25, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g as unknown as string; c.fillRect(0, 0, 4, 64); tex.update(); tex.hasAlpha = true;
    const mat = new StandardMaterial('beam', s); mat.opacityTexture = tex; mat.disableLighting = true; mat.backFaceCulling = false; mat.disableDepthWrite = true; const rm = new StandardMaterial('ring', s); rm.disableLighting = true; rm.backFaceCulling = false; beam.material = mat; ring.material = rm; for (const m of [beam, ring]) { m.isPickable = false; m.applyFog = false; } const e = { beam, ring, mat }; this.pool.push(e); return e;
  }
  begin(dt: number) { this.used = 0; this.t += dt; }
  beam(p: V3, r: number, color: string, h = 5) { const e = this.pool[this.used++] ?? this.make(); e.ring.setEnabled(false); e.beam.setEnabled(true); e.beam.position.set(p.x, p.y, p.z); const k = r * (1 + Math.sin(this.t * 3) * 0.04); e.beam.scaling.set(k, h, k); e.mat.emissiveColor = Color3.FromHexString(color); }
  ring(p: V3, r: number, color: string, toward: V3) { const e = this.pool[this.used++] ?? this.make(); e.beam.setEnabled(false); e.ring.setEnabled(true); e.ring.position.set(p.x, p.y, p.z); e.ring.scaling.setAll(r); (e.ring.material as StandardMaterial).emissiveColor = Color3.FromHexString(color); e.ring.lookAt(new Vector3(toward.x, toward.y, toward.z)); }
  end() { for (let i = this.used; i < this.pool.length; i++) { this.pool[i].beam.setEnabled(false); this.pool[i].ring.setEnabled(false); } }
}
