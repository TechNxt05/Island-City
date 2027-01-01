"""Music and surroundings for the films, made from nothing but numbers, so nobody else owns any of it."""
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
R = 44100; rng = np.random.default_rng(7)
def lp(x, f, o=2): return sosfilt(butter(o, min(f, R * .45), 'low', fs=R, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=R, output='sos'), x)
def bp(x, a, b): return sosfilt(butter(2, [a, b], 'band', fs=R, output='sos'), x)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def env(n, a, d): t = np.arange(n) / R; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d)
def saw(f, n, det=0): t = np.arange(n) / R; return sum(np.sin(2 * np.pi * f * (1 + det) * k * t + k) / k for k in range(1, int(min(14, 9000 / f)) + 1))
_memo = {}
def memo(k, f):
    if k not in _memo: _memo[k] = f()
    return _memo[k]
def pad(notes, n):
    t = np.arange(n) / R; a = np.minimum(1, t / .5) * np.minimum(1, (n / R - t) / .6).clip(0); L = np.zeros(n); Q = np.zeros(n)
    for m in notes: L += saw(hz(m), n, .0021); Q += saw(hz(m), n, -.0023)
    return np.stack([lp(L, 1500) * a, lp(Q, 1500) * a]) * .05
def pluck(m, d=.42): n = int(R * 1.3); t = np.arange(n) / R; f = hz(m); return (np.sin(2 * np.pi * f * t) + .45 * np.sin(4 * np.pi * f * t) * np.exp(-t * 9) + .2 * np.sin(6 * np.pi * f * t) * np.exp(-t * 16)) * env(n, .004, d) * .17
def bass(m, L): n = int(R * L); t = np.arange(n) / R; f = hz(m); return lp(np.sin(2 * np.pi * f * t) + .5 * saw(f, n), 420) * np.minimum(1, t / .01) * np.minimum(1, (L - t) / .04).clip(0) * .3
def kick(): n = int(R * .36); t = np.arange(n) / R; return np.sin(2 * np.pi * (46 * t + 24 * (1 - np.exp(-t * 32)) / 7)) * np.exp(-t * 9.5) * .85
def clap(): n = int(R * .24); return bp(rng.standard_normal(n), 900, 5200) * env(n, .002, .06) * .5
def hat(d=.03): n = int(R * .12); return hp(rng.standard_normal(n), 7000) * env(n, .001, d) * .14
def rise(L): n = int(R * L); k = np.linspace(0, 1, n); return hp(rng.standard_normal(n), 2200) * k ** 2.4 * .13
def boom(): n = int(R * 2.4); t = np.arange(n) / R; return (np.sin(2 * np.pi * (34 * t + 3 * (1 - np.exp(-t * 7)))) * np.exp(-t * 2) + lp(rng.standard_normal(n), 320) * np.exp(-t * 3.4) * .8) * .62
SONG = [([57, 60, 64, 67], 33), ([53, 57, 60, 64], 29), ([48, 55, 60, 64], 36), ([55, 59, 62, 67], 31)]
LIFT = [([53, 57, 60, 64], 29), ([55, 59, 62, 67], 31), ([57, 60, 64, 69], 33), ([48, 55, 60, 64], 36)]
TUNE = [[76, 0, 74, 72, 0, 69, 72, 0], [72, 0, 69, 67, 0, 69, 72, 74], [76, 0, 79, 76, 0, 74, 72, 0], [74, 0, 71, 74, 0, 79, 76, 74]]
def music(bars, bpm):
    """`bars`: one energy from 0 (pad alone) to 4 (everything) for each bar."""
    beat = 60 / bpm; bar = beat * 4; N = int(R * (bar * len(bars) + 4)); dry = np.zeros((2, N)); wet = np.zeros((2, N)); duck = np.ones(N)
    def put(buf, x, t, g=1, pan=0):
        i = int(t * R); x = x if x.ndim == 2 else np.stack([x * (1 - max(0, pan)), x * (1 + min(0, pan))]); e = min(N, i + x.shape[1])
        if i < N: buf[:, i:e] += x[:, :e - i] * g
    for b, E in enumerate(bars):
        song = LIFT if (b // 8) % 2 else SONG; notes, root = song[b % 4]; t0 = b * bar; prev = bars[b - 1] if b else 0
        put(wet, memo(('p', tuple(notes)), lambda: pad(notes, int(R * (bar + .5)))), t0, .8 if E else 1.15)
        if E > prev + 1: put(wet, memo('boom', boom), t0, .8)
        if b + 1 < len(bars) and bars[b + 1] > E + 1: put(wet, memo('rise', lambda: rise(bar)), t0)
        if E >= 1:
            arp = notes + [notes[1] + 12, notes[2] + 12, notes[0] + 12]
            for s in range(16 if E >= 2 else 8):
                st = bar / (16 if E >= 2 else 8); m = arp[(s * 5 + b) % len(arp)] + 12; put(wet, memo(('k', m), lambda: pluck(m, .25)), t0 + s * st, .5 * (.75 + .25 * (s % 4 == 0)), .5 * np.sin(s * 1.7))
        if E >= 2:
            for s, L in [(0, .9), (1.5, .4), (2, .9), (3.5, .4)]: put(dry, memo(('b', root, L), lambda: bass(root, L * beat)), t0 + s * beat, .85)
            for s in range(4):
                put(dry, memo('kick', kick), t0 + s * beat, .85); i = int((t0 + s * beat) * R); n = int(R * .26); e = min(N, i + n); duck[i:e] = np.minimum(duck[i:e], 1 - .45 * np.exp(-np.arange(e - i) / R * 12))
            for s in (1, 3): put(dry, memo('clap', clap), t0 + s * beat, .6); put(wet, memo('clap', clap), t0 + s * beat, .18)
        if E >= 3:
            for s in range(8): put(dry, memo('hat', hat) if s % 2 else memo('hat2', lambda: hat(.055)), t0 + (s + .0) * beat / 2, .7 if s % 2 else .4, .25)
        if E >= 3 or E == 1:
            for s, m in enumerate(TUNE[b % 4]):
                if m: put(wet, memo(('l', m), lambda: pluck(m, .5)), t0 + s * beat / 2, .8 if E >= 3 else .5, -.15)
    n = int(R * 2.2); t = np.arange(n) / R; ir = np.stack([lp(rng.standard_normal(n), 5200), lp(rng.standard_normal(n), 5200)]) * np.exp(-t * 2.6); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
    rev = np.stack([fftconvolve(wet[c], ir[c])[:N] for c in (0, 1)]); return dry + (wet + rev * .5) * duck
def place(kind, L):
    """What a place sounds like for L seconds."""
    n = int(R * L); t = np.arange(n) / R; w = rng.standard_normal(n); sw = lambda p, a=0: .5 + .5 * np.sin(2 * np.pi * t / p + a)
    if kind == 'sea': x = lp(w, 900) * (.25 + .9 * sw(4.6) ** 2) + hp(lp(w, 5200), 1800) * .22 * sw(4.6, -.9) ** 3
    elif kind == 'wind': x = bp(w, 180, 900) * (.5 + .7 * sw(3.7)) * 1.1
    elif kind == 'fast': x = bp(w, 300, 2600) * (.8 + .2 * sw(2.1)) * .9
    elif kind == 'engine' or kind == 'race': f0, top = (52, 88) if kind == 'engine' else (95, 190); g = (t % 2.9) / 2.9; f = f0 + (top - f0) * g ** .7; p = 2 * np.pi * np.cumsum(f) / R; x = lp(np.sign(np.sin(p)) * .5 + np.sin(p * .5) + .6 * np.sin(p * 2.01), 1300) * .5 + bp(w, 200, 1500) * .22
    elif kind == 'town': x = lp(w, 420) * .8 * (.7 + .3 * sw(5.3)) + bp(w, 600, 1600) * .1
    elif kind == 'crowd': x = bp(w, 400, 1900) * (.55 + .35 * sw(2.7) * sw(1.3, 1)) * 1.0
    elif kind == 'deep': x = lp(w, 240) * 1.4 + sum(np.sin(2 * np.pi * (500 + 300 * ((t * k) % .7)) * t) * np.exp(-((t * k) % .7) * 22) * .05 for k in (1.1, .73))
    elif kind in ('birds', 'night'):
        x = lp(w, 700) * .16
        if kind == 'night': x += np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 17 * t) > .2) * (sw(1.6) > .45) * .035
        else:
            for _ in range(int(L * 1.6)): i = int(rng.uniform(0, max(1, n - 9000))); m = 7000; q = np.arange(m) / R; f = rng.uniform(2400, 4200); e = min(n, i + m); x[i:e] += (np.sin(2 * np.pi * (f * q + 420 * np.sin(q * rng.uniform(60, 130)) / 60)) * np.sin(np.pi * np.arange(m) / m) ** 2 * .1)[:e - i]
    elif kind == 'roar': x = bp(w, 180, 900) * .35; m = int(R * 1.9); i = int(.18 * n); q = np.arange(m) / R; r = lp(np.sign(np.sin(2 * np.pi * np.cumsum(74 - 22 * q + 9 * np.sin(q * 41)) / R)) + rng.standard_normal(m) * .8, 760) * np.sin(np.pi * np.arange(m) / m) ** .6 * 1.3; e = min(n, i + m); x[i:e] += r[:e - i]
    elif kind == 'fire': x = lp(w, 300) * .2; 
    else: x = w * 0
    if kind == 'fire':
        for _ in range(int(L * 1.3)): i = int(rng.uniform(0, max(1, n - R))); m = min(n - i, int(R * .9)); q = np.arange(m) / R; x[i:i + m] += lp(rng.standard_normal(m), 500) * np.exp(-q * 7) * 1.5 + hp(rng.standard_normal(m), 3000) * np.exp(-q * 4) * (rng.random(m) > .985) * 1.4
    f = np.minimum(1, np.minimum(t / .25, (L - t) / .3)).clip(0); return np.stack([x, np.roll(x, 311)]) * f * .16
def finish(x):
    x = np.tanh(x / (np.percentile(np.abs(x), 99.7) + 1e-9) * .85) * .86; return x
