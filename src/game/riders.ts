import type { Game } from './game';
import type { Vehicle } from '../entities/vehicle';
import type { Character } from '../entities/character';
import type { InstancedMesh, TransformNode } from '../gfx/babylon';
import type { RGB } from '../gfx/geo';
import { dist2, pick } from '../core/math';
import { fullHelmet } from './sportGear';

const COLOURS: RGB[] = [[236, 236, 230], [34, 36, 42], [196, 44, 40], [38, 92, 176], [232, 170, 44], [70, 140, 92]];
interface Rider { c: Character; helm: InstancedMesh }
/** The people on motorbikes: they sit on every bike that somebody else rides, wear a helmet, and come off when it goes wrong. */
export class Riders {
  private on = new Map<Vehicle, Rider>(); private pool: Character[] = []; private heads = new WeakMap<Character, TransformNode>();
  constructor(private g: Game) {}
  /** How hard a knock throws a rider off, in metres per second lost at once. */ static readonly THROW = 5.5;
  has(v: Vehicle) { return this.on.has(v); }
  update(dt: number) {
    const g = this.g, e = g.camera.eye; for (const v of [...this.on.keys()]) if (!this.wanted(v) || dist2(v.pos.x, v.pos.z, e.x, e.z) > 150) this.drop(v);
    if (!g.cast.arrived) return; const most = Math.max(4, Math.round(g.preset.traffic * 0.6));
    for (const v of g.fleet.list) { if (!this.wanted(v)) continue; const d = dist2(v.pos.x, v.pos.z, e.x, e.z); let r = this.on.get(v); if (!r) { if (d > 130 || (this.on.size >= most && v.driver !== 'racer')) continue; r = this.mount(v); } r.c.lazy = d < 25 ? 1 : !g.inView(v.pos.x, v.pos.z) ? 8 : d < 60 ? 3 : 6; r.c.update(dt); }
  }
  private wanted(v: Vehicle) { return v.def.cls === 'bike' && !v.dead && !!v.ride && (v.driver === 'traffic' || v.driver === 'racer' || v.driver === 'police'); }
  private mount(v: Vehicle): Rider {
    const g = this.g, c = this.pool.pop() ?? g.cast.make(pick(Math.random, g.cast.crowd.filter((q) => !/Elder|Suit|Dress/.test(q))) ?? 'male-b', false, 1 + (v.id % 4)); let head = this.heads.get(c); if (!head) this.heads.set(c, (head = c.grip('Head')));
    const k = v.id % COLOURS.length, helm = g.bank.instance('helm-' + k, (q) => fullHelmet(q, COLOURS[k])); helm.parent = head; c.setVisible(true); c.upper(''); c.root.parent = v.anchor; c.riding = v.ride; c.place(0, 0, 0, 0); c.play('drive'); const r = { c, helm }; this.on.set(v, r); return r;
  }
  /** Frees the seat and hands the person over, no longer tied to the bike. */
  private free(v: Vehicle): Character | null { const r = this.on.get(v); if (!r) return null; this.on.delete(v); this.g.bank.release(r.helm); r.c.root.parent = null; r.c.riding = null; return r.c; }
  /** The rider leaves the game together with the bike. */
  drop(v: Vehicle) { const c = this.free(v); if (!c) return; c.setVisible(false); if (this.pool.length < 6) this.pool.push(c); else c.dispose(); }
  /** Somebody is pulled off, or thrown off by a crash. They tumble, get up and walk away. */
  fall(v: Vehicle, thrown: boolean) {
    const c = this.free(v); if (!c) return false; const g = this.g, s = v.phys.body.linvel(), side = v.yaw + (thrown ? 0 : -Math.PI / 2), k = thrown ? 0.7 : 0, p = g.peds.join(c, thrown ? { x: v.pos.x, y: v.pos.y + 0.4, z: v.pos.z } : v.door(-1), v.yaw); p.hp = 60; g.peds.hit(p, thrown ? 18 : 2, s.x * k + Math.sin(side) * 1.6, 3.2, s.z * k + Math.cos(side) * 1.6); g.audio.thud(p, 7); return true;
  }
  clear() { for (const v of [...this.on.keys()]) this.drop(v); }
}
