// Letting Go (river) theme: the place. A clear, wide, mountain river comes in from the right (upstream),
// bends in front of a flat mossy boulder on the near bank where the participant sits, and runs away up the valley. Conifers on both banks,
// a meadow and a forested valley side beyond, distant ridges in haze. Contract with the core page: themes/README.md.
// Everything static is built once; only the water shader animates (with ctx.U.time), and the water foam around the
// actor's legs and held object is driven by the caller through setSources().
import * as THREE from '../../vendor/three.module.js';
const V3 = THREE.Vector3;
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const clamp01 = x => Math.min(1, Math.max(0, x));
const sig = u => 1 / (1 + Math.exp(-u));
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
const lerp = (a, b, t) => a + (b - a) * t;
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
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

/* ---------- River layout (pure functions, shared with the choreography) ---------- */
export const WL = -0.45;                       // water surface height
// centre line z = zc(x): comes in from the far right (upstream), bends about 7.5 m in front of the seat, passes across the view
// and opens into a wide, sheltered pool on the left before it leaves up the valley. The current eases soon after the boulder (0.19), so that he
// floats 8 to 11 m away and can be seen at ease; before, he ended 14 m away, a thin line on the water. Whoever travels with the
// water stays close enough to be seen, and the participant can stay put.
export const zc = x => -1.3 + 0.3 * x - 1.2 * Math.sqrt(x * x + 25);
const zcd = x => (zc(x + 0.01) - zc(x - 0.01)) / 0.02;
export const halfW = x => 3.25 + 0.35 * Math.sin(x * 0.11 + 1.3) * smooth((Math.abs(x) - 3) / 6) + 0.6 * smooth((Math.abs(x) - 25) / 40)
  + 2.4 * smooth((-x - 0.5) / 5) * (1 - smooth((-x - 10) / 8));   // the pool
// signed distance across the river (positive towards the near bank, +z side) and the flow direction (unit, xz)
export const across = (x, z) => (z - zc(x)) / Math.sqrt(1 + zcd(x) ** 2);
export const flowDir = (x, out) => { const d = zcd(x), l = Math.sqrt(1 + d * d); return out.set(-1 / l, 0, -d / l); };
// Speed of the surface water (m/s) by place, s metres downstream of the actor: quick where the river is narrow, at the boulder,
// and slow in the wide pool. It depends on the place only, never on time: nothing about the river changes when he lets go.
const V_FAST = 0.95, V_POOL = 0.08, V_REF = 0.5;
export const flowSpeed = s => V_POOL + (V_FAST - V_POOL) * (1 - smooth((s + 0.5) / 6));
// travel time of the water from the actor to s, and back (table; beyond it the speed is constant)
const TT0 = -40, TTD = 0.1, TT = (() => { const n = 900, a = new Float64Array(n); for (let i = 1; i < n; i++) a[i] = a[i - 1] + TTD / flowSpeed(TT0 + (i - 0.5) * TTD); const z = a[Math.round(-TT0 / TTD)]; for (let i = 0; i < n; i++) a[i] -= z; return a; })();
export const flowTime = s => { const x = (s - TT0) / TTD; if (x <= 0) return TT[0] + (s - TT0) / flowSpeed(TT0); const n = TT.length - 1; if (x >= n) return TT[n] + (s - TT0 - n * TTD) / V_POOL; const i = Math.floor(x); return TT[i] + (TT[i + 1] - TT[i]) * (x - i); };
export const sAfter = t => { if (t <= 0) return 0; let lo = Math.round(-TT0 / TTD), hi = TT.length - 1; if (t >= TT[hi]) return TT0 + hi * TTD + (t - TT[hi]) * V_POOL; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TT[m] <= t) lo = m; else hi = m; } return TT0 + (lo + (t - TT[lo]) / (TT[hi] - TT[lo])) * TTD; };
// The actor's stance: a little on the near side of the middle, about 7.5 m from the seat; the bed there is a flat gravel pad.
const ACT_X = 2.3, ACT_A = 0.45;
export const ACTOR = { x: ACT_X, z: zc(ACT_X) + ACT_A * Math.sqrt(1 + zcd(ACT_X) ** 2), depth: 1.05 };
// The streamline through the actor: [x, z] and flow direction at arc length s (m, downstream +), by small steps.
const PATH_DS = 0.1, PATH = (() => { const L = [], d = new V3(); let x = ACTOR.x, z = ACTOR.z;
  for (let i = 0; i <= 420; i++) { flowDir(x, d); L.push([x, z, d.x, d.z]); x += d.x * PATH_DS; const a = ACT_A; z = zc(x) + a * Math.sqrt(1 + zcd(x) ** 2); }
  let s = 0; L[0].push(0); for (let i = 1; i < L.length; i++) { s += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); L[i].push(s); } return L; })();
export function pathAt(s, out) {
  let lo = 0, hi = PATH.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (PATH[m][4] <= s) lo = m; else hi = m; }
  const A = PATH[lo], B = PATH[hi], t = clamp01((s - A[4]) / (B[4] - A[4]));
  out.x = lerp(A[0], B[0], t); out.z = lerp(A[1], B[1], t); const dx = lerp(A[2], B[2], t), dz = lerp(A[3], B[3], t), l = Math.hypot(dx, dz); out.dx = dx / l; out.dz = dz / l; return out;
}
// The boulder: rooted in the bed just upstream of the actor. It never moves; it is part of the merged rocks.
// Its shape was modelled for a current heading (-1, -0.347); it is turned with the river, so that his hands meet the same stone.
const TURN = (() => { const d = flowDir(ACTOR.x, new V3()); return Math.atan2(d.x, d.z) - Math.atan2(-1, -0.347); })();
export const BOULDER = (() => { const d = flowDir(ACTOR.x, new V3()); return { x: ACTOR.x - d.x * 1.44 - 0.12 * Math.sin(TURN), z: ACTOR.z - d.z * 1.44 - 0.12 * Math.cos(TURN), sx: 1.0, sy: 1.35, sz: 0.9, top: 0.36, rot: 0.5 + TURN }; })();
export const BED_AT_ACTOR = WL - ACTOR.depth;

