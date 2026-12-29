import { RawTexture, Texture, type Scene } from './babylon';
import { rng } from '../core/math';

/** Small repeating patterns made once at start-up. Looking one up is far cheaper than working noise out for every pixel. */
const N = 256;
const wrap = (i: number, n: number) => ((i % n) + n) % n;
/** Smooth noise that repeats after `per` cells. */
function soft(per: number, seed: number) { const r = rng(seed), g = Float32Array.from({ length: per * per }, r), s = per / N; return (x: number, y: number) => { const X = x * s, Y = y * s, i = Math.floor(X), j = Math.floor(Y); let f = X - i, h = Y - j; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h); const a = wrap(i, per), b = wrap(i + 1, per), c = wrap(j, per) * per, d = wrap(j + 1, per) * per; return (g[c + a] * (1 - f) + g[c + b] * f) * (1 - h) + (g[d + a] * (1 - f) + g[d + b] * f) * h; }; }
/** Distances to the nearest and second nearest of scattered points, repeating after `per` cells. */
function cells(per: number, seed: number) {
  const r = rng(seed), px = Float32Array.from({ length: per * per }, r), py = Float32Array.from({ length: per * per }, r), s = per / N;
  return (x: number, y: number, out: [number, number]) => { const X = x * s, Y = y * s, i = Math.floor(X), j = Math.floor(Y); let a = 9, b = 9; for (let v = j - 1; v <= j + 1; v++) for (let u = i - 1; u <= i + 1; u++) { const k = wrap(v, per) * per + wrap(u, per), dx = u + px[k] - X, dy = v + py[k] - Y, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; } out[0] = Math.sqrt(a); out[1] = Math.sqrt(b); };
}
const make = (d: Uint8Array, scene: Scene, name: string) => { const t = RawTexture.CreateRGBATexture(d, N, N, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE); t.name = name; t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 4; return t; };
let weaveT: RawTexture | null = null, rippleT: RawTexture | null = null;
/** Red: cloud banks. Green: billows. Blue: lacy foam. Alpha: fine soft noise. */
export function weave(scene: Scene) {
  if (weaveT) return weaveT; const d = new Uint8Array(N * N * 4), F = [4, 8, 16, 32, 64].map((p, i) => soft(p, 11 + i)), c6 = cells(6, 31), c13 = cells(13, 32), c27 = cells(27, 33), l11 = cells(11, 34), l23 = cells(23, 35), o: [number, number] = [0, 0];
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
    let f = 0, a = 0.5; for (const q of F) { f += q(x, y) * a; a *= 0.5; } c6(x, y, o); const b1 = 1 - Math.min(1, o[0]); c13(x, y, o); const b2 = 1 - Math.min(1, o[0]); c27(x, y, o); const b3 = 1 - Math.min(1, o[0]);
    d[i] = Math.max(0, Math.min(255, ((f / 0.97 - 0.5) * 1.5 + 0.5) * 170 + b1 * 85)); d[i + 1] = (b1 * 0.25 + b2 * 0.45 + b3 * 0.3) * 255;
    const wx = x + (F[2](x, y) - 0.5) * 22, wy = y + (F[2](y, x) - 0.5) * 22; l11(wx, wy, o); const e1 = 1 - Math.min(1, (o[1] - o[0]) * 2.6); l23(wx, wy, o); const e2 = 1 - Math.min(1, (o[1] - o[0]) * 2.4); d[i + 2] = Math.min(255, Math.max(e1, e2 * 0.8) * 200 + F[4](x, y) * 55); d[i + 3] = (F[3](x, y) * 0.6 + F[4](x, y) * 0.4) * 255;
  }
  return (weaveT = make(d, scene, 'weave'));
}
/** Slopes of small wind waves in red and green, their height in blue. */
export function ripples(scene: Scene) {
  if (rippleT) return rippleT; const r = rng(77), T = Float32Array.from({ length: 1024 }, (_, i) => Math.sin((i / 1024) * Math.PI * 2)), sx = new Float32Array(N * N), sy = new Float32Array(N * N), h = new Float32Array(N * N);
  for (let k = 0; k < 46; k++) { const a = (r() + r() + r() - 1.5) * 1.5, m = 1.5 + 25 * r() ** 1.8, kx = Math.round(Math.cos(a) * m), ky = Math.round(Math.sin(a) * m), L = Math.hypot(kx, ky); if (!L) continue; const amp = L ** -1.15, ph = Math.floor(r() * 1024); for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const p = (kx * x + ky * y) * 4 + ph, c = T[(p + 256) & 1023] * amp * L; sx[i] += kx / L * c; sy[i] += ky / L * c; h[i] += T[p & 1023] * amp; } }
  let q = 0, qh = 0; for (let i = 0; i < N * N; i++) { q += sx[i] ** 2 + sy[i] ** 2; qh += h[i] ** 2; } q = 40 / Math.sqrt(q / (N * N)); qh = 45 / Math.sqrt(qh / (N * N)); const d = new Uint8Array(N * N * 4), b = (v: number) => Math.max(0, Math.min(255, 127.5 + v)); for (let i = 0; i < N * N; i++) { d[i * 4] = b(sx[i] * q); d[i * 4 + 1] = b(sy[i] * q); d[i * 4 + 2] = b(h[i] * qh); d[i * 4 + 3] = 255; }
  return (rippleT = make(d, scene, 'ripples'));
}
