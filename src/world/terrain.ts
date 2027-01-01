import { clamp, eroded, fbm, lerp, noise, smooth } from '../core/math';
import { brookAt, ALBA, ALBA_SIDE, CABLE, CELL, CIRCUIT_WIDTH, COAST, GRID, HALF, ISLET, LAKE, NODES, PADS, PEAK } from './layout';
import { circuitLine, roads } from './roads';
import { PISTE, PISTE_HALF } from './winter';

const superR = (x: number, z: number) => Math.sqrt(Math.sqrt(x ** 4 + z ** 4));

function padDist(x: number, z: number, p: { x: number; z: number; hx: number; hz: number }) {
  return Math.hypot(Math.max(0, Math.abs(x - p.x) - p.hx), Math.max(0, Math.abs(z - p.z) - p.hz));
}

/** Natural ground before roads are cut in. */
export function baseHeight(x: number, z: number): number {
  const wob = (fbm(x / 160 + 40, z / 160 + 11, 3) - 0.5) * 60;
  let coast = COAST + wob - superR(x, z);
  let h: number;
  if (coast > 0) {
    const hills = 7 + (fbm(x / 210, z / 210, 4) - 0.42) * 34 * smooth(60, 260, coast);
    h = Math.max(hills, 5.2);
    const md = Math.hypot(x - PEAK.x, z - PEAK.z) / PEAK.r;
    if (md < 1.25) {
      const ridge = 1 - Math.abs(fbm(x / 90 + 5, z / 90 + 3, 4) * 2 - 1);
      h += PEAK.h * (1 - smooth(0.03, 1.15, md)) * (0.6 + 0.24 * ridge + 0.62 * eroded(x / 74 + 5, z / 74 + 3));
    }
    const ad = Math.hypot(x - ALBA.x, z - ALBA.z), an = Math.atan2(z - ALBA.z, x - ALBA.x), am = (ad / ALBA.r) * (1 - 0.15 * Math.cos(an * 3 + 0.5) * smooth(0.08, 0.5, ad / ALBA.r));
    if (am < 1.2) h += ALBA.h * Math.pow(Math.max(0, 1 - am / 1.15), 2.05) * (0.62 + 1.05 * eroded(x / 66 + 2, z / 66 + 8)) * lerp(1, 1.1, 1 - am);
    /* lesser summits on both sides, and sharp rock ribs that run up to every top */ let side = 9; for (const p of ALBA_SIDE) { const d = Math.hypot(x - p.x, z - p.z) / p.r; side = Math.min(side, d); if (d < 1.15) h = Math.max(h, 7 + p.h * Math.pow(1 - d / 1.15, 1.7) * (0.6 + 1.05 * eroded(x / 52 + 11, z / 52 + 3))); }
    if (Math.min(am, side) < 1.1 && h > 96) { const rib = 1 - Math.abs(fbm(x / 62 + 21, z / 62 + 7, 4) * 2 - 1), cut = 1 - Math.abs(noise(x / 23 + 5, z / 23 + 31) * 2 - 1); h += ((rib - 0.72) * 62 + (cut - 0.5) * 11) * smooth(104, 150, h) * smooth(222, 190, h); }
    const f = smooth(-250, -480, z) * smooth(-330, -520, x);
    h += f * 16 * fbm(x / 120 + 9, z / 120, 3);
    h = Math.min(h, 0.2 + coast * (lerp(0.11, 0.052, smooth(420, 600, z)) + 1.1 * (1 - smooth(0.75, 1.25, md)) + 2.6 * (1 - smooth(0.6, 1.2, Math.min(am, side)))));
  } else h = Math.max(-46, coast * 0.17) - smooth(0, -200, coast) * 6 * noise(x / 60, z / 60);
  const id = Math.hypot(x - ISLET.x, z - ISLET.z);
  if (id < ISLET.r * 2.2) h = Math.max(h, lerp(13, -46, smooth(0, ISLET.r * 2.2, id)) + 2 * noise(x / 18, z / 18));
  for (const p of PADS) { const d = padDist(x, z, p); if (d < p.margin) h = lerp(p.h, h, smooth(0, p.margin, d)); }
  const ld = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz); if (ld < 1.2) h -= 4.2 * smooth(1.18, 0.6, ld);
  const bk = brookAt(x, z); if (bk && bk.d < 13 && ld > 0.95) h = lerp(Math.min(h, bk.y - 1), h, smooth(2.5, 13, bk.d));
  return h;
}

/** Heights indexed [iz * GRID + ix]. */
export const heights = new Float32Array(GRID * GRID);
/** 0 none, 1 tarmac, 2 dirt, 3 race track. Marks what the wheels are touching. */
export const surface = new Uint8Array(GRID * GRID);

