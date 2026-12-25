// Patience theme, the place: a small kitchen garden on a terrace of a gentle hillside in soft early-morning light.
// The participant sits on a garden bench at the origin. Raised wooden beds with dark soil lie ahead and to the right;
// a low dry-stone wall holds the front edge of the terrace, beyond which the hillside falls away to a hazy valley and
// distant hills. Fruit trees stand at both bird-call positions, and a wooden post with an arm holds the shared chimes.
// Everything static is merged by material (about 9 draw calls). See patience_seed.js for the actor.
import * as THREE from '../../vendor/three.module.js';
const V3 = THREE.Vector3;
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const clamp01 = x => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;

// Merge geometries that share the attributes of the first one (indexed or not) into one indexed geometry.
export function mergeAll(list) {
  const names = Object.keys(list[0].attributes); let vc = 0, ic = 0;
  for (const g of list) { vc += g.attributes.position.count; ic += g.index ? g.index.count : g.attributes.position.count; }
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
const _c = new THREE.Color();
// paint a geometry with one sRGB colour (vertex colours are linear), optionally varied by fn(x, y, z) -> factor
export function paint(g, hex, fn = null) {
  _c.setHex(hex); const p = g.attributes.position, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const f = fn ? fn(p.getX(i), p.getY(i), p.getZ(i)) : 1; a[i * 3] = _c.r * f; a[i * 3 + 1] = _c.g * f; a[i * 3 + 2] = _c.b * f; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}

// Ground height. The terrace (bench, beds, trees) is level at y 0 from behind the bench to the wall at z -9.9; behind
// the bench the ground rises gently; beyond the wall the hillside falls away into a valley, with hills far off.
export const WALL_Z = -9.9;
export function makeH(fbm, nA, nB) {
  return function H(x, z) {
    let y = 0;
    if (z > 5) y += 0.06 * (z - 5) * smooth((z - 5) / 12);
    const d = WALL_Z - 0.35 - z;                              // distance beyond the foot of the wall
    if (d > 0) y -= 0.55 + 0.12 * Math.min(d, 120) + 30 * smooth(d / 190);
    else if (d > -0.35) y -= 0.55 * smooth((d + 0.35) / 0.35);
    const r = Math.hypot(x, z);
    const wm = clamp01((r - 16) / 30);
    if (wm > 0) y += (fbm(nB, x * 0.03 + 3.1, z * 0.03 + 8.2, 4096, 3) - 0.5) * 3.5 * wm;
    const wh = smooth((r - 140) / 650);
    if (wh > 0) y += (0.35 + 0.65 * fbm(nA, x * 0.0024 + 7.7, z * 0.0024 + 1.3, 4096, 4)) * 105 * wh * (z > 0 ? 0.55 : 1);
    return y;
  };
}

export function buildPlace(ctx, group, H, layout) {
  const { stdMat, T, Q, M, vegetation } = ctx, { mulberry32, fbm, nA, nB, nC, canvasToTex } = ctx.helpers;
  const LOW = (Q.leaves || 1) < 0.9;
  const out = {};

  /* ---------- Ground: a polar grid (dense near the seat), vertex-coloured, with a fine grey detail texture ---------- */
  const C = h => new THREE.Color(h);
  const GRASS = C(0x737a46), GRASS_DRY = C(0x9a9260), GRASS_SH = C(0x5c6a40), PATH = C(0x7d6a52), FAR = C(0x6c7a5e), HILL = C(0x84928f);
  const pathD = layout.pathDist;   // (x, z) -> distance to the worn earth paths (m)
  {
    const RINGS = LOW ? 52 : 64, SEGS = LOW ? 112 : 144, RMAX = 1800, pos = [], col = [], uv = [], idx = [];
    const ringR = i => i === 0 ? 0 : RMAX * Math.pow(i / RINGS, 2.35);
    const tmp = new THREE.Color();
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SEGS; j++) {
      const rr = ringR(i), a = (j + (i % 2) * 0.5) / SEGS * Math.PI * 2, x = Math.sin(a) * rr, z = Math.cos(a) * rr, y = H(x, z);
      pos.push(x, y, z); uv.push(x * 0.45, z * 0.45);
      const n = fbm(nA, x * 0.05 + 40, z * 0.05 + 40, 64, 3), p = nC(x * 0.4 + 5, z * 0.4 + 5, 64);
      tmp.copy(GRASS).lerp(GRASS_DRY, clamp01((n - 0.45) * 2.2)).lerp(GRASS_SH, clamp01((0.45 - n) * 2) * 0.6);
      tmp.multiplyScalar(0.92 + 0.16 * p);
      const pd = pathD(x, z);
      if (pd < 0.7) tmp.lerp(PATH, (1 - smooth((pd - 0.25) / 0.45)) * (0.75 + 0.2 * p));
      const far = smooth((rr - 25) / 160); tmp.lerp(FAR, far * 0.8);
      const hill = smooth((rr - 220) / 900); tmp.lerp(HILL, hill * 0.85);
      if (rr > 120) { const w = fbm(nC, x * 0.01 + 3, z * 0.01 + 9, 64, 2); tmp.multiplyScalar(0.82 + 0.3 * w); }   // woods and fields on the far slopes
      col.push(tmp.r, tmp.g, tmp.b);
    }
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEGS; j++) {
      const a = i * SEGS + j, b = i * SEGS + (j + 1) % SEGS, c = a + SEGS, d = b + SEGS;
      if (i === 0) { idx.push(a, c, d); continue; }
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    // fix winding so the top faces up
    { const ix = g.index.array, p = g.attributes.position, A = new V3(), B = new V3(), Cc = new V3();
      A.fromBufferAttribute(p, ix[0]); B.fromBufferAttribute(p, ix[1]); Cc.fromBufferAttribute(p, ix[2]);
      if (B.sub(A).cross(Cc.sub(A)).y < 0) { for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } g.computeVertexNormals(); } }
    const m = new THREE.Mesh(g, ctx.terrainHook(stdMat({ vertexColors: true, roughness: 1 }), { forest: 1, fields: 1 })); m.receiveShadow = true; group.add(m); out.ground = m;
  }
  /* ---------- Far woods: rounded crowns standing in the copses of the field pattern, with the colours of the ground below them ---------- */
  {
    const RN = LOW ? 52 : 64, SN = LOW ? 112 : 144;   // the same grid as the ground above
    const crown = det => { const g = new THREE.IcosahedronGeometry(1, det), q = g.attributes.position, v = new V3();
      for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); const k = (0.86 + 0.28 * fbm(nB, v.x * 1.7 + v.y + 4, v.z * 1.7 - v.y + 8, 64, 2)) / Math.pow(Math.pow(Math.hypot(v.x, v.z), 2.6) + Math.pow(Math.abs(v.y), 2.6), 1 / 2.6); q.setXYZ(i, v.x * k, Math.max(-0.25, v.y * k), v.z * k); }
      const w = weld(g); w.computeVertexNormals(); const c = new Float32Array(w.attributes.position.count * 3); for (let i = 0; i < c.length / 3; i++) { const y = w.attributes.position.getY(i), a = 0.55 + 1.05 * smooth((y + 0.1) / 0.9); c.set([0.026 * a, 0.046 * a, 0.02 * a], i * 3); } w.setAttribute('color', new THREE.BufferAttribute(c, 3)); return w; };
    const weld = g => { const q = g.attributes.position, map = new Map(), pos = [], idx = []; for (let i = 0; i < q.count; i++) { const k = [q.getX(i), q.getY(i), q.getZ(i)].map(a => a.toFixed(4)).join(); if (!map.has(k)) { map.set(k, pos.length / 3); pos.push(q.getX(i), q.getY(i), q.getZ(i)); } idx.push(map.get(k)); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(idx.filter((_, i) => { const t = i - i % 3; const f = [idx[t], idx[t + 1], idx[t + 2]]; return new Set(f).size === 3 && f.some(v => pos[v * 3 + 1] > -0.249); })); return o; };
    // height of the ground as drawn (the mesh is coarse this far away, so H alone would leave trees floating or buried)
    const ground = (x, z) => { const u = Math.pow(Math.hypot(x, z) / 1800, 1 / 2.35) * RN, i = Math.floor(u), a = Math.atan2(x, z) / (Math.PI * 2) * SN;
      const ring = k => { const q = a - (k % 2) * 0.5, j = Math.floor(q), R = 1800 * Math.pow(k / RN, 2.35), h = m => { const t = (m + (k % 2) * 0.5) / SN * Math.PI * 2; return H(Math.sin(t) * R, Math.cos(t) * R); }; return h(j) + (h(j + 1) - h(j)) * (q - j); };
      const y0 = ring(i); return y0 + (ring(i + 1) - y0) * (u - i); };
    const spots = [[], []], r = mulberry32(2207), STEP = LOW ? 24 : 17, FAR_R = 860;
    for (let x = -FAR_R; x <= FAR_R; x += STEP) for (let z = -FAR_R; z <= FAR_R * 0.5; z += STEP) {
      const px = x + (r() - 0.5) * STEP * 0.8, pz = z + (r() - 0.5) * STEP * 0.8, d = Math.hypot(px, pz), s = r(), t = r(), thin = d > 560; if (d < 200 || d > FAR_R || thin && r() < 0.42) continue;
      const f = ctx.fieldAt(px, pz); if (f.copse ? f.edge < 4 : !(f.hedge && s < 0.5)) continue;
      const R = f.copse ? (8.0 + 4.0 * s) * (LOW ? 1.3 : 1) * (thin ? 1.25 : 1) * (0.55 + 0.45 * smooth(f.edge / 14)) : 3.2 + 2.4 * t, y = ground(px, pz); if ((y + R - 1.2) / d < -0.075) continue;   // hidden behind the garden wall
      spots[d < 430 ? 0 : 1].push([px, y + R * 0.2, pz, R, R * (0.75 + 0.35 * t), t * 6.28, 0.75 + 0.5 * s]);
    }
    const mat = ctx.terrainHook(stdMat({ vertexColors: true, roughness: 1 }), { forest: 1, crowns: 1 }), o = new THREE.Object3D(), c = new THREE.Color();
    spots.forEach((L, k) => { if (!L.length) return; const m = new THREE.InstancedMesh(crown(k ? 1 : LOW ? 1 : 2), mat, L.length); L.forEach((s, i) => { o.position.set(s[0], s[1], s[2]); o.scale.set(s[3], s[4], s[3]); o.rotation.y = s[5]; o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setScalar(s[6])); }); m.computeBoundingSphere(); group.add(m); });
    out.woods = spots.map(L => L.length);
  }

  /* ---------- Grass blades on the terrace (one mesh, no shadow casting), thinner on paths, none in beds ---------- */
  {
    const N = LOW ? 10000 : 24000, rg = mulberry32(77), off = [], shp = [], tnt = [];
    const inBed = (x, z) => { for (const b of layout.beds) { const c = Math.cos(b.yaw), sn = Math.sin(b.yaw), dx = x - b.cx, dz = z - b.cz, u = dx * c - dz * sn, v = dx * sn + dz * c; if (Math.abs(u) < b.L / 2 + 0.03 && Math.abs(v) < b.W / 2 + 0.03) return true; } return false; };
    const tip = new THREE.Color(), base = new THREE.Color(); let n = 0, tries = 0;
    while (n < N && tries < N * 4) {
      tries++;
      const rr = 0.6 + Math.pow(rg(), 0.75) * 15, a = rg() * Math.PI * 2, x = Math.sin(a) * rr, z = Math.cos(a) * rr;
      if (z < WALL_Z + 0.35 || inBed(x, z) || (layout.exclude && layout.exclude(x, z))) continue;
      const pd = layout.pathDist(x, z); if (pd < 0.45 && rg() > 0.15 + 0.6 * pd) continue;
      const y = H(x, z), h = (0.05 + rg() * 0.08) * (pd < 0.6 ? 0.6 : 1) * (0.7 + 0.6 * fbm(nB, x * 0.3, z * 0.3, 64, 2)), w = 0.008 + rg() * 0.006, ang = rg() * Math.PI;
      const k = fbm(nA, x * 0.05 + 40, z * 0.05 + 40, 64, 3), dry = clamp01((k - 0.45) * 2.2);
      base.setHex(0x4c5a30).multiplyScalar(0.85 + 0.3 * rg()); tip.setHex(dry > 0.5 ? 0xa89c62 : 0x8a9650).lerp(new THREE.Color(0xa89c62), dry * 0.5).multiplyScalar(0.85 + 0.3 * rg());
      off.push(x, y, z); shp.push(w, h, ang, rg() * 6.28); tnt.push((base.r + tip.r) / 2, (base.g + tip.g) / 2, (base.b + tip.b) / 2);
      n++;
    }
    out.grass = ctx.tufts(group, { off, shp, tnt }, { every: 1, width: 0.24, height: 1.3 });
  }

  /* ---------- Wood: bench, raised-bed boards, stakes, the chime post (one mesh) ---------- */
  // a board whose grain runs along its longest side (faces of a box: ±x, ±y, ±z, four corners each; the texture's grain runs along u)
  const board = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, swap = h >= w && h >= d ? [0, 1, 4, 5] : d > w ? [2, 3] : [];
    for (const f of swap) for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, uv.getY(i), uv.getX(i)); return g; };
  const wood = [], box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = board(w, h, d); g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); wood.push(g); return g; };
  // the participant's bench (as in the other places)
  box(1.9, 0.06, 0.2, 0, 0.45, -0.02); box(1.9, 0.06, 0.2, 0, 0.452, 0.19);
  for (const sx of [-0.72, 0.72]) {
    box(0.1, 0.42, 0.1, sx, 0.21, -0.04); box(0.1, 0.42, 0.1, sx, 0.21, 0.24); box(0.1, 0.07, 0.44, sx, 0.395, 0.1); box(0.09, 0.62, 0.09, sx, 0.72, 0.36, -0.16);
  }
  box(1.9, 0.12, 0.05, 0, 0.74, 0.4, -0.16); box(1.9, 0.12, 0.05, 0, 0.92, 0.43, -0.16);
  // chime post: post, an arm over the chimes, a brace and a cap
  { const CP = ctx.CHIME_POS, px = CP.x + 0.72, pz = CP.z;
    box(0.13, 2.95, 0.13, px, 1.4, pz); box(0.86, 0.07, 0.08, CP.x + 0.36, 2.37, pz);
    const br = new THREE.BoxGeometry(0.05, 0.5, 0.05); br.rotateZ(-0.78); br.translate(px - 0.2, 2.2, pz); wood.push(br);
    box(0.18, 0.06, 0.18, px, 2.9, pz); }
  // a small tool shed behind left (plank walls, pitched roof, a door) and a slatted compost bin
  { const sx = -6.2, sz = 6.4, w = 2.0, d = 1.6, h = 2.0;
    box(w - 0.06, h, d - 0.06, sx, h / 2, sz);   // the walls: upright planks, not quite even
    { const rp = mulberry32(64), PW = 0.145, e = () => (rp() - 0.5) * 0.008;
      for (const [len, along] of [[w, 1], [d, 0]]) { const n = Math.round(len / PW), q = len / n; for (let i = 0; i < n; i++) for (const sd of [-1, 1]) { const a = -len / 2 + q * (i + 0.5), o = sd * ((along ? d : w) / 2 - 0.012 + e());
        along ? box(q - 0.006, h, 0.022, sx + a, h / 2, sz + o) : box(0.022, h, q - 0.006, sx + o, h / 2, sz + a); } } }
    for (const sd of [-1, 1]) { const r = new THREE.BoxGeometry(w + 0.3, 0.05, d / 2 + 0.35); r.translate(0, 0, sd * (d / 4 + 0.08)); r.rotateX(sd * 0.42); r.translate(sx, h + 0.3, sz); wood.push(r); }
    box(0.8, 1.7, 0.04, sx + 0.3, 0.86, sz - d / 2 - 0.02); box(0.9, 0.06, 0.06, sx + 0.3, 1.74, sz - d / 2 - 0.03);
    for (let i = 0; i < 5; i++) { box(1.1, 0.1, 0.03, -8.8, 0.12 + i * 0.16, -1.0); box(1.1, 0.1, 0.03, -8.8, 0.12 + i * 0.16, 0.1); box(0.03, 0.1, 1.1, -9.35, 0.12 + i * 0.16, -0.45); }
    for (const [x, z] of [[-8.25, -1.0], [-9.35, -1.0], [-8.25, 0.1], [-9.35, 0.1]]) box(0.06, 0.86, 0.06, x, 0.43, z); }
  // raised beds: [cx, cz, yaw, length (along the bed's own x), width, height]
  const soil = [];
  const bedBoards = (b) => {
    const { cx, cz, yaw, L, W, Hh } = b, t = 0.04, n = Math.max(1, Math.round(Hh / 0.15)), bh = Hh / n;
    const local = [];
    for (let k = 0; k < n; k++) {
      const y = bh * (k + 0.5);
      local.push([L, bh - 0.004, t, 0, y, W / 2 - t / 2], [L, bh - 0.004, t, 0, y, -W / 2 + t / 2], [t, bh - 0.004, W - 2 * t, L / 2 - t / 2, y, 0], [t, bh - 0.004, W - 2 * t, -L / 2 + t / 2, y, 0]);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) local.push([0.06, Hh + 0.03, 0.06, sx * (L / 2 - 0.07), (Hh + 0.03) / 2 - 0.01, sz * (W / 2 - 0.07)]);   // corner posts inside
    for (const [w, h, d, x, y, z] of local) { const g = board(w, h, d); g.rotateY(yaw); const c = Math.cos(yaw), s = Math.sin(yaw); g.translate(cx + x * c + z * s, y, cz - x * s + z * c); wood.push(g); }
    // soil top: gently mounded, a little below the board tops
    const sg = new THREE.PlaneGeometry(L - 2 * t, W - 2 * t, Math.max(4, Math.round(L * 10)), Math.max(3, Math.round(W * 10))).rotateX(-Math.PI / 2);
    const p = sg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), ex = 1 - Math.abs(x) / (L / 2 - t), ez = 1 - Math.abs(z) / (W / 2 - t);
      const y = Hh - 0.035 + 0.02 * smooth(Math.min(ex, ez) * 4) + (nB(x * 9 + cx * 3, z * 9 + cz * 3, 4096) - 0.5) * 0.012;
      p.setY(i, y);
    }
    sg.rotateY(yaw); sg.translate(cx, 0, cz); sg.computeVertexNormals(); soil.push(sg);
  };
  for (const b of layout.beds) bedBoards(b);
  // static props made of wood: the two row stakes of the gardener's bed (used in the control arm)
  for (const s of layout.stakes) { const g = new THREE.CylinderGeometry(0.012, 0.016, s.h, 6); g.translate(s.x, s.y + s.h / 2 - s.depth, s.z); wood.push(g); const tip = new THREE.ConeGeometry(0.016, 0.03, 6).rotateX(Math.PI); tip.translate(s.x, s.y - s.depth - 0.015, s.z); wood.push(tip); }
  {
    const m = new THREE.Mesh(mergeAll(wood.map(g => { if (!g.index) return g; return g.toNonIndexed(); })), M.wood); m.castShadow = m.receiveShadow = true; group.add(m); out.wood = m;
  }
  {
    const m = new THREE.Mesh(mergeAll(soil), ctx.terrainHook(stdMat({ color: 0x5a4030, roughness: 1 }), { soil: 0.7 })); m.receiveShadow = true; m.castShadow = false; group.add(m); out.soil = m;
    // crumbs and clods, a few small stones: worked earth is never smooth
    const rc = mulberry32(91), g = new THREE.IcosahedronGeometry(1, 0), N = LOW ? 420 : 900, im = new THREE.InstancedMesh(g, stdMat({ color: 0xffffff, roughness: 1 }), N), o = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
    const area = layout.beds.map(b => b.L * b.W), tot = area.reduce((a, b) => a + b, 0);
    layout.beds.forEach((b, bi) => { const n = Math.round(N * area[bi] / tot); for (let i = 0; i < n && k < N; i++) {
      const x = (rc() - 0.5) * (b.L - 0.14), z = (rc() - 0.5) * (b.W - 0.14), ex = 1 - Math.abs(x) / (b.L / 2 - 0.04), ez = 1 - Math.abs(z) / (b.W / 2 - 0.04), s = 0.004 + 0.017 * Math.pow(rc(), 2.6);
      const y = b.Hh - 0.035 + 0.02 * smooth(Math.min(ex, ez) * 4) + (nB(x * 9 + b.cx * 3, z * 9 + b.cz * 3, 4096) - 0.5) * 0.012, cs = Math.cos(b.yaw), sn = Math.sin(b.yaw);
      o.position.set(b.cx + x * cs + z * sn, y + s * 0.2, b.cz - x * sn + z * cs); o.rotation.set(rc() * 3, rc() * 3, rc() * 3); o.scale.set(s * (1 + rc() * 0.6), s * (0.6 + rc() * 0.4), s); o.updateMatrix(); im.setMatrixAt(k, o.matrix);
      const v = 0.75 + rc() * 0.7, st = rc() < 0.05; im.setColorAt(k++, st ? c.setRGB(0.2 * v, 0.185 * v, 0.16 * v) : c.setRGB(0.075 * v, 0.043 * v, 0.028 * v)); } });
    im.count = k; im.receiveShadow = true; im.castShadow = false; group.add(im);
  }

  /* ---------- Plants, kneeling pad, string reel (vertex colours, one mesh) ---------- */
  const plants = [], r = mulberry32(17);
  const ico = (rad, det = 1) => { const g = new THREE.IcosahedronGeometry(rad, det); g.deleteAttribute('uv'); return g; };
  const addPlant = (g, hex, fn) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); plants.push(paint(g, hex, fn)); };
  // one leaf: grows along a bent midrib, cupped, with a frilled edge. a0 -> a1: angle from the horizontal at the stalk and at the
  // tip (radians; more than a right angle bends back over the heart). uv.x runs across (0.5 = midrib), uv.y along the leaf.
  const veg = [];
  const leaf = (x, y, z, yaw, { len, wid, a0, a1, cup = 0.4, frill = 0.1, waves = 5, r0 = 0.01, hex, lift = 0 }) => {
    const near = Math.hypot(x, z) < 5.5 && !LOW, U = near ? 6 : 4, V = near ? 9 : 6, pos = [], uvs = [], idx = [], sd = r() * 6.3; let R = r0, Y = lift;
    for (let j = 0; j <= V; j++) {
      const v = j / V, a = a0 + (a1 - a0) * v * v, w = wid * (0.22 + 0.78 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + 0.80 * v)), 0.8)) * (v > 0.93 ? 0.82 : 1); if (j) { R += Math.cos(a) * len / V; Y += Math.sin(a) * len / V; }
      for (let i = 0; i <= U; i++) { const u = i / U * 2 - 1, e = Math.pow(Math.abs(u), 2.2) + (v > 0.8 ? (v - 0.8) * 2.5 : 0), f = e * frill * len * (Math.sin(v * waves * 6.3 + sd + (u > 0 ? 1.7 : 0)) + 0.35 * Math.sin(v * waves * 9.5 + sd * 2 + u * 1.5)), c = cup * w * u * u, n = f + c;
        pos.push(u * w, Y + n * Math.cos(a), R - n * Math.sin(a)); uvs.push(i / U, v); }
    }
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const p = j * (U + 1) + i; idx.push(p, p + U + 1, p + 1, p + 1, p + U + 1, p + U + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.rotateY(yaw); g.translate(x, y, z); g.computeVertexNormals();
    const c = new THREE.Color(hex), col = [], P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = 0.42 + 0.58 * clamp01((P.getY(i) - y) / (0.55 * len)) ; col.push(c.r * k, c.g * k, c.b * k); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); veg.push(g);
  };
  const ring = (x, y, z, n, o, hexes) => { const t = r() * 6.3; for (let k = 0; k < n; k++) leaf(x, y, z, t + (k + 0.35 * (r() - 0.5)) / n * Math.PI * 2, Object.assign({}, o, { len: o.len * (0.88 + 0.24 * r()), wid: o.wid * (0.9 + 0.2 * r()), a0: o.a0 + (r() - 0.5) * 0.12, hex: hexes[k % hexes.length] })); };
  const lettuce = (x, y, z, s) => { const G = [0x7fa03c, 0x8fb04a, 0x75963a], H1 = [0xa4be5e, 0x98b552];
    ring(x, y, z, 8, { len: 0.155 * s, wid: 0.062 * s, a0: 0.55, a1: -0.15, cup: 0.35, frill: 0.085, waves: 2.8 }, G);
    ring(x, y, z, 7, { len: 0.135 * s, wid: 0.056 * s, a0: 0.95, a1: 0.45, cup: 0.5, frill: 0.085, waves: 2.8 }, G);
    ring(x, y, z, 6, { len: 0.115 * s, wid: 0.048 * s, a0: 1.25, a1: 1.15, cup: 0.6, frill: 0.075, waves: 2.6 }, H1);
    ring(x, y, z, 5, { len: 0.095 * s, wid: 0.040 * s, a0: 1.40, a1: 1.9, cup: 0.7, frill: 0.06, waves: 2.2, r0: 0.004 }, H1); };
  const cabbage = (x, y, z, s) => { const G = [0x5f8168, 0x6b8c70, 0x587a62], H1 = [0x8fae84, 0x86a67e];
    ring(x, y, z, 7, { len: 0.215 * s, wid: 0.098 * s, a0: 0.55, a1: 0.0, cup: 0.35, frill: 0.03, waves: 2.5 }, G);
    ring(x, y, z, 6, { len: 0.195 * s, wid: 0.095 * s, a0: 0.85, a1: 0.95, cup: 0.55, frill: 0.028, waves: 2.5 }, G);
    ring(x, y, z, 6, { len: 0.205 * s, wid: 0.088 * s, a0: 0.55, a1: 2.75, cup: 0.75, frill: 0.012, waves: 2, r0: 0.022 * s, lift: 0.012 * s }, H1);   // the heart: leaves wrapped over one another
    const h = ico(0.066 * s, 3); h.scale(1, 0.95, 1); h.translate(x, y + 0.083 * s, z); addPlant(h, 0x9dba8c, (px, py) => 0.75 + 0.35 * clamp01((py - y) / (0.15 * s))); };
  // bean leaves on the canes keep the simple blade
  const leafGeo = (len, wid) => { const U = 2, V = 4, pos = [], idx = []; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const v = j / V, u = i / U * 2 - 1, w = wid * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.12 + 0.86 * v)), 0.6), a = -0.75 * v * v, q = Math.max(0.05, 0.35 + a * 0.8); pos.push(u * w, len * v * Math.sin(q) + 0.35 * w * u * u, len * v * Math.cos(q)); }
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + 1, c = a + U + 1, d = c + 1; idx.push(a, c, b, b, c, d, a, b, c, b, d, c); }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.setIndex(idx); const g = f.toNonIndexed(); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const q = new THREE.Vector3(n.getX(i) * 0.6, Math.abs(n.getY(i)) + 0.35, n.getZ(i) * 0.6).normalize(); n.setXYZ(i, q.x, q.y, q.z); } return g; };
  const seedling = (x, y, z, s, yaw) => {   // stem and two seed leaves
    const st = new THREE.CylinderGeometry(0.0025 * s, 0.003 * s, 0.05 * s, 4); st.translate(x, y + 0.025 * s, z); addPlant(st, 0x8aa05a);
    for (const sd of [-1, 1]) { const l = ico(0.014 * s, 0); l.scale(1.5, 0.35, 0.9); l.translate(sd * 0.018 * s, 0, 0); l.rotateZ(sd * 0.25); l.rotateY(yaw); l.translate(x, y + 0.052 * s, z); addPlant(l, 0x7fa346); }
  };
  for (const b of layout.beds) for (const [kind, u, v, s] of b.plants || []) {
    const c = Math.cos(b.yaw), sn = Math.sin(b.yaw), x = b.cx + u * c + v * sn, z = b.cz - u * sn + v * c, y = b.Hh - 0.03;
    if (kind === 'l') lettuce(x, y, z, s); else if (kind === 'c') cabbage(x, y, z, s); else if (kind === 's') seedling(x, y, z, s, r() * 3);
  }
  for (const [x, y, z, s, yaw] of layout.seedlings) seedling(x, y, z, s, yaw);
  // bean canes (a wigwam), left of the seat, well away from the butterfly's line
  { const [bx, bz] = layout.canes; for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2, g = new THREE.CylinderGeometry(0.008, 0.012, 2.1, 5); g.translate(0, 1.05, 0); g.rotateX(0.2); g.rotateY(a); g.translate(bx + Math.sin(a) * 0.42, 0, bz + Math.cos(a) * 0.42);
    addPlant(g, 0x9a8458);
    // a bean plant winds up the cane: heart-shaped leaves on short stalks, larger below
    for (let j = 0; j < 20; j++) { const t = 0.06 + j * 0.045, R = 0.42 * (1 - t * 0.9), px = bx + Math.sin(a) * R, pz = bz + Math.cos(a) * R, w = j * 1.9 + k, sz = 0.13 - 0.05 * t + 0.02 * r();
      const lv = leafGeo(sz, sz * 0.52); lv.rotateX(0.55 + 0.4 * r()); lv.rotateY(w); lv.translate(px + Math.sin(w) * 0.03, 2.1 * t * 0.98, pz + Math.cos(w) * 0.03); addPlant(lv, j % 3 ? 0x5f8438 : 0x759a48, (qx, qy) => 0.85 + 0.3 * clamp01((qy - 2.1 * t + 0.05) / 0.1)); }
  } }
  // kneeling pad (a worn foam pad) under the gardener's knees
  { const kp = layout.pad, g = new THREE.BoxGeometry(kp.w, kp.t, kp.d, 4, 1, 3); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const e = Math.max(Math.abs(x) / (kp.w / 2), Math.abs(z) / (kp.d / 2)); if (p.getY(i) > 0) p.setY(i, p.getY(i) - 0.004 * smooth((e - 0.75) / 0.25)); }
    g.rotateY(kp.yaw); g.translate(kp.x, kp.t / 2, kp.z); addPlant(g, 0x4e5a48); }
  // the string reel wound on the left stake
  { const s = layout.stakes[0], g = new THREE.CylinderGeometry(0.022, 0.022, 0.05, 10); g.translate(s.x, s.y + s.h - s.depth - 0.07, s.z); addPlant(g, 0xd8cfb6); }
  {
    const m = new THREE.Mesh(mergeAll(plants), stdMat({ vertexColors: true, roughness: 0.85 })); m.castShadow = !LOW; m.receiveShadow = true; group.add(m); out.plants = m;
    // the vegetables' leaves: pale midrib and side veins, blistered between them, light shining through from behind
    const mat = stdMat({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }); mat.defines = { USE_UV: '' }; mat.customProgramCacheKey = () => 'vegleaf';
    mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float lu = abs( vUv.x * 2.0 - 1.0 ), lv = vUv.y, aa = clamp( 1.4 - 9.0 * max( fwidth( vUv.x ), fwidth( vUv.y ) ), 0.0, 1.0 );
        float rib = 1.0 - smoothstep( 0.02, 0.11 * ( 1.15 - lv ) + 0.02, lu ), sv = abs( fract( ( lv - 0.42 * lu ) * 6.0 ) - 0.5 ) * 2.0, vein = smoothstep( 0.80, 0.97, sv ) * ( 1.0 - 0.6 * lu ) * smoothstep( 0.02, 0.12, lu );
        float net = sin( lu * 46.0 + sin( lv * 31.0 ) * 1.6 ) * sin( lv * 58.0 + sin( lu * 23.0 ) * 1.4 );
        diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.25 + vec3( 0.07, 0.08, 0.045 ), aa * max( rib, 0.45 * vein ) ) * ( 1.0 + 0.10 * aa * net );`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 0.9, 1.0, 0.45 ) * directionalLights[ 0 ].color * 0.10 * max( 0.0, - dot( normal, directionalLights[ 0 ].direction ) );
        #endif`); };
    const lm = new THREE.Mesh(mergeAll(veg.map(g => g.toNonIndexed())), mat); lm.castShadow = false;   // the plants' own shading carries their depth
    lm.receiveShadow = true; group.add(lm); out.leaves = lm;
  }

  /* ---------- Low dry-stone wall along the front of the terrace (one mesh) ---------- */
  {
    // Rounded, slightly uneven stones laid in courses, with flat cap stones; a dark core closes the joints.
    const stones = [], rs = mulberry32(5), X0 = -16, X1 = 16, tints = [0xb9b2a0, 0xaaa492, 0xc6bca4, 0x9f9a8c, 0xb0a38a];
    const stone = (w, h, d, xc, yc, zc, rot) => {
      const g = new THREE.BoxGeometry(2, 2, 2, 2, 2, 1), p = g.attributes.position, n = g.attributes.normal, rad = Math.min(w, h, d) * (0.20 + 0.10 * rs()), hs = [w / 2, h / 2, d / 2], sk = (rs() - 0.5) * 0.22, tp = (rs() - 0.5) * 0.14, s1 = rs() * 50, q = new THREE.Vector3(), c = new THREE.Vector3(), col = [], T1 = new THREE.Color(tints[Math.floor(rs() * tints.length)]).multiplyScalar(0.80 + rs() * 0.34);
      for (let i = 0; i < p.count; i++) { q.set(p.getX(i) * hs[0], p.getY(i) * hs[1], p.getZ(i) * hs[2]); c.set(Math.max(-hs[0] + rad, Math.min(hs[0] - rad, q.x)), Math.max(-hs[1] + rad, Math.min(hs[1] - rad, q.y)), Math.max(-hs[2] + rad, Math.min(hs[2] - rad, q.z)));
        const e = q.clone().sub(c), out = e.lengthSq() > 1e-9 ? e.normalize() : new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i)); q.copy(c).addScaledVector(out, rad * (0.85 + 0.35 * nB(q.x * 9 + s1, q.y * 9 + q.z * 7 + s1, 4096)));
        q.x += q.y * sk; q.y *= 1 + tp * q.x / hs[0]; n.setXYZ(i, out.x, out.y, out.z); p.setXYZ(i, q.x, q.y, q.z);
        const k = 0.60 + 0.40 * clamp01(0.5 + q.y / h * 1.1), sh = 0.92 + 0.16 * nB(q.x * 5 + s1, q.y * 7 - s1, 4096); col.push(T1.r * k * sh, T1.g * k * sh, T1.b * k * sh); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.rotateZ((rs() - 0.5) * rot); g.rotateY((rs() - 0.5) * rot * 1.2); g.translate(xc, yc, zc); const o = g.toNonIndexed(); o.deleteAttribute('uv'); stones.push(o);
    };
    let y0 = -0.04; for (const ch of [0.17, 0.15, 0.14]) { let x = X0 - rs() * 0.3; while (x < X1) { const w = ch * (1.3 + rs() * 1.5), h = ch * (1.02 + rs() * 0.10); stone(w, h, 0.30 + rs() * 0.08, x + w / 2, y0 + ch / 2, WALL_Z + (rs() - 0.5) * 0.04, 0.07); x += w * 0.985; } y0 += ch * 0.985; }
    { let x = X0; while (x < X1) { const w = 0.34 + rs() * 0.30; stone(w, 0.075 + rs() * 0.03, 0.42 + rs() * 0.06, x + w / 2, y0 + 0.04, WALL_Z + (rs() - 0.5) * 0.03, 0.05); x += w * 0.99; } }
    { const g = new THREE.BoxGeometry(X1 - X0, y0 + 0.02, 0.22); g.translate((X0 + X1) / 2, (y0 + 0.02) / 2 - 0.02, WALL_Z); stones.push(paint(g.toNonIndexed(), 0x4a463c, () => 0.5)); }
    // footing below the terrace edge, so the wall reads as a retaining wall from the valley side
    for (let x = X0; x < X1; x += 0.5) { const g = new THREE.BoxGeometry(0.52, 0.6, 0.34); g.translate(x + 0.25, -0.34, WALL_Z - 0.05); stones.push(paint(g.toNonIndexed(), 0x9b978a, () => 0.75)); }
    const m = new THREE.Mesh(mergeAll(stones), ctx.rockHook(stdMat({ vertexColors: true, roughness: 0.92 }), { scale: 1.7, gain: 2.75 })); m.castShadow = !LOW; m.receiveShadow = true; group.add(m); out.wall = m;
  }

  /* ---------- Trees: fruit trees on the terrace (two hold the bird calls), a few far trees down the slope ---------- */
  {
    const S = LOW ? 0.6 : 1;
    vegetation(group, ({ tree }) => {
      tree(-7.0, 1.0, 0.95, 11, Math.round(380 * S), false, 'round');     // bird call, left
      tree(8.0, -6.0, 0.95, 23, Math.round(380 * S), false, 'round');     // bird call, front right
      tree(-9.6, -6.4, 0.75, 37, Math.round(300 * S), false, 'round');
      tree(10.8, 0.5, 0.75, 41, Math.round(300 * S), false, 'round');
      tree(-4.5, 8.5, 0.8, 53, Math.round(300 * S), false, 'round');
      tree(4.0, 9.5, 1.05, 59, Math.round(300 * S), false, 'oak');
      // a loose hedge of shrubs around the back and sides of the terrace (behind the wall's ends)
      const rh = mulberry32(7);
      for (let i = 0; i < (LOW ? 9 : 16); i++) {
        const t = i / ((LOW ? 9 : 16) - 1), a = -2.2 + 4.4 * t, R = 13.5 + rh() * 1.5, x = Math.sin(a) * R, z = -Math.cos(a) * R * 0.75 + 1.5;
        if (z < -6) continue;
        tree(x, z, 0.5 + rh() * 0.18, 300 + i, LOW ? 70 : 110, false, 'round');
      }
      const rf = mulberry32(99);
      for (let i = 0; i < (LOW ? 8 : 16); i++) {
        const a = -1.2 + rf() * 2.4, d = 45 + rf() * 120, x = Math.sin(a) * d, z = -Math.cos(a) * d - 12;
        if (Math.abs(a) < 0.25 && d < 70) continue;
        tree(x, z, 1.2 + rf() * 0.6, 200 + i, 60, true, rf() < 0.5 ? 'round' : 'oak', H(x, z));
      }
    });
  }
  return out;
}
