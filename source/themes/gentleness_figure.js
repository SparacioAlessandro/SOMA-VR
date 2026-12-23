// Gentleness theme, variant B (SOMA-M-T06B intro / SOMA-C-T06B intro): a person seated on a bench a few metres away at
// front-left acts out the image, so the participant's own body stays out of the picture.
// Contract with the core page: see themes/README.md. The garden is the place (ownPlace: false); this module adds a bench,
// the seated person (the hiker character from hiker.js without hat or backpack, with the detailed hands from hands.js),
// and what they hold. Mindfulness: a robin in their cupped hands; Calibration: a precision scale, a reference weight and
// its case on their right thigh. Same beats, fractions and hand movement as variant A (gentleness_common.js).
import * as THREE from '../../vendor/three.module.js';
import { createHand, skinMaterial, HB, FINGERS, THUMB, mergeStatic } from './hands.js';
import { createBird } from './gentleness_bird.js';
import { ACTS, LINES, KEY, createScaleProp, createGentleActors, measureRefs, hash, env } from './gentleness_common.js';
import { P, createHiker } from './hiker.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;

// Bench and person: about 2.2 m from the participant's head, 40 degrees to the left; the person faces across the path,
// turned a little towards the participant, so their hands are seen in three-quarter view.
const BENCH = { x: -1.65, z: -1.8, yaw: 1.4 };
const SEAT_Y = 0.45;

