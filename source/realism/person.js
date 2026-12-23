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
  const uBlink = { value: 0 };
  const mat = ctx.natureMat({ map: A['person_' + name], normalMap: A['person_' + name + '_n'], alphaTest: 0.4, side: THREE.DoubleSide, alphaToCoverage: true });
  mat.customProgramCacheKey = () => 'person-' + Object.keys(uFace).join('-');
  mat.onBeforeCompile = sh => {
    sh.uniforms.uBlink = uBlink; const fk = Object.keys(uFace); for (const k of fk) sh.uniforms['uF_' + k] = uFace[k]; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aBlink; uniform float uBlink;' + fk.map(k => `\nattribute vec3 aF_${k}; uniform float uF_${k};`).join('')).replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += aBlink * uBlink;' + fk.map(k => `\n transformed += aF_${k} * uF_${k};`).join(''));
    // the relief sheet covers the clothes tile only (right half, top 512 of 768)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', 'vec2 nuv = vec2( vMapUv.x * 2.0 - 1.0, ( vMapUv.y * 768.0 - 256.0 ) / 512.0 );\n if ( nuv.x > 0.0 && nuv.y > 0.0 ) { vec3 mapN = texture2D( normalMap, nuv ).xyz * 2.0 - 1.0; mapN.xy *= 0.9; normal = normalize( tbn * mapN ); }')
      // skin: light passes a little way in, so the shadow edge is soft and warm
      .replace('#include <lights_fragment_end>', `irradiance = mix( vec3( dot( irradiance, vec3( 0.333 ) ) ), irradiance, 0.35 ) * vec3( 1.06, 1.0, 0.95 );   // less green bounce on skin and cloth
        #include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        if ( vMapUv.x < 0.5 && vMapUv.y > 0.3334 ) { float nl = dot( geometryNormal, directionalLights[ 0 ].direction ); reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 0.9, 0.32, 0.2 ) * directionalLights[ 0 ].color * 0.085 * smoothstep( -0.45, 0.1, nl ) * ( 1.0 - smoothstep( 0.1, 0.6, nl ) ); }
        #endif`);
  };
  const m = new THREE.SkinnedMesh(g, mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = true;
  m.bind(new THREE.Skeleton(h.bones.map(b => joints[b]), inv), new THREE.Matrix4()); parent.add(m);   // 'attached': the parent's own movement is cancelled by the bind
  // Blinks at irregular but fixed moments of the session, so every participant sees the same ones
  const blink = (st, lids = 0) => { let v = 0; if (st != null) { const n = Math.floor(st / 3.7), r = Math.sin(n * 91.7 + 3.1) * 43758.5; const t0 = n * 3.7 + 0.3 + (r - Math.floor(r)) * 2.9, u = st - t0; if (u > 0 && u < 0.24) v = u < 0.08 ? u / 0.08 : 1 - (u - 0.08) / 0.16; } uBlink.value = Math.max(v, lids); };
  const face = (strain, ease) => { if (uFace.strain) { uFace.strain.value = strain * uFace.strain.s; uFace.ease.value = ease * uFace.ease.s; } };
  return { face, mesh: m, grip, joints, blink, tris: idx.length / 3 };
}
