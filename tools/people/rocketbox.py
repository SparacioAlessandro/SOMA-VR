# Turns Microsoft Rocketbox avatars (MIT licence, https://github.com/microsoft/Microsoft-Rocketbox) into the page's figures:
# the original mesh, bound to the joints of source/themes/hiker.js, with a blink, lids that follow the eyes and two small
# expressions from the avatar's own blend shapes, plus one colour sheet and one relief sheet per person.
#   python3 rocketbox.py <Microsoft-Rocketbox clone> <out dir>        (needs: pip install bpy opencv-python pillow numpy)
import bpy, sys, os, glob, json, numpy as np, cv2
from PIL import Image
R, O = sys.argv[1] + '/Assets/Avatars/', sys.argv[2]
BN = ['pelvis', 'torso', 'ribs', 'head'] + [b + s for s in 'LR' for b in ('sh', 'el', 'tw', 'wr', 'hip', 'kn', 'an')] + [f'f{i}{j}{s}' for s in 'LR' for i in range(1, 6) for j in range(1, 4)]
BI = {b: i for i, b in enumerate(BN)}
nrm = lambda v: v / np.linalg.norm(v)
flip = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1)   # Blender's z-up to the page's y-up, facing +z
def bone_map(n):
    n = n.replace('Bip01 ', ''); s = n[0] if n[:2] in ('L ', 'R ') else ''; m = n[2:] if s else n
    if m == 'Pelvis': return [('pelvis', 1)]
    if m == 'Spine': return [('pelvis', .35), ('torso', .65)]
    if m == 'Spine1': return [('torso', .8), ('ribs', .2)]
    if m == 'Spine2': return [('ribs', 1)]
    if m == 'Clavicle': return [('ribs', .75), ('sh' + s, .25)]
    if m == 'Neck': return [('ribs', .6), ('head', .4)]
    if m == 'UpperArm': return [('sh' + s, 1)]
    if m == 'Forearm': return [('el' + s, 1)]                          # split into elbow and twist below
    if m == 'Hand': return [('wr' + s, 1)]
    if m.startswith('Finger'): i = int(m[6]) + 1; j = 1 if len(m) == 7 else int(m[7]) + 1; return [(f'f{i}{j}{s}', 1)]
    if m == 'Thigh': return [('hip' + s, 1)]
    if m == 'Calf': return [('kn' + s, 1)]
    if m in ('Foot', 'Toe0'): return [('an' + s, 1)]
    return [('head', 1)]
def binds(J):                                                         # the joints of the avatar as rest frames of our rig
    B = {}
    def M(o, X, Y, Z): m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = X, Y, Z, o; return m
    ex, ey, ez = np.eye(3); hc = (J['L Thigh'] + J['R Thigh']) / 2; sc = (J['L UpperArm'] + J['R UpperArm']) / 2
    sy = (sc[1] - hc[1]) / .495; at = lambda h: np.array([0, hc[1] + (h - .92) * sy, hc[2] + (sc[2] + .008 - hc[2]) * min(1, max(0, (h - .92) / .4))])
    for b, h in (('pelvis', .92), ('torso', .97), ('ribs', 1.29)): B[b] = M(at(h), ex, ey * sy, ez)
    B['head'] = M(J['Head'] * [0, 1, 1], ex, ey, ez)
    for s, sd in (('L', 1), ('R', -1)):
        a, e, w = J[s + ' UpperArm'], J[s + ' Forearm'], J[s + ' Hand']; up, lo = nrm(e - a), nrm(w - e)
        kn = [J[f'{s} Finger{i}'] for i in range(5)]; hd = nrm((kn[1] + kn[2] + kn[3]) / 3 - w); Zh = kn[1] - kn[4]; Zh = nrm(Zh - hd * (Zh @ hd)); Xh = np.cross(-hd, Zh)
        X = nrm(-np.cross(up, lo)); X = -X if X[0] < 0 else X
        def limb(o, d, X, k): Y = -d; X = nrm(X - Y * (X @ Y)); return M(o, X, Y * k, np.cross(X, Y))
        B['sh' + s] = limb(a, up, X, np.linalg.norm(e - a) / .3); kl = np.linalg.norm(w - e) / .245; B['el' + s] = limb(e, lo, X, kl)
        Xf, Xw = nrm(X - lo * (X @ lo)), nrm(Xh - lo * (Xh @ lo)); B['tw' + s] = limb(e, lo, nrm(Xf + Xw), kl); B['wr' + s] = M(w, Xh, -hd, Zh)
        for i in range(5):
            p = [J[f'{s} Finger{i}'], J[f'{s} Finger{i}1'], J[f'{s} Finger{i}2']]; p.append(p[2] + (p[2] - p[1]) * .8)
            for j in range(3):
                h, d = p[j], nrm(p[j + 1] - p[j])
                if i == 0: palm = nrm(kn[3] - h); Z = nrm(np.cross(d, palm)) * sd * -1   # thumb: closes across the palm
                else: Z = nrm(Zh - d * (Zh @ d))
                Z = nrm(Z - d * (Z @ d)); B[f'f{i + 1}{j + 1}{s}'] = M(h, np.cross(-d, Z), -d, Z)
        h, k, n = J[s + ' Thigh'], J[s + ' Calf'], J[s + ' Foot']
        for b, p, q, Lr in (('hip', h, k, .45), ('kn', k, n, .385)): d = nrm(q - p); Z = nrm(ez - d * (ez @ d)); B[b + s] = M(p, np.cross(-d, Z), -d * np.linalg.norm(q - p) / Lr, Z)
        B['an' + s] = M(n, ex, ey, ez)
    return B
