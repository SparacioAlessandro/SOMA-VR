// Acceptance theme: the participant's own seated body and hands (animated, not tracked), the object in the right hand,
// and the choreography. Both arms share every beat and the same amount of hand movement; only the held object and the
// meaning of the grip differ (mindfulness: a stone squeezed in a tight fist, then the hand opens; control: a field
// recorder whose record button is pressed and held with the same grip, then the hand opens and rests).
// All poses are a pure function of session time. Contacts are solved once at build time against the objects' own
// signed-distance fields (the same fields that made their meshes) and measured on the skinned hand vertices.
import * as THREE from '../../vendor/three.module.js';
import { clothHook } from '../realism/materials.js';
import { createHand, skinMaterial, skinDetail, createSeatedBody, HB, FINGERS, THUMB, HP, mixHP, addHP, smooth, lerp, clamp01 } from './hands.js';
import { createStone, createRecorder, BTN, topAt, endAt } from './acceptance_stone_props.js';
import { createSeatedBody as createSeatedBodyLocal } from './acceptance_stone_body.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4;

/* ---------- Beats (fractions of the session; seconds at 120 s in brackets) and word positions of the narration ----------
   LIFT 0.2233 (26.8)  M "Imagine holding a small object in your hand, like a stone" (26.0)
                       C "...using the mindset of a careful Archivist" (24-29); "a professional recording the facts" (29.0)
   SQ   0.2658 (31.9)  M "If you squeeze your hand into a tight fist" (32.0)      C "recording the facts of a specific site" (29-37)
   TENS 0.3125 (37.5)  M "You feel tension moving up your arm" (38.9)            C "keep an accurate, technical record" (43.1)
   REL  0.4250 (51.0)  M "Now, imagine opening your hand" (50.8)                 C "creating a factual archive of the moment" (49.9)
   SUP  0.6167 (74.0)  M "This is Acceptance" (74.4)                             C "We bring this objective focus to the ordinary" (73.9)
   NOTE 0.7083 (85.0)  M "...without squeezing it and without fighting it" (80-89)  C "...list the details of our environment" (78-89)
   Events at 120 s: bird L 20.4-26.4, breeze 34.8-43.8, butterfly 49.2-61.2, cloud 63.6-73.6, chimes 78-84, bird R 94.8-100.8. */
export const KEY = { LIFT: 0.2233, SQ: 0.2658, TENS: 0.3125, REL: 0.425, SUP: 0.6167, NOTE: 0.7083 };
export const SEC = { LIFT: 2.5, SQ: 2.6, TENS: 3.5, REL: 4.0, SUP: 3.0, NOTE: 1.6 };

const sm = smooth;
export const env = (t, t0, r, h, f) => t < t0 ? 0 : t < t0 + r ? sm((t - t0) / r) : t < t0 + r + h ? 1 : t < t0 + r + h + f ? 1 - sm((t - t0 - r - h) / f) : 0;
export const ramp = (t, t0, r) => sm((t - t0) / r);

// Session-time state of the choreography (shared by both arms): grip g (0 open .. 1 fist on the object), tension T,
// lift, support s (left hand under the right), note n (thumb touch / press envelope)
export function beat(st, tl, o = {}) {
  const F = f => tl.at(f), k = tl.k, S = x => x * k;
  const lift = ramp(st, F(KEY.LIFT), S(SEC.LIFT));
  const close = ramp(st, F(KEY.SQ), S(SEC.SQ)), open = ramp(st, F(KEY.REL), S(SEC.REL));
  const g = Math.max(0, lerp(lerp(0.42, 0.22, lift), 1, close) * (1 - open));
  const T = close * (1 - open) * (0.55 + 0.45 * ramp(st, F(KEY.TENS), S(SEC.TENS)));
  const sup = ramp(st, F(KEY.SUP), S(SEC.SUP));
  const note = env(st, F(KEY.NOTE), S(0.55), S(0.5), S(0.55));
  const hold = close * (1 - open);
  o.lift = lift; o.close = close; o.open = open; o.g = g; o.T = T; o.sup = sup; o.note = note; o.hold = hold; o.k = k;
  return o;
}

