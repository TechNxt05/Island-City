import type { Game } from './game';
import type { InstancedMesh } from '../gfx/babylon';
import type { Geo, RGB } from '../gfx/geo';
import { bar } from '../resort/kit';
import { shoreAway } from '../world/shores';
import { homeward } from '../world/edge';
import { clamp, damp, dist2, smooth, type V3 } from '../core/math';
import { GROUPS } from '../physics/physics';

/** Half the width of the basket inside, and the height of its rim. */
export const BASKET = { half: 0.74, rim: 1.08 }, TALL = 21.5;
type Skin = (gore: number, row: number) => RGB;
const RED: RGB = [206, 46, 48], GOLD: RGB = [244, 180, 48], CREAM: RGB = [248, 240, 222], BLUE: RGB = [34, 92, 170], SKY: RGB = [96, 178, 220], TEAL: RGB = [22, 138, 134], PLUM: RGB = [122, 48, 128], ROSE: RGB = [240, 128, 138], ORANGE: RGB = [240, 116, 38], NAVY: RGB = [26, 40, 84];
const WARM = [RED, ORANGE, GOLD, [250, 214, 96] as RGB];
export const SKINS: Skin[] = [
  (g, r) => WARM[(g + r) % 4], (g, r) => (r === 4 || r === 5 ? (g % 2 ? GOLD : CREAM) : g % 2 ? BLUE : SKY), (g, r) => [TEAL, CREAM, TEAL, GOLD][(g + (r % 4 < 2 ? r % 4 : 4 - (r % 4))) % 4], (g, r) => (r < 2 || r > 7 ? PLUM : [PLUM, ROSE, CREAM, ROSE][g % 4]), (_, r) => [NAVY, NAVY, RED, CREAM, RED, NAVY, GOLD, NAVY, NAVY, RED][r],
];
const OUT: [number, number][] = [[0, 0.95], [0.07, 1.75], [0.18, 3.75], [0.3, 5.7], [0.42, 7.1], [0.54, 7.95], [0.65, 8.1], [0.76, 7.5], [0.86, 6.05], [0.94, 3.9], [1, 0.02]];
const MOUTH = 4.1, GORES = 20;
/** Radius of the envelope at a height above its mouth, 0 to 1. */
export function girth(v: number) { let i = 1; while (i < OUT.length - 1 && OUT[i][0] < v) i++; const [a, r] = OUT[i - 1], [b, q] = OUT[i], p = OUT[i - 2] ?? OUT[i - 1], n = OUT[i + 1] ?? OUT[i], t = clamp((v - a) / (b - a), 0, 1), m0 = ((q - p[1]) / (b - p[0])) * (b - a), m1 = ((n[1] - r) / (n[0] - a)) * (b - a), t2 = t * t, t3 = t2 * t; return Math.max(0.02, (2 * t3 - 3 * t2 + 1) * r + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * q + (t3 - t2) * m1); }
/** A whole balloon with the floor of its basket at the origin. */
export const balloon = (skin: number) => (g: Geo) => {
  const at = (a: number, v: number, out = 1): V3 => { const r = girth(v) * out * (1 + 0.028 * Math.abs(Math.sin((a * GORES) / 2)) * smooth(0, 0.3, v)); return { x: Math.cos(a) * r, y: MOUTH + v * (TALL - MOUTH), z: Math.sin(a) * r }; }, ROWS = 10, step = (Math.PI * 2) / GORES;
  for (let i = 0; i < GORES; i++) for (let j = 0; j < ROWS; j++) { const c = SKINS[skin](i, j); g.sheet(2, 2, (u, v) => at(-(i + u) * step, 1 - (j + v) / ROWS), () => c, 0, true); }
  /* the inside, seen from the basket */ g.sheet(20, 20, (u, v) => at(u * Math.PI * 2, 1 - v, 0.95), () => [214, 176, 130], 0, true);
  const W: RGB = [150, 104, 60], D: RGB = [112, 74, 42], L: RGB = [84, 46, 30], H = BASKET.half + 0.05, T = BASKET.rim; g.box(0, -0.04, 0, H, 0.04, H, D);
  for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a), B = (x: number, y: number, z: number, hx: number, hy: number, hz: number, q: RGB) => g.box(x * c + z * s, y, z * c - x * s, hx, hy, hz, q, { yaw: a }); /* woven walls */ for (let j = 0; j < 11; j++) for (let i = 0; i < 8; i++) B(-H + (i + 0.5) * (H / 4), 0.05 + j * 0.092, H, H / 8 - 0.004, 0.043, (i + j) % 2 ? 0.034 : 0.024, (i + j) % 2 ? W : D); B(0, T, H, H + 0.07, 0.055, 0.07, L); for (const e of [-1, 1]) { g.cyl((e * H) * c + H * s, 0, H * c - e * H * s, 0.05, 0.05, T, L, { seg: 8 }); } }
  /* four poles, the frame and the burners */ const top = 2.35; for (const x of [-1, 1]) for (const z of [-1, 1]) { bar(g, { x: x * H, y: T, z: z * H }, { x: x * 0.42, y: top, z: z * 0.42 }, 0.026, L, 8); const a = Math.atan2(z, x); for (const d of [-0.28, 0.28]) { const q = at(a + d, 0.01); bar(g, { x: x * 0.42, y: top, z: z * 0.42 }, q, 0.011, [60, 60, 64], 5); } bar(g, { x: x * 0.42, y: top, z: z * 0.42 }, { x: x * 0.42, y: top, z: -z * 0.42 }, 0.022, [70, 72, 78], 6); bar(g, { x: x * 0.42, y: top, z: z * 0.42 }, { x: -x * 0.42, y: top, z: z * 0.42 }, 0.022, [70, 72, 78], 6); }
  for (const x of [-0.17, 0.17]) { g.cyl(x, top - 0.02, 0, 0.13, 0.1, 0.34, [186, 190, 198], { seg: 14 }); g.cyl(x, top + 0.3, 0, 0.075, 0.09, 0.05, [40, 42, 48], { seg: 12 }); } bar(g, { x: -0.42, y: top, z: 0 }, { x: 0.42, y: top, z: 0 }, 0.024, [70, 72, 78], 6);
  /* gas bottles in the corners, and sandbags outside */ for (const [x, z] of [[-1, -1], [1, -1]]) { g.cyl(x * (H - 0.2), 0, z * (H - 0.2), 0.13, 0.13, 0.62, [206, 208, 212], { seg: 12 }); g.ball(x * (H - 0.2), 0.62, z * (H - 0.2), 0.13, 0.07, 0.13, [206, 208, 212], { seg: 12 }); } for (const [x, z] of [[-0.4, H + 0.1], [0.4, H + 0.1], [-0.4, -H - 0.1], [0.4, -H - 0.1]]) { g.ball(x, 0.56, z, 0.1, 0.17, 0.08, [176, 152, 112], { seg: 9 }); bar(g, { x, y: 0.7, z }, { x, y: T, z: z * 0.93 }, 0.01, L, 5); }
};
/** Places where a balloon stands ready. The first belongs to the meadow on the city island. */
export const SITES: { id: string; name: string; x: number; z: number; skin: number }[] = [
  { id: 'balloon', name: 'Skylark Balloons', x: -240, z: -180, skin: 0 }, { id: 'syl', name: 'Sanctuary balloon', x: -1920 + 0, z: 640 + 220, skin: 2 }, { id: 'mir', name: 'Mirabilia balloon', x: 500 + 60, z: -1800 + 260, skin: 3 }, { id: 'mer', name: 'Ten towns balloon', x: -1050 + 150, z: 2700 + 168, skin: 2 }, { id: 'qad', name: 'Dune balloon', x: 2100 - 44, z: -1760 + 318, skin: 1 },
];
/** Which way the air moves at a height: it turns as you climb, so finding the right layer takes you where you want. */
export function windAt(y: number, t: number) { const a = 0.9 + y * 0.022 + Math.sin(t * 0.006) * 0.9, v = 1.4 + 2.2 * smooth(10, 140, y); return { x: Math.sin(a) * v, z: Math.cos(a) * v }; }
export const LIFT = { up: 4.6, down: -3.4, ceiling: 420, push: 7.5 };
/** Climb rate that heat in the envelope gives. It answers slowly, as a big ball of air does. */
export const climb = (v: number, heat: number, dt: number) => v + ((heat > 0 ? LIFT.up : heat < 0 ? LIFT.down : 0) - v) * damp(heat ? 0.55 : 0.35, dt);
interface Ship { m: InstancedMesh; x: number; y: number; z: number; yaw: number }
const FAIR = (h: number) => (h > 5.4 && h < 10) || (h > 15.8 && h < 20.2);

