import { VertexBuffer, type Mesh, type Scene } from '../gfx/babylon';
import type { Mats } from '../gfx/materials';
import { LEAF, LeafGeo } from '../gfx/leaves';
import { clump } from './flora';
import { brookAt } from './layout';
import { sandy } from './ground';
import { heightAt, slopeAt, surfaceAt } from './terrain';
import { grassAt } from '../lands/lands';
import { fbm, noise, rng } from '../core/math';

const CELL = 5, K = 11, EACH = 34, CARDS = 2;
/** A carpet of grass around the camera. Squares are reused as you move, so only the new edge is ever written. */
export class Grass {
  private geo = new LeafGeo(K * K * EACH * CARDS); private mesh: Mesh; private at = new Int32Array(K * K * 2).fill(1e6);
  constructor(scene: Scene, mats: Mats, private open: (x: number, z: number) => boolean) { this.geo.n = K * K * EACH * CARDS; const uv = this.geo.uv; uv.fill(0); this.uvs = new Float32Array(this.geo.n * 8); this.mesh = this.geo.mesh('grass', scene, mats.grass, true); this.mesh.alwaysSelectAsActiveMesh = true; this.mesh.receiveShadows = true; this.mesh.setEnabled(false); this.uvb = new VertexBuffer(scene.getEngine(), this.uvs, VertexBuffer.UVKind, true, false, 2); this.mesh.setVerticesBuffer(this.uvb); }
  private uvs: Float32Array; private uvb: VertexBuffer;
  update(eye: { x: number; y: number; z: number }) {
    const on = eye.y - heightAt(eye.x, eye.z) < 26 && heightAt(eye.x, eye.z) > 1; if (this.mesh.isEnabled() !== on) this.mesh.setEnabled(on); if (!on) return; const cx = Math.floor(eye.x / CELL), cz = Math.floor(eye.z / CELL), h = K >> 1; let budget = 26, dirty = false;
    for (let a = -h; a <= h && budget > 0; a++) for (let b = -h; b <= h && budget > 0; b++) { const i = cx + a, j = cz + b, s = (((i % K) + K) % K) * K + (((j % K) + K) % K); if (this.at[s * 2] === i && this.at[s * 2 + 1] === j) continue; this.at[s * 2] = i; this.at[s * 2 + 1] = j; this.fill(s, i, j); budget--; dirty = true; }
    if (dirty) { this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.geo.pos); this.mesh.getVertexBuffer(VertexBuffer.NormalKind)!.update(this.geo.nor as unknown as number[]); this.mesh.getVertexBuffer(VertexBuffer.ColorKind)!.update(this.geo.col as unknown as number[]); this.uvb.update(this.uvs); }
  }
  private fill(s: number, i: number, j: number) {
    const r = rng(Math.abs(i * 7349 + j * 9151) + 3), g = this.geo, first = s * EACH * CARDS, end = first + EACH * CARDS, all = g.n; g.n = first; const x0 = i * CELL, z0 = j * CELL, mx = x0 + CELL / 2, mz = z0 + CELL / 2, field = fbm(mx / 40 + 9, mz / 40, 2), steep = slopeAt(mx, mz) > 0.62, alp = Math.hypot(mx - 325, mz + 680) < 150, land = Math.abs(mx) > 1030 || Math.abs(mz) > 1030; let kind: { cell: number; h: number } | null = null;
    for (let q = 0; q < EACH && !steep; q++) { const x = x0 + r() * CELL, z = z0 + r() * CELL, y = heightAt(x, z); if (y < 4.4 || y > 62 || surfaceAt(x, z) || (land && !(kind = grassAt(x, z, r))) || !this.open(x, z) || (alp && (brookAt(x, z)?.d ?? 99) < 4.6)) continue; if (z > 690 && !land && sandy(x, z, y)) continue; const meadow = field > 0.55, big = noise(x / 6, z / 6), k = r(); if (!alp && !kind && k > 0.35 + field * 0.8 + big * 0.3) continue; const drift = alp ? noise(x / 9 + 30, z / 9) : 0, c = alp && r() < 0.16 + drift * 0.45 ? [LEAF.yellow, LEAF.red, LEAF.purple][Math.floor(noise(x / 14 + 5, z / 14) * 2.99)] : meadow && k < 0.035 ? (big > 0.5 ? LEAF.yellow : LEAF.purple) : meadow && k > 0.45 ? LEAF.tall : LEAF.tuft; if (kind) clump(g, x, y, z, 0.3 + kind.h * 0.5, kind.h * (0.7 + r() * 0.5), kind.cell, r, CARDS); else clump(g, x, y, z, 0.36 + r() * 0.24, (c === LEAF.tall ? 0.5 : 0.2) + r() * 0.2 + big * 0.12, c, r, CARDS); }
    g.pos.fill(-900, g.n * 12, end * 12); for (let v = first * 8; v < end * 8; v++) this.uvs[v] = g.uv[v] / (v & 1 ? 512 : 256); g.n = all;
  }
}
