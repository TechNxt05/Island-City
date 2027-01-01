import type { Land } from './ways';
import { MERIDIA } from './meridia';
import { QADIRA } from './qadira';
import { SYLVARA } from './sylvara';
import { LANTERN } from './lantern';
import { MIRABEL } from './mirabel';

/** The far islands that share one way of being built, mapped and visited. */
export const LANDS: Land[] = [SYLVARA, LANTERN, MIRABEL, QADIRA, MERIDIA];
export const landAt = (x: number, z: number) => LANDS.find((l) => Math.abs(x - l.x) < l.half && Math.abs(z - l.z) < l.half) ?? null;
export const landById = (id: string) => LANDS.find((l) => l.id === id)!;
export const LAND_PLACES = LANDS.flatMap((l) => l.spots.map((p) => ({ id: l.id + ':' + p.id, name: p.name, x: l.x + p.x, z: l.z + p.z, yaw: p.yaw, icon: p.icon })));
/** Still water above the sea on a far island, for somebody at height y. */
export const landPool = (x: number, y: number, z: number) => { const l = landAt(x, z), w = l?.water(x - l.x, z - l.z); return w != null && y > w - 8 && y < w + 4 ? w : null; };
/** Level of still water close by, for real reflections, or 0. */
export const landLake = (x: number, z: number) => { const l = landAt(x, z); if (l) for (const p of l.ponds) if (Math.hypot(x - l.x - p.x, z - l.z - p.z) < Math.max(p.rx, p.rz) + 32) return p.y; return 0; };
/** The kind of grass or flower that carpets a spot on a far island, or null for bare ground. The city island has its own rules. */
export function grassAt(x: number, z: number, r: () => number): { cell: number; h: number } | null { const l = landAt(x, z); return l ? l.grass(x - l.x, z - l.z, r) : { cell: 4, h: 0.3 }; }
