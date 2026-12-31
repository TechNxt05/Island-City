import { beforeAll, describe, expect, it } from 'vitest';
import { BUSY, ROW, Trouble } from '../src/core/trouble';
import { CarBody, type CarSpec } from '../src/physics/car';
import { GROUPS, Physics, RAPIER, STEP } from '../src/physics/physics';
import { Border, beyond, homeward, openSea } from '../src/world/edge';
import { HAL } from '../src/resort/isleplan';
import { DINO } from '../src/dino/layout';

const spec: CarSpec = { mass: 1300, half: { x: 0.95, y: 0.5, z: 2.2 }, cy: 0.85, wheelR: 0.42, track: 0.78, front: 1.25, rear: -1.25, accel: 9, top: 42, brake: 22, steer: 0.6, grip: 2.2, drive: 'rear', offroad: 0.3 };
beforeAll(async () => { await Physics.create(); });

describe('standing cars', () => {
  it('does not hop while a braking car is pressed against it', () => {
    let touched = 0; for (const speed of [7, 12, 17]) for (const side of [0.3, 0.9]) {
      const p = new Physics(); p.box(0, -1, 0, 500, 1, 500); const a = new CarBody(p, spec, { x: 0, y: 0.1, z: 0 }), b = new CarBody(p, { ...spec, mass: 1900 }, { x: side, y: 0.1, z: 9 }, Math.PI + 0.2); let n = 0;
      p.onBefore((dt) => { b.controls.brake = 0.4; if (++n > 60 && n < 64) a.body.setLinvel({ x: 0, y: 0, z: speed }, true); a.step(dt); b.step(dt); }); for (let i = 0; i < 7 / STEP; i++) p.step();
      let lo = 9, hi = -9; for (let i = 0; i < 6 / STEP; i++) { p.step(); lo = Math.min(lo, a.pos.y); hi = Math.max(hi, a.pos.y); } p.world.contactPairsWith(a.collider, (c) => { if (c.parent()?.isDynamic()) touched++; }); expect(hi - lo, `speed ${speed}, side ${side}`).toBeLessThan(0.006);
    } expect(touched).toBeGreaterThan(0);
  });
  it('stays put on a steep road', () => {
    for (const deg of [4, 7]) for (const yaw of [0, 0.8, Math.PI]) {
      const p = new Physics(), a = (deg * Math.PI) / 360; p.world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0).setRotation({ x: Math.sin(a), y: 0, z: 0, w: Math.cos(a) }).setCollisionGroups(GROUPS.static).setFriction(0.8)); const c = new CarBody(p, spec, { x: 0, y: 0.3, z: 0 }, yaw); p.onBefore((dt) => c.step(dt));
      for (let i = 0; i < 2 / STEP; i++) p.step(); const from = { ...c.pos }; for (let i = 0; i < 8 / STEP; i++) p.step(); expect(Math.hypot(c.pos.x - from.x, c.pos.z - from.z), `${deg} degrees, yaw ${yaw}`).toBeLessThan(0.3);
    }
  });
  it('still coasts when the driver lets go at speed', () => { const p = new Physics(); p.box(0, -1, 0, 900, 1, 900); const c = new CarBody(p, spec, { x: 0, y: 0.1, z: 0 }); let n = 0; p.onBefore((dt) => { if (++n === 30) c.body.setLinvel({ x: 0, y: 0, z: 15 }, true); c.step(dt); }); for (let i = 0; i < 4 / STEP; i++) p.step(); expect(c.speed).toBeGreaterThan(6); });
});

describe('the border of the sea', () => {
  it('leaves both islands and the way between them free', () => { for (const [x, z] of [[0, 0], [1270, 1270], [-1270, 1270], [DINO.x, DINO.z], [DINO.x - 700, DINO.z - 700], [DINO.x / 2, DINO.z / 2]]) expect(beyond(x, z), `${x},${z}`).toBeLessThan(-160); });
  it('turns back whoever leaves, and lets go once they are inside', () => {
    for (const [x0, z0, yaw0] of [[0, 1900, 0], [1900, 300, 1.5], [-3700, -2300, -2], [300, -2000, Math.PI]]) {
      const b = new Border(); let x = x0, z = z0, yaw = yaw0, far = 0, took = false; for (let i = 0; i < 3000; i++) { b.update(x, z); if (b.home != null) { took = true; yaw -= b.steer(yaw) * 0.6 * STEP * 2; } else if (took) break; x += Math.sin(yaw) * 60 * STEP * 2; z += Math.cos(yaw) * 60 * STEP * 2; far = Math.max(far, beyond(x, z)); }
      expect(took).toBe(true); expect(b.home).toBeNull(); expect(far).toBeLessThan(400); expect(beyond(x, z)).toBeLessThan(0);
    } expect(homeward(0, 3000)).toBeCloseTo(Math.PI, 3); expect(openSea(0, 0)).toBe(0); expect(openSea(1400, 1500)).toBe(1); expect(openSea(HAL.x, HAL.z)).toBe(0);
  });
});

describe('errors', () => {
  const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
  it('survives single errors and remembers them', () => { const s = store(), t = new Trouble(s); for (let i = 0; i < 40; i++) { expect(t.failed(new Error('odd'), 'here', i)).toBe(false); t.fine(); } expect(t.faults).toHaveLength(1); expect(t.faults[0].times).toBe(40); expect(new Trouble(s).report()).toContain('odd'); });
  it('gives up when every frame fails, or far too many do', () => { const t = new Trouble(); let n = 0; while (!t.failed('bad', '', n / 60)) n++; expect(n).toBe(ROW - 1); const u = new Trouble(); let k = 0; while (!u.failed('bad', '', k / 60) && k < 999) { u.fine(); k++; } expect(k).toBe(BUSY - 1); });
  it('starts clean when what was stored is damaged', () => { expect(new Trouble({ getItem: () => '{oops', setItem: () => {} }).faults).toEqual([]); });
});
