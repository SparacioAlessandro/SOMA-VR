// A small songbird (a European robin, rounded and soft) for the Gentleness themes. One skinned mesh for the feathered
// body (vertex colours + a feather pattern drawn in the shader from the rest-pose position) and one small glossy mesh
// for the eyes and beak tip. A third mesh, a few thin see-through layers over the body, gives it down and a soft outline.
// Everything moves through bones. 3 draw calls.
//
// Bird frame: beak along +Z, up +Y, origin under the belly where it rests on a surface. Length beak to tail ~12 cm.
import * as THREE from '../../vendor/three.module.js';
import { SDF, axesM, skinnedField, mergeParts, smooth, clamp01, lerp } from './hands.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const lin = hex => { const c = new THREE.Color().setHex(hex); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export const BIRD_COL = {
  back: 0x7d6a4c, backDk: 0x5e4f38, wing: 0x6e5c40, wingEdge: 0xa08b62, orange: 0xe7782f, orangeDk: 0xd0612a, grey: 0xa3a6a2,
  belly: 0xece6da, flank: 0xc9b79a, beak: 0x2c2622, leg: 0x9c7a66, eye: 0x0c0a09,
};
// bone indices
export const BB = { root: 0, body: 1, head: 2, eyeL: 3, eyeR: 4, wingL: 5, handL: 6, wingR: 7, handR: 8, tail: 9 };

// a cone flattened across one local axis: the distance is measured with x stretched by 1/sx
function flatCone(a, b, ra, rb, sx) {
  const f = SDF.cone([a[0] / sx, a[1], a[2]], [b[0] / sx, b[1], b[2]], ra, rb);
  return (x, y, z) => f(x / sx, y, z) * sx;
}
// geometry (THREE.BufferGeometry, non-skinned) -> part for mergeParts, weighted to one bone, flat colour
function geoPart(g, bone, col, pat = 4) {
  g = g.index ? g : g; if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { si[i * 4] = bone; sw[i * 4] = 1; c.set(col, i * 3); }
  const idx = g.index ? Array.from(g.index.array) : [...Array(n).keys()];
  return { pos: g.attributes.position.array.slice(), nrm: g.attributes.normal.array.slice(), idx, si, sw, col: c, aRest: g.attributes.position.array.slice(), aPat: new Float32Array(n).fill(pat) };
}

