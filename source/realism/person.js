// A person: one skinned mesh made from a Microsoft Rocketbox avatar by tools/people/rocketbox.py. It hangs on the joints of
// themes/hiker.js, so poses, contacts and timing stay with the rig. Fingers and the forearm twist are extra joints that follow
// the wrist and `grip`. Blink, lids and the two small expressions are the avatar's own blend shapes.
export function createPerson(ctx, name, J, parent, opts = {}) {
  const { THREE, A } = ctx, buf = A.bin['person_' + name], hl = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  let o = 4 + hl; const pad = n => n + (-n & 3), take = (T, k) => { const a = new T(buf.slice(o, o + h.n * k * T.BYTES_PER_ELEMENT)); o += pad(h.n * k * T.BYTES_PER_ELEMENT); return a; };
  const q = take(Uint16Array, 3), uv = take(Uint16Array, 2), nr = take(Int8Array, 3), si = take(Uint8Array, 4), sw = take(Uint8Array, 4), kind = take(Uint8Array, 1), all = new Uint16Array(buf.slice(o, o + h.tri * 6)); o += pad(h.tri * 6);
  const SHAPES = Object.entries(h.shapes).map(([k, s]) => [k, s, take(Int8Array, 3)]);
  // hands: false leaves out the hands (a theme that draws its own, more detailed ones)
  const weight = (i, re) => { let w = 0; for (let k = 0; k < 4; k++) if (re.test(h.bones[si[i * 4 + k]])) w += sw[i * 4 + k]; return w; }, filter = keep => { const k = []; for (let t = 0; t < all.length; t += 3) if (keep(all[t], all[t + 1], all[t + 2])) k.push(all[t], all[t + 1], all[t + 2]); return new Uint16Array(k); }; let idx = all;
  if (opts.hands === false) { const hand = i => weight(i, /^(wr|f\d)/) > 128; idx = filter((a, b, c) => !(hand(a) || hand(b) || hand(c))); }
  // legs: true keeps only the legs and shoes (the participant's own lap in the first-person scenes)
  if (opts.legs) { const leg = i => weight(i, /^(hip|kn|an)/) > 110; idx = filter((a, b, c) => leg(a) && leg(b) && leg(c)); }
  const pos = new Float32Array(h.n * 3); for (let i = 0; i < pos.length; i++) pos[i] = h.lo[i % 3] + (h.hi[i % 3] - h.lo[i % 3]) * q[i] / 65535;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3, true));
  g.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(kind), 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const uS = {}; for (const [k, s, a] of SHAPES) { g.setAttribute('aS_' + k, new THREE.BufferAttribute(a, 3, true)); uS[k] = { value: 0, s }; }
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
  const uGaze = { value: new THREE.Vector2() }, uFill = { value: opts.fill ?? 0 }, uEyeL = { value: new THREE.Vector3(...h.eyes[0]) }, uEyeR = { value: new THREE.Vector3(...h.eyes[1]) }, uEyeRad = { value: h.eyeR };
  const mat = ctx.natureMat({ map: A['person_' + name], normalMap: A['person_' + name + '_n'], alphaTest: 0.4, side: THREE.DoubleSide, alphaToCoverage: true }), keys = Object.keys(uS);
  mat.defines = Object.assign(mat.defines || {}, { PERSON: 1 }); mat.customProgramCacheKey = () => 'person4';
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uGaze, uFill, uEyeL, uEyeR, uEyeRad }); for (const k of keys) sh.uniforms['uS_' + k] = uS[k];
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind; uniform vec2 uGaze; uniform vec3 uEyeL, uEyeR; varying vec3 vEye; varying float vHead, vHand, vEyeOn, vHair;' + keys.map(k => `\nattribute vec3 aS_${k}; uniform float uS_${k};`).join(''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vEye = vec3( 0.0 ); vEyeOn = aKind > 0.5 && aKind < 2.5 ? 1.0 : 0.0; vHair = aKind > 2.5 && aKind < 3.5 ? 1.0 : 0.0; vHead = aKind > 3.5 && aKind < 4.5 ? 1.0 : 0.0; vHand = aKind > 4.5 ? 1.0 : 0.0;
        if ( vEyeOn > 0.5 ) { vec3 c = aKind < 1.5 ? uEyeL : uEyeR, d = transformed - c; float cy = cos( uGaze.x ), sy = sin( uGaze.x ), cp = cos( uGaze.y ), sp = sin( uGaze.y ); d = vec3( d.x, d.y * cp + d.z * sp, d.z * cp - d.y * sp ); d = vec3( d.x * cy + d.z * sy, d.y, d.z * cy - d.x * sy ); transformed = c + d; vEye = d; }` + keys.map(k => `\n transformed += aS_${k} * uS_${k};`).join(''));
    // sheets: [ body | head ] over [ hair and lashes ]; the relief sheet covers the upper part and carries the gloss in blue
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEye; varying float vHead, vHand, vEyeOn, vHair; uniform float uFill, uEyeRad; float gGloss = 0.3;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        if ( vEyeOn > 0.5 ) { float y = vEye.y / uEyeRad; diffuseColor.rgb *= mix( 0.42, 1.0, smoothstep( 0.42, 0.05, y ) ); }   // the shade of the upper lid`)
      .replace('#include <normal_fragment_maps>', `if ( vMapUv.y > 0.3334 && vEyeOn < 0.5 ) { vec3 t = texture2D( normalMap, vec2( vMapUv.x, vMapUv.y * 1.5 - 0.5 ) ).xyz; gGloss = t.z * mix( 1.0, 1.4, vHead ); vec2 b = ( t.xy * 2.0 - 1.0 ) * vec2( 1.0, 1.0 ); normal = normalize( tbn * vec3( b, sqrt( max( 0.05, 1.0 - dot( b, b ) ) ) ) ); }`)
      // skin: light passes a little way in, so the shadow edge is soft and warm
      .replace('#include <lights_fragment_end>', `irradiance = mix( vec3( dot( irradiance, vec3( 0.333 ) ) ), irradiance, 0.35 ) * vec3( 1.06, 1.0, 0.95 ) * ( 1.0 + uFill );   // less green bounce on skin and cloth
        #include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { vec3 L0 = directionalLights[ 0 ].direction, V0 = normalize( vViewPosition ), N0 = normal, H0 = normalize( L0 + V0 ); float nl = dot( N0, L0 ), skin = max( vHead, vHand );
          vec3 sunIn = directionalLights[ 0 ].color * RECIPROCAL_PI * max( nl, 0.02 ) * diffuseColor.rgb; float open = clamp( dot( reflectedLight.directDiffuse, vec3( 1.0 ) ) / max( dot( sunIn, vec3( 1.0 ) ), 1e-4 ), 0.0, 1.0 ), fr = pow( 1.0 - max( dot( N0, V0 ), 0.0 ), 4.0 );
          vec3 sky0 = irradiance * RECIPROCAL_PI, up = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), Rf = reflect( - V0, N0 );
          reflectedLight.directDiffuse += skin * diffuseColor.rgb * vec3( 0.9, 0.42, 0.3 ) * directionalLights[ 0 ].color * 0.05 * smoothstep( -0.45, 0.1, nl ) * ( 1.0 - smoothstep( 0.1, 0.6, nl ) );
          if ( vEyeOn > 0.5 ) reflectedLight.directDiffuse += directionalLights[ 0 ].color * open * 1.1 * pow( max( dot( N0, H0 ), 0.0 ), 320.0 ) + sky0 * ( 0.05 * smoothstep( 0.2, 0.9, dot( Rf, up ) ) + 0.7 * smoothstep( 0.965, 0.985, dot( Rf, normalize( up + 0.75 * V0 + vec3( 0.25, 0.0, 0.0 ) ) ) ) );
          else reflectedLight.directDiffuse += gGloss * ( directionalLights[ 0 ].color * open * 0.07 * pow( max( dot( N0, H0 ), 0.0 ), 20.0 ) * max( nl, 0.0 ) + sky0 * ( 0.03 + 0.30 * fr ) * ( 0.6 + 0.4 * dot( Rf, up ) ) );
        }
        #endif`);
  };
  const m = new THREE.SkinnedMesh(g, mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = true;
  m.bind(new THREE.Skeleton(h.bones.map(b => joints[b]), inv), new THREE.Matrix4()); parent.add(m);   // 'attached': the parent's own movement is cancelled by the bind
  // Blinks at irregular but fixed moments of the session, so every participant sees the same ones
  const blink = (st, lids = 0) => { let v = 0; if (st != null) { const n = Math.floor(st / 3.7), r = Math.sin(n * 91.7 + 3.1) * 43758.5; const t0 = n * 3.7 + 0.3 + (r - Math.floor(r)) * 2.9, u = st - t0; if (u > 0 && u < 0.24) v = u < 0.08 ? u / 0.08 : 1 - (u - 0.08) / 0.16; } uS.blink.value = Math.max(v, lids) * uS.blink.s; uS.look.value = (1 - Math.max(v, lids)) * Math.min(1, Math.max(0, -uGaze.value.y) / 0.5) * uS.look.s; };   // the lids follow the eyes down
  // Where the eyes look, in radians from straight ahead of the head (positive: to the person's left, up). Between the
  // directions a theme asks for, the eyes make small, quick jumps at fixed moments: alive, and the same for everyone.
  const gaze = (st, yaw = 0, pitch = 0, life = 1) => { if (st == null) { uGaze.value.set(0, 0); return; }
    const R = n => { const r = Math.sin(n * 57.31 + 1.7) * 43758.5; return r - Math.floor(r); }, P = n => [(R(n) - 0.5) * 0.17 * life, (R(n + 400) - 0.55) * 0.08 * life], n = Math.floor(st / 1.9), t0 = n * 1.9 + R(n + 800) * 1.4, k = Math.min(1, Math.max(0, (st - t0) / 0.05)), a = P(n - 1), b = P(n);
    uGaze.value.set(Math.max(-0.5, Math.min(0.5, yaw + a[0] + (b[0] - a[0]) * k)), Math.max(-0.42, Math.min(0.35, pitch + a[1] + (b[1] - a[1]) * k))); };
  const face = (strain, ease) => { uS.strain.value = strain * uS.strain.s; uS.ease.value = ease * uS.ease.s; };
  return { face, gaze, mesh: m, grip, joints, blink, tris: idx.length / 3 };
}
