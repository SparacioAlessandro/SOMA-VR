// Procedural human hands (and the participant's own seated body) for the Gentleness themes.
// Shapes are built once as signed-distance fields (smooth unions of tapered capsules, ellipsoids and rounded boxes) and
// turned into a seamless mesh with surface nets; every vertex is skinned to the bones of the parts it came from, so a
// whole hand (with its arm and sleeve) is ONE skinned mesh and one draw call.
//
// Hand frame (rest pose, right hand): origin at the wrist joint, fingers along -Z, palm facing +Y, thumb towards +X.
// The left hand is the mirror image (thumb towards -X). Joint rotations: flexion is +X rotation of a finger bone
// (towards the palm), spread is a rotation about the bone's Y.
import * as THREE from '../../vendor/three.module.js';
import { P, createHiker } from './hiker.js';
import { clothHook } from '../realism/materials.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
export const clamp01 = x => Math.min(1, Math.max(0, x));
export const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;

/* ------------------------------------------------------------------ SDF toolkit ------------------------------------------------------------------ */
export function smin(a, b, k) { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
// m: optional THREE.Matrix3 that takes a world offset into the primitive's own axes (rows = local axes)
function toLocal(m, x, y, z, o) {
  if (!m) { o[0] = x; o[1] = y; o[2] = z; return o; }
  const e = m.elements;   // column-major
  o[0] = e[0] * x + e[3] * y + e[6] * z; o[1] = e[1] * x + e[4] * y + e[7] * z; o[2] = e[2] * x + e[5] * y + e[8] * z; return o;
}
export const SDF = {
  // tapered capsule from a to b, radius ra at a and rb at b; squash scales the distance across the axis in one direction
  cone(a, b, ra, rb) {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], L2 = bx * bx + by * by + bz * bz;
    return (x, y, z) => {
      const px = x - a[0], py = y - a[1], pz = z - a[2];
      let t = (px * bx + py * by + pz * bz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
      return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t);
    };
  },
  sphere(c, r) { return (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r; },
  ellipsoid(c, r, m) {
    const o = [0, 0, 0];
    return (x, y, z) => {
      toLocal(m, x - c[0], y - c[1], z - c[2], o);
      const k0 = Math.hypot(o[0] / r[0], o[1] / r[1], o[2] / r[2]), k1 = Math.hypot(o[0] / (r[0] * r[0]), o[1] / (r[1] * r[1]), o[2] / (r[2] * r[2]));
      return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1;
    };
  },
  roundBox(c, h, rad, m) {
    const o = [0, 0, 0];
    return (x, y, z) => {
      toLocal(m, x - c[0], y - c[1], z - c[2], o);
      const qx = Math.abs(o[0]) - h[0] + rad, qy = Math.abs(o[1]) - h[1] + rad, qz = Math.abs(o[2]) - h[2] + rad;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - rad;
    };
  },
};
// Rotation matrix (world -> local) whose local axes are the given unit vectors
export function axesM(ax, ay, az) { const m = new THREE.Matrix3(); m.set(ax.x, ax.y, ax.z, ay.x, ay.y, ay.z, az.x, az.y, az.z); return m; }
export function yawM(a) { return axesM(new V3(Math.cos(a), 0, -Math.sin(a)), new V3(0, 1, 0), new V3(Math.sin(a), 0, Math.cos(a))); }

// Combined field of primitives [{ d, k, bc: [x,y,z], br }] (bc/br: bounding sphere used to skip far primitives)
export function fieldOf(prims) {
  return (x, y, z) => {
    let d = 1e9;
    for (const p of prims) {
      if (p.br) { const s = Math.hypot(x - p.bc[0], y - p.bc[1], z - p.bc[2]) - p.br; if (s > d + p.k) continue; }
      d = smin(d, p.d(x, y, z), p.k);
    }
    return d;
  };
}

// Surface nets: a smooth, watertight quad mesh of the zero set of f inside the box lo..hi with grid step h.
export function surfaceNets(f, lo, hi, h) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1;
  const V = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[i + nx * (j + ny * k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const cx = nx - 1, cy = ny - 1, cz = nz - 1, cellV = new Int32Array(cx * cy * cz).fill(-1), pos = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], cv = new Float32Array(8);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { const v = V[(i + (c & 1)) + nx * ((j + ((c >> 1) & 1)) + ny * (k + (c >> 2)))]; cv[c] = v; if (v < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) {
      const va = cv[a], vb = cv[b]; if ((va < 0) === (vb < 0)) continue;
      const t = va / (va - vb);
      sx += (a & 1) + (((b & 1) - (a & 1)) * t); sy += ((a >> 1) & 1) + ((((b >> 1) & 1) - ((a >> 1) & 1)) * t); sz += (a >> 2) + (((b >> 2) - (a >> 2)) * t); n++;
    }
    cellV[i + cx * (j + cy * k)] = pos.length / 3; pos.push(lo[0] + (i + sx / n) * h, lo[1] + (j + sy / n) * h, lo[2] + (k + sz / n) * h);
  }
  const idx = [], C = (i, j, k) => cellV[i + cx * (j + cy * k)];
  const quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; idx.push(a, b, c, a, c, d); };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const p = i + nx * (j + ny * k), v0 = V[p] < 0;
    if (i < nx - 1 && j > 0 && k > 0 && j < ny - 1 && k < nz - 1 && v0 !== (V[p + 1] < 0)) quad(C(i, j - 1, k - 1), C(i, j, k - 1), C(i, j, k), C(i, j - 1, k));
    if (j < ny - 1 && i > 0 && k > 0 && i < nx - 1 && k < nz - 1 && v0 !== (V[p + nx] < 0)) quad(C(i - 1, j, k - 1), C(i, j, k - 1), C(i, j, k), C(i - 1, j, k));
    if (k < nz - 1 && i > 0 && j > 0 && i < nx - 1 && j < ny - 1 && v0 !== (V[p + nx * ny] < 0)) quad(C(i - 1, j - 1, k), C(i, j - 1, k), C(i, j, k), C(i - 1, j, k));
  }
  // project onto the surface, normals from the field gradient, then orient every triangle along its normals
  const e = h * 0.3, nrm = new Float32Array(pos.length);
  const grad = (x, y, z, o) => { o[0] = f(x + e, y, z) - f(x - e, y, z); o[1] = f(x, y + e, z) - f(x, y - e, z); o[2] = f(x, y, z + e) - f(x, y, z - e); return o; };
  const g = [0, 0, 0];
  for (let v = 0; v < pos.length; v += 3) {
    let x = pos[v], y = pos[v + 1], z = pos[v + 2];
    for (let it = 0; it < 2; it++) {
      const d = f(x, y, z); grad(x, y, z, g); const gl = Math.hypot(g[0], g[1], g[2]) / (2 * e); if (gl < 1e-6) break;
      let s = d / gl; s = Math.max(-h * 0.5, Math.min(h * 0.5, s));
      x -= g[0] / (2 * e) / gl * s; y -= g[1] / (2 * e) / gl * s; z -= g[2] / (2 * e) / gl * s;
    }
    pos[v] = x; pos[v + 1] = y; pos[v + 2] = z;
    grad(x, y, z, g); const l = Math.hypot(g[0], g[1], g[2]) || 1; nrm[v] = g[0] / l; nrm[v + 1] = g[1] / l; nrm[v + 2] = g[2] / l;
  }
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    if (fx * (nrm[a] + nrm[b] + nrm[c]) + fy * (nrm[a + 1] + nrm[b + 1] + nrm[c + 1]) + fz * (nrm[a + 2] + nrm[b + 2] + nrm[c + 2]) < 0) { const s = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = s; }
  }
  return { pos: new Float32Array(pos), nrm, idx };
}

