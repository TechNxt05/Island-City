import { Color3, Mesh, StandardMaterial, VertexData } from '../gfx/babylon';
import { Geo } from '../gfx/geo';
import { panes } from '../world/links';
import { inTube, SPANS, TUBE, type Span } from '../world/crossings';
import { landAt } from '../sea/course';
import { Herd, type Creature } from '../world/swim';
import { clamp, type V3 } from '../core/math';
import type { Game } from './game';

const R = Math.random, TAU = Math.PI * 2;
interface Fish { k: number; kind: Creature; /** Where along the glass, how far out from its middle, and at which angle round it. */ s: number; r: number; a: number; v: number; ph: number; size: number; tint: number; drift: number }
/** The glass of the sea road, and the animals that gather round it, drawn to the lights. They keep outside the glass and off the bed. */
export class Undersea {
  private glass: Mesh[] = []; private herd: Partial<Record<Creature, Herd>> = {}; private fish: Fish[] = []; private near: Span | null = null; private t = 0; private look = 0; private was = false; private told = false;
  constructor(private g: Game) {
    const m = new StandardMaterial('seaglass', g.scene); m.diffuseColor = new Color3(0.55, 0.8, 0.86); m.specularColor = new Color3(0.5, 0.6, 0.62); m.specularPower = 90; m.emissiveColor = new Color3(0.03, 0.07, 0.08); m.alpha = 0.13; m.backFaceCulling = false;
    for (const q of SPANS) if (q.c.kind === 'glass') { const b = new Geo(); panes(b, q); const d = new VertexData(), e = new Mesh(q.c.id, g.scene); const n: number[] = []; d.positions = b.pos.slice(0, b.n * 3); d.indices = b.idx.slice(0, b.t); VertexData.ComputeNormals(d.positions, d.indices, n); d.normals = n; d.applyToMesh(e); e.material = m; e.isPickable = false; e.freezeWorldMatrix(); this.glass.push(e); }
  }
  /** Somebody under the sea and dry. */
  get inside() { const p = this.g.player.pos; return inTube(p.x, p.y + 1, p.z); }
  private stock(q: Span) {
    const add = (kind: Creature, n: number, f: (i: number) => Partial<Fish>) => { this.herd[kind] ??= new Herd(this.g.scene, kind, n); for (let i = 0; i < n; i++) this.fish.push({ k: i, kind, s: 60 + R() * (q.L - 120), r: 9 + R() * 12, a: R() * TAU, v: (R() < 0.5 ? -1 : 1) * (0.5 + R()), ph: R() * TAU, size: 1, tint: 0, drift: R() * TAU, ...f(i) }); };
    /* whole shoals keep one course */ const shoal = (kind: Creature, n: number, of: number, size: number) => { const lead: Partial<Fish>[] = Array.from({ length: Math.ceil(n / of) }, (_, i) => ({ s: 70 + R() * (q.L - 140), r: 9.5 + R() * 6, a: (i % 2 ? 0.1 : 2.2) + R() * 0.9, v: (i % 2 ? 1 : -1) * (0.9 + R() * 0.7), tint: [0.1, 0.4, 0.6, 0.9][i % 4] })); add(kind, n, (i) => { const l = lead[(i / of) | 0]; return { s: l.s! + (R() - 0.5) * 9, r: l.r! + (R() - 0.5) * 3, a: l.a! + (R() - 0.5) * 0.32, v: l.v!, tint: l.tint!, size: size * (0.8 + R() * 0.5) }; }); };
    shoal('silver', 140, 28, 1.2); shoal('reef', 130, 22, 1.25); add('angel', 18, () => ({ size: 1.4, r: 8 + R() * 5, v: (R() - 0.5) * 1.2 })); add('turtle', 7, () => ({ size: 1.25, r: 8.5 + R() * 5, a: 0.3 + R() * 2.5, v: (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.5) })); add('ray', 6, () => ({ size: 1.2, r: 9.5 + R() * 5, a: 0.5 + R() * 2.1, v: (R() < 0.5 ? -1 : 1) * (1.2 + R()) })); add('jelly', 34, () => ({ size: 1 + R() * 1.1, r: 8 + R() * 12, v: 0.1 * (R() - 0.5), tint: R() }));
  }
  update(dt: number, e: V3) {
    const g = this.g; this.t += dt; this.look -= dt; if (this.look <= 0) { this.look = 0.5; const q = g.started && !g.inside ? SPANS.find((s) => { if (s.c.kind !== 'glass') return false; const p = s.into(e.x, e.z); return p.s > -160 && p.s < s.L + 160 && Math.abs(p.o) < 150; }) ?? null : null; if (q !== this.near) { this.near = q; if (q && !this.fish.length) this.stock(q); if (!q) for (const h of Object.values(this.herd)) h.hide(); } for (const m of this.glass) m.setEnabled(Math.abs(e.y) < 260 && Math.hypot(e.x - m.getBoundingInfo().boundingSphere.centerWorld.x, e.z - m.getBoundingInfo().boundingSphere.centerWorld.z) < 900); }
    const q = this.near; if (!q) return; for (const h of Object.values(this.herd)) h.n = 0; const calm = Math.min(dt, 0.1), body = g.player.pos, along = q.into(e.x, e.z).s;
    for (const f of this.fish) {
      f.ph += calm * (f.kind === 'turtle' || f.kind === 'ray' ? 1.6 : f.kind === 'jelly' ? 1.4 : 6); f.s += f.v * calm; /* always a crowd round whoever passes: what falls behind turns up ahead */ f.s = along + ((((f.s - along + 70) % 140) + 140) % 140) - 70; if (f.s < 66 || f.s > q.L - 110) continue;
      const sway = f.kind === 'jelly' ? Math.sin(this.t * 0.25 + f.drift) * 2 : Math.sin(this.t * 0.3 + f.drift) * 0.5, a = f.a + Math.sin(this.t * 0.11 + f.drift) * 0.25, r = Math.max(f.kind === 'ray' || f.kind === 'turtle' ? TUBE.r + 2.3 : TUBE.r + 1.3, f.r), c = q.at(f.s, Math.cos(a) * r), y0 = c.y + TUBE.mid + Math.sin(a) * r + sway * 0.4, bed = landAt(c.x, c.z) + 1.3, y = clamp(y0, bed, -1.4), o = Math.cos(a) * r, h = y - c.y - TUBE.mid; if (Math.hypot(o, h) < TUBE.r + 0.9 || bed > -1.6) continue; if (Math.hypot(c.x - e.x, c.z - e.z) > 110) continue;
      const head = q.yaw + (f.v < 0 ? Math.PI : 0) + Math.sin(this.t * 0.4 + f.drift) * 0.14; this.herd[f.kind]!.put(c.x, y, c.z, f.kind === 'jelly' ? f.drift : head, f.kind === 'jelly' ? 0 : Math.sin(this.t * 0.3 + f.drift) * 0.12, f.kind === 'ray' || f.kind === 'turtle' ? Math.sin(this.t * 0.35 + f.drift) * 0.25 : 0, f.size, f.ph, 0.8, f.tint);
    }
    const light = Math.max(0.5, g.water.glow); for (const h of Object.values(this.herd)) h.draw(e, this.t, light);
    if (this.inside && body.y < -8 && !this.told) { this.told = true; g.toast('Glasswater Tunnel: sixteen metres under the sea', 'info'); }
  }
  /** Lamplight for the picture inside the glass. */
  sky(e: V3) { const on = inTube(e.x, e.y, e.z, 1.5) && e.y < 1; if (on) this.g.sky.hall = Math.max(this.g.sky.hall, 0.75); else if (this.was) this.g.sky.hall = 0; this.was = on; }
}
