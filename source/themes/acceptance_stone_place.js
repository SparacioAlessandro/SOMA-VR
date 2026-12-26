// Acceptance theme: the place. A quiet, sheltered wooden veranda (engawa) of a small garden pavilion; the participant
// sits on its edge at the origin, feet on a flat step stone, looking out over a small walled courtyard garden: moss and
// raked gravel, a still pond with stepping stones, a stone lantern, clipped shrubs and a few trees. Soft, slightly hazy
// light (the core sun and sky are unchanged; the materials are kept low in contrast). No sounds and no moving things.
// Event anchors: foliage at both bird positions (-7, 3.8, 1) and (8, 3.8, -6), a small roofed frame whose beam carries the
// shared wind chimes at (6.5, 2.32, 6.2), clear air along the butterfly path, and an open view of the sky to the front left.
import * as THREE from '../../vendor/three.module.js';
const V3 = THREE.Vector3;

export const GROUND_Y = -0.14;          // courtyard level (the veranda floor is at 0.45, the step stone top at 0.0)
export const HOUSE = { x0: -3.3, x1: 1.35, zf: 1.5, zb: 5.0, floor: 0.45, edge: -0.3, eave: 2.9, ox: 0.75, ozF: 0.95 };
export const POND = { cx: -2.3, cz: -5.6, rx: 2.1, rz: 1.35, y: -0.27 };

