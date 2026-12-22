# Encodes the float layers from bake.c for the page: colour as sqrt(radiance / SCALE), alpha linear, webp.
import numpy as np, cv2, sys, os
from PIL import Image
src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True); SCALE = 2.0
def layer(name, W, H, q, size=None):
    a = np.fromfile(f'{src}/{name}.f32', 'f4').reshape(H, W, 4); al = a[..., 3]; c = a[..., :3] / np.maximum(al, 1e-3)[..., None]
    m = (al > .02).astype('f4')                              # spread colour under the transparent parts so edges do not darken
    acc = c * m[..., None]; w = m.copy(); base = None
    for s in (3, 9, 27, 81):
        b = cv2.blur(acc, (s, s)); bw = cv2.blur(w, (s, s)); fill = b / np.maximum(bw, 1e-4)[..., None]; hole = (w <= 0) & (bw > 1e-3); acc[hole] = fill[hole]; w[hole] = 1
    far = w <= 0; acc[far] = cv2.blur(c * m[..., None], (31, 31)).max(axis=(0, 1)) * .5 if far.any() else 0
    im = np.dstack([np.sqrt(np.clip(acc / SCALE, 0, 1)), np.clip(al, 0, 1)]); 
    if size: im = cv2.resize(im, size, interpolation=cv2.INTER_AREA)
    im = (im * 255 + np.random.default_rng(1).uniform(0, 1, im.shape)).clip(0, 255).astype('uint8')
    Image.fromarray(im, 'RGBA').save(f'{out}/{name}.webp', quality=q, alpha_quality=90, method=6, exact=True); print(name, im.shape, 'max', round(float(np.percentile(acc, 99.9)), 2), os.path.getsize(f'{out}/{name}.webp') // 1024, 'KB')
layer('clouds', 4096, 1024, 82); layer('suncloud', 1024, 512, 82, (512, 256))
layer('alpine', 8192, 820, 86); layer('river', 8192, 704, 86); layer('hills', 8192, 288, 88)
s = np.fromfile(f'{src}/sky.f32', 'f4').reshape(64, 64, 4); s.astype('<f2').tofile(f'{out}/sky.bin'); print('sky table', os.path.getsize(f'{out}/sky.bin'))