// Mesh of a set of primitives with skin weights. prims: [{ d, k, bone (index), tag, bc, br }]. s: weight falloff (m).
// colour(p, n, tag, prim) -> [r, g, b] (linear). extra(p, n, tag) -> object of extra per-vertex floats (optional).
export function skinnedField(prims, lo, hi, h, s, colour) {
  const f = fieldOf(prims), m = surfaceNets(f, lo, hi, h), N = m.pos.length / 3;
  const si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), col = new Float32Array(N * 3), tags = new Array(N);
  const p = new V3(), n = new V3();
  for (let v = 0; v < N; v++) {
    p.fromArray(m.pos, v * 3); n.fromArray(m.nrm, v * 3);
    let dmin = 1e9, best = null; const ds = prims.map(q => { const d = q.d(p.x, p.y, p.z); if (d < dmin) { dmin = d; best = q; } return d; });
    const acc = new Map();
    prims.forEach((q, i) => { const w = Math.exp(-(ds[i] - dmin) / (q.s || s)); if (w > 1e-3) acc.set(q.bone, (acc.get(q.bone) || 0) + w); });
    const top = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4), tot = top.reduce((a, b) => a + b[1], 0);
    top.forEach(([b, w], k) => { si[v * 4 + k] = b; sw[v * 4 + k] = w / tot; });
    const c = colour(p, n, best.tag, best); col[v * 3] = c[0]; col[v * 3 + 1] = c[1]; col[v * 3 + 2] = c[2]; tags[v] = best.tag;
  }
  return { pos: m.pos, nrm: m.nrm, idx: m.idx, si, sw, col, tags, count: N };
}
// Merge parts { pos, nrm, idx, si, sw, col, [attr arrays...] } into one BufferGeometry. extraAttrs: [[name, size], ...]
export function mergeParts(parts, extraAttrs = []) {
  let vc = 0, ic = 0; for (const q of parts) { vc += q.pos.length / 3; ic += q.idx.length; }
  const pos = new Float32Array(vc * 3), nrm = new Float32Array(vc * 3), col = new Float32Array(vc * 3), si = new Uint16Array(vc * 4), sw = new Float32Array(vc * 4), idx = new Uint32Array(ic);
  const ex = extraAttrs.map(([n, sz]) => new Float32Array(vc * sz));
  let vo = 0, io = 0;
  for (const q of parts) {
    const n = q.pos.length / 3;
    pos.set(q.pos, vo * 3); nrm.set(q.nrm, vo * 3); col.set(q.col, vo * 3); si.set(q.si, vo * 4); sw.set(q.sw, vo * 4);
    extraAttrs.forEach(([nm, sz], k) => { if (q[nm]) ex[k].set(q[nm], vo * sz); });
    for (let i = 0; i < q.idx.length; i++) idx[io++] = q.idx[i] + vo;
    vo += n;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  extraAttrs.forEach(([nm, sz], k) => g.setAttribute(nm, new THREE.BufferAttribute(ex[k], sz)));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); return g;
}
// Mirror a part in x (positions, normals, winding)
export function mirrorX(q) {
  for (let i = 0; i < q.pos.length; i += 3) { q.pos[i] = -q.pos[i]; q.nrm[i] = -q.nrm[i]; }
  for (let t = 0; t < q.idx.length; t += 3) { const s = q.idx[t + 1]; q.idx[t + 1] = q.idx[t + 2]; q.idx[t + 2] = s; }
  return q;
}
// Lofted tube along -Z..+Z style rings for cloth: rings [[z, rx, ry, cy, cx]], seg sides; returns raw part arrays.
// ringFn(i, a) may perturb the radius (ribbing). bones: function(z) -> [[bone, w], ...]
export function tubePart(rings, seg, colourFn, boneFn, ringFn) {
  const pos = [], nrm = [], col = [], si = [], sw = [], idx = [];
  rings.forEach(([z, rx, ry, cy = 0, cx = 0], j) => {
    for (let i = 0; i < seg; i++) {
      const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = ringFn ? ringFn(j, a, z) : 1;
      pos.push(cx + rx * k * c, cy + ry * k * s, z);
      const nl = Math.hypot(c / rx, s / ry); nrm.push(c / rx / nl, s / ry / nl, 0);
      const cc = colourFn(j, a, z); col.push(cc[0], cc[1], cc[2]);
      const bw = boneFn(z); for (let q = 0; q < 4; q++) { si.push(bw[q] ? bw[q][0] : 0); sw.push(bw[q] ? bw[q][1] : 0); }
    }
  });
  // rings running towards -z face inwards (the inside of a cuff), rings running towards +z face outwards
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c);
  }
  const P = new Float32Array(pos), Nn = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    for (const q of [a, b, c]) { Nn[q] += fx; Nn[q + 1] += fy; Nn[q + 2] += fz; }
  }
  for (let q = 0; q < Nn.length; q += 3) { const l = Math.hypot(Nn[q], Nn[q + 1], Nn[q + 2]) || 1; Nn[q] /= l; Nn[q + 1] /= l; Nn[q + 2] /= l; }
  void nrm;
  return { pos: P, nrm: Nn, col: new Float32Array(col), si: new Uint16Array(si), sw: new Float32Array(sw), idx };
}

