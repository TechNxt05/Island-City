import { Geo, type RGB } from './geo';
import { part, partKeys } from './models';
import { Color4, Vector4, InstancedMesh, type Mesh, type Scene } from './babylon';
import type { Mats } from './materials';
import type { Casters } from './casters';

/** Source meshes for anything drawn many times. Copies are hardware instances: one draw call per model. */
export class Bank {
  private src = new Map<string, Mesh>();
  shadow: Casters | null = null;
  constructor(private scene: Scene, private mats: Mats) {}
  source(key: string, build: (g: Geo) => void, clear = false): Mesh {
    let m = this.src.get(key);
    if (!m) { const g = new Geo(); build(g); m = g.mesh('bank:' + key, this.scene, clear ? this.mats.glass : this.mats.paint); m.isVisible = false; m.receiveShadows = !clear; m.alwaysSelectAsActiveMesh = false; m.registerInstancedBuffer('tone', 4); m.instancedBuffers.tone = new Color4(0, 0, 0, 0); m.registerInstancedBuffer('wear', 4); m.instancedBuffers.wear = new Vector4(0, 0, 0, 0); this.src.set(key, m); }
    return m;
  }
  /** Sets the body colour of one copy. */
  tone(m: InstancedMesh, c?: RGB) { m.instancedBuffers.wear = new Vector4(0, 0, 0, 0); m.instancedBuffers.tone = c ? new Color4(c[0] / 255, c[1] / 255, c[2] / 255, 1) : new Color4(0, 0, 0, 0); return m; }
  instance(key: string, build: (g: Geo) => void): InstancedMesh { const i = this.source(key, build).createInstance(key); i.isPickable = false; this.tone(i); this.shadow?.addShadowCaster(i, false); return i; }
  has(key: string) { return this.src.has(key); }
  /** A see-through copy, which casts no shadow. */
  sheer(key: string, build: (g: Geo) => void): InstancedMesh { const i = this.source(key, build, true).createInstance(key); i.isPickable = false; return this.tone(i); }
  model(name: string, scale: [number, number, number], paint?: RGB, burnt = false) {
    return this.tone(this.instance(`${name}|${scale}|${burnt}`, (g) => g.part(part(name), { x: 0, y: 0, z: 0, s: scale }, undefined, burnt ? [52, 48, 46] : undefined)), burnt ? undefined : paint);
  }
  /** One piece of a detailed vehicle. Glass is see-through and casts no shadow. */
  piece(name: string, key: string, paint?: RGB, burnt = false) {
    const clear = key === 'glass', i = this.source(`${name}#${key}|${burnt}`, (g) => g.part(part(name, key), { x: 0, y: 0, z: 0 }, undefined, burnt ? [62, 57, 54] : undefined), clear).createInstance(key); i.isPickable = false; this.tone(i, burnt ? undefined : paint); if (!clear) this.shadow?.addShadowCaster(i, false); return i;
  }
  /** Soft dark patch under a vehicle, w by l metres. */
  shade(w: number, l: number) {
    const m = this.source(`shade|${w.toFixed(1)}|${l.toFixed(1)}`, (g) => {
      const N = 8, pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const u = (i / N) * 2 - 1, v = (j / N) * 2 - 1, e = (q: number, k: number) => Math.min(1, (1 - Math.abs(q)) * k), a = e(u, 2.6) * e(v, 5); pos.push(u * (w / 2 + 0.28), 0, v * (l / 2 + 0.28)); nor.push(0, 127, 0); col.push(a * a * (3 - 2 * a) * 175, 0, 0, 240); }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } g.part({ pos: new Float32Array(pos), nor: new Int8Array(nor), col: new Uint8Array(col), idx: new Uint16Array(idx), min: [0, 0, 0], max: [1, 1, 1], pivot: [0, 0, 0] }, { x: 0, y: 0, z: 0 });
    }, true).createInstance('shade'); m.isPickable = false; return this.tone(m);
  }
  /** Faint blurred circle of a fast rotor or propeller. */
  disc(r: number, axis: 'x' | 'y' | 'z') {
    const m = this.source(`disc|${r}|${axis}`, (g) => {
      const N = 40, R = [0.1, 0.3, 0.92, 1], A = [10, 44, 58, 0], pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = []; for (let j = 0; j < 4; j++) for (let i = 0; i < N; i++) { const a = (i / N) * 6.28318, u = Math.cos(a) * R[j] * r, v = Math.sin(a) * R[j] * r; pos.push(...(axis === 'y' ? [u, 0, v] : axis === 'x' ? [0, u, v] : [u, v, 0])); nor.push(...(axis === 'y' ? [0, 127, 0] : axis === 'x' ? [127, 0, 0] : [0, 0, 127])); col.push(A[j], 0, 0, 240); }
      for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + ((i + 1) % N), c = a + N, d = b + N; idx.push(a, b, c, b, d, c, a, c, b, b, c, d); } g.part({ pos: new Float32Array(pos), nor: new Int8Array(nor), col: new Uint8Array(col), idx: new Uint16Array(idx), min: [0, 0, 0], max: [1, 1, 1], pivot: [0, 0, 0] }, { x: 0, y: 0, z: 0 });
    }, true).createInstance('disc'); m.isPickable = false; return this.tone(m);
  }
  wheels(name: string) { return partKeys(name).filter((k) => k.startsWith('wheel')); }
  release(m: InstancedMesh) { this.shadow?.removeShadowCaster(m, false); m.dispose(); }
}