export function buildPlace(ctx, group) {
  const { stdMat, T, Q, M } = ctx, { mulberry32, fbm, nA, nB, nC, swayHook, KEEP_NORMAL, canvasToTex } = ctx.helpers;
  const LEAF = Q.leaves || 1, LOW = LEAF < 0.9;
  const stats = { notes: [] };

  /* ---------- Terrain ---------- */
  function bedDepth(x, z, e) {        // e = |across| - halfW (< 0 inside the channel)
    let dpt = 1.08 * smooth(-e / 2.3) + 0.06 * (fbm(nB, x * 0.35 + 3, z * 0.35 + 1, 4096, 2) - 0.5) * smooth(-e / 0.8);
    const da = Math.hypot(x - ACTOR.x, z - ACTOR.z);   // a flat gravel pad where the actor stands
    if (da < 1.9) dpt = lerp(ACTOR.depth, dpt, smooth((da - 0.9) / 1.0));
    return dpt;
  }
  function base(x, z) {               // the valley floor and sides, before the channel is cut
    const a = across(x, z), r = Math.hypot(x, z);
    let y = 0;
    if (a > 0) y += 0.05 * softplus(a - 14, 0.6) + 0.002 * Math.max(0, a - 30) ** 2;              // behind the seat: rising forest
    else y += 0.05 * softplus(-a - 18, 0.5) + 0.00045 * Math.max(0, -a - 40) ** 2;                  // far side: meadow, then the slope
    y = Math.min(y, 62 + 40 * fbm(nA, x * 0.004, z * 0.004, 4096, 3));
    const wM = clamp01((r - 90) / 400);
    if (wM > 0) y += (fbm(nA, x * 0.0045 + 11.3, z * 0.0045 + 5.7, 4096, 4) - 0.5) * 60 * wM;
    const wm = clamp01((r - 6) / 30);
    if (wm > 0) y += (fbm(nB, x * 0.04 + 3.1, z * 0.04 + 8.2, 4096, 3) - 0.5) * 1.6 * wm;
    const wu = clamp01((r - 1.4) / 2.0);
    if (wu > 0 && r < 140) y += (fbm(nC, x * 0.25 + 1.7, z * 0.25 + 9.1, 4096, 2) - 0.5) * 0.22 * wu;
    return y;
  }
  function softplus(u, k) { const a = u * k; return a > 30 ? u : Math.log1p(Math.exp(a)) / k; }
  function H(x, z) {
    const a = across(x, z), e = Math.abs(a) - halfW(x), b = base(x, z);
    if (e < 0) return WL + 0.05 - bedDepth(x, z, e);
    // banks: the near bank rises quickly to the seat level, the far one is a low gravel beach first
    const bank = a > 0 ? WL + 0.05 + 0.3 * e + 0.025 * e * e : WL + 0.05 + 0.1 * e + 0.05 * Math.max(0, e - 3) ** 1.5;
    return Math.min(b, bank) + (a > 0 ? 0 : 0);
  }

  /* ---------- Textures ---------- */
  // water: a tiling ripple normal map (gentle, elongated across the flow) and a tiling foam mask
  const waterNrm = (() => {
    const s = 256, hgt = new Float32Array(s * s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const u = x / s, v = y / s;
      hgt[y * s + x] = fbm(nA, u * 6, v * 6, 6, 3) * 0.6 + fbm(nC, u * 16 + 3, v * 16 + 1, 16, 2) * 0.4;
    }
    const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'), img = g.createImageData(s, s), d = img.data;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const hx = hgt[y * s + (x + 1) % s] - hgt[y * s + (x + s - 1) % s], hy = hgt[((y + 1) % s) * s + x] - hgt[((y + s - 1) % s) * s + x];
      const nx = -hx * 9, ny = -hy * 9, l = Math.hypot(nx, ny, 1), i = (y * s + x) * 4;
      d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0); return canvasToTex(c, false);
  })();
  const foamTex = (() => {
    const s = 256, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'), img = g.createImageData(s, s), d = img.data;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const u = x / s, v = y / s, n = fbm(nB, u * 12, v * 12, 12, 3), m = nC(u * 32 + 5, v * 32, 32);
      const k = smooth((n - 0.44) / 0.2) * (0.6 + 0.4 * m), i = (y * s + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = k * 255; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0); return canvasToTex(c, false);
  })();

  /* ---------- Vegetation (spruces with drooping tiers and sprig cards, as in the alpine Letting Go place) ---------- */
  const trees = ctx.grove(22), darkSpots = [], treeSpots = [];
  function spruce(x, z, hgt, R, seed, kind = 'spruce', cardsOn = true) {   // photographed boughs, see realism/foliage.js
    darkSpots.push([x, z, R * 1.2, 0.35]); treeSpots.push([x, z, R]);
    trees.add(x, H(x, z) - 0.1, z, hgt, R * 1.12, seed, kind, cardsOn && Math.hypot(x, z) < 26 ? 0 : 1);
  }
  function farTree(x, z, s, r) { r(); trees.addFar(x, H(x, z) - 0.2, z, s * 5.4, mulberry32(Math.round(x * 31 + z * 977))); }
  const inRiver = (x, z, m = 0.6) => Math.abs(across(x, z)) < halfW(x) + m;
  const bfly = ctx.bflyCurve.getSpacedPoints(60);
  const nearBfly = (x, z, h, m = 1.8) => bfly.some(p => Math.hypot(p.x - x, p.z - z) < m && p.y - 0.6 < h);
  // the two trees that hold the bird calls: (-7, 3.8, 1) and (8, 3.8, -6) sit inside their crowns
  spruce(-7.55, 1.55, 9.5, 2.1, 301);
  spruce(8.9, -5.35, 10.5, 2.2, 302);
  const NEAR_TREES = [
    [-11.2, -0.8, 8.5, 1.9, 'spruce'], [-13.6, 4.5, 11, 2.3, 'spruce'], [-10.2, 9.2, 7.5, 1.8, 'larch'], [-17.5, -1.5, 10, 2.1, 'spruce'],
    [-19.5, 5.5, 12, 2.5, 'spruce'], [-22.5, 11, 10, 2.2, 'larch'], [-17, 17, 12, 2.4, 'spruce'], [-6.5, 15.5, 9, 2.0, 'spruce'],
    [1.5, 17.5, 10, 2.2, 'spruce'], [-11, 24, 13, 2.6, 'spruce'], [6.5, 23, 9, 2.0, 'larch'], [20.5, 20, 12, 2.4, 'spruce'],
    [12.6, -1.8, 8.5, 1.8, 'larch'], [16, 3, 11, 2.3, 'spruce'], [19.0, -4.0, 9.5, 2.1, 'spruce'], [21.5, 9, 10.5, 2.3, 'spruce'],
    [11.5, 6.5, 9, 2.0, 'spruce'], [-28, 2, 12, 2.5, 'spruce'], [28, 4, 11, 2.3, 'spruce'], [-3, 27, 12, 2.4, 'larch'],
    // far bank: a loose fringe with gaps, set back from the water
    [-13, -20, 11, 2.3, 'spruce'], [-17.5, -18.5, 12.5, 2.5, 'spruce'], [-9.5, -23, 9, 2.0, 'larch'], [-22, -22, 13, 2.6, 'spruce'],
    [7.5, -26, 12, 2.4, 'spruce'], [12, -24.5, 10, 2.2, 'spruce'], [3.5, -29, 13, 2.6, 'spruce'], [17, -31, 12, 2.5, 'larch'],
    [-4, -31, 13, 2.6, 'spruce'], [24, -21, 11, 2.3, 'spruce'], [-30, -16, 12, 2.5, 'spruce'], [30, -30, 12, 2.4, 'spruce'],
    // young trees on the far meadow, so the fringe is not a row of equal trees
    [-6.5, -15.5, 3.6, 0.95, 'spruce'], [-1.5, -17, 2.8, 0.8, 'spruce'], [5.5, -17.5, 4.4, 1.1, 'larch'], [10.5, -16.5, 3.2, 0.85, 'spruce'], [-15.5, -14.5, 5, 1.2, 'spruce'], [16, -18.5, 5.5, 1.3, 'spruce'], [1.8, -21, 6.5, 1.5, 'spruce'],
  ];
  NEAR_TREES.forEach((t, i) => { if (!inRiver(t[0], t[1], 1.5) && !nearBfly(t[0], t[1], 20, t[3] + 0.8)) spruce(t[0], t[1], t[2], t[3], 400 + i * 7, t[4], LEAF > 0.8 || i % 2 === 0); });
  {
    const r = mulberry32(808); let n = 0;
    for (let k = 0; k < 2000 && n < Math.round(46 * LEAF); k++) {
      const x = (r() - 0.5) * 130, z = -70 + r() * 140, rr = Math.hypot(x, z);
      if (rr < 26 || inRiver(x, z, 4)) continue;
      if (z < -10 && z > -40 && Math.abs(x) < 14) continue;   // keep the view across the river open in the middle
      const dens = fbm(nB, x * 0.04 + 5, z * 0.04 + 2, 4096, 3); if (dens < 0.47) continue;
      const h = 9 + r() * 7; spruce(x, z, h, h * 0.21, 900 + k, r() < 0.2 ? 'larch' : 'spruce', false); n++;
    }
    const rf = mulberry32(909); let m = 0;
    for (let k = 0; k < 12000 && m < Math.round(700 * LEAF * LEAF); k++) {
      const a = (rf() - 0.5) * Math.PI * 2, d = 60 + Math.pow(rf(), 1.2) * 520, x = Math.sin(a) * d, z = -Math.cos(a) * d;
      if (inRiver(x, z, 8)) continue;
      const y = H(x, z); if (y > 230) continue;
      const dens = fbm(nB, x * 0.012, z * 0.012, 4096, 3); if (dens < 0.46 + 0.06 * rf()) continue;
      farTree(x, z, 1.7 + rf() * 1.5 + d * 0.004, rf); m++;
    }
  }

  /* ---------- Rocks: the seat boulder, boulders in and along the river ---------- */
  const rockList = [];
  // Refraction, cheaply: what is under the surface looks shallower than it is (so a leg or a stone breaks at the waterline) and
  // wavers a little with the ripples. Applied to everything that stands in the water, on the picture only, not on the poses.
  const refract = m => {
    if (m.userData.refract) return m; m.userData.refract = true; const prev = m.onBeforeCompile, pk = m.customProgramCacheKey();
    m.onBeforeCompile = (sh, rr) => { prev.call(m, sh, rr); sh.uniforms.uRefT = ctx.U.time;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uRefT;').replace('#include <project_vertex>', `vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        mvPosition = modelMatrix * mvPosition; { float uw = ${WL.toFixed(3)} - mvPosition.y; if ( uw > 0.0 ) { mvPosition.y += uw * 0.25;
          mvPosition.xz += min( uw, 0.6 ) * 0.05 * vec2( sin( mvPosition.x * 7.0 + mvPosition.y * 6.0 - uRefT * 2.3 ), sin( mvPosition.z * 8.0 + mvPosition.y * 5.0 + uRefT * 1.9 ) ); } }
        mvPosition = viewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`); };
    m.customProgramCacheKey = () => pk + 'refr'; return m;
  };
  const rockMat = ctx.rockHook(stdMat({ roughness: 0.9, vertexColors: true }));
  {   // stone under the surface loses its contrast with depth, as it does in moving water
    const prev = rockMat.onBeforeCompile, pk = rockMat.customProgramCacheKey ? rockMat.customProgramCacheKey() : '';
    rockMat.onBeforeCompile = (sh, rr) => { prev.call(rockMat, sh, rr);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRkY;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRkY = position.y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRkY;').replace('#include <dithering_fragment>', `#include <dithering_fragment>\n gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 0.2, 0.33, 0.31 ), step( vRkY, ${WL.toFixed(3)} ) * ( 1.0 - exp( ( vRkY - ${WL.toFixed(3)} ) * 5.0 ) ) * 0.84 );`); };
    rockMat.customProgramCacheKey = () => pk + 'rk-river';
  }
  refract(rockMat);
  function rockGeo(o) {
    const r = mulberry32(o.seed), g = new THREE.IcosahedronGeometry(1, o.detail);
    const cuts = []; for (let k = 0; k < 6; k++) { const n = new V3(r() - 0.5, (r() - 0.3) * 1.2, r() - 0.5).normalize(); cuts.push([n, 0.62 + r() * 0.3]); }
    cuts.push([new V3(0, -1, 0), 0.45]);
    if (o.flatTop != null) cuts.push([new V3(0, 1, 0), o.flatTop]);
    const p = g.attributes.position, v = new V3(), ox = r() * 50, oz = r() * 50;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const nn = (nA(v.x * 1.7 + ox, v.y * 1.7 + oz, 4096) + nB(v.y * 1.7 + oz, v.z * 1.7 + ox, 4096) + nC(v.z * 1.7 + ox, v.x * 1.7, 4096)) / 3;
      v.multiplyScalar(0.82 + 0.4 * nn);
      if (o.boulder) {   // broken shoulders and a slanting, rounded crest instead of an egg
        const lump = nA(v.x * 1.1 + 3.3, v.z * 1.1 + 8.1, 4096) - 0.5, fine = fbm(nC, v.x * 5 + v.y * 3 + 2, v.z * 5 - v.y * 2 + 7, 4096, 3) - 0.5;
        v.multiplyScalar(1 + 0.34 * lump + 0.07 * fine); v.y += 0.12 * v.x * smooth(v.y + 0.3);
      }
      for (const [n, c] of cuts) { const dd = v.dot(n) - c; if (dd > 0) v.addScaledVector(n, -dd); }
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.scale(o.sx, o.sy, o.sz); g.rotateY(o.rot);
    const gy = (o.y != null ? o.y : H(o.x, o.z)) - o.sink; g.translate(o.x, gy, o.z);
    g.computeVertexNormals();
    const n = g.attributes.normal, uv = g.attributes.uv, col = [], tint = 0.85 + 0.3 * r(), warm = r();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i);
      uv.setXY(i, (x * 0.8 + z * 0.6) * 0.45, (y + (z * 0.8 - x * 0.6) * 0.3) * 0.45);
      const lich = fbm(nC, x * 2.2 + o.seed, z * 2.2 + y * 2, 4096, 3);
      let moss = smooth((ny - 0.5) / 0.3) * smooth((lich - 0.38) / 0.2) * (o.moss != null ? o.moss : 1);
      const hRel = clamp01((y - gy) / (o.sy * 0.9)), ao = 0.55 + 0.45 * smooth(hRel * 1.6);
      let c = [0.6 * tint + 0.06 * warm, 0.59 * tint + 0.03 * warm, 0.57 * tint];
      if (lich > 0.62) c = mixc(c, [0.72, 0.7, 0.52], (lich - 0.62) * 2);
      const wet = y < WL + 0.12 ? smooth((WL + 0.12 - y) / 0.12) : 0;       // wet, darker stone at and under the waterline
      if (wet > 0) { moss *= 1 - wet; c = mixc(c, [c[0] * 0.55, c[1] * 0.56, c[2] * 0.55], wet); }
      if (y < WL - 0.02) c = mixc(c, [0.42, 0.4, 0.3], 0.35);              // a faint algae film below the surface
      c = mixc(c, [0.2, 0.29, 0.11], moss * 0.85);
      if (y < WL) c = mixc(c, [0.1, 0.19, 0.175], 1 - Math.exp(-(WL - y) * 2.6));   // the water takes the light with depth
      col.push(c[0] * ao, c[1] * ao, c[2] * ao);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }
  // the participant's seat: a broad, flat-topped, mossy boulder (top about 0.43 m), the head at (0, 1.2, 0)
  rockList.push({ x: 0.02, z: 0.08, y: 0, sx: 0.95, sy: 0.8, sz: 0.78, rot: 0.25, sink: 0.36, seed: 41, detail: 3, flatTop: 0.98, moss: 1.3 });
  rockList.push({ x: -1.35, z: 0.5, sx: 0.5, sy: 0.38, sz: 0.45, rot: 1.2, sink: 0.12, seed: 42, detail: 2 });
  rockList.push({ x: 1.25, z: 0.9, sx: 0.42, sy: 0.3, sz: 0.4, rot: 2.2, sink: 0.1, seed: 43, detail: 2 });
  // boulders in the stream (their wakes are drawn by the water shader); none on the actor's pad or under the butterfly
  const STREAM_ROCKS = [[-3.2, -0.72, 0.85, 51], [6.2, -0.4, 0.95, 52], [-6.2, 0.86, 0.7, 53], [9.5, 0.6, 0.6, 54], [-0.6, -0.8, 0.6, 55], [13, -0.2, 1.0, 56], [-8.4, -0.7, 0.8, 57]];
  const staticSrc = [];
  const boulderGeo = { x: BOULDER.x, z: BOULDER.z, y: WL + BOULDER.top - BOULDER.sy * 0.66, sx: BOULDER.sx, sy: BOULDER.sy, sz: BOULDER.sz, rot: BOULDER.rot, sink: 0, seed: 71, detail: 8, moss: 0.7, flatTop: 0.66, boulder: true };
  rockList.push(boulderGeo); staticSrc.push([BOULDER.x, BOULDER.z, 0.72, 1]);
  for (const [x, aOff, s, seed] of STREAM_ROCKS) {
    const z = zc(x) + aOff * halfW(x);
    if (Math.hypot(x - ACTOR.x, z - ACTOR.z) < 2.6) continue;
    const y = H(x, z);
    rockList.push({ x, z, y, sx: s * 1.2, sy: s * 0.95, sz: s, rot: seed, sink: s * 0.25, seed, detail: 2 });
    const top = y - s * 0.25 + s * 0.95 * 0.9;
    if (top > WL - 0.35) staticSrc.push([x, z, s * 0.95, top > WL + 0.05 ? 1 : top > WL - 0.1 ? 0.55 : 0.3]);   // submerged ones make a gentle boil
  }
  // larger stones along both banks, at and above the waterline
  {
    const r = mulberry32(515); let n = 0;
    for (let k = 0; k < 3000 && n < (LOW ? 34 : 52); k++) {
      const x = (r() - 0.5) * 70, side = r() < 0.55 ? 1 : -1, off = halfW(x) + (r() - 0.35) * 1.6, z = zc(x) + side * off * Math.sqrt(1 + zcd(x) ** 2);
      const s = 0.18 + Math.pow(r(), 2.4) * 0.8;
      if (Math.hypot(x, z) < 2.2 + s || nearBfly(x, z, H(x, z) + s * 1.4, 1.2)) continue;
      if (side > 0 && Math.abs(Math.atan2(x, -z)) < 0.5 && s > 0.45) continue;   // nothing large between the seat and the actor
      if (Math.hypot(x - ACTOR.x, z - ACTOR.z) < 2.2) continue;
      rockList.push({ x, z, sx: s * (0.9 + r() * 0.4), sy: s * (0.7 + r() * 0.4), sz: s * (0.8 + r() * 0.4), rot: r() * 6.28, sink: s * 0.28, seed: 600 + k, detail: 2, moss: side > 0 ? 0.45 : 0.25 }); n++;
    }
  }
  {   // low mossy stones in the turf of the near bank, between the seat and the water (too low to hide anything)
    const r = mulberry32(545); let n = 0;
    for (let k = 0; k < 400 && n < (LOW ? 10 : 18); k++) {
      const x = (r() - 0.5) * 12, z = -0.6 - r() * 3.4, s = 0.1 + Math.pow(r(), 1.8) * 0.2;
      if (Math.hypot(x, z) < 2.4 || across(x, z) - halfW(x) < 0.5 || nearBfly(x, z, 1.0, 0.9)) continue;
      rockList.push({ x, z, sx: s * (1.0 + r() * 0.3), sy: s * (0.8 + r() * 0.3), sz: s * (0.9 + r() * 0.3), rot: r() * 6.28, sink: s * 0.35, seed: 2000 + k, detail: 2, moss: 0.5 }); n++;
    }
  }
  for (const o of rockList) darkSpots.push([o.x, o.z, Math.max(o.sx, o.sz) * 1.25, 0.3]);

  /* ---------- Ground ---------- */
  const R_NEAR = 70, AN = LOW ? 160 : 240, AF = AN / 2, R_FAR = 1500;
  const COL = {
    meadow: [0.12, 0.19, 0.055], dry: [0.2, 0.2, 0.08], lush: [0.08, 0.16, 0.045], rock: [0.2, 0.19, 0.17],
    forest: [0.025, 0.05, 0.022], snow: [0.72, 0.75, 0.8], gravel: [0.22, 0.205, 0.165], wetGravel: [0.12, 0.11, 0.085], bed: [0.13, 0.12, 0.085], bedDeep: [0.075, 0.08, 0.06],
  };
  function groundColour(x, y, z, ny, r) {
    const n1 = fbm(nA, x * 0.05 + 3, z * 0.05 + 9, 4096, 3), n2 = fbm(nC, x * 0.13 + 1, z * 0.13 + 4, 4096, 2), n3 = fbm(nB, x * 0.012, z * 0.012, 4096, 3);
    let c = mixc(COL.meadow, COL.dry, smooth((n1 - 0.45) / 0.25) * 0.7);
    c = mixc(c, COL.lush, smooth((n2 - 0.55) / 0.2) * 0.6);
    c = mixc(c, n1 > 0.5 ? COL.rock : COL.gravel, smooth((0.84 - ny) / 0.2) * 0.7);
    if (r > 35) {
      const forest = (0.25 + 0.75 * smooth((n3 - 0.34) / 0.12)) * smooth((ny - 0.45) / 0.15) * clamp01((260 - y) / 100) * smooth((r - 45) / 40);
      c = mixc(c, COL.forest, forest * clamp01((r - 35) / 40));
      const snow = smooth((y - 300 - 80 * (n3 - 0.5)) / 50) * smooth((ny - 0.55) / 0.2);
      c = mixc(c, COL.snow, snow);
      c = mixc(c, [c[0] * 0.82, c[1] * 0.95, c[2] * 1.25], smooth((r - 60) / 200) * 0.5);
    }
    // river: gravel bed under the water, a wet band at the waterline, a dry gravel beach on the far side
    const a = across(x, z), e = Math.abs(a) - halfW(x);
    if (r < 400) {
      const gN = fbm(nB, x * 0.6 + 2, z * 0.6 + 7, 4096, 2);
      const gravel = mixc(COL.gravel, [0.27, 0.25, 0.2], gN);
      if (y < WL + 0.02) c = mixc(mixc(mixc(COL.bed, COL.bedDeep, smooth((WL - y) / 0.7)), [0.2, 0.18, 0.13], (gN - 0.4) * 0.8), [0.05, 0.1, 0.095], 1 - Math.exp(-Math.max(0, WL - y) * 2.6));
      else {
        const beach = a < 0 ? 1 - smooth((e - 2.5) / 2.5) : 1 - smooth((e - 0.4) / 0.9);
        c = mixc(c, gravel, beach * 0.9);
        const wet = 1 - smooth((y - WL) / 0.12);
        c = mixc(c, COL.wetGravel, wet * 0.85);
      }
    }
    // around the seat: moss and short grass
    if (r < 4) c = mixc(c, [0.1, 0.16, 0.05], (1 - smooth((r - 1.2) / 2.5)) * 0.5);
    let ao = 1;
    for (const [sx, sz, sr, s] of darkSpots) { const dd = Math.hypot(x - sx, z - sz); if (dd < sr) ao *= 1 - s * (1 - smooth(dd / sr)); }
    return [c[0] * ao, c[1] * ao, c[2] * ao];
  }
  const nearRadii = [0]; { let r = 0; while (r < R_NEAR) { r += (0.16 + 0.022 * r) * (LOW ? 1.4 : 1); nearRadii.push(Math.min(r, R_NEAR)); } }
  const farRadii = [R_NEAR]; { let r = R_NEAR; while (r < R_FAR) { r += 1.5 + 0.035 * r; farRadii.push(Math.min(r, R_FAR)); } }
  function ring(radii, A, stitchOuter) {
    const NR = radii.length, pos = new Float32Array(NR * A * 3), idx = [];
    for (let k = 0; k < NR; k++) for (let j = 0; j < A; j++) {
      const a = j / A * Math.PI * 2, r = radii[k], x = Math.sin(a) * r, z = -Math.cos(a) * r, o = (k * A + j) * 3;
      pos[o] = x; pos[o + 2] = z; pos[o + 1] = H(x, z);
    }
    if (stitchOuter) { const k = NR - 1; for (let j = 1; j < A; j += 2) { const o = (k * A + j) * 3, a = (k * A + j - 1) * 3, b = (k * A + (j + 1) % A) * 3; for (let c = 0; c < 3; c++) pos[o + c] = (pos[a + c] + pos[b + c]) / 2; } }
    for (let k = 0; k < NR - 1; k++) for (let j = 0; j < A; j++) { const a = k * A + j, b = k * A + (j + 1) % A, c = a + A, d = b + A; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  function colourGround(g, withUv) {
    const p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3), uv = withUv ? new Float32Array(p.count * 2) : null;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = groundColour(x, y, z, n.getY(i), Math.hypot(x, z));
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      if (uv) { uv[i * 2] = x / 2.2; uv[i * 2 + 1] = z / 2.2; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  const groundMat = refract(ctx.terrainHook(stdMat({ vertexColors: true, roughness: 1 }), { forest: 1 }));
  {
    const g = ring(nearRadii, AN, true); colourGround(g, true);
    const m = new THREE.Mesh(g, groundMat); m.receiveShadow = true; group.add(m);
    const gf = ring(farRadii, AF, false); colourGround(gf, false);
    const mf = new THREE.Mesh(gf, groundMat); mf.receiveShadow = true; group.add(mf);
    stats.groundTris = (g.index.count + gf.index.count) / 3;
  }

  /* ---------- Merge vegetation and rocks ---------- */
  let rockMesh;
  {
    trees.finish(group);
    rockMesh = new THREE.Mesh(mergeAll(rockList.map(rockGeo)), rockMat); rockMesh.castShadow = rockMesh.receiveShadow = true; group.add(rockMesh);
  }
  // pebbles and cobbles: on the beaches and on the bed (seen through the clear water)
  {
    const r = mulberry32(616), n = Math.round(700 * LEAF), g = new THREE.IcosahedronGeometry(1, 0);
    const im = new THREE.InstancedMesh(g, refract(stdMat({ map: ctx.A.rock, roughness: 0.85 })), n), o = new THREE.Object3D(), c = new THREE.Color();
    let k = 0;
    for (let t = 0; t < 20000 && k < n; t++) {
      const x = (r() - 0.5) * 44, a = (r() * 2 - 1) * (halfW(x) + 3.2), z = zc(x) + a * Math.sqrt(1 + zcd(x) ** 2);
      if (Math.hypot(x, z) < 2.6) continue;
      const e = Math.abs(a) - halfW(x); if (a > 0 && e > 1.2) continue;
      const s = 0.035 + Math.pow(r(), 2.6) * 0.16, y = H(x, z);
      if (Math.hypot(x - ACTOR.x, z - ACTOR.z) < 0.75 && s > 0.06) continue;
      o.position.set(x, y - s * 0.35, z); o.rotation.set(r() * 3, r() * 3, r() * 3); o.scale.set(s * (1 + r() * 0.5), s * (0.45 + r() * 0.3), s * (1 + r() * 0.4));
      o.updateMatrix(); im.setMatrixAt(k, o.matrix);
      const v = 1.0 + r() * 0.7, wet = y < WL + 0.1 ? 0.45 : 1, w = r(); const dk = 1 - Math.exp(-Math.max(0, WL - y) * 2.6); im.setColorAt(k, c.setRGB(lerp(v * wet * (1 + 0.08 * w), 0.3, dk), lerp(v * wet, 0.56, dk), lerp(v * wet * (0.92 - 0.06 * w), 0.52, dk))); k++;
    }
    im.count = k; im.castShadow = false; im.receiveShadow = true; group.add(im);
  }

  /* ---------- Grass and a few flowers on the near bank (none in the water or on the seat) ---------- */
  {
    const GRASS_N = Math.round((LOW ? 9000 : 30000));
    const off = [], shp = [], tnt = [], r = mulberry32(31); let n = 0;
    const rockHit = (x, z) => rockList.some(o => Math.hypot(x - o.x, z - o.z) < Math.max(o.sx, o.sz) * 0.85);
    for (let t = 0; t < GRASS_N * 5 && n < GRASS_N; t++) {
      const a = r() * Math.PI * 2, far = r() < 0.3, d = far ? 9 + 11 * r() : 15 * Math.pow(r(), 0.7), a2 = far ? (r() - 0.45) * 1.5 : a, x = Math.sin(a2) * d, z = -Math.cos(a2) * d + 0.5;
      const ac = across(x, z), e = Math.abs(ac) - halfW(x);
      if (e < 0.9 + r() * 0.6 || (ac < 0 && e < 1.6 + 5 * fbm(nB, x * 0.35 + 9, z * 0.35 + 2, 4096, 2) - r() * 0.4)) continue;   // no grass on the gravel beaches or the wet band
      if (Math.hypot(x, z) < 1.05 || rockHit(x, z)) continue;
      const az = Math.atan2(x, -z);
      if (ac > 0 && Math.abs(az) < 0.9 && z < -1.0) { if (r() < 0.2) continue; }   // sparse and short on the bank edge in the view
      const patch = fbm(nC, x * 0.15 + 50, z * 0.15 + 50, 64, 2), y = H(x, z), edgeK = ac > 0 && z < -1.0 && Math.abs(az) < 0.9 ? 0.55 : 1;
      off.push(x, y, z); shp.push(0.016 + r() * 0.014, (0.06 + r() * 0.1) * (0.7 + patch * 0.7) * edgeK, r() * Math.PI, r() * 6.28);
      const k = 0.75 + r() * 0.45, dry = Math.min(1, smooth((fbm(nA, x * 0.05 + 3, z * 0.05 + 9, 4096, 3) - 0.45) / 0.25) * 0.7);
      tnt.push((0.08 + patch * 0.06 + dry * 0.1) * k, (0.15 + patch * 0.05 + dry * 0.025) * k, (0.03 + 0.015 * r()) * k); n++;
    }
      ctx.tufts(group, { off, shp, tnt }, { every: 2, height: 1.35 });
    stats.grass = n;
    // flowers: a few, small, muted (gentian blue, yellow, white)
    const FC = [0x4a64c8, 0xe0b830, 0xeeeae0, 0xe0b830].map(c => new THREE.Color(c));
    const nf = Math.round((LOW ? 300 : 600)), im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.08, 0.08).rotateX(-Math.PI / 2), stdMat({ map: T.flower, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 }), nf);
    const o = new THREE.Object3D(); let k = 0;
    for (let t = 0; t < nf * 8 && k < nf; t++) {
      const a = r() * Math.PI * 2, d = 1.3 + 13 * Math.pow(r(), 0.8), x = Math.sin(a) * d, z = -Math.cos(a) * d;
      const ac = across(x, z); if (ac < 0 || ac - halfW(x) < 1.4 || rockHit(x, z)) continue;
      const cl = fbm(nB, x * 0.4 + 7, z * 0.4 + 3, 4096, 2); if (cl < 0.52 && r() < 0.85) continue;
      o.position.set(x, H(x, z) + 0.05 + r() * 0.08, z); o.rotation.set((r() - 0.5) * 0.6, r() * 6.28, (r() - 0.5) * 0.6); o.scale.setScalar(0.6 + r() * 0.5);
      o.updateMatrix(); im.setMatrixAt(k, o.matrix); im.setColorAt(k, FC[Math.floor(cl * 13 + r() * 2) % FC.length]); k++;
    }
    im.count = k; im.receiveShadow = true; group.add(im);
  }

  /* ---------- A weathered post with an arm over the shared wind chimes (behind right) ---------- */
  {
    const parts = [], box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); parts.push(g); };
    const CP = ctx.CHIME_POS, px = CP.x + 0.72, pz = CP.z, gy = H(px, pz);
    box(0.14, 2.95 - gy + 0.05, 0.14, px, (gy + 2.95) / 2, pz);
    box(0.86, 0.07, 0.08, CP.x + 0.36, 2.37, pz);
    box(0.05, 0.5, 0.05, px - 0.2, 2.2, pz, 0, 0, -0.78);
    box(0.18, 0.06, 0.18, px, 2.97, pz);
    const m = new THREE.Mesh(mergeAll(parts.map(g => { g.deleteAttribute('uv'); return g; })), M.wood); m.castShadow = m.receiveShadow = true; group.add(m);
  }

  /* ---------- The water ---------- */
  // A ribbon along the river from far left to far right: flat at WL, wider than the channel (the banks hide the edges).
  // Per-vertex: aFlow (metres along the river, across), aDepth (water depth), aDir (flow direction, xz).
  const SRC_N = 12, srcU = []; for (let i = 0; i < SRC_N; i++) srcU.push(new THREE.Vector4(0, 0, 0, 0));
  const N_STATIC = Math.min(staticSrc.length, 7);
  for (let i = 0; i < N_STATIC; i++) srcU[5 + i].set(...staticSrc[i]);
  const bodyU = { value: new THREE.Vector4(0, 0, 0, 0) }, bodyK = { value: new THREE.Vector2(0.2, 0) };   // the line of the body in the surface, its half width and strength
  let water;
  {
    const xs = []; { let x = -210; while (x < 230) { xs.push(x); const ax = Math.abs(x - 1.5); x += (ax < 30 ? 0.45 : ax < 80 ? 1.2 : 3) / Math.max(1, 0.6 * Math.abs(zcd(x))); } }
    const NC = 15, pos = [], flow = [], dep = [], dir = [], idx = [], fd = new V3();
    let s = 0, px = xs[0], pz = zc(xs[0]), sAct = 0, best = 1e9;
    { let q = 0, qx = xs[0], qz = zc(qx); for (const x of xs) { q += Math.hypot(x - qx, zc(x) - qz); qx = x; qz = zc(x); if (Math.abs(x - ACTOR.x) < best) { best = Math.abs(x - ACTOR.x); sAct = q + (ACTOR.x - x); } } }
    xs.forEach((x, row) => {
      const z0 = zc(x); s += Math.hypot(x - px, z0 - pz); px = x; pz = z0;
      const hw = halfW(x) + 1.3, l = Math.sqrt(1 + zcd(x) ** 2);
      flowDir(x, fd);
      for (let k = 0; k < NC; k++) {
        const t = (k / (NC - 1) * 2 - 1) * hw, xx = x - zcd(x) / l * t * 0, zz = z0 + t * l;   // offsets along z keep the rows straight
        pos.push(xx, WL, zz); flow.push(flowTime(sAct - s) * V_REF, t);   // travel time of the water, as metres at V_REF: the pattern rides with the water everywhere
         dep.push(Math.max(0, WL - H(xx, zz))); { const v = flowSpeed(sAct - s); dir.push(fd.x * v, fd.z * v); }
      }
      if (row < xs.length - 1) for (let k = 0; k < NC - 1; k++) { const a = row * NC + k, b = a + NC; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 2)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 2));
    g.setIndex(idx); g.computeBoundingSphere();
    stats.waterTris = idx.length / 3;
    const wm = stdMat({ color: 0xffffff, roughness: 0.15, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 0.5 });
    const uni = { uTime: ctx.U.time, uV: { value: V_REF }, uNrm: { value: waterNrm }, uFoam: { value: foamTex }, uSrc: { value: srcU }, uBody: bodyU, uBodyK: bodyK };
    wm.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aFlow; attribute float aDepth; attribute vec2 aDir; varying vec2 vFlow; varying float vDepth; varying vec2 vDir; varying vec3 vWP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vFlow = aFlow; vDepth = aDepth; vDir = aDir; vWP = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uTime; uniform float uV; uniform sampler2D uNrm; uniform sampler2D uFoam; uniform vec4 uSrc[ ${SRC_N} ]; uniform vec4 uBody; uniform vec2 uBodyK;
          varying vec2 vFlow; varying float vDepth; varying vec2 vDir; varying vec3 vWP;
          float gFoam; vec2 gSlope;
          // foam and surface slope around one source (a leg, a stone, the staff): a bow on the upstream side, a ring
          // where the water meets it, and a V-shaped wake trailing downstream
          void srcAdd( vec4 S, vec2 F ) {
            if ( S.w <= 0.0 ) return;
            vec2 d = vWP.xz - S.xy; float r = length( d ); float rad = S.z;
            if ( r > rad * 11.0 + 2.2 ) return;
            vec2 P = vec2( -F.y, F.x ); float a = dot( d, F ), b = dot( d, P );
            float up = clamp( -a / max( r, 1e-3 ), 0.0, 1.0 );
            float ring = smoothstep( rad + 0.06 + 0.1 * up + rad * 0.25, rad + 0.01, r ) * ( 0.62 + 0.35 * up );
            float wa = max( a, 0.0 ), spread = rad * 0.85 + wa * 0.26;
            float wake = ( 1.0 - smoothstep( 0.0, 0.05 + wa * 0.05, abs( abs( b ) - spread ) ) ) * exp( -wa * 0.62 / ( 0.3 + rad ) ) * step( 0.0, a );
            float inner = smoothstep( spread, 0.0, abs( b ) ) * exp( -wa * 1.1 / ( 0.3 + rad ) ) * step( 0.0, a ) * 0.6;
            gFoam += S.w * ( ring + wake * 0.7 + inner );
            // standing wave: a low bulge upstream and a trough just behind
            float bump = exp( -pow( ( r - rad * 1.25 ) / ( 0.12 + rad * 0.4 ), 2.0 ) ) * ( up - 0.35 );
            gSlope += S.w * 0.35 * bump * normalize( d + 1e-4 );
          }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 F = normalize( vDir ); float quick = smoothstep( 0.16, 0.6, length( vDir ) );   // 1 in the current, 0 in the still pool
          gFoam = 0.0; gSlope = vec2( 0.0 );
          for ( int i = 0; i < ${SRC_N}; i++ ) srcAdd( vec4( uSrc[ i ].xyz, uSrc[ i ].w * ( 0.25 + 0.75 * quick ) ), F );
          float dk = 0.87 * smoothstep( 0.0, 1.0, vDepth );
          // contact foam along the shore and broken foam lines in the faster middle
          float shore = 1.0 - smoothstep( 0.0, 0.07, vDepth );
          vec2 fuv = vec2( ( vFlow.x - uTime * uV ) * 0.3, vFlow.y * 0.9 );
          float fm = texture2D( uFoam, fuv ).r;
          float fm2 = texture2D( uFoam, vec2( ( vFlow.x - uTime * uV ) * 0.21, vFlow.y * 0.47 + 0.3 ) ).r;
          // broken water: froth torn off by the stones and riffles that stand still while the water runs through them
          float fine = texture2D( uFoam, vec2( ( vFlow.x - uTime * uV ) * 0.62, vFlow.y * 1.7 + 0.15 ) ).r;
          float rif = smoothstep( 0.52, 0.8, texture2D( uFoam, vec2( vFlow.x * 0.043 + 0.31, vFlow.y * 0.1 + 0.2 ) ).r ) * smoothstep( 0.25, 0.8, vDepth );
          rif *= quick; rif *= 0.5 + 0.5 * sin( vFlow.x * 5.2 + 1.6 * sin( vFlow.y * 1.3 ) + 0.5 * sin( uTime * 1.7 + vFlow.y * 2.0 ) );
          float foam = clamp( gFoam * mix( 0.62 + 0.6 * fm, 1.5 * fine, clamp( 1.0 - gFoam * 0.55, 0.0, 0.85 ) ) + rif * fine * 0.55 + shore * fm2 * 0.7, 0.0, 1.0 );
          foam += smoothstep( 0.7, 1.0, fm * fm2 * 1.6 ) * ( 0.16 + 0.34 * quick ) * dk * smoothstep( 0.2, 0.8, texture2D( uFoam, vec2( ( vFlow.x - uTime * uV ) * 0.05, vFlow.y * 0.12 + 0.6 ) ).r );
          vec3 shallow = vec3( 0.06, 0.1, 0.075 ), deep = vec3( 0.014, 0.07, 0.066 );
          diffuseColor.rgb = mix( shallow, deep, dk );
          vec3 Vv = normalize( vViewPosition ), Nv = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
          float fres = 0.02 + 0.98 * pow( 1.0 - clamp( dot( Nv, Vv ), 0.0, 1.0 ), 5.0 );
          diffuseColor.a = max( max( mix( 0.06, 0.98, dk ), fres * 0.9 * smoothstep( 0.0, 0.3, vDepth ) ), 0.42 * smoothstep( 0.1, 0.4, vDepth ) );   // clear and shallow: the gravel bed shows
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.88, 0.86 ), foam * 0.85 );
          diffuseColor.a = max( diffuseColor.a, foam * 0.85 );
          { vec2 ab = uBody.zw - uBody.xy, ap = vWP.xz - uBody.xy; float tt = clamp( dot( ap, ab ) / max( dot( ab, ab ), 1e-4 ), 0.0, 1.0 ), bd = length( ap - ab * tt ) - uBodyK.x;
            diffuseColor.rgb *= 1.0 - 0.55 * min( 1.0, uBodyK.y * 1.5 ) * exp( - max( bd, 0.0 ) * 9.0 ) * step( 0.0001, uBodyK.y ); }   // its reflection and shade close to it
          diffuseColor.a *= smoothstep( 0.0, 0.16, vDepth + 0.035 * ( fm2 - 0.4 ) );   // the edge thins out unevenly over wet gravel`)
        .replace('#include <normal_fragment_maps>', `
          vec2 ua = vec2( ( vFlow.x - uTime * uV ) * 0.12, vFlow.y * 0.42 );
          vec2 ub = vec2( ( vFlow.x - uTime * uV * 1.12 ) * 0.15 + 0.37, vFlow.y * 0.48 + 0.21 );
          vec3 n1 = texture2D( uNrm, ua ).xyz * 2.0 - 1.0, n2 = texture2D( uNrm, ub ).xyz * 2.0 - 1.0;
          vec2 sl = ( n1.xy * vec2( 0.16, 0.3 ) + n2.xy * vec2( 0.1, 0.2 ) ) * ( 0.35 + 0.65 * smoothstep( 0.05, 0.5, vDepth ) ) * mix( 1.0, 0.4, smoothstep( 4.0, 12.0, length( vViewPosition ) ) ) ; float qk = smoothstep( 0.16, 0.6, length( vDir ) ); sl *= 0.4 + 0.75 * qk; vec2 q3 = texture2D( uNrm, vWP.xz * vec2( 0.17, 0.23 ) + uTime * vec2( 0.011, 0.007 ) ).xy + texture2D( uNrm, vWP.zx * vec2( 0.29, 0.21 ) - uTime * vec2( 0.006, 0.013 ) ).xy - 1.0; sl += ( 1.0 - qk ) * 0.11 * q3; { // the body presses the surface down and sends out slow, low rings
            vec2 ab = uBody.zw - uBody.xy, ap = vWP.xz - uBody.xy; float tt = clamp( dot( ap, ab ) / max( dot( ab, ab ), 1e-4 ), 0.0, 1.0 ); vec2 dv = ap - ab * tt; float bd = length( dv ) - uBodyK.x;
            if ( bd < 1.6 && uBodyK.y > 0.0 ) { float q = max( bd, 0.0 ); sl += normalize( dv + 1e-4 ) * uBodyK.y * ( 0.10 * exp( - q * 13.0 ) + 0.075 * sin( q * 24.0 - uTime * 2.6 ) * exp( - q * 2.3 ) ); } }
          sl += gSlope;   // calmer far away: less crawl at grazing angles
          vec2 Fw = normalize( vDir ), Pw = vec2( -Fw.y, Fw.x );
          vec3 nW = normalize( vec3( sl.x * Fw.x + sl.y * Pw.x, 1.0, sl.x * Fw.y + sl.y * Pw.y ) );
          normal = normalize( ( viewMatrix * vec4( nW, 0.0 ) ).xyz );`);
    };
    water = new THREE.Mesh(g, wm); water.receiveShadow = false; water.renderOrder = 2; group.add(water);
  }
  // the caller sets the dynamic sources 0..4: [x, z, radius, strength] (strength 0 = off)
  // Where the boulder's surface is, straight below (x, z): height and outward normal (used once, to place the hands).
  const bMesh = new THREE.Mesh(rockGeo(boulderGeo), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), bRay = new THREE.Raycaster();
  bMesh.updateMatrixWorld(true);
  const boulderAt = (x, z) => { bRay.set(new V3(x, WL + 3, z), new V3(0, -1, 0)); const h = bRay.intersectObject(bMesh)[0]; return h ? { y: h.point.y, n: h.face.normal.clone() } : null; };
  const boulderInside = p => { bRay.set(p, new V3(0.0123, 1, 0.0071).normalize()); return bRay.intersectObject(bMesh).length % 2 === 1; };
  const setBody = (ax, az, bx, bz, r, k) => { bodyU.value.set(ax, az, bx, bz); bodyK.value.set(r, k); };
  const setSource = (i, x, z, r, w) => { srcU[i].set(x, z, r, w); };

  // the river sounds from the water in front of the seat
  const ambience = { water: new V3(0.5, WL + 0.3, -6.5), waterGain: 1.05, more: [{ pos: new V3(BOULDER.x, WL + 0.25, BOULDER.z + 0.6), gain: 1.0, rate: 0.86, ref: 2.2 }] };   // the second one is the rush round the boulder: a little lower, from its own direction
  return { refract, setBody, H, boulderAt, boulderInside, rockMesh, water, setSource, ambience, stats, treeSpots, rockList, staticSrc };
}