// world-space geometry collector: position, normal, uv, colour
function Bag() {
  const list = [];
  return {
    list,
    add(g, col, uvScale = 1) {
      g = g.index ? g.toNonIndexed() : g; if (!g.attributes.normal) g.computeVertexNormals();
      const n = g.attributes.position.count, c = new Float32Array(n * 3), p = g.attributes.position, nn = g.attributes.normal, uv = new Float32Array(n * 2), v = new V3();
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(p, i); const cc = typeof col === 'function' ? col(v, i) : col; c.set(cc, i * 3);
        const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)), az = Math.abs(nn.getZ(i));
        if (ay >= ax && ay >= az) { uv[i * 2] = v.x / uvScale; uv[i * 2 + 1] = v.z / uvScale; } else if (ax >= az) { uv[i * 2] = v.z / uvScale; uv[i * 2 + 1] = v.y / uvScale; } else { uv[i * 2] = v.x / uvScale; uv[i * 2 + 1] = v.y / uvScale; }
      }
      const o = new THREE.BufferGeometry(); o.setAttribute('position', p); o.setAttribute('normal', nn); o.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); o.setAttribute('color', new THREE.BufferAttribute(c, 3));
      list.push(o); return o;
    },
    merge() {
      let n = 0; for (const g of list) n += g.attributes.position.count;
      const out = new THREE.BufferGeometry();
      for (const [nm, sz] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
        const a = new Float32Array(n * sz); let o = 0; for (const g of list) { a.set(g.attributes[nm].array, o); o += g.attributes[nm].array.length; }
        out.setAttribute(nm, new THREE.BufferAttribute(a, sz));
      }
      out.computeBoundingSphere(); return out;
    },
  };
}
const lin = hex => { const c = new THREE.Color().setHex(hex); return [c.r, c.g, c.b]; };
const scl = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export function buildPlace(ctx, group, o = {}) {
  const { THREE: _T, stdMat, T, helpers } = ctx, { mulberry32, fbm, nA, nB, nC, pixelTexture, clamp255 } = helpers;
  const LOW = !!o.low;
  const stats = { meshes: [] };
  const add = (m, name) => { group.add(m); stats.meshes.push(name); return m; };
  const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };

  /* ---------- textures made here (512 px) ---------- */
  // shoji: paper with a kumiko lattice, a wooden kickboard at the bottom (one tile = one sliding panel, 0.9 x 1.85 m)
  const shojiTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#ece6d6'; g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(150,140,120,${0.03 + 0.03 * ((i * 37) % 7) / 7})`; g.fillRect((i * 97) % 256, (i * 61) % 512, 2, 1); }
    g.fillStyle = '#6f5338'; const bar = (x, y, w, h) => g.fillRect(x, y, w, h);
    bar(0, 0, 256, 10); bar(0, 0, 10, 512); bar(246, 0, 10, 512); bar(0, 430, 256, 82);   // frame and kickboard
    for (let k = 1; k < 3; k++) bar(k * 256 / 3 - 2, 0, 4, 430);
    for (let k = 1; k < 6; k++) bar(0, k * 430 / 6 - 2, 256, 4);
    g.fillStyle = '#5c432c'; bar(0, 430, 256, 3);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();

  // earthen plaster: warm off-white, faint low-contrast mottling and fine sand grain
  const plasterTex = pixelTexture(512, (u, v) => {
    const a = fbm(nA, u * 6 + 2, v * 6 + 7, 6, 4), b = nC(u * 200, v * 200, 200);
    const k = 0.93 + 0.08 * (a - 0.5) + 0.05 * (b - 0.5);
    return [clamp255(236 * k), clamp255(226 * k), clamp255(206 * k), 255];
  });
  plasterTex.wrapS = plasterTex.wrapT = THREE.RepeatWrapping;
  // weathered cedar: pale grey-brown boards with fine grain (the core's wood texture is too red for this place)
  const woodTex = pixelTexture(256, (u, v) => {
    const g = fbm(nB, u * 2 + 5, v * 22, 2, 4), stripes = 0.5 + 0.5 * Math.sin((v * 46 + g * 7) * Math.PI), n = nC(u * 96, v * 96, 96);
    const k = 0.8 + 0.12 * stripes + 0.08 * (n - 0.5);
    return [clamp255(160 * k), clamp255(136 * k), clamp255(108 * k), 255];
  });
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  // bounce light: surfaces facing down (eaves, ceiling, beam undersides) get light reflected from the bright courtyard,
  // which the core's sky/ground environment underplays
  const bounce = (m, k, key) => {
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vDown;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vDown = max( 0.0, -normalize( mat3( modelMatrix ) * objectNormal ).y );');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDown;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3( 0.95, 0.92, 0.82 ) * ' + k.toFixed(3) + ' * vDown;');
    };
    m.customProgramCacheKey = () => key; return m;
  };
  /* ---------- materials ---------- */
  const mat = {
    ground: stdMat({ map: ctx.A.turf, normalMap: ctx.A.soil_n, vertexColors: true, roughness: 1, envMapIntensity: 0.5 }),
    wood: stdMat({ map: woodTex, bumpMap: woodTex, bumpScale: 0.3, vertexColors: true, roughness: 0.7, envMapIntensity: 0.6 }),
    stone: ctx.rockHook(stdMat({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.8 }), { scale: 0.8, gain: 2.2 }),
    plaster: stdMat({ map: plasterTex, vertexColors: true, roughness: 0.95, envMapIntensity: 0.5 }),
    roof: stdMat({ vertexColors: true, roughness: 0.75, metalness: 0.05, envMapIntensity: 0.55 }),
    shoji: stdMat({ map: shojiTex, roughness: 0.85, envMapIntensity: 0.5 }),
    water: stdMat({ color: 0x1c2624, roughness: 0.12, metalness: 0.0, envMapIntensity: 0.72 }),
    shrub: stdMat({ map: T.hedge, bumpMap: T.hedge, bumpScale: 4.0, color: new THREE.Color(3.2, 3.2, 3.0), vertexColors: true, roughness: 0.95 }),
  };
  // the ground blends moss and raked gravel by a vertex attribute (both textures sampled in world space)
  mat.ground.onBeforeCompile = sh => {
    sh.uniforms.tGravel = { value: T.gravel };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGravel; varying float vGravel; varying vec3 vGW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vGravel = aGravel; vGW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tGravel; varying float vGravel; varying vec3 vGW;')
      .replace('#include <map_fragment>', `
        vec3 mo = vec3( 0.118, 0.135, 0.063 ) + vec3( 1.75, 1.8, 1.85 ) * mix( texture2D( map, vGW.xz / 1.7 ).rgb, texture2D( map, mat2( 0.8, -0.6, 0.6, 0.8 ) * vGW.xz / 6.1 + 0.3 ).rgb, 0.4 );
        // moss grows in cushions: a soft relief from the blurred texture, lit from the sun's side, darker in the hollows
        float mNear = 1.0 - smoothstep( 4.0, 14.0, length( vViewPosition ) ), md = 0.045; vec2 mp = vGW.xz / 1.15; float m0 = textureLod( map, mp, 5.0 ).g, m1 = textureLod( map, mp + vec2( md, 0.0 ), 5.0 ).g, m2 = textureLod( map, mp + vec2( 0.0, md ), 5.0 ).g, mb = textureLod( map, vGW.xz / 4.3, 5.5 ).g;
        mo *= 1.0 + mNear * clamp( dot( vec2( m1 - m0, m2 - m0 ), vec2( 0.62, 0.78 ) ) * 34.0, -0.28, 0.28 ); mo = mix( mo, mo * vec3( 0.62, 0.80, 0.50 ), smoothstep( -0.02, 0.03, mb - m0 ) * 0.7 );
        // raked gravel: the pebble texture with soft, low raking furrows (wide and low in contrast, so they never shimmer)
        // straight lines, and rings round the two groups of stones, as a rake leaves them; lit from the sun's side
        float r1 = length( ( vGW.xz - vec2( 2.95, -7.15 ) ) * vec2( 0.82, 1.0 ) ), r2 = length( vGW.xz - vec2( 4.9, -3.2 ) ); vec2 rg = vec2( 0.0, 1.0 ); float ph = vGW.z + 0.03 * sin( vGW.x * 0.7 );
        if ( r2 < 1.05 ) { ph = r2; rg = ( vGW.xz - vec2( 4.9, -3.2 ) ) / max( r2, 0.01 ); } else if ( r1 < 1.75 ) { ph = r1; rg = ( vGW.xz - vec2( 2.95, -7.15 ) ) / max( r1, 0.01 ); }
        float rkA = 1.0 - smoothstep( 5.0, 16.0, length( vViewPosition ) ), rkf = 1.0 - smoothstep( 0.6, 2.2, fwidth( ph * 52.0 ) ), rs = cos( ph * 52.0 ), rk = 0.5 + 0.5 * sin( ph * 52.0 ); rkA = max( rkA, 0.45 ) * rkf;
        vec3 gr = texture2D( tGravel, vGW.xz / 0.62 ).rgb; gr = mix( vec3( dot( gr, vec3( 0.333 ) ) ), gr, 0.38 ); gr = mix( vec3( 0.36, 0.35, 0.325 ), gr, 0.62 ) * vec3( 1.04, 1.02, 0.97 );   // pale granite grit
        gr *= 1.0 + rkA * ( 0.27 * rs * dot( rg, vec2( -0.62, -0.78 ) ) + 0.16 * ( rk - 0.6 ) );
        diffuseColor.rgb *= mix( mo * vec3( 0.66, 0.72, 0.52 ), gr * 1.05, smoothstep( 0.35, 0.65, vGravel ) );`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= 0.3;');
  };
  mat.ground.customProgramCacheKey = () => 'accept-ground';
  bounce(mat.wood, 0.42, 'accept-wood'); bounce(mat.roof, 0.3, 'accept-roof'); bounce(mat.plaster, 0.3, 'accept-plaster');

  /* ---------- layout of the garden (used by the ground's colour and height) ---------- */
  const rnd = mulberry32(4041);
  // stepping stones from the step stone towards the pond, then along it; [x, z, r, rot]
  const STEPS = [[0.18, -1.32, 0.3, 0.2], [-0.38, -1.98, 0.27, 1.1], [-0.6, -2.72, 0.31, 0.4], [-1.25, -3.3, 0.27, 2.0], [-1.0, -4.05, 0.25, 0.7], [-0.25, -4.55, 0.28, 1.5]];
  const STEP_STONE = [0, -0.6, 0.5, 0.32];   // under the participant's feet: [x, z, rx, rz]
  const inPond = (x, z) => ((x - POND.cx) / POND.rx) ** 2 + ((z - POND.cz) / POND.rz) ** 2 + 0.12 * Math.sin(Math.atan2(z - POND.cz, x - POND.cx) * 3 + 0.5);
  // gravel: the right half of the courtyard (an organic edge), not under the veranda
  const gravelAt = (x, z) => sm(((x - 0.55 + 0.6 * Math.sin(z * 0.45 + 1.0) + 0.25 * Math.sin(z * 1.3)) / 0.35)) * sm((-z - 1.35) / 0.3) * sm((Math.hypot(x - 8.2, z + 6.2) - 2.2) / 0.4) * (1 - sm((x - 9.6) / 0.4));

  const SHRUBS = [[-4.0, -2.6, 0.75, 0.55, 1], [-3.2, -2.1, 0.5, 0.42, 2], [1.9, -9.6, 0.9, 0.6, 3], [3.2, -10.2, 0.6, 0.45, 4], [-8.6, -6.0, 1.0, 0.7, 5],
    [-9.4, -11.2, 1.1, 0.8, 6], [8.8, -11.0, 1.1, 0.75, 7], [9.4, 2.0, 0.9, 0.65, 8], [-0.9, -7.6, 0.55, 0.38, 9], [4.1, 3.6, 0.7, 0.5, 10], [-6.0, 5.8, 0.9, 0.6, 11]];
  // other things that shade the ground at their feet: [x, z, radius]
  const FEET = [[-5.3, -4.5, 0.35], [2.6, -7.4, 0.6], [3.4, -6.9, 0.35], [-6.2, -9.6, 0.55], [4.9, -3.2, 0.32],
    [-7.35, 1.15, 0.9], [8.35, -6.25, 0.9], [-8.4, -10.6, 0.8], [6.0, -11.4, 0.6], [-9.0, 6.4, 0.8], [9.2, 7.0, 0.8], [5.7, 6.2, 0.25], [7.3, 6.2, 0.25]];
  /* ---------- ground: polar grid, dense near the seat ---------- */
  {
    const RINGS = LOW ? 64 : 100, SEGS = LOW ? 128 : 216, RMAX = 140, pos = [], col = [], grv = [], idx = [];
    const ringR = i => i === 0 ? 0 : RMAX * Math.pow(i / RINGS, 2.1);
    const moss = lin(0xffffff);
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SEGS; j++) {
      const rr = ringR(i), a = (j + (i % 2) * 0.5) / SEGS * Math.PI * 2, x = Math.sin(a) * rr, z = -Math.cos(a) * rr;
      let y = GROUND_Y;
      const pd = inPond(x, z); if (pd < 1.25) y = GROUND_Y - 0.26 * sm((1.25 - pd) / 0.45);   // the pond basin
      // gentle undulation of the moss away from the veranda; far outside the walls a slow rise
      y += 0.05 * (fbm(nA, x * 0.25 + 9, z * 0.25 + 4, 4096, 2) - 0.5) * sm((Math.hypot(x, z) - 2) / 3) * (pd < 1.4 ? 0 : 1);
      if (rr > 16) y += (rr - 16) * 0.03 + 3 * sm((rr - 30) / 60);
      pos.push(x, y, z);
      const patch = fbm(nC, x * 0.35 + 3, z * 0.35 + 8, 4096, 3), fine = fbm(nB, x * 1.3 + 5, z * 1.3 + 2, 4096, 3); let c = mixc(mixc(moss, [0.62, 0.72, 0.5], sm((patch - 0.45) / 0.22)), [1.14, 1.06, 0.82], sm((0.42 - patch) / 0.15)), g = gravelAt(x, z);
      c = scl(c, 0.78 + 0.44 * fine);
      if (pd < 1.35) { g = 0; c = mixc(c, lin(0x6f6a5a), sm((1.35 - pd) / 0.3) * 0.7); }   // bare damp earth at the water's edge
      // contact shade: under and in front of the veranda, at the wall feet, round the stones
      const under = (x > HOUSE.x0 - 0.2 && x < HOUSE.x1 + 0.2 && z > HOUSE.edge - 0.35) ? sm((z - HOUSE.edge + 0.35) / 0.6) : 0;
      let ao = 1 - 0.65 * under;
      for (const s of STEPS) { const d = Math.hypot(x - s[0], z - s[1]) - s[2]; ao *= 1 - 0.35 * (1 - sm(d / 0.18)); }
      for (const s of SHRUBS) { const d = Math.hypot(x - s[0], z - s[1]) - s[2]; ao *= 1 - 0.45 * (1 - sm(d / 0.35)); }
      for (const s of FEET) { const d = Math.hypot(x - s[0], z - s[1]) - s[2]; ao *= 1 - 0.4 * (1 - sm(d / 0.5)); }
      { const d = Math.hypot((x - STEP_STONE[0]) / STEP_STONE[2], (z - STEP_STONE[1]) / STEP_STONE[3]) - 1; ao *= 1 - 0.45 * (1 - sm(d / 0.4)); }
      const wall = Math.min(Math.abs(x + 11) , Math.abs(x - 11), Math.abs(z + 13), Math.abs(z - 9)); ao *= 1 - 0.35 * (1 - sm(wall / 0.9));
      c = scl(c, ao * (rr > 20 ? 0.85 : 1)); col.push(...c); grv.push(g);
    }
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEGS; j++) {
      const a = i * SEGS + j, b = i * SEGS + (j + 1) % SEGS, c = (i + 1) * SEGS + j, d = (i + 1) * SEGS + (j + 1) % SEGS;
      if (i === 0) { idx.push(a, d, c); continue; }
      if (i % 2 === 0) idx.push(a, d, c, a, b, d); else idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aGravel', new THREE.Float32BufferAttribute(grv, 1)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat.ground); m.receiveShadow = true; add(m, 'ground');
  }
  /* ---------- the pond: a still, dark mirror ---------- */
  {
    const g = new THREE.CircleGeometry(1, 48); g.rotateX(-Math.PI / 2); g.scale(POND.rx * 1.25, 1, POND.rz * 1.25); g.translate(POND.cx, POND.y, POND.cz);
    const m = new THREE.Mesh(g, mat.water); m.receiveShadow = true; add(m, 'water');
  }

  /* ---------- stones: step stone, stepping stones, pond edge rocks, lantern ---------- */
  const stones = Bag();
  const stoneCol = (k, seed) => (v) => { const n = fbm(nB, v.x * 3 + seed, v.z * 3 + v.y * 2, 4096, 2); return scl(mixc(lin(0x9c988e), lin(0x7d7b74), n), k * (v.y < GROUND_Y + 0.03 ? 0.6 : 1)); };
  // a flat irregular slab: a squashed, lumpy cylinder with a rounded top edge
  const slab = (x, z, rx, rz, h, top, rot, seed) => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 18, 3); const p = g.attributes.position, v = new V3(), r = mulberry32(seed);
    const k = Array.from({ length: 18 }, () => 0.86 + 0.22 * r());
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), j = ((Math.round((a + Math.PI) / (2 * Math.PI) * 18) % 18) + 18) % 18;
      const rad = Math.hypot(v.x, v.z), yy = v.y + 0.5, edge = yy > 0.9 ? 0.86 : 1;   // rounded top edge
      const kk = rad > 0.01 ? k[j] * edge : 1;
      p.setXYZ(i, v.x * rx * kk, top - h + yy * h + (yy > 0.99 ? 0.012 * Math.sin(v.x * 5 + seed) * rad : 0), v.z * rz * kk);
    }
    g.rotateY(rot); g.translate(x, 0, z); g.computeVertexNormals(); return g;
  };
  stones.add(slab(STEP_STONE[0], STEP_STONE[1], STEP_STONE[2], STEP_STONE[3], 0.3, 0.0, 0.08, 11), v => scl(lin(0xbab3a6), v.y < -0.02 ? 0.7 : 1), 0.6);
  STEPS.forEach((s, i) => stones.add(slab(s[0], s[1], s[2], s[2] * 0.85, 0.16, GROUND_Y + 0.05, s[3], 30 + i), stoneCol(0.98, i + 3), 0.6));
  // rocks round the pond (a few larger, set into the moss) and two low boulders
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2 + 0.3 * rnd(), rx = POND.rx * (1.02 + 0.06 * rnd()), rz = POND.rz * (1.02 + 0.06 * rnd());
    const x = POND.cx + Math.cos(a) * rx, z = POND.cz + Math.sin(a) * rz, r = 0.13 + 0.14 * rnd() * (i % 5 === 0 ? 2 : 1);
    const g = new THREE.IcosahedronGeometry(1, 1); const p = g.attributes.position, v = new V3();
    for (let q = 0; q < p.count; q++) { v.fromBufferAttribute(p, q); const n = 0.8 + 0.35 * nA(v.x * 2 + i, v.z * 2 + v.y, 4096); p.setXYZ(q, v.x * r * n * 1.3, Math.max(-0.4, v.y) * r * n * 0.7, v.z * r * n); }
    g.rotateY(a); g.translate(x, POND.y + r * 0.2, z); g.computeVertexNormals(); stones.add(g, stoneCol(0.92, i + 50), 0.5);
  }
  for (const [x, z, r, s] of [[2.6, -7.4, 0.55, 71], [3.4, -6.9, 0.32, 72], [-6.2, -9.6, 0.5, 73], [4.9, -3.2, 0.3, 74]]) {
    const g = new THREE.IcosahedronGeometry(1, 2); const p = g.attributes.position, v = new V3();
    for (let q = 0; q < p.count; q++) { v.fromBufferAttribute(p, q); const n = 0.82 + 0.3 * fbm(nC, v.x * 1.5 + s, v.z * 1.5 + v.y, 4096, 2); p.setXYZ(q, v.x * r * n * 1.25, Math.max(-0.3, v.y) * r * n * 0.75, v.z * r * n); }
    g.translate(x, GROUND_Y + r * 0.15, z); g.computeVertexNormals(); stones.add(g, stoneCol(0.95, s), 0.6);
  }
  // stone lantern (left of the pond, clear of the butterfly path)
  {
    const LX = -5.3, LZ = -4.5, y0 = GROUND_Y, lc = stoneCol(1.02, 90);
    const lathe = (pts, seg, y) => { const g = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg); g.translate(LX, y, LZ); return g; };
    stones.add(lathe([[0.0, 0], [0.26, 0], [0.26, 0.08], [0.2, 0.12], [0.0, 0.12]], 6, y0), lc, 0.4);
    stones.add(lathe([[0.075, 0], [0.075, 0.55], [0.0, 0.55]], 10, y0 + 0.12), lc, 0.4);
    stones.add(lathe([[0.0, 0], [0.22, 0], [0.24, 0.06], [0.16, 0.1], [0.0, 0.1]], 6, y0 + 0.67), lc, 0.4);
    stones.add(box(0.26, 0.24, 0.26, LX, y0 + 0.89, LZ, 0, 0.5), lc, 0.4);
    stones.add(lathe([[0.0, 0], [0.36, 0], [0.36, 0.03], [0.2, 0.17], [0.05, 0.24], [0.0, 0.25]], 6, y0 + 1.01), lc, 0.4);
    stones.add(lathe([[0.0, 0], [0.05, 0], [0.065, 0.06], [0.04, 0.12], [0.0, 0.14]], 8, y0 + 1.25), lc, 0.4);
    // the light window: a dark opening (two dark panels on the faces)
    stones.add(box(0.16, 0.14, 0.27, LX, y0 + 0.9, LZ, 0, 0.5), () => lin(0x2a2724), 0.4);
  }
  { const m = new THREE.Mesh(stones.merge(), mat.stone); m.castShadow = m.receiveShadow = true; add(m, 'stones'); }

  /* ---------- the pavilion: veranda, posts, beams, shoji, roof; the chimes frame ---------- */
  const wood = Bag(), plaster = Bag(), roof = Bag(), shoji = Bag();
  const W = lin(0xe8dccb), Wd = lin(0x9a8a78), Wdk = lin(0x3a342e);
  const H = HOUSE;
  // floor boards along x, small gaps; a fascia board on the front edge; dark void under the floor
  for (let zb = H.edge; zb < H.zf - 0.01; zb += 0.155) {
    const w = Math.min(0.15, H.zf - zb), r = 0.92 + 0.12 * rnd();
    wood.add(box(H.x1 - H.x0, 0.04, w - 0.004, (H.x0 + H.x1) / 2, H.floor - 0.02, zb + w / 2), scl(W, r), 1.6);
  }
  wood.add(box(H.x1 - H.x0 + 0.02, 0.13, 0.04, (H.x0 + H.x1) / 2, H.floor - 0.085, H.edge + 0.01), scl(Wd, 0.9), 1.6);
  wood.add(box(H.x1 - H.x0 - 0.1, 0.32, 0.02, (H.x0 + H.x1) / 2, (H.floor - 0.15 + GROUND_Y) / 2, H.edge + 0.12), Wdk, 1.6);   // shadowed void under the floor
  for (const x of [H.x0 + 0.05, H.x1 - 0.05]) wood.add(box(0.02, 0.32, H.zf - H.edge, x, (H.floor - 0.15 + GROUND_Y) / 2, (H.edge + H.zf) / 2 + 0.12), Wdk, 1.6);
  // posts: two on the veranda's outer edge, two at the house front, two at the back
  const post = (x, z, y0, y1, s = 0.12) => wood.add(box(s, y1 - y0, s, x, (y0 + y1) / 2, z), v => scl(Wd, 0.95 + 0.1 * Math.sin(v.y * 3)), 1);
  post(H.x0 + 0.06, H.edge + 0.08, GROUND_Y, H.eave - 0.12); post(H.x1 - 0.06, H.edge + 0.08, GROUND_Y, H.eave - 0.12);
  for (const x of [H.x0 + 0.06, H.x1 - 0.06]) { post(x, H.zf, H.floor, H.eave - 0.12); post(x, H.zb, GROUND_Y, H.eave - 0.12); }
  // beams: eave beam over the veranda edge, lintel over the shoji
  wood.add(box(H.x1 - H.x0 + 0.5, 0.16, 0.13, (H.x0 + H.x1) / 2, H.eave - 0.2, H.edge + 0.08), Wd, 1.6);
  wood.add(box(H.x1 - H.x0, 0.1, 0.1, (H.x0 + H.x1) / 2, 2.25, H.zf), Wd, 1.6);
  // ceiling of the veranda (boards seen from below), rafter ends
  wood.add(box(H.x1 - H.x0 + 2 * H.ox, 0.02, H.zf - H.edge + H.ozF, (H.x0 + H.x1) / 2, H.eave - 0.11, (H.edge - H.ozF + 0.3 + H.zf) / 2 - 0.15), scl(W, 1.0), 2);
  for (let x = H.x0 - H.ox + 0.1; x < H.x1 + H.ox; x += 0.42) wood.add(box(0.06, 0.08, H.ozF + 0.5, x, H.eave - 0.06, H.edge - H.ozF / 2 + 0.1), scl(Wd, 0.85), 1);
  // the house front: shoji panels between the posts, plaster above the lintel and on the sides and back
  {
    const n = Math.round((H.x1 - H.x0) / 0.9), pw = (H.x1 - H.x0 - 0.12) / n;
    for (let i = 0; i < n; i++) {
      const g = new THREE.PlaneGeometry(pw - 0.01, 1.75); g.rotateY(Math.PI); g.translate(H.x0 + 0.06 + pw * (i + 0.5), H.floor + 0.875, H.zf - 0.01);
      // the panel faces the garden (-z); flip so its front faces the seat
      g.rotateY(0); const uv = g.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setXY(q, uv.getX(q), uv.getY(q)); shoji.list.push(g);
      wood.add(box(0.035, 1.78, 0.04, H.x0 + 0.06 + pw * i, H.floor + 0.88, H.zf - 0.02), Wd, 1);
    }
    plaster.add(box(H.x1 - H.x0, H.eave - 2.3, 0.08, (H.x0 + H.x1) / 2, (2.3 + H.eave) / 2 - 0.05, H.zf + 0.02), lin(0xe4ddcf), 1.5);
    for (const x of [H.x0, H.x1]) plaster.add(box(0.1, H.eave - GROUND_Y, H.zb - H.zf, x, (H.eave + GROUND_Y) / 2, (H.zf + H.zb) / 2), lin(0xe0d8c8), 1.5);
    plaster.add(box(H.x1 - H.x0, H.eave - GROUND_Y, 0.1, (H.x0 + H.x1) / 2, (H.eave + GROUND_Y) / 2, H.zb), lin(0xe0d8c8), 1.5);
    plaster.add(box(H.x1 - H.x0 + 0.2, 0.5, H.zb - H.zf + 0.2, (H.x0 + H.x1) / 2, H.floor - 0.25 + 0.02, (H.zf + H.zb) / 2), lin(0x9a948a), 1.5);   // stone base of the house
  }
  // hip roof: four sloping faces of dark grey tile with ribs, eaves overhanging the posts; a ridge on top
  const roofHip = (x0, x1, z0, z1, ye, pitch, colTop, ribs = true) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, rise = Math.min(hx, hz) * Math.tan(pitch), rl = Math.max(0, hx - hz), rz = Math.max(0, hz - hx);
    const A = [x0, ye, z0], B = [x1, ye, z0], C = [x1, ye, z1], D = [x0, ye, z1], R0 = [cx - rl, ye + rise, cz - rz], R1 = [cx + rl, ye + rise, cz + rz];
    const P = [A, B, R1, R0, B, C, R1, C, D, R0, R1, D, A, R0, D].length && null;
    const tri = [...A, ...R1, ...B, ...A, ...R0, ...R1, ...B, ...R1, ...C, ...C, ...R1, ...R0, ...C, ...R0, ...D, ...D, ...R0, ...A];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); g.computeVertexNormals();
    // make sure the faces point up/out
    const nn = g.attributes.normal; let flip = false; for (let i = 0; i < nn.count; i++) if (nn.getY(i) < 0) flip = true;
    if (flip) { const p = g.attributes.position.array; for (let t = 0; t < p.length; t += 9) for (let k = 0; k < 3; k++) { const s = p[t + 3 + k]; p[t + 3 + k] = p[t + 6 + k]; p[t + 6 + k] = s; } g.computeVertexNormals(); }
    roof.add(g, v => scl(colTop, 0.85 + 0.15 * (ribs ? 0.5 + 0.5 * Math.sin((v.x + v.z) * 40) : 1)), 1);
    // the eave's thickness: a fascia band all round
    roof.add(box(x1 - x0 + 0.04, 0.12, 0.05, cx, ye - 0.06, z0), lin(0x4a4642), 1); roof.add(box(x1 - x0 + 0.04, 0.12, 0.05, cx, ye - 0.06, z1), lin(0x4a4642), 1);
    roof.add(box(0.05, 0.12, z1 - z0, x0, ye - 0.06, cz), lin(0x4a4642), 1); roof.add(box(0.05, 0.12, z1 - z0, x1, ye - 0.06, cz), lin(0x4a4642), 1);
    if (rl > 0 || rz > 0) roof.add(box(rl * 2 + 0.3 + (rz ? 0.12 : 0), 0.12, (rz ? rz * 2 + 0.3 : 0.12), cx, ye + rise + 0.04, cz), lin(0x3c3a37), 1);
    void P;
  };
  roofHip(H.x0 - H.ox, H.x1 + H.ox, H.edge - H.ozF, H.zb + 0.8, H.eave, 0.46, lin(0x5b5955));
  // the chimes frame: two posts and a beam with a small roof, standing in the gravel behind right
  {
    const CP = ctx.CHIME_POS, y1 = 2.36;
    post(CP.x - 0.8, CP.z, GROUND_Y, y1 + 0.28, 0.11); post(CP.x + 0.8, CP.z, GROUND_Y, y1 + 0.28, 0.11);
    wood.add(box(1.9, 0.09, 0.1, CP.x, y1 + 0.045, CP.z), Wd, 1);
    wood.add(box(1.9, 0.08, 0.08, CP.x, y1 + 0.32, CP.z), Wd, 1);
    roofHip(CP.x - 1.15, CP.x + 1.15, CP.z - 0.42, CP.z + 0.42, y1 + 0.4, 0.5, lin(0x5b5955));
  }

  /* ---------- the courtyard walls: plaster with a tiled coping; a low bamboo fence in front of the far wall ---------- */
  {
    const WH = 2.05, segs = [[-11, -13, 11, -13], [11, -13, 11, 9], [-11, -13, -11, 9], [-11, 9, 11, 9]];
    for (const [ax, az, bx, bz] of segs) {
      const L = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax), cx = (ax + bx) / 2, cz = (az + bz) / 2;
      const g = new THREE.BoxGeometry(L, WH - GROUND_Y + 0.1, 0.3); g.rotateY(-ang); g.translate(cx, (WH + GROUND_Y - 0.1) / 2, cz);
      plaster.add(g, v => scl(lin(0xd9d0bf), 0.9 + 0.1 * sm((v.y - 0.2) / 0.6) - 0.08 * (1 - sm((v.y - GROUND_Y) / 0.5))), 2.2);
      // a row of round end tiles under the coping, on the garden side
      { const nx = -(bz - az) / L, nz = (bx - ax) / L, sg = (nx * -cx + nz * -cz) > 0 ? 1 : -1, n = Math.floor(L / 0.3);
        for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, tx = ax + (bx - ax) * f + nx * sg * 0.27, tz = az + (bz - az) * f + nz * sg * 0.27; if (Math.hypot(tx, tz) > 15) continue; const t = new THREE.CylinderGeometry(0.055, 0.055, 0.07, 8); t.rotateX(Math.PI / 2); t.rotateY(Math.atan2(nx * sg, nz * sg)); t.translate(tx, WH + 0.03, tz); roof.add(t, lin(0x504d48), 1); } }
      const c = new THREE.BoxGeometry(L + 0.3, 0.1, 0.55); c.rotateY(-ang); c.translate(cx, WH + 0.04, cz); roof.add(c, lin(0x45433f), 1);
      const r2 = new THREE.BoxGeometry(L + 0.3, 0.12, 0.16); r2.rotateY(-ang); r2.translate(cx, WH + 0.14, cz); roof.add(r2, lin(0x3a3835), 1);
      // a dark plinth line
      const pl = new THREE.BoxGeometry(L, 0.28, 0.32); pl.rotateY(-ang); pl.translate(cx, GROUND_Y + 0.12, cz); plaster.add(pl, lin(0x8e877b), 1.2);
    }
  }
  { const m = new THREE.Mesh(wood.merge(), mat.wood); m.castShadow = m.receiveShadow = true; add(m, 'wood'); }
  { const m = new THREE.Mesh(plaster.merge(), mat.plaster); m.castShadow = m.receiveShadow = true; add(m, 'plaster'); }
  { const m = new THREE.Mesh(roof.merge(), mat.roof); m.castShadow = m.receiveShadow = true; add(m, 'roof'); }
  {
    shoji.list.forEach((g, i) => { shoji.list[i] = g.index ? g.toNonIndexed() : g; });
    let n = 0; for (const g of shoji.list) n += g.attributes.position.count;
    const geo = new THREE.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0, u = 0;
    for (const g of shoji.list) { P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); U.set(g.attributes.uv.array, u); o += g.attributes.position.array.length; u += g.attributes.uv.array.length; }
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    const m = new THREE.Mesh(geo, mat.shoji); m.receiveShadow = true; add(m, 'shoji');
  }

  /* ---------- clipped shrubs (karikomi): rounded mounds of small leaves ---------- */
  {
    const sh = Bag(), base = lin(0x8a9a72);
    const mound = (x, z, rx, ry, rz, seed) => {
      const g = new THREE.SphereGeometry(1, LOW ? 14 : 20, LOW ? 8 : 12, 0, Math.PI * 2, 0, Math.PI * 0.62); const p = g.attributes.position, v = new V3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + 0.06 * nB(v.x * 3 + seed, v.z * 3 + v.y * 2, 4096); p.setXYZ(i, v.x * rx * n, (v.y - 0.37) * ry * n * 1.6, v.z * rz * n); }
      g.translate(x, GROUND_Y, z); g.computeVertexNormals();
      sh.add(g, v => scl(base, (0.6 + 0.45 * sm((v.y - GROUND_Y) / (ry * 0.9))) * (0.92 + 0.12 * nA(v.x * 2 + seed, v.z * 2, 4096))), 0.7);
    };
    for (const [x, z, r, h, s] of SHRUBS)
      mound(x, z, r, h, r * 0.9, s);
    const m = new THREE.Mesh(sh.merge(), mat.shrub); m.castShadow = m.receiveShadow = true; add(m, 'shrubs');
    // a skin of small leaf sprigs over each mound, so the outline is leafy and not a smooth dome
    const per = LOW ? 60 : 150, card = new THREE.PlaneGeometry(1, 1), lm = stdMat({ map: ctx.A.leaf_small, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1, alphaToCoverage: true });
    const im = new THREE.InstancedMesh(card, lm, per * SHRUBS.length), ob = new THREE.Object3D(), cc = new THREE.Color(), rl = mulberry32(5150); let k = 0;
    for (const [x, z, r, h, s] of SHRUBS) for (let i = 0; i < per; i++) {
      const a = rl() * Math.PI * 2, e = Math.asin(0.02 + 0.96 * rl()), nx = Math.cos(a) * Math.cos(e), ny = Math.sin(e), nz = Math.sin(a) * Math.cos(e), wob = 1.0 + 0.05 * rl();
      ob.position.set(x + nx * r * wob, GROUND_Y + Math.max(0.03, (ny * 0.63 + 0.0) * h * 1.6 * wob), z + nz * r * 0.9 * wob); ob.lookAt(ob.position.x + nx + (rl() - 0.5) * 0.9, ob.position.y + ny + 0.5 + (rl() - 0.5) * 0.7, ob.position.z + nz + (rl() - 0.5) * 0.9);
      ob.rotateZ(rl() * 6.28); ob.scale.setScalar(0.15 + 0.09 * rl()); ob.updateMatrix(); im.setMatrixAt(k, ob.matrix); const q = (0.75 + 0.5 * rl()) * (0.6 + 0.5 * ny); im.setColorAt(k, cc.setRGB(0.85 * q, 0.95 * q, 0.62 * q)); k++; void s;
    }
    im.castShadow = false; im.receiveShadow = true; add(im, 'shrub leaves');
  }
  /* ---------- sedge and fern-like tufts: at the pond's edge, at the feet of stones and walls ---------- */
  {
    const off = [], shp = [], tnt = [], rt = mulberry32(6161);
    const put = (x, z, hgt, dark) => { if (z > -1.2 && Math.abs(x) < 4.6 && z < 6) return; if (gravelAt(x, z) > 0.3) return; if (STEPS.some(s => Math.hypot(x - s[0], z - s[1]) < s[2] + 0.1)) return;
      const k = 0.8 + 0.4 * rt(); off.push(x, GROUND_Y + 0.01, z); shp.push(0.02, hgt * (0.7 + 0.6 * rt()), rt() * 3.14, rt() * 6.28); tnt.push(0.075 * k * dark, 0.13 * k * dark, 0.035 * k * dark); };
    for (let i = 0; i < 150; i++) { const a = rt() * 6.28, q = 1.1 + 0.22 * rt(); if (Math.sin(a * 3 + 1) < -0.2) continue; put(POND.cx + Math.cos(a) * POND.rx * q, POND.cz + Math.sin(a) * POND.rz * q, 0.24, 1); }
    for (let i = 0; i < 420; i++) { const side = rt() < 0.6 ? 0 : rt() < 0.5 ? 1 : 2, u = rt(); if (fbm(nA, u * 9 + side * 7, 2.2, 4096, 2) < 0.47) continue; const w = 0.25 + 0.35 * rt(); side === 0 ? put(-10.5 + 21 * u, -13 + w, 0.3, 0.8) : put(side === 1 ? -11 + w : 11 - w, -12.5 + 20 * u, 0.3, 0.8); }
    for (const [x, z, r] of [[2.6, -7.4, 0.62], [3.4, -6.9, 0.4], [-6.2, -9.6, 0.6], [-5.3, -4.5, 0.3]]) for (let i = 0; i < 9; i++) { const a = rt() * 6.28; put(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.18, 1); }
    ctx.tufts(group, { off, shp, tnt }, { every: 1, width: 0.3, height: 1.2 }); stats.meshes.push('sedge');
  }

  /* ---------- trees (the core's tree maker, one call: trunks + two leaf meshes) ---------- */
  {
    const CN = LOW ? 0.55 : 1;
    const veg = ctx.vegetation(group, ({ tree }) => {
      tree(-7.35, 1.15, 1.15, 611, Math.round(420 * CN), false, 'round', GROUND_Y);   // holds the left bird call (-7, 3.8, 1)
      tree(8.35, -6.25, 1.12, 612, Math.round(420 * CN), false, 'round', GROUND_Y);   // holds the right bird call (8, 3.8, -6)
      tree(-8.4, -10.6, 0.95, 613, Math.round(300 * CN), false, 'holm', GROUND_Y);
      tree(6.0, -11.4, 0.85, 614, Math.round(260 * CN), false, 'cone', GROUND_Y);
      tree(-9.0, 6.4, 1.0, 615, Math.round(300 * CN), false, 'holm', GROUND_Y);
      tree(9.2, 7.0, 0.9, 616, Math.round(260 * CN), false, 'round', GROUND_Y);
      // beyond the walls: a band of crowns that closes the view (cheap, far-type trees)
      const rr = mulberry32(77);
      for (let i = 0; i < (LOW ? 16 : 26); i++) {
        const a = i / (LOW ? 16 : 26) * Math.PI * 2 + rr() * 0.2, r = 15 + rr() * 7, x = Math.sin(a) * r, z = -Math.cos(a) * r;
        if (Math.hypot(x, z) < 14) continue;
        tree(x, z, 0.95 + rr() * 0.4, 700 + i, LOW ? 70 : 110, true, ['round', 'holm', 'cone', 'tall'][i % 4], GROUND_Y + (r - 16) * 0.03);
      }
    });
    veg.children.forEach((c, i) => stats.meshes.push('veg' + i));
  }

  return { stats, mat };
}
