// Synchronization (SOMA-C-T03A) with a scene of its own: the flock of its script, over a shallow lake.
//
// The script: "Think of the last time you watched a flock of birds in flight. Hundreds of individuals, turning as one ...
// We often experience our days as fragmented ... small, careful adjustments until the timing clicks into place."
// So: one fluid shape at first; then every bird on its own path and in its own time; then, in small steps, together again.
// Every position is a function of session time only (no simulation), so any moment can be shown again exactly.
import * as THREE from '../../vendor/three.module.js';
import { mergeAll, paint } from './patience_seed_place.js';
import { dressLand } from './control_dressing.js';
const V3 = THREE.Vector3;
const clamp01 = x => Math.min(1, Math.max(0, x)), smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const seg = (u, a, b) => smooth((u - a) / (b - a));

/* ---------- How much the birds share one timing (0 to 1), in base seconds of the 120 s session ----------
   Lines of C-T03A: flock 9.9-37 s, "fragmented" 44 s, "gears ... not quite catching" 62 s, "small, careful adjustments until the
   timing clicks into place" 73 s, "begin to align" 82 s, "synchronized" 87 s. */
export function together(b) {
  const falling = 1 - seg(b, 41, 54);
  const steps = 0.34 * seg(b, 74, 77) + 0.30 * seg(b, 79, 82.5) + 0.36 * seg(b, 84, 91);
  return Math.max(falling, steps);
}

export const LAKE = { y: -0.55, z0: -10.5 };   // water level; the near shore runs about 10 m in front of the seat
const shoreOf = x => LAKE.z0 - 1.6 * Math.sin(x * 0.07 + 0.6) - 0.9 * Math.sin(x * 0.19 + 2.1);
const FAR_SHORE = x => -205 - 22 * Math.sin(x * 0.011 + 1.0);

