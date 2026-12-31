import { GLASS, GLOW, PAINT, type Part, type RGB } from './geo';
import { part, partKeys } from './models';
import { DEFS } from '../entities/vehicleDefs';
import { hex } from './geo';
import { FIT, type PartId, type WeaponId } from '../game/weapons';

/** One piece of a model to draw: where it sits, and what colour its paint is. */
interface Piece { p: Part; at?: number[]; s?: readonly number[]; paint?: RGB }
type Axes = [right: number[], up: number[], out: number[]];
/** Which way the camera looks: turned around the upright axis, then tilted down. */
const turned = (yaw: number, pitch: number): Axes => { const c = Math.cos(yaw), s = Math.sin(yaw), p = Math.cos(pitch), q = Math.sin(pitch); return [[c, 0, -s], [-s * q, p, -c * q], [s * p, q, c * p]]; };

/** Draws model pieces into a picture on the processor, a triangle at a time. Used once per item for shop cards and the weapon wheel, so nothing has to be downloaded. */
export function draw(list: Piece[], [R, U, O]: Axes, w: number, h: number, /** Extra light for dark things. */ lift = 0): HTMLCanvasElement {
  const W = w * 2, H = h * 2, V = list.map(({ p, at = [0, 0, 0], s = [1, 1, 1] }) => { const n = p.pos.length / 3, v = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = p.pos[i * 3] * s[0] + at[0], y = p.pos[i * 3 + 1] * s[1] + at[1], z = p.pos[i * 3 + 2] * s[2] + at[2]; v[i * 3] = x * R[0] + y * R[1] + z * R[2]; v[i * 3 + 1] = x * U[0] + y * U[1] + z * U[2]; v[i * 3 + 2] = x * O[0] + y * O[1] + z * O[2]; } return v; });
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const v of V) for (let i = 0; i < v.length; i += 3) { x0 = Math.min(x0, v[i]); x1 = Math.max(x1, v[i]); y0 = Math.min(y0, v[i + 1]); y1 = Math.max(y1, v[i + 1]); }
  const k = Math.min((W * 0.94) / (x1 - x0), (H * 0.9) / (y1 - y0)), ox = W / 2 - ((x0 + x1) / 2) * k, oy = H / 2 + ((y0 + y1) / 2) * k, deep = new Float32Array(W * H).fill(-1e9), img = new ImageData(W, H), px = img.data;
  list.forEach(({ p, paint }, n) => {
    const v = V[n], N = p.nor, stride = N.length / (p.pos.length / 3), C = p.col;
    for (let t = 0; t < p.idx.length; t += 3) {
      const a = p.idx[t], b = p.idx[t + 1], c = p.idx[t + 2], ax = v[a * 3] * k + ox, ay = oy - v[a * 3 + 1] * k, bx = v[b * 3] * k + ox, by = oy - v[b * 3 + 1] * k, cx = v[c * 3] * k + ox, cy = oy - v[c * 3 + 1] * k, area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(area) < 1e-6) continue;
      const l = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), r = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), top = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), low = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      for (let y = top; y <= low; y++) for (let x = l; x <= r; x++) {
        const X = x + 0.5, Y = y + 0.5, f = ((bx - X) * (cy - Y) - (cx - X) * (by - Y)) / area, g = ((cx - X) * (ay - Y) - (ax - X) * (cy - Y)) / area, e = 1 - f - g; if (f < -1e-4 || g < -1e-4 || e < -1e-4) continue;
        const z = v[a * 3 + 2] * f + v[b * 3 + 2] * g + v[c * 3 + 2] * e, o = y * W + x; if (z <= deep[o]) continue; deep[o] = z;
        const q = (j: number) => N[a * stride + j] * f + N[b * stride + j] * g + N[c * stride + j] * e, nx = q(0), ny = q(1), nz = q(2), L = Math.hypot(nx, ny, nz) || 1; let u = (nx * R[0] + ny * R[1] + nz * R[2]) / L, m = (nx * U[0] + ny * U[1] + nz * U[2]) / L, d = (nx * O[0] + ny * O[1] + nz * O[2]) / L; if (d < 0) { u = -u; m = -m; d = -d; }
        const tag = C[a * 4 + 3], own = tag === PAINT && paint, base = own ? paint : [C[a * 4] * f + C[b * 4] * g + C[c * 4] * e, C[a * 4 + 1] * f + C[b * 4 + 1] * g + C[c * 4 + 1] * e, C[a * 4 + 2] * f + C[b * 4 + 2] * g + C[c * 4 + 2] * e], sun = Math.max(0, -u * 0.45 + m * 0.72 + d * 0.53), rim = Math.pow(1 - d, 3), shine = Math.pow(sun, own || tag === GLASS ? 40 : 16) * (own || tag === GLASS ? 150 : 60), sky = tag === GLASS ? 0.35 : 0.42 + 0.2 * m + sun * 0.72;
        for (let j = 0; j < 3; j++) px[o * 4 + j] = tag === GLOW ? base[j] : (tag === GLASS ? [40, 52, 66][j] + Math.max(0, m) * 90 : (base[j] + lift * (90 - base[j] * 0.35)) * sky) + shine + rim * [70, 78, 92][j] * (1 + lift); px[o * 4 + 3] = 255;
      }
    }
  });
  const big = document.createElement('canvas'); big.width = W; big.height = H; big.getContext('2d')!.putImageData(img, 0, 0); const out = document.createElement('canvas'); out.width = w; out.height = h; const c = out.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(big, 0, 0, w, h); return out;
}

