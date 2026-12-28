import type { AbstractMesh, ShadowGenerator } from './babylon';
import type { V3 } from '../core/math';

/** Decides what is drawn into the shadow map. Only things that can cast into the lit area are worth drawing twice. */
export class Casters {
  private moving = new Set<AbstractMesh>(); fixed: AbstractMesh[] = [];
  constructor(private gen: ShadowGenerator, private reach: number) {}
  addShadowCaster(m: AbstractMesh, _children?: boolean) { this.moving.add(m); }
  removeShadowCaster(m: AbstractMesh, _children?: boolean) { this.moving.delete(m); const l = this.gen.getShadowMap()!.renderList!, i = l.indexOf(m); if (i >= 0) l.splice(i, 1); }
  /** sun points from the ground towards the sun. Low sun means tall things further away still matter. */
  refresh(t: V3, sun: V3) {
    const map = this.gen.getShadowMap()!, list = (map.renderList ??= []), r = this.reach, slant = Math.min(70, 26 / Math.max(0.2, sun.y)), ox = Math.max(0, sun.x) * slant, nx = Math.max(0, -sun.x) * slant, oz = Math.max(0, sun.z) * slant, nz = Math.max(0, -sun.z) * slant; list.length = 0;
    for (const m of this.fixed) { if (!m.isEnabled()) continue; const b = m.getBoundingInfo().boundingBox, a = b.minimumWorld, c = b.maximumWorld; if (a.x < t.x + r + ox && c.x > t.x - r - nx && a.z < t.z + r + oz && c.z > t.z - r - nz) list.push(m); }
    for (const m of this.moving) { if (!m.isEnabled()) continue; const p = m.absolutePosition; if (Math.abs(p.x - t.x) < r + 12 && Math.abs(p.z - t.z) < r + 12) list.push(m); }
  }
}
