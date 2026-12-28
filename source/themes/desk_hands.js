// The participant's own hands at a table: resting, pressing a key, picking up a small thing. Shared by the control scenes with a scene
// of their own. Everything is a function of session time (st) through the timeline (tl).
import * as THREE from '../../vendor/three.module.js';
import { createHand, skinMaterial, createSeatedBody, HB, FINGERS, THUMB, HP, mixHP, lerp } from './hands.js';
import { measureRefs, handQuat, env, track } from './gentleness_common.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
export const POINT = HP({ f: [[0.2, 0.22, 0.12], [1.0, 1.25, 0.6], [1.1, 1.35, 0.7], [1.15, 1.35, 0.7]], spread: [-0.08, 0, 0.08, 0.16], th: [0.5, 0.35, 0.35, 0.3], arch: 0.15 });
export const FLAT = HP({ f: [[0.16, 0.26, 0.14], [0.14, 0.26, 0.14], [0.15, 0.27, 0.15], [0.18, 0.3, 0.16]], spread: [-0.1, 0, 0.1, 0.22], th: [0.12, 0.1, 0.12, 0.12], arch: 0.08 });
const E_POINT = [-0.62, 0.22, 2.95];
export function createDeskHands(ctx, group, { top, x = [0.235, 0.2], z = [-0.195, -0.215] }) {
  const low = (ctx.Q.leaves || 1) < 0.9, body = createSeatedBody(ctx); group.add(body.mesh);
  const skin = skinMaterial(ctx.stdMat), h = low ? 0.0042 : 0.0036, hands = { R: createHand(ctx, { side: 1, mat: skin, h }), L: createHand(ctx, { side: -1, mat: skin, h }) }; group.add(hands.R.mesh, hands.L.mesh);
  const REST = { R: { p: [x[0], top + 0.031, z[0]], e: [0.02, 0.3, Math.PI - 0.06] }, L: { p: [x[1], top + 0.031, z[1]], e: [0.02, 0.32, Math.PI - 0.06] } };
  const refs = measureRefs(hands.R, HB, FINGERS, THUMB), tip = () => hands.R.bones[HB.fingers[0][2]].localToWorld(new V3(0, 0.004, -(FINGERS[0].len[2] + 0.004)));
  hands.R.setPose(POINT); hands.R.placeWrist(new V3(), new Q4()); hands.R.mesh.updateMatrixWorld(true); refs.point = tip().applyMatrix4(new THREE.Matrix4().copy(hands.R.mesh.matrixWorld).invert());
  const S0 = { R: body.shoulders[1], L: body.shoulders[0] }, pole = { R: new V3(0.75, -0.6, 0.35).normalize(), L: new V3(-0.75, -0.6, 0.35).normalize() }, q = new Q4(), qe = new Q4(), W = new V3(), Q = new Q4();
  const place = (nm, p, e, hp) => { const sd = nm === 'R' ? 1 : -1; hands[nm].setPose(hp); hands[nm].placeArm(S0[nm], W.set(p[0] * sd, p[1], p[2]), handQuat(e, sd, q), pole[nm]); };
  return { hands, refs, tip, body,
    show(v) { hands.R.mesh.visible = hands.L.mesh.visible = body.mesh.visible = v; },
    // a trip of the right hand to a key: starts at session second t0, presses dt later, comes back; k is the speed scale; n: the key's outward direction
    press(st, t0, k, dt, target, n = null) { const s = (st - t0) / k; if (s < 0 || s > dt + 2.2) return null;
      const w = track(s, [[0, 0], [dt - 0.3, 1], [dt + 0.7, 1], [dt + 2.2, 0]]), down = env(s, dt - 0.25, 0.25, 0.22, 0.3), off = 0.022 * (1 - down) - 0.0015 * down;
      return { w, grip: target.clone().add(n ? n.clone().multiplyScalar(off) : new V3(0, off, 0.006 * (1 - down))), e: E_POINT, hp: POINT, ref: 'point', down }; },
    // T: a trip (from press, or tripTarget in gentleness_common.js) with weight w, or null for resting hands
    pose(st, T, w = T ? T.w : 0) {
      place('L', [REST.L.p[0], REST.L.p[1] + 0.0004 * Math.sin(st * 1.35), REST.L.p[2]], REST.L.e, FLAT);
      let p = REST.R.p, e = REST.R.e, hp = FLAT;
      if (T) { const wr = T.grip.clone().sub(refs[T.ref].clone().applyQuaternion(handQuat(T.e, 1, qe))), lift = 4 * w * (1 - w) * 0.035; p = [lerp(p[0], wr.x, w), lerp(p[1], wr.y, w) + lift, lerp(p[2], wr.z, w)]; e = e.map((v, i) => lerp(v, T.e[i], w)); hp = mixHP(FLAT, T.hp, w); }
      place('R', p, e, hp); } };
}
