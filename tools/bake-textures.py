"""Bakes Poly Haven scans (CC0) into two small strips the game loads as texture arrays.
detail.jpg: brightness and colour variation around mid grey, so it keeps the palette of the world.
relief.jpg: surface slope in red and green, roughness in blue.
Usage: python tools/bake-textures.py <cache folder>"""
import io, json, os, sys, urllib.request
import numpy as np
from PIL import Image, ImageFilter

# Order matters: it matches LAYER in src/gfx/surface.ts.
LAYERS = ['asphalt_02', 'concrete_floor_02', 'painted_plaster_wall', 'red_brick_03', 'leafy_grass', 'coast_sand_01', 'rock_face_03', 'forest_leaves_02']
SIZE = 512
cache = sys.argv[1]; os.makedirs(cache, exist_ok=True)
def get(url, name):
    p = os.path.join(cache, name)
    if not os.path.exists(p):
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'generic-client'}), timeout=60) as r: data = r.read()
        open(p, 'wb').write(data)
    return Image.open(p).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
detail, relief = [], []
for n in LAYERS:
    p = os.path.join(cache, n + '.json')
    if not os.path.exists(p):
        with urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/' + n, headers={'User-Agent': 'generic-client'}), timeout=60) as r: open(p, 'wb').write(r.read())
    f = json.load(open(p, encoding='utf8')); u = lambda k: f[k]['1k']['jpg']['url']
    d = np.asarray(get(u('Diffuse'), n + '_d.jpg'), np.float32); nor = np.asarray(get(u('nor_gl'), n + '_n.jpg'), np.float32); ro = np.asarray(get(u('Rough'), n + '_r.jpg'), np.float32)[..., 0]
    # Remove large blotches that would show as tiling, then centre on mid grey.
    big = np.tile(d, (3, 3, 1)).astype(np.uint8); low = np.asarray(Image.fromarray(big).filter(ImageFilter.GaussianBlur(70)), np.float32)[SIZE:2 * SIZE, SIZE:2 * SIZE]
    e = d / np.maximum(low, 8) * 128; detail.append(np.clip(e, 0, 255)); relief.append(np.dstack([nor[..., 0], nor[..., 1], ro])); print(n, 'spread', e.std().round(1), 'rough', ro.mean().round())
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'tex'); os.makedirs(out, exist_ok=True)
for name, l in (('detail', detail), ('relief', relief)):
    Image.fromarray(np.vstack(l).astype(np.uint8)).save(os.path.join(out, name + '.jpg'), quality=84, subsampling=0); print(name, os.path.getsize(os.path.join(out, name + '.jpg')) // 1024, 'KB')
Image.fromarray(np.vstack([np.hstack(detail[:4]), np.hstack(detail[4:])]).astype(np.uint8)).resize((1600, 800)).save(os.path.join(cache, 'sheet.jpg'))
