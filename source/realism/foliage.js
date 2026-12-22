// Conifers built from photographed branches: a tapering trunk and whorls of boughs that droop low down and reach up near
// the top. Far trees are two crossed upright cards with a picture of such a tree; like everything here they are fixed in
// the world and never turn to face the camera.
export function createConifers(ctx, A) {
  const { THREE, stdMat, helpers } = ctx, { mulberry32, KEEP_NORMAL, swayHook, A2C_TEST, mergeGeos } = helpers, V3 = THREE.Vector3;
  const cardMat = (map, test, tint) => {
    const m = stdMat({ map, alphaTest: test, side: THREE.DoubleSide, vertexColors: true, roughness: 0.8, alphaToCoverage: true, color: tint });
    m.onBeforeCompile = sh => { swayHook(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', KEEP_NORMAL).replace('#include <alphatest_fragment>', A2C_TEST).replace('#include <lights_fragment_end>', LEAF_LIGHT); };
    return m;
  };
  const mats = { bough: cardMat(A.bough, 0.5, 0xffffff), far: cardMat(A.conifer_far, 0.4, 0xffffff),
    bark: stdMat({ map: A.bark_pine, normalMap: A.bark_pine_n, roughness: 0.95, vertexColors: true }) };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: A.bough, alphaTest: 0.5, side: THREE.DoubleSide });
  const mk = () => ({ pos: [], nrm: [], uv: [], col: [], sway: [], phase: [], idx: [] });
  return function grove(shadowRadius = 24) {
    const near = mk(), away = mk(), far = mk(), trunks = [];
    const push = (b, x, y, z, n, u, v, c, sw, ph) => { b.pos.push(x, y, z); b.nrm.push(n.x, n.y, n.z); b.uv.push(u, v); b.col.push(c[0], c[1], c[2]); b.sway.push(sw); b.phase.push(ph); return b.pos.length / 3 - 1; };
    // lod 0: close to the seat; 1: in the middle distance
    function add(x, y0, z, hgt, R, seed, kind = 'spruce', lod = 0) {
      const r = mulberry32(seed), larch = kind === 'larch', b = Math.hypot(x, z) < shadowRadius ? near : away, ph = r() * 6.28, tr = 0.012 * hgt + 0.045;
      const tg = new THREE.CylinderGeometry(tr * 0.15, tr, hgt * 0.97, lod ? 5 : 8, 1, true); tg.translate(x, y0 + hgt * 0.485, z);
      { const n = tg.attributes.position.count, ca = new Float32Array(n * 3).fill(0.75 + 0.25 * r()), uv = tg.attributes.uv; for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * hgt / 1.1); tg.setAttribute('color', new THREE.BufferAttribute(ca, 3)); } trunks.push(tg);
      const k = 0.85 + 0.3 * r(), tint = larch ? [0.98 * k, 1.02 * k, 0.85 * k] : [0.50 * k + 0.08 * r(), 0.66 * k, 0.86 * k];
      const hb = hgt * (larch ? 0.16 : 0.05 + 0.06 * r()), nT = Math.max(6, Math.round((lod ? 8 : 9) + hgt * (lod ? 0.65 : 1.15) * (larch ? 0.9 : 1)));
      for (let t = 0; t < nT; t++) {
        const u = t / nT, yT = y0 + hb + (hgt * 0.985 - hb) * Math.pow(u, 0.86), prof = Math.pow(1 - u, 0.8) * (0.9 + 0.1 * Math.cos(u * 9)) + 0.05, K = Math.max(4, Math.round((lod ? 6 : 9) - 2.5 * u)), a0 = r() * 6.28;
        for (let j = 0; j < K; j++) {
          const a = a0 + (j + (r() - 0.5) * 0.5) / K * Math.PI * 2, L = R * prof * (0.62 + 0.66 * r()) + 0.12, W = Math.min(L * 0.5, 0.28 + L * 0.3) * (lod ? 1.45 : 1) * (0.85 + 0.3 * r()), sa = Math.sin(a), ca = Math.cos(a), y1 = yT + (r() - 0.5) * hgt * (lod ? 0.07 : 0.085);
          const rise = (larch ? 0.05 : 0.10) + 0.75 * Math.pow(u, 2.2), drop = (larch ? 0.42 : 0.58) * (1 - 0.75 * u) * (0.8 + 0.4 * r()), sw = Math.max(0.12, (yT - y0) / hgt) * 1.3, lift = (0.72 + 0.4 * u) * (0.88 + 0.24 * r());
          const rows = lod ? [0, 1] : [0, 0.5, 1], base = b.pos.length / 3, roll = (r() - 0.5) * 0.9;
          for (const s of rows) {
            const y = y1 + L * (rise * s - drop * Math.pow(s, 1.7)), px = x + sa * L * s, pz = z + ca * L * s, f = (0.34 + 0.72 * Math.pow(s, 0.8)) * lift, c = [tint[0] * f, tint[1] * f, tint[2] * f];
            for (const e of [-1, 0, 1]) {
              const n = new V3(sa * 0.5 + ca * e * 0.35, 0.8, ca * 0.5 - sa * e * 0.35).normalize();
              push(b, px + ca * e * W / 2, y - (e ? 0.16 * W : 0) + roll * e * W * 0.5, pz - sa * e * W / 2, n, 0.5 + e * 0.5, s, c, sw * (0.7 + 0.5 * s), ph + s);
            }
          }
          for (let q = 0; q < rows.length - 1; q++) for (let e = 0; e < 2; e++) { const i = base + q * 3 + e; b.idx.push(i, i + 1, i + 4, i, i + 4, i + 3); }
        }
      }
      for (let j = 0; j < 2; j++) {   // the leader
        const a = r() * 3.14, sa = Math.sin(a), ca = Math.cos(a), h = 0.3 + 0.07 * hgt, w = h * 0.42, y = y0 + hgt - h * 0.75, n = new V3(ca * 0.4, 0.9, sa * 0.4).normalize(), c = tint.map(v => v * 1.1), i = b.pos.length / 3;
        push(b, x - sa * w / 2, y, z - ca * w / 2, n, 0, 0.42, c, 1.3, ph); push(b, x + sa * w / 2, y, z + ca * w / 2, n, 1, 0.42, c, 1.3, ph); push(b, x + sa * w / 2, y + h, z + ca * w / 2, n, 1, 1, c, 1.4, ph); push(b, x - sa * w / 2, y + h, z - ca * w / 2, n, 0, 1, c, 1.4, ph);
        b.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
      }
    }
    // a distant tree of height h; the picture holds four different trees side by side
    function addFar(x, y0, z, h, r, dim = 1) {
      const v = Math.floor(r() * 4), a = r() * 3.14, k = (0.8 + 0.4 * r()) * dim, w = h * 0.5, ph = r() * 6.28;
      for (let j = 0; j < 2; j++) {
        const sa = Math.sin(a + j * 1.571), ca = Math.cos(a + j * 1.571), i = far.pos.length / 3;
        for (const [e, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) push(far, x + sa * e * w / 2, y0 + t * h - 0.02 * h, z + ca * e * w / 2, new V3(sa * e * 0.45, 0.85, ca * e * 0.45).normalize(), (v + (e + 1) / 2 * 0.98 + 0.01) / 4, t, [k * 0.72 * (0.7 + 0.3 * t), k * 0.80 * (0.7 + 0.3 * t), k * 0.95 * (0.7 + 0.3 * t)], t * 0.8, ph);
        far.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
      }
    }
    function finish(parent) {
      const out = new THREE.Group(); parent.add(out);
      [[near, mats.bough, true], [away, mats.bough, false], [far, mats.far, false]].forEach(([b, m, cast]) => {
        if (!b.pos.length) return; const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
        g.setAttribute('aSway', new THREE.Float32BufferAttribute(b.sway, 1)); g.setAttribute('aPhase', new THREE.Float32BufferAttribute(b.phase, 1)); g.setIndex(b.idx); g.computeBoundingSphere();
        const mesh = new THREE.Mesh(g, m); mesh.castShadow = cast; mesh.receiveShadow = cast; if (cast) mesh.customDepthMaterial = depth; out.add(mesh);
      });
      if (trunks.length) { const m = new THREE.Mesh(mergeGeos(trunks), mats.bark); m.castShadow = true; m.receiveShadow = true; out.add(m); }
      return out;
    }
    return { add, addFar, finish };
  };
}
// Leaves let some light through: a leaf lit from behind glows yellow-green instead of going black
export const LEAF_LIGHT = `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  { float back = max( 0.0, dot( -geometryNormal, directionalLights[ 0 ].direction ) );
    reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 1.15, 1.2, 0.55 ) * directionalLights[ 0 ].color * back * 0.12; }
  #endif
  reflectedLight.indirectDiffuse *= 1.15; reflectedLight.directSpecular *= 0.10; reflectedLight.indirectSpecular *= 0.2;`;
