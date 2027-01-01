// Things that fill the places of the control scenes, so that they are about as rich to look at as the mindfulness scenes they are paired with.
// Everything here stands still, carries no text and has no part in a script. The six sensory events keep their places and stay in view.
import * as THREE from '../../vendor/three.module.js';
import { mergeAll, paint } from './patience_seed_place.js';
const clamp01 = x => Math.min(1, Math.max(0, x)), smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const bag = () => { const L = []; return { L, put(g, hex, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); L.push(paint(n, hex)); } }; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, s = 16, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open), ball = (r, a = 18, b = 12) => new THREE.SphereGeometry(r, a, b), lathe = (P, s = 24) => new THREE.LatheGeometry(P.map(p => new THREE.Vector2(...p)), s);
const show = (group, L, mat, cast = true) => { const m = new THREE.Mesh(mergeAll(L), mat); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; };
function stone(r, sx, sy, sz) { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, a = r() * 9, b = r() * 9; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.13 * Math.sin(3.1 * x + a) * Math.cos(2.7 * z + b) + 0.08 * Math.sin(5.3 * y + 4.1 * x + b); p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz); } g.computeVertexNormals(); return g; }

/* ---------- Outside: stones, flowers, hedges; at the lake a landing stage with a rowing boat ---------- */
export function dressLand(ctx, group, { lake, H, shore, keep, water, airfield }) {
  const { stdMat, Q, M, T } = ctx, { mulberry32, fbm, nB } = ctx.helpers, LOW = (Q.leaves || 1) < 0.9, r = mulberry32(2027);
  const S = bag(), GREY = [0x8f8b80, 0x7d7a71, 0xa09a8c, 0x6f6e68];
  if (lake) for (let i = 0; i < (LOW ? 40 : 80); i++) { const x = (r() - 0.5) * 52, z = shore(x) + (r() - 0.45) * 1.7, k = 0.06 + 0.3 * r() * r(); if (Math.abs(x + 4.4) < 1.1) continue; S.put(stone(r, k * (1 + 0.5 * r()), k * 0.6, k), GREY[Math.floor(r() * 4)], x, H(x, z) + k * 0.1, z, r() * 6); }
  for (let i = 0; i < (LOW ? 6 : 11); i++) { const a = r() * 6.283, d = 5 + 10 * r(), x = Math.sin(a) * d, z = Math.cos(a) * d, k = 0.1 + 0.22 * r(); if ((keep && keep(x, z)) || (lake && z - shore(x) < 2)) continue; S.put(stone(r, k * 1.3, k * 0.7, k), GREY[Math.floor(r() * 4)], x, H(x, z) + k * 0.12, z, r() * 6); }
  if (S.L.length) show(group, S.L, stdMat({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.5 }));
  { // flowers, in loose drifts
    const N = LOW ? 300 : 700, P = [], C = [], HUE = [0xf3efe2, 0xe9c84a, 0xb9a3d6, 0xf3efe2, 0xd98a9c]; let k = 0;
    while (P.length < N && k++ < N * 12) { const d = 2.2 + Math.pow(r(), 0.75) * 17, a = r() * 6.283, x = Math.sin(a) * d, z = Math.cos(a) * d; if ((keep && keep(x, z)) || z - shore(x) < 2.4 || fbm(nB, x * 0.22 + 9, z * 0.22 + 2, 64, 2) < 0.52) continue; P.push([x, H(x, z) + 0.07 + 0.09 * r(), z]); C.push(HUE[Math.floor(5 * fbm(nB, x * 0.1 + 31, z * 0.1, 64, 2) + 1.6 * r()) % 5]); }
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.07, 0.07).rotateX(-Math.PI / 2), stdMat({ map: T.flower, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }), P.length), m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), c = new THREE.Color(), s = new THREE.Vector3(), o = new THREE.Vector3();
    P.forEach((p, i) => { e.set((r() - 0.2) * 0.9, r() * 6.283, (r() - 0.5) * 0.7); q.setFromEuler(e); m.compose(o.set(...p), q, s.setScalar(0.7 + 0.6 * r())); im.setMatrixAt(i, m); im.setColorAt(i, c.set(C[i])); }); im.frustumCulled = false; im.receiveShadow = true; group.add(im); }
  // hedgerow trees in the middle distance; the two trees of the bird calls stay the nearest ones
  ctx.vegetation(group, ({ tree }) => { const far = (x, z, s, i, kind) => tree(x, z, s, 900 + i, LOW ? 40 : 64, true, kind, H(x, z));
    if (!lake && !airfield) { for (let i = 0; i < (LOW ? 12 : 24); i++) { const u = i / (LOW ? 12 : 24), a = -1.25 + 2.5 * u + 0.05 * (r() - 0.5), d = 44 + 16 * r() + 14 * Math.sin(u * 7); far(Math.sin(a) * d, -Math.cos(a) * d, 0.75 + 0.5 * r(), i, r() < 0.5 ? 'round' : 'oak'); } }
    if (lake) for (const [x, z, s, k] of [[-19, -6, 1.05, 'oak'], [-25, -3, 1.2, 'round'], [21, -6.5, 1.1, 'round'], [27, -3, 1.25, 'oak'], [-32, -6, 1.1, 'round'], [34, -5, 1.1, 'oak']]) tree(x, z, s, Math.round(700 + x), LOW ? 90 : 170, false, k, H(x, z));
    if (airfield) for (let i = 0; i < (LOW ? 8 : 16); i++) { const x = -150 + i * (LOW ? 40 : 20) + 9 * r(); far(x, -215 - 22 * r(), 1.3 + 0.7 * r(), 40 + i, r() < 0.5 ? 'round' : 'oak'); } });
  if (!lake) return;
  // the landing stage and the boat
  const W = [], wb = (w, h, d, x, y, z) => { const g = box(w, h, d); g.translate(x, y, z); W.push(g.toNonIndexed()); }, X = -4.4, Z = shore(X) + 1.3, Y = water + 0.34;
  for (let i = 0; i < 38; i++) wb(1.15, 0.035, 0.17, X + 0.012 * Math.sin(i * 5.1), Y, Z - 0.1 - i * 0.19); wb(0.07, 0.09, 7.3, X - 0.42, Y - 0.06, Z - 3.6); wb(0.07, 0.09, 7.3, X + 0.42, Y - 0.06, Z - 3.6);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) wb(0.11, 1.35 + (i === 3 ? 0.35 : 0), 0.11, X + 0.6 * s, Y - 0.45 + (i === 3 ? 0.17 : 0), Z - 0.9 - i * 2.05);
  { const m = new THREE.Mesh(mergeAll(W), M.wood); m.castShadow = m.receiveShadow = true; group.add(m); }
  const B = bag(), N = 14, K = 7, half = u => 0.62 * Math.pow(Math.sin(Math.PI * (0.06 + 0.86 * u)), 0.6), hull = (inset) => { const pos = [], idx = []; for (let i = 0; i <= N; i++) { const u = i / N, b = Math.max(0.03, half(u) - inset), top = 0.42 + 0.16 * Math.pow(Math.abs(u - 0.45) * 1.9, 2.2); for (let j = 0; j <= K; j++) { const a = (j / K - 0.5) * Math.PI; pos.push(b * Math.sin(a), inset * 0.7 + (top - inset * 0.5) * (1 - Math.pow(Math.cos(a), 0.75)), -1.75 + 3.5 * u); } } for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + 1, c = a + K + 1, d = c + 1; idx.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const bx = X - 1.75, bz = Z - 4.6, by = water - 0.12, ry = 0.12; B.put(hull(0), 0x3f6b78, bx, by, bz, ry); B.put(hull(0.035), 0xb58a5c, bx, by, bz, ry); for (const z of [-0.75, 0.2, 1.05]) { const g = box(1.02, 0.03, 0.22); g.translate(0, 0.27, z); B.put(g, 0xa87c50, bx, by, bz, ry); } for (const s of [-1, 1]) { const g = cyl(0.018, 0.018, 2.1, 8); g.rotateX(Math.PI / 2 - 0.05); g.translate(0.2 * s, 0.36, 0.1); B.put(g, 0xd9bd8d, bx, by, bz, ry); const p = box(0.12, 0.02, 0.42); p.translate(0.2 * s, 0.31, 1.25); B.put(p, 0xd9bd8d, bx, by, bz, ry); }
  show(group, B.L, stdMat({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }));
}

