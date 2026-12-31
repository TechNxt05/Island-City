import type { Game } from '../game/game';
import type { InstancedMesh, Mesh } from '../gfx/babylon';
import { Geo } from '../gfx/geo';
import { SURF } from '../gfx/surface';
import { clamp, damp, type V3 } from '../core/math';
import { GLOW, bar } from './kit';
import { DIVE_PTS, HAL, LAZY, POOLS, along, inPool, swell, track, tide } from './isleplan';

/** What the rider feels: speed, noise and water. Follows the player's comfort settings. */
export class Thrill {
  private wide = 0; private clack = 0; private yell = 0; private drops: HTMLElement | null = null; private wet = 0; private mist = 0; top = 0; private low = false;
  constructor(private g: Game) {}
  /** Whether strong motion is wanted. */ get calm() { return this.g.settings.steady || !this.g.settings.action; }
  begin() { this.top = this.wide = 0; this.yell = 0; this.clack = 0; this.low = false; }
  /** Extra width of view, and a small tremble, at a speed in metres per second. */
  feel(dt: number, v: number): { fov: number; shake: () => number } {
    const g = this.g, c = g.camera.comfort, k = this.calm ? 0 : clamp((v - 5) / 23, 0, 1); this.top = Math.max(this.top, v); this.wide += (k * 0.3 - this.wide) * damp(2.4, dt); const s = c.steady ? 0 : k * k * 0.05 * c.shake * 2; return { fov: this.wide, shake: () => (Math.random() - 0.5) * s };
  }
  /** Chain, wheels and voices of a coaster. `drop` is how steeply it falls. */
  coaster(dt: number, v: number, drop: number, lift: boolean, tail: V3) {
    const g = this.g; if (lift && v > 2) { this.clack -= dt * v; if (this.clack <= 0) { this.clack = 0.95; g.audio.clack(); } } this.yell -= dt; if (this.yell <= 0 && drop > 0.45 && v > 9) { this.yell = 3.4; g.audio.whoop(); } if (v > 15 && Math.random() < dt * 26) g.fx.sparks(tail, 4);
  }
  /** Snow thrown up by the runners, and a shout where it gets steep. */
  snow(dt: number, p: V3, f: V3, v: number) { const g = this.g; this.mist -= dt; if (v > 5 && this.mist <= 0) { this.mist = 0.05; g.fx.powder({ x: p.x - f.x * 0.9, y: p.y + 0.15, z: p.z - f.z * 0.9 }, Math.round(2 + v * 0.35)); } this.yell -= dt; if (this.yell <= 0 && f.y < -0.42 && v > 13) { this.yell = 6; g.audio.whoop(); } }
  /** The hum of a zip line starting. */ line(dt: number, v: number) { this.yell -= dt; if (this.yell <= 0 && v > 9) { this.yell = 30; this.g.audio.whoop(); } }
  /** Water thrown up by a slide or a boat. `wall` is the splash at the bottom. */
  /** Clatter in the tunnel, sparks from the wheels and a shout on the way down. */ private rattle = 0; private down = false;
  mine(dt: number, v: number, p: V3, fall: number) { this.top = Math.max(this.top, v); this.rattle -= dt * v; if (this.rattle < 0) { this.rattle = 2.7; this.g.audio.thud(p, 1.2); } if (v > 12 && Math.random() < dt * 14) this.g.fx.sparks({ x: p.x, y: p.y + 0.1, z: p.z }, 3); if (fall > 0.3 && !this.down) { this.down = true; this.g.audio.whoop(); } if (fall < 0) this.down = false; }
  water(dt: number, p: V3, f: V3, v: number, deep: boolean, size: number, boat: boolean) {
    const g = this.g; if (deep) { this.mist -= dt; if (this.mist <= 0) { this.mist = 0.35; g.fx.bubbles({ x: p.x - f.x * 1.4, y: p.y, z: p.z - f.z * 1.4 }, 7); } return; }
    this.mist -= dt; if (v > 4 && this.mist <= 0) { this.mist = 0.06; const yaw = Math.atan2(f.x, f.z), s = size * 0.55; for (const q of [-1, 1]) g.fx.spray({ x: p.x + f.z * q * s + f.x * 0.5, y: p.y + 0.1, z: p.z - f.x * q * s + f.z * 0.5 }, yaw + q * 1.2, v * 0.8); }
    if (boat && v > 8 && f.y < -0.35) this.low = true; if (this.low && f.y > -0.12) { this.low = false; this.gush = 0.6; this.wall({ x: p.x + f.x * 6, y: p.y, z: p.z + f.z * 6 }, Math.atan2(f.x, f.z), size); } this.gushing(dt, p, f, size);
  }
  /** The splash goes along with the boat for a moment, thrown up at both sides of the bow. */
  private gush = 0; private gushing(dt: number, p: V3, f: V3, size: number) { if (this.gush <= 0) return; this.gush -= dt; const c = f.z, s = f.x; for (const q of [-1, 1]) this.g.fx.curtain({ x: p.x + s * 4.5 + c * q * size, y: p.y + 0.1, z: p.z + c * 4.5 - s * q * size }, 0.24); }
  wall(p: V3, yaw: number, size: number) { const g = this.g, c = Math.cos(yaw), s = Math.sin(yaw); g.fx.curtain(p, size); for (const q of [-1, 1]) g.fx.curtain({ x: p.x + c * q * size, y: p.y, z: p.z - s * q * size }, size * 0.8); g.fx.splash(p, 60); g.audio.plunge(); this.soak(1); if (!this.calm) g.camera.kick(0.5); }
  /** Drops running down the glass. */
  soak(k: number) { if (this.g.settings.steady && k < 1) return; this.wet = Math.max(this.wet, k); const d = this.glass(); d.classList.remove('on'); void d.offsetWidth; d.classList.add('on'); }
  private glass() { if (!this.drops) { const d = (this.drops = document.createElement('div')); d.className = 'wetglass'; for (let i = 0; i < 26; i++) { const e = document.createElement('i'), s = 8 + Math.random() * 26; e.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 82}%;width:${s}px;height:${s * (1.1 + Math.random() * 0.5)}px;animation-duration:${1.6 + Math.random() * 1.6}s`; d.append(e); } (document.getElementById('hud') ?? document.body).parentElement!.append(d); } return this.drops; }
  /** Makes the splash and the drops ahead of time, one piece at a time, so the first big splash does not stall. */
  *prepare(): Generator<null> { this.glass(); yield null; for (let i = 0; i < 3; i++) { this.g.fx.curtain({ x: HAL.x, y: -400, z: HAL.z }, 1); yield null; } this.g.fx.splash({ x: HAL.x, y: -400, z: HAL.z }, 2); yield null; }
  update(dt: number) { if (this.wet > 0) { this.wet -= dt / 3.2; if (this.wet <= 0) this.drops?.classList.remove('on'); } }
  clear() { this.wet = 0; this.drops?.classList.remove('on'); }
}
/** Rolling waves in the wave pool, a current in the lazy river, and lantern jellies along the dive. */
export class Waters {
  private waves: Mesh[] = []; private rings: InstancedMesh[] = []; private jelly: InstancedMesh[] = []; private route = track(DIVE_PTS, true, 3); private foam = 0; private shown = false;
  constructor(private g: Game) {}
  *prepare(): Generator<null> {
    const b = this.g.bank, p = POOLS.find((q) => q.id === 'waves')!; const crest = (g: Geo) => { g.surf = SURF.pool; const N = 10, H = (u: number) => Math.cos(u * Math.PI * 0.5) ** 2, Z = p.hz - 0.05; for (let i = 0; i < N; i++) { const a = -1 + (i / N) * 2, c = a + 2 / N, A = a * 3.4, C = c * 3.4; g.quad({ x: A, y: H(a), z: -Z }, { x: A, y: H(a), z: Z }, { x: C, y: H(c), z: Z }, { x: C, y: H(c), z: -Z }, [70, 190, 215]); } /* foam: a ragged strip just in front of the crest */ const M = 90, edge = (k: number, s: number) => s * (0.08 + 0.3 * Math.abs(Math.sin(k * 1.7) * Math.cos(k * 0.61 + s))) - 0.3, F = (u: number, z: number) => ({ x: u, y: H(u / 3.4) + 0.025, z }); for (let i = 0; i < M; i++) { const z = -Z + (i / M) * Z * 2, e = z + (Z * 2) / M; for (const [p, q] of [[-1, 0], [0, 1]]) g.quad(F(p ? edge(i, -1) : -0.3, z), F(p ? edge(i + 1, -1) : -0.3, e), F(q ? edge(i + 1, 1) : -0.3, e), F(q ? edge(i, 1) : -0.3, z), [250, 254, 255]); } };
    for (let i = 0; i < 3; i++) { const q = new Geo(); crest(q); const m = q.mesh('hal-wave' + i, this.g.scene, this.g.mats.world); m.isPickable = false; m.receiveShadows = true; this.waves.push(m); } yield null;
    for (let i = 0; i < 9; i++) this.rings.push(b.instance('hal-ring' + (i % 3), (g) => { g.surf = SURF.smooth; const c = ([[255, 150, 60], [240, 90, 130], [60, 150, 210]] as const)[i % 3]; for (let j = 0; j < 14; j++) { const a = (j / 14) * 6.2832; g.ball(Math.cos(a) * 0.62, 0.06, Math.sin(a) * 0.62, 0.21, 0.18, 0.21, j % 4 < 2 ? c : [250, 248, 242], { seg: 7 }); } g.surf = 0; })); yield null;
    for (let i = 0; i < 12; i++) this.jelly.push(b.instance('hal-jelly' + (i % 3), (g) => { const c = ([[255, 190, 110], [130, 240, 225], [220, 150, 255]] as const)[i % 3]; g.cyl(0, 0, 0, 0.62, 0.42, 0.24, c, { seg: 12, flag: GLOW }); g.ball(0, 0.22, 0, 0.44, 0.3, 0.44, c, { seg: 10, flag: GLOW }); for (let j = 0; j < 7; j++) { const a = j * 0.8976, r = 0.42; bar(g, { x: Math.cos(a) * r, y: 0, z: Math.sin(a) * r }, { x: Math.cos(a + 0.5) * r * 0.8, y: -1.1 - (j % 3) * 0.35, z: Math.sin(a + 0.5) * r * 0.8 }, 0.035, c, 4, GLOW); } })); this.hide(true); yield null;
  }
  private set(on: boolean) { if (this.shown === on) return; this.shown = on; for (const m of [...this.waves, ...this.rings, ...this.jelly]) m.setEnabled(on); }
  hide(force = false) { if (force) this.shown = true; this.set(false); this.g.player.current = null; }
  update(dt: number) {
    const g = this.g, pl = g.player, P = POOLS.find((q) => q.id === 'waves')!; this.set(true); tide.t += dt;
    this.waves.forEach((m, i) => { const w = swell(i, tide.t); m.position.set(HAL.x + w.x, P.top - 0.02, HAL.z + P.z); m.scaling.set(1, Math.max(0.01, w.h), 1); });
    const x = pl.pos.x - HAL.x, z = pl.pos.z - HAL.z, e = g.camera.eye; this.foam -= dt; if (this.foam <= 0 && Math.hypot(e.x - HAL.x - P.x, e.z - HAL.z - P.z) < 90) { this.foam = 0.16; for (let i = 0; i < 3; i++) { const w = swell(i, tide.t); if (w.h > 0.45) g.fx.splash({ x: HAL.x + w.x - 0.5, y: P.top + w.h, z: HAL.z + P.z + (Math.random() - 0.5) * P.hz * 1.9 }, 4); } }
    const L = 4 * (LAZY.hx + LAZY.hz), ring = (d: number) => { let q = ((d % L) + L) % L; const a = LAZY.hx, b = LAZY.hz; if (q < 2 * a) return { x: LAZY.x - a + q, z: LAZY.z - b }; q -= 2 * a; if (q < 2 * b) return { x: LAZY.x + a, z: LAZY.z - b + q }; q -= 2 * b; if (q < 2 * a) return { x: LAZY.x + a - q, z: LAZY.z + b }; return { x: LAZY.x - a, z: LAZY.z + b - (q - 2 * a) }; };
    this.rings.forEach((m, i) => { const d = tide.t * 1.1 + (i / 9) * L, a = ring(d - 1.6), b = ring(d + 1.6), s = Math.sin(i * 7.1) * 1.3, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; m.position.set(HAL.x + (a.x + b.x) / 2 - (dz / l) * s, P.top + 0.02 + Math.sin(g.time * 1.4 + i) * 0.03, HAL.z + (a.z + b.z) / 2 + (dx / l) * s); m.rotationQuaternion = null; m.rotation.set(Math.sin(g.time + i) * 0.05, g.time * 0.2 + i, 0); });
    const p = pl.swimming ? inPool(x, z) : null; pl.current = !p ? null : p.id.startsWith('lazy') ? ((c) => ({ x: c.x * 1.15, z: c.z * 1.15 }))(flow(x, z)) : p.id === 'waves' ? { x: -[0, 1, 2].reduce((s, i) => { const w = swell(i, tide.t); return s + w.h * Math.exp(-(((x - w.x) / 2.6) ** 2)) * 1.7; }, 0), z: 0 } : null;
    this.jelly.forEach((m, i) => { const q = along(this.route, (i + 1.5) * (this.route.len / 13)), k = i % 2 ? 1 : -1, r = 2.6 + (i % 3) * 0.7, b = Math.sin(g.time * 0.9 + i * 1.7); m.position.set(HAL.x + q.p.x + q.f.z * k * r, Math.min(-1.6, q.p.y + 1.1 + b * 0.5), HAL.z + q.p.z - q.f.x * k * r); const s = 1 + b * 0.09; m.scaling.set(s, 2 - s, s); m.rotationQuaternion = null; m.rotation.y = g.time * 0.2 + i; });
  }
}
/** Which way the lazy river runs at a point, as a unit vector. */
export function flow(x: number, z: number) { const a = x - LAZY.x, b = z - LAZY.z, sx = Math.abs(a) / LAZY.hx, sz = Math.abs(b) / LAZY.hz; const cx = Math.abs(Math.abs(a) - LAZY.hx) < LAZY.w, cz = Math.abs(Math.abs(b) - LAZY.hz) < LAZY.w; /* in a corner the water turns into the next side */ if (cx && cz) return a > 0 === b < 0 ? { x: 0, z: Math.sign(a) } : { x: -Math.sign(b), z: 0 }; return cz && sz >= sx * 0.5 && !cx ? { x: -Math.sign(b), z: 0 } : { x: 0, z: Math.sign(a) }; }
