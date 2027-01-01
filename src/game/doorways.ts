import { CLINIC_PLACES } from '../world/clinicPlan';
import type { Game } from './game';
import type { Geo, RGB } from '../gfx/geo';
import { GLOW } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import { TransformNode, type InstancedMesh } from '../gfx/babylon';
import { ALL_PLACES } from '../world/layout';
import { FRONT } from '../world/parade';
import { SHOP_ROOMS as SHOPS } from '../world/shopRooms';
import { nearestDoor } from '../world/doorsteps';
import { clamp, dist2, smooth, type V3 } from '../core/math';

/** A door in a wall. `yaw` looks out of the building. */
export interface Doorway { id: string; x: number; y: number; z: number; yaw: number; kind: 'glass' | 'wood' }
interface Live { w: Doorway; k: number; to: number; node: TransformNode; still: InstancedMesh[]; left: InstancedMesh; right: InstancedMesh | null }
/** Places in the town with a pair of glass doors of their own. */
const GLASS = ['hospital', 'diner', 'clothes', 'bank', 'jewel', 'store1', 'store2', 'store3', 'club', 'casino', 'bar', 'hotel', 'office', 'mall', 'gym', ...CLINIC_PLACES.map((p) => p.id), ...Object.keys(SHOPS)];
const WARM: RGB = [255, 222, 170], STEEL: RGB = [52, 56, 62];
/** Frame and a glimpse of the lit hall behind. The wall is at z = 0 and the street towards +z. */
function surround(g: Geo, hx: number, h: number, col: RGB) {
  g.surf = SURF.smooth; for (const s of [-1, 1]) g.box(s * (hx + 0.09), h / 2, 0.1, 0.09, h / 2 + 0.09, 0.14, col); g.box(0, h + 0.09, 0.1, hx + 0.18, 0.09, 0.14, col); g.surf = SURF.rubber; g.box(0, 0.012, 0.55, hx * 0.92, 0.014, 0.42, [46, 48, 52]); g.surf = 0;
  const N = 6; for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, t = 0.5 + a * 0.5, c: RGB = [WARM[0] * t, WARM[1] * t * 0.94, WARM[2] * t * 0.86]; g.quad({ x: -hx, y: a * h, z: 0.05 }, { x: hx, y: a * h, z: 0.05 }, { x: hx, y: b * h, z: 0.05 }, { x: -hx, y: b * h, z: 0.05 }, [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55]); } g.box(0, h - 0.18, 0.06, hx * 0.5, 0.03, 0.02, WARM, { flag: GLOW });
}
function glassLeaf(g: Geo, w: number, h: number, s: number) { g.surf = SURF.smooth; for (const q of [-1, 1]) g.box(q * (w / 2 - 0.035), h / 2, 0, 0.035, h / 2, 0.022, STEEL); for (const y of [0.05, h - 0.05]) g.box(0, y, 0, w / 2, 0.05, 0.022, STEEL); g.surf = SURF.glass; g.box(0, h / 2, 0, w / 2 - 0.06, h / 2 - 0.09, 0.008, [128, 168, 184]); g.surf = SURF.chrome; g.cyl(-s * (w / 2 - 0.13), h * 0.3, 0.06, 0.016, 0.016, h * 0.32, [206, 210, 216], { seg: 8 }); g.surf = 0; }
function woodLeaf(g: Geo, w: number, h: number) { const c: RGB = [112, 72, 46], d: RGB = [88, 56, 36]; g.surf = SURF.planks; g.box(0, h / 2, 0, w / 2, h / 2, 0.028, c); g.surf = 0; for (const y of [h * 0.27, h * 0.73]) g.box(0, y, 0.03, w * 0.32, h * 0.17, 0.008, d); g.surf = SURF.chrome; g.cyl(w / 2 - 0.1, h * 0.46, 0.06, 0.03, 0.03, 0.05, [214, 184, 110], { seg: 10 }); g.surf = 0; }

