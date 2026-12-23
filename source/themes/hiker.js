// The hiker: body, backpack, map and compass, pose system and walk cycle. Owned separately from the choreography
// (letting_go.js) so the character can be improved without touching staging. Keep the API at the bottom stable.
//
// Build: stylised low-poly figure, about 1.8 m tall. Every bone is one mesh of merged parts coloured per vertex with a
// single shared material, so the whole figure costs about 20 draw calls and a few thousand triangles.
import * as THREE from '../../vendor/three.module.js';
import { createPerson } from '../realism/person.js';
const V3 = THREE.Vector3;
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const TAU = Math.PI * 2;

// Pose: joint angles in radians. tx torso lean forward, ty twist, tz roll; hx head pitch (down +), hy head yaw (left +);
// s*x shoulder swing (forward -), s*z shoulder spread (out: left +, right -); e* elbow (bend -); th* hip (forward -);
// k* knee (bend +); br breath. The body faces +z in its own space and its right side is -x. New keys may be added
// (default 0) but existing keys and signs must keep their meaning, because letting_go.js keyframes use them.
// Added keys (all default 0): px pelvis side shift (m, left +), py pelvis yaw, pz pelvis roll (left hip up +),
// aL/aR ankle (toes up +; 0 keeps the sole level with the ground), wL/wR wrist flexion towards the palm (+),
// sh raises both shoulders (m; tension). The wrists also flex a little on their own when the elbow is bent past ~90 degrees (fists on the shoulder straps).
export const KEYS = ['tx', 'ty', 'tz', 'hx', 'hy', 'sLx', 'sLz', 'sRx', 'sRz', 'eL', 'eR', 'thL', 'thR', 'kL', 'kR', 'br',
  'px', 'py', 'pz', 'aL', 'aR', 'wL', 'wR', 'sh'];
export const P = o => Object.assign(Object.fromEntries(KEYS.map(k => [k, 0])), o);
export const mixP = (a, b, s) => { const o = {}; for (const k of KEYS) { const x = a[k] || 0; o[k] = x + ((b[k] || 0) - x) * s; } return o; };
export const kf = (u, keys) => {
  if (u <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (u <= keys[i][0]) return mixP(keys[i - 1][1], keys[i][1], smooth((u - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])));
  return keys[keys.length - 1][1];
};

// Leg: hip -> knee 0.45 m, knee -> ankle 0.385 m, ankle -> sole 0.08 m (the foot is kept level, so the sole is straight
// below the ankle). Height of the hip joint above the ground for given hip and knee angles (the lower foot touches the ground).
const THIGH = 0.45, SHIN = 0.385, ANKLE_H = 0.08;
export const legH = (th, k) => THIGH * Math.cos(th) + SHIN * Math.cos(th + k) + ANKLE_H;
// How far the ankle (and the sole under it) is ahead of the hip joint, in the body's forward direction (m).
export const footFwd = (th, k) => -(THIGH * Math.sin(th) + SHIN * Math.sin(th + k));

// Periodic Catmull-Rom curve through knots [[p, v], ...], p ascending in [0, 1) starting at 0.
function cyc(p, K) {
  const n = K.length; p -= Math.floor(p);
  let i = 0; for (let j = 0; j < n; j++) if (K[j][0] <= p) i = j;
  const at = j => { const m = ((j % n) + n) % n; return [K[m][0] + Math.floor(j / n), K[m][1]]; };
  const [p0, v0] = at(i - 1), [p1, v1] = at(i), [p2, v2] = at(i + 1), [p3, v3] = at(i + 2);
  const h = p2 - p1, t = (p - p1) / h, m1 = (v2 - v0) / (p2 - p0) * h, m2 = (v3 - v1) / (p3 - p1) * h;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * v1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * v2 + (t3 - t2) * m2;
}
// Gait, per leg, phase p in [0,1): 0 toe-off, swing to heel strike at SW, stance to 1.
const SW = 0.4;
const KNEE_K = [[0, 0.55], [0.14, 1.0], [0.3, 0.42], [0.4, 0.05], [0.5, 0.2], [0.7, 0.05], [0.88, 0.16]];   // x B
const ANK_K = [[0, -0.3], [0.12, -0.02], [0.3, 0.12], [0.4, 0.18], [0.5, 0.0], [0.78, 0.0], [0.9, -0.12]];
// Ankle ahead of the hip, in strides: the stance foot stays put on the ground while the body passes over it, and the
// swing foot moves smoothly to its next footprint (no foot sliding when the root advances one stride per cycle).
// The swing foot reaches its next footprint at 72% of the swing and then only comes down (heel strike) while the knee
// straightens, so it never glides along the ground before it is planted.
const footRel = p => p < SW ? -(1 - SW) / 2 + smooth(Math.min(1, p / (0.72 * SW))) - p : -(1 - SW) / 2 + 1 - p;
// Solve the hip angle that puts the ankle f metres ahead of the hip for a given knee bend.
export function hipFor(f, k, th0) {
  let th = th0;
  for (let i = 0; i < 4; i++) {
    const g = footFwd(th, k) - f, dg = -(THIGH * Math.cos(th) + SHIN * Math.cos(th + k));
    th -= g / dg;
  }
  return th;
}

// Walk cycle layered on a base pose: d = distance walked (m), w = 0..1 fade, stride (m per cycle), A hip swing (the actual
// swing is derived from the stride so the feet do not slide; A is kept for the signature), B knee lift, arm swing.
export const walk = (base, d, w, stride, A, B, arm) => {
  const o = Object.assign({}, base); for (const k of KEYS) o[k] = o[k] || 0;
  if (w <= 0) return o;
  const pL = d / stride + 0.25, pR = pL + 0.5;
  for (const [s, p] of [['L', pL], ['R', pR]]) {
    const th0 = o['th' + s], k0 = o['k' + s], q = p - Math.floor(p);
    const k = k0 + w * B * cyc(q, KNEE_K);
    const f = footFwd(th0, k0) + w * stride * footRel(q);
    o['th' + s] = th0 + w * (hipFor(f, k, th0) - th0);
    o['k' + s] = k;
    o['a' + s] += w * cyc(q, ANK_K);
  }
  const sL = Math.sin(TAU * (pL - 0.15)), st = Math.sin(TAU * (pL - 0.45)), bob = Math.sin(TAU * 2 * (pL - 0.42));
  o.py += -w * 0.07 * sL;                 // pelvis turns with the forward leg
  o.pz += w * 0.035 * st;                 // swing-side hip drops
  o.px += w * 0.018 * st;                 // weight shifts over the stance foot
  o.ty += w * 0.05 * sL;                  // shoulders counter-rotate
  o.tz -= w * 0.02 * st;
  o.tx += w * 0.015 * bob;
  o.hx -= w * 0.02 * bob; o.hy -= w * 0.04 * sL;   // the head stays steady
  if (arm) {
    const aL = Math.sin(TAU * (pL - 0.12));
    o.sLx += w * arm * aL; o.sRx -= w * arm * aL;
    o.eL -= w * arm * 0.45 * Math.max(0, -aL); o.eR -= w * arm * 0.45 * Math.max(0, aL);
  }
  return o;
};