export function buildTerrain() {
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) heights[j * GRID + i] = baseHeight(i * CELL - HALF, j * CELL - HALF);

  const nodeY: Record<string, number> = {};
  for (const n of Object.values(NODES)) nodeY[n.id] = Math.max(4.5, baseHeight(n.x, n.z));
  for (const p of PADS) for (const n of Object.values(NODES)) if (padDist(n.x, n.z, p) < 1) nodeY[n.id] = p.h;

  const num = new Float32Array(GRID * GRID), den = new Float32Array(GRID * GRID), top = new Float32Array(GRID * GRID);
  for (const r of roads) {
    const y = r.pts.map((p) => Math.max(4.2, baseHeight(p.x, p.z)));
    y[0] = nodeY[r.a]; y[y.length - 1] = nodeY[r.b];
    // Points on a pad stay at pad height so building plots remain level.
    const pinned = r.pts.map((p) => { const pad = PADS.find((q) => padDist(p.x, p.z, q) < 14); return pad ? pad.h : null; });
    pinned.forEach((h, i) => { if (h != null) y[i] = h; });
    for (let k = 0; k < (r.kind === 'dirt' ? 60 : 160); k++) for (let i = 1; i < y.length - 1; i++) if (pinned[i] == null) y[i] = (y[i - 1] + y[i] * 2 + y[i + 1]) / 4;
    r.pts.forEach((p, i) => (p.y = y[i]));
    const half = r.width / 2 + 3, reach = half + (r.kind === 'dirt' ? 14 : 24);
    for (let s = 1; s < r.pts.length; s++) {
      const a = r.pts[s - 1], b = r.pts[s], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
      const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - reach + HALF) / CELL)), i1 = Math.min(GRID - 1, Math.ceil((Math.max(a.x, b.x) + reach + HALF) / CELL));
      const j0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - reach + HALF) / CELL)), j1 = Math.min(GRID - 1, Math.ceil((Math.max(a.z, b.z) + reach + HALF) / CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = i * CELL - HALF, z = j * CELL - HALF, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / L2, 0, 1), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
        if (d > reach) continue;
        const w = 1 - smooth(half, reach, d), k = j * GRID + i, ww = w ** 6 + 1e-7;
        num[k] += ww * lerp(a.y, b.y, t); den[k] += ww; top[k] = Math.max(top[k], w);
        if (d < r.width / 2 + 1.5) surface[k] = r.kind === 'dirt' ? surface[k] || 2 : 1;
      }
    }
  }
  for (let k = 0; k < heights.length; k++) if (den[k]) heights[k] = lerp(heights[k], num[k] / den[k], top[k]);
  piste();
  for (const p of circuitLine) {
    p.y = 8;
    const R = CIRCUIT_WIDTH / 2 + 2;
    for (let j = Math.floor((p.z - R + HALF) / CELL); j <= (p.z + R + HALF) / CELL; j++) for (let i = Math.floor((p.x - R + HALF) / CELL); i <= (p.x + R + HALF) / CELL; i++)
      if (Math.hypot(i * CELL - HALF - p.x, j * CELL - HALF - p.z) < R) surface[j * GRID + i] = 3;
  }
}

/** Levels the ski run into the mountainside, with soft banks. */
function piste() {
  const R = PISTE_HALF + 11, best = new Map<number, [number, number]>(); for (const p of PISTE) for (let j = Math.floor((p.z - R + HALF) / CELL); j <= (p.z + R + HALF) / CELL; j++) for (let i = Math.floor((p.x - R + HALF) / CELL); i <= (p.x + R + HALF) / CELL; i++) { const d = Math.hypot(i * CELL - HALF - p.x, j * CELL - HALF - p.z), k = j * GRID + i, b = best.get(k); if (d < R && (!b || d < b[0])) best.set(k, [d, p.y]); }
  /* the banks never rise into the path of the cable car */ const { base: a, top: b } = CABLE, dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
  for (const [k, [d, y]] of best) { const x = (k % GRID) * CELL - HALF, z = Math.floor(k / GRID) * CELL - HALF, u = ((x - a.x) * dx + (z - a.z) * dz) / L2, off = Math.hypot(x - a.x - dx * u, z - a.z - dz * u), h = lerp(y, heights[k], smooth(PISTE_HALF, R, d)); heights[k] = u > 0 && u < 0.97 && off < 6 ? Math.min(h, heights[k]) : h; }
}

/** A square patch of land with its own height grid. */
export interface Field { cx: number; cz: number; half: number; grid: number; heights: Float32Array; surface: Uint8Array }
export const MAIN: Field = { cx: 0, cz: 0, half: HALF, grid: GRID, heights, surface };
export const fields: Field[] = [MAIN];
export const fieldAt = (x: number, z: number): Field => { for (let i = 1; i < fields.length; i++) { const f = fields[i]; if (Math.abs(x - f.cx) < f.half && Math.abs(z - f.cz) < f.half) return f; } return MAIN; };
/** Ground height using the same triangles as the mesh and the physics heightfield. */
export function heightAt(x: number, z: number): number {
  const F = fieldAt(x, z), G = F.grid, H = F.heights, fx = clamp((x - F.cx + F.half) / CELL, 0, G - 1.001), fz = clamp((z - F.cz + F.half) / CELL, 0, G - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * G + i;
  const a = H[k], b = H[k + 1], c = H[k + G], d = H[k + G + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
export function slopeAt(x: number, z: number) { return Math.hypot(heightAt(x + 3, z) - heightAt(x - 3, z), heightAt(x, z + 3) - heightAt(x, z - 3)) / 6; }
/** Which way the ground faces. */
export function normalAt(x: number, z: number, e = 0.6) { const dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e), L = Math.hypot(dx, 1, dz); return { x: -dx / L, y: 1 / L, z: -dz / L }; }
export function surfaceAt(x: number, z: number) { const F = fieldAt(x, z), i = Math.round((x - F.cx + F.half) / CELL), j = Math.round((z - F.cz + F.half) / CELL); return i < 0 || j < 0 || i >= F.grid || j >= F.grid ? 0 : F.surface[j * F.grid + i]; }

/** Column-major copy for Rapier. */
export function rapierHeights(f: Field = MAIN) { const G = f.grid, o = new Float32Array(G * G); for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) o[i * G + j] = f.heights[j * G + i]; return o; }