/** Finds the doors of buildings and moves them. Shops in town always show theirs; other houses keep the door they were built with until it opens. */
export class Doorways {
  private live = new Map<string, Live>(); private known = new Map<string, Doorway | null>(); private t = 0;
  constructor(private g: Game) {}
  /** The wall behind a doorstep. */
  private find(id: string, x: number, z: number, yaw: number, kind: Doorway['kind'], y = this.g.groundAt(x, z), sure = true): Doorway | null {
    let w = this.known.get(id); if (w !== undefined) return w; const cast = (a: number) => this.g.phys.ray({ x, y: y + 1.3, z }, { x: -Math.sin(a), y: 0, z: -Math.cos(a) }, 8); let t = cast(yaw); /* markers of shops look at their door, others away from it */ if (!sure) { const b = cast(yaw + Math.PI); if (b != null && (t == null || b < t)) { t = b; yaw += Math.PI; } } if (t == null) return null; /* the hospital has panels that stand out from its wall */ if (id === 'hospital' || id === 'police') t -= 0.3; const nx = Math.sin(yaw), nz = Math.cos(yaw); w = { id, x: x - nx * t, z: z - nz * t, y: 0, yaw, kind }; w.y = Math.max(y, this.g.groundY({ x: w.x + nx * 0.4, y: y + 0.4, z: w.z + nz * 0.4 })); this.known.set(id, w); return w;
  }
  near(p: V3): Doorway | null {
    const c = nearestDoor(p.x, p.z, 2.6); if (c) return this.find('step' + c.x.toFixed(0) + c.z.toFixed(0), c.x, c.z, c.yaw, 'wood', c.y); const f = FRONT.find((q) => dist2(q.x, q.z, p.x, p.z) < 3); if (f) return this.find(f.id, f.x, f.z, f.yaw, 'glass');
    const q = ALL_PLACES.map((a) => ({ a, d: dist2(a.x, a.z, p.x, p.z) })).filter((a) => a.d < 4.5).sort((a, b) => a.d - b.d)[0]?.a; return q ? (GLASS.includes(q.id) ? this.find(q.id, q.x, q.z, q.yaw + Math.PI, 'glass') : this.find(q.id, q.x, q.z, q.yaw, 'wood', undefined, false)) : null;
  }
  private show(w: Doorway): Live {
    let l = this.live.get(w.id); if (l) return l; const b = this.g.bank, glass = w.kind === 'glass', hx = glass ? 1.12 : 0.52, h = glass ? 2.45 : 2.12, node = new TransformNode('doorway', this.g.scene); node.position.set(w.x, w.y, w.z); node.rotation.y = w.yaw; const put = (m: InstancedMesh) => { m.parent = node; return m; };
    const still = [put(b.instance('doorway-' + w.kind, (g) => surround(g, hx, h, glass ? [70, 76, 84] : [232, 226, 212])))], left = put(glass ? b.instance('leaf-l', (g) => glassLeaf(g, hx, h, -1)) : b.instance('leaf-w', (g) => woodLeaf(g, hx * 2, h))), right = glass ? put(b.instance('leaf-r', (g) => glassLeaf(g, hx, h, 1))) : null; l = { w, k: 0, to: 0, node, still, left, right }; this.live.set(w.id, l); this.pose(l); return l;
  }
  private pose(l: Live) { const k = smooth(0, 1, l.k); if (l.right) { l.left.position.set(-0.56 - k * 1.04, 0, 0.2); l.right.position.set(0.56 + k * 1.04, 0, 0.2); } else { const a = -k * 1.5; l.left.position.set(-0.52 + Math.cos(a) * 0.52, 0, 0.12 - Math.sin(a) * 0.52); l.left.rotation.y = a; } }
  private hide(l: Live) { for (const m of [...l.still, l.left, ...(l.right ? [l.right] : [])]) this.g.bank.release(m); l.node.dispose(); this.live.delete(l.w.id); }
  open(w: Doorway, now = false) { const l = this.show(w); l.to = 1; if (now) l.k = 1; this.g.audio.click(); }
  shut(w: Doorway) { const l = this.live.get(w.id); if (l) l.to = 0; }
  ready(w: Doorway) { return (this.live.get(w.id)?.k ?? 1) > 0.7; }
  update(dt: number) {
    const g = this.g, f = g.focus; if ((this.t -= dt) <= 0 && !g.inside) { this.t = 0.6; for (const id of GLASS) { const p = ALL_PLACES.find((q) => q.id === id)!, d = dist2(p.x, p.z, f.x, f.z), on = this.live.has(id); if (!on && d < 70) { const w = this.find(id, p.x, p.z, p.yaw + Math.PI, 'glass'); if (w) this.show(w); } else if (on && d > 90) this.hide(this.live.get(id)!); } }
    /* people walk in and out of shops: the doors slide for whoever comes near */ for (const l of [...this.live.values()]) { const at = l.to || (l.right && !g.inside && !g.player.vehicle && dist2(l.w.x, l.w.z, g.player.pos.x, g.player.pos.z) < 1.9) ? 1 : 0; if (l.k !== at) { l.k = clamp(l.k + Math.sign(at - l.k) * dt * 2.6, 0, 1); this.pose(l); if (!l.k && !l.right) g.audio.shut(); } else if (!l.k && !at && !GLASS.includes(l.w.id)) this.hide(l); }
  }
}
