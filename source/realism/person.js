// A person: one skinned mesh (body, clothes, shoes, hair, eyes) built from MakeHuman's public-domain assets by
// tools/people/build.py. It hangs on the joints of themes/hiker.js, so poses, contacts and timing stay with the rig.
// Fingers and the forearm twist are extra joints that follow the wrist and `grip`.
export function createPerson(ctx, name, J, parent, opts = {}) {
  const { THREE, A } = ctx, buf = A.bin['person_' + name], hl = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  let o = 4 + hl; const pad = n => n + (-n & 3), take = (T, k) => { const a = new T(buf.slice(o, o + h.n * k * T.BYTES_PER_ELEMENT)); o += pad(h.n * k * T.BYTES_PER_ELEMENT); return a; };
  const q = take(Uint16Array, 3), uv = take(Uint16Array, 2), nr = take(Int8Array, 3), bl = take(Int8Array, 3), si = take(Uint8Array, 4), sw = take(Uint8Array, 4), all = new Uint16Array(buf.slice(o, o + h.tri * 6)); o += pad(h.tri * 6);
  const FACES = Object.entries(h.face || {}).map(([k, s]) => { const a = take(Int8Array, 3); return [k, s, a]; });   // small expressions: strain, ease
  // hands: false leaves out the hands (a theme that draws its own, more detailed ones)
  const isHand = i => { let w = 0; for (let k = 0; k < 4; k++) if (/^(wr|f\d)/.test(h.bones[si[i * 4 + k]])) w += sw[i * 4 + k]; return w > 128; }; let idx = all;
  if (opts.hands === false) { const k = []; for (let t = 0; t < all.length; t += 3) if (!(isHand(all[t]) || isHand(all[t + 1]) || isHand(all[t + 2]))) k.push(all[t], all[t + 1], all[t + 2]); idx = new Uint16Array(k); }
  // legs: true keeps only the legs and shoes (the participant's own lap in the first-person scenes)
  if (opts.legs) { const leg = i => { let w = 0; for (let k = 0; k < 4; k++) if (/^(hip|kn|an)/.test(h.bones[si[i * 4 + k]])) w += sw[i * 4 + k]; return w > 110; }; const k = []; for (let t = 0; t < all.length; t += 3) if (leg(all[t]) && leg(all[t + 1]) && leg(all[t + 2])) k.push(all[t], all[t + 1], all[t + 2]); idx = new Uint16Array(k); }
  const pos = new Float32Array(h.n * 3), bk = new Float32Array(h.n * 3); for (let i = 0; i < pos.length; i++) { pos[i] = h.lo[i % 3] + (h.hi[i % 3] - h.lo[i % 3]) * q[i] / 65535; bk[i] = bl[i] / 127 * h.blink; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3, true));
  g.setAttribute('aBlink', new THREE.BufferAttribute(bk, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const uFace = {}; for (const [k, s, a] of FACES) { g.setAttribute('aF_' + k, new THREE.BufferAttribute(a, 3, true)); uFace[k] = { value: 0, s }; }
  // ---- extra joints ----
  const inv = h.inv.map(a => new THREE.Matrix4().fromArray(a)), bind = inv.map(m => m.clone().invert()), at = Object.fromEntries(h.bones.map((b, i) => [b, i]));
  const grip = { L: 0.3, R: 0.3, thumbL: 0.25, thumbR: 0.25, peelL: 0, peelR: 0 }, joints = Object.assign({}, J), Z = new THREE.Vector3(0, 0, 1);
  for (const [s, sd] of [['L', 1], ['R', -1]]) {
    const tw = new THREE.Object3D(), wr = J['wr' + s]; J['el' + s].add(tw); joints['tw' + s] = tw;
    tw.updateMatrix = function () { const w = wr.quaternion, l = Math.hypot(w.y, w.w) || 1, half = Math.atan2(w.y / l, w.w / l) / 1; this.quaternion.set(0, Math.sin(half / 2), 0, Math.cos(half / 2)); this.matrix.compose(this.position, this.quaternion, this.scale); this.matrixWorldNeedsUpdate = true; };
    for (let i = 1; i <= 5; i++) for (let j = 1; j <= 3; j++) {
      const f = new THREE.Object3D(), k = `f${i}${j}${s}`, pk = j === 1 ? 'wr' + s : `f${i}${j - 1}${s}`, rest = inv[at[pk]].clone().multiply(bind[at[k]]); joints[pk].add(f); joints[k] = f;
      const rp = new THREE.Vector3(), rq = new THREE.Quaternion(), rs = new THREE.Vector3(), t = new THREE.Quaternion(); rest.decompose(rp, rq, rs); f.position.copy(rp);
      const amt = i === 1 ? [0.35, 0.55, 0.6][j - 1] : [1.05, 1.25, 0.8][j - 1] * (0.92 + 0.05 * i);
      f.updateMatrix = function () { let c = i === 1 ? grip['thumb' + s] : grip[s]; const pe = grip['peel' + s]; if (pe > 0 && i > 1) { const u = Math.min(1, Math.max(0, pe * 2.2 - (5 - i) * 0.4)); c *= 1 - 0.85 * u * u * (3 - 2 * u); }   // peel: the fingers open one after the other, the little finger first
         this.quaternion.copy(rq).multiply(t.setFromAxisAngle(Z, -sd * amt * c)); this.matrix.compose(this.position, this.quaternion, this.scale); this.matrixWorldNeedsUpdate = true; };
    }
  }
  const uBlink = { value: 0 }, uGaze = { value: new THREE.Vector2() }, uFill = { value: opts.fill ?? 0 }, uHat = { value: 9 };
  { let y = 9; for (let i = 0; i < h.n; i++) if (uv[i * 2] > 32850 && uv[i * 2] < 49050 && uv[i * 2 + 1] < 21800) y = Math.min(y, pos[i * 3 + 1]); if (y < 9) uHat.value = y + 0.008; }   // hair above the brim of a hat is not drawn: it would come through the crown
  // The eyeballs: everything on the 'eyes' tile of the texture sheet. Their centres are found once; the shader turns them.
  const eyeC = [new THREE.Vector3(), new THREE.Vector3()]; { const lo = [[9, 9, 9], [9, 9, 9]], hi = [[-9, -9, -9], [-9, -9, -9]];
    for (let i = 0; i < h.n; i++) if (uv[i * 2] > 57345 && uv[i * 2 + 1] < 21840) { const e = pos[i * 3] > 0 ? 0 : 1; for (let k = 0; k < 3; k++) { lo[e][k] = Math.min(lo[e][k], pos[i * 3 + k]); hi[e][k] = Math.max(hi[e][k], pos[i * 3 + k]); } }
    for (const e of [0, 1]) { const r = (hi[e][0] - lo[e][0]) / 2; eyeC[e].set((lo[e][0] + hi[e][0]) / 2, (lo[e][1] + hi[e][1]) / 2, hi[e][2] - r); } }
  const uSheet = { value: A['person_' + name + '_face'] }, uIris = { value: new THREE.Color(...h.iris) }, eyeR = { value: 0.0125 };
  { let r = 0; for (let i = 0; i < h.n; i++) if (uv[i * 2] > 57345 && uv[i * 2 + 1] < 21840) { const c = eyeC[pos[i * 3] > 0 ? 0 : 1]; r = Math.max(r, pos[i * 3 + 2] - c.z); } if (r) eyeR.value = r; }
  const mat = ctx.natureMat({ map: A['person_' + name], normalMap: A['person_' + name + '_n'], alphaTest: 0.4, side: THREE.DoubleSide, alphaToCoverage: true });
  mat.customProgramCacheKey = () => 'person3-' + Object.keys(uFace).join('-');
  mat.onBeforeCompile = sh => {
    sh.uniforms.uBlink = uBlink; sh.uniforms.uGaze = uGaze; sh.uniforms.uFill = uFill; sh.uniforms.uHat = uHat; sh.uniforms.uSheet = uSheet; sh.uniforms.uIris = uIris; sh.uniforms.uEyeRad = eyeR; sh.uniforms.uEyeL = { value: eyeC[0] }; sh.uniforms.uEyeR = { value: eyeC[1] }; const fk = Object.keys(uFace); for (const k of fk) sh.uniforms['uF_' + k] = uFace[k]; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aBlink; uniform float uBlink; uniform vec2 uGaze; uniform vec3 uEyeL, uEyeR; varying vec3 vRest, vEye; varying float vEdge;' + fk.map(k => `\nattribute vec3 aF_${k}; uniform float uF_${k};`).join('')).replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = position; vEdge = 1.0; vEye = vec3( 0.0 ); bool hairV = uv.x > 0.25 && uv.x < 0.5 && uv.y < 0.3333; if ( hairV ) vEdge = aBlink.x; if ( uv.x > 0.875 && uv.y < 0.3333 ) { vec3 c = position.x > 0.0 ? uEyeL : uEyeR, d = transformed - c; float cy = cos( uGaze.x ), sy = sin( uGaze.x ), cp = cos( uGaze.y ), sp = sin( uGaze.y ); d = vec3( d.x, d.y * cp + d.z * sp, d.z * cp - d.y * sp ); transformed = c + vec3( d.x * cy + d.z * sy, d.y, d.z * cy - d.x * sy ); vEye = transformed - c; }\n if ( ! hairV ) transformed += aBlink * uBlink;' + fk.map(k => `\n transformed += aF_${k} * uF_${k};`).join(''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest, vEye; varying float vEdge; uniform float uFill, uHat, uEyeRad; uniform vec3 uEyeL, uEyeR, uIris; uniform sampler2D uSheet; float gSkin = 0.0, gHead = 0.0, gEye = 0.0, gIris = 0.0, gStrand = 0.5, gEdge = 1.0; vec2 gUv; vec3 gEyeN;
      float hash1( float n ) { return fract( sin( n * 12.9898 ) * 43758.55 ); }`)
      // the close-up sheet (tools/people/face.py): [ face, upright | hair over lashes ]
      .replace('#include <map_fragment>', `#include <map_fragment>
        bool low = vMapUv.y < 0.3333, isHair = low && vMapUv.x > 0.25 && vMapUv.x < 0.5, isLash = low && vMapUv.x > 0.75 && vMapUv.x < 0.875, isEye = low && vMapUv.x > 0.875;
        vec2 px = vec2( vMapUv.x * 4096.0, ( 1.0 - vMapUv.y ) * 3072.0 );
        gUv = vec2( ( 1443.0 - px.y ) * 1.6 / 1744.0, 1.0 - ( px.x - 1440.0 ) * 1.6 / 1024.0 );
        vec2 suv = isHair ? vec2( ( 1232.0 + ( vMapUv.x - 0.25 ) * 2048.0 ) / 1744.0, 0.5 + vMapUv.y * 1.5 ) : isLash ? vec2( ( 1232.0 + ( vMapUv.x - 0.75 ) * 4096.0 ) / 1744.0, ( vMapUv.y - 0.16667 ) * 3.0 ) : gUv;
        vec4 fine = texture2D( uSheet, suv );
        if ( ! low && vMapUv.x < 0.5 ) { gSkin = 1.0; gHead = smoothstep( 1440.0, 1475.0, px.x ) * smoothstep( 673.0, 708.0, px.y ) * smoothstep( 1443.0, 1408.0, px.y ); diffuseColor.rgb = mix( diffuseColor.rgb, fine.rgb, gHead ); }
        if ( isLash ) diffuseColor = vec4( fine.rgb, fine.a * 0.85 );
        if ( isHair ) {
          diffuseColor = fine;
          float an = atan( vRest.x, vRest.z - uEyeL.z + 0.115 ) + 0.006 * sin( vRest.y * 90.0 + 11.0 * vRest.x ), fd = clamp( 1.7 - 120.0 * fwidth( an ), 0.0, 1.0 );
          gStrand = mix( 0.5, 0.65 * hash1( floor( an * 120.0 ) ) + 0.35 * hash1( floor( an * 37.0 ) + 7.0 ), fd );
          gEdge = max( fine.a, smoothstep( 0.012, 0.018, vEdge ) * step( 0.03, fine.a ) ); float e = gEdge - 0.55 * gStrand * gStrand - 0.04; diffuseColor.a = 0.4 + e / max( fwidth( fine.a ) * 1.5, 0.10 );   // strands of different length end at the hairline
          if ( vRest.y > uHat ) discard;
        }
        if ( isEye ) {   // iris, pupil and the shade of the lids are computed: sharp at any distance
          gEye = 1.0; gEyeN = normalize( vRest - ( vRest.x > 0.0 ? uEyeL : uEyeR ) ); float r = acos( clamp( gEyeN.z, -1.0, 1.0 ) ), th = atan( gEyeN.y, gEyeN.x ), aa = fwidth( r ) + 0.012;
          float fib = 0.5 + 0.28 * sin( th * 43.0 + 3.0 * sin( th * 7.0 ) ) + 0.22 * sin( th * 71.0 + r * 30.0 ); gIris = 1.0 - smoothstep( 0.475 - aa, 0.475 + aa, r );
          vec3 ir = uIris * ( 0.62 + 0.75 * fib ) * mix( 1.35, 0.8, smoothstep( 0.2, 0.42, r ) ); ir *= 1.0 - 0.72 * smoothstep( 0.39, 0.475, r ); ir *= smoothstep( 0.175 - aa, 0.175 + aa, r );
          vec3 white = vec3( 0.50, 0.44, 0.40 ) * ( 1.0 - 0.25 * smoothstep( 0.55, 1.0, r ) ); white = mix( white, vec3( 0.42, 0.20, 0.16 ), 0.35 * smoothstep( 0.75, 1.15, r ) );
          float y = vEye.y / uEyeRad; diffuseColor.rgb = mix( white, ir, gIris ) * mix( 0.26, 1.0, smoothstep( 0.46, 0.02, y ) ) * mix( 0.6, 1.0, smoothstep( -0.55, -0.2, y ) );
          diffuseColor.a = 1.0;
        }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        if ( isHair ) { float sheen = pow( 1.0 - abs( dot( normal, normalize( vec3( 0.0, 0.8, 0.6 ) ) ) - 0.55 ), 14.0 ); diffuseColor.rgb = diffuseColor.rgb * ( 0.70 + 0.55 * gStrand ) * mix( 0.8, 1.0, gEdge ) * ( 1.0 + 1.3 * sheen * gStrand ) + vec3( 0.004 ) * sheen; }
        if ( gHead > 0.0 ) {   // pores and wrinkles as relief, taken from the skin itself
          vec2 dx = dFdx( gUv ), dy = dFdy( gUv ); float near = clamp( 1.5 - max( length( dx ), length( dy ) ) * 700.0, 0.0, 1.0 );
          if ( near > 0.0 ) { float h0 = dot( fine.rgb, vec3( 0.333 ) ), hx = dot( textureGrad( uSheet, gUv + dx, dx, dy ).rgb, vec3( 0.333 ) ) - h0, hy = dot( textureGrad( uSheet, gUv + dy, dx, dy ).rgb, vec3( 0.333 ) ) - h0; vec3 sx = dFdx( vViewPosition ), sy = dFdy( vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float dt = dot( sx, r1 ); vec3 g = sign( dt ) * ( hx * r1 + hy * r2 ) * 0.0019 * near * gHead; normal = normalize( abs( dt ) * normal + clamp( g, -0.45 * abs( dt ), 0.45 * abs( dt ) ) ); }
        }`);
    // the relief sheet covers the clothes tile only (right half, top 512 of 768)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', 'vec2 nuv = vec2( vMapUv.x * 2.0 - 1.0, ( vMapUv.y * 768.0 - 256.0 ) / 512.0 );\n if ( nuv.x > 0.0 && nuv.y > 0.0 ) { vec3 mapN = texture2D( normalMap, nuv ).xyz * 2.0 - 1.0; mapN.xy *= 0.9; normal = normalize( tbn * mapN ); }')
      // skin: light passes a little way in, so the shadow edge is soft and warm
      .replace('#include <lights_fragment_end>', `irradiance = mix( vec3( dot( irradiance, vec3( 0.333 ) ) ), irradiance, 0.35 ) * vec3( 1.06, 1.0, 0.95 ) * ( 1.0 + uFill );   // less green bounce on skin and cloth
        #include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        if ( gSkin > 0.5 ) { float nl = dot( geometryNormal, directionalLights[ 0 ].direction ); reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 0.9, 0.42, 0.3 ) * directionalLights[ 0 ].color * 0.06 * smoothstep( -0.45, 0.1, nl ) * ( 1.0 - smoothstep( 0.1, 0.6, nl ) ); }
        if ( gHead + gEye > 0.0 ) {   // the thin film on skin and the wet surface of the eye
          vec3 L0 = directionalLights[ 0 ].direction, V0 = normalize( vViewPosition ), N0 = geometryNormal, H0 = normalize( L0 + V0 ); vec3 sunIn = directionalLights[ 0 ].color * RECIPROCAL_PI * max( dot( N0, L0 ), 0.02 ) * diffuseColor.rgb;
          float open = clamp( dot( reflectedLight.directDiffuse, vec3( 1.0 ) ) / max( dot( sunIn, vec3( 1.0 ) ), 1e-4 ), 0.0, 1.0 ), fr = pow( 1.0 - max( dot( N0, V0 ), 0.0 ), 4.0 );
          vec3 sky0 = irradiance * RECIPROCAL_PI, up = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), Rf = reflect( - V0, N0 );
          if ( gEye > 0.5 ) reflectedLight.directDiffuse += directionalLights[ 0 ].color * open * 1.1 * pow( max( dot( N0, H0 ), 0.0 ), 320.0 ) + sky0 * ( 0.10 * smoothstep( 0.2, 0.9, dot( Rf, up ) ) + 0.9 * smoothstep( 0.965, 0.985, dot( Rf, normalize( up + 0.75 * V0 + vec3( 0.25, 0.0, 0.0 ) ) ) ) );
          else reflectedLight.directDiffuse += gHead * ( directionalLights[ 0 ].color * open * 0.030 * pow( max( dot( N0, H0 ), 0.0 ), 22.0 ) * max( dot( N0, L0 ), 0.0 ) + sky0 * ( 0.02 + 0.16 * fr ) * ( 0.6 + 0.4 * dot( Rf, up ) ) );
        }
        #endif`);
  };
  const m = new THREE.SkinnedMesh(g, mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = true;
  m.bind(new THREE.Skeleton(h.bones.map(b => joints[b]), inv), new THREE.Matrix4()); parent.add(m);   // 'attached': the parent's own movement is cancelled by the bind
  // Blinks at irregular but fixed moments of the session, so every participant sees the same ones
  const blink = (st, lids = 0) => { let v = 0; if (st != null) { const n = Math.floor(st / 3.7), r = Math.sin(n * 91.7 + 3.1) * 43758.5; const t0 = n * 3.7 + 0.3 + (r - Math.floor(r)) * 2.9, u = st - t0; if (u > 0 && u < 0.24) v = u < 0.08 ? u / 0.08 : 1 - (u - 0.08) / 0.16; } uBlink.value = Math.max(v, lids, Math.max(0, -uGaze.value.y) * 0.9); };
  // Where the eyes look, in radians from straight ahead of the head (positive: to the person's left, up). Between the
  // directions a theme asks for, the eyes make small, quick jumps at fixed moments: alive, and the same for everyone.
  const gaze = (st, yaw = 0, pitch = 0, life = 1) => { if (st == null) { uGaze.value.set(0, 0); return; }
    const R = n => { const r = Math.sin(n * 57.31 + 1.7) * 43758.5; return r - Math.floor(r); }, P = n => [(R(n) - 0.5) * 0.17 * life, (R(n + 400) - 0.55) * 0.08 * life], n = Math.floor(st / 1.9), t0 = n * 1.9 + R(n + 800) * 1.4, k = Math.min(1, Math.max(0, (st - t0) / 0.05)), a = P(n - 1), b = P(n);
    uGaze.value.set(Math.max(-0.5, Math.min(0.5, yaw + a[0] + (b[0] - a[0]) * k)), Math.max(-0.42, Math.min(0.35, pitch + a[1] + (b[1] - a[1]) * k))); };
  const face = (strain, ease) => { if (uFace.strain) { uFace.strain.value = strain * uFace.strain.s; uFace.ease.value = ease * uFace.ease.s; } };
  return { face, gaze, mesh: m, grip, joints, blink, tris: idx.length / 3 };
}
