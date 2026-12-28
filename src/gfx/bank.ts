import { Geo, type RGB } from './geo';
import { part, partKeys } from './models';
import { Color4, InstancedMesh, type Mesh, type Scene } from './babylon';
import type { Mats } from './materials';
import type { Casters } from './casters';

/** Source meshes for anything drawn many times. Copies are hardware instances: one draw call per model. */
export class Bank {
  private src = new Map<string, Mesh>();
  shadow: Casters | null = null;
  constructor(private scene: Scene, private mats: Mats) {}
  source(key: string, build: (g: Geo) => void): Mesh {
    let m = this.src.get(key);
    if (!m) { const g = new Geo(); build(g); m = g.mesh('bank:' + key, this.scene, this.mats.paint); m.isVisible = false; m.receiveShadows = true; m.alwaysSelectAsActiveMesh = false; m.registerInstancedBuffer('tone', 4); m.instancedBuffers.tone = new Color4(0, 0, 0, 0); this.src.set(key, m); }
    return m;
  }
  /** Sets the body colour of one copy. */
  tone(m: InstancedMesh, c?: RGB) { m.instancedBuffers.tone = c ? new Color4(c[0] / 255, c[1] / 255, c[2] / 255, 1) : new Color4(0, 0, 0, 0); return m; }
  instance(key: string, build: (g: Geo) => void): InstancedMesh { const i = this.source(key, build).createInstance(key); i.isPickable = false; this.tone(i); this.shadow?.addShadowCaster(i, false); return i; }
  model(name: string, scale: [number, number, number], paint?: RGB, burnt = false) {
    return this.tone(this.instance(`${name}|${scale}|${burnt}`, (g) => g.part(part(name), { x: 0, y: 0, z: 0, s: scale }, undefined, burnt ? [52, 48, 46] : undefined)), burnt ? undefined : paint);
  }
  wheels(name: string) { return partKeys(name).filter((k) => k.startsWith('wheel')); }
  release(m: InstancedMesh) { this.shadow?.removeShadowCaster(m, false); m.dispose(); }
}
