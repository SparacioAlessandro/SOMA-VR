# Four grass tufts side by side, drawn blade by blade (no source photo). python3 tuft.py <out file>
import numpy as np, cv2, sys
from PIL import Image
r = np.random.default_rng(8); W, H, K = 2048, 512, 4; col = np.zeros((H * 2, W * 2, 3), 'f4'); al = np.zeros((H * 2, W * 2), 'f4'); w1 = W * 2 // K
for v in range(K):
    n = [74, 60, 88, 52][v]
    for i in range(n):
        f = i / n; c = np.zeros((H * 2, w1), 'uint8'); x0 = w1 * (.5 + r.normal(0, .13)); L = H * 2 * r.uniform(.45, .97) * (.75 + .25 * f if i < n * .8 else 1); lean = (x0 / w1 - .5) * 1.1 + r.normal(0, .22); curl = r.normal(0, .35) + lean * .5; bw = r.uniform(7, 13)
        t = np.linspace(0, 1, 28); x = x0 + L * (lean * t * .45 + curl * t ** 2.4 * .55); y = H * 2 - L * t * np.sqrt(np.clip(1 - (lean * .4 * t + curl * .5 * t ** 2) ** 2, .25, 1)) ; hw = bw * (1 - t ** 1.7) * np.where(t < .12, .7 + t * 2.5, 1)
        dx = np.gradient(x); dy = np.gradient(y); l = np.hypot(dx, dy); nx, ny = -dy / l, dx / l
        base = np.array([r.uniform(.72, 1.08), r.uniform(.92, 1.12), r.uniform(.45, .75)]) if r.random() > .1 else np.array([1.35, 1.15, .75])   # one in ten is a dry straw blade
        for side, sh in ((-1, .86), (1, 1.08)):                                  # two halves around the midrib catch the light differently
            for k in range(len(t) - 1):
                q = np.array([[x[k], y[k]], [x[k] + side * nx[k] * hw[k], y[k] + side * ny[k] * hw[k]], [x[k + 1] + side * nx[k + 1] * hw[k + 1], y[k + 1] + side * ny[k + 1] * hw[k + 1]], [x[k + 1], y[k + 1]]])
                m = np.zeros_like(c); cv2.fillConvexPoly(m, np.round(q * 16).astype(int), 255, cv2.LINE_AA, 4); ys, xs = np.nonzero(m)
                if not len(ys): continue
                s = slice(ys.min(), ys.max() + 1), slice(v * w1 + xs.min(), v * w1 + xs.max() + 1); a = m[ys.min():ys.max() + 1, xs.min():xs.max() + 1].astype('f4') / 255
                g = (.30 + .75 * t[k] ** .7) * (.55 + .5 * f) * sh; col[s] = col[s] * (1 - a[..., None]) + (base * g)[None, None] * a[..., None]; al[s] = np.maximum(al[s], a)
acc = col * 1; w = (al > .5).astype('f4'); acc *= w[..., None]
for s in (3, 7, 15, 31, 63, 127): b = cv2.blur(acc, (s, s)); bw_ = cv2.blur(w, (s, s)); h = (w <= 0) & (bw_ > 1e-3); acc[h] = (b / np.maximum(bw_, 1e-4)[..., None])[h]; w[h] = 1
im = cv2.resize(np.dstack([acc * .5, al]), (1024, 256), interpolation=cv2.INTER_AREA); im[..., :3] = 1.055 * np.maximum(im[..., :3], 1e-5) ** (1 / 2.4) - .055; m = al > .5; print('mean x2', (col[m].mean(0)).round(2))
Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype('uint8'), 'RGBA').save(sys.argv[1], quality=86, method=6, exact=True)