// ---------- geometry helpers (all parts are baked into per-bone meshes with vertex colours) ----------
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _p = new V3(), _c = new THREE.Color();
function bake(geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _m4.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); geo.applyMatrix4(_m4);
  const n = geo.attributes.position.count, a = new Float32Array(n * 3); _c.setHex(hex);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo;
}
function merge(list) {
  let vc = 0, ic = 0; for (const g of list) { vc += g.attributes.position.count; ic += g.index ? g.index.count : g.attributes.position.count; }
  const out = new THREE.BufferGeometry(), idx = new Uint32Array(ic);
  for (const n of ['position', 'normal', 'color']) {
    const arr = new Float32Array(vc * 3); let o = 0;
    for (const g of list) { arr.set(g.attributes[n].array, o); o += g.attributes[n].array.length; }
    out.setAttribute(n, new THREE.BufferAttribute(arr, 3));
  }
  let vo = 0, io = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo; else for (let i = 0; i < n; i++) idx[io++] = i + vo;
    vo += n;
  }
  out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeBoundingSphere(); return out;
}
// Loft along y through rings [y, rx, rz, cz = 0, n = 2 (superellipse exponent), cx = 0]; closed ends.
function loft(rings, seg = 12, caps = true, a0 = 0, a1 = TAU) {
  const pos = [], idx = [], full = a1 - a0 >= TAU - 1e-6, cols = full ? seg : seg + 1;
  for (const [y, rx, rz, cz = 0, n = 2, cx = 0] of rings) for (let i = 0; i < cols; i++) {
    const a = a0 + (a1 - a0) * i / seg, c = Math.cos(a), s = Math.sin(a), e = 2 / n;
    pos.push(cx + rx * Math.sign(c) * Math.abs(c) ** e, y, cz + rz * Math.sign(s) * Math.abs(s) ** e);
  }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * cols + i, b = j * cols + (i + 1) % cols, c = a + cols, d = b + cols; idx.push(a, c, b, b, c, d);
  }
  if (caps && full) {
    const r0 = rings[0], r1 = rings[rings.length - 1], nb = pos.length / 3;
    pos.push(r0[5] || 0, r0[0], r0[3] || 0, r1[5] || 0, r1[0], r1[3] || 0);
    const top = (rings.length - 1) * cols;
    for (let i = 0; i < seg; i++) { idx.push(nb, i, (i + 1) % seg); idx.push(nb + 1, top + (i + 1) % seg, top + i); }
  }
  if (rings[0][0] > rings[rings.length - 1][0]) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }   // rings listed top-down
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function roundedBox(w, h, d, r, s = 2) {
  const g = new THREE.BoxGeometry(w, h, d, s, s, s), p = g.attributes.position, hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r, v = new V3(), c = new V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); c.set(Math.max(-hw, Math.min(hw, v.x)), Math.max(-hh, Math.min(hh, v.y)), Math.max(-hd, Math.min(hd, v.z)));
    v.sub(c); if (v.lengthSq() > 1e-9) v.setLength(r); p.setXYZ(i, c.x + v.x, c.y + v.y, c.z + v.z);
  }
  g.deleteAttribute('uv'); return mergeVerts(g);
}
// weld duplicate vertices of a geometry (so rounded boxes shade smoothly)
function mergeVerts(g) {
  const p = g.attributes.position, map = new Map(), rem = [], pos = [];
  for (let i = 0; i < p.count; i++) {
    const key = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    let j = map.get(key); if (j === undefined) { j = pos.length / 3; map.set(key, j); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } rem.push(j);
  }
  const idx = g.index ? Array.from(g.index.array, i => rem[i]) : rem, out = new THREE.BufferGeometry();
  const clean = []; for (let i = 0; i < idx.length; i += 3) if (idx[i] !== idx[i + 1] && idx[i + 1] !== idx[i + 2] && idx[i] !== idx[i + 2]) clean.push(idx[i], idx[i + 1], idx[i + 2]);
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setIndex(clean); out.computeVertexNormals(); return out;
}
const sphere = (r, ws = 12, hs = 9) => { const g = new THREE.SphereGeometry(r, ws, hs); g.deleteAttribute('uv'); return mergeVerts(g); };
const cyl = (r0, r1, h, s = 10, open = false) => { const g = new THREE.CylinderGeometry(r1, r0, h, s, 1, open); g.deleteAttribute('uv'); return g; };
// Flat band (strap) along points with outward normals, width w, thickness t
function band(pts, nrm, w, t) {
  const pos = [], idx = [], N = pts.length;
  for (let i = 0; i < N; i++) {
    const p = pts[i], n = nrm[i].clone().normalize(), tg = pts[Math.min(N - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
    const sd = new V3().crossVectors(tg, n).normalize().multiplyScalar(w / 2);
    for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) pos.push(p.x + sd.x * a + n.x * t * b, p.y + sd.y * a + n.y * t * b, p.z + sd.z * a + n.z * t * b);
  }
  for (let i = 0; i < N - 1; i++) for (let k = 0; k < 4; k++) {
    const a = i * 4 + k, b = i * 4 + (k + 1) % 4, c = a + 4, d = b + 4; idx.push(a, b, c, b, d, c);
  }
  idx.push(0, 2, 1, 0, 3, 2); const e = (N - 1) * 4; idx.push(e, e + 1, e + 2, e, e + 2, e + 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const curvePts = (pts, n) => new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)), false, 'centripetal').getPoints(n);

// colours (sRGB hex)
const COL = {
  jacket: 0x3e6b70, jacketDk: 0x2c4a4e, zip: 0x1f2a2b, trousers: 0x5a5444, trousersDk: 0x46412f,
  leather: 0x6b4529, leatherDk: 0x4a2f1c, sole: 0x2a2421, lace: 0xc2a26c,
  skin: 0xd09e7a, skinDk: 0xb3805f, hair: 0x5e4332, hat: 0xa89a70, hatBand: 0x5b4a30, buff: 0xb8863a,
  pack: 0xa04c2a, packDk: 0x6e3420, packTrim: 0x33363a, strap: 0x2a2826, strapPad: 0x2f3336, strapWeb: 0x565c60, buckle: 0x8a8d90, frame: 0xa9adb0,
  roll: 0x5b6d48, rollDk: 0x47563a, bottle: 0x5a87a8, black: 0x1c1c1c, panel: 0x3b3d40,
};

