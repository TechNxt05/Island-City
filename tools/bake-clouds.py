"""Models the great heaped clouds of the sky once, from thousands of round puffs, and saves them as public/assets/tex/clouds.jpg.
Upper half: which way each spot faces in red and green, how light can reach it in blue. Lower half: how solid it is.
No photographs are used. Usage: python tools/bake-clouds.py"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

W, H = 4096, 512
rng = np.random.default_rng(8); r = rng.random
z = np.full((H, W), -1e9, np.float32); nx = np.zeros((H, W), np.float32); ny = np.zeros_like(nx); up = np.zeros_like(nx); a = np.zeros_like(nx)

def puff(x, y, dz, R, base, top, gx, gy, cw):
    y0, y1 = int(max(0, base, y - R)), int(min(H - 1, y + R)); xs = np.arange(int(x - R), int(x + R) + 2); ys = np.arange(y0, y1 + 1)
    if len(ys) < 1: return
    A, B = np.meshgrid(xs - x, ys - y); q = R * R - A * A - B * B; h = np.sqrt(np.maximum(q, 0)); ix = np.ix_(ys, xs % W); on = (q > 0) & (dz + h > z[ix])
    if not on.any(): return
    X = A / R * .55 + (xs[None, :] - gx) / cw * .75; Y = B / R * .55 + (ys[:, None] - gy) / (top - base) * .75; l = np.maximum(1, np.hypot(X, Y))
    for arr, v in ((z, dz + h), (nx, X / l), (ny, Y / l), (up, np.broadcast_to((ys[:, None] - base) / (top - base), X.shape)), (a, np.minimum(1, .1 + h / R * 2.6))): t = arr[ix]; t[on] = v[on]; arr[ix] = t

def cloud(cx, base, w, tall):
    top = min(H - 8, base + tall); n = 9 + int(w / 46); peaks = [(.2 + r() * .6, .55 + r() * .45, .12 + r() * .14) for _ in range(2 + int(r() * 2))]
    rise = lambda t: max(.14, *[h * np.exp(-((t - c) / s) ** 2) for c, h, s in peaks]) * np.sqrt(max(0, 1 - (2 * t - 1) ** 2)); g = (base, top, cx, base + tall * .4, w * .5)
    for i in range(n * 3):
        t = (i % n + r()) / n; e = rise(t); R = (.045 + .07 * r()) * w * (.45 + .55 * e) + 6; x = cx + (t - .5) * w; y = base + R * .35 + r() * max(0, e * (top - base) - R * 1.3); dz = (r() - .5) * w * .1; puff(x, y, dz, R, *g)
        for _ in range(10):
            b = r() * np.pi * 1.3 - .15 * np.pi; u = .72 + r() * .3; q = R * (.24 + r() * .26); px, py = x + np.cos(b) * R * u, y + np.sin(b) * R * u; puff(px, py, dz + R * (.1 + r() * .55), q, *g)
            if q > 5:
                for _ in range(5): c = r() * 6.283; puff(px + np.cos(c) * q * .85, py + np.sin(c) * q * .85, dz + R * (.15 + r() * .5), q * (.25 + r() * .28), *g)

for i in range(15): cloud((i + r() * .8) / 15 * W, 18 + r() * 34, 190 + r() * 260, 70 + r() * 90)
for i in range(7): z[z > -1e8] -= 400; cloud((i + .15 + r() * .7) / 7 * W, 44 + r() * 70, 330 + r() * 420, 170 + r() * 230)

def noise(s, seed):  # soft noise that meets itself left and right
    n = gaussian_filter(np.random.default_rng(seed).standard_normal((H, W)).astype(np.float32), (s, s), mode=('nearest', 'wrap')); return n / n.std()
def wrap(img, s): return gaussian_filter(img, (s, s), mode=('nearest', 'wrap'))
# Crease depth: spots that lie deeper than their surroundings get less light.
solid = (a > 0).astype(np.float32); zz = np.where(a > 0, z, 0); crease = np.zeros_like(a)
for s in (5, 14, 34): k = wrap(solid, s) + 1e-4; crease += np.clip((wrap(zz, s) / k - zz) / (s * 1.6), 0, 1) / 3
light = np.clip((.35 + .65 * np.clip(up * 1.6, 0, 1)) * (1 - 1.1 * crease), 0, 1)
# Ragged edges: everything is pushed about by noise of several sizes, more so for the fine grain.
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); dx = noise(9, 1) * 3.2 + noise(3.2, 2) * 1.9 + noise(1.3, 3) * .9; dy = noise(9, 4) * 3.2 + noise(3.2, 5) * 1.9 + noise(1.3, 6) * .9
warp = lambda m: map_coordinates(m, (np.clip(yy + dy, 0, H - 1), (xx + dx) % W), order=1, mode='nearest')
nx, ny, light, a = [warp(m) for m in (nx * solid, ny * solid, light * solid, a)]; solid = warp(solid)
s = 1.5; k = wrap(solid, s) + 1e-3; far = wrap(solid, 12) + 1e-3; mix = np.clip(solid * 3, 0, 1); f = lambda m: wrap(m, s) / k * mix + wrap(m, 12) / far * (1 - mix)
nx, ny, light = f(nx), f(ny), f(light)
a = np.clip(wrap(a, 1.3) * 1.25 - .12 + noise(2.2, 7) * .07 * (1 - wrap(a, 4)), 0, 1) * (wrap(solid, 3) > .02); a *= np.clip((H - 1 - yy) / 8, 0, 1)
top = np.dstack([127.5 + nx * 127, 127.5 + ny * 127, light * 255]); out = np.vstack([top, np.repeat(a[..., None] * 255, 3, 2)])
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets', 'tex', 'clouds.jpg'); Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(p, quality=80, subsampling=0); print(os.path.getsize(p) // 1024, 'KB')
