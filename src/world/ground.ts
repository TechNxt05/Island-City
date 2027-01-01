import { Mesh, VertexBuffer, VertexData, type Scene } from '../gfx/babylon';
import type { Mats } from '../gfx/materials';
import { clamp, fbm, lerp, noise, smooth, type V3 } from '../core/math';
import { brookAt, ALBA, CELL, CIRCUIT_WIDTH, IND_X, LAKE, NODES, PADS, PEAK, RUNWAY, TAXI } from './layout';
import { circuitLine, links, roads } from './roads';
import { MAIN, heightAt, type Field } from './terrain';

type C = [number, number, number];
const mix = (a: C, b: C, t: number): C => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const GRASS: C = [0.4, 0.62, 0.3], GRASS2: C = [0.52, 0.66, 0.32], WOOD: C = [0.28, 0.48, 0.27], SAND: C = [0.93, 0.84, 0.62], ROCK: C = [0.5, 0.48, 0.47], SNOW: C = [0.95, 0.96, 0.99], SEA: C = [0.55, 0.6, 0.48], CONC: C = [0.62, 0.62, 0.62];

export function groundColor(x: number, z: number, h: number, slope: number): C {
  let c = mix(GRASS, GRASS2, smooth(0.35, 0.65, fbm(x / 70, z / 70, 3)));
  c = mix(c, WOOD, smooth(-300, -420, x) * smooth(-150, -300, z) * 0.9);
  /* darker undergrowth where the woods stand */ c = mix(c, WOOD, 0.55 * smooth(0.42, 0.66, noise(x / 55 + 3, z / 55)) * smooth(6, 9, h));
  const south = smooth(520, 680, z), dune = z < 700 ? 0 : 3 * smooth(705, 765, z) * PADS.reduce((k, p) => (p.ground === 'grass' ? Math.min(k, smooth(p.margin * 0.45, p.margin, Math.hypot(Math.max(0, Math.abs(x - p.x) - p.hx), Math.max(0, Math.abs(z - p.z) - p.hz)))) : k), 1); /* the beach climbs into low dunes behind the parasols */
  c = mix(c, SAND, 1 - smooth(1.8 + south * 3.6 + dune, 3 + south * 4 + dune * 1.1, h + noise(x / 9, z / 9) * 1.2 + (fbm(x / 24 + 8, z / 24, 3) - 0.35) * 5 * south));
  if (h < 0.5) c = mix(c, SEA, smooth(0, -14, h));
  const mount = 1 - smooth(PEAK.r * 0.8, PEAK.r * 1.2, Math.hypot(x - PEAK.x, z - PEAK.z));
  c = mix(c, ROCK, Math.max(smooth(0.5, 0.85, slope), mount * smooth(45, 80, h + noise(x / 14, z / 14) * 14)));
  const alp = 1 - smooth(ALBA.r * 0.95, ALBA.r * 1.5, Math.hypot(x - ALBA.x, z - ALBA.z)); if (alp > 0) { c = mix(c, [0.38, 0.68, 0.26], alp * 0.7 * smooth(3, 7, h) * smooth(0.7, 0.4, slope)); c = mix(c, ROCK, alp * Math.max(smooth(0.55, 0.95, slope), smooth(38, 66, h + noise(x / 16, z / 16) * 20))); c = mix(c, SNOW, alp * smooth(0, 1, (h + noise(x / 13, z / 13) * 26 - 78) / 26 - smooth(0.9, 2, slope) * 0.75)); const l = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz); c = mix(c, [0.62, 0.6, 0.54], smooth(1.18, 1.04, l)); const bk = brookAt(x, z); if (bk) c = mix(c, [0.56, 0.54, 0.5], smooth(6.5, 3.5, bk.d)); }
  c = mix(c, SNOW, (1 - alp) * smooth(94, 104, h + noise(x / 11, z / 11) * 12) * (1 - 0.6 * smooth(0.9, 1.6, slope)));
  for (const p of PADS) if (p.ground === 'concrete' && Math.abs(x - p.x) < p.hx + (p.id === 'city' ? -16 : 2) && Math.abs(z - p.z) < p.hz + (p.id === 'city' ? -19 : 2)) c = CONC;
  const n = 0.93 + noise(x / 5, z / 5) * 0.14;
  return [clamp(c[0] * n, 0, 1), clamp(c[1] * n, 0, 1), clamp(c[2] * n, 0, 1)];
}