const made = new Map<string, string>(), keep = (id: string, f: () => HTMLCanvasElement) => { let u = made.get(id); if (u == null) { try { u = f().toDataURL(); } catch (e) { console.warn('No picture of', id, e); u = ''; } made.set(id, u); } return u; };
/** Side view of a weapon with the muzzle to the right, or an empty text when there is none. */
export const weaponPicture = (id: WeaponId, parts: PartId[] = []) => (id === 'fists' ? '' : keep(`gun ${id} ${parts.join()}`, () => { const n = 'gun/' + id, blade = id === 'bat' || id === 'machete', f = FIT[id], list: Piece[] = partKeys(n).filter((k) => k !== 'low' && !(k === 'sight' && parts.includes('scope'))).map((k) => ({ p: part(n, k) })); if (f) for (const q of parts) { const at = q === 'suppressor' ? f.muzzle : q === 'foregrip' ? f.under : q === 'bigmag' ? undefined : f.top; if (at) list.push({ p: part('gun/' + q, 'body'), at: [-at[0], 0, at[1]] }); } return draw(list, blade ? [[0.42, 0, 0.91], [-0.91, 0, 0.42], [0, 1, 0]] : [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], 260, blade ? 130 : 110, blade ? 0 : 0.62); }));
/** A vehicle seen from the front corner. */
export const vehiclePicture = (id: string, paint?: string | null) => keep(`car ${id} ${paint ?? ''}`, () => {
  const d = DEFS[id], bike = d.built && d.cls === 'bike', name = bike ? 'auto/' + d.built : d.model && partKeys(d.model).length ? d.model : 'craft/' + id, keys = partKeys(name), s = (!bike && d.scale) || [1, 1, 1], tone = hex(paint ?? (bike ? '#2f6fd0' : d.cls === 'sub' ? '#f0b429' : d.cls === 'air' ? '#d8433f' : '#2f6fd0')); if (!keys.length) throw new Error('no model');
  const list = keys.filter((k) => !/^(low|body\d|driver|disc|blur)/.test(k) && !(bike && k === 'tyre')).map((k): Piece => { const p = part(name, k), a = p.pivot ?? [0, 0, 0]; return { p, s, at: k === 'body' || k === 'glass' ? undefined : a.map((v, i) => v * s[i]), paint: tone }; }); if (bike) for (const z of [0.74, -0.74]) list.push({ p: part(name, 'tyre'), at: [0, 0.33, z] });
  return draw(list, turned(0.62, 0.2), 320, 170);
});
/** Fills in pictures one at a time, so opening a long list never makes the game wait. */
export function fillPictures(root: HTMLElement) { const list = [...root.querySelectorAll<HTMLImageElement>('img[data-car]')], next = () => { const i = list.shift(); if (!i || !root.isConnected) return; const u = vehiclePicture(i.dataset.car!, i.dataset.paint); if (u) i.src = u; else i.remove(); setTimeout(next); }; setTimeout(next); }