/* ------------------------------------------------------------------ colours ------------------------------------------------------------------ */
const lin = hex => { const c = new THREE.Color().setHex(hex); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const SKIN = { dorsal: 0xc68f6c, palm: 0xdca58b, nail: 0xe6b7a6, nailTip: 0xe9cfc0, crease: 0xa86f55, knuckle: 0xbf8166 };
export const CLOTH = { sleeve: 0x8f9a86, cuff: 0x7d8875, inner: 0x3c4236, trousers: 0x6a6760, trousersDk: 0x55524c, shoe: 0x5b4636, sole: 0xd8d2c6 };

/* ------------------------------------------------------------------ the hand ------------------------------------------------------------------ */
// Finger table (right hand, rest pose). mcp: joint centre; fan: rest spread (towards the thumb +); len: phalanges; r: radii.
export const FINGERS = [
  { mcp: [0.0255, -0.002, -0.089], fan: 0.2, len: [0.041, 0.025, 0.022], r: [0.0098, 0.0089, 0.0080, 0.0070] },
  { mcp: [0.0045, -0.002, -0.094], fan: 0.0, len: [0.046, 0.029, 0.023], r: [0.0101, 0.0092, 0.0082, 0.0072] },
  { mcp: [-0.0155, -0.002, -0.090], fan: -0.2, len: [0.043, 0.028, 0.022], r: [0.0096, 0.0087, 0.0078, 0.0068] },
  { mcp: [-0.0335, -0.002, -0.081], fan: -0.4, len: [0.034, 0.021, 0.020], r: [0.0086, 0.0077, 0.0069, 0.0061] },
];
export const THUMB = { cmc: [0.019, 0.004, -0.014], dir: [0.62, 0.2, -0.76], pad: [-0.55, 0.8, -0.1], len: [0.043, 0.032, 0.028], r: [0.0135, 0.0113, 0.0106, 0.0097, 0.0082] };

// Bone indices in every hand skeleton
export const HB = { shoulder: 0, elbow: 1, wrist: 2, cup: 3, thumb: [4, 5, 6], fingers: [[7, 8, 9], [10, 11, 12], [13, 14, 15], [16, 17, 18]] };
const ARM = { fore: 0.255, upper: 0.29 };

// Hand pose: f[finger] = [mcp, pip, dip] flexion (rad), spread[finger] (rad, towards the thumb +), th = [flex, abd, mcp, ip],
// arch (palm cupping, rad). Helpers to make and mix poses:
export const HP = (o = {}) => ({
  f: o.f || [[0.1, 0.15, 0.08], [0.1, 0.15, 0.08], [0.1, 0.15, 0.08], [0.1, 0.15, 0.08]],
  spread: o.spread || [-0.14, 0, 0.14, 0.3], th: o.th || [0.0, 0.0, 0.1, 0.1], arch: o.arch ?? 0.1,
});
export function mixHP(a, b, t) {
  return {
    f: a.f.map((x, i) => x.map((v, j) => lerp(v, b.f[i][j], t))), spread: a.spread.map((v, i) => lerp(v, b.spread[i], t)),
    th: a.th.map((v, i) => lerp(v, b.th[i], t)), arch: lerp(a.arch, b.arch, t),
  };
}
export function addHP(a, d, t = 1) {   // a + d * t (d: partial pose of deltas)
  const o = mixHP(a, a, 0);
  if (d.f) d.f.forEach((x, i) => x && x.forEach((v, j) => { o.f[i][j] += v * t; }));
  if (d.all) o.f.forEach(x => x.forEach((v, j, arr) => { arr[j] += d.all[j] * t; }));
  if (d.spread) d.spread.forEach((v, i) => { o.spread[i] += v * t; });
  if (d.th) d.th.forEach((v, i) => { o.th[i] += v * t; });
  if (d.arch) o.arch += d.arch * t;
  return o;
}

// createHand({ side: 1 right | -1 left, sleeve: true (arm with a knit sleeve up to the shoulder) | false (hand and wrist only),
//   h: grid step, mat }) -> { mesh, bones, setPose(hp), placeWrist(pos, quat), placeArm(shoulder, wrist, quat, pole) }
export function createHand(ctx, o = {}) {
  const side = o.side || 1, h = o.h || 0.0026, withArm = o.sleeve !== false;
  // ---- skeleton in rest pose (mesh space = hand frame of the right hand, mirrored for the left at the end) ----
  const bones = [], B = (parent, x, y, z, q) => { const b = new THREE.Bone(); b.position.set(x, y, z); if (q) b.quaternion.copy(q); if (parent) parent.add(b); bones.push(b); return b; };
  const shoulder = B(null, 0, 0, ARM.fore + ARM.upper), elbow = B(null, 0, 0, ARM.fore), wrist = B(null, 0, 0, 0);
  const cup = B(wrist, -0.006 * side, 0, -0.03);
  const qY = a => new Q4().setFromAxisAngle(new V3(0, 1, 0), a);
  // thumb frame
  const tdir = new V3(THUMB.dir[0] * side, THUMB.dir[1], THUMB.dir[2]).normalize();
  const tpad = new V3(THUMB.pad[0] * side, THUMB.pad[1], THUMB.pad[2]); tpad.addScaledVector(tdir, -tpad.dot(tdir)).normalize();
  const tz = tdir.clone().negate(), tx = new V3().crossVectors(tpad, tz).normalize();
  const tq = new Q4().setFromRotationMatrix(new THREE.Matrix4().makeBasis(tx, tpad, tz));
  const t0 = B(wrist, THUMB.cmc[0] * side, THUMB.cmc[1], THUMB.cmc[2], tq), t1 = B(t0, 0, 0, -THUMB.len[0]), t2 = B(t1, 0, 0, -THUMB.len[1]);
  const fb = FINGERS.map((F, i) => {
    const par = i >= 2 ? cup : wrist, base = new V3(F.mcp[0] * side, F.mcp[1], F.mcp[2]);
    if (i >= 2) base.sub(cup.position);
    const b0 = B(par, base.x, base.y, base.z, qY(-side * F.fan)), b1 = B(b0, 0, 0, -F.len[0]), b2 = B(b1, 0, 0, -F.len[1]);
    return [b0, b1, b2];
  });
  const root = new THREE.Object3D(); root.add(shoulder, elbow, wrist); root.updateMatrixWorld(true);
  const restQ = bones.map(b => b.quaternion.clone());

  // ---- shape: primitives in rest-pose mesh space (built for the right hand, mirrored afterwards) ----
  const P = [], wp = b => { const v = new V3(); b.getWorldPosition(v); v.x *= side; return v; };   // joint positions in right-hand space
  const wdir = (b) => { const q = new Q4(); b.getWorldQuaternion(q); const d = new V3(0, 0, -1).applyQuaternion(q); d.x *= side; return d; };
  const A = v => [v.x, v.y, v.z];
  const add = (d, bone, k, tag, bc, br, extra = {}) => P.push({ d, bone, k, tag, bc, br, ...extra });
  // palm: a tapered rounded slab
  {
    const c = [0.0, 0.0, -0.047], rad = 0.0095, o2 = [0, 0, 0];
    const palm = (x, y, z) => {
      const t = clamp01(-z / 0.09), hw = lerp(0.027, 0.039, smooth(t * 1.2)), hy = lerp(0.0145, 0.0125, t);
      o2[0] = x - (t * 0.0); o2[1] = y - c[1]; o2[2] = z - c[2];
      const qx = Math.abs(o2[0] - 0.001) - hw + rad, qy = Math.abs(o2[1] + 0.0015) - hy + rad, qz = Math.abs(o2[2]) - 0.044 + rad;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - rad;
    };
    add(palm, HB.wrist, 0.01, 'palm', c, 0.07);
    add(SDF.ellipsoid([-0.026, 0.006, -0.046], [0.0125, 0.0105, 0.033]), HB.cup, 0.012, 'palm', [-0.026, 0.006, -0.046], 0.035);   // hypothenar
    add(SDF.ellipsoid([-0.003, 0.0075, -0.081], [0.036, 0.0075, 0.012]), HB.wrist, 0.009, 'palm', [-0.003, 0.0075, -0.081], 0.037);  // pads under the fingers
    add(SDF.ellipsoid([0.018, 0.0085, -0.03], [0.0155, 0.012, 0.025], yawM(-0.55)), HB.thumb[0], 0.013, 'palm', [0.018, 0.008, -0.03], 0.027);   // thenar
    // wrist and the start of the forearm (inside the cuff when there is a sleeve)
    add(SDF.cone([0, -0.0015, -0.004], [0, -0.002, withArm ? 0.075 : 0.05], 0.0205, 0.0215), HB.elbow, 0.014, 'wrist', [0, 0, 0.035], 0.06,
      { d2: null });
    // flatten the wrist a little: an ellipsoid union gives the oval section
    add(SDF.ellipsoid([0, -0.001, 0.003], [0.0255, 0.0165, 0.021]), HB.wrist, 0.012, 'wrist', [0, 0, 0.003], 0.028);
  }
  // fingers
  FINGERS.forEach((F, i) => {
    const [b0, b1, b2] = fb[i], j0 = wp(b0), j1 = wp(b1), j2 = wp(b2), d2 = wdir(b2), tip = j2.clone().addScaledVector(d2, F.len[2] - F.r[3]);
    add(SDF.sphere([j0.x, j0.y - 0.0035, j0.z], F.r[0] * 1.02), i >= 2 ? HB.cup : HB.wrist, 0.008, 'knuckle', A(j0), 0.012);
    add(SDF.cone(A(j0), A(j1), F.r[0], F.r[1]), HB.fingers[i][0], 0.0075, 'f' + i + '0', A(j0.clone().lerp(j1, 0.5)), F.len[0] / 2 + 0.012);
    add(SDF.cone(A(j1), A(j2), F.r[1], F.r[2]), HB.fingers[i][1], 0.0035, 'f' + i + '1', A(j1.clone().lerp(j2, 0.5)), F.len[1] / 2 + 0.012);
    add(SDF.cone(A(j2), A(tip), F.r[2], F.r[3]), HB.fingers[i][2], 0.0035, 'f' + i + '2', A(j2.clone().lerp(tip, 0.5)), F.len[2] / 2 + 0.012);
    // the pad of the fingertip
    add(SDF.ellipsoid(A(tip.clone().addScaledVector(d2, -0.006).add(new V3(0, 0.0022, 0))), [F.r[3] * 0.95, F.r[3] * 0.8, F.r[3] * 1.5]), HB.fingers[i][2], 0.004, 'f' + i + '2', A(tip), 0.014);
  });
  {
    const j0 = wp(t0), j1 = wp(t1), j2 = wp(t2), d2 = wdir(t2), tip = j2.clone().addScaledVector(d2, THUMB.len[2] - THUMB.r[4]);
    add(SDF.cone(A(j0), A(j1), THUMB.r[0], THUMB.r[1]), HB.thumb[0], 0.012, 'th0', A(j0.clone().lerp(j1, 0.5)), 0.04);
    add(SDF.cone(A(j1), A(j2), THUMB.r[2], THUMB.r[3]), HB.thumb[1], 0.004, 'th1', A(j1.clone().lerp(j2, 0.5)), 0.03);
    add(SDF.cone(A(j2), A(tip), THUMB.r[3], THUMB.r[4]), HB.thumb[2], 0.004, 'th2', A(j2.clone().lerp(tip, 0.5)), 0.03);
  }
  // per-vertex colour: dorsal / palmar skin, nails, creases (in right-hand rest space)
  const C = Object.fromEntries(Object.entries(SKIN).map(([k, v]) => [k, lin(v)]));
  const fingerFrames = FINGERS.map((F, i) => ({ j1: wp(fb[i][1]), j2: wp(fb[i][2]), d: wdir(fb[i][2]), r: F.r[2], L: F.len[2], j0: wp(fb[i][0]) }));
  const thumbFrame = { j2: wp(t2), d: wdir(t2), r: THUMB.r[3], L: THUMB.len[2], pad: tpad.clone().multiply(new V3(side, 1, 1)) };
  const colour = (p, n, tag) => {
    let c = mixc(C.dorsal, C.palm, smooth((n.y + 0.15) / 0.6));
    const fm = /^f(\d)(\d)$/.exec(tag);
    if (fm) {
      const F = fingerFrames[+fm[1]];
      // palmar flexion creases at the joints
      for (const J of [F.j1, F.j2]) { const dd = p.distanceTo(J); if (n.y > 0.2 && Math.abs(new V3().subVectors(p, J).dot(F.d)) < 0.0012) c = mixc(c, C.crease, 0.35 * smooth(n.y)); void dd; }
      // knuckle wrinkles on the back of the middle joints
      if (n.y < -0.3) { const t = new V3().subVectors(p, F.j1).dot(F.d); if (Math.abs(t) < 0.005) c = mixc(c, C.knuckle, 0.35 * (1 - Math.abs(t) / 0.005)); }
      if (fm[2] === '2') {
        const rel = new V3().subVectors(p, F.j2), t = rel.dot(F.d) / F.L, lat = Math.abs(rel.x * F.d.z - rel.z * F.d.x);
        if (t > 0.38 && n.y < -0.3 && lat < F.r * 0.8) { const e = smooth((F.r * 0.8 - lat) / 0.0015) * smooth((t - 0.38) / 0.06); c = mixc(c, t > 0.93 ? C.nailTip : C.nail, e); }
        c = mixc(c, C.palm, 0.25 * smooth((t - 0.6) / 0.4) * smooth(n.y + 0.5));   // pinker tips
      }
    }
    if (tag === 'th2') {
      const F = thumbFrame, rel = new V3().subVectors(p, F.j2), t = rel.dot(F.d) / F.L, nd = -n.dot(F.pad);
      const lat = rel.clone().addScaledVector(F.d, -rel.dot(F.d)).addScaledVector(F.pad, -rel.dot(F.pad)).length();
      if (t > 0.3 && nd > 0.32 && lat < F.r * 0.85) c = mixc(c, t > 0.92 ? C.nailTip : C.nail, smooth((F.r * 0.85 - lat) / 0.0016) * smooth((t - 0.3) / 0.07));
    }
    if (tag === 'knuckle' && n.y < -0.4) c = mixc(c, C.knuckle, 0.25);
    return c;
  };
  const lo = [-0.078, -0.03, -0.215], hi = [0.1, 0.045, withArm ? 0.07 : 0.05];
  const handPart = skinnedField(P, lo, hi, h, 0.0032, colour);
  const parts = [handPart];
  // ---- sleeve (knit) from the cuff to the shoulder ----
  if (withArm) {
    const CC = Object.fromEntries(Object.entries(CLOTH).map(([k, v]) => [k, lin(v)]));
    const L = ARM.fore + ARM.upper;
    const R = [[0.034, 0.0285, 0.026, -0.002], [0.04, 0.0305, 0.0275, -0.002], [0.05, 0.031, 0.028, -0.002], [0.075, 0.03, 0.027, -0.002], [0.082, 0.033, 0.03, -0.002],
      [0.1, 0.0365, 0.0325, -0.002], [0.15, 0.041, 0.036, -0.001], [0.2, 0.044, 0.04, 0], [0.24, 0.045, 0.042, 0], [0.27, 0.046, 0.044, 0], [0.31, 0.047, 0.045, 0],
      [0.38, 0.05, 0.048, 0], [0.45, 0.053, 0.05, 0.002], [0.5, 0.055, 0.052, 0.003], [L + 0.02, 0.056, 0.053, 0.004]];
    const inner = [[0.06, 0.024, 0.021, -0.002], [0.04, 0.0262, 0.0235, -0.002]];   // the cuff turns inwards
    const bw = z => z < 0.2 ? [[HB.elbow, 1]] : z > 0.31 ? [[HB.shoulder, 1]] : (t => [[HB.elbow, 1 - t], [HB.shoulder, t]])(smooth((z - 0.2) / 0.11));
    const cuffEnd = 0.082;
    const sl = tubePart([...inner, ...R], 22, (j, a, z) => j < inner.length ? CC.inner : z <= cuffEnd + 0.001 ? CC.cuff : CC.sleeve, bw,
      (j, a, z) => z <= cuffEnd + 0.001 && j >= inner.length - 1 ? 1 + 0.035 * Math.max(0, Math.cos(a * 14)) : 1 + 0.012 * Math.sin(a * 3 + z * 40));
    if (side < 0) mirrorX(sl);
    parts.push(sl);
  }
  // where each vertex is in the unposed right hand (w = 2 marks skin): the shader draws the lines of the palm from it
  for (const q of parts) { const n = q.pos.length / 3; q.aHand = new Float32Array(n * 4); if (q === handPart) for (let v = 0; v < n; v++) q.aHand.set([q.pos[v * 3], q.pos[v * 3 + 1], q.pos[v * 3 + 2], 2], v * 4); }
  if (!withArm && o.cuff != null) {   // a figure's own sleeve ends in a clean cuff, carried by the forearm
    const c = lin(o.cuff), cd = c.map(x => x * 0.45), R = [[0.03, 0.026, 0.023, -0.002], [0.004, 0.031, 0.0275, -0.002], [-0.004, 0.0355, 0.0325, -0.002], [-0.002, 0.040, 0.037, -0.002], [0.012, 0.0425, 0.0395, -0.002], [0.034, 0.0435, 0.041, -0.002], [0.04, 0.0425, 0.040, -0.002], [0.043, 0.036, 0.034, -0.002]];
    const cf = tubePart(R, 20, (j) => j < 2 ? cd : c, () => [[HB.elbow, 1]], (j, a, z) => 1 + 0.02 * Math.sin(a * 2 + 1)); if (side < 0) mirrorX(cf); parts.push(cf);
  }
  if (side < 0) mirrorX(handPart);
  const geo = mergeParts(parts, [['aHand', 4]]);
  const mat = o.mat;
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.add(root); mesh.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  mesh.bind(skeleton);
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;

  // ---- pose ----
  const _q = new Q4(), _qx = new Q4(), _qy = new Q4(), X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1);
  function setPose(hp) {
    cup.quaternion.setFromAxisAngle(Z, -side * hp.arch);
    fb.forEach((ch, i) => {
      ch[0].quaternion.copy(restQ[bones.indexOf(ch[0])]).multiply(_qy.setFromAxisAngle(Y, -side * hp.spread[i])).multiply(_qx.setFromAxisAngle(X, hp.f[i][0]));
      ch[1].quaternion.setFromAxisAngle(X, hp.f[i][1]); ch[2].quaternion.setFromAxisAngle(X, hp.f[i][2]);
    });
    t0.quaternion.copy(tq).multiply(_qy.setFromAxisAngle(Y, side * hp.th[1])).multiply(_qx.setFromAxisAngle(X, hp.th[0]));
    t1.quaternion.setFromAxisAngle(X, hp.th[2]); t2.quaternion.setFromAxisAngle(X, hp.th[3]);
  }
  // place the hand (wrist joint) in the mesh's parent space
  function placeWrist(p, q, elbowAt = null) {   // elbowAt: where the forearm comes from, so that the wrist joins hand and sleeve
    wrist.position.copy(p); wrist.quaternion.copy(q);
    if (elbowAt) { _d.subVectors(elbowAt, p).normalize(); orient(elbow, _E.copy(p).addScaledVector(_d, ARM.fore), p, _pp.set(0, 1, 0).applyQuaternion(q)); }
    else if (!withArm) { elbow.quaternion.copy(q); elbow.position.copy(p).add(_d.set(0, 0, ARM.fore).applyQuaternion(q)); }
  }
  // two-bone arm: shoulder S, wrist W and hand orientation q (all in mesh space); pole: direction the elbow bends towards
  const _d = new V3(), _pp = new V3(), _E = new V3(), _m = new THREE.Matrix4(), _y = new V3(), _x = new V3(), _z = new V3();
  const orient = (bone, from, to, upHint) => {   // bone at 'from' with -Z towards 'to' and +Y as close as possible to upHint
    _z.subVectors(from, to).normalize(); _y.copy(upHint).addScaledVector(_z, -upHint.dot(_z)).normalize(); _x.crossVectors(_y, _z);
    bone.position.copy(from); bone.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  };
  function placeArm(S, W, q, pole) {
    const L1 = ARM.upper, L2 = ARM.fore;
    _d.subVectors(W, S); let D = _d.length(); D = Math.min(D, L1 + L2 - 1e-4); _d.normalize();
    const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D), hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    _pp.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
    _E.copy(S).addScaledVector(_d, a).addScaledVector(_pp, hh);
    const handUp = new V3(0, 1, 0).applyQuaternion(q);
    orient(elbow, _E, W, handUp);
    orient(shoulder, S, _E, new V3(0, 1, 0).applyQuaternion(elbow.quaternion));
    placeWrist(W, q);
  }
  setPose(HP());
  const stats = () => ({ triangles: geo.index.count / 3, vertices: geo.attributes.position.count });
  return { mesh, bones, wrist, setPose, placeWrist, placeArm, stats, side };
}