/** Loose sand, where no meadow grows. */
export const sandy = (x: number, z: number, h: number) => { if (z < 690) return false; const c = groundColor(x, z, h, 0); return c[0] - c[2] > 0.2 && c[0] > 0.72; };
export const buildGround = (scene: Scene, mats: Mats, lodNear: number) => [...groundCells(scene, mats, lodNear)].filter((m): m is Mesh => !!m);
/** Makes ground pieces one at a time, so a second island can be built while the game runs. */
export function* groundCells(scene: Scene, mats: Mats, lodNear: number, f: Field = MAIN, colour: (x: number, z: number, h: number, slope: number) => C = groundColor): Generator<Mesh | null> {
  const GRID = f.grid, heights = f.heights, X0 = f.cx - f.half, Z0 = f.cz - f.half;
  const col = new Uint8Array(GRID * GRID * 4), nor = new Int8Array(GRID * GRID * 4);
  for (let j = 0; j < GRID; j++) { if (f !== MAIN && j % 6 === 5) yield null; for (let i = 0; i < GRID; i++) {
    const k = j * GRID + i, gx = (heights[j * GRID + Math.min(GRID - 1, i + 1)] - heights[j * GRID + Math.max(0, i - 1)]) / (2 * CELL), gz = (heights[Math.min(GRID - 1, j + 1) * GRID + i] - heights[Math.max(0, j - 1) * GRID + i]) / (2 * CELL), L = Math.hypot(gx, 1, gz);
    nor[k * 4] = (-gx / L) * 127; nor[k * 4 + 1] = 127 / L; nor[k * 4 + 2] = (-gz / L) * 127;
    const c = colour(X0 + i * CELL, Z0 + j * CELL, heights[k], Math.hypot(gx, gz)); col[k * 4] = c[0] * 255; col[k * 4 + 1] = c[1] * 255; col[k * 4 + 2] = c[2] * 255; col[k * 4 + 3] = 255;
  } }
  const N = 64, e = scene.getEngine();
  const patch = (ci: number, cj: number, step: number) => {
    const m = N / step + 1, total = m * m + m * 4, P = new Float32Array(total * 3), Q = new Int8Array(total * 4), K = new Uint8Array(total * 4), U = new Float32Array(total * 2), I: number[] = []; let v = 0;
    const put = (a: number, b: number, drop: number) => { const i = ci * N + a * step, j = cj * N + b * step, k = j * GRID + i, x = X0 + i * CELL, z = Z0 + j * CELL; P.set([x, heights[k] - drop, z], v * 3); Q.set(nor.subarray(k * 4, k * 4 + 4), v * 4); K.set(col.subarray(k * 4, k * 4 + 4), v * 4); U.set([(x - f.cx) / 14, (z - f.cz) / 14], v * 2); return v++; };
    for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) put(a, b, 0);
    for (let b = 0; b < m - 1; b++) for (let a = 0; a < m - 1; a++) { const p = b * m + a; I.push(p, p + m, p + 1, p + 1, p + m, p + m + 1); }
    const skirt = (at: (t: number) => [number, number], flip: boolean) => { const s = v; for (let t = 0; t < m; t++) { const [a, b] = at(t); put(a, b, 1.2 * step); } for (let t = 0; t < m - 1; t++) { const [a, b] = at(t), [c, d] = at(t + 1), p = b * m + a, q = d * m + c; I.push(...(flip ? [p, q, s + t, q, s + t + 1, s + t] : [p, s + t, q, q, s + t, s + t + 1])); } };
    skirt((t) => [t, 0], true); skirt((t) => [t, m - 1], false); skirt((t) => [0, t], false); skirt((t) => [m - 1, t], true);
    const mesh = new Mesh(`g${f.cx}_${ci}_${cj}_${step}`, scene);
    mesh.setVerticesBuffer(new VertexBuffer(e, P, VertexBuffer.PositionKind, false), true, total);
    mesh.setVerticesBuffer(new VertexBuffer(e, Q, VertexBuffer.NormalKind, false, false, 4, false, 0, 3, VertexBuffer.BYTE, true, true));
    mesh.setVerticesBuffer(new VertexBuffer(e, K, VertexBuffer.ColorKind, false, false, 4, false, 0, 4, VertexBuffer.UNSIGNED_BYTE, true, true));
    mesh.setVerticesBuffer(new VertexBuffer(e, U, VertexBuffer.UVKind, false)); mesh.setIndices(I, total);
    mesh.material = mats.ground; mesh.hasVertexAlpha = false; mesh.receiveShadows = step === 1; mesh.isPickable = false; mesh.refreshBoundingInfo(); mesh.freezeWorldMatrix(); return mesh;
  };
  for (let cj = 0; cj < (GRID - 1) / N; cj++) for (let ci = 0; ci < (GRID - 1) / N; ci++) {
    const near = patch(ci, cj, 1); near.addLODLevel(lodNear, patch(ci, cj, 2)); near.addLODLevel(lodNear * 2, patch(ci, cj, 4)); yield near;
  }
}

