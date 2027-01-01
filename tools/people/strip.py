"""Cricket kit, sunglasses, caps and trimmed beards for the character creator (used by kit.py). Everything here is drawn or
modelled by this file; the shirt under the jerseys is the CC BY polo shirt that the creator already has."""
import numpy as np
from shape import Part, near, ramp, METAL, PATENT, CLOTH, RUBBER
from body import BONES

# ---- jerseys: the art is laid on the shirt from the front and from behind, whatever way its picture was cut
def spread(P, F, uv, n):
    """Where on the body every spot of a picture lies, and which way it faces."""
    at = np.zeros((n, n, 3), 'f4'); nor = np.zeros((n, n, 3), 'f4'); have = np.zeros((n, n), bool); a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; fn = np.cross(b - a, c - a); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, F[:, k], fn)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    for f, t in zip(F, uv * n):
        lo, hi = np.maximum(np.floor(t.min(0)).astype(int) - 2, 0), np.minimum(np.ceil(t.max(0)).astype(int) + 2, n); d = (t[1, 1] - t[2, 1]) * (t[0, 0] - t[2, 0]) + (t[2, 0] - t[1, 0]) * (t[0, 1] - t[2, 1])
        if (hi <= lo).any() or abs(d) < 1e-9: continue
        x, y = np.meshgrid(np.arange(lo[0], hi[0]) + .5, np.arange(lo[1], hi[1]) + .5); u = ((t[1, 1] - t[2, 1]) * (x - t[2, 0]) + (t[2, 0] - t[1, 0]) * (y - t[2, 1])) / d; v = ((t[2, 1] - t[0, 1]) * (x - t[2, 0]) + (t[0, 0] - t[2, 0]) * (y - t[2, 1])) / d; w = 1 - u - v; e = 1.5 / max(np.sqrt(abs(d)), 1); m = (u > -e) & (v > -e) & (w > -e); s = (slice(lo[1], hi[1]), slice(lo[0], hi[0])); m &= ~have[s] | ((u >= 0) & (v >= 0) & (w >= 0))
        at[s][m] = (u[..., None] * P[f[0]] + v[..., None] * P[f[1]] + w[..., None] * P[f[2]])[m]; nor[s][m] = (u[..., None] * N[f[0]] + v[..., None] * N[f[1]] + w[..., None] * N[f[2]])[m]; have[s] |= m
    return at, nor, have