SHAPES = {'blink': {'AU_45_Blink': 1}, 'look': {'AU_64_EyesDown': 1},
  'strain': {'AU_04_BrowLowerer': .30, 'AU_07_LidTightener': .5, 'AU_24_LipPressor': .5, 'AU_06_CheekRaiser': .25},
  'ease': {'AU_12_LipCornerPuller': .55, 'AU_01_InnerBrowRaiser': .10, 'AU_06_CheekRaiser': .12}}
for name, c in json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/people.json')).items():
    d = R + c['avatar']; b = c['avatar'].split('/')[1]; S = c.get('size', .98)
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f'{d}/Export/{b}_facial.fbx')
    o = [x for x in bpy.data.objects if x.type == 'MESH'][0]; a = [x for x in bpy.data.objects if x.type == 'ARMATURE'][0]; me = o.data; mw = np.array(o.matrix_world)[:3, :3]
    vec = lambda co: flip(np.array([p[:] for p in co]) @ mw.T) * S
    P = vec([v.co for v in me.vertices]); J = {q.name.replace('Bip01 ', ''): flip(np.array((a.matrix_world @ q.head_local)[:])) * S for q in a.data.bones}; gn = {g.index: g.name for g in o.vertex_groups}
    W = np.zeros((len(P), len(BN))); eye = np.zeros(len(P), int)
    for v in me.vertices:
        for g in v.groups:
            n = gn[g.group]
            if n.endswith('Eye') and g.weight > .5: eye[v.index] = 1 if n.endswith('LEye') else 2
            for t, k in bone_map(n): W[v.index, BI[t]] += g.weight * k
    for s in 'LR':                                                    # the forearm turns gradually towards the wrist
        e, w = J[s + ' Forearm'], J[s + ' Hand']; t = np.clip(((P - e) @ (w - e)) / ((w - e) @ (w - e)), 0, 1); t = np.clip((t - .2) / .6, 0, 1); k = W[:, BI['el' + s]].copy(); W[:, BI['tw' + s]] = k * t; W[:, BI['el' + s]] = k * (1 - t)
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9); B = binds(J)
    if c.get('inset'):                                                # shoulders and chest a little slimmer, so that the straps lie on top
        T_ = np.array([[p.vertices[0], p.vertices[i], p.vertices[i + 1]] for p in me.polygons for i in range(1, len(p.vertices) - 1)]); _, wd = np.unique(np.round(P, 4), axis=0, return_inverse=True); wd = wd.ravel(); q = np.zeros((wd.max() + 1, 3)); f_ = np.cross(P[T_[:, 1]] - P[T_[:, 0]], P[T_[:, 2]] - P[T_[:, 0]]); [np.add.at(q, wd[T_[:, k]], f_) for k in range(3)]; q /= np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)
        k = np.clip((W[:, BI['ribs']] + W[:, BI['shL']] + W[:, BI['shR']] - .5) / .3, 0, 1) * np.clip((J['Neck'][1] - P[:, 1]) / .03, 0, 1) * np.clip((.27 - np.abs(P[:, 0])) / .06, 0, 1); P = P - q[wd] * (c['inset'] * k)[:, None]
    if c.get('collar'):                                               # a high collar stands off a little, so that a bent head has room
        mt = np.zeros(len(P), bool); hd = {i for i, m in enumerate(me.materials) if 'body' in m.name}
        for p in me.polygons:
            if p.material_index in hd: mt[list(p.vertices)] = True
        y0 = J['Neck'][1] - .02; k = np.clip((P[:, 1] - y0) / .06, 0, 1) * mt * (np.abs(P[:, 0]) < .12); ax = J['Neck'] * [0, 0, 1]
        P[:, 0] *= 1 + k * (c['collar'] - 1); P[:, 2] = ax[2] + (P[:, 2] - ax[2]) * (1 + k * (c['collar'] - 1)); P[:, 1] -= k * .012
    kb = me.shape_keys.key_blocks; base = vec([p.co for p in kb['Basis'].data]); D = {k: sum((vec([p.co for p in kb[t].data]) - base) * x for t, x in m.items()) for k, m in SHAPES.items()}
    for k in D: D[k][eye > 0] = 0                                     # the eyeballs are turned by the page
    # ---- colour and relief sheets: [ body 1024 | head 1024 ] over [ hair and lashes 512 ] ----
    mats = [m.name.split('_')[-1] for m in me.materials]; tile = {'body': (0, 0, 1024), 'head': (1024, 0, 1024), 'opacity': (0, 1024, 512)}
    A = np.zeros((1536, 2048, 4), 'f4'); N = np.zeros((1024, 2048, 3), 'f4') + 128
    for m in mats:
        x, y, s = tile[m]; f = lambda k: glob.glob(f'{d}/Textures/*_{m}_{k}.tga')[0]; i = np.array(Image.open(f('color')).convert('RGBA' if m == 'opacity' else 'RGB')).astype('f4')
        if m == 'opacity':                                            # colour under the transparent parts
            al = i[..., 3:] / 255; acc, w = i[..., :3] * al, al[..., 0]; g = acc.copy(); gw = w.copy()
            for q in (5, 17, 51, 151): bw = cv2.blur(w, (q, q)); h = (gw < .3) & (bw > 1e-3); g[h] = (cv2.blur(acc, (q, q)) / np.maximum(bw, 1e-4)[..., None])[h]; gw[h] = 1
            i[..., :3] = np.where(al > .3, i[..., :3], g)
        i = cv2.resize(i, (s, s), interpolation=cv2.INTER_AREA)
        if m in c.get('tint', {}):                                    # quieter clothes; the hands on the same sheet keep their colour
            r, g, b_, sat, hue = c['tint'][m]; v = i[..., :3]
            if hue: h = cv2.cvtColor(np.clip(v / 255, 0, 1).astype('f4'), cv2.COLOR_RGB2HSV); h[..., 0] = (h[..., 0] + hue) % 360; v = cv2.cvtColor(h, cv2.COLOR_HSV2RGB) * 255
            gm = v.mean(2, keepdims=True); v = np.clip((gm + (v - gm) * sat) * [r, g, b_], 0, 255); mk = np.zeros((s, s), 'u1')
            if m == 'body':
                hw = W[:, [BI[b] for b in BN if b[:2] == 'wr' or b[0] == 'f']].sum(1)
                for p in me.polygons:
                    if mats[p.material_index] == 'body' and min(hw[me.loops[l].vertex_index] for l in p.loop_indices) > .5 and c.get('keephands', 1): cv2.fillPoly(mk, [np.round(np.array([[me.uv_layers[0].data[l].uv[0] * s, (1 - me.uv_layers[0].data[l].uv[1]) * s] for l in p.loop_indices])).astype(int)], 1)
            if not hue: h = cv2.cvtColor(np.clip(i[..., :3] / 255, 0, 1).astype('f4'), cv2.COLOR_RGB2HSV); mk |= cv2.morphologyEx(((h[..., 0] > 4) & (h[..., 0] < 42) & (h[..., 1] > .15) & (h[..., 2] > .5)).astype('u1'), cv2.MORPH_CLOSE, np.ones((9, 9)))   # bare arms, gloves and boots too
            mk = cv2.GaussianBlur(cv2.dilate(mk, np.ones((5, 5))).astype('f4'), (0, 0), 1.5)[..., None]; i[..., :3] = i[..., :3] * mk + v * (1 - mk)
        if m == 'body' and c.get('shoes'):                            # quieter shoes
            mk = np.zeros((s, s), 'u1'); fw = W[:, [BI['anL'], BI['anR']]].sum(1)
            for p in me.polygons:
                if mats[p.material_index] == 'body' and min(fw[v] for v in p.vertices) > .6: cv2.fillPoly(mk, [np.round(np.array([[me.uv_layers[0].data[l].uv[0] * s, (1 - me.uv_layers[0].data[l].uv[1]) * s] for l in p.loop_indices])).astype(int)], 1)
            i[..., :3] *= 1 - (1 - np.array(c['shoes'])) * cv2.dilate(mk, np.ones((7, 7)))[..., None]
        A[y:y + s, x:x + s, :i.shape[2]] = i; A[y:y + s, x:x + s, 3] = i[..., 3] if m == 'opacity' else 255
        if m != 'opacity':
            n_ = cv2.resize(np.array(Image.open(f('normal')).convert('RGB')).astype('f4'), (s, s), interpolation=cv2.INTER_AREA); sp = cv2.resize(np.array(Image.open(f('specular')).convert('L')).astype('f4'), (s, s), interpolation=cv2.INTER_AREA); N[y:y + s, x:x + s] = np.dstack([n_[..., :2], sp])
    A[1024:, 512:, 3] = 255
    Image.fromarray(np.clip(A, 0, 255).astype('u1'), 'RGBA').save(f'{O}/person_{name}.webp', quality=84, method=6, exact=True); Image.fromarray(np.clip(N, 0, 255).astype('u1')).save(f'{O}/person_{name}_n.webp', quality=82, method=6)
    # ---- mesh ----
    uv = np.array([q.uv[:] for q in me.uv_layers[0].data]); nl = flip(np.array([q.vector[:] for q in me.corner_normals]) @ np.array(o.matrix_world.to_3x3().inverted().transposed()).T); nl /= np.maximum(np.linalg.norm(nl, axis=1, keepdims=True), 1e-9)
    seen, vi, vu, vn, idx = {}, [], [], [], []
    for p in me.polygons:
        x, y, s = tile[mats[p.material_index]]; L = list(p.loop_indices)
        for q in range(1, len(L) - 1):
            for l in (L[0], L[q], L[q + 1]):
                v = me.loops[l].vertex_index; e = .5 / s; u = np.clip(uv[l] % 1.0 if ((uv[l] < -.01) | (uv[l] > 1.01)).any() else uv[l], e, 1 - e); k = (v, p.material_index, *np.round(u, 5), *np.round(nl[l], 2))
                if k not in seen: seen[k] = len(vi); vi.append(v); vu.append([(x + s * u[0]) / 2048, 1 - (y + s * (1 - u[1])) / 1536]); vn.append(nl[l])
                idx.append(seen[k])
    vi, vu, vn, idx = np.array(vi), np.array(vu), np.array(vn), np.array(idx).reshape(-1, 3); vp = P[vi]
    # ---- rounder outlines: long edges across a strong bend get a point in the middle, moved out onto the curve ----
    AT = np.hstack([vu, vn, W[vi]] + [D[k][vi] for k in D]); ey_ = eye[vi]; mt_ = np.where(vu[:, 1] < 1 / 3, 1, 0)
    for _pass in range(2):
        _, wid = np.unique(np.round(vp, 5), axis=0, return_inverse=True); wid = wid.ravel(); an = np.zeros((wid.max() + 1, 3)); fc = np.cross(vp[idx[:, 1]] - vp[idx[:, 0]], vp[idx[:, 2]] - vp[idx[:, 0]]); fl_ = np.linalg.norm(fc, axis=1, keepdims=True); fu = fc / np.maximum(fl_, 1e-12)
        cnt = np.zeros(len(an)); [np.add.at(an, wid[idx[:, k]], fu) for k in range(3)]; [np.add.at(cnt, wid[idx[:, k]], 1) for k in range(3)]; coh = np.linalg.norm(an, axis=1) / np.maximum(cnt, 1); an /= np.maximum(np.linalg.norm(an, axis=1, keepdims=True), 1e-9)
        mids, newP, newA, newE, newM, out = {}, [], [], [], [], []; split = {}
        def want(a, b):
            k = (min(wid[a], wid[b]), max(wid[a], wid[b]))
            if k not in split:
                L = np.linalg.norm(vp[a] - vp[b]); th = np.arccos(np.clip(an[k[0]] @ an[k[1]], -1, 1)); split[k] = bool(L * th / 8 > c.get('fine', .0011) and th < 1.7 and coh[k[0]] > .55 and coh[k[1]] > .55 and not (ey_[a] or ey_[b] or mt_[a] or mt_[b]))
            return split[k]
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in mids:
                a, b = k; m = (vp[a] + vp[b]) / 2; na, nb = an[wid[a]], an[wid[b]]; q = ((m - ((m - vp[a]) @ na) * na) + (m - ((m - vp[b]) @ nb) * nb)) / 2; mids[k] = len(vp) + len(newP); newP.append(m + .8 * (q - m)); at_ = (AT[a] + AT[b]) / 2; at_[2:5] = nrm(at_[2:5]) if np.linalg.norm(at_[2:5]) > 1e-6 else at_[2:5]; newA.append(at_); newE.append(0); newM.append(0)
            return mids[k]
        for a, b, d_ in idx.tolist():
            w_ = [want(a, b), want(b, d_), want(d_, a)]; n = sum(w_)
            if n == 0: out.append([a, b, d_])
            elif n == 3: x, y, z = mid(a, b), mid(b, d_), mid(d_, a); out += [[a, x, z], [x, b, y], [z, y, d_], [x, y, z]]
            else:
                while not (w_[0] and not w_[2]) if n == 1 else not (w_[0] and w_[1]): a, b, d_ = b, d_, a; w_ = w_[1:] + w_[:1]
                if n == 1: x = mid(a, b); out += [[a, x, d_], [x, b, d_]]
                else: x, y = mid(a, b), mid(b, d_); out += [[x, b, y], [a, x, y], [a, y, d_]]
        if not newP: break
        vp = np.vstack([vp, newP]); AT = np.vstack([AT, newA]); ey_ = np.concatenate([ey_, newE]).astype(int); mt_ = np.concatenate([mt_, newM]); idx = np.array(out)
    vu, vn, Wv = AT[:, :2], AT[:, 2:5], AT[:, 5:5 + len(BN)]; Dv = {k: AT[:, 5 + len(BN) + 3 * i:8 + len(BN) + 3 * i] for i, k in enumerate(D)}
    for s in 'LR':                                                    # soles on the ground: lowest point 0.08 m under the ankle
        m = Wv[:, BI['an' + s]] > .9; low = B['an' + s][1, 3] - vp[m, 1].min(); B['an' + s][:3, 1] *= low / .08
    wj = np.argsort(-Wv, 1)[:, :4]; ww = np.take_along_axis(Wv, wj, 1); ww /= ww.sum(1, keepdims=True); wq = np.round(ww * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
    hand = Wv[:, [BI[b] for b in BN if b[:2] == 'wr' or b[0] == 'f']].sum(1); kind = np.where(ey_ > 0, ey_, np.where(vu[:, 1] < 1 / 3, 3, np.where(vu[:, 0] > .5, 4, np.where(hand > .5, 5, 0))))   # 1 2 eyes, 3 hair and lashes, 4 head, 5 hands, 0 clothes
    lo, hi = vp.min(0), vp.max(0); blobs = [np.round((vp - lo) / (hi - lo) * 65535).astype('<u2'), np.round(vu * 65535).astype('<u2'), np.round(vn * 127).astype('i1'), wj.astype('u1'), wq.astype('u1'), kind.astype('u1'), idx.astype('<u2')]; sc = {}
    for k, q in D.items(): m = float(np.abs(q).max()); sc[k] = m; blobs.append(np.round(Dv[k] / m * 127).astype('i1'))
    head = json.dumps({'n': len(vp), 'tri': len(idx), 'lo': lo.tolist(), 'hi': hi.tolist(), 'shapes': sc, 'eyes': [np.round(J['LEye'], 5).tolist(), np.round(J['REye'], 5).tolist()], 'eyeR': float(np.linalg.norm(P[eye == 1] - J['LEye'], axis=1).max()), 'bones': BN, 'inv': [np.round(np.linalg.inv(B[b]).T.ravel(), 6).tolist() for b in BN]}).encode(); head += b' ' * (-len(head) % 4)
    open(f'{O}/person_{name}.bin', 'wb').write(np.array([len(head)], '<u4').tobytes() + head + b''.join(x.tobytes() + b'\0' * (-len(x.tobytes()) % 4) for x in blobs))
    print(name, b, 'vertices', len(vp), 'triangles', len(idx), 'height', round(hi[1] - lo[1], 3), {k: round(v * 1000, 1) for k, v in sc.items()}, 'KB', [os.path.getsize(f'{O}/person_{name}{x}') // 1024 for x in ('.bin', '.webp', '_n.webp')])