export default {
  id: 'gentleness_figure',
  menu: 'Gentleness / Calibration, person on a bench (main version)', role: 'main',
  label: 'Gentleness / Calibration, T06B (B: person on a bench)',
  metaLabel: 'Gentleness / Calibration (T06B intro, variant B: seated person with a bird / a scale, garden)',
  scriptIds: { mindfulness: 'SOMA-M-T06B', control: 'SOMA-C-T06B' },
  condLabels: { mindfulness: 'Mindfulness (Gentleness, M-T06B)', control: 'Control (Calibration, C-T06B)' },
  durationS: 120,
  lines: LINES,
  acts: ACTS,
  build(ctx) {
    const { scene, Q, M } = ctx, low = !!(Q && Q.grass && Q.grass < 50000);
    const group = new THREE.Group(); scene.add(group);
    const benchQ = new Q4().setFromAxisAngle(new V3(0, 1, 0), BENCH.yaw), benchP = new V3(BENCH.x, 0, BENCH.z);

    /* ---------- the bench (same style as the garden benches: wooden slats on iron frames), 2 meshes ---------- */
    {
      const wood = [], iron = [], box = (list, w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.deleteAttribute('uv'); g.rotateX(rx); g.translate(x, y, z); list.push(g); };
      for (let k = 0; k < 5; k++) box(wood, 1.5, 0.035, 0.075, 0, SEAT_Y, -0.17 + k * 0.088);
      for (let k = 0; k < 3; k++) box(wood, 1.5, 0.075, 0.03, 0, 0.6 + k * 0.11, -0.23 - k * 0.025, -0.18);
      for (const lx of [-0.68, 0.68]) {
        box(iron, 0.05, 0.45, 0.05, lx, 0.225, 0.16); box(iron, 0.05, 0.92, 0.05, lx, 0.44, -0.2, -0.12);
        box(iron, 0.05, 0.04, 0.42, lx, 0.43, -0.02); box(iron, 0.055, 0.035, 0.36, lx, 0.64, 0.02);
      }
      const add = (list, mat) => {
        const g = mergeStatic(list.map(x => { x = x.index ? x.toNonIndexed() : x; x.computeVertexNormals(); const c = new Float32Array(x.attributes.position.count * 3).fill(1); x.setAttribute('color', new THREE.BufferAttribute(c, 3)); return x; }));
        const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.position.copy(benchP); m.quaternion.copy(benchQ); group.add(m); return m;
      };
      add(wood, M && M.wood ? M.wood : ctx.stdMat({ color: 0x8a6a48, roughness: 0.8 }));
      add(iron, M && M.iron ? M.iron : ctx.stdMat({ color: 0x2a2a2a, roughness: 0.6, metalness: 0.5 }));
      // soft contact shade under the bench
      const blobMat = new THREE.MeshBasicMaterial({ map: ctx.T.aoDot, color: 0x0a1008, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.9).rotateX(-Math.PI / 2), blobMat); sh.position.copy(benchP).add(new V3(0, 0.025, 0)); sh.quaternion.copy(benchQ); sh.renderOrder = 1; group.add(sh);
    }

    /* ---------- the person ---------- */
    const hk = createHiker(ctx, group, { person: 'sitter', hands: false, fill: 0.55 });
    const { root, pelvis, head, applyPose } = hk;
    hk.pack.visible = false; hk.straps.visible = false; hk.map.visible = false; if (hk.packBlob) hk.packBlob.visible = false;
    // no hat: drop the hat and hat-band triangles from the head mesh (matched by their vertex colours)
    try {
      const hat = [0xa89a70, 0x5b4a30].map(hx => new THREE.Color().setHex(hx));
      head.children.filter(c => c.isMesh).forEach(m => {
        const g = m.geometry, col = g.attributes.color, idx = g.index; if (!col || !idx) return;
        const isHat = i => hat.some(c => Math.abs(col.getX(i) - c.r) < 1e-3 && Math.abs(col.getY(i) - c.g) < 1e-3 && Math.abs(col.getZ(i) - c.b) < 1e-3);
        const keep = []; for (let t = 0; t < idx.count; t += 3) { const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2); if (!(isHat(a) && isHat(b) && isHat(c))) keep.push(a, b, c); }
        g.setIndex(keep);
      });
    } catch (e) { /* keep the hat if the character changes */ }
    // the arms end at the wrists: their mitten hands are replaced by detailed hands
    const arms = { R: { wr: hk.hands.R, side: -1 }, L: { wr: hk.hands.L, side: 1 } };
    for (const a of Object.values(arms)) { a.el = a.wr.parent; a.sh = a.el.parent; a.wr.children.forEach(c => { if (c.isMesh) c.visible = false; }); }
    root.position.copy(benchP).add(new V3(0, 0, -0.02).applyQuaternion(benchQ)); root.quaternion.copy(benchQ);
    const SEATED = P({ tx: 0.16, hx: 0.55, sLx: -0.5, sRx: -0.5, sLz: 0.1, sRz: -0.1, eL: -1.4, eR: -1.4, thL: -1.48, thR: -1.48, kL: 1.5, kR: 1.5, px: 0, aL: 0, aR: 0 });
    const PELVIS_Y = SEAT_Y + 0.075;

    const skin = skinMaterial(ctx.stdMat), hh = low ? 0.0042 : 0.0036;
    const hands = { R: createHand(ctx, { side: 1, sleeve: false, cuff: 0x26303f, mat: skin, h: hh }), L: createHand(ctx, { side: -1, sleeve: false, cuff: 0x26303f, mat: skin, h: hh }) };
    group.add(hands.R.mesh, hands.L.mesh);
    const bird = createBird(ctx, { h: low ? 0.003 : 0.0025 }); group.add(bird.mesh); bird.mesh.scale.setScalar(1.25);
    const prop = createScaleProp(ctx); group.add(prop.group, prop.weight, prop.caseG);
    const refOffsets = measureRefs(hands.R, HB, FINGERS, THUMB);

    // cradle frame in front of the person's belly; its +z points back at the person
    const CR_LOCAL = new V3(0, 0.81, 0.33);
    const FRAME = { O: new V3(), Q: new Q4() }, frameQ = benchQ.clone().multiply(new Q4().setFromAxisAngle(new V3(0, 1, 0), Math.PI));
    // the case rests on the person's right thigh (right is -x in the character's own space)
    const CASE = { p: new V3(), q: new Q4() };

    // two-bone arm of the character reaching a wrist target W (world): elbow hinge from the distance, shoulder rotation
    // that aims the wrist at W with the elbow swung out, down and back
    const X = new V3(1, 0, 0), _a = new V3(), _b = new V3(), _q1 = new Q4(), _q2 = new Q4(), _pq = new Q4(), _S = new V3();
    function reach(arm, W) {
      const L1 = 0.3, L2 = 0.245;
      arm.sh.parent.updateWorldMatrix(true, false); arm.sh.updateWorldMatrix(false, false);
      arm.sh.getWorldPosition(_S);
      const D = Math.min(L1 + L2 - 0.003, Math.max(0.1, _S.distanceTo(W)));
      const inner = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2))));
      arm.el.rotation.set(-(Math.PI - inner), 0, 0);
      const wl = new V3(0, -L1, 0).add(new V3(0, -L2, 0).applyAxisAngle(X, arm.el.rotation.x));
      arm.sh.parent.getWorldQuaternion(_pq); const t = W.clone().sub(_S).applyQuaternion(_pq.invert()).normalize();
      _q1.setFromUnitVectors(wl.normalize(), t);
      const e1 = new V3(0, -1, 0).applyQuaternion(_q1), pole = new V3(arm.side * 0.7, -0.6, -0.45).normalize();
      _a.copy(e1).addScaledVector(t, -e1.dot(t)).normalize(); _b.copy(pole).addScaledVector(t, -pole.dot(t)).normalize();
      const ang = Math.atan2(new V3().crossVectors(_a, _b).dot(t), _a.dot(_b));
      _q2.setFromAxisAngle(t, ang); arm.sh.quaternion.copy(_q2.multiply(_q1));
    }
    // the bird turns most of the way towards the participant, so its face and orange breast read from the bench distance
    const O0 = CR_LOCAL.clone().applyQuaternion(benchQ).add(root.position), toHead = new V3(0, 1.2, 0).sub(O0).applyQuaternion(frameQ.clone().invert());
    const BIRD_YAW = Math.atan2(toHead.x, toHead.z) * 0.8;
    const actors = createGentleActors({
      hands, bird, prop, birdYaw: BIRD_YAW, birdPos: new V3(0, -0.007, 0.012), scaleP: new V3(0, 0.005, 0.006),
      caseWorld: () => CASE, frame: () => FRAME, refOffsets,
      place: (nm, W, q) => { reach(arms[nm], W); root.updateMatrixWorld(true); hands[nm].placeWrist(W, q, arms[nm].el.getWorldPosition(new V3())); },
    });

    function update(st, dur, cond, t, tl) {
      const vis = st != null;
      root.visible = hk.blob.visible = vis; hk.pack.visible = false; hk.map.visible = false;
      if (!vis) { actors.update(null, tl, cond); return; }
      const F = f => tl.at(f), k = tl.k;
      // body: seated, breathing, looking down at the hands; glances towards the case during the hand's trips
      const pose = Object.assign({}, SEATED);
      pose.br = 0.03 * Math.sin(st * 2 * Math.PI / 4.6);
      const trip = Math.max(env(st, F(KEY.PLACE), 1.2 * k, 6.0 * k, 1.8 * k), env(st, F(KEY.CARE), 1.2 * k, 5.8 * k, 1.8 * k));
      const toCase = cond === 'control' ? trip : 0;
      pose.hy = -0.35 * toCase + 0.08 * Math.sin(st * 0.37 + hash(3) * 6);
      pose.hx = 0.55 + 0.12 * toCase - 0.06 * env(st, F(KEY.LIFT), 1, 3 * k, 1.5);
      pose.tx = 0.16 + 0.06 * toCase; pose.ty = -0.12 * toCase;
      applyPose(pose); pelvis.position.y = PELVIS_Y;
      root.updateMatrixWorld(true);
      FRAME.O.copy(CR_LOCAL).applyQuaternion(benchQ).add(root.position); FRAME.Q.copy(frameQ);
      CASE.p.set(-0.12, PELVIS_Y + 0.108, 0.21).applyQuaternion(benchQ).add(root.position); CASE.q.copy(benchQ).multiply(new Q4().setFromAxisAngle(new V3(0, 1, 0), 0.3));
      hk.person.gaze(st, 0, -0.3, 0.6); hk.person.blink(st); hk.person.face(0, 0.75); actors.update(st, tl, cond);   // eyes on the hands, an easy face: the same in both conditions
      hk.blob.position.set(root.position.x, 0.03, root.position.z); hk.blob.scale.setScalar(0.9);
    }
    if (typeof window !== 'undefined') window.__GF = { hk, hands, bird, prop, FRAME, arms, actors };
    return { group, ownPlace: false, update, focus: o => (bird.mesh.visible ? bird.mesh : prop.group).getWorldPosition(o) };
  },
};