/* ---------- Airfield: two parked planes, a hut, a fence, oil drums, a mown strip ---------- */
export function dressAirfield(ctx, group, planeGeometry) {
  const B = bag(), { stdMat } = ctx;
  for (const [x, z, ry] of [[-38, -46, 0.95], [-50, -38, 0.8]]) { const g = planeGeometry.clone(); g.scale(1.15, 1.15, 1.15); g.rotateX(-0.09); g.rotateY(ry); g.translate(x, 1.42, z); B.L.push(g); }
  // the hut, with windows and a balcony, right of the wind sock
  const X = 33, Z = -46; B.put(box(6.4, 3, 4.6), 0xe6e0d0, X, 1.5, Z); B.put(box(7, 0.25, 5.2), 0x8b4b3c, X, 3.1, Z); B.put(box(3.6, 2.3, 3.2), 0xe6e0d0, X, 4.35, Z); B.put(box(3.7, 1.15, 3.3), 0x3d5563, X, 4.55, Z); B.put(box(4.3, 0.22, 3.9), 0x8b4b3c, X, 5.6, Z); for (const x of [-2, 0, 2]) { B.put(box(1.15, 1, 0.06), 0x3d5563, X + x, 1.75, Z + 2.32); B.put(box(1.35, 0.1, 0.12), 0xf4f1e8, X + x, 1.2, Z + 2.34); } B.put(cyl(0.04, 0.06, 3.2, 8), 0xd9d5ca, X + 1.4, 7.2, Z);
  for (let i = -14; i <= 14; i++) { const x = i * 2.6, z = -21 - 0.02 * x * x * 0.3; if (Math.abs(x - 14) < 2) continue; B.put(box(0.1, 1, 0.1), 0xa08c70, x, 0.48, z); }
  for (let i = -14; i < 14; i++) { const x = (i + 0.5) * 2.6, z = -21 - 0.006 * x * x; if (Math.abs(x - 14) < 2.6) continue; for (const y of [0.42, 0.82]) B.put(box(2.6, 0.08, 0.05), 0xb3a083, x, y, z, 0.012 * x); }
  for (const [x, z, h] of [[-27, -40, 0x3f6b78], [-28, -40.6, 0x3f6b78], [-27.4, -41.2, 0xb9793f]]) B.put(cyl(0.32, 0.32, 0.95, 18), h, x, 0.48, z);
  show(group, B.L, stdMat({ vertexColors: true, roughness: 0.75, envMapIntensity: 0.8 }));
}

