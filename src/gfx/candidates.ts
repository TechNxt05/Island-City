import type { AbstractMesh, Scene } from './babylon';

/** Gives the renderer a short list of things that could be visible, instead of every mesh in the world. */
export class Candidates {
  private list = { data: [] as AbstractMesh[], length: 0 }; dirty = true;
  /** cells: map pieces that are switched on and off by distance. Set dirty after switching one. */
  constructor(scene: Scene, cells: Set<AbstractMesh>) {
    const mark = () => { this.dirty = true; }; scene.onNewMeshAddedObservable.add(mark); scene.onMeshRemovedObservable.add(mark);
    scene.getActiveMeshCandidates = () => {
      if (this.dirty) { this.dirty = false; const d = this.list.data; d.length = 0; for (const m of scene.meshes) if (!m.isBlocked && !m.name.startsWith('bank:') && m.name !== '__root__' && (!cells.has(m) || m.isEnabled())) d.push(m); this.list.length = d.length; }
      return this.list;
    };
  }
}
