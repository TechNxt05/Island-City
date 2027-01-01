"""Cuts the clips to the music, writes the captions and mixes the sound.  python tools/film/edit.py film|reel <clips folder> <result.mp4>"""
import sys, os, json, glob, hashlib, subprocess as sp, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.io import wavfile
import sound
here = os.path.dirname(os.path.abspath(__file__)); what, src, out = sys.argv[1:4]; FPS = 30; FF = os.environ.get('FFMPEG', 'ffmpeg'); P = json.load(open(os.path.join(here, what + '.json'), encoding='utf8')); W, H = P['size']; BAR = 240 / P['bpm']; tmp = os.path.join(src, 'cut'); os.makedirs(tmp, exist_ok=True)
font = lambda s, w=700, f='barlow-condensed': ImageFont.truetype(f"{here}/../../node_modules/@fontsource/{f}/files/{f}-latin-{w}-normal.woff2", s)
def soft(im, blur=10, a=190):
    al = im.split()[3].filter(ImageFilter.GaussianBlur(blur)).point(lambda v: min(a, int(v * 1.5))); sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); sh.putalpha(al); return Image.alpha_composite(sh, im)
def wrap(d, text, f, wide):
    L = [''];
    for w in text.split(): t = (L[-1] + ' ' + w).strip(); L = L[:-1] + [t] if d.textlength(t, font=f) <= wide else L + [w]
    return L
def card(s, path):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); tall = H > W; AMB = (255, 196, 92, 255)
    if s.get('title'):
        big, small = (font(230), font(80)) if tall else (font(250), font(62, 500)); L = s['title'].split('|'); y = H * (.3 if tall else .5) - len(L) * big.size * .46 - 30
        for t in L: d.text((W / 2, y), t, font=big, fill='white', anchor='mt'); y += big.size * .9
        y += 24; [d.text((W / 2, y + i * small.size * 1.2), t, font=small, fill=(255, 226, 170, 255), anchor='mt') for i, t in enumerate(s.get('sub', '').split('|'))]
    elif tall:
        f = font(104); L = wrap(d, s['text'], f, W - 190); y = H * .755 - len(L) * 54 # under whoever is in the picture, above the buttons of the app
        for t in L: d.text((W / 2, y), t, font=f, fill='white', anchor='mt', stroke_width=3, stroke_fill=(0, 0, 0, 150)); y += 108
    else:
        if s.get('chapter'): d.text((110, 92), s['chapter'].upper(), font=font(92), fill='white'); d.rectangle((112, 200, 232, 206), fill=AMB)
        if s.get('text'): f = font(58); d.text((110, H - 190), s['text'], font=f, fill='white'); (s.get('note') and d.text((110, H - 118), s['note'], font=font(40, 500, 'barlow'), fill=(232, 236, 244, 255)))
    im = soft(im)
    if s.get('text') and not tall: # a soft dark band, so that the words can be read over snow and sky
        r = np.zeros((H, W, 4), np.uint8); x = np.clip(1 - np.arange(W) / (W * .62), 0, 1) ** .8; y = np.clip((np.arange(H) - (H - 330)) / 330, 0, 1); r[..., 3] = (np.outer(y ** .8, x) * 185).astype(np.uint8); im = Image.alpha_composite(Image.fromarray(r), im)
    im.save(path)
CARDS = open(__file__, encoding='utf8').read().split('def card')[1].split('CARDS')[0] # captions drawn differently mean new cuts
def cut(a):
    i, s, n = a; o = f'{tmp}/{what}{i:03d}.mp4'; png = f'{tmp}/{what}{i:03d}.png'; card(s, png); L = n / FPS; f0 = .25 if H > W else .45; rise = 26; t0 = s.get('from', 0); fade = (f",fade=t=in:d=0.5" if s.get('open') else '') + (f",fade=t=out:st={L - .6:.3f}:d=0.6" if s.get('close') else ''); clip = f"{src}/{s['clip']}.mp4"
    graph = f"[0:v]scale={W}:{H},setsar=1,eq=contrast=1.03:saturation=1.06[v];[1:v]format=rgba,fade=t=in:st=0.12:d={f0}:alpha=1,fade=t=out:st={max(.5, L - .5):.3f}:d=0.4:alpha=1[c];[v][c]overlay=x=0:y='{rise}*pow(1-min(1,t/{f0 + .25}),3)'{fade}[o]"
    key = hashlib.md5((graph + json.dumps(s, sort_keys=True) + str((P, n)[1]) + str(os.path.getmtime(clip)) + str(P.get('crf')) + CARDS).encode()).hexdigest() # a cut that has not changed is kept
    if os.path.exists(o) and os.path.exists(o + '.key') and open(o + '.key').read() == key: return o
    sp.run([FF, '-y', '-loglevel', 'error', '-ss', str(t0), '-i', clip, '-loop', '1', '-framerate', str(FPS), '-i', png, '-filter_complex', graph, '-map', '[o]', '-frames:v', str(n), '-r', str(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', str(P.get('crf', 21)), '-maxrate', P.get('rate', '13M'), '-bufsize', '26M', '-pix_fmt', 'yuv420p', '-threads', '3', o], check=True); open(o + '.key', 'w').write(key); return o
shots, at, jobs = P['shots'], 0.0, []
for i, s in enumerate(shots): a = round(at * FPS); at += s['bars'] * BAR; jobs.append((i, s, round(at * FPS) - a))
miss = [s['clip'] for s in shots if not os.path.exists(f"{src}/{s['clip']}.mp4")]
if miss: sys.exit('missing clips: ' + ', '.join(miss))
with ThreadPoolExecutor(3) as ex: files = list(ex.map(cut, jobs))
open(f'{tmp}/{what}.txt', 'w').write('\n'.join(f"file '{os.path.abspath(f)}'" for f in files).replace('\\', '/'))
bars = [e for s in shots for e in ([s.get('energy', 3)] * max(1, round(s['bars'] * 2)))][::2] if any(s['bars'] % 1 for s in shots) else [s.get('energy', 3) for s in shots for _ in range(int(s['bars']))]
m = sound.music(bars, P['bpm']); m = m / np.percentile(np.abs(m), 99.5) * .6; t = 0.0
for s in shots:
    L = s['bars'] * BAR; p = sound.place(s.get('place', ''), L + .3); rms = np.sqrt((p ** 2).mean()) + 1e-9; i = int(t * sound.R); g = min(.05 / rms, 6) * s.get('loud', 1) if s.get('place') else 0; e = min(m.shape[1], i + p.shape[1]); m[:, i:e] += p[:, :e - i] * g; t += L
n = int(at * sound.R); m = sound.finish(m[:, :n]); k = int(sound.R * 2.2); m[:, -k:] *= np.linspace(1, 0, k) ** 1.5; wavfile.write(f'{tmp}/{what}.wav', sound.R, (m.T * 32000).astype(np.int16))
sp.run([FF, '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', f'{tmp}/{what}.txt', '-i', f'{tmp}/{what}.wav', '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.2:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', out], check=True); print(f'{out}: {at:.1f} s, {len(shots)} shots')