export class Strip {
  constructor(private high: (x: number, z: number) => number = heightAt) {}
  P: number[] = []; U: number[] = []; I: number[] = [];
  /** Ribbon draped on the ground along a centre line. */
  ribbon(pts: V3[], width: number, lift: number, closed = false, tile = 12, offset = 0, across = 5) {
    const line: V3[] = [];
    pts.forEach((p, i) => { line.push(p); const q = pts[i + 1] ?? (closed ? pts[0] : null); if (q) line.push({ x: (p.x + q.x) / 2, y: 0, z: (p.z + q.z) / 2 }); });
    if (closed) line.push(line[0]);
    let v = 0; const s0 = this.P.length / 3, n = line.length;
    line.forEach((p, i) => {
      const a = i ? line[i - 1] : closed ? line[n - 2] : p, b = i < n - 1 ? line[i + 1] : closed ? line[1] : p, dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
      if (i) v += Math.hypot(p.x - line[i - 1].x, p.z - line[i - 1].z) / tile;
      for (let k = 0; k < across; k++) { const t = k / (across - 1), o = (t - 0.5) * width + offset, x = p.x - (dz / L) * o, z = p.z + (dx / L) * o; this.P.push(x, this.high(x, z) + lift, z); this.U.push(t, v); }
    });
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < across - 1; k++) { const a = s0 + i * across + k, b = a + across; this.I.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  rect(x0: number, z0: number, x1: number, z1: number, lift: number, tile = 12) {
    const s = this.P.length / 3; for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { this.P.push(x, this.high(x, z) + lift, z); this.U.push(x / tile, z / tile); } this.I.push(s, s + 2, s + 1, s, s + 3, s + 2);
  }
  disc(x: number, z: number, r: number, lift: number) {
    const s = this.P.length / 3; this.P.push(x, this.high(x, z) + lift, z); this.U.push(x / 12, z / 12);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; this.P.push(px, this.high(px, pz) + lift, pz); this.U.push(px / 12, pz / 12); this.I.push(s, s + 1 + ((i + 1) % 20), s + 1 + i); }
  }
  mesh(name: string, scene: Scene, mat: Mesh['material']) {
    const m = new Mesh(name, scene), v = new VertexData(); v.positions = this.P; v.indices = this.I; v.uvs = this.U; v.normals = this.P.map((_, i) => (i % 3 === 1 ? 1 : 0)); v.applyToMesh(m); m.material = mat; m.receiveShadows = true; m.isPickable = false; m.freezeWorldMatrix(); return m;
  }
}

const trimEnds = (pts: V3[], a: number, b: number) => {
  const cut = (p: V3[], d: number) => { p = [...p]; while (d > 0 && p.length > 1) { const L = Math.hypot(p[1].x - p[0].x, p[1].z - p[0].z); if (L > d) { const t = d / L; p[0] = { x: lerp(p[0].x, p[1].x, t), y: 0, z: lerp(p[0].z, p[1].z, t) }; break; } d -= L; p.shift(); } return p; };
  return cut(cut(pts, a).reverse(), b).reverse();
};
const isGrid = (id: string) => /^[csi]\d\d$/.test(id);

