import { landAt } from '../sea/course';

/** How far it is to the nearest shore, from a chart of the whole sea drawn once, a little at a time. */
export const CHART = { x0: -4600, z0: -4200, step: 100, nx: 92, nz: 84 };
const C = CHART, dist = new Float32Array(C.nx * C.nz).fill(1e6); let row = 0;
/** Draws a few rows more. True once the chart is complete. */
export function chart(rows = 1): boolean {
  if (row >= C.nz) return true; for (let n = 0; n < rows && row < C.nz; n++, row++) for (let i = 0; i < C.nx; i++) { let h = -99; /* small islets lie between the corners */ for (const [a, b] of [[0, 0], [50, 0], [0, 50], [50, 50]]) h = Math.max(h, landAt(C.x0 + i * C.step + a, C.z0 + row * C.step + b)); if (h > -1) dist[row * C.nx + i] = 0; }
  if (row < C.nz) return false; /* only the rim of the land matters */ const at = (i: number, j: number) => (i < 0 || j < 0 || i >= C.nx || j >= C.nz ? 0 : dist[j * C.nx + i]), rim: number[] = []; for (let j = 0; j < C.nz; j++) for (let i = 0; i < C.nx; i++) if (!at(i, j) && (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1))) rim.push(i, j);
  for (let j = 0; j < C.nz; j++) for (let i = 0; i < C.nx; i++) { const k = j * C.nx + i; if (!dist[k]) continue; let d = 1e9; for (let r = 0; r < rim.length; r += 2) { const a = rim[r] - i, b = rim[r + 1] - j, e = a * a + b * b; if (e < d) d = e; } dist[k] = Math.sqrt(d) * C.step; } return true;
}
/** Metres to the nearest shore, on the short side by up to a square and a half; 0 until the chart is drawn. */
export function shoreAway(x: number, z: number): number { if (row < C.nz) return 0; const i = Math.max(0, Math.min(C.nx - 1, Math.floor((x - C.x0) / C.step))), j = Math.max(0, Math.min(C.nz - 1, Math.floor((z - C.z0) / C.step))); return Math.max(0, dist[j * C.nx + i] - 140); }
