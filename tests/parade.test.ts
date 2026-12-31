import { describe, expect, it } from 'vitest';
import { onParade, paradeZ, roads } from '../src/world/roads';
import { onDrive } from '../src/world/layout';
import { PARADE } from '../src/world/quarters';
import { FRONT, HOTELS, doorAt } from '../src/world/parade';
import { ROOMS } from '../src/world/interiors';

describe('Flamingo Parade', () => {
  it('follows the middle of the beach road', () => {
    for (const p of roads.find((r) => r.id === 'beach>pier')!.pts) if (p.x > PARADE.x0 && p.x < PARADE.x1) expect(Math.abs(paradeZ(p.x) - p.z)).toBeLessThan(0.01);
  });
  it('keeps trees off the pavements and hotels but not off the beach', () => {
    for (const d of [-26, -9, 0, 9, 12]) expect(onParade(50, paradeZ(50) + d)).toBe(true);
    expect(onParade(50, paradeZ(50) + 30)).toBe(false); expect(onParade(-120, 640)).toBe(false);
  });
  it('has room for every hotel beside the road, clear of driveways', () => {
    let x = PARADE.x0 + 2, n = 0; for (const { w } of HOTELS) { while (x < PARADE.x1 && [0, 0.5, 1].some((t) => onDrive(x + t * 2 * w, paradeZ(x + t * 2 * w) - 16, 5))) x += 1; if (x + 2 * w > PARADE.x1) break; x += 2 * w + 3.4; n++; }
    expect(n).toBe(HOTELS.length); expect(new Set(HOTELS.map((h) => h.name)).size).toBe(HOTELS.length);
  });
  it('has a door with rooms behind it at every hotel', () => {
    expect(FRONT.length).toBe(HOTELS.length); for (const q of FRONT) { expect(ROOMS[q.id]?.floors?.length, q.id).toBe(2); expect(doorAt(q.id)).toBe(q); expect(onDrive(q.x, q.z, 1), q.id).toBe(false); const d = q.z - paradeZ(q.x); expect(d, q.id).toBeLessThan(-11); expect(d, q.id).toBeGreaterThan(-15); }
  });
});
