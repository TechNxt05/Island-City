import { describe, expect, it } from 'vitest';
import { BLOCKS, BRIDGES, CAUSEWAY, GATE, GONDOLA, LAN, LANES, LANTERN, LSPOTS, QUAY, blockAt, coast, lanFloor, lanHeight, lanRegion, lanWater } from '../src/lands/lantern';
import { LOCALS } from '../src/lands/lanlive';
import { LANDS, landAt } from '../src/lands/lands';
import { VEY } from '../src/veyra/plan';
import { HAL } from '../src/resort/isleplan';
import { HALF, regionAt } from '../src/world/layout';
import { beyond } from '../src/world/edge';

describe('the Lantern Isles', () => {
  it('overlap no other island and can be reached by sea', () => { const boxes = [[0, 0, HALF], [VEY.x, VEY.z, VEY.half], [HAL.x, HAL.z, HAL.half], ...LANDS.filter((l) => l !== LANTERN).map((l) => [l.x, l.z, l.half])]; for (const [x, z, h] of boxes) expect(Math.abs(x - LAN.x) >= h + LAN.half || Math.abs(z - LAN.z) >= h + LAN.half, `${x} ${z}`).toBe(true); for (let t = 0; t <= 1; t += 0.02) expect(beyond(200 + (LAN.x - 200) * t, 900 + (LAN.z - 900) * t)).toBeLessThan(0); expect(landAt(LAN.x, LAN.z)).toBe(LANTERN); expect(regionAt(LAN.x - 150, LAN.z + 80)).toBe('Piazza Aurora'); });
  it('keeps every block of the canal city apart from the next', () => { for (const a of BLOCKS) for (const b of BLOCKS) if (a !== b) expect(a[2] + 7.9 <= b[0] || b[2] + 7.9 <= a[0] || a[3] + 7.9 <= b[1] || b[3] + 7.9 <= a[1]).toBe(true); });
  it('lands both ends of every bridge on stone', () => { for (const B of BRIDGES) for (const e of [-1, 1]) { const d = B.len / 2 + 2, x = B.x + (B.along === 'x' ? d * e : 0), z = B.z + (B.along === 'z' ? d * e : 0); expect(blockAt(x, z), `${B.x} ${B.z}`).not.toBeNull(); expect(blockAt(B.x, B.z)).toBeNull(); } });
  it('joins every block by bridges', () => { const seen = new Set([BLOCKS[12]]); for (let n = 0; n < 14; n++) for (const B of BRIDGES) { const d = B.len / 2 + 2, [p, q] = [-1, 1].map((e) => blockAt(B.x + (B.along === 'x' ? d * e : 0), B.z + (B.along === 'z' ? d * e : 0))!); if (seen.has(p) || seen.has(q)) { seen.add(p); seen.add(q); } } expect(seen.size).toBe(BLOCKS.length); });
  it('keeps the gondolas in the water', () => { const P = GONDOLA; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; for (let t = 0; t < 1; t += 0.1) { const x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t; expect(blockAt(x, z, 1.2), `${x} ${z}`).toBeNull(); expect(lanHeight(x, z)).toBeLessThan(-1.2); } } });
  it('stands every person and place on dry, level ground', () => { for (const p of LSPOTS) { expect(lanFloor(p.x, p.z), p.id).toBeGreaterThan(1.2); expect(lanWater(p.x, p.z), p.id).toBeNull(); } for (const p of LOCALS) { const x = p.x - LAN.x, z = p.z - LAN.z; expect(lanFloor(x, z), `${p.skin} ${x} ${z}`).toBeGreaterThan(1.2); expect(Math.abs(p.y - lanFloor(x, z)), `${p.skin} ${x} ${z}`).toBeLessThan(0.3); } });
  it('has lanes that are easy to walk', () => { for (const l of LANES) for (let i = 1; i < l.length; i++) for (let t = 0; t < 1; t += 0.1) { const x = l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, z = l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t, L = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]), dx = ((l[i][0] - l[i - 1][0]) / L) * 4, dz = ((l[i][1] - l[i - 1][1]) / L) * 4; expect(Math.abs(lanHeight(x + dx, z + dz) - lanHeight(x, z)) / 4, `${x} ${z}`).toBeLessThan(0.75); } });
  it('brings the long bridge to the gate', () => { expect(blockAt(CAUSEWAY.x0 - 2, CAUSEWAY.z)).not.toBeNull(); expect(lanHeight(26, -2)).toBeGreaterThan(QUAY); expect(coast(GATE.x, GATE.z)).toBeGreaterThan(4); expect(lanRegion(100, -2)).toBe('Marigold Bazaar'); });
});