/* ------------------------------------------------------------------ skin and cloth material ------------------------------------------------------------------ */
// A soft skin look: a warm wrap term and a faint rim (light scattering through the skin edge). Works with skinning.
// hold: { value: Vector4 }: centre (world) and radius of what lies in the hand; the skin next to it is in its shade (radius 0: nothing)
export function skinDetail(sh, hold = { value: new THREE.Vector4() }) {
    sh.uniforms.uHold = hold;
    // lines of the palm, faint tendons on the back, and the uneven red of real skin; drawn per pixel in the unposed hand
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aHand; varying vec4 vHand; varying float vUp; varying vec3 vHW;').replace('#include <project_vertex>', '#include <project_vertex>\n vHW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vHand = aHand; vUp = normal.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vHand; varying float vUp; varying vec3 vHW; uniform vec4 uHold;
      float hN( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); vec2 e = vec2( 0.0, 1.0 );
        #define hH( q ) fract( sin( dot( i + q, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 )
        return mix( mix( mix( hH( e.xxx ), hH( e.yxx ), f.x ), mix( hH( e.xyx ), hH( e.yyx ), f.x ), f.y ), mix( mix( hH( e.xxy ), hH( e.yxy ), f.x ), mix( hH( e.xyy ), hH( e.yyy ), f.x ), f.y ), f.z ); }
      float hLine( float d, float w ) { return 1.0 - smoothstep( 0.0, w, abs( d ) ); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      if ( vHand.w > 1.5 ) {
        vec3 h = vHand.xyz; float up = smoothstep( 0.25, 0.7, vUp ), dn = smoothstep( 0.2, 0.7, - vUp );
        float wob = 0.0016 * ( hN( h * 160.0 ) - 0.5 ), u = clamp( ( h.x + 0.038 ) / 0.055, 0.0, 1.0 );
        float heart = hLine( h.z + 0.067 + 0.017 * u * sqrt( u ) + wob, 0.0017 ) * step( h.x, 0.017 );
        float head = hLine( h.z + 0.061 - 0.017 * smoothstep( 0.034, -0.026, h.x ) + wob, 0.0017 ) * smoothstep( -0.03, -0.014, h.x );
        float life = hLine( length( h.xz - vec2( 0.036, -0.026 ) ) - 0.036 + wob, 0.0018 ) * step( h.x, 0.034 ) * smoothstep( 0.0, -0.014, h.z );
        float wristL = max( hLine( h.z - 0.002 + wob, 0.0015 ), 0.6 * hLine( h.z - 0.008 - wob, 0.0014 ) );
        float cre = up * max( max( heart, head ), max( life, wristL ) );
        diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.70, 0.55, 0.50 ), 0.46 * cre );
        float te = 0.0; if ( h.z > -0.084 && h.z < -0.022 ) { float q = ( -h.z - 0.022 ) / 0.062; for ( int i = 0; i < 4; i++ ) { float fx = 0.0255 - 0.0197 * float( i ); te = max( te, hLine( h.x - mix( fx * 0.35, fx, q ), 0.0032 ) * smoothstep( 0.0, 0.4, q ) ); } }
        diffuseColor.rgb *= 1.0 + dn * ( 0.10 * te - 0.03 );
        float mo = hN( h * 95.0 ) * 0.6 + hN( h * 260.0 ) * 0.4; diffuseColor.rgb *= mix( vec3( 1.05, 1.03, 1.02 ), vec3( 0.96, 0.88, 0.86 ), mo );
        if ( uHold.w > 0.0 ) diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.42, 0.33, 0.31 ), 0.85 * exp( - max( 0.0, distance( vHW, uHold.xyz ) - uHold.w ) * 75.0 ) );
      }`);
}
export function skinMaterial(stdMat, o = {}) {
  const m = stdMat({ vertexColors: true, roughness: o.roughness ?? 0.62, metalness: 0, envMapIntensity: 0.6 }); m.userData.hold = { value: new THREE.Vector4() };
  m.onBeforeCompile = sh => {
    skinDetail(sh, m.userData.hold);
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      { float rim = 1.0 - clamp(dot(normalize(geometryNormal), geometryViewDir), 0.0, 1.0);
        outgoingLight += diffuseColor.rgb * vec3(0.55, 0.22, 0.14) * pow(rim, 2.5) * 0.22;
        outgoingLight += diffuseColor.rgb * vec3(0.08, 0.025, 0.012); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'gentle-skin3';
  clothHook(m); return m;
}

/* ------------------------------------------------------------------ the participant's seated body ------------------------------------------------------------------ */
// Realistic jeans and shoes for the participant's seated body: the legs of the bench figure, bent once and left still.
export function seatedLegs(ctx, seatY) {
  const g = new THREE.Group(), hk = createHiker(ctx, g, { person: 'sitter', legs: true }), hipY = seatY + 0.082;
  hk.straps.visible = hk.map.visible = hk.pack.visible = false; hk.blob.visible = false; hk.root.visible = true;
  const shin = -0.17, drop = hipY - 0.08 - 0.385 * Math.cos(shin), th = -Math.acos(Math.max(-1, Math.min(1, drop / 0.45)));
  const o = P({ thL: th, thR: th, kL: shin - th, kR: shin - th }); hk.applyPose(o);
  for (const s of ['L', 'R']) { hk.feet[s].parent.parent.rotation.z = (s === 'L' ? 1 : -1) * 0.05; hk.feet[s].rotation.z = 0; }
  hk.pelvis.position.y = hipY; hk.root.rotation.y = Math.PI; hk.root.position.set(0, 0, 0.085); g.updateMatrixWorld(true); return g;
}
// Torso, lap and legs of a person sitting on a bench whose seat is at seatY, with the eyes at (0, eyeY, 0) looking along -z.
// One static mesh with vertex colours (knit top, trousers, shoes). Returns { mesh, shoulders: [L, R] }.
export function createSeatedBody(ctx, o = {}) {
  const seatY = o.seatY ?? 0.45, top = lin(CLOTH.sleeve), topDk = lin(CLOTH.cuff), tr = lin(CLOTH.trousers), trDk = lin(CLOTH.trousersDk), shoe = lin(CLOTH.shoe), sole = lin(CLOTH.sole);
  const geos = [];
  const colourGeo = (g, fn) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), v = new V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(fn(v), i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  // loft along a path of ring centres with radii; rings: [[x, y, z, rx, ry, (normal axis 'y' or 'z')]]
  const loftY = (rings, seg, fn) => {   // rings stacked in y: [y, rx, rz, cz, cx]
    const pos = [], idx = [];
    rings.forEach(([y, rx, rz, cz = 0, cx = 0]) => { for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2; pos.push(cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz); } });
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return colourGeo(g, fn);
  };
  const tube = (pts, radii, seg, fn, upHint = new V3(0, 1, 0)) => {   // tube through points (V3) with radii [rx, ry]
    const pos = [], idx = [], n = pts.length;
    for (let j = 0; j < n; j++) {
      const t = pts[Math.min(n - 1, j + 1)].clone().sub(pts[Math.max(0, j - 1)]).normalize();
      const u = upHint.clone().addScaledVector(t, -upHint.dot(t)).normalize(), s = new V3().crossVectors(t, u);
      for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, [rx, ry] = radii[j]; const p = pts[j].clone().addScaledVector(s, Math.cos(a) * rx).addScaledVector(u, Math.sin(a) * ry); pos.push(p.x, p.y, p.z); }
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return colourGeo(g, fn);
  };
  // torso: from the seat to the neck. The spine is a little behind the eyes; the chest front is just below them.
  const tz = 0.1;
  geos.push(loftY([[seatY + 0.02, 0.17, 0.12, tz + 0.01], [seatY + 0.1, 0.175, 0.13, tz - 0.005], [seatY + 0.2, 0.165, 0.125, tz - 0.01], [seatY + 0.3, 0.16, 0.115, tz - 0.005],
    [seatY + 0.4, 0.17, 0.112, tz], [seatY + 0.5, 0.185, 0.11, tz + 0.004], [seatY + 0.56, 0.19, 0.1, tz + 0.01], [seatY + 0.6, 0.165, 0.085, tz + 0.02],
    [seatY + 0.625, 0.1, 0.07, tz + 0.03], [seatY + 0.635, 0.062, 0.055, tz + 0.035]], 28,
    v => v.y < seatY + 0.13 ? tr : v.y < seatY + 0.16 ? topDk : v.y > seatY + 0.615 ? topDk : top));
  // shoulders: caps over the top of the arms
  for (const sd of [-1, 1]) {
    const g = new THREE.SphereGeometry(0.062, 14, 10); g.scale(1, 0.85, 1.05); g.translate(sd * 0.175, seatY + 0.56, tz + 0.01); g.deleteAttribute('uv'); geos.push(colourGeo(g, () => top));
  }
  // (the simple thighs, knees, shins and shoes below are replaced by seatedLegs)
  if (o.simpleLegs) for (const sd of [-1, 1]) {
    const x0 = sd * 0.095, x1 = sd * 0.115, x2 = sd * 0.125;
    const hip = new V3(x0, seatY + 0.085, tz - 0.02), knee = new V3(x1, seatY + 0.085, -0.4), ankle = new V3(x2, 0.1, -0.47);
    const th = [hip, hip.clone().lerp(knee, 0.3), hip.clone().lerp(knee, 0.65), knee.clone().add(new V3(0, 0, 0.02)), knee.clone().add(new V3(0, -0.01, -0.03))];
    geos.push(tube(th, [[0.085, 0.07], [0.08, 0.07], [0.068, 0.062], [0.058, 0.056], [0.056, 0.052]], 18, () => tr));
    const sh = [knee.clone().add(new V3(0, 0.0, -0.035)), knee.clone().add(new V3(0, -0.06, -0.045)), knee.clone().lerp(ankle, 0.5), ankle.clone().add(new V3(0, 0.03, 0)), ankle.clone().add(new V3(0, -0.005, 0))];
    geos.push(tube(sh, [[0.052, 0.05], [0.05, 0.048], [0.046, 0.046], [0.044, 0.044], [0.046, 0.046]], 16, v => v.y < 0.13 ? trDk : tr, new V3(0, 0, -1)));
    for (const [c, r] of [[knee.clone().add(new V3(0, -0.012, -0.022)), 0.058], [hip, 0.075]]) { const g = new THREE.SphereGeometry(r, 16, 10); g.deleteAttribute('uv'); g.scale(1, 0.92, 1); g.translate(c.x, c.y, c.z); geos.push(colourGeo(g, () => tr)); }
    const g = new THREE.SphereGeometry(1, 18, 10); g.deleteAttribute('uv');
    const pp = g.attributes.position, v = new V3();
    for (let i = 0; i < pp.count; i++) { v.fromBufferAttribute(pp, i); const front = v.z < 0 ? 1 : 0; v.set(v.x * 0.047, Math.max(v.y, -0.75) * 0.045, v.z * (front ? 0.155 : 0.07)); if (v.y < -0.033) v.y = -0.033; pp.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); g.translate(x2 + sd * 0.005, 0.034, ankle.z - 0.06); geos.push(colourGeo(g, p => p.y < 0.008 ? sole : shoe));
  }
  const all = geos.map(g => { const n = g.toNonIndexed ? g : g; return n; });
  const merged = mergeStatic(all);
  const mat = ctx.stdMat({ vertexColors: true, roughness: 0.92, metalness: 0 }); clothHook(mat, { fold: 1.5 });
  const mesh = new THREE.Mesh(merged, mat); mesh.castShadow = true; mesh.receiveShadow = true; if (!o.simpleLegs) mesh.add(seatedLegs(ctx, seatY));
  return { mesh, shoulders: [new V3(-0.18, seatY + 0.55, tz + 0.01), new V3(0.18, seatY + 0.55, tz + 0.01)], triangles: merged.index.count / 3 };
}
export function mergeStatic(list, names = ['position', 'normal', 'color']) {
  let vc = 0, ic = 0; for (const g of list) { vc += g.attributes.position.count; ic += g.index ? g.index.count : g.attributes.position.count; }
  const out = new THREE.BufferGeometry(), idx = new Uint32Array(ic);
  for (const n of names) {
    const sz = list[0].attributes[n].itemSize, arr = new Float32Array(vc * sz); let o = 0;
    for (const g of list) { arr.set(g.attributes[n].array, o); o += g.attributes[n].count * sz; }
    out.setAttribute(n, new THREE.BufferAttribute(arr, sz));
  }
  let vo = 0, io = 0;
  for (const g of list) { const n = g.attributes.position.count; if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo; else for (let i = 0; i < n; i++) idx[io++] = i + vo; vo += n; }
  out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeBoundingSphere(); return out;
}