export function createBird(ctx, o = {}) {
  const h = o.h || 0.0025, C = Object.fromEntries(Object.entries(BIRD_COL).map(([k, v]) => [k, lin(v)]));
  // ---------- skeleton ----------
  const bones = [], B = (parent, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); if (parent) parent.add(b); bones.push(b); return b; };
  const root = B(null, 0, 0, 0), body = B(root, 0, 0.03, -0.002), head = B(root, 0, 0.052, 0.016);
  const EYE = [new V3(0.0133, 0.0664, 0.0335), new V3(-0.0133, 0.0664, 0.0335)];
  const eyeL = B(head, EYE[0].x, EYE[0].y - 0.052, EYE[0].z - 0.016), eyeR = B(head, EYE[1].x, EYE[1].y - 0.052, EYE[1].z - 0.016);
  const SH = [new V3(0.0175, 0.047, 0.01), new V3(-0.0175, 0.047, 0.01)];
  const wingL = B(body, SH[0].x, SH[0].y - 0.03, SH[0].z + 0.002), handL = B(wingL, -0.002, -0.004, -0.032);
  const wingR = B(body, SH[1].x, SH[1].y - 0.03, SH[1].z + 0.002), handR = B(wingR, 0.002, -0.004, -0.032);
  const tail = B(body, 0, 0.003, -0.034);
  const holder = new THREE.Object3D(); holder.add(root); holder.updateMatrixWorld(true);

  // ---------- body and head (one surface) ----------
  const P = [], add = (d, bone, k, tag, bc, br, s) => P.push({ d, bone, k, tag, bc, br, s });
  const tilt = a => axesM(new V3(1, 0, 0), new V3(0, Math.cos(a), -Math.sin(a)), new V3(0, Math.sin(a), Math.cos(a)));
  add(SDF.ellipsoid([0, 0.031, -0.003], [0.0262, 0.0272, 0.0355], tilt(0.32)), BB.body, 0.01, 'body', [0, 0.031, 0], 0.04);
  add(SDF.ellipsoid([0, 0.035, 0.014], [0.0228, 0.0225, 0.021]), BB.body, 0.012, 'breast', [0, 0.035, 0.014], 0.026);
  add(SDF.ellipsoid([0, 0.0145, -0.004], [0.0205, 0.0125, 0.027]), BB.body, 0.012, 'belly', [0, 0.015, 0], 0.03);
  add(SDF.ellipsoid([0, 0.034, -0.029], [0.0175, 0.0155, 0.015]), BB.body, 0.01, 'rump', [0, 0.034, -0.029], 0.02);
  add(SDF.sphere([0, 0.0645, 0.0235], 0.0172), BB.head, 0.017, 'head', [0, 0.0645, 0.0235], 0.02, 0.006);
  add(SDF.ellipsoid([0, 0.0605, 0.0275], [0.0172, 0.0148, 0.0148]), BB.head, 0.008, 'head', [0, 0.06, 0.027], 0.02, 0.006);
  add(SDF.sphere([0, 0.0638, 0.0372], 0.0042), BB.head, 0.004, 'head', [0, 0.0638, 0.0372], 0.005);   // base of the beak
  // tail: a flat fan, wider at the end
  {
    const c0 = [0, 0.0345, -0.036], c1 = [0, 0.027, -0.077];
    const tl = (x, y, z) => {
      const L = Math.hypot(c1[1] - c0[1], c1[2] - c0[2]), uy = (c1[1] - c0[1]) / L, uz = (c1[2] - c0[2]) / L;
      const py = y - c0[1], pz = z - c0[2], t = py * uy + pz * uz, nrmD = -py * uz + pz * uy;   // along and across (in the y-z plane)
      const tc = clamp01(t / L), hw = lerp(0.0065, 0.0118, Math.sqrt(tc)) * (tc > 0.85 ? Math.sqrt(Math.max(0, 1 - ((tc - 0.85) / 0.17) ** 2)) * 0.5 + 0.5 : 1), ht = lerp(0.003, 0.0013, tc);
      const qx = Math.abs(x) - hw, qy = Math.abs(nrmD) - ht, qz = Math.abs(t - L / 2) - L / 2;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - 0.0012;
    };
    add(tl, BB.tail, 0.006, 'tail', [0, 0.031, -0.056], 0.026);
  }
  const fwd = new V3(0, 0, 1);
  const colour = (p, n, tag) => {
    const hc = new V3(0, 0.0645, 0.0235);
    if (tag === 'beak') return C.beak;
    if (tag === 'tail') return mixc(C.backDk, C.back, 0.3);
    let c = C.back;
    const v = p.clone().sub(new V3(0, 0.036, -0.004)).normalize(), side = Math.abs(v.x);
    let face = 0, breast = 0;
    if (tag === 'head') {
      const d = p.clone().sub(hc).normalize();
      face = smooth((d.z - 0.12) / 0.22) * smooth((0.28 - d.y - 0.12 * (1 - d.z)) / 0.1);
      breast = smooth((d.z + 0.2) / 0.3) * smooth((-0.25 - d.y) / 0.2);   // throat
    } else breast = smooth((v.z + 0.1 - 0.35 * side) / 0.25) * smooth((p.y - 0.02) / 0.008);
    const orange = Math.max(face, breast);
    const belly = tag === 'head' ? 0 : smooth((0.027 - p.y) / 0.01) * smooth((v.z + 0.6) / 0.6);
    c = mixc(c, C.flank, tag === 'head' ? 0 : smooth((0.036 - p.y) / 0.014) * smooth((side - 0.35) / 0.35) * 0.85);
    const fringe = smooth(orange / 0.45) * (1 - smooth((orange - 0.45) / 0.45)) * smooth((side - 0.3) / 0.25);
    c = mixc(c, C.grey, fringe * 0.9);
    c = mixc(c, mixc(C.orange, C.orangeDk, smooth((0.034 - p.y) / 0.02) * 0.5), orange);
    c = mixc(c, C.belly, belly * (1 - orange * 0.85));
    return c;
  };
  const bodyPart = skinnedField(P, [-0.032, 0.0, -0.084], [0.032, 0.085, 0.06], h, 0.004, colour);
  // rest position and pattern id for the feather shader (0 body, 3 tail, 4 plain)
  bodyPart.aRest = bodyPart.pos.slice();
  bodyPart.aPat = new Float32Array(bodyPart.count).map((_, i) => bodyPart.tags[i] === 'tail' ? 3 : bodyPart.tags[i] === 'beak' ? 4 : 0);

  // ---------- wings: separate surfaces (so they can lift away from the body) ----------
  const wingPart = sd => {
    const Q = [], x = sd;
    const tiltW = axesM(new V3(Math.cos(0.3), sd * Math.sin(0.3), 0), new V3(-sd * Math.sin(0.3), Math.cos(0.3), 0), new V3(0, 0, 1));
    Q.push({ d: SDF.ellipsoid([0.0205 * x, 0.0385, -0.004], [0.0052, 0.0158, 0.0225], tiltW), bone: sd > 0 ? BB.wingL : BB.wingR, k: 0.006, tag: 'cov', bc: [0.02 * x, 0.038, -0.004], br: 0.03 });
    Q.push({ d: flatCone([0.0195 * x, 0.0405, -0.017], [0.0115 * x, 0.0375, -0.061], 0.0112, 0.0024, 0.3), bone: sd > 0 ? BB.handL : BB.handR, k: 0.007, tag: 'prim', bc: [0.016 * x, 0.039, -0.04], br: 0.03 });
    const wcol = (p, n, tag) => {
      let c = tag === 'prim' ? C.wing : mixc(C.back, C.wing, 0.5);
      if (tag === 'prim' && p.y > 0.04) c = mixc(c, C.wingEdge, 0.3);
      return c;
    };
    const part = skinnedField(Q, [x > 0 ? 0.004 : -0.034, 0.016, -0.07], [x > 0 ? 0.034 : -0.004, 0.062, 0.025], h * 0.9, 0.006, wcol);
    // the joint between arm and hand blends along the wing
    for (let i = 0; i < part.count; i++) {
      const z = part.pos[i * 3 + 2], t = smooth((-0.012 - z) / 0.02);
      part.si.set([sd > 0 ? BB.wingL : BB.wingR, sd > 0 ? BB.handL : BB.handR, 0, 0], i * 4); part.sw.set([1 - t, t, 0, 0], i * 4);
    }
    part.aRest = part.pos.slice(); part.aPat = new Float32Array(part.count).map((_, i) => part.tags[i] === 'prim' ? 2 : 1);
    return part;
  };
  // ---------- feet: three toes forward under the breast, one behind ----------
  const feet = [];
  for (const sd of [-1, 1]) for (const [dx, dz, L] of [[0.003, 0.011, 0.012], [0, 0.012, 0.014], [-0.003, 0.011, 0.012], [0, -0.008, 0.008]]) {
    const g = new THREE.CapsuleGeometry(0.0012, L, 2, 6); g.deleteAttribute('uv');
    const dir = new V3(dx * 2.5, -0.15, Math.sign(dz)).normalize();
    g.applyQuaternion(new Q4().setFromUnitVectors(new V3(0, 1, 0), dir)); g.translate(sd * 0.0065 + dx + dir.x * L / 2, 0.0022 + dir.y * L / 2, 0.004 + dir.z * L / 2);
    feet.push(geoPart(g, BB.root, C.leg));
  }
  const geo = mergeParts([bodyPart, wingPart(1), wingPart(-1), ...feet], [['aRest', 3], ['aPat', 1]]);

  // ---------- eyes and catchlights ----------
  const eyeGeos = [];
  const eyeR0 = o.eyeR || 0.0045;
  EYE.forEach((e, i) => {
    const g = new THREE.SphereGeometry(eyeR0, 14, 10); g.deleteAttribute('uv'); g.translate(e.x, e.y, e.z);
    const part = geoPart(g, i ? BB.eyeR : BB.eyeL, C.eye);
    const dir = e.clone().sub(new V3(0, 0.0645, 0.0235)).normalize();
    const cl = new THREE.SphereGeometry(eyeR0 * 0.26, 8, 6); cl.deleteAttribute('uv');
    const cp = e.clone().addScaledVector(dir.clone().multiplyScalar(0.62).add(new V3(0, 0.62, 0)).add(new V3(0, 0, 0.35)).normalize(), eyeR0 * 0.86);
    cl.translate(cp.x, cp.y, cp.z);
    const cpart = geoPart(cl, i ? BB.eyeR : BB.eyeL, [1.6, 1.6, 1.6]);
    eyeGeos.push(part, cpart);
  });
  // beak: a slim dark upper and lower mandible, slightly down-curved
  {
    const beak = (len, r, y, z, pitch, sy) => {
      const g = new THREE.ConeGeometry(r, len, 12, 3); g.deleteAttribute('uv');
      const pp = g.attributes.position; for (let i = 0; i < pp.count; i++) { const yy = pp.getY(i), t = (yy + len / 2) / len; pp.setY(i, yy); pp.setZ(i, pp.getZ(i) * sy); pp.setX(i, pp.getX(i) * (1 - 0.15 * t)); }
      g.rotateX(Math.PI / 2 + pitch); g.translate(0, y, z + len / 2 * Math.cos(pitch)); g.computeVertexNormals(); return g;
    };
    eyeGeos.push(geoPart(beak(0.0178, 0.0030, 0.0650, 0.0385, 0.15, 0.85), BB.head, lin(0x33291f)));
    eyeGeos.push(geoPart(beak(0.0140, 0.0025, 0.0626, 0.0385, 0.05, 0.75), BB.head, lin(0x4a3a2c)));
  }
  const eyeGeo = mergeParts(eyeGeos);

  // ---------- materials ----------
  const mat = ctx.stdMat({ vertexColors: true, roughness: 0.88, metalness: 0, envMapIntensity: 0.7 });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest; attribute float aPat; varying vec3 vRest; varying float vPat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest; vPat = aPat;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest; varying float vPat;
      float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float fe = 0.0, lite = 0.0;
        if (vPat < 0.5) {            // small rounded body feathers, overlapping towards the tail
          vec2 g = vec2(atan(vRest.x, vRest.y - 0.034) * 7.0, -vRest.z * 300.0 + vRest.y * 90.0);
          float row = floor(g.y); g.x += 0.5 * mod(row, 2.0);
          vec2 f = fract(g) - vec2(0.5, 0.0);
          float edge = f.y - (0.9 - 2.2 * f.x * f.x);
          fe = smoothstep(-0.3, 0.05, edge) * 0.07;
          fe += (hsh(floor(g * vec2(3.0, 2.0))) - 0.5) * 0.05;
        } else if (vPat < 1.5) {     // wing coverts: larger scallops with pale tips
          vec2 g = vec2(vRest.y * 260.0, -vRest.z * 200.0);
          float row = floor(g.y); g.x += 0.5 * mod(row, 2.0);
          vec2 f = fract(g) - vec2(0.5, 0.0);
          float edge = f.y - (0.85 - 2.0 * f.x * f.x);
          fe = smoothstep(-0.3, 0.05, edge) * 0.06; lite = smoothstep(0.0, 0.2, -edge) * smoothstep(0.45, 0.2, -edge) * 0.07;
        } else if (vPat < 2.5) {     // primaries: long feathers along the wing with pale edges
          float s = fract((vRest.y - 0.32 * vRest.z) * 330.0);
          fe = smoothstep(0.75, 0.95, s) * 0.28; lite = smoothstep(0.55, 0.72, s) * (1.0 - smoothstep(0.72, 0.8, s)) * 0.2;
        } else if (vPat < 3.5) {     // tail feathers
          float s = fract(vRest.x * 420.0 + 0.5);
          fe = smoothstep(0.82, 1.0, s) * 0.12;
        }
        diffuseColor.rgb *= (1.0 - fe);
        diffuseColor.rgb += lite * vec3(0.55, 0.47, 0.34);
      }`)
      .replace('#include <opaque_fragment>', `
      { float rim = 1.0 - clamp(dot(normalize(geometryNormal), geometryViewDir), 0.0, 1.0);
        outgoingLight += diffuseColor.rgb * pow(rim, 2.2) * (vPat < 3.5 ? 0.3 : 0.0);
        outgoingLight += diffuseColor.rgb * 0.05; }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'gentle-bird';
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.add(holder); mesh.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones); mesh.bind(skel);
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  const eyeMat = ctx.stdMat({ vertexColors: true, roughness: 0.12, metalness: 0, envMapIntensity: 1.4 });
  const eyes = new THREE.SkinnedMesh(eyeGeo, eyeMat); eyes.bind(skel, mesh.bindMatrix); eyes.frustumCulled = false;
  mesh.add(eyes);

  // ---------- down: layers of the same surface, each a little further out and thinner, combed towards the tail ----------
  const LAYERS = o.down ?? 6; let down = null;
  if (LAYERS > 0) {
    const nV = geo.attributes.position.count, src = geo.index.array, pat = geo.attributes.aPat.array, keep = [];
    for (let i = 0; i < src.length; i += 3) if (pat[src[i]] < 1.5 && pat[src[i + 1]] < 1.5 && pat[src[i + 2]] < 1.5) keep.push(src[i], src[i + 1], src[i + 2]);
    const g = new THREE.BufferGeometry(), idx = new Uint32Array(keep.length * LAYERS), lay = new Float32Array(nV * LAYERS);
    for (const [k, a] of Object.entries(geo.attributes)) { const A = new a.array.constructor(a.array.length * LAYERS); for (let l = 0; l < LAYERS; l++) A.set(a.array, l * a.array.length); g.setAttribute(k, new THREE.BufferAttribute(A, a.itemSize, a.normalized)); }
    for (let l = 0; l < LAYERS; l++) { lay.fill((l + 1) / LAYERS, l * nV, (l + 1) * nV); for (let i = 0; i < keep.length; i++) idx[l * keep.length + i] = keep[i] + l * nV; }   // inner layers first, so that they blend in the right order
    g.setAttribute('aLay', new THREE.BufferAttribute(lay, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const dm = ctx.stdMat({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.8, transparent: true, depthWrite: false });
    dm.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest; attribute float aPat, aLay; varying vec3 vRest; varying float vLay, vThin;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vRest = aRest; vLay = aLay; float face = smoothstep( 0.028, 0.036, aRest.z ) * smoothstep( 0.052, 0.06, aRest.y );   // short on the face, longer on breast and flanks
          vThin = aPat > 0.5 ? 0.35 : 1.0 - 0.72 * face; transformed += ( normal * 0.0034 + vec3( 0.0, -0.0010, -0.0024 ) * aLay ) * aLay * vThin;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vRest; varying float vLay, vThin;
        float h3( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yzx + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
        float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
          return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          { vec3 q = vRest * vec3( 1300.0, 1300.0, 420.0 ) + 40.0; float st = n3( q ), tuft = n3( vRest * vec3( 330.0, 330.0, 190.0 ) + 9.0 );
            float len = 0.35 + 0.5 * tuft + 0.35 * st; diffuseColor.a = smoothstep( vLay - 0.22, vLay + 0.12, len ) * ( 0.72 - 0.42 * vLay );
            diffuseColor.rgb *= ( 0.92 + 0.42 * vLay ) * ( 0.82 + 0.36 * st ); }`);
    };
    dm.customProgramCacheKey = () => 'gentle-bird-down';
    down = new THREE.SkinnedMesh(g, dm); down.bind(skel, mesh.bindMatrix); down.frustumCulled = false; down.castShadow = false; down.receiveShadow = true; down.renderOrder = 2; mesh.add(down);
  }

  // ---------- pose ----------
  const rest = bones.map(b => ({ p: b.position.clone(), q: b.quaternion.clone() }));
  const _e = new THREE.Euler(), _q = new Q4();
  // pose: { yaw, pitch, roll (head, rad), neck (m, + stretches up), breath (-1..1 phase value), breathAmp, fluff (scale -0.06..0.08),
  //   wing (0 folded .. 1 half open), droop, tailUp (rad), tailSpread (0..1), blinkL/blinkR (0 open .. 1 shut), eyeWide (0..1),
  //   lean [x, z] (rad), crouch (m) }
  function setPose(s) {
    bones.forEach((b, i) => { b.position.copy(rest[i].p); b.quaternion.copy(rest[i].q); b.scale.set(1, 1, 1); });
    const fl = 1 + (s.fluff || 0), br = (s.breath || 0) * (s.breathAmp ?? 0.025);
    root.rotation.set(s.lean ? s.lean[1] : 0, 0, s.lean ? -s.lean[0] : 0); root.position.y = -(s.crouch || 0) * 0.3;
    body.scale.set(fl * (1 + br * 0.7), fl * (1 + br), fl * (1 + br * 0.35));
    body.position.y = rest[BB.body].p.y - (s.crouch || 0) * 0.4 + (fl - 1) * 0.012;
    head.position.y = rest[BB.head].p.y + (s.neck || 0) + br * 0.012 + (fl - 1) * 0.03 - (s.crouch || 0) * 0.6;
    head.position.z = rest[BB.head].p.z - Math.max(0, -(s.neck || 0)) * 0.5;
    head.quaternion.setFromEuler(_e.set(-(s.pitch || 0), s.yaw || 0, s.roll || 0, 'YXZ'));
    head.scale.setScalar(1 + (s.fluff || 0) * 0.5);
    for (const [eb, bl] of [[eyeL, s.blinkL || 0], [eyeR, s.blinkR || 0]]) { const w = 1 + (s.eyeWide || 0) * 0.12; eb.scale.set(w, Math.max(0.06, w * (1 - bl)), w); }
    const wo = s.wing || 0, dr = s.droop || 0;
    for (const [wb, hb, sd] of [[wingL, handL, 1], [wingR, handR, -1]]) {
      wb.quaternion.setFromEuler(_e.set(-0.35 * wo + 0.1 * dr, sd * 0.5 * wo, sd * (0.95 * wo + 0.25 * dr), 'XYZ'));
      wb.scale.setScalar(1 / Math.max(0.5, fl));   // wings stay the same size when the body fluffs
      hb.quaternion.setFromEuler(_e.set(-0.2 * wo, -sd * 0.9 * wo, sd * 0.35 * wo, 'XYZ'));
      wb.position.x = rest[wb === wingL ? BB.wingL : BB.wingR].p.x * (1 + (fl - 1) * 0.6);
    }
    tail.quaternion.setFromEuler(_e.set(-(s.tailUp || 0), 0, 0)); tail.scale.set(1 + (s.tailSpread || 0) * 0.5, 1, 1);
    tail.scale.multiplyScalar(1 / fl);
  }
  setPose({});
  const stats = () => ({ triangles: (geo.index.count + eyeGeo.index.count + (down ? down.geometry.index.count : 0)) / 3 });
  return { mesh, eyes, down, bones, setPose, stats, root };
}
