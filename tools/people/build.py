# Turns MakeHuman's CC0 system assets into the page's figures: a dressed body with real proportions, bound to the joints of
# source/themes/hiker.js, plus one colour and one relief sheet per person.
#   python3 build.py <makehuman repo> <makehuman-data npm package dir> <out dir>
import sys, json, os, numpy as np, cv2
from PIL import Image
R, N, O = sys.argv[1] + '/makehuman/data/', sys.argv[2] + '/public/data/', sys.argv[3]
# ---------- body ----------
V, UV, F, FU = [], [], [], []; grp = None; GF = {}
for l in open(R + '3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': UV.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': grp = p[1]
    elif p[0] == 'f' and grp == 'body': q = [[int(y) - 1 for y in x.split('/')[:2]] for x in p[1:]]; F.append([a for a, _ in q]); FU.append([b for _, b in q])
V0, UV = np.array(V), np.array(UV)
def target(name, k=1.0):
    d = np.zeros_like(V0)
    for l in open(R + 'targets/' + name + '.target'):
        if l[0] not in '#\n': a = l.split(); d[int(a[0])] = [float(x) for x in a[1:4]]
    return d * k
sk = json.load(open(R + 'rigs/default.mhskel')); wj = json.load(open(R + 'rigs/default_weights.mhw'))['weights']
# ---------- rig (rest positions of hiker.js) ----------
BN = ['pelvis', 'torso', 'ribs', 'head'] + [b + s for s in 'LR' for b in ('sh', 'el', 'tw', 'wr', 'hip', 'kn', 'an')] + [f'f{i}{j}{s}' for s in 'LR' for i in range(1, 6) for j in range(1, 4)]
BI = {b: i for i, b in enumerate(BN)}
def mapping(n):
    s = n[-1] if n[-2:] in ('.L', '.R') else ''; m = n[:-2] if s else n
    if m in ('root', 'pelvis', 'spine05'): return [('pelvis', 1)]
    if m in ('spine04',): return [('pelvis', .4), ('torso', .6)]
    if m == 'spine03': return [('torso', 1)]
    if m == 'spine02': return [('torso', .35), ('ribs', .65)]
    if m in ('spine01', 'breast', 'clavicle'): return [('ribs', 1)]
    if m == 'shoulder01': return [('ribs', .55), ('sh' + s, .45)]
    if m == 'neck01': return [('ribs', .8), ('head', .2)]
    if m == 'neck02': return [('ribs', .45), ('head', .55)]
    if m.startswith('upperarm'): return [('sh' + s, 1)]
    if m == 'lowerarm01': return [('el' + s, 1)]
    if m == 'lowerarm02': return [('tw' + s, 1)]
    if m == 'wrist' or m.startswith('metacarpal'): return [('wr' + s, 1)]
    if m.startswith('finger'): return [(f'f{m[6]}{m[8]}{s}', 1)]
    if m.startswith('upperleg'): return [('hip' + s, 1)]
    if m.startswith('lowerleg'): return [('kn' + s, 1)]
    if m.startswith('foot') or m.startswith('toe'): return [('an' + s, 1)]
    return [('head', 1)]
W0 = np.zeros((len(V0), len(BN)))
for b, L in wj.items():
    a = np.array(L); i = a[:, 0].astype(int)
    for t, k in mapping(b): W0[i, BI[t]] += a[:, 1] * k
W0 /= np.maximum(W0.sum(1, keepdims=True), 1e-9)
nrm = lambda v: v / np.linalg.norm(v)
def binds(P):
    J = {b: (P[sk['joints'][v['head']]].mean(0), P[sk['joints'][v['tail']]].mean(0)) for b, v in sk['bones'].items()}; B = {}; info = {}
    def M(o, X, Y, Z): m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = X, Y, Z, o; return m
    ex, ey, ez = np.eye(3); hipL, hipR = J['upperleg01.L'][0], J['upperleg01.R'][0]; hc = (hipL + hipR) / 2; shL, shR = J['upperarm01.L'][0], J['upperarm01.R'][0]; sc = (shL + shR) / 2
    sy = (sc[1] - hc[1]) / .495; at = lambda h: np.array([0, hc[1] + (h - .92) * sy, hc[2] + (sc[2] + .008 - hc[2]) * min(1, max(0, (h - .92) / .4))])
    for b, h in (('pelvis', .92), ('torso', .97), ('ribs', 1.29)): B[b] = M(at(h), ex, ey * sy, ez)
    B['head'] = M(J['neck03'][1] * [0, 1, 1] + [0, -.012, 0], ex, ey, ez)
    for s, sd in (('L', 1), ('R', -1)):
        a, e, w = J['upperarm01.' + s][0], J['lowerarm01.' + s][0], J['wrist.' + s][0]; up, lo = nrm(e - a), nrm(w - e)
        kn = [J[f'finger{i}-1.{s}'][0] for i in range(1, 6)]; hd = nrm((kn[1] + kn[2] + kn[3]) / 3 - w); Zh = kn[1] - kn[4]; Zh = nrm(Zh - hd * (Zh @ hd)); Xh = np.cross(-hd, Zh)
        X = -np.cross(up, lo); flex = np.degrees(np.arcsin(np.linalg.norm(X))); X = nrm(X)
        if X[0] < 0: X = -X
        def limb(o, d, X, k): Y = -d; X = nrm(X - Y * (X @ Y)); return M(o, X, Y * k, np.cross(X, Y))
        B['sh' + s] = limb(a, up, X, np.linalg.norm(e - a) / .3); kl = np.linalg.norm(w - e) / .245; B['el' + s] = limb(e, lo, X, kl)
        Xf = nrm(X - lo * (X @ lo)); Xw = nrm(Xh - lo * (Xh @ lo)); B['tw' + s] = limb(e, lo, nrm(Xf + Xw), kl); B['wr' + s] = M(w, Xh, -hd, Zh); info['twist' + s] = np.degrees(np.arccos(np.clip(Xf @ Xw, -1, 1))); info['flex' + s] = flex
        for i in range(1, 6):
            for j in range(1, 4):
                h, t = J[f'finger{i}-{j}.{s}']; d = nrm(t - h)
                if i == 1: palm = nrm(kn[3] - h); Z = nrm(np.cross(d, palm)) * sd * -1   # thumb: closes across the palm
                else: Z = nrm(Zh - d * (Zh @ d))
                Z = nrm(Z - d * (Z @ d)); B[f'f{i}{j}{s}'] = M(h, np.cross(-d, Z), -d, Z)
        h, k, n = J['upperleg01.' + s][0], J['lowerleg01.' + s][0], J['foot.' + s][0]
        for b, p, q, Lr in (('hip', h, k, .45), ('kn', k, n, .385)): d = nrm(q - p); Z = nrm(ez - d * (ez @ d)); B[b + s] = M(p, np.cross(-d, Z), -d * np.linalg.norm(q - p) / Lr, Z)
        B['an' + s] = M(n, ex, ey, ez)
    return B, info
# ---------- clothes ----------
def load(kind, n, P):
    j = json.load(open(N + f'proxies/{kind}/{n}/{n}.json')); m = j['metadata']; ref = np.array(m['ref_vIdxs']); w = np.array(m['weights']); off = np.array(m['offsets'])
    s = np.array([abs(P[5399, 0] - P[11998, 0]) / 1.4800, abs(P[791, 1] - P[881, 1]) / 2.3298, abs(P[962, 2] - P[5320, 2]) / 1.9221]) if kind != 'x' else 1
    v = (P[ref] * w[..., None]).sum(1) + off * s; wt = (W0[ref] * w[..., None]).sum(1); f = j['faces']; i = 0; T = []; TU = []
    while i < len(f):
        t = f[i]; i += 1; q = 4 if t & 1 else 3; a = f[i:i + q]; i += q
        if t & 2: i += 1
        u = [0] * q
        if t & 8: u = f[i:i + q]; i += q
        if t & 16: i += 1
        if t & 32: i += q
        if t & 64: i += 1
        if t & 128: i += q
        for c in ([0, 1, 2], [0, 2, 3])[:q - 2]: T.append([a[x] for x in c]); TU.append([u[x] for x in c])
    uv = np.array(j['uvs'][0]).reshape(-1, 2); return v, np.maximum(wt, 0), np.array(T), uv, np.array(TU), np.array(m['deleteVerts']).astype(bool) if m.get('deleteVerts') else np.zeros(len(V0), bool), N + f'proxies/{kind}/{n}/'
def img(p, size, bg=None):
    i = cv2.imread(p, -1); i = cv2.cvtColor(i, cv2.COLOR_GRAY2BGRA) if i.ndim == 2 else i if i.shape[2] == 4 else cv2.cvtColor(i, cv2.COLOR_BGR2BGRA); return cv2.resize(i, (size, size), interpolation=cv2.INTER_AREA)
def grow(i, thr=128):   # colour under transparent pixels
    f = i.astype('f4'); m = (i[..., 3] > thr).astype('f4'); acc = f[..., :3] * m[..., None]; w = m.copy()
    for s in (3, 7, 15, 31, 63): b = cv2.blur(acc, (s, s)); bw = cv2.blur(w, (s, s)); h = (w <= 0) & (bw > 1e-3); acc[h] = (b / np.maximum(bw, 1e-4)[..., None])[h]; w[h] = 1
    f[..., :3] = acc; return f
# two small expressions, from the same public-domain targets: effort, and the face letting go of it
U = 'expression/units/caucasian/'; FACE = {'strain': {'eyebrows-left-down': 1, 'eyebrows-right-down': 1, 'mouth-compression': .8, 'eye-left-slit': .45, 'eye-right-slit': .45, 'nose-left-elevation': .35, 'nose-right-elevation': .35, 'mouth-retraction': .5},
  'ease': {'mouth-corner-puller': .6, 'eyebrows-left-inner-up': .25, 'eyebrows-right-inner-up': .25}}
PEOPLE = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/people.json'))
for name, c in PEOPLE.items():
    D = np.zeros_like(V0)
    for t, k in c['targets'].items(): D += target(t, k)
    P = V0 + D; J0 = lambda b, P: P[sk['joints'][sk['bones'][b]['head']]].mean(0); leg = np.linalg.norm(J0('upperleg01.L', P) - J0('lowerleg01.L', P)) + np.linalg.norm(J0('lowerleg01.L', P) - J0('foot.L', P)); S = .835 / leg; P = P * S; blinkD = (target('expression/units/caucasian/eye-left-closure') + target('expression/units/caucasian/eye-right-closure')) * S
    face = [sum(target(U + t, k) for t, k in m.items()) * S for m in FACE.values()] if c.get('face') else []
    B, info = binds(P); parts = []; fd = {'skin': face}; hide = np.zeros(len(V0), bool)
    for kind, n, tile in [('clothes', c['suit'], 'suit'), ('clothes', c['shoes'], 'shoes'), ('hair', c['hair'], 'hair'), ('eyebrows', c['brows'], 'brows'), ('eyes', 'Low-Poly', 'eyes')] + ([('clothes', c['hat'], 'hat')] if c.get('hat') else []):
        v, w, T, uv, TU, dl, d = load(kind, n, P); hide |= dl if kind == 'clothes' and tile != 'hat' else False
        if tile == 'hat': m = v.mean(0); v = m + (v - m) * [1.13, 1.08, 1.13] + [0, -.012, -.004]; hatlow = v[:, 1].min()
        if tile == 'hair' and c.get('hat'):   # hair under the hat is left out
            hv = load('clothes', c['hat'], P)[0]; hy = hv[:, 1].min() + .022; k = (v[T][:, :, 1] < hy).all(1); T, TU = T[k], TU[k]
        parts.append((tile, v, w, T, uv, TU, d, None)); fd[tile] = [load(kind, n, P + q)[0] - load(kind, n, P)[0] for q in face] if kind in ('eyebrows',) else None
    fq = [(a, b) for a, b in zip(F, FU) if not hide[a].all()]
    T, TU = [], []
    for a, b in fq:
        for q in ([0, 1, 2], [0, 2, 3])[:len(a) - 2]: T.append([a[x] for x in q]); TU.append([b[x] for x in q])
    parts.insert(0, ('skin', P, W0, np.array(T), UV, np.array(TU), None, blinkD))
    # texture sheet, 1024 x 1024: [skin | suit] over [shoes, hair, brows, eyes, hat | relief is separate]
    tiles = {'skin': (0, 0, 512), 'suit': (512, 0, 512), 'shoes': (0, 512, 256), 'hair': (256, 512, 256), 'hat': (512, 512, 256), 'brows': (768, 512, 128), 'eyes': (896, 512, 128)}
    A = np.zeros((768, 1024, 4), 'f4'); NM = np.zeros((768, 1024, 3), 'f4') + [255, 128, 128]
    pth = lambda d, k: (lambda m: d + 'textures/' + os.path.basename(m[k]) if m.get(k) else None)(json.load(open(d + os.path.basename(d[:-1]) + '.json'))['materials'][0])
    for tile, *_ , d, _b in parts:
        x, y, s = tiles[tile]
        if tile == 'skin': sd = N + f"skins/{c['skin']}/textures/"; f = sd + sorted(q for q in os.listdir(sd) if 'special' not in q)[0]; i = img(f, s); i[..., 3] = 255; i = i.astype('f4')
        else:
            f = pth(d, 'mapDiffuse'); f = d + 'textures/' + c['tex'][tile] if c.get('tex', {}).get(tile) else f; f = f if f and os.path.exists(f) else d + 'textures/' + sorted(q for q in os.listdir(d + 'textures') if 'norm' not in q and '_ao' not in q and 'displ' not in q)[0]; i = img(f, s)
            if tile in ('suit', 'shoes', 'hat', 'eyes'): i[..., 3] = 255; i = i.astype('f4')
            else: i = grow(i, 90)
            if tile == 'suit':
                ao = pth(d, 'mapAO'); i[..., :3] *= (.45 + .55 * img(ao, s)[..., :3] / 255.) if ao and os.path.exists(ao) else 1
                nm = pth(d, 'mapNormal')
                if nm and os.path.exists(nm): NM[y:y + s, x:x + s] = img(nm, s)[..., :3]
        for t, (r, g, b_, sat) in c.get('tint', {}).items():
            if t == tile: gm = i[..., :3].mean(2, keepdims=True); i[..., :3] = np.clip((gm + (i[..., :3] - gm) * sat) * [b_, g, r], 0, 255)
        A[y:y + s, x:x + s] = i
    vp, vu, vw, vb, idx = [], [], [], [], []; vf = [[] for _ in face]; seen = {}
    for tile, v, w, T, uv, TU, d, bl in parts:
        x, y, s = tiles[tile]
        for t, tu in zip(T, TU):
            for a, u in zip(t, tu):
                k = (tile, a, u)
                if k not in seen:
                    seen[k] = len(vp); vp.append(v[a]); [L.append(fd[tile][k][a] if fd.get(tile) else [0, 0, 0]) for k, L in enumerate(vf)]; q = uv[u]; e = .5 / s; vu.append([(x + s * min(1 - e, max(e, q[0]))) / 1024, 1 - (y + s * (1 - min(1 - e, max(e, q[1])))) / 768]); ww = w[a].copy(); o = np.argsort(-ww)[:4]; ww = ww[o] / max(ww[o].sum(), 1e-9); vw.append((o, ww)); vb.append(bl[a] if bl is not None else [0, 0, 0])
                idx.append(seen[k])
    vp, vu, vb, idx = np.array(vp), np.array(vu), np.array(vb), np.array(idx).reshape(-1, 3)
    # shoe soles on the ground: scale the foot bone's height so that the lowest point is 0.08 m under the ankle
    for s in 'LR':
        m = np.array([o[0] == BI['an' + s] and q[0] > .9 for o, q in vw]); low = B['an' + s][1, 3] - vp[m, 1].min(); B['an' + s][:3, 1] *= low / .08
    # smooth normals across texture seams
    key = {}; ids = np.array([key.setdefault(tuple(np.round(p, 5)), len(key)) for p in vp]); fn = np.cross(vp[idx[:, 1]] - vp[idx[:, 0]], vp[idx[:, 2]] - vp[idx[:, 0]]); ac = np.zeros((len(key), 3))
    for k in range(3): np.add.at(ac, ids[idx[:, k]], fn)
    nr = ac[ids]; nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-12)
    lo, hi = vp.min(0), vp.max(0); q16 = np.round((vp - lo) / (hi - lo) * 65535).astype('<u2'); bs = float(np.abs(vb).max())
    blob = b''.join(x.tobytes() + b'\0' * (-len(x.tobytes()) % 4) for x in (q16, np.round(vu * 65535).astype('<u2'), np.round(nr * 127).astype('i1'), np.round(vb / bs * 127).astype('i1'), np.array([o for o, _ in vw]).astype('u1'), np.round(np.array([w for _, w in vw]) * 255).astype('u1'), idx.astype('<u2'), *[np.round(np.array(L) / np.abs(L).max() * 127).astype('i1') for L in vf]))
    head = json.dumps({'n': len(vp), 'tri': len(idx), 'lo': lo.tolist(), 'hi': hi.tolist(), 'blink': bs, **({'face': {k: float(np.abs(L).max()) for k, L in zip(FACE, vf)}} if vf else {}), 'bones': BN, 'inv': [np.round(np.linalg.inv(B[b]).T.ravel(), 6).tolist() for b in BN]}).encode(); head += b' ' * (-len(head) % 4)
    open(f'{O}/person_{name}.bin', 'wb').write(np.array([len(head)], '<u4').tobytes() + head + blob)
    im = (np.clip(A, 0, 255)[..., [2, 1, 0, 3]]).astype('uint8'); Image.fromarray(im, 'RGBA').save(f'{O}/person_{name}.webp', quality=88, method=6, exact=True); cv2.imwrite(f'{O}/person_{name}_n.webp', NM.astype('uint8')[:512, 512:], [cv2.IMWRITE_WEBP_QUALITY, 84])
    print(name, 'verts', len(vp), 'tris', len(idx), 'height', round(hi[1] - lo[1], 3), 'scale', round(S, 4), {k: round(float(v), 1) for k, v in info.items()}, 'KB', [os.path.getsize(f'{O}/person_{name}{x}') // 1024 for x in ('.bin', '.webp', '_n.webp')])