/* ---------- materials ---------- */
// Skin with a knuckle / tendon whitening term for the right hand (own copy; the shared skin material is not changed)
function skinTense(stdMat) {
  const m = stdMat({ vertexColors: true, roughness: 0.62, metalness: 0, envMapIntensity: 0.6 });
  const uW = { value: 0 }; m.userData.hold = { value: new THREE.Vector4() };
  m.onBeforeCompile = sh => {
    skinDetail(sh, m.userData.hold); sh.uniforms.uWhite = uW;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKnuck; varying float vKnuck;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vKnuck = aKnuck;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWhite; varying float vKnuck;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.72, 0.62 ), clamp( vKnuck * uWhite, 0.0, 1.0 ) * 0.7 );')
      .replace('#include <opaque_fragment>', `
      { float rim = 1.0 - clamp(dot(normalize(geometryNormal), geometryViewDir), 0.0, 1.0);
        outgoingLight += diffuseColor.rgb * vec3(0.55, 0.22, 0.14) * pow(rim, 2.5) * 0.22;
        outgoingLight += diffuseColor.rgb * vec3(0.08, 0.025, 0.012); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'accept-skin3';
  clothHook(m);
  return { mat: m, uW };
}
// per-vertex weight of the parts that blanch in a hard grip: the knuckles (MCP and PIP, back of the hand) and two
// flexor tendons on the inside of the wrist
function knuckleAttr(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, N = p.count, a = new Float32Array(N), v = new V3(), nn = new V3();
  const joints = [];
  FINGERS.forEach(F => {
    const d = new V3(-Math.sin(F.fan) * 0, 0, -1).applyAxisAngle(new V3(0, 1, 0), F.fan);
    const m = new V3(...F.mcp); joints.push([m.clone(), 0.012], [m.clone().addScaledVector(d, F.len[0]), 0.0105], [m.clone().addScaledVector(d, F.len[0] + F.len[1]), 0.008]);
  });
  for (let i = 0; i < N; i++) {
    v.fromBufferAttribute(p, i); nn.fromBufferAttribute(n, i); let w = 0;
    if (v.z < 0.06) {
      for (const [j, r] of joints) { const d = v.distanceTo(j); if (d < r * 1.6 && nn.y < -0.1) w = Math.max(w, (1 - sm((d - r * 0.6) / r)) * sm((-nn.y - 0.1) / 0.4)); }
    }
    a[i] = w;
  }
  geo.setAttribute('aKnuck', new THREE.BufferAttribute(a, 1));
}

/* ---------- poses ---------- */
// relaxed open hand (the object rests on the palm), a soft rest for the left hand, its support pose
export const POSE = {
  open: HP({ f: [[0.1, 0.14, 0.07], [0.1, 0.14, 0.07], [0.12, 0.16, 0.08], [0.16, 0.2, 0.1]], spread: [-0.04, 0.0, 0.05, 0.11], th: [0.12, 0.12, 0.15, 0.18], arch: 0.16 }),
  restL: HP({ f: [[0.22, 0.28, 0.12], [0.24, 0.3, 0.14], [0.26, 0.32, 0.15], [0.3, 0.34, 0.16]], spread: [-0.1, 0.0, 0.08, 0.16], th: [-0.05, 0.05, 0.12, 0.12], arch: 0.06 }),
  supL: HP({ f: [[0.12, 0.2, 0.1], [0.14, 0.22, 0.1], [0.18, 0.26, 0.12], [0.24, 0.3, 0.14]], spread: [-0.08, 0.0, 0.08, 0.16], th: [0.0, 0.25, 0.1, 0.08], arch: 0.14 }),
};
const _e = new THREE.Euler();
export function handQuat(e, side, out = new Q4()) { return out.setFromEuler(_e.set(e[0], side * e[1], side * e[2], 'YXZ')); }

/* ---------- vertex sets and measurement helpers ---------- */
function vertexSets(H) {
  const g = H.mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, N = g.attributes.position.count;
  const fingerBones = HB.fingers.map(f => new Set(f)), thumbBones = new Set(HB.thumb);
  const sets = { fingers: [[], [], [], []], thumb: [], palm: [], hand: [] };
  for (let i = 0; i < N; i++) {
    let best = -1, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
    if (best === HB.shoulder || best === HB.elbow) continue;
    sets.hand.push(i);
    let fi = -1; fingerBones.forEach((s, j) => { if (s.has(best)) fi = j; });
    if (fi >= 0) sets.fingers[fi].push(i); else if (thumbBones.has(best)) sets.thumb.push(i); else sets.palm.push(i);
  }
  return sets;
}
const _v = new V3();
// min signed distance of the listed hand vertices to the field f in the object frame given by inv (hand mesh space -> object)
function minSD(H, idx, f, inv, out) {
  let m = 1e9, at = -1;
  for (const i of idx) { H.mesh.getVertexPosition(i, _v); _v.applyMatrix4(inv); const d = f(_v.x, _v.y, _v.z); if (d < m) { m = d; at = i; } }
  if (out) { out.i = at; } return m;
}
function countWithin(H, idx, f, inv, tol) { let c = 0; for (const i of idx) { H.mesh.getVertexPosition(i, _v); _v.applyMatrix4(inv); if (f(_v.x, _v.y, _v.z) < tol) c++; } return c; }

/* ---------- build ---------- */
export function createActors(ctx, group, o = {}) {
  const low = !!o.low, hh = low ? 0.0042 : 0.0036;
  const body = createSeatedBodyLocal(ctx, { seatY: 0.45 }); group.add(body.mesh);
  const tense = skinTense(ctx.stdMat), skinL = skinMaterial(ctx.stdMat);
  const R = createHand(ctx, { side: 1, mat: tense.mat, h: hh }), L = createHand(ctx, { side: -1, mat: skinL, h: hh });
  knuckleAttr(R.mesh.geometry);
  group.add(R.mesh, L.mesh);
  const stone = createStone(ctx, { h: low ? 0.0026 : 0.0021 }), rec = createRecorder(ctx, { h: low ? 0.0026 : 0.0021 });
  group.add(stone.mesh, rec.group);
  const shoulders = { R: body.shoulders[1], L: body.shoulders[0] };
  const poles = { R: new V3(0.65, -0.6, 0.3).normalize(), L: new V3(-0.65, -0.6, 0.3).normalize() };
  const setsR = vertexSets(R), setsL = vertexSets(L);
  const I4 = new M4();

  // --- the object's place on the open right palm (right-wrist space). Orientation: long axis across the palm, turned a
  // little; height solved so the palm just carries it (0.4 mm clearance at the lowest vertex)
  const objQ = new Q4().setFromEuler(new THREE.Euler(0.06, 0.22, -0.05));
  function placeOn(field) {
    R.setPose(POSE.open); R.placeWrist(new V3(), new Q4()); R.mesh.updateMatrixWorld(true);
    const P = new V3(0.002, 0.03, -0.074), m = new M4(), inv = new M4();
    const sd = y => { P.y = y; m.compose(P, objQ, new V3(1, 1, 1)); inv.copy(m).invert(); return minSD(R, setsR.palm, field, inv); };
    let lo = 0.0, hi = 0.07; for (let it = 0; it < 30; it++) { const mid = (lo + hi) / 2; if (sd(mid) < 0.0004) lo = mid; else hi = mid; }
    sd(hi); return { p: P.clone(), q: objQ.clone(), m: m.clone(), inv: inv.clone() };
  }
  const OBJ = { M: { field: stone.field }, C: { field: rec.field } };
  for (const a of ['M', 'C']) Object.assign(OBJ[a], placeOn(OBJ[a].field));

  // --- fist: curl each finger in three stages (all joints, then the middle and end joints, then the end joint) until it
  // touches the object; the thumb is solved onto the top of the object at the button point
  const MARGIN = 0.0006;
  function solveFist(A) {
    const hp = mixHP(POSE.open, POSE.open, 0); hp.arch = 0.19;
    R.placeWrist(new V3(), new Q4());
    const stages = [[1, 1.05, 0.55], [0, 1, 0.75], [0, 0, 1]];
    for (let i = 0; i < 4; i++) {
      const fi = hp.f[i];
      for (const st of stages) {
        const b0 = fi.slice();
        const ok = t => { for (let j = 0; j < 3; j++) fi[j] = b0[j] + st[j] * t; R.setPose(hp); R.mesh.updateMatrixWorld(true); return minSD(R, setsR.fingers[i], A.field, A.inv) >= MARGIN; };
        // march outwards in small steps (a finger can pass through and out of the object, so no plain bisection), then refine
        let lo = 0, hi = -1;
        if (ok(0)) { for (let t = 0.03; t <= 1.6; t += 0.03) { if (!ok(t)) { hi = t; break; } lo = t; } }
        if (hi < 0) { for (let j = 0; j < 3; j++) fi[j] = b0[j] + st[j] * lo; continue; }
        for (let it = 0; it < 10; it++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
        for (let j = 0; j < 3; j++) fi[j] = b0[j] + st[j] * lo;
      }
      // joint limits
      fi[0] = Math.min(fi[0], 1.55); fi[1] = Math.min(fi[1], 1.85); fi[2] = Math.min(fi[2], 1.3);
    }
    // the thumb comes across the back of the index finger's middle phalanx (a closed fist), in both arms
    R.setPose(hp); R.mesh.updateMatrixWorld(true);
    const ib = R.bones[HB.fingers[0][1]], acr = ib.localToWorld(new V3(0.004, -(FINGERS[0].r[2] + THUMB.r[3] * 0.85), -FINGERS[0].len[1] * 0.45));
    const r = solveThumbTo(hp, A, acr, [[0.6, 0.5, 0.6, 0.5], [0.9, 0.2, 0.7, 0.6], [0.4, 0.9, 0.5, 0.4], [0.8, 0.6, 0.4, 0.3], [1.1, 0.8, 0.5, 0.4], [1.3, 0.5, 0.3, 0.2]], 0.6); hp.thumbGap = r.gap;
    return hp;
  }
  // a point on top of the object above BTN (object frame -> wrist space), lifted by `up`
  // the button point on the thumb end of the object (object frame -> wrist space), `out` along the end's outward normal
  function topPoint(A, out) { const x = endAt(A.field, BTN.y, BTN.z); return new V3(x + out, BTN.y, BTN.z).applyMatrix4(A.m); }
  // coordinate descent on the thumb's four angles: tip pad onto the target, never inside the object or the index finger
  const _t = new V3(), THSTEPS = [0.3, 0.15, 0.08, 0.04, 0.02, 0.01];
  // distance from point p to segment ab
  const _sa = new V3(), _sb = new V3();
  const segD = (p, a, b) => { _sa.subVectors(b, a); const t = Math.max(0, Math.min(1, _sb.subVectors(p, a).dot(_sa) / _sa.lengthSq())); return _sb.copy(a).addScaledVector(_sa, t).distanceTo(p); };
  const fingerSegs = () => [0, 1, 2].flatMap(i => { const bs = HB.fingers[i].map(k => R.bones[k]); const P = bs.map(b => b.getWorldPosition(new V3())); P.push(bs[2].localToWorld(new V3(0, 0, -FINGERS[i].len[2]))); return [[P[0], P[1], FINGERS[i].r[1]], [P[1], P[2], FINGERS[i].r[2]], [P[2], P[3], FINGERS[i].r[3]]]; });
  const _tq = new V3(), TH_LO = [-0.45, -0.45, -0.2, -0.3], TH_HI = [1.4, 1.2, 1.1, 1.0];
  function solveThumbTo(hp, A, target, starts, capK = 0.92) {
    const tb = R.bones[HB.thumb[2]], tm = R.bones[HB.thumb[1]], len = THUMB.len[2] - 0.0035;
    R.setPose(hp); R.mesh.updateMatrixWorld(true); const segs = fingerSegs();
    const cost = v => {
      hp.th = v; R.setPose(hp); R.mesh.updateMatrixWorld(true);
      // the pad (palmar side of the tip) on the target
      let c = tb.localToWorld(_t.set(0, 0.0055, -len)).distanceTo(target) * 2.0;
      const pen = Math.min(0, minSD(R, thumbSample, A.field, A.inv) - 0.0004); c += -pen * 30;
      // the thumb never goes through the index or middle finger (capsules along their bones)
      for (const [bn, L0, r0] of [[tm, THUMB.len[1], THUMB.r[2]], [tb, THUMB.len[2], THUMB.r[4]]]) for (const s of [0.15, 0.5, 0.85]) {
        bn.localToWorld(_tq.set(0, 0, -L0 * s));
        for (const [a, b, r] of segs) { const d = segD(_tq, a, b) - (r + r0) * capK; if (d < 0) c += -d * 12; }
      }
      return c;
    };
    let bestAll = 1e9, curAll = null;
    for (const st0 of [hp.th.slice(), ...(starts || [])]) {
      let cur = st0.slice(), best = cost(cur);
      for (const step of THSTEPS) for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 4; i++) for (const sg of [1, -1]) {
        const tw = cur.slice(); tw[i] = Math.max(TH_LO[i], Math.min(TH_HI[i], tw[i] + sg * step)); const c = cost(tw); if (c < best) { best = c; cur = tw; }
      }
      if (best < bestAll) { bestAll = best; curAll = cur; }
    }
    hp.th = curAll; R.setPose(hp); R.mesh.updateMatrixWorld(true);
    return { th: curAll, cost: bestAll, gap: tb.localToWorld(_t.set(0, 0.0055, -len)).distanceTo(target) };
  }
  const thumbSample = setsR.thumb.filter((_, i) => i % 2 === 0);
  // a relaxed open hand: each finger curls from nearly flat towards a soft natural curl and stops where it comes to rest
  // against the object (1.2 mm short of it), so the fingers lie lightly along the object instead of splaying
  function relaxFingers(A) {
    const hp = mixHP(POSE.open, POSE.open, 0); R.placeWrist(new V3(), new Q4());
    const dir = [1, 1.35, 0.7], amt = [0.48, 0.52, 0.56, 0.62];
    for (let i = 0; i < 4; i++) {
      const fi = hp.f[i], b0 = fi.slice();
      const ok = t => { for (let j = 0; j < 3; j++) fi[j] = b0[j] + dir[j] * t; R.setPose(hp); R.mesh.updateMatrixWorld(true); return minSD(R, setsR.fingers[i], A.field, A.inv) >= 0.0012; };
      let lo = 0; for (let t = 0.02; t <= amt[i] + 1e-6; t += 0.02) { if (!ok(t)) break; lo = t; }
      ok(lo);
    }
    return hp;
  }
  // keep the resting thumb beside the object: the smallest change of its angles that clears the surface by `clr`
  function clearThumb(hp, A, clr) {
    const base = hp.th.slice(); R.placeWrist(new V3(), new Q4());
    const cost = v => { hp.th = v; R.setPose(hp); R.mesh.updateMatrixWorld(true); let c = 0; for (let i = 0; i < 4; i++) c += (v[i] - base[i]) ** 2 * 0.02; const d = minSD(R, thumbSample, A.field, A.inv); return c + Math.max(0, clr - d) * 60; };
    let bestAll = 1e9, curAll = base;
    for (const st0 of [base, [base[0] - 0.3, base[1] + 0.3, base[2], base[3]], [base[0] - 0.5, base[1] + 0.6, base[2] - 0.1, base[3]], [base[0] + 0.2, base[1] + 0.7, base[2], base[3]]]) {
      let cur = st0.slice(), best = cost(cur);
      for (const step of THSTEPS) for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 4; i++) for (const sg of [1, -1]) { const tw = cur.slice(); tw[i] = Math.max(TH_LO[i], Math.min(TH_HI[i], tw[i] + sg * step)); const c = cost(tw); if (c < best) { best = c; cur = tw; } }
      if (best < bestAll) { bestAll = best; curAll = cur; }
    }
    hp.th = curAll; R.setPose(hp); return hp;
  }

  for (const a of ['M', 'C']) {
    const A = OBJ[a];
    A.fist = solveFist(A);
    // the open hand's thumb: resting beside the object, not in it
    const op = relaxFingers(A); clearThumb(op, A, 0.0012);
    A.open = op;
    // note: the thumb touches the top of the object at the button point (control: then presses 1.5 mm)
    const t1 = mixHP(op, op, 0); solveThumbTo(t1, A, topPoint(A, 0.0006)); A.touch = t1;
    const t2 = mixHP(op, op, 0); solveThumbTo(t2, A, topPoint(A, a === 'C' ? -0.0015 : 0.0002)); A.press = t2;
  }
  // same fist thumb in both arms: the control hand takes the mindfulness thumb angles, minimally adjusted to clear its object
  OBJ.C.fist.th = OBJ.M.fist.th.slice(); R.placeWrist(new V3(), new Q4()); clearThumb(OBJ.C.fist, OBJ.C, 0.0004);

  // --- the left hand's support pose in right-wrist space: palm up under the back of the right hand, fingers crossing
  // under it; the height is solved on a height map of the left palm so the back of the right hand rests on it (1.5 mm)
  const LREL = (() => {
    const q = new Q4().setFromEuler(new THREE.Euler(0.0, -1.05, 0.08, 'YXZ'));
    L.setPose(POSE.supL); L.placeWrist(new V3(), new Q4()); L.mesh.updateMatrixWorld(true);
    // left palm surface height map in left-wrist space (top, palm-up side)
    const cs = 0.003, x0 = -0.08, z0 = -0.22, nx = 54, nz = 90, Hm = new Float32Array(nx * nz).fill(-1);
    const gn = L.mesh.geometry.attributes.normal, nq = new V3();
    for (const i of setsL.hand) {
      L.mesh.getVertexPosition(i, _v); nq.fromBufferAttribute(gn, i);
      const ix = Math.floor((_v.x - x0) / cs), iz = Math.floor((_v.z - z0) / cs); if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) continue;
      if (_v.y > Hm[ix + nx * iz]) Hm[ix + nx * iz] = _v.y;
    }
    const hAt = (x, z) => { const ix = Math.floor((x - x0) / cs), iz = Math.floor((z - z0) / cs); return ix < 0 || iz < 0 || ix >= nx || iz >= nz ? -1 : Hm[ix + nx * iz]; };
    R.setPose(POSE.open); R.placeWrist(new V3(), new Q4()); R.mesh.updateMatrixWorld(true);
    const rv = setsR.hand.map(i => R.mesh.getVertexPosition(i, new V3()));
    // the left palm centre goes under the right hand's metacarpals
    const base = new V3(-0.006, -0.03, -0.035), m = new M4(), inv = new M4();
    const gapAt = y => {
      m.compose(new V3(base.x, y, base.z), q, new V3(1, 1, 1)); inv.copy(m).invert();
      // right-hand vertices in left-wrist space, the left palm's centre region offset
      let g = 1e9, n = 0;
      for (const p of rv) { _v.copy(p).applyMatrix4(inv).add(PALM_C); const h = hAt(_v.x, _v.z); if (h < -0.5) continue; const d = _v.y - h; if (d < g) g = d; if (d < 0.004) n++; }
      return { g, n };
    };
    let lo = -0.12, hi = 0.0;
    for (let it = 0; it < 28; it++) { const mid = (lo + hi) / 2; if (gapAt(mid).g > 0.0015) lo = mid; else hi = mid; }
    const r = gapAt(lo);
    const T = new M4().compose(new V3(base.x, lo, base.z), q, new V3(1, 1, 1)).multiply(new M4().makeTranslation(-PALM_C.x, -PALM_C.y, -PALM_C.z));
    return { m: T, gap: r.g, near: r.n };
  })();

  /* ---------- per frame ---------- */
  const RWQ = new Q4(), RWP = new V3(), LWQ = new Q4(), LWP = new V3(), _q = new Q4(), _p = new V3(), _m = new M4(), _m2 = new M4(), _s = new V3(1, 1, 1);
  const REST_L = { p: new V3(-0.112, 0.618, -0.128), e: [-0.08, 0.12, Math.PI - 0.12] };
  const hpR = HP(), hpL = HP();
  const mixInto = (o, a, b, t) => { for (let i = 0; i < 4; i++) { for (let j = 0; j < 3; j++) o.f[i][j] = lerp(a.f[i][j], b.f[i][j], t); o.spread[i] = lerp(a.spread[i], b.spread[i], t); o.th[i] = lerp(a.th[i], b.th[i], t); } o.arch = lerp(a.arch, b.arch, t); return o; };
  const tmpHP = HP(), EE = [0, 0, 0], BT = {};

  let last = null;
  function update(st, tl, cond) {
    const vis = st != null, Mc = cond !== 'control', A = Mc ? OBJ.M : OBJ.C;
    body.mesh.visible = R.mesh.visible = L.mesh.visible = vis;
    stone.mesh.visible = vis && Mc; rec.group.visible = vis && !Mc;
    if (!vis) return null;
    const b = beat(st, tl, BT);
    // ---- right wrist: rest in the lap, lift, grip with tension (mindfulness: a fine tremor; control: the hand slowly
    // aims the recorder, same amplitude envelope), open, lower onto the left hand ----
    const breath = Math.sin(st * 2 * Math.PI / 4.8) * 0.0014;
    // held up in front (elbow bent, forearm off the thigh) so the object sits about 35 deg below eye level
    RWP.set(0.085 - 0.012 * b.lift + 0.004 * b.sup, 0.9 + 0.03 * b.lift + breath - 0.012 * b.sup, -0.3 - 0.018 * b.lift);
    const e = EE; e[0] = 0.1 + 0.04 * b.lift - 0.03 * b.sup; e[1] = 0.5; e[2] = 0.42 - 0.06 * b.sup;
    // the squeeze: the arm draws in and up a little, the forearm turns the thumb side up, the wrist flexes
    RWP.x -= 0.006 * b.T; RWP.y += 0.012 * b.T; RWP.z += 0.006 * b.T; e[0] -= 0.1 * b.T; e[2] += 0.7 * b.hold;   // the fist turns about 40 deg towards thumb-up
    // slow motion during the hold, identical in amplitude and timing between the arms: mindfulness, slow waves of
    // re-tightening (the forearm turns and the wrist flexes a little, then eases); control, the hand slowly aims the
    // recorder. No tremor in either arm.
    const slow = b.hold * ramp(st, (tl.at(KEY.SQ)) + 2.0 * b.k, 2.0 * b.k), u = (st - tl.at(KEY.SQ)) / b.k;
    if (Mc) { e[2] += slow * 0.06 * Math.sin(u * 2 * Math.PI / 6.5); e[0] += slow * 0.03 * Math.sin(u * 2 * Math.PI / 4.3 + 1.0); }
    else { e[1] += slow * 0.06 * Math.sin(u * 2 * Math.PI / 6.5); e[0] += slow * 0.03 * Math.sin(u * 2 * Math.PI / 4.3 + 1.0); }
    handQuat(e, 1, RWQ);
    // ---- right hand pose ----
    mixInto(hpR, A.open, A.fist, b.g);
    // thumb note (open hand): touch, and in the control arm a 1.5 mm press of the button
    if (b.note > 0) { mixInto(tmpHP, A.touch, A.press, sm((b.note - 0.6) / 0.4)); for (let i = 0; i < 4; i++) hpR.th[i] = lerp(hpR.th[i], tmpHP.th[i], b.note); }
    R.setPose(hpR); R.placeArm(shoulders.R, RWP, RWQ, poles.R);
    // ---- left hand: rests on the left thigh, then turns palm up and comes under the right hand ----
    _m.compose(RWP, RWQ, _s).multiply(LREL.m); _m.decompose(_p, _q, _s.set(1, 1, 1));
    handQuat(REST_L.e, -1, LWQ); LWP.copy(REST_L.p); LWP.y += breath * 0.5;
    const s = b.sup;
    if (s > 0) {
      // the forearm turns the palm up early in the move (low, close to the thigh), then the hand slides in under the right
      // the forearm finishes turning the palm up beside the thigh (first half, hand lifted 2.5 cm off it), and only then
      // does the hand slide in under the right hand, so there is no thumb-up pass next to the right hand
      const roll = sm(s / 0.5), slide = sm((s - 0.45) / 0.55);
      LWP.y += 0.025 * Math.sin(Math.PI * Math.min(1, s / 0.55)) * (1 - slide);
      LWP.lerp(_p, slide);
      LWQ.slerp(_q, roll);
    }
    mixInto(hpL, POSE.restL, POSE.supL, s);
    L.setPose(hpL); L.placeArm(shoulders.L, LWP, LWQ, poles.L);
    // ---- the object rides in the right hand ----
    R.mesh.updateMatrixWorld(true);
    _m2.compose(RWP, RWQ, _s.set(1, 1, 1)).multiply(A.m);
    const obj = Mc ? stone.mesh : rec.group;
    _m2.decompose(obj.position, obj.quaternion, _s); _s.set(1, 1, 1); tense.mat.userData.hold.value.set(obj.position.x, obj.position.y, obj.position.z, Mc ? 0.032 : 0.034);
    // knuckles blanch with the grip (control: a firm press, half as much)
    tense.uW.value = 0.75 * b.T * b.hold;   // same blanching in both arms
    last = b;
    return b;
  }

  /* ---------- diagnostics (dev only): contact measures on the skinned vertices ---------- */
  function measure(st, tl, cond) {
    update(st, tl, cond);
    const Mc = cond !== 'control', A = Mc ? OBJ.M : OBJ.C, obj = Mc ? stone.mesh : rec.group;
    obj.updateMatrixWorld(true); R.mesh.updateMatrixWorld(true); L.mesh.updateMatrixWorld(true);
    const inv = new M4().copy(obj.matrixWorld).invert(), out = {};
    const tipD = i => { const b = R.bones[HB.fingers[i][2]]; const p = b.localToWorld(new V3(0, 0.0045, -(FINGERS[i].len[2] - 0.006))).applyMatrix4(inv); return A.field(p.x, p.y, p.z) - FINGERS[i].r[3] * 0.85; };
    out.palmMin = +(minSD(R, setsR.palm, A.field, inv) * 1000).toFixed(2);
    out.fingerMin = setsR.fingers.map(s => +(minSD(R, s, A.field, inv) * 1000).toFixed(2));
    out.thumbMin = +(minSD(R, setsR.thumb, A.field, inv) * 1000).toFixed(2);
    out.handMin = +(minSD(R, setsR.hand, A.field, inv) * 1000).toFixed(2);
    out.contacts2mm = countWithin(R, setsR.hand, A.field, inv, 0.002);
    out.tipPad = [0, 1, 2, 3].map(i => +(tipD(i) * 1000).toFixed(1));
    const tb = R.bones[HB.thumb[2]], tp = tb.localToWorld(new V3(0, 0.006, -(THUMB.len[2] - 0.0035))).applyMatrix4(inv);
    out.thumbPad = +(A.field(tp.x, tp.y, tp.z) * 1000).toFixed(2);
    // right hand vs left hand (support): nearest vertex pairs, signed by the left vertex normal
    const lv = setsL.hand.filter((_, i) => i % 2 === 0).map(i => L.mesh.getVertexPosition(i, new V3()));
    const ln = setsL.hand.filter((_, i) => i % 2 === 0).map(i => new V3().fromBufferAttribute(L.mesh.geometry.attributes.normal, i));
    void ln;
    let dmin = 1e9; const rp = new V3();
    for (const i of setsR.hand) { if (i % 3) continue; R.mesh.getVertexPosition(i, rp); for (const q of lv) { const d = q.distanceToSquared(rp); if (d < dmin) dmin = d; } }
    out.handsNearest = +(Math.sqrt(dmin) * 1000).toFixed(1);
    out.beat = Object.assign({}, last);
    out.headPitchDeg = +(Math.atan2(1.2 - obj.position.y, -obj.position.z) * 180 / Math.PI).toFixed(1);
    return out;
  }
  const info = { thumbGap: { M: OBJ.M.fist.thumbGap, C: OBJ.C.fist.thumbGap }, place: { M: OBJ.M.p.toArray().map(v => +v.toFixed(4)), C: OBJ.C.p.toArray().map(v => +v.toFixed(4)) }, fist: { M: OBJ.M.fist, C: OBJ.C.fist }, lrel: { gap: LREL.gap, near: LREL.near } };
  return { update, measure, info, R, L, body, stone, rec, OBJ, triangles: () => R.stats().triangles + L.stats().triangles + body.triangles + stone.triangles + rec.triangles };
}
const PALM_C = new V3(0.0, 0.0, -0.05);