/** Hot air balloons: some that drift over the hills in the soft hours of the day, and some to fly. */
export class Balloons {
  private moored = new Map<string, Ship>(); private sky: (Ship & { a: number })[] = []; private own: (Ship & { vx: number; vy: number; vz: number; site: (typeof SITES)[number]; down: boolean; t: number }) | null = null; private puff = 0; private text = ''; private check = 0; private floor = 0; private glowT = 0;
  constructor(private g: Game) {}
  get flying() { return !!this.own; }
  private make(skin: number): InstancedMesh { const m = this.g.bank.instance('balloon' + skin, balloon(skin)); m.rotationQuaternion = null; m.alwaysSelectAsActiveMesh = true; return m; }
  /** Standing by a moored balloon. */
  option(): { text: string; run: () => void } | null {
    const g = this.g, p = g.player.pos; if (g.player.vehicle || this.own) return null; const s = SITES.find((q) => dist2(q.x, q.z, p.x, p.z) < 4.5); if (!s || !this.moored.has(s.id)) return null; const go = () => this.board(s);
    return { text: s.name, run: () => g.menus.choose(s.name, [{ name: 'Fly the balloon', note: 'Free. Space climbs, Shift descends. W A S D nudge it along.', run: go }, { name: 'Fly at sunrise', note: 'Skips ahead to the first light.', run: () => this.dawn(s, 5.9) }, { name: 'Fly at sunset', note: 'Skips ahead to the last light.', run: () => this.dawn(s, 17.3) }]) };
  }
  private dawn(s: (typeof SITES)[number], h: number) { const g = this.g; if (g.story.run || g.life.busy) return g.toast('Finish what you are doing first', 'bad'); void g.hud.fade('', s.name, h < 12 ? 'Sunrise' : 'Sunset', () => { g.life.pass((h - g.sky.hour + 24) % 24); g.sky.weather = 'clear'; g.sky.wet = 0; g.holdWeather(300); this.board(s); }, 600); }
  private board(s: (typeof SITES)[number]) {
    const g = this.g, pl = g.player, q = this.moored.get(s.id); if (!q || this.own) return; if (g.police.wanted.stars) return g.toast('Lose the police first', 'bad'); if (g.story.run) return g.toast('Finish your mission first', 'bad'); if (g.sky.gale > 0.5) return g.toast('Too windy. No balloon goes up in this', 'info');
    g.combat.holster(); this.moored.delete(s.id); this.own = { ...q, vx: 0, vy: 0, vz: 0, site: s, down: false, t: 0 }; pl.carried = true; g.camera.yaw = pl.yaw; this.floor = q.y; g.toast('Space climbs, Shift descends, W A S D drift along', 'info');
  }
  /** Runs while you fly; the rest of the keys wait. */
  update(dt: number): boolean {
    const o = this.own, g = this.g, pl = g.player, i = g.input; if (!o) return false; if (pl.dead || !pl.carried) { this.leave(false); return false; } o.t += dt; const a = i.axes, high = o.y - this.floor, heat = o.down ? (high > 14 ? -1 : 0) : a.hold && o.y < LIFT.ceiling ? 1 : a.up < 0 ? -1 : 0;
    if ((this.check -= dt) < 0) { this.check = 0.15; const from = { x: o.x, y: o.y - 0.15, z: o.z }, d = g.phys.ray(from, { x: 0, y: -1, z: 0 }, 500, GROUPS.hitSolid); this.floor = Math.max(d == null ? -99 : from.y - d, g.groundAt(o.x, o.z), 0.15); this.wall(o); }
    o.vy = climb(o.vy, heat, dt); if (o.down && high <= 14) o.vy += (-Math.max(0.5, high * 0.22) - o.vy) * damp(1.6, dt); if (high < 6 && o.vy < 0) o.vy = Math.max(o.vy, -Math.max(0.45, high * 0.5)); const w = windAt(high, g.time), k = smooth(0.6, 12, high), f = g.camera.yaw, px = -Math.cos(f) * a.x + Math.sin(f) * a.y, pz = Math.sin(f) * a.x + Math.cos(f) * a.y, calm = o.down ? 0.15 : 1; let tx = (w.x * calm + px * LIFT.push) * k, tz = (w.z * calm + pz * LIFT.push) * k;
    if (shoreAway(o.x, o.z) > 650) { const h = homeward(o.x, o.z); tx = Math.sin(h) * 9; tz = Math.cos(h) * 9; this.text = 'The wind is taking you back to land'; } o.vx += (tx - o.vx) * damp(0.5, dt); o.vz += (tz - o.vz) * damp(0.5, dt); o.x += o.vx * dt; o.z += o.vz * dt; o.y = Math.max(this.floor, Math.min(LIFT.ceiling + 6, o.y + o.vy * dt)); if (o.y <= this.floor + 0.01 && o.vy < 0) o.vy = 0;
    const wet = this.floor < 0.4; if (i.hit('enter') || i.hit('interact')) { if (high < 0.35 && !wet) { this.leave(true); return false; } if (wet) g.toast('Nothing but water below. Drift over land first', 'info'); else { o.down = !o.down; g.toast(o.down ? 'Coming down. Steer for a clear spot' : 'Staying up', 'info'); } } if (o.down && a.hold) o.down = false; if (o.down && wet) o.down = false; if (o.down && high < 0.08) { this.leave(true); return false; }
    /* fire, its light on the faces below and the low roar */ const fire = heat > 0; if (fire && (this.puff -= dt) < 0) { this.puff = 0.03; for (const x of [-0.17, 0.17]) g.fx.logs({ x: o.x + Math.cos(o.yaw) * x + o.vx * 0.05, y: o.y + 2.8 + Math.random() * 0.5, z: o.z - Math.sin(o.yaw) * x + o.vz * 0.05 }); } g.audio.burner(fire ? 1 : 0); this.place(o, 1);
    const c = Math.cos(o.yaw), s = Math.sin(o.yaw), lx = g.camera.foot === 'eyes' ? 0.25 : 0.28, lz = 0.3; pl.ride({ x: o.x + lx * c + lz * s, y: o.y + 0.01, z: o.z + lz * c - lx * s }, g.camera.foot === 'eyes' ? g.camera.yaw : o.yaw + Math.sin(g.time * 0.12) * 0.7); pl.char.play('idle'); this.mate(o, dt); if (i.hit('camera')) g.nextView(); g.camera.chase = g.camera.foot === 'eyes' ? null : { yaw: 0, pitch: 0, dist: high < 5 ? 15 : 24, lift: high < 5 ? 4 : 6, min: 1.2, free: true };
    if (shoreAway(o.x, o.z) <= 650) this.text = o.down ? 'Stay up' : high < 0.4 ? 'Step out' : 'Land'; g.hud.prompt = { key: 'F', text: `${this.text}  ·  ${Math.round(high)} m up` }; return true;
  }
  /** Keeps the big envelope off roofs and hillsides. */
  private wall(o: NonNullable<Balloons['own']>) { const g = this.g, v = Math.hypot(o.vx, o.vz); if (v < 0.4) return; const d = { x: o.vx / v, y: 0, z: o.vz / v }; for (const [h, r] of [[0.9, 3], [8, 9], [14, 12], [19, 8]]) { const q = g.phys.ray({ x: o.x, y: o.y + h, z: o.z }, d, r + v, GROUPS.hitSolid); if (q != null && q < r + v) { const k = clamp(1 - q / (r + v), 0.1, 1); o.vx -= d.x * (v + 1.5) * k; o.vz -= d.z * (v + 1.5) * k; if (!o.down) o.vy = Math.max(o.vy, 1.6); return; } } }
  /** Somebody who walks with you steps in as well. */
  private mate(o: Ship, dt: number) { const r = this.g.romance.stroll; if (!r.who) return; const c = Math.cos(o.yaw), s = Math.sin(o.yaw), lx = -0.3, lz = 0.28; r.carry({ x: o.x + lx * c + lz * s, y: o.y + 0.01, z: o.z + lz * c - lx * s }, o.yaw - Math.sin(this.g.time * 0.1) * 0.6, dt); }
  private place(o: Ship, sway: number) { const t = this.g.time; o.m.position.set(o.x, o.y, o.z); o.m.rotation.set(Math.sin(t * 0.5 + o.x) * 0.008 * sway, o.yaw, Math.cos(t * 0.43 + o.z) * 0.008 * sway); }
  private leave(land: boolean) { const o = this.own, g = this.g, pl = g.player; if (!o) return; this.own = null; g.audio.burner(0); g.camera.chase = null; g.hud.prompt = null; pl.carried = false; if (!pl.dead) { let at = { x: o.x, y: o.y, z: o.z }; for (let k = 0; k < 12; k++) { const a = o.yaw + k * 0.524, x = o.x + Math.sin(a) * 1.9, z = o.z + Math.cos(a) * 1.9, y = g.groundY({ x, y: o.y + 0.5, z }); if (Math.abs(y - o.y) < 1 && g.phys.ray({ x: o.x, y: o.y + 1.2, z: o.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 2.4, GROUPS.hitSolid) == null) { at = { x, y, z }; break; } } pl.teleport({ ...at, y: at.y + 0.05 }, pl.yaw); g.camera.cut(); }
    if (land) g.toast('A soft landing. The crew will fetch the balloon', 'good'); this.gone.push({ ...o, a: 0 }); }
  /** Left where they landed until you walk away. */ private gone: (Ship & { a: number })[] = [];
  reset() { if (this.own) this.leave(false); }
  /** Once per frame: balloons at their moorings and the ones in the sky. */
  ambient(dt: number) {
    const g = this.g, f = g.focus, e = g.camera.eye, off = g.inside; for (const s of SITES) { const near = !off && dist2(s.x, s.z, f.x, f.z) < 900 && this.own?.site !== s && g.groundAt(s.x, s.z) > 1 && !this.gone.some((q) => dist2(q.x, q.z, s.x, s.z) < 20), q = this.moored.get(s.id); if (near && !q) { const m = this.make(s.skin); this.moored.set(s.id, { m, x: s.x, y: g.groundAt(s.x, s.z) + 0.06, z: s.z, yaw: 0.4 }); } else if (!near && q) { g.bank.release(q.m); this.moored.delete(s.id); } } for (const q of this.moored.values()) this.place(q, 2);
    this.gone = this.gone.filter((q) => { if (!off && dist2(q.x, q.z, f.x, f.z) < 120) return true; g.bank.release(q.m); return false; });
    /* a small fleet rides the morning and evening air round the nearest mooring */ const s = SITES.reduce((a, b) => (dist2(b.x, b.z, f.x, f.z) < dist2(a.x, a.z, f.x, f.z) ? b : a)), on = !off && FAIR(g.sky.hour) && g.sky.wet < 0.15 && g.sky.gale < 0.5 && dist2(s.x, s.z, f.x, f.z) < 1300; if (on && !this.sky.length) this.sky = Array.from({ length: 7 }, (_, i) => ({ m: this.make(i % SKINS.length), x: 0, y: 0, z: 0, yaw: i, a: i * 2.4 })); else if (!on && this.sky.length) { for (const q of this.sky) g.bank.release(q.m); this.sky = []; }
    const T = g.time; this.sky.forEach((q, i) => { const r = 150 + (i * 97) % 330, a = q.a + T * (1.6 / r) * (i % 2 ? 1 : -1); q.x = s.x + Math.sin(a) * r; q.z = s.z + Math.cos(a) * r; q.y = Math.max(0, g.groundAt(q.x, q.z)) + 70 + ((i * 41) % 90) + Math.sin(T * 0.05 + i * 1.7) * 14; this.place(q, 1); }); if ((this.glowT -= dt) < 0) { this.glowT = 0.9 + Math.random() * 0.8; const q = this.sky[Math.floor(Math.random() * this.sky.length)]; if (q && dist2(q.x, q.z, e.x, e.z) < 400) for (let k = 0; k < 4; k++) g.fx.logs({ x: q.x, y: q.y + 2.9 + k * 0.2, z: q.z }); }
  }
}