// Open country for the scenes of the control themes: a grassy bank with a lake, or (lake: false) a meadow. keep(x, z): no grass here.
export function buildLand(ctx, group, { lake = true, keep = null, seat = true, airfield = false } = {}) {
  const shore = lake ? shoreOf : () => -150;   // without a lake the meadow runs on to the far fields
  const { stdMat, Q, M, T } = ctx, { mulberry32, fbm, nA, nB, nC, canvasToTex } = ctx.helpers, LOW = (Q.leaves || 1) < 0.9;
  const H = (x, z) => {
    const near = z - shore(x), far = FAR_SHORE(x) - z, r = Math.hypot(x, z);
    let y = near > 0 ? (lake ? -0.66 + 0.66 * smooth(near / 8) : 0) : far > 0 ? (lake ? -0.62 : 0) + 0.035 * far + 0.00006 * far * far : lake ? -1.2 : 0;
    if (near > 0) y += (fbm(nB, x * 0.08 + 3, z * 0.08 + 8, 4096, 3) - 0.5) * 0.7 * smooth((r - 4) / 12);
    if (far > 0) y += (fbm(nA, x * 0.006 + 2, z * 0.006 + 5, 4096, 3) - 0.5) * 26 * smooth(far / 260);
    if (z > 20) y += 0.02 * (z - 20);
    return Math.min(y, 90);
  };
  const C = h => new THREE.Color(h), A = C(0x5f7a3c), DRY = C(0x93965a), WET = C(0x4f5a38), MUD = C(0x5d5444), FAR = C(0x6c7a5e), HILL = C(0x84928f), c = new THREE.Color();
  {
    const RINGS = LOW ? 56 : 72, SEGS = LOW ? 112 : 160, RMAX = 1800, pos = [], col = [], uv = [], idx = [];
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SEGS; j++) {
      const rr = i ? RMAX * Math.pow(i / RINGS, 2.35) : 0, a = (j + (i % 2) * 0.5) / SEGS * Math.PI * 2, x = Math.sin(a) * rr, z = Math.cos(a) * rr, near = z - shore(x);
      pos.push(x, H(x, z), z); uv.push(x * 0.45, z * 0.45);
      const n = fbm(nA, x * 0.05 + 40, z * 0.05 + 40, 64, 3); c.copy(A).lerp(DRY, clamp01((n - 0.42) * 2.4)).multiplyScalar(0.9 + 0.2 * nC(x * 0.4 + 5, z * 0.4 + 5, 64));
      if (lake && near > 0) c.lerp(WET, 0.8 * (1 - smooth(near / 6))); if (lake && Math.abs(near) < 1.6) c.lerp(MUD, 0.7 * (1 - Math.abs(near) / 1.6));
      c.lerp(FAR, 0.8 * smooth((rr - 25) / 160)); c.lerp(HILL, 0.85 * smooth((rr - 260) / 900)); col.push(c.r, c.g, c.b);
    }
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEGS; j++) { const a = i * SEGS + j, b = i * SEGS + (j + 1) % SEGS, d = a + SEGS, e = b + SEGS; if (!i) idx.push(a, d, e); else idx.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { const q = g.index.array; for (let k = 0; k < q.length; k += 3) { const t = q[k + 1]; q[k + 1] = q[k + 2]; q[k + 2] = t; } g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, ctx.terrainHook(stdMat({ vertexColors: true, roughness: 1 }), { forest: 1, fields: 1 })); m.receiveShadow = true; group.add(m);
  }
  /* The lake: sky colour by angle (pale far away, deeper near the shore) with slow ripples; it follows the light and the haze */
  const water = new THREE.ShaderMaterial({ uniforms: { uT: ctx.U.time, uDim: ctx.skyDome.uniforms.uDim, uSun: { value: ctx.SUN_DIR } },
    vertexShader: 'varying vec3 vP; void main() { vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 ); }',
    fragmentShader: `varying vec3 vP; uniform float uT, uDim; uniform vec3 uSun;
      float h( vec2 p ) { float a = p.x * 0.9 + p.y * 0.45, b = p.y * 1.3 - p.x * 0.6; return 0.8 * sin( a * 1.7 + uT * 0.7 + 1.3 * sin( b * 0.53 ) ) * sin( b * 1.9 - uT * 0.6 + 1.1 * sin( a * 0.41 ) ) + 0.45 * sin( p.x * 2.9 - p.y * 3.3 - uT * 1.1 + 0.9 * sin( b * 0.9 ) ) + 0.3 * sin( p.x * 4.3 + p.y * 5.7 + uT * 1.5 + 1.2 * sin( a * 1.3 ) ); }
      void main() { vec3 v = cameraPosition - vP; float d = length( v ); v /= d; float f = clamp( 26.0 / d, 0.0, 1.0 ); vec2 p = vP.xz * vec2( 0.55, 1.0 );
        vec3 n = normalize( vec3( ( h( p + vec2( 0.05, 0.0 ) ) - h( p ) ) * 0.13 * f, 1.0, ( h( p + vec2( 0.0, 0.05 ) ) - h( p ) ) * 0.13 * f ) );
        float fr = 0.03 + 0.97 * pow( 1.0 - clamp( dot( n, v ), 0.0, 1.0 ), 4.0 ); vec3 r = reflect( -v, n );
        vec3 sky = mix( vec3( 0.40, 0.50, 0.58 ), vec3( 0.07, 0.15, 0.30 ), clamp( r.y * 2.4, 0.0, 1.0 ) ), deep = vec3( 0.030, 0.055, 0.055 );
        sky = mix( vec3( 0.085, 0.125, 0.07 ), sky, smoothstep( 0.0, 0.16, r.y ) );   // the far bank in the water
        vec3 c = mix( deep, sky, fr ) + vec3( 1.0, 0.92, 0.78 ) * 1.4 * pow( max( dot( r, normalize( uSun ) ), 0.0 ), 340.0 );
        c = mix( c, vec3( 0.38, 0.46, 0.52 ), clamp( ( d - 60.0 ) / 420.0, 0.0, 0.5 ) ); gl_FragColor = vec4( c * uDim, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  if (lake) { const g = new THREE.PlaneGeometry(900, 260, 1, 1).rotateX(-Math.PI / 2); g.translate(0, LAKE.y, -135); const m = new THREE.Mesh(g, water); m.receiveShadow = false; group.add(m); }
  /* Grass on the bank, reeds along the water */
  {
    const r = mulberry32(411), off = [], shp = [], tnt = [], N = LOW ? 8000 : 21000; let n = 0, k = 0;
    while (n < N && k++ < N * 5) { const rr = 0.7 + Math.pow(r(), 0.7) * 24, a = r() * Math.PI * 2, x = Math.sin(a) * rr, z = Math.cos(a) * rr; if (z - shore(x) < 0.9 || (Math.abs(x) < 1.1 && z > -0.3 && z < 0.6) || (keep && keep(x, z))) continue;
      off.push(x, H(x, z), z); shp.push(0.009 + r() * 0.006, (0.06 + r() * 0.1) * (0.7 + 0.7 * fbm(nB, x * 0.3, z * 0.3, 64, 2)), r() * Math.PI, r() * 6.28); const d = clamp01((fbm(nA, x * 0.05 + 40, z * 0.05 + 40, 64, 3) - 0.42) * 2.4), s = 0.85 + 0.3 * r(); tnt.push((0.12 + 0.16 * d) * s, (0.19 + 0.09 * d) * s, (0.055 + 0.05 * d) * s); n++; }
    ctx.tufts(group, { off, shp, tnt }, { every: 1, width: 0.26, height: 1.3 });
    if (lake) { const o2 = [], s2 = [], t2 = []; for (let i = 0; i < (LOW ? 1500 : 3600); i++) { const x = (r() - 0.5) * 90, z = shore(x) + (r() - 0.6) * 3.6; if (x > -8.2 && x < -2.6 || Math.abs(x) < 9 && r() < 0.7 || fbm(nC, x * 0.12 + 4, 3, 64, 2) < 0.47) continue; o2.push(x, Math.max(H(x, z), LAKE.y - 0.2), z); s2.push(0.010 + r() * 0.008, (0.35 + r() * 0.75) * (0.7 + 0.6 * fbm(nB, x * 0.2, 7, 64, 2)), r() * Math.PI, r() * 6.28); const s = 0.8 + 0.4 * r(); t2.push(0.21 * s, 0.25 * s, 0.09 * s); }
    ctx.tufts(group, { off: o2, shp: s2, tnt: t2 }, { every: 1, width: 0.3, height: 1.2 }); }
  }
  /* Trees that hold the two bird calls, a few at the back, a bench and the post of the chimes */
  ctx.vegetation(group, ({ tree }) => { const S = LOW ? 0.6 : 1; tree(-7.0, 1.0, 0.95, 11, Math.round(380 * S), false, 'round'); tree(8.0, -6.0, 0.95, 23, Math.round(380 * S), false, 'round'); tree(-12.5, 6.5, 1.0, 37, Math.round(280 * S), false, 'oak'); tree(12.5, 4.5, 1.0, 41, Math.round(280 * S), false, 'oak'); tree(2.0, 13, 1.1, 53, Math.round(260 * S), false, 'round');
    const r = mulberry32(9); for (let i = 0; i < (LOW ? 14 : 30); i++) { const x = (r() - 0.5) * 520, z = FAR_SHORE(x) - 8 - 60 * r(); tree(x, z, 1.4 + r() * 0.9, 500 + i, 46, true, r() < 0.5 ? 'round' : 'oak', H(x, z)); } });
  dressLand(ctx, group, { lake, H, shore, keep, water: LAKE.y, airfield });
  const wood = [], box = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.translate(x, y, z); wood.push(g.toNonIndexed()); };
  if (seat) { box(1.9, 0.06, 0.2, 0, 0.45, -0.02); box(1.9, 0.06, 0.2, 0, 0.452, 0.19); for (const s of [-0.72, 0.72]) { box(0.1, 0.42, 0.1, s, 0.21, -0.04); box(0.1, 0.42, 0.1, s, 0.21, 0.24); box(0.09, 0.62, 0.09, s, 0.72, 0.36, -0.16); } box(1.9, 0.12, 0.05, 0, 0.74, 0.4, -0.16); box(1.9, 0.12, 0.05, 0, 0.92, 0.43, -0.16); }
  { const P = ctx.CHIME_POS; box(0.13, 2.95, 0.13, P.x + 0.72, 1.4, P.z); box(0.86, 0.07, 0.08, P.x + 0.36, 2.37, P.z); }
  { const m = new THREE.Mesh(mergeAll(wood), M.wood); m.castShadow = m.receiveShadow = true; group.add(m); }
}

/* ---------- The flock ---------- */
export function buildBirds(ctx, group) {
  const LOW = (ctx.Q.leaves || 1) < 0.9, N = LOW ? 340 : 520, { mulberry32 } = ctx.helpers, r = mulberry32(1203);
  // one bird: a slim body and two wings that bend at the root; flapping is done on the graphics card from the time and a phase
  const L = [], tri = (...p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); L.push(g); };
  const nose = [0, 0, 0.17], tail = [0, 0.01, -0.21], up = [0, 0.035, 0.02], lo = [0, -0.035, 0.03], a = [0.04, 0, 0.02], b = [-0.04, 0, 0.02];
  for (const [p, q] of [[a, up], [up, b], [b, lo], [lo, a]]) { tri(nose, p, q); tri(tail, q, p); }
  tri([0, 0.01, -0.13], [0.05, 0.01, -0.27], [-0.05, 0.01, -0.27]);
  for (const s of [1, -1]) { const w1 = [0.03 * s, 0.01, 0.09], w2 = [0.03 * s, 0.01, -0.06], m1 = [0.17 * s, 0.015, 0.11], m2 = [0.17 * s, 0.015, -0.03], t = [0.40 * s, 0.01, -0.03]; tri(w1, w2, m1); tri(w2, m2, m1); tri(m1, m2, t); }
  const geo = mergeAll(L); geo.computeVertexNormals();
  const ph = new Float32Array(N), rate = new Float32Array(N); for (let i = 0; i < N; i++) { ph[i] = r() * 6.283; rate[i] = 0.9 + 0.2 * r(); }
  geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1)); geo.setAttribute('aRate', new THREE.InstancedBufferAttribute(rate, 1));
  const uF = { value: 0 }, mat = new THREE.MeshBasicMaterial({ color: 0x2b2a2c, side: THREE.DoubleSide, fog: true });
  mat.onBeforeCompile = sh => { sh.uniforms.uF = uF; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPh, aRate; uniform float uF;').replace('#include <begin_vertex>', `vec3 transformed = vec3( position );
    { float s = sin( uF * 6.2832 * 3.1 * aRate + aPh ), beat = 0.5 + 0.5 * sin( uF * 0.55 * aRate + aPh * 1.7 ), k = abs( transformed.x ) - 0.03; if ( k > 0.0 ) { float an = ( 0.15 + 0.75 * s * mix( 0.35, 1.0, beat ) ) * ( 1.0 + 1.1 * max( k - 0.14, 0.0 ) ); transformed.x = sign( transformed.x ) * ( 0.03 + k * cos( an ) ); transformed.y += k * sin( an ); } }`); };
  const mesh = new THREE.InstancedMesh(geo, mat, N); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh);
  // each bird: its place in the flock, its delay, and a path of its own for the time when nobody shares a rhythm
  const B = []; for (let i = 0; i < N; i++) { let x, y, z; do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; } while (x * x + y * y + z * z > 1); const k = Math.pow(r(), 0.25);
    const an = r() * 6.283, rad = 9 + 17 * r(); B.push({ x, y, z, k, lag: 0.55 * (x * 0.5 + 0.5) + 0.12 * r(), own: { cx: (r() - 0.5) * 74, cy: 9 + 21 * r(), cz: -56 + (r() - 0.5) * 44, r1: rad, r2: rad * (0.5 + 0.5 * r()), w: (0.26 + 0.34 * r()) * (r() < 0.5 ? -1 : 1), p: an, h: 1.5 + 2.5 * r(), wh: 0.3 + 0.5 * r() }, d: r(), s: 1.05 + 0.3 * r() }); }
  // the middle of the flock: a slow, wide figure over the lake
  const mid = (t, o) => o.set(21 * Math.sin(0.205 * t + 0.5) + 6 * Math.sin(0.41 * t), 15.5 + 5 * Math.sin(0.27 * t + 1.1) + 1.6 * Math.sin(0.63 * t), -46 + 10 * Math.sin(0.17 * t + 2.2));
  const c = new V3(), q = new V3(), p0 = new V3(), p1 = new V3(), p2 = new V3(), m4 = new THREE.Matrix4(), X = new V3(), Y = new V3(), Z = new V3(), UP = new V3(0, 1, 0), sc = new V3(), ac = new V3();
  function at(b, t, k, out) {
    const T = t - b.lag; mid(T, c); const h = 1.25 + 0.75 * Math.sin(0.23 * T + 0.4) + 0.12 * T, breathe = 1 + 0.22 * Math.sin(0.33 * T + 0.7), tw = 0.23 * T, cs = Math.cos(h), sn = Math.sin(h);
    // the shape: a long, soft body that stretches, thins and folds as it turns; birds slowly change places inside it
    const u = b.x * Math.cos(tw * 0.35) - b.z * Math.sin(tw * 0.35), w = b.x * Math.sin(tw * 0.35) + b.z * Math.cos(tw * 0.35);
    const lx = 8 * u * (2 - breathe), lz = 16.5 * w * breathe, ly = 4.6 * b.y * (1 + 0.25 * Math.sin(0.5 * T + 2 * w)) + 2.4 * Math.sin(1.5 * w + 0.6 * T);
    out.set(c.x + lx * cs + lz * sn, c.y + ly, c.z - lx * sn + lz * cs);
    if (k < 1) { const o = b.own, a = o.p + o.w * t; q.set(o.cx + o.r1 * Math.cos(a), o.cy + o.h * Math.sin(o.wh * t + o.p), o.cz + o.r2 * Math.sin(a)); out.lerp(q, 1 - k); }
    out.y = Math.max(out.y, 2.2 + 1.5 * b.d); return out;
  }
  // each bird joins in its own moment: the small steps are not taken by all at once
  const share = (b, base) => together(base - 2.2 * (b.d - 0.5));
  const focus = new V3();
  return { mesh, N, focus, at: (i, st, base, out) => at(B[i], st, share(B[i], base), out),
    update(st, base, dBase) {
      uF.value = st; focus.set(0, 0, 0); const e = 0.12;
      for (let i = 0; i < N; i++) { const b = B[i]; at(b, st - e, share(b, base - e * dBase), p0); at(b, st, share(b, base), p1); at(b, st + e, share(b, base + e * dBase), p2); focus.add(p1);
        Z.subVectors(p2, p0).normalize(); ac.copy(p2).add(p0).addScaledVector(p1, -2).multiplyScalar(1 / (e * e)); ac.addScaledVector(Z, -ac.dot(Z)); Y.copy(UP).addScaledVector(ac, 0.085); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X);
        m4.makeBasis(X, Y, Z); m4.scale(sc.setScalar(b.s * 1.5)); m4.setPosition(p1); mesh.setMatrixAt(i, m4); }
      focus.multiplyScalar(1 / N); mesh.instanceMatrix.needsUpdate = true;
    } };
}

export function buildFlock(ctx, parent) {
  const group = new THREE.Group(); parent.add(group); buildLand(ctx, group); const birds = buildBirds(ctx, group);
  return { group, birds, update(st, tl) { birds.update(st, tl ? tl.base(st) : st, tl ? (tl.base(st + 0.2) - tl.base(Math.max(0, st - 0.2))) / Math.min(0.4, st + 0.2) : 1); } };
}
