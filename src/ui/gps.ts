import type { V2 } from '../core/math';

export interface Turn { way: 'left' | 'right' | 'back' | 'arrive'; metres: number }
/** The next real bend along a route, or the arrival. Gentle curves are not worth mentioning. */
export function nextTurn(at: V2, route: V2[], yaw?: number): Turn | null {
  if (route.length < 2) return null; let k = 0, bd = Infinity; for (let i = 0; i < Math.min(route.length, 40); i++) { const d = Math.hypot(route[i].x - at.x, route[i].z - at.z); if (d < bd) { bd = d; k = i; } }
  const p = route.slice(k); if (p.length > 1 && (p[1].x - p[0].x) * (at.x - p[0].x) + (p[1].z - p[0].z) * (at.z - p[0].z) > 0) p.shift(); const line = [at, ...p], len = [0]; for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
  const total = len[len.length - 1], point = (s: number): V2 => { let i = 1; while (i < line.length - 1 && len[i] < s) i++; const f = Math.max(0, Math.min(1, (s - len[i - 1]) / (len[i] - len[i - 1] || 1))), a = line[i - 1], b = line[i]; return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f }; };
  if (yaw != null && total > 25) { const q = point(14), L = Math.hypot(q.x - at.x, q.z - at.z) || 1; if (((q.x - at.x) * Math.sin(yaw) + (q.z - at.z) * Math.cos(yaw)) / L < -0.6) return { way: 'back', metres: 0 }; }
  for (let s = 8; s < Math.min(total - 14, 600); s += 4) { const a = point(s - 8), b = point(s), c = point(s + 12), ux = b.x - a.x, uz = b.z - a.z, vx = c.x - b.x, vz = c.z - b.z, turn = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz); if (Math.abs(turn) > 0.75) { /* the sharpest point nearby is where the corner is */ let best = s, most = 0; for (let q = s; q < s + 12; q += 2) { const A = point(q - 8), B = point(q), C = point(q + 8), w = Math.abs(Math.atan2((B.x - A.x) * (C.z - B.z) - (B.z - A.z) * (C.x - B.x), (B.x - A.x) * (C.x - B.x) + (B.z - A.z) * (C.z - B.z))); if (w > most) { most = w; best = q; } } return { way: turn > 0 ? 'right' : 'left', metres: best }; } }
  return { way: 'arrive', metres: total };
}
/** Distances people would say out loud. */
export const spoken = (m: number, metric: boolean) => { if (!metric) { const y = m * 1.094; return y < 500 ? `${Math.max(10, Math.round(y / 10) * 10)} yd` : `${(m / 1609).toFixed(1)} mi`; } return m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`; };
/** Gear and how hard the engine works in it, from 0 to 1. Matches the sound. */
export function gearOf(speed: number, top: number) { if (speed < -0.5) return { gear: 'R', revs: Math.min(1, 0.2 + -speed / 12) }; const k = Math.min(1.1, Math.abs(speed) / top) * 5, g = Math.min(4, Math.floor(k)); return Math.abs(speed) < 0.5 ? { gear: 'N', revs: 0.12 } : { gear: String(g + 1), revs: Math.min(1, 0.25 + (k - g) * 0.7) }; }
