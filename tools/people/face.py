# The close-up sheet of a person: the head's skin at full resolution, the hair and the lashes.
# Eyebrows and stubble are drawn hair by hair onto the skin (no floating strips), the redness around the eyes and the
# lipstick look of the lips are toned down. Everything comes from MakeHuman's CC0 assets or is computed here.
#   sheet, 1744 x 1024:  [ face, upright, 1232 x 972 | hair 512 over lashes 512 ]
import gzip, json, numpy as np, cv2
from scipy.spatial import cKDTree
DEBUG = False
X0, X1, Y0, Y1, SC = 1440, 2048, 673, 1443, 1.6            # the head's part of the 2048 skin sheet, and its enlargement
W, H = int((Y1 - Y0) * SC), int((X1 - X0) * SC)
def pack_target(f, n):
    b = gzip.decompress(open(f, 'rb').read()); hl = int.from_bytes(b[4:8], 'little'); h = json.loads(b[8:8 + hl]); o = 8 + hl; A = {}
    for a in h['arrays']: A[a['name']] = np.frombuffer(b, a['type'].replace('Array', '').lower(), a['length'], o + a['offset']).astype(int)
    z = [A[k + 'lo'] | A[k + 'hi'] << 8 for k in 'xyz']; z = np.cumsum(np.stack(z, 1), 0) & 65535; z[z > 32767] -= 65536; d = np.zeros((n, 3)); d[np.cumsum(A['idx'])] = z * list(h['meta']['targets'].values())[0][2]; return d   # both are stored as differences
def to_sheet(q):                                           # texture coordinates of the skin -> pixels of the upright face
    X, Y = q[..., 0] * 2048, (1 - q[..., 1]) * 2048; return np.stack([(Y1 - Y) * SC, (X - X0) * SC], -1)