// createHiker(ctx, group) builds the figure under group and returns handles:
//   root (place and turn this), pelvis (its y is set by the caller), chest, straps (shoulder straps and hip belt while the
//   pack is worn), packAnchor (where the worn pack sits; the caller may set its y, base 0.29), pack (separate object in
//   group), map (held map group; scale 0.4 folded .. 1 open), blob / packBlob (soft contact shadows), applyPose(pose).
//   Extra handles: head, hands { L, R } (wrist groups), feet { L, R } (ankle groups), gripPoint(side, out) (world point
//   in a hand's grip), HAUL (pack-space point of the pack's haul loop), stats() -> { meshes, triangles }.
// opts.person: which body to wear ('traveller', 'wader', 'gardener', 'sitter'; tools/people). The simple figure below is still
// built as the joints' reference shape but is only shown without a person.
export function createHiker(ctx, group, opts = {}) {
  const { stdMat, T } = ctx;
  const bodyMat = stdMat({ vertexColors: true, roughness: 0.86, metalness: 0 });
  const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const parts = new Map();
  const part = (bone, geo, hex, ...tr) => { if (!parts.has(bone)) parts.set(bone, []); parts.get(bone).push(bake(geo, hex, ...tr)); };
  const meshes = [];
  const finish = (bone, mat = bodyMat, cast = true, offset = null) => {
    const g = merge(parts.get(bone)); if (offset) g.translate(...offset);
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; bone.add(m); meshes.push(m); return m;
  };

  // ---------- skeleton ----------
  // Body faces +z in its own space; its right side is -x. Pivots sit at the joints. Hip joints 0.92 m above the ground.
  const root = new THREE.Group(); root.visible = false; group.add(root);
  const pelvis = grp(root, 0, 0.92, 0); pelvis.rotation.order = 'YXZ';
  const torso = grp(pelvis, 0, 0.05, 0); torso.rotation.order = 'YXZ';      // lower spine
  const chest = grp(torso, 0, 0.22, 0); chest.rotation.order = 'YXZ';       // upper spine (abs ~1.19 m)
  const ribs = grp(chest, 0, 0.1, 0);                                         // breathing
  const wornBody = !!opts.person;   // the skinned people have a natural neck length and lower shoulders
  const head = grp(chest, 0, wornBody ? 0.36 : 0.325, 0.012); head.rotation.order = 'YXZ';
  const arm = side => {
    const sh = grp(chest, 0.182 * side, wornBody ? 0.18 : 0.225, -0.008);
    const el = grp(sh, 0, -0.3, 0);
    const wr = grp(el, 0, -0.245, 0);
    return { sh, el, wr, side };
  };
  const aL = arm(1), aR = arm(-1);
  const leg = side => {
    const hip = grp(pelvis, 0.095 * side, 0, 0);
    const kn = grp(hip, 0, -THIGH, 0);
    const an = grp(kn, 0, -SHIN, 0);
    return { hip, kn, an, side };
  };
  const lL = leg(1), lR = leg(-1);

  // ---------- body ----------
  // pelvis and seat (trousers)
  part(pelvis, loft([[-0.108, 0.09, 0.066, 0.0, 2.2], [-0.085, 0.145, 0.098, -0.006, 2.2], [-0.03, 0.165, 0.111, -0.008, 2.2], [0.04, 0.158, 0.106, -0.004, 2.2], [0.1, 0.15, 0.1, 0.0, 2.2]], 16), COL.trousers);
  // legs
  for (const L of [lL, lR]) {
    part(L.hip, loft([[0.06, 0.05, 0.055], [0.02, 0.08, 0.085, 0.004], [-0.12, 0.083, 0.086, 0.008], [-0.3, 0.07, 0.072, 0.006], [-0.43, 0.06, 0.063, 0.002], [-0.48, 0.045, 0.05]], 10), COL.trousers);
    part(L.hip, roundedBox(0.045, 0.06, 0.012, 0.004, 1), COL.trousersDk, 0.083 * L.side, -0.2, 0.02, 0, 0.35 * L.side, 0);   // cargo pocket flap
    part(L.hip, roundedBox(0.012, 0.12, 0.07, 0.005, 1), COL.trousersDk, 0.085 * L.side, -0.25, 0.0);                       // cargo pocket
    part(L.kn, loft([[0.045, 0.042, 0.044], [0.0, 0.054, 0.057, 0.0], [-0.12, 0.06, 0.062, -0.004], [-0.26, 0.057, 0.059, -0.002], [-0.32, 0.063, 0.068, 0.004], [-0.335, 0.063, 0.068, 0.004], [-0.345, 0.05, 0.055, 0.004]], 10), COL.trousers);
    // boot: sole, heel, upper, toe box, padded collar, tongue and laces
    const B = L.an;
    part(B, roundedBox(0.108, 0.026, 0.29, 0.011), COL.sole, 0, -0.067, 0.048);
    part(B, loft([[-0.058, 0.05, 0.052, -0.01, 2.6], [0.0, 0.052, 0.054, -0.008, 2.4], [0.055, 0.054, 0.056, -0.004, 2.2], [0.07, 0.05, 0.051, -0.004, 2]], 10), COL.leather);   // shaft
    part(B, loft([[0.058, 0.057, 0.06, 0.002], [0.078, 0.055, 0.058, 0.0], [0.085, 0.045, 0.048, 0.0]], 10, false), COL.leatherDk);                               // padded collar
    // upper: lofted along the foot (rings [z, half width, half height, -centre y]), rotated so the loft axis points forward
    const up = [[-0.097, 0.03, 0.022, 0.03], [-0.088, 0.044, 0.04, 0.018], [-0.06, 0.05, 0.05, 0.009], [-0.01, 0.051, 0.05, 0.008], [0.03, 0.052, 0.045, 0.012],
      [0.075, 0.053, 0.037, 0.019], [0.12, 0.052, 0.03, 0.025], [0.16, 0.048, 0.026, 0.029], [0.185, 0.036, 0.021, 0.033], [0.197, 0.016, 0.012, 0.036]];
    part(B, loft(up.map(([z, rx, ry, cy]) => [z, rx, ry, cy, 2.6]), 12).rotateX(Math.PI / 2), COL.leather);
    part(B, loft(up.slice(5).map(([z, rx, ry, cy]) => [z, rx + 0.002, ry * 0.55, cy + ry * 0.45 + 0.001, 2.6]), 12).rotateX(Math.PI / 2), COL.leatherDk);   // toe rand
    part(B, roundedBox(0.04, 0.01, 0.1, 0.004, 1), COL.leatherDk, 0, 0.024, 0.085, 0.3, 0, 0);                                                                 // tongue
    for (const z of [0.065, 0.088, 0.111, 0.134]) for (const sd of [-1, 1]) part(B, roundedBox(0.044, 0.005, 0.006, 0.002, 1), COL.lace, 0, 0.033 - (z - 0.065) * 0.3, z, 0.3, sd * 0.45, 0);   // crossed laces
  }
  // abdomen (jacket, lower half) with a hem band
  part(torso, loft([[-0.09, 0.172, 0.12, 0.0, 2.2], [-0.04, 0.169, 0.118, 0.0, 2.2], [0.04, 0.163, 0.113, 0.002, 2.2], [0.14, 0.16, 0.11, 0.004, 2.2], [0.25, 0.153, 0.103, 0.006, 2.2]], 16), COL.jacket);
  part(torso, loft([[-0.105, 0.176, 0.124, 0.0, 2.2], [-0.07, 0.177, 0.125, 0.0, 2.2]], 16), COL.jacketDk);
  part(torso, roundedBox(0.008, 0.26, 0.006, 0.002, 1), COL.zip, 0, 0.04, 0.117);                                                                                  // zip
  for (const sd of [-1, 1]) part(torso, roundedBox(0.075, 0.012, 0.01, 0.003, 1), COL.jacketDk, 0.1 * sd, 0.03, 0.096, 0, 0.6 * sd, 0);                         // hand pockets
  // chest (jacket, upper half), collar, neck and buff
  const chestRings = [[-0.075, 0.148, 0.1, 0.004, 2.2], [-0.035, 0.169, 0.119, 0.008, 2.2], [0.03, 0.173, 0.123, 0.012, 2.3], [0.11, 0.18, 0.127, 0.013, 2.4], [0.18, 0.185, 0.12, 0.006, 2.6], [0.225, 0.172, 0.105, -0.003, 2.6], [0.255, 0.13, 0.088, -0.008, 2.4], [0.275, 0.075, 0.068, -0.006, 2]];
  part(ribs, loft(chestRings, 16), COL.jacket);
  part(ribs, roundedBox(0.008, 0.19, 0.006, 0.002, 1), COL.zip, 0, 0.065, 0.133);
  for (const sd of [-1, 1]) {
    part(ribs, roundedBox(0.07, 0.05, 0.012, 0.004, 1), COL.jacketDk, 0.085 * sd, 0.14, 0.128, -0.05, 0.42 * sd, 0);                                             // chest pocket flaps
  }
  part(ribs, loft([[0.25, 0.078, 0.072, 0.0], [0.285, 0.074, 0.07, 0.002], [0.315, 0.07, 0.068, 0.002], [0.32, 0.062, 0.06, 0.002]], 14, false), COL.jacketDk);  // collar
  part(ribs, loft([[0.27, 0.058, 0.058], [0.33, 0.052, 0.054, 0.004], [0.345, 0.047, 0.05, 0.006]], 12, false), COL.buff);                                       // neck buff
  part(ribs, cyl(0.044, 0.042, 0.1, 10), COL.skin, 0, 0.37, 0.01);                                                                                               // neck
  // head: skull, ears, nose, short beard, hair under the hat, brimmed hiking hat
  part(head, sphere(1, 16, 12), COL.skin, 0, 0.118, 0.006, 0, 0, 0, 0.09, 0.11, 0.102);
  part(head, sphere(1, 12, 8), COL.hair, 0, 0.055, 0.03, 0, 0, 0, 0.08, 0.056, 0.08);                                                                        // beard and jaw
  part(head, sphere(1, 10, 6), COL.hair, 0, 0.087, 0.096, 0.3, 0, 0, 0.03, 0.011, 0.012);                                                                       // moustache
  part(head, sphere(1, 14, 10), COL.hair, 0, 0.135, -0.014, 0, 0, 0, 0.094, 0.098, 0.098);                                                                      // hair
  part(head, roundedBox(0.024, 0.042, 0.03, 0.01), COL.skinDk, 0, 0.112, 0.104, -0.18, 0, 0);                                                                    // nose
  for (const sd of [-1, 1]) {
    part(head, sphere(1, 8, 6), COL.skinDk, 0.09 * sd, 0.114, -0.004, 0, 0.2 * sd, 0, 0.014, 0.03, 0.021);                                                       // ears
    part(head, sphere(1, 6, 4), COL.black, 0.032 * sd, 0.132, 0.098, 0, 0, 0, 0.009, 0.007, 0.006);                                                              // eyes
    part(head, roundedBox(0.034, 0.008, 0.012, 0.003, 1), COL.hair, 0.034 * sd, 0.148, 0.097, 0, 0, -0.12 * sd);                                                    // brows
  }
  part(head, loft([[0.165, 0.1, 0.11, -0.004], [0.21, 0.098, 0.106, -0.004], [0.248, 0.09, 0.097, -0.004], [0.264, 0.07, 0.076, -0.004], [0.27, 0.035, 0.04, -0.004]], 14), COL.hat);   // crown
  part(head, loft([[0.163, 0.103, 0.113, -0.004], [0.19, 0.101, 0.11, -0.004]], 14), COL.hatBand);                                                            // band
  { const pr = [[0.096, 0.174], [0.168, 0.155], [0.171, 0.148], [0.096, 0.164], [0.096, 0.174]].map(([r, y]) => new THREE.Vector2(r, y)); // brim (closed profile)
    const g = new THREE.LatheGeometry(pr, 20); g.deleteAttribute('uv'); part(head, mergeVerts(g), COL.hat, 0, 0, -0.004, 0, 0, 0, 1, 1, 1.06); }
  // arms: sleeves with cuffs, mitten hands with a thumb (palm faces the body when the arm hangs)
  for (const A of [aL, aR]) {
    const sd = A.side;
    part(A.sh, loft([[0.04, 0.022, 0.024], [0.022, 0.048, 0.05], [-0.02, 0.056, 0.056], [-0.13, 0.051, 0.05], [-0.25, 0.046, 0.046], [-0.31, 0.041, 0.042]], 10), COL.jacket);
    part(A.el, loft([[0.035, 0.04, 0.041], [-0.01, 0.046, 0.046], [-0.11, 0.044, 0.043], [-0.2, 0.039, 0.039]], 10), COL.jacket);
    part(A.el, loft([[-0.2, 0.043, 0.042], [-0.237, 0.042, 0.041], [-0.243, 0.032, 0.032]], 10, false), COL.jacketDk);   // cuff
    part(A.el, cyl(0.026, 0.024, 0.04, 8), COL.skin, 0, -0.245, 0);                                                         // wrist
    part(A.wr, roundedBox(0.034, 0.085, 0.082, 0.015), COL.skin, 0, -0.045, 0.004);                                         // palm
    part(A.wr, roundedBox(0.03, 0.065, 0.074, 0.014), COL.skin, -0.007 * sd, -0.1, 0.0, 0, 0, 0.28 * sd);                   // curled fingers
    part(A.wr, new THREE.CapsuleGeometry(0.0115, 0.03, 2, 6).deleteAttribute('uv'), COL.skin, -0.012 * sd, -0.07, 0.04, 0.12, 0, 0.3 * sd);   // thumb
  }

  // ---------- straps while the pack is worn (chest space) and the hip belt (pelvis space, see applyPose) ----------
  const straps = grp(chest);
  // Each closure and shoulder strap is its own mesh so they can be released one at a time (sternum clip, hip buckle,
  // right shoulder, left shoulder). harness.L / .R are the shoulder straps (with load lifters and lower straps).
  const harnessL = grp(straps), harnessR = grp(straps), sternum = grp(straps);
  // measured on the dressed figure: the straps lie 1 cm above the jacket, over the shoulder and down the chest
  const strapPts = sd => curvePts([[0.095, 0.3, -0.125], [0.1, 0.345, -0.065], [0.102, 0.36, -0.01], [0.104, 0.336, 0.05], [0.106, 0.26, 0.106], [0.108, 0.2, 0.124], [0.112, 0.14, 0.154], [0.118, 0.07, 0.17], [0.124, -0.01, 0.178]].map(([x, y, z]) => [x * sd, y, z]), 26);
  const lowerPts = sd => curvePts([[0.124, -0.01, 0.18], [0.165, -0.06, 0.162], [0.205, -0.1, 0.075], [0.2, -0.12, -0.03], [0.15, -0.13, -0.115]].map(([x, y, z]) => [x * sd, y, z]), 12);
  const outN = pts => pts.map(p => new V3(p.x, Math.max(0, p.y - 0.2) * 1.6, p.z));
  for (const sd of [-1, 1]) {
    const hs = sd > 0 ? harnessL : harnessR;
    const sp = strapPts(sd); part(hs, band(sp, outN(sp), 0.056, 0.016), COL.strapPad); { const w = sp.map((q, i) => { const n = outN(sp)[i].clone().normalize(); return q.clone().addScaledVector(n, 0.0085); }); part(hs, band(w, outN(sp), 0.02, 0.003), COL.strapWeb); }   // padded strap with a webbing seam
    const lp = lowerPts(sd); part(hs, band(lp, outN(lp), 0.024, 0.006), COL.strap);
    const ll = curvePts([[0.1 * sd, 0.355, -0.05], [0.097 * sd, 0.36, -0.1], [0.09 * sd, 0.355, -0.145]], 5);   // load lifters
    part(hs, band(ll, ll.map(() => new V3(0, 1, 0.2)), 0.02, 0.005), COL.strap);
    part(hs, roundedBox(0.03, 0.022, 0.012, 0.004, 1), COL.buckle, 0.124 * sd, -0.01, 0.186);                   // strap adjuster
    finish(hs, bodyMat, false);
  }
  part(sternum, roundedBox(0.2, 0.016, 0.006, 0.003, 1), COL.strap, 0, 0.12, 0.172);                                // sternum strap
  part(sternum, roundedBox(0.034, 0.026, 0.012, 0.004, 1), COL.buckle, 0, 0.12, 0.176);
  finish(sternum, bodyMat, false);
  const hipBelt = new THREE.Group(); hipBelt.matrixAutoUpdate = false; straps.add(hipBelt);
  {
    const arc = [], nr = [];
    for (let i = 0; i <= 16; i++) {
      const a = -1.95 + 3.9 * i / 16, c = Math.cos(a), s = Math.sin(a);   // a = 0 at the front (+z)
      arc.push(new V3(0.183 * Math.sign(s) * Math.abs(s) ** 0.83, 0.07, 0.13 * Math.sign(c) * Math.abs(c) ** 0.83));
      nr.push(new V3(s, 0, c));
    }
    const pad = arc.filter((_, i) => i <= 4 || i >= 12), web = arc.slice(3, 14);
    part(hipBelt, band(arc.slice(0, 5), nr.slice(0, 5), 0.07, 0.02), COL.strap);
    part(hipBelt, band(arc.slice(12), nr.slice(12), 0.07, 0.02), COL.strap);
    part(hipBelt, band(web, nr.slice(3, 14), 0.028, 0.008), COL.strap);
    part(hipBelt, roundedBox(0.045, 0.032, 0.014, 0.005, 1), COL.buckle, 0, 0.07, 0.138);
    void pad;
  }
  finish(hipBelt, bodyMat, false);
  const packMount = grp(chest, 0, -0.22, 0);                   // packAnchor.y (base 0.29) is set by the caller
  const packAnchor = grp(packMount, 0, 0.29, -0.262);

  // ---------- backpack: a separate object so it can leave the body. Its back panel and straps face +z (towards the
  // wearer's back). Origin at the middle of the bag; lowest point (sleeping-pad roll) 0.37 m below it. ----------
  const pack = new THREE.Group(); pack.visible = false; group.add(pack);
  {
    const pk = pack;
    part(pk, loft([[-0.23, 0.15, 0.115, 0.0, 3], [-0.21, 0.165, 0.128, 0, 3], [-0.08, 0.172, 0.134, -0.004, 3.2], [0.1, 0.167, 0.13, -0.006, 3.2], [0.24, 0.156, 0.12, -0.002, 3], [0.29, 0.14, 0.102, 0.006, 2.8]], 16), COL.pack);
    part(pk, roundedBox(0.31, 0.05, 0.25, 0.02), COL.packTrim, 0, -0.225, 0);                                          // base
    part(pk, roundedBox(0.335, 0.105, 0.28, 0.045), COL.packDk, 0, 0.33, -0.018, -0.07, 0, 0);                         // lid
    part(pk, roundedBox(0.2, 0.012, 0.004, 0.003, 1), COL.black, 0, 0.345, -0.158, -0.07, 0, 0);                          // lid zip
    part(pk, roundedBox(0.255, 0.3, 0.06, 0.026), COL.packDk, 0, -0.03, -0.128);                                       // front pocket
    part(pk, roundedBox(0.2, 0.01, 0.004, 0.003, 1), COL.black, 0, 0.1, -0.159);
    for (const sd of [-1, 1]) {
      part(pk, roundedBox(0.022, 0.24, 0.008, 0.003, 1), COL.strap, 0.08 * sd, 0.2, -0.163);               // lid straps
      for (const y of [-0.02, 0.15]) part(pk, roundedBox(0.008, 0.02, 0.11, 0.003, 1), COL.strap, 0.169 * sd, y, -0.005); // side compression
      part(pk, roundedBox(0.03, 0.09, 0.15, 0.01), COL.packTrim, 0.16 * sd, -0.14, -0.004);                             // side pockets
    }
    part(pk, cyl(0.036, 0.036, 0.19, 12), COL.bottle, -0.19, -0.105, 0.0);                                             // bottle
    part(pk, cyl(0.021, 0.021, 0.03, 10), COL.black, -0.19, 0.003, 0.0);
    part(pk, cyl(0.068, 0.068, 0.44, 14).rotateZ(Math.PI / 2), COL.roll, 0, -0.302, -0.005);                           // sleeping-pad roll
    for (const x of [-0.2, 0.2]) part(pk, cyl(0.064, 0.064, 0.012, 14).rotateZ(Math.PI / 2), COL.rollDk, x + Math.sign(x) * 0.016, -0.302, -0.005);
    for (const x of [-0.12, 0.12]) part(pk, cyl(0.071, 0.071, 0.02, 14).rotateZ(Math.PI / 2), COL.strap, x, -0.302, -0.005);
    // back side: padded panel, frame bar, shoulder straps and hip-belt wings
    part(pk, roundedBox(0.27, 0.46, 0.03, 0.012), COL.panel, 0, 0.03, 0.128);
    part(pk, roundedBox(0.22, 0.02, 0.016, 0.006), COL.frame, 0, 0.255, 0.142);
    { const hl = curvePts([[-0.035, 0.27, 0.15], [-0.03, 0.31, 0.162], [0, 0.325, 0.165], [0.03, 0.31, 0.162], [0.035, 0.27, 0.15]], 8);   // haul loop
      part(pk, band(hl, hl.map(p => new V3(0, 0, 1)), 0.022, 0.008), COL.strap); }
    for (const sd of [-1, 1]) {
      const w1 = curvePts([[0.12, -0.235, 0.125], [0.17, -0.24, 0.2], [0.185, -0.245, 0.27], [0.183, -0.25, 0.31]].map(([x, y, z]) => [x * sd, y, z]), 6);
      part(pk, band(w1, w1.map(() => new V3(sd, 0, 0)), 0.075, 0.022), COL.strap);
    }
  }
  // the bag is cloth: soft folds that hang down, shallow quilting where it is stitched, and a weave close up (picture only)
  const clothMat = stdMat({ vertexColors: true, roughness: 0.9, metalness: 0 }); { const pk = clothMat.customProgramCacheKey(), prev = clothMat.onBeforeCompile;
    clothMat.onBeforeCompile = (sh, rr) => { prev.call(clothMat, sh, rr);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBag; varying vec3 vBagN;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vBag = position; vBagN = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vBag; varying vec3 vBagN;
        float bagF( vec3 p ) { float a = p.x * 23.0 + 9.0 * sin( p.y * 7.0 + p.z * 11.0 ), b = p.z * 27.0 + 7.0 * sin( p.y * 9.0 - p.x * 8.0 );
          return 0.0016 * sin( a + 2.0 * sin( p.y * 13.0 ) ) + 0.0014 * sin( b * 1.3 + 1.7 * sin( p.y * 17.0 + p.x * 12.0 ) ) + 0.0012 * sin( p.y * 58.0 + 3.0 * sin( p.x * 19.0 ) + 2.0 * sin( p.z * 21.0 ) ); }`)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        { vec3 e = vec2( 0.004, 0.0 ).xyy; float f0 = bagF( vBag ); vec3 gr = vec3( bagF( vBag + e.xyz ) - f0, bagF( vBag + e.yxz ) - f0, bagF( vBag + e.yzx ) - f0 ) / 0.004;
          vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition ), b0 = dFdx( vBag ), b1 = dFdy( vBag ); float h0 = dot( gr, b0 ), h1 = dot( gr, b1 ); vec3 r1 = cross( q1, normal ), r2 = cross( normal, q0 ); float dt = dot( q0, r1 ); normal = normalize( abs( dt ) * normal - sign( dt ) * ( h0 * r1 + h1 * r2 ) );
          diffuseColor.rgb *= 0.92 + 0.08 * smoothstep( -0.002, 0.002, f0 ); }`); };
    clothMat.customProgramCacheKey = () => pk + 'bag'; }
  const bigPack = finish(pack, clothMat);
  // The two shoulder straps hang from the top of the back panel and are free to swing once they are off the shoulders.
  const loose = {};
  for (const sd of [-1, 1]) {
    const g = grp(pack, 0.07 * sd, 0.26, 0.14); loose[sd > 0 ? 'L' : 'R'] = g;
    const s1 = curvePts([[0, 0, 0], [0.01, -0.06, 0.02], [0.03, -0.2, 0.026], [0.05, -0.34, 0.016], [0.07, -0.42, 0.002]].map(([x, y, z]) => [x * sd, y, z]), 10);
    part(g, band(s1, s1.map(() => new V3(0, 0, 1)), 0.055, 0.016), COL.strap);
    const w = curvePts([[0.07, -0.42, 0.002], [0.085, -0.5, 0.012], [0.08, -0.56, 0.004]].map(([x, y, z]) => [x * sd, y, z]), 5);   // its webbing end
    part(g, band(w, w.map(() => new V3(0, 0, 1)), 0.022, 0.005), COL.strap); finish(g, bodyMat, false);
  }
  // swing (radians away from the bag) and slack (0 = pulled flat, 1 = bowed out) of each strap
  const strapSwing = (side, swing, slack) => { const g = loose[side]; g.rotation.set(-swing, 0, 0); g.scale.set(1, 1 - 0.05 * slack, 1 + 2.4 * slack); };
  // a light day pack for scenes in which the load has no meaning: same colours and place, about a third of the volume
  const dayPack = new THREE.Group(); dayPack.visible = false; pack.add(dayPack);
  {
    part(dayPack, loft([[-0.15, 0.1, 0.05, 0.075, 3], [-0.135, 0.125, 0.07, 0.07, 3], [0.0, 0.135, 0.085, 0.06, 3], [0.13, 0.125, 0.075, 0.065, 2.8], [0.2, 0.095, 0.05, 0.08, 2.4], [0.225, 0.05, 0.03, 0.09, 2.2]], 16), COL.pack);
    part(dayPack, roundedBox(0.19, 0.15, 0.04, 0.018), COL.packDk, 0, -0.045, -0.03);
    part(dayPack, roundedBox(0.15, 0.008, 0.004, 0.002, 1), COL.black, 0, 0.02, -0.051);
    part(dayPack, roundedBox(0.23, 0.32, 0.02, 0.009), COL.panel, 0, 0.03, 0.13);
    { const hl = curvePts([[-0.03, 0.2, 0.135], [-0.025, 0.235, 0.145], [0.025, 0.235, 0.145], [0.03, 0.2, 0.135]], 6); part(dayPack, band(hl, hl.map(() => new V3(0, 0, 1)), 0.016, 0.006), COL.strap); }
    finish(dayPack);
  }
  const setPack = light => { bigPack.visible = loose.L.visible = loose.R.visible = !light; dayPack.visible = light; };

  // ---------- map and compass (control arm), held in front of the chest ----------
  const mc = document.createElement('canvas'); mc.width = 256; mc.height = 188; const mg = mc.getContext('2d');
  mg.fillStyle = '#ebdfbf'; mg.fillRect(0, 0, 256, 188);
  mg.fillStyle = 'rgba(120,160,90,0.35)'; for (const [x, y, r] of [[40, 50, 34], [70, 30, 26], [190, 60, 40], [215, 150, 30]]) { mg.beginPath(); mg.arc(x, y, r, 0, TAU); mg.fill(); }
  mg.strokeStyle = 'rgba(150,105,55,0.6)'; mg.lineWidth = 1.2;
  for (let k = 0; k < 9; k++) { mg.beginPath(); for (let x = 0; x <= 256; x += 8) { const y = 18 + k * 20 + Math.sin(x * 0.03 + k) * 10 + Math.sin(x * 0.011 + k * 2) * 6; if (x) mg.lineTo(x, y); else mg.moveTo(x, y); } mg.stroke(); }
  mg.strokeStyle = '#4f86b8'; mg.lineWidth = 3; mg.beginPath(); mg.moveTo(0, 150); mg.bezierCurveTo(80, 120, 150, 170, 256, 110); mg.stroke();
  mg.strokeStyle = '#b23b2a'; mg.setLineDash([6, 4]); mg.lineWidth = 2.5; mg.beginPath(); mg.moveTo(30, 20); mg.bezierCurveTo(90, 60, 120, 40, 200, 140); mg.stroke(); mg.setLineDash([]);
  mg.strokeStyle = 'rgba(40,60,120,0.25)'; mg.lineWidth = 1; for (let x = 32; x < 256; x += 32) { mg.beginPath(); mg.moveTo(x, 0); mg.lineTo(x, 188); mg.stroke(); }
  for (let y = 32; y < 188; y += 32) { mg.beginPath(); mg.moveTo(0, y); mg.lineTo(256, y); mg.stroke(); }
  mg.fillStyle = 'rgba(60,40,20,0.12)'; for (const x of [43, 85, 128, 171, 213]) mg.fillRect(x - 1, 0, 2, 188); mg.fillRect(0, 93, 256, 2);   // creases
  const mapTex = new THREE.CanvasTexture(mc); mapTex.colorSpace = THREE.SRGBColorSpace;
  const map = grp(chest, 0, 0.085, 0.51); map.visible = false;
  // The sheet folds like a real map: at map scale 0.4 (folded) it is a half-open accordion with its lower half folded
  // behind, about 0.43 m wide (between the hands); at scale 1 it is fully open (0.6 x 0.44 m) with slight creases.
  // The fold is driven from map.scale (set by the caller), whose size change it cancels.
  const sheetGeo = new THREE.PlaneGeometry(0.6, 0.44, 6, 2);
  const sheet = new THREE.Mesh(sheetGeo, stdMat({ map: mapTex, roughness: 0.92, side: THREE.DoubleSide, flatShading: true }));
  sheet.rotation.x = -1.05; sheet.castShadow = true; sheet.frustumCulled = false; map.add(sheet); meshes.push(sheet);
  let foldAt = -1;
  function foldMap(open) {
    open = Math.round(Math.min(1, Math.max(0, open)) * 200) / 200; if (open === foldAt) return; foldAt = open;
    const th = 0.76 * (1 - smooth((open - 0.2) / 0.8)) + 0.04, ps = 2.95 * (1 - smooth(open / 0.5)), w = 0.1, xs = [0], zs = [0];
    for (let j = 0; j < 6; j++) { xs.push(xs[j] + w * Math.cos(th)); zs.push(zs[j] + w * Math.sin(th) * (j % 2 ? -1 : 1)); }
    const xc = xs[6] / 2, ys = [0.22, 0, -0.22 * Math.cos(ps)], zr = [0, 0, -0.22 * Math.sin(ps) - 0.004 * Math.min(1, ps)], yc = (0.22 + Math.min(0, ys[2])) / 2;
    const p = sheetGeo.attributes.position;
    for (let iy = 0; iy < 3; iy++) for (let ix = 0; ix < 7; ix++) p.setXYZ(iy * 7 + ix, xs[ix] - xc, ys[iy] - yc, zs[ix] - 0.5 * w * Math.sin(th) + zr[iy] + (iy === 1 ? 0.003 : 0));
    p.needsUpdate = true;
  }
  const foldHook = () => {
    const sc = Math.max(0.05, map.scale.x); foldMap((sc - 0.4) / 0.6);
    if (Math.abs(sheet.scale.x - 1 / sc) > 1e-6) { sheet.scale.setScalar(1 / sc); if (sheet.parent) sheet.updateMatrixWorld(true); }
  };
  sheet.onBeforeRender = foldHook; sheet.onBeforeShadow = foldHook;
  // fold as soon as the caller sets the scale, so the geometry is uploaded with this frame (the render hooks above are
  // only a fallback for other ways of setting it)
  for (const fn of ['setScalar', 'set']) { const base = map.scale[fn]; map.scale[fn] = function (...a) { base.apply(this, a); foldHook(); return this; }; }
  foldMap(1);
  // the folded map as carried in the right thigh pocket (shown in the hand until it is opened, and again when stowed)
  const packet = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.15, 0.014), stdMat({ map: mapTex, roughness: 0.92 }));
  packet.castShadow = true; packet.visible = false; group.add(packet); meshes.push(packet);
  // world points of the left and right edges of the sheet, at mid height (where the hands hold it)
  const mapEdges = (outL, outR) => { const p = sheetGeo.attributes.position; sheet.updateMatrixWorld(true);
    outR.set(p.getX(7), p.getY(7), p.getZ(7)); sheet.localToWorld(outR); outL.set(p.getX(13), p.getY(13), p.getZ(13)); sheet.localToWorld(outL); };
  const compass = grp(sheet, 0.17, -0.08, 0.012);
  part(compass, roundedBox(0.058, 0.1, 0.005, 0.004, 1), 0xd6dde0);
  part(compass, cyl(0.024, 0.024, 0.01, 16).rotateX(Math.PI / 2), 0x2d3133, 0, 0.012, 0.004);
  part(compass, roundedBox(0.006, 0.034, 0.003, 0.0012, 1), 0xc23a2a, 0, 0.012, 0.0105, 0, 0, 0.3);
  part(compass, roundedBox(0.012, 0.03, 0.002, 0.001, 1), 0xc23a2a, 0, -0.032, 0.003);
  const compassMesh = finish(compass, bodyMat, false);
  // The compass lies on the lower panel of the sheet and travels with it as the map unfolds: folded behind, it is
  // sandwiched out of sight between the panels (it is only shrunk away once the panel faces backwards, when the upper
  // panel already hides it). No pop-in.
  const placeCompass = () => {
    const ps = 2.95 * (1 - smooth(Math.max(0, foldAt) / 0.5)), p = sheetGeo.attributes.position;
    // the panel hinges on the middle row (iy = 1); the compass sits 0.08 m below the hinge on that panel
    const hy = p.getY(7 + 5), hz = p.getZ(7 + 5), hx = p.getX(7 + 5) * 0 + 0.17;
    compass.position.set(hx, hy - 0.08 * Math.cos(ps), hz - 0.08 * Math.sin(ps) + 0.012 * Math.cos(ps));
    compass.rotation.set(-ps, 0, 0);
    const v = ps < 1.7 ? 1 : 1e-3; if (compass.scale.x !== v) compass.scale.setScalar(v);
    compass.updateMatrixWorld(true);
  };
  compassMesh.onBeforeRender = placeCompass;

  // ---------- bake the body meshes ----------
  for (const bone of [pelvis, torso, head, aL.sh, aL.el, aL.wr, aR.sh, aR.el, aR.wr, lL.hip, lL.kn, lL.an, lR.hip, lR.kn, lR.an]) { const m = finish(bone); if (opts.person) { bone.remove(m); meshes.pop(); } }
  { const m = finish(ribs, bodyMat, true, [0, -0.1, 0]); if (opts.person) { ribs.remove(m); meshes.pop(); } }
  const person = opts.person ? createPerson(ctx, opts.person, { pelvis, torso, ribs, head, shL: aL.sh, elL: aL.el, wrL: aL.wr, shR: aR.sh, elR: aR.el, wrR: aR.wr, hipL: lL.hip, knL: lL.kn, anL: lL.an, hipR: lR.hip, knR: lR.kn, anR: lR.an }, root, opts) : null;
  if (person) meshes.push(person.mesh);

  // Soft contact shadows that follow the hiker and the set-down pack
  const blobMat = new THREE.MeshBasicMaterial({ map: T.aoDot, color: 0x0a1008, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat); blob.renderOrder = 1; blob.visible = false; group.add(blob);
  const packBlob = new THREE.Mesh(blob.geometry, blobMat.clone()); packBlob.renderOrder = 1; packBlob.visible = false; group.add(packBlob);

  const _rel = new THREE.Matrix4();
  function applyPose(o) {
    if (person) { const hold = map.visible || packet.visible ? 0.85 : 0.5; for (const s of ['L', 'R']) { person.grip[s] = o['g' + s] ?? hold; person.grip['peel' + s] = o['p' + s] ?? 0; person.grip['thumb' + s] = o['t' + s] ?? 0.35 + 0.4 * (person.grip[s] - 0.3); } }
    const g = k => o[k] || 0, br = g('br'), py = g('py'), pz = g('pz'), px = g('px'), tx = g('tx'), ty = g('ty'), tz = g('tz');
    pelvis.position.x = px; pelvis.rotation.set(0, py, pz);
    // the spine bends mostly low (load over the hips) and a little in the upper back
    torso.rotation.set(tx * 0.62, (ty - py) * 0.5, tz * 0.5 - pz);
    chest.rotation.set(tx * 0.38 - br * 0.6, (ty - py) * 0.5, tz * 0.5);   // the upper back straightens a little on each in-breath
    head.rotation.set(g('hx') + br * 0.45, g('hy'), 0);
    ribs.scale.set(1 + br * 0.9, 1 + br * 0.3, 1 + br * 1.2);
    for (const [A, s] of [[aL, 'L'], [aR, 'R']]) {
      A.sh.position.y = (wornBody ? 0.195 : 0.225) + br * 0.22 + g('sh');
      A.sh.rotation.set(g('s' + s + 'x'), 0, g('s' + s + 'z')); A.el.rotation.x = g('e' + s); A.wr.rotation.set(0, 0, -A.side * (g('w' + s) + 0.45 * smooth((-g('e' + s) - 1.5) / 0.5)));
    }
    const lean = Math.asin(Math.max(-0.5, Math.min(0.5, -px / 0.86)));
    for (const [L, s] of [[lL, 'L'], [lR, 'R']]) {
      const th = g('th' + s), k = g('k' + s);
      L.hip.rotation.set(th, 0, lean - pz); L.kn.rotation.x = k;
      L.an.rotation.set(-(th + k) - g('a' + s), 0, pz - lean);
    }
    // hip belt: built in pelvis space, parented to the straps (chest space) so it shows and hides with them
    torso.updateMatrix(); chest.updateMatrix();
    _rel.multiplyMatrices(torso.matrix, chest.matrix).invert(); hipBelt.matrix.copy(_rel); hipBelt.matrixWorldNeedsUpdate = true;
  }
  applyPose(P({}));
  const stats = () => { let tris = 0; for (const m of meshes) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; return { meshes: meshes.length + 2, triangles: Math.round(tris + 4) }; };
  // World position of the middle of a hand's grip ('L' or 'R'); call after root.updateMatrixWorld().
  const gripPoint = (side, out = new V3()) => (side === 'L' ? aL : aR).wr.localToWorld(out.set(0, -0.085, 0.01));
  // Pack-space point of the haul loop at the top of the back panel (to hang the pack from a hand: pack.position =
  // gripPoint - packQuaternion * HAUL).
  const HAUL = new V3(0, 0.315, 0.165);
  // Two-bone arm IK, applied after applyPose: rotate shoulder and elbow so that the grip point of hand `side` reaches the
  // world point `target`; w blends from the posed arm (0) to the solution (1). Returns the remaining gap (m). Call after
  // root.updateMatrixWorld(); it updates the arm's matrices itself.
  const UA = 0.3, FA = 0.33, _t = new V3(), _gp = new V3(), _w0 = new V3(), _el = new V3(), _pl = new V3(), _ax = new V3(), _tn = new V3(), _cr = new V3(), _qa1 = new THREE.Quaternion(), _qa2 = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _eu = new THREE.Euler();
  const clampU = x => Math.min(1, Math.max(-1, x));
  // pole: preferred direction of the elbow in chest space, mirrored for the right arm (default: down, out and back)
  function reach(side, target, w = 1, pole = null) {
    const A = side === 'L' ? aL : aR, sd = A.side;
    if (w > 0) {
      _t.copy(target); chest.worldToLocal(_t); _t.sub(A.sh.position);
      const d = Math.min(UA + FA - 1e-3, Math.max(0.1, _t.length())); _t.setLength(d);
      const e = -Math.acos(clampU((d * d - UA * UA - FA * FA) / (2 * UA * FA)));
      _w0.set(0, -(UA + FA * Math.cos(e)), -FA * Math.sin(e));
      _qa1.setFromUnitVectors(_w0.normalize(), _tn.copy(_t).normalize());
      // swivel about the shoulder-hand line so the elbow points towards the pole
      const ax = _ax.copy(_t).normalize();
      _el.set(0, -UA, 0).applyQuaternion(_qa1); _el.addScaledVector(ax, -_el.dot(ax));
      if (pole) _pl.set(pole[0] * sd, pole[1], pole[2]); else _pl.set(0.55 * sd, -1, -0.45);
      _pl.addScaledVector(ax, -_pl.dot(ax));
      if (_el.lengthSq() > 1e-8 && _pl.lengthSq() > 1e-8) {
        const ang = Math.atan2(ax.dot(_cr.crossVectors(_el, _pl)), _el.dot(_pl));
        _qa2.setFromAxisAngle(ax, ang); _qa1.premultiply(_qa2);
      }
      _qf.setFromEuler(A.sh.rotation); _qf.slerp(_qa1, w); A.sh.rotation.setFromQuaternion(_qf, 'XYZ');
      A.el.rotation.x += (e - A.el.rotation.x) * w;
      A.sh.updateMatrixWorld(true);
    }
    return gripPoint(side, _gp).distanceTo(target);
  }
  // two passes: the second aims past the target by the first pass's error (the grip is not exactly on the forearm axis)
  const _tg = new V3();
  function reach2(side, target, w = 1, pole = null) {
    if (w <= 0) return reach(side, target, 0);
    reach(side, target, w, pole);
    gripPoint(side, _tg); _tg.subVectors(target, _tg).multiplyScalar(w).add(target);
    reach(side, _tg, 1, pole);
    return gripPoint(side, _gp).distanceTo(target);
  }
  return { person, root, pelvis, chest, straps, setPack, dayPack, strapSwing, harness: { L: harnessL, R: harnessR, sternum, belt: hipBelt }, packAnchor, pack, map, blob, packBlob, applyPose, reach: reach2, packet, mapEdges, head, hands: { L: aL.wr, R: aR.wr }, feet: { L: lL.an, R: lR.an }, gripPoint, HAUL, stats };
}