/* ---------- Rooms: window bars, and things on the table and the window board, outside the reach of the hands ---------- */
function windowBars(B, Z0, hex) { for (const x of [-0.585, 0.585]) B.put(box(0.035, 1.74, 0.05), hex, x, 1.49, Z0); B.put(box(6.5, 0.035, 0.05), hex, 0, 1.93, Z0); }
function plant(B, r, x, y, z, n, L0, pot, leaf) { B.put(lathe([[0, 0], [0.07, 0], [0.092, 0.14], [0.098, 0.146], [0.084, 0.143], [0.07, 0.11], [0, 0.11]]), pot, x, y, z); for (let i = 0; i < n; i++) { const a = i * 2.4, el = 0.35 + 0.95 * r(), L = L0 * (0.7 + 0.6 * r()), g = new THREE.PlaneGeometry(0.05, L, 2, 5), p = g.attributes.position; g.translate(0, L / 2, 0); for (let k = 0; k < p.count; k++) { const v = p.getY(k) / L, w = Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * v)); p.setX(k, p.getX(k) * w); p.setZ(k, 0.09 * v * v + 0.2 * Math.abs(p.getX(k))); } g.computeVertexNormals(); g.rotateX(1.35 - el); B.put(g, leaf[i % 3], x + 0.015 * Math.sin(a), y + 0.1, z + 0.015 * Math.cos(a), a); } }
export function dressLab(ctx, group, { TOP, Z0 }) {
  const B = bag(), G = bag(), { stdMat } = ctx, r = ctx.helpers.mulberry32(61); windowBars(B, Z0, 0xd9d6cd);
  // microscope, left
  const x = -0.6, z = -0.72; B.put(box(0.13, 0.022, 0.17), 0x2c3136, x, TOP + 0.011, z); B.put(box(0.035, 0.2, 0.04), 0xe6e8e6, x, TOP + 0.12, z - 0.055, 0, -0.1); B.put(box(0.1, 0.01, 0.1), 0x2c3136, x, TOP + 0.095, z + 0.015); B.put(cyl(0.017, 0.017, 0.1, 18), 0xe6e8e6, x, TOP + 0.235, z + 0.0, 0, 0.5); B.put(cyl(0.013, 0.013, 0.045, 16), 0x2c3136, x, TOP + 0.29, z + 0.032, 0, 0.5); B.put(cyl(0.02, 0.016, 0.03, 18), 0x9aa1a6, x, TOP + 0.172, z + 0.006); B.put(cyl(0.007, 0.009, 0.035, 12), 0xc9ccd0, x, TOP + 0.142, z + 0.012); for (const s of [-1, 1]) B.put(cyl(0.016, 0.016, 0.014, 18), 0x2c3136, x + 0.03 * s, TOP + 0.06, z - 0.05, 0, 0, Math.PI / 2);
  // test tubes in a stand, and three bottles, right
  B.put(box(0.25, 0.012, 0.06), 0xb58a5c, 0.66, TOP + 0.02, -0.83); B.put(box(0.25, 0.01, 0.06), 0xb58a5c, 0.66, TOP + 0.085, -0.83); for (const s of [-1, 1]) B.put(box(0.012, 0.1, 0.06), 0xb58a5c, 0.66 + 0.122 * s, TOP + 0.05, -0.83);
  [0x6f9fb4, 0xc58f4a, 0x7fa071, 0x6f9fb4, 0xb8697a].forEach((h, i) => { B.put(cyl(0.0085, 0.0085, 0.05 + 0.02 * r(), 12), h, 0.57 + i * 0.045, TOP + 0.06, -0.83); G.put(cyl(0.0105, 0.0105, 0.15, 14, true), 0xffffff, 0.57 + i * 0.045, TOP + 0.1, -0.83); });
  for (const [u, h, k] of [[-0.36, 0x8a5a33, 1], [-0.44, 0x8a5a33, 0.8]]) { B.put(lathe([[0, 0], [0.032 * k, 0], [0.033 * k, 0.005], [0.033 * k, 0.085 * k], [0.014 * k, 0.108 * k], [0.014 * k, 0.122 * k]]), h, u, TOP, -0.87); B.put(cyl(0.017 * k, 0.017 * k, 0.02, 16), 0x2c3136, u, TOP + 0.13 * k, -0.87); B.put(cyl(0.0335 * k, 0.0335 * k, 0.035 * k, 20, true), 0xf0ece0, u, TOP + 0.05 * k, -0.87); }
  // two plants on the window board, a stool, a lab coat on its hook at the back
  plant(B, r, -1.22, 0.66, Z0 + 0.08, 20, 0.2, 0xe3ded2, [0x4f7d45, 0x5f8f50, 0x456f3f]); plant(B, r, 1.18, 0.66, Z0 + 0.08, 24, 0.16, 0xc77a52, [0x5f8f50, 0x6f9a55, 0x4f7d45]);
  show(group, B.L, stdMat({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })); const g = show(group, G.L, new THREE.MeshStandardMaterial({ color: 0xdfeef0, transparent: true, opacity: 0.25, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }), false); g.renderOrder = 2;
}
export function dressArchive(ctx, group, { TOP, Z0 }) {
  const B = bag(), { stdMat } = ctx, r = ctx.helpers.mulberry32(83), BOOK = [0x6b2f2a, 0x2f4a4f, 0x6d5a33, 0x40384c, 0x7a4a2e]; windowBars(B, Z0, 0x8a6a48);
  // a reading lamp with a green shade, left; old books in a pile and a case of rolled maps, right
  const x = -0.7, z = -0.84; B.put(lathe([[0, 0], [0.075, 0], [0.078, 0.012], [0.03, 0.022], [0.011, 0.034], [0.009, 0.3]]), 0xb08d4a, x, TOP, z); const sh = cyl(0.045, 0.045, 0.24, 20, true); { const p = sh.attributes.position; sh.rotateZ(Math.PI / 2); for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setXYZ(i, p.getX(i), p.getY(i) * 0.1, p.getZ(i) * 1.45); sh.computeVertexNormals(); } B.put(sh, 0x2f6f55, x, TOP + 0.31, z + 0.02, 0.15); B.put(cyl(0.006, 0.006, 0.27, 8), 0xb08d4a, x, TOP + 0.34, z + 0.02, 0.15, 0, Math.PI / 2);
  let y = TOP; for (let i = 0; i < 5; i++) { const h = 0.022 + 0.016 * r(), w = 0.2 - 0.014 * i, a = (r() - 0.5) * 0.5; B.put(box(w, h, 0.145 - 0.008 * i), BOOK[i], 0.7, y + h / 2, -0.84, a); const pg = box(w - 0.012, h - 0.007, 0.145 - 0.008 * i); pg.translate(0.008, 0, 0.003); B.put(pg, 0xe9dfc6, 0.7, y + h / 2, -0.84, a); y += h; }
  // a globe on the window board, more books standing beside it
  { const gx = 1.12, gy = 0.66, gz = Z0 + 0.1; B.put(lathe([[0, 0], [0.07, 0], [0.072, 0.014], [0.014, 0.03], [0.011, 0.07]]), 0x6d4a2c, gx, gy, gz); const s = ball(0.115, 30, 20), n = s.toNonIndexed(); n.deleteAttribute('uv'); paint(n, 0x6f95a0); const c = n.attributes.color, p = n.attributes.position, L = new THREE.Color(0xc2a877); for (let i = 0; i < p.count; i += 3) { const u = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 0.345, v = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 0.345, w = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 0.345; if (Math.sin(3.1 * u + 1.2) * Math.cos(2.4 * v - 0.6) + 0.7 * Math.sin(4.2 * w + 2 * u) > 0.42) for (let k = 0; k < 3; k++) c.setXYZ(i + k, L.r, L.g, L.b); } n.rotateZ(0.41); n.translate(gx, gy + 0.2, gz); B.L.push(n); const t = new THREE.TorusGeometry(0.128, 0.005, 8, 36, Math.PI * 1.1); t.rotateZ(-Math.PI / 2 + 0.3); B.put(t, 0xb08d4a, gx, gy + 0.2, gz); }
  for (const x0 of [-1.5, 0.66]) { let u = x0; const end = x0 < 0 ? -0.66 : 0.92; while (u < end) { const w = 0.022 + 0.03 * r(), h = 0.17 + 0.09 * r(); B.put(box(w, h, 0.125), BOOK[Math.floor(r() * 5)], u + w / 2, 0.66 + h / 2, Z0 + 0.09); B.put(box(w + 0.001, 0.008, 0.1255), 0xc2a25a, u + w / 2, 0.66 + h * 0.78, Z0 + 0.09); u += w + 0.002; } }
  { const mx = 0.47, mz = -0.49; const t = new THREE.TorusGeometry(0.03, 0.004, 8, 30); t.rotateX(Math.PI / 2); B.put(t, 0xb08d4a, mx, TOP + 0.005, mz); B.put(cyl(0.006, 0.0075, 0.085, 10), 0x3b2b20, mx + 0.055, TOP + 0.007, mz + 0.052, 0.82, Math.PI / 2); }
  show(group, B.L, stdMat({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }));
}