def position_map(P, T, UV, TU):
    M = np.full((H, W, 3), np.nan, 'f4'); S = to_sheet(UV[TU])
    for p, s in zip(P[T], S):
        lo = np.floor(s.min(0)).astype(int) - 1; hi = np.ceil(s.max(0)).astype(int) + 2; lo = np.maximum(lo, 0); hi = np.minimum(hi, [W, H])
        if (hi <= lo).any(): continue
        gx, gy = np.meshgrid(np.arange(lo[0], hi[0]) + .5, np.arange(lo[1], hi[1]) + .5); d = (s[1, 0] - s[0, 0]) * (s[2, 1] - s[0, 1]) - (s[2, 0] - s[0, 0]) * (s[1, 1] - s[0, 1])
        if abs(d) < 1e-9: continue
        b = ((gx - s[0, 0]) * (s[2, 1] - s[0, 1]) - (s[2, 0] - s[0, 0]) * (gy - s[0, 1])) / d; c = ((s[1, 0] - s[0, 0]) * (gy - s[0, 1]) - (gx - s[0, 0]) * (s[1, 1] - s[0, 1])) / d; m = (b >= -.02) & (c >= -.02) & (b + c <= 1.02)
        q = p[0] + b[..., None] * (p[1] - p[0]) + c[..., None] * (p[2] - p[0]); M[lo[1]:hi[1], lo[0]:hi[0]][m] = q[m]
    return M
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def sheet(c, skin, P, T, UV, TU, brow, eyes, hair, lash, cap):
    """skin: graded 2048 x 2048 BGR float; brow: (vertices, faces, uv, face uv, alpha); eyes: two centres and a radius"""
    rng = np.random.default_rng(c['seed']); O = np.zeros((1024, W + 512, 4), 'f4')
    F = cv2.rotate(skin[Y0:Y1, X0:X1], cv2.ROTATE_90_CLOCKWISE); F = cv2.resize(F, (W, H), interpolation=cv2.INTER_CUBIC); M = position_map(P, T, UV, TU); ok = ~np.isnan(M[..., 0]); M0 = np.where(ok[..., None], M, -9)
    def at(px, py):                                        # the skin around a point of the face
        x, y = int((132 + 1.148 * px) * SC), int((117 + 1.148 * py) * SC); q = M[y - 30:y + 30, x - 30:x + 30].reshape(-1, 3); return np.median(q[~np.isnan(q[:, 0])], 0)
    mouth, nose = at(220, 268), at(220, 214); eyeD = np.min([np.linalg.norm((M0 - e) * [.8, 1, .5], axis=2) for e in eyes[:2]], 0)
    # ---- colour: less red around the eyes, natural lips ----
    L = cv2.cvtColor(np.clip(F / 255, 0, 1).astype('f4'), cv2.COLOR_BGR2LAB); ref = np.median(L[(eyeD > .03) & (eyeD < .05) & ok], 0); k = .75 * ss(.026, .012, eyeD)[..., None]; L[..., 1:] = L[..., 1:] * (1 - k) + ref[1:] * k; L[..., :1] += (ref[:1] - L[..., :1]) * k * .5
    dm = np.linalg.norm((M0 - mouth) * [1, 1.9, .5], axis=2); lip = ss(4, 16, L[..., 1] - ref[1]) * ss(.036, .026, dm); L[..., 1] -= lip * (L[..., 1] - ref[1] - 5) * .62; L[..., 2] += lip * (ref[2] - 4 - L[..., 2]) * .3; L[..., 0] = np.maximum(L[..., 0], (ref[0] - 26) * lip)
    # ---- blood near the surface: cheeks, nose tip and ears a little warmer; fine mottling and pores ----
    n = lambda s, a: (lambda g: g / g.std() * a)(cv2.GaussianBlur(rng.standard_normal((H, W)).astype('f4'), (0, 0), s))
    L[..., 1] += n(14, .45) + n(40, .5); L[..., 0] += n(9, .6) + (n(1.1, 1.0) - n(2.4, .7)) * ss(.0, .03, eyeD) * c.get('pores', 1)
    F = np.clip(cv2.cvtColor(L, cv2.COLOR_LAB2BGR), 0, 1) * 255
    # ---- stubble: below a line from the ear to the corner of the mouth, and between nose and mouth ----
    ax = np.abs(M0[..., 0]); line = mouth[1] + .004 + np.clip((ax - .026) / .045, 0, 1) ** 1.3 * .045; b = ss(.010, -.012, M0[..., 1] - line) * ss(-.085, -.055, M0[..., 1] - mouth[1]); mo = ss(.034, .024, ax) * ss(.002, -.004, M0[..., 1] - nose[1]) * (M0[..., 1] > mouth[1]); b = cv2.GaussianBlur((np.maximum(b, mo) * (1 - np.clip(lip * 1.6, 0, 1)) * ok).astype('f4'), (0, 0), 13) * (1 - np.clip(lip * 1.6, 0, 1))
    if DEBUG: print('mouth', mouth, 'nose', nose, 'ear', at(470, 150))
    s = c['stubble']; F *= 1 - b[..., None] * s * np.array([.13, .16, .18]) ; dots = np.zeros((H * 2, W * 2), 'u1'); N = 90000; xy = rng.uniform(0, 1, (N, 2)) * [W, H]; a = rng.normal(np.pi / 2, .5, N); ln = rng.uniform(.6, 2.6, N)
    for (x, y), an, l in zip(xy, a, ln):
        if b[min(H - 1, int(y)), min(W - 1, int(x))] > rng.random(): cv2.line(dots, (int(x * 2), int(y * 2)), (int(x * 2 + np.cos(an) * l * 2), int(y * 2 + np.sin(an) * l * 2)), int(rng.integers(60, 170)), 1, cv2.LINE_AA)
    d = cv2.resize(dots, (W, H), interpolation=cv2.INTER_AREA)[..., None] / 255. * min(1, s) * .75; F = F * (1 - d) + np.array(c['beard'][::-1]) * d
    # ---- hairline: the skin darkens towards the hair, and short hairs reach out from under it ----
    v, t, uv, tu, al = cap; ar = np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1); pick = rng.choice(len(t), 90000, p=ar / ar.sum()); r = rng.random((90000, 2)); fl = r.sum(1) > 1; r[fl] = 1 - r[fl]; w = np.stack([1 - r.sum(1), r[:, 0], r[:, 1]], 1); p = (v[t[pick]] * w[..., None]).sum(1); q = (uv[tu[pick]] * w[..., None]).sum(1)
    p = p[al[np.clip(((1 - q[:, 1]) * 512).astype(int), 0, 511), np.clip((q[:, 0] * 512).astype(int), 0, 511)] > .4]; D = np.full((H, W), 1., 'f4'); D[ok] = cKDTree(p).query(M0[ok])[0]; D = cv2.GaussianBlur(D, (0, 0), 2)
    hc = np.median(hair[hair[..., 3] > 200][:, :3], 0) * c.get('roots', .8); k = np.exp(-np.maximum(D - .004, 0) / .0045); k = k * (.62 + .33 * ss(.0045, .0025, D)); F = F * (1 - k[..., None]) + hc * k[..., None]; I = np.zeros((H * 2, W * 2), 'u1'); N = 160000; ex = to_sheet(np.array([[.9, 1 - 1058 / 2048]]))[0, 0]
    for x, y in rng.uniform(0, 1, (N, 2)) * [W - 1, H - 1]:
        q = D[int(y), int(x)]
        if .003 < q < .012 and rng.random() < np.exp(-(q - .003) / .0035): an = np.pi / 2 + np.clip((ex - x) / 400, -1, 1) * -.5 + rng.normal(0, .25); l = rng.uniform(3, 7.5); cv2.line(I, (int(x * 2), int(y * 2)), (int((x + np.cos(an) * l) * 2), int((y + np.sin(an) * l) * 2)), int(rng.integers(70, 170)), 1, cv2.LINE_AA)
    d = cv2.resize(I, (W, H), interpolation=cv2.INTER_AREA)[..., None] / 255.; F = F * (1 - d) + hc * .8 * d
    # ---- eyebrows: roots where the brow asset has hair, each hair drawn on its own ----
    v, t, uv, tu, al = brow; ar = np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1); pick = rng.choice(len(t), 60000, p=ar / ar.sum()); r = rng.random((60000, 2)); fl = r.sum(1) > 1; r[fl] = 1 - r[fl]; w = np.stack([1 - r.sum(1), r[:, 0], r[:, 1]], 1); p = (v[t[pick]] * w[..., None]).sum(1); q = (uv[tu[pick]] * w[..., None]).sum(1); hh = al.shape[0]
    a = al[np.clip(((1 - q[:, 1]) * hh).astype(int), 0, hh - 1), np.clip((q[:, 0] * hh).astype(int), 0, hh - 1)]; p = p[a > .35]; zone = ok & (eyeD < .05); tree = cKDTree(M0[zone]); yx = np.argwhere(zone); _, j = tree.query(p); root = yx[j][:, ::-1].astype(float); side = np.sign(p[:, 0]); B = np.zeros((H, W), 'f4')
    for sd in (-1, 1):
        R = root[side == sd]; px = np.abs(p[side == sd][:, 0]); lo, hi = np.percentile(px, [1, 99]); u = np.clip((px - lo) / (hi - lo), 0, 1); R = R[(q0 := rng.permutation(len(R))[:c['brow'][0]])]; u = u[q0]; out = np.sign(R[:, 0].mean() - (Y1 - 1058) * SC)
        for part in range(5):
            I = np.zeros((H * 3, W * 3), 'u1')
            for (x, y), t_ in list(zip(R, u))[part::5]:
                an = np.radians(np.interp(t_, [0, .2, .6, 1], [72, 42, 14, -16]) + rng.normal(0, 9)); l = np.interp(t_, [0, .3, .8, 1], [11, 17, 15, 9]) * rng.uniform(.7, 1.15) * c['brow'][1]; x += rng.normal(0, 1.2); y += rng.normal(1.5, 1.6); pts = []
                for e in np.linspace(0, 1, 5): pts.append([(x + out * np.cos(an - .35 * e) * l * e) * 3, (y - np.sin(an - .35 * e) * l * e) * 3])
                pts = np.round(np.array(pts) * 16).astype(int); val = int(rng.integers(130, 235)); cv2.polylines(I, [pts[:3]], False, val, 3, cv2.LINE_AA, 4); cv2.polylines(I, [pts[2:]], False, int(val * .8), 1, cv2.LINE_AA, 4)
            B = 1 - (1 - B) * (1 - cv2.resize(I, (W, H), interpolation=cv2.INTER_AREA).astype('f4') / 255 * .72)
    soft = cv2.GaussianBlur(B, (0, 0), 5); F *= 1 - .30 * np.clip(soft * 1.2, 0, 1)[..., None]; bc = np.array(c['browcol'][::-1]) * (1 + n(1.6, .09)[..., None]); F = F * (1 - B[..., None] * .9) + np.clip(bc, 0, 255) * B[..., None] * .9
    # ---- lid margin: darker roots of the lashes above, a moist line below; soft shade in the fold ----
    for e in eyes[:2]:
        g = np.linalg.norm(M0 - e, axis=2) - eyes[2]; fr = (M0[..., 2] > e[2]); up = ss(-.001, .003, M0[..., 1] - e[1]); m = ss(.0021, .0009, g) * fr; F *= 1 - (m * (.25 + .4 * up))[..., None] * np.array([1, .95, .85])
    for sx in (205, 235):                                  # inside the nostrils it is dark
        q = at(sx, 211); g = np.linalg.norm((M0 - q) * [1, 1.3, 1], axis=2); F *= 1 - (.72 * ss(.0065, .003, g))[..., None] * np.array([1, 1, .9])
    F[~ok] = cv2.inpaint(np.clip(F, 0, 255).astype('u1'), cv2.dilate((~ok).astype('u1'), np.ones((3, 3))) * 0 + (cv2.dilate(ok.astype('u1'), np.ones((25, 25))) * (~ok)).astype('u1'), 3, cv2.INPAINT_TELEA)[~ok]
    O[:H, :W, :3] = F; O[H:, :W, :3] = F[-1:]; O[:, :W, 3] = 255; O[:512, W:] = hair; O[512:, W:] = lash; return np.clip(O, 0, 255).astype('u1'), M0, b
