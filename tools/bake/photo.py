# Builds the photo-based textures: python3 photo.py <ez-tree assets dir> <ez-tree ground dir> <baked f32 dir> <out dir>
import cv2, numpy as np, sys, os
from PIL import Image
A, G, B, O = sys.argv[1:5]; os.makedirs(O, exist_ok=True); rng = np.random.default_rng(4)
def rd(f): return cv2.imread(f, -1).astype('f4') / 255
def paste(dst, sp, x, y, s, ang, shade, flip):
    h, w = sp.shape[:2]; im = sp[:, ::-1] if flip else sp       # the sprig's stem foot (bottom centre) goes to (x, y)
    M = cv2.getRotationMatrix2D((0, 0), -ang, s); M[:, 2] = np.array([x, y]) - M[:, :2] @ np.array([w * .5, h * .985])
    pm = im.copy(); pm[..., :3] *= pm[..., 3:]; r = cv2.warpAffine(pm, M, (dst.shape[1], dst.shape[0]), flags=cv2.INTER_AREA, borderValue=0)
    a = r[..., 3:]; dst[..., :3] = dst[..., :3] * (1 - a) + r[..., :3] * shade; dst[..., 3:] = dst[..., 3:] * (1 - a) + a
def out(name, pm, size, q=84):
    a = pm[..., 3:]; c = pm[..., :3] / np.maximum(a, 1e-3); m = (a[..., 0] > .35).astype('f4'); acc = c * m[..., None]; w = m.copy()
    for s in (3, 5, 9, 17, 33, 65, 129):                        # leaf colour under the transparent pixels: no dark or pale fringes
        b = cv2.blur(acc, (s, s)); bw = cv2.blur(w, (s, s)); hole = (w <= 0) & (bw > 1e-3); acc[hole] = (b / np.maximum(bw, 1e-4)[..., None])[hole]; w[hole] = 1
    acc[w <= 0] = (c * m[..., None]).sum((0, 1)) / m.sum(); im = cv2.resize(np.dstack([acc, a]), size, interpolation=cv2.INTER_AREA)
    im = (np.clip(im, 0, 1) * 255 + .5).astype('uint8'); Image.fromarray(im[..., [2, 1, 0, 3]], 'RGBA').save(f'{O}/{name}.webp', quality=q, alpha_quality=88, method=6, exact=True); print(name, size, os.path.getsize(f'{O}/{name}.webp') // 1024, 'KB', 'cover', round(float(m.mean()), 2))
def tone(im, hue=None, sat=1, val=1):
    h = cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2HSV)
    if hue is not None: h[..., 0] = hue + (h[..., 0] - np.median(h[..., 0][im[..., 3] > .5])) * .6
    h[..., 1] = np.clip(h[..., 1] * sat, 0, 1); h[..., 2] = np.clip(h[..., 2] * val, 0, 1); return np.dstack([cv2.cvtColor(h, cv2.COLOR_HSV2BGR), im[..., 3]])
oak = rd(f'{A}/leaves/oak_color.png'); ash = rd(f'{A}/leaves/ash_color.png'); asp = tone(rd(f'{A}/leaves/aspen_color.png'), 88, .82, .72); pine = rd(f'{A}/leaves/pine_color.png')
def cluster(sp, n, s0, s1, S=1024):    # a rosette of sprigs: shaded ones behind, lit ones in front
    d = np.zeros((S, S, 4), 'f4')
    for i in range(n):
        f = i / (n - 1); ang = i * 137.5 + rng.uniform(-15, 15); r = S * .10 * rng.uniform(0, 1); a = np.radians(ang)
        k = sp[i % len(sp)]; paste(d, k, S / 2 - np.sin(a) * r * .3, S / 2 + np.cos(a) * r * .3, rng.uniform(s0, s1) * (1 - .22 * f), ang, .50 + .5 * f, i % 2)
    return d
out('leaf_oak', cluster([oak], 11, .46, .50), (1024, 1024)); out('leaf_small', cluster([asp, ash, asp], 13, .46, .52), (1024, 1024))
def bough():                            # a conifer branch seen from above: foot at the bottom, tip at the top
    d = np.zeros((1024, 512, 4), 'f4'); cv2.line(d, (256, 1023), (256, 200), (.10, .16, .22, 1), 9, cv2.LINE_AA)
    for layer, sh in ((0, .55), (1, .95)):
        for i in range(9):
            y = 1000 - i * 98 + layer * 30; L = np.interp(i, [0, 2, 8], [.24, .30, .16]) * (1 if layer else 1.08)
            for sd in (-1, 1): paste(d, pine, 256, y, L * rng.uniform(.9, 1.08), sd * (58 - i * 2.5 + rng.uniform(-7, 7)), sh * rng.uniform(.9, 1.05), sd > 0)
    paste(d, pine, 256, 330, .33, 0, 1, False); return d
bg = bough(); out('bough', bg, (512, 1024))
def jpg(name, im, size, q=80): im = cv2.resize(im, size, interpolation=cv2.INTER_AREA); cv2.imwrite(f'{O}/{name}.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q]); print(name, size, os.path.getsize(f'{O}/{name}.webp') // 1024, 'KB', 'mean', im.reshape(-1, 3).mean(0)[::-1].round())
for k in ('oak', 'birch', 'pine'): jpg('bark_' + k, cv2.imread(f'{A}/bark/{k}_color_1k.jpg'), (512, 512)); jpg('bark_' + k + '_n', cv2.imread(f'{A}/bark/{k}_normal_1k.jpg'), (512, 512), 82)
jpg('soil', cv2.imread(f'{G}/dirt_color.jpg'), (1024, 1024)); jpg('soil_n', cv2.imread(f'{G}/dirt_normal.jpg'), (512, 512)); jpg('turf', cv2.imread(f'{G}/grass.jpg'), (1024, 1024))
def normal(h, k):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * k; l = np.sqrt(dx * dx + dy * dy + 1); return ((np.dstack([1 / l, -dy / l, -dx / l]) * .5 + .5) * 255).astype('uint8')
r = np.fromfile(f'{B}/rock.f32', 'f4').reshape(1024, 1024, 4); jpg('rock', (np.clip(r[..., 2::-1], 0, 1) * 255).astype('uint8'), (1024, 1024), 78); jpg('rock_n', normal(r[..., 3], 24), (1024, 1024), 80)
c = np.fromfile(f'{B}/canopy.f32', 'f4').reshape(1024, 1024, 4); jpg('canopy', (np.clip(c[..., 2::-1], 0, 1) * 255).astype('uint8'), (512, 512), 76)
def hedge():                            # a clipped hedge face: small sprigs packed in layers, tiling
    S = 1024; d = np.zeros((S, S, 4), 'f4'); d[...] = (.012, .035, .018, 1)
    for i in range(520):
        f = i / 519; x, y = rng.uniform(0, S, 2); k = (ash, asp)[i % 3 == 0]; s = rng.uniform(.13, .19); a = rng.uniform(-75, 75); sh = .22 + .72 * f ** 1.3 * rng.uniform(.8, 1.1)
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if -260 < x + ox < S + 260 and -260 < y + oy < S + 260: paste(d, k, x + ox, y + oy, s, a, sh, i % 2)
    return d
h = hedge(); jpg('hedge', (np.clip(h[..., :3], 0, 1) * 255).astype('uint8'), (1024, 1024), 76)