/** Runway, taxiways and aprons with their markings, and the road out to `road`. */
export function airportGround(plain: Strip, white: Strip, road = -470) {
  const { x, z0, z1, w } = RUNWAY;
  plain.rect(x - w / 2, z0, x + w / 2, z1, 0.05); plain.rect(TAXI.x - TAXI.w / 2, z0 + 30, TAXI.x + TAXI.w / 2, z1 - 30, 0.05);
  for (const z of [z0 + 40, 60, 240, z1 - 40]) plain.rect(x + w / 2, z - 10, TAXI.x - TAXI.w / 2, z + 10, 0.048);
  plain.rect(TAXI.x + TAXI.w / 2, -110, -520, 420, 0.046); plain.ribbon([-520, -512, -504, -496, -488, -480, -470].filter((q) => q <= road).concat(road === -470 ? [] : [road]).map((q) => ({ x: q, y: 0, z: 160 })), 24, 0.05, false, 12, 0, 7);
  for (let z = z0 + 50; z < z1 - 50; z += 24) white.rect(x - 0.6, z, x + 0.6, z + 13, 0.07);
  for (const z of [z0 + 8, z1 - 30]) for (let k = -5; k <= 5; k++) if (k) white.rect(x + k * 3.2 - 0.9, z, x + k * 3.2 + 0.9, z + 22, 0.07);
  for (const s of [-1, 1]) white.rect(x + s * (w / 2 - 1.2) - 0.25, z0, x + s * (w / 2 - 1.2) + 0.25, z1, 0.07);
}
export function buildRoadMeshes(scene: Scene, mats: Mats) {
  const out: Mesh[] = [], plain = new Strip(), white = new Strip();
  const street = new Map<string, Strip>();
  for (const r of roads) {
    const pts = trimEnds(r.pts, isGrid(r.a) ? 6 : 0, isGrid(r.b) ? 6 : 0);
    if (r.kind === 'dirt') { const s = new Strip(); s.ribbon(pts, r.width + 2, 0.06, false, 14); out.push(s.mesh(r.id, scene, mats.dirt)); continue; }
    if (r.kind === 'highway') { const s = new Strip(); s.ribbon(pts, r.width, 0.06, false, 12); out.push(s.mesh(r.id, scene, mats.highway)); }
    else { const k = r.a[0]; let s = street.get(k); if (!s) street.set(k, (s = new Strip())); s.ribbon(pts, r.width, 0.06); }
    // Zebra crossings where city streets meet junctions.
    for (const [id, p, q] of [[r.a, pts[0], pts[1]], [r.b, pts[pts.length - 1], pts[pts.length - 2]]] as const) if (id[0] === 'c' && isGrid(id) && r.kind === 'street') {
      const L = Math.hypot(q.x - p.x, q.z - p.z), dx = (q.x - p.x) / L, dz = (q.z - p.z) / L;
      for (let k = -4; k <= 4; k++) { const cx = p.x + dx * 2 - dz * k * 1.2, cz = p.z + dz * 2 + dx * k * 1.2, a = Math.abs(dx) * 1.3 + Math.abs(dz) * 0.32, b = Math.abs(dz) * 1.3 + Math.abs(dx) * 0.32; white.rect(cx - a, cz - b, cx + a, cz + b, 0.075); }
    }
  }
  for (const [k, s] of street) out.push(s.mesh('street_' + k, scene, mats.street));
  for (const n of Object.values(NODES)) { if (isGrid(n.id)) plain.rect(n.x - 6, n.z - 6, n.x + 6, n.z + 6, 0.062); else if (links[n.id].length > 2) plain.disc(n.x, n.z, 8, 0.075); }
  airportGround(plain, white);
  // Industrial yards and the raceway paddock.
  for (const ix of IND_X) void ix;
  plain.rect(400, -90, 800, -42, 0.05); plain.rect(330, -72, 402, -54, 0.055);
  out.push(plain.mesh('plain', scene, mats.plain), white.mesh('marks', scene, mats.marks));
  const tr = new Strip(); tr.ribbon(circuitLine, CIRCUIT_WIDTH, 0.08, true, 12); out.push(tr.mesh('circuit', scene, mats.track));
  return out;
}
