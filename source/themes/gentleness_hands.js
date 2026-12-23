// Gentleness theme, variant A (SOMA-M-T06B intro / SOMA-C-T06B intro): the participant's own hands, seen in their lap.
// Contract with the core page: see themes/README.md. The garden is the place (ownPlace: false); this module adds only the
// participant's seated body, arms and hands (not tracked: fixed below and in front of the head at (0, 1.2, 0)), and what
// they hold. Mindfulness: a small robin rests in the cupped hands and reacts to the hold the narration describes (too
// loose, too tight, the right hold), then the hands shelter it, a thumb strokes its flank and two fingers stroke its back.
// Control: the same hands hold a precision pocket scale; it drifts and jitters, a reference weight from a case on the lap
// is placed on the pan, the skewed reading blinks, a thumb presses TARE, and finally the weight is put back and the scale
// reads a stable zero. Same beats, fractions and amount of hand movement in both arms; pure function of session time.
import * as THREE from '../../vendor/three.module.js';
import { createHand, skinMaterial, createSeatedBody, HB, FINGERS, THUMB } from './hands.js';
import { createBird } from './gentleness_bird.js';
import { ACTS, LINES, createScaleProp, createGentleActors, measureRefs } from './gentleness_common.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;

export default {
  id: 'gentleness_hands',
  menu: 'Gentleness / Calibration, your own hands (embodiment pilot only)', role: 'embodiment pilot',
  label: 'Gentleness / Calibration, T06B (A: your own hands)',
  metaLabel: 'Gentleness / Calibration (T06B intro, variant A: first-person hands with a bird / a scale, garden)',
  scriptIds: { mindfulness: 'SOMA-M-T06B', control: 'SOMA-C-T06B' },
  condLabels: { mindfulness: 'Mindfulness (Gentleness, M-T06B)', control: 'Control (Calibration, C-T06B)' },
  durationS: 120,
  lines: LINES,
  acts: ACTS,
  build(ctx) {
    const { scene, Q } = ctx, low = !!(Q && Q.grass && Q.grass < 50000);
    const group = new THREE.Group(); scene.add(group);
    // the cradle frame: where the held thing rests, about 50 degrees below straight ahead; +z points back to the participant
    const FRAME = { O: new V3(0, 0.805, -0.335), Q: new Q4() };
    const body = createSeatedBody(ctx); group.add(body.mesh);
    const skin = skinMaterial(ctx.stdMat), hh = low ? 0.0042 : 0.0036;
    const hands = { R: createHand(ctx, { side: 1, mat: skin, h: hh }), L: createHand(ctx, { side: -1, mat: skin, h: hh }) };
    group.add(hands.R.mesh, hands.L.mesh);
    const bird = createBird(ctx, { h: low ? 0.003 : 0.0025 }); group.add(bird.mesh); bird.mesh.scale.setScalar(1.1);
    const prop = createScaleProp(ctx); group.add(prop.group, prop.weight, prop.caseG);
    // the weight's case rests on the right thigh, near the hands
    const CASE = { p: new V3(0.128, 0.588, -0.27), q: new Q4().setFromEuler(new THREE.Euler(-0.2, -0.25, 0.02)) };
    const refOffsets = measureRefs(hands.R, HB, FINGERS, THUMB);
    const shoulders = { R: body.shoulders[1], L: body.shoulders[0] };
    const poles = { R: new V3(0.6, -0.6, 0.35).normalize(), L: new V3(-0.6, -0.6, 0.35).normalize() };
    const actors = createGentleActors({
      hands, bird, prop, birdYaw: -0.45, birdPos: new V3(0, -0.007, 0.012), scaleP: new V3(0, 0.005, 0.006),
      caseWorld: () => CASE, frame: () => FRAME, refOffsets,
      place: (nm, W, q) => hands[nm].placeArm(shoulders[nm], W, q, poles[nm]),
    });
    function update(st, dur, cond, t, tl) {
      body.mesh.visible = st != null;
      actors.update(st, tl, cond);
    }
    if (typeof window !== 'undefined') window.__GH = { hands, bird, prop, FRAME, body, refOffsets, actors };
    return { group, ownPlace: false, update, focus: o => (bird.mesh.visible ? bird.mesh : prop.group).getWorldPosition(o) };
  },
};