def words(rows, size=(900, 900)):
    """Letters and numbers as a mask: rows of (text, height of its middle, cap height, widest) in shares of the picture."""
    from PIL import Image, ImageDraw, ImageFont; i = Image.new('L', size, 0)
    for text, y, tall, wide in rows:
        f = ImageFont.truetype('arialbd.ttf', 400); b = f.getbbox(text); g = Image.new('L', (b[2] - b[0], b[3] - b[1]), 0); ImageDraw.Draw(g).text((-b[0], -b[1]), text, font=f, fill=255); h = int(tall * size[1]); w = min(int(g.width * h / g.height), int(wide * size[0])); g = g.resize((w, h), Image.LANCZOS); i.paste(g, ((size[0] - w) // 2, int(y * size[1]) - h // 2), g)
    return i
def lift(mask, x, y):
    """The mask's strength at places given from 0 to 1."""
    a = np.asarray(mask).astype('f4') / 255; h, w = a.shape; u, v = np.clip(x * w - .5, 0, w - 1.001), np.clip(y * h - .5, 0, h - 1.001); i, j = u.astype(int), v.astype(int); p, q = u - i, v - j; r = (a[j, i] * (1 - p) + a[j, i + 1] * p) * (1 - q) + (a[j + 1, i] * (1 - p) + a[j + 1, i + 1] * p) * q; return r * (x > 0) * (x < 1) * (y > 0) * (y < 1)
SRGB = lambda *c: np.array(c, float)
TEAMS = {
 'india': dict(body=SRGB(22, 86, 182), dark=SRGB(16, 58, 134), trim=SRGB(240, 110, 32), edge=SRGB(244, 244, 240), front=[('INDIA', .5, .30, .95)], ink=SRGB(242, 112, 34), halo=SRGB(246, 246, 242), back=SRGB(246, 246, 242), rim=SRGB(240, 110, 32)),
 'csk': dict(body=SRGB(248, 200, 22), dark=SRGB(28, 44, 104), trim=SRGB(226, 74, 32), edge=SRGB(28, 44, 104), front=[('CHENNAI', .5, .24, .98)], ink=SRGB(28, 44, 104), halo=SRGB(255, 226, 110), back=SRGB(28, 44, 104), rim=SRGB(255, 226, 110)),
}
def jersey(P, F, uv, team, n=1024, seed=5):
    """The picture of a jersey. P: the shirt on a body, F its triangles, uv the corner places with the top row first."""
    from PIL import Image, ImageFilter; T = TEAMS[team]; at, nor, have = spread(P, F, uv, n); x, y, z = at[..., 0], at[..., 1], at[..., 2]; front = nor[..., 2] > 0; lo, hi = P[:, 1].min(), P[:, 1].max(); mid = P[np.abs(P[:, 0]) < .05]; neck = mid[mid[:, 2] < np.median(mid[:, 2]), 1].max(); chest = neck - .20; zc = (P[:, 2].min() + P[:, 2].max()) / 2; ax = np.abs(x)
    col = np.tile(T['body'], (n, n, 1)); mix = lambda c, k: col + (c - col) * np.clip(k, 0, 1)[..., None]; body = ramp(chest + .19 - y, 0, .02) * 0 + 1
    side = ramp(.045 - np.abs(z - (zc - .01)), 0, .006) * ramp(chest - .03 - y, 0, .02); col = mix(T['dark'], side); line = ramp(.0045 - np.abs(np.abs(z - (zc - .01)) - .049), 0, .002) * ramp(chest - .03 - y, 0, .02); col = mix(T['trim'], line)  # panels under the arms
    yoke = np.abs(z - zc + .015) < .016; top = nor[..., 1] > .35; col = mix(T['dark'], (yoke & top & (ax > .085)) * 1.0); col = mix(T['trim'], ((np.abs(np.abs(z - zc + .015) - .020) < .004) & top & (ax > .085)) * 1.0)  # along the shoulders
    reach = P[:, 0].max(); d = np.linalg.norm(np.stack([ax - .16, y - (neck - .03)], -1), axis=-1); rim = np.percentile(np.linalg.norm(np.stack([np.abs(P[:, 0]) - .16, P[:, 1] - (neck - .03)], -1), axis=-1)[np.abs(P[:, 0]) > reach - .03], 50) if reach > .2 else 9; cuff = (ax > .20) & (d > rim - .022); col = mix(T['dark'], cuff * 1.0); col = mix(T['trim'], ((ax > .20) & (np.abs(d - rim + .025) < .004)) * 1.0)
    r = np.hypot(x, z - (zc - .02)); col = mix(T['dark'], ramp(.080 - r, 0, .006) * (y > neck - .035))  # inside of the collar
    def put(rows, cx, cy, w, h, side, ink, halo, k=.0034):
        nonlocal col
        m = words(rows, (900, int(900 * h / w))); u = (x - cx) / w * side + .5; v = (cy - y) / h + .5; on = (front if side > 0 else ~front) & (ax < .19); o = m.filter(ImageFilter.MaxFilter(2 * int(k / w * 900) + 1)); col = mix(halo, lift(o, u, v) * on); col = mix(ink, lift(m, u, v) * on)
    put(T['front'], 0, chest - .055, .27, .20, 1, T['ink'], T['halo']); put([('7', .5, .9, .9)], -.075, chest + .045, .045, .05, 1, T['back'], T['rim'], .0018)
    put([('DHONI', .5, .72, .98)], 0, chest + .062, .23, .055, -1, T['back'], T['body'], .001); put([('7', .5, .92, .9)], 0, chest - .085, .17, .20, -1, T['back'], T['rim'])
    cx, cy = x - .078, y - (chest + .045); e = np.hypot(cx, cy); a = np.arctan2(cx, cy); star = .0085 * (1 + .55 * np.cos(5 * a)); crest = front & (e < .019); col = mix(T['dark'] * .7, crest * 1.0); col = mix(SRGB(236, 196, 96), (front & (np.abs(e - .0165) < .0022)) * 1.0); col = mix(SRGB(236, 196, 96), (front & (e < star)) * 1.0)  # a plain star in a ring
    g = np.random.default_rng(seed).normal(0, 1, (n, n)); weave = 1 + .018 * g + .02 * np.sin(np.arange(n) * np.pi / 2)[None, :]; col = np.clip(col * weave[..., None], 0, 255); i = Image.fromarray(col.astype('u1')); hole = ~have; b = np.asarray(i.filter(ImageFilter.GaussianBlur(5))).copy(); c = np.asarray(i).copy(); c[hole] = T['body']; return Image.fromarray(c)

# ---- sunglasses, modelled in the units of the standard body (a tenth of a metre)
def tube(path, r, k=8, closed=False):
    path = np.asarray(path, float); n = len(path); d = np.roll(path, -1, 0) - np.roll(path, 1, 0) if closed else np.gradient(path, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); up = np.array([0, .12, 1.0]) if closed else np.array([0, 1.0, .05]); s = np.cross(d, up); s /= np.linalg.norm(s, axis=1, keepdims=True); t = np.cross(s, d); a = np.linspace(0, 2 * np.pi, k, endpoint=False); r = np.broadcast_to(np.asarray(r, float), (n,)) if np.ndim(r) < 2 else r
    ra, rb = (r[:, 0], r[:, 1]) if np.ndim(r) == 2 else (r, r); C = (path[:, None] + s[:, None] * np.cos(a)[None, :, None] * ra[:, None, None] + t[:, None] * np.sin(a)[None, :, None] * rb[:, None, None]).reshape(-1, 3); F = []
    for i in range(n if closed else n - 1):
        for j in range(k): A, B, D, E = i * k + j, i * k + (j + 1) % k, (i + 1) % n * k + (j + 1) % k, (i + 1) % n * k + j; F += [[A, D, B], [A, E, D]]
    if not closed: C = np.vstack([C, path[:1], path[-1:]]); F += [[n * k, j, (j + 1) % k] for j in range(k)] + [[n * k + 1, (n - 1) * k + (j + 1) % k, (n - 1) * k + j] for j in range(k)]
    return C, np.array(F)
STYLES = {  # outline of the right lens as (across, up), how it wraps, metal or plastic, frame colour, lens colour, thickness of the rim
 'aviator': (lambda a: (np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .9 * (.245 + .02 * np.sin(a)), np.where(np.sin(a) > 0, .125, .225) * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .85 + .0), .30, METAL, (.80, .60, .26), (.030, .036, .030), .0095),
 'wayfarer': (lambda a: (np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .62 * (.235 + .022 * np.sin(a)), np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .62 * .165), .30, PATENT, (.016, .016, .019), (.022, .022, .026), .028),
 'sporty': (lambda a: (np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .7 * .265 + .015, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .75 * (.125 + .030 * np.cos(a) * -1)), .62, PATENT, (.62, .035, .03), (.02, .05, .16), .015),
 'moon': (lambda a: (np.cos(a) * .200, np.sin(a) * .200), .26, METAL, (.10, .10, .11), (.085, .035, .016), .0105),
}
EYE = (.312, 7.262); FRONT = 1.600
class Tie:
    """Hangs a piece on both temples and the bridge of the nose, so it stays rigid while a face changes."""
    def __init__(s, P, base, skin):
        ids = np.unique(skin); at = lambda c: int(ids[np.argmin(((base[ids] - c) ** 2).sum(1))]); s.L, s.R, s.N = at([.70, 7.28, .95]), at([-.70, 7.28, .95]), at([0, 7.24, 1.50]); s.base = base; s.scale = [(3924, 10589, 3.1474), (1524, 4370, 5.7236), (1892, 3946, 1.9557)]
    def hang(s, C): u = np.clip(np.abs(C[:, 0]) / .70, 0, 1); left = C[:, 0] > 0; s.I = np.tile([s.N, s.L, s.R], (len(C), 1)); s.W = np.stack([1 - u, u * left, u * ~left], 1)
def shades(style):
    def make(s):
        out, wrap, kind, frame, glass, thick = STYLES[style]; P, base = s.P, s.h.base; T = Tie(P, base, s.skin.src if hasattr(s.skin, 'src') else np.arange(len(s.skin.C))); near_eye = (np.abs(base[:, 0]) < .8) & (np.abs(base[:, 1] - 7.26) < .15) & (base[:, 2] > .8) & (base[:, 2] < 1.7); o = np.median((P - base * .1)[near_eye], 0); parts = []
        z = lambda x: FRONT - wrap * np.asarray(x) ** 2
        a = np.linspace(0, 2 * np.pi, 44, endpoint=False); ox, oy = out(a); w = np.max(ox)
        for sg in (1, -1):
            X, Y = sg * (EYE[0] + ox), EYE[1] + oy; rim = np.stack([X, Y, z(X)], 1); C, F = tube(rim, thick, 7, True); parts.append((C, F if sg > 0 else F, frame, kind))
            mid = np.array([sg * EYE[0], EYE[1]]); L = [np.append(mid, z(mid[0]) + .012)]
            for k in (.4, .75, 1.0): q = mid + (np.stack([X, Y], 1) - mid) * k; L += list(np.column_stack([q, z(q[:, 0]) + .012 * (1 - k ** 2)]))
            L = np.array(L); n = len(a); F = [[0, 1 + j, 1 + (j + 1) % n] for j in range(n)] + [t for i in (0, 1) for j in range(n) for A, B, D, E in [(1 + i * n + j, 1 + i * n + (j + 1) % n, 1 + (i + 1) * n + (j + 1) % n, 1 + (i + 1) * n + j)] for t in ([A, E, D], [A, D, B])]; F = np.array(F); F = F if sg > 0 else F[:, ::-1]; parts.append((L, F, glass, PATENT)); parts.append((L - [0, 0, .006], F[:, ::-1], glass, PATENT))
            hx = EYE[0] + w; hy = EYE[1] + (.075 if style != 'moon' else .03); arm = np.array([[hx - .01, hy, float(z(hx)) - .01], [hx + .06, hy, float(z(hx)) - .09], [.735, hy + .005, 1.05], [.800, hy, .62], [.808, hy - .03, .44], [.800, hy - .15, .31], [.785, hy - .27, .25]]); t = np.linspace(0, len(arm) - 1, 26); arm = np.stack([np.interp(t, range(len(arm)), arm[:, i]) for i in range(3)], 1)
            for _ in range(2): arm[1:-1] = (arm[:-2] + 2 * arm[1:-1] + arm[2:]) / 4
            wide = {'wayfarer': (.012, .034), 'sporty': (.011, .030)}.get(style, (.009, .012)); C, F = tube(arm * [sg, 1, 1], np.tile(wide, (len(arm), 1)), 7); parts.append((C, F, frame, kind))
        inner = EYE[0] - np.max(-ox); t = np.linspace(-1, 1, 11); bow = lambda y, lift_: np.stack([t * (inner + .01), y + lift_ * (1 - t ** 2), z(t * inner) + .012 * (1 - t ** 2)], 1); C, F = tube(bow(EYE[1] + (.045 if style != 'aviator' else .02), .02), thick * 1.1, 7); parts.append((C, F, frame, kind))
        if style == 'aviator': C, F = tube(np.stack([t * (inner + .10), EYE[1] + .118 + .004 * (1 - t ** 2), z(t * (inner + .1))], 1), thick, 7); parts.append((C, F, frame, kind))
        allC = []
        for C, F, col, kd in parts:
            v = np.cross(C[F[:, 1]] - C[F[:, 0]], C[F[:, 2]] - C[F[:, 0]]); vol = (C[F[:, 0]] * v).sum(); F = F[:, ::-1] if len(F) != 220 and vol < 0 else F; W = np.zeros((len(C), 20)); W[:, BONES.index('Head')] = 1; p = Part(C * .1 + o, C, W, F, col, kd, 0); p.keep, p.far = 1, .16 if kd == PATENT else .0; s.parts.append(p); allC.append(C)
        T.hang(np.vstack(allC)); s.tie = T
    return make

# ---- caps
PEAKED = lambda C: 7.50 + .06 * (C[:, 2] - .5)
def cap(col, crest=(.86, .68, .30)):
    def make(s):
        s.dome(PEAKED, .0115, col, CLOTH, 0, .066, .001, soft=8, crown=.004); H = s.parts[-2] if len(s.parts) > 1 else s.parts[-1]; top = s.parts[0].P[np.argmax(s.parts[0].P[:, 1])] if s.parts else None
        s.box([0, 7.98, 1.42], [.095, .095, .02], crest, METAL, snap=.0125, bone='Head', round_=.9)
    return make
MAKERS = {**{'*' + k: shades(k) for k in STYLES}, '*bluecap': cap((.020, .115, .46)), '*yellowcap': cap((.86, .50, .012), (.03, .05, .16))}

# ---- trimmed beards, painted on the skin. x, y, z: places on the standard body
def beards(x, y, z, have, r):
    from PIL import Image, ImageFilter; n = x.shape[0]; dy = y - 6.607; lip = np.hypot(x / .30, dy / np.where(dy > 0, .125, .14)); skin = have & (z > .42); noise = lambda a, b: np.asarray(Image.fromarray((r.random((n, n)) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(a)).resize((n, max(1, n // b))).resize((n, n), Image.BICUBIC)).astype(float) / 255
    g = noise(.8, 3); g = np.clip((g - g.mean()) / g.std() * .15 + .88, 0, 1); off = ramp(lip, 1.02, 1.14)
    cheek = np.interp(x, [0, .28, .40, .56, .70, .80], [6.90, 6.87, 6.76, 6.84, 7.06, 7.34]); jaw = ramp(cheek - y, 0, .07) * ramp(y, 6.03, 6.17) * np.where(x > .60, ramp(z, .50, .60), 1); burn = ramp(x, .62, .67) * ramp(z, .52, .60) * ramp(1.02 - z, 0, .10) * ramp(7.45 - y, 0, .10) * ramp(y, 6.6, 6.7)
    tash = ramp(.335 - x, 0, .05) * ramp(y - (6.675 - np.maximum(0, x - .20) * .75), 0, .02) * ramp(6.865 - .12 * x - y, 0, .045) * (z > 1.1); chin = ramp(.30 - np.hypot(x, (y - 6.33) * 1.05), 0, .06) * (z > .95); bars = ramp(.052 - np.abs(x - .315), 0, .025) * ramp(6.76 - y, 0, .04) * ramp(y, 6.30, 6.36) * (z > 1.0); soul = ramp(.055 - x, 0, .03) * ramp(6.50 - y, 0, .02) * ramp(y, 6.3, 6.4)
    philtrum = 1 - .35 * ramp(.035 - x, 0, .02) * (y > 6.7); below = 1 - .55 * ramp(.10 - np.hypot((x - .16) / 1.2, y - 6.44), 0, .05); full = np.maximum(np.maximum(jaw * below, burn * .9), tash * philtrum) * off * skin
    white = noise(.6, 5); white = np.clip((white - np.percentile(white, 60)) * 9, 0, 1) * full * (.40 + .75 * ramp(.42 - x, 0, .3) * ramp(6.62 - y, 0, .15))
    return {'trim': full * g, 'tash': tash * philtrum * off * skin * g, 'goat': np.maximum.reduce([tash * philtrum, chin, bars, soul]) * off * skin * g, 'grey': white}

def light(s, eye, most=900):
    """A pair of sunglasses as plain numbers, in tenths of a millimetre from the point between the eyes, for people who are not made in the creator."""
    n = sum(len(p.F) for p in s.parts); out = []
    for p in s.parts:
        q = p.simplify(min(1, most / n)); c = np.where(q.col <= .0031308, q.col * 12.92, 1.055 * np.maximum(q.col, 1e-9) ** (1 / 2.4) - .055); out.append({'c': [int(v) for v in (c * 255).round()], 'm': int(q.kind == METAL), 'p': ((q.P - eye) * 1e4).round().astype(int).ravel().tolist(), 'i': q.F.ravel().tolist()})
    return out

def mix(cast, kit):
    """Pictures made out of ones the game already has: a warm brown skin, dark eyes, and smooth trousers for cricket."""
    from PIL import Image; rd = lambda f: np.asarray(Image.open(f).convert('RGB')).astype(float); wr = lambda a, f, q: Image.fromarray(np.clip(a, 0, 255).astype('u1')).save(f, 'WEBP', quality=q, method=6)
    for out, a, b, k in (('mixed_male', 'young_caucasian_male', 'middleage_african_male', .66), ('mixed_female', 'onlytheghosts_young_eurasian_female', 'cutoff3d_indian_female_enhanced', .55)): wr((rd(f'{cast}/skin-{a}.webp') * (1 - k) + rd(f'{cast}/skin-{b}.webp') * k) * [1.02, .99, .94], f'{cast}/skin-{out}.webp', 86)
    e = rd(f'{kit}/eye-brown.webp'); g = e.mean(-1, keepdims=True); wr(np.where(g > 150, e, (g * .55 + e * .45) * [.72, .62, .55]), f'{kit}/eye-dark.webp', 88); t = rd(f'{kit}/trousers.webp'); m = np.median(t.reshape(-1, 3), 0); wr(m + (t - m) * .28, f'{kit}/pitch.webp', 84)
