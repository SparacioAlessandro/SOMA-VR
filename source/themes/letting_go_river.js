// Letting Go, T05B intro (river): SOMA-M-T05B / SOMA-C-T05B. A place of its own (letting_go_river_place.js): the
// participant sits on a mossy boulder on the bank of a clear mountain river; one man stands knee-deep in a clear, slow
// stretch, on level gravel: effortful, never in danger. Mindfulness: he holds a heavy stone against his body, then bends
// his knees, lowers it to the water and lets it go to the riverbed; he straightens, his shoulders drop, his hands hang open. Control (Orientation): the same man, place,
// timing and lean; he holds a graduated wading staff with a compass head, takes readings, makes one deliberate
// realignment, lowers the staff to stand on the riverbed and rests his hands on it.
// Every pose is a pure function of session time (st, dur, cond). Contract: themes/README.md.
import * as THREE from '../../vendor/three.module.js';
import { P, mixP, createHiker } from './hiker.js';
import { buildPlace, WL, ACTOR, flowDir } from './letting_go_river_place.js';
const V3 = THREE.Vector3;
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const clamp01 = x => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;

// Narration: intro and bridge of each script, verbatim from the SOMA library (sheet N, Body Scan / Seating Area Analysis)
const LINES = {
  mindfulness: [
    'Welcome to this practice. Today we will explore Letting Go.',
    'We often hear that we should "let go." But we rarely learn how to do it.',
    'We often think it means pushing things away or getting rid of them.',
    'But in this approach, letting go simply means stopping the fight.',
    'Imagine you are in a river. The water is moving fast.',
    'If you try to stand still and hold onto a heavy rock, the current hits you hard.',
    'Your muscles get tired. You are fighting the water to stay in one place.',
    'This is what we do with our stress. We hold onto it. We fight the current of our lives.',
    'Now, imagine you let go of the rock. You lift your feet. You lie back in the water.',
    'The water is still moving. The river hasn\'t changed. But now, you are moving with it.',
    'You are floating. The struggle is gone.',
    'Letting go is the choice to stop holding onto the rock. It is the choice to trust the flow.',
    'We allow our experience to carry us, moment by moment, without sinking.',
    'Now, we will move into a short practice to explore this.',
  ],
  control: [
    'Welcome to this practice. Today we will explore the concept of Orientation.',
    'To reach a destination, you must first know exactly where you are.',
    'Orientation is the physical skill of checking your current position.',
    'In daily life, any complex system will slowly drift off target over time.',
    'A mechanical clock loses a few seconds every month. A compass needle might pull slightly away from true north.',
    'The system loses its exact alignment without us noticing.',
    'If we do not actively measure our tools, these small errors build up.',
    'A machine cannot fix itself; it requires an operator to run a test.',
    'Think of a pilot flying a plane. They do not simply start the engine and let the plane float through the sky.',
    'They are constantly active. They scan the dashboard. They check the altitude. They verify the course.',
    'If the wind pushes the plane off track, they steer it back into place right away.',
    'They constantly check their instruments to stay on the right path.',
    'When we practice Orientation, we act like that pilot. We take manual control.',
    'We look at physical facts, verify our exact status, and correct any errors.',
    'We make sure our machine is perfectly lined up and pointing in the right direction.',
    'Now, we will move into a short practice to explore this.',
  ],
};

/* ---------- Shared beats (fractions of the session; seconds at 120 s). Narration word positions in brackets.
   HEAVE1  0.300-0.330 (36.0-39.6)  M rock slips, hitched up ["hold onto a heavy rock, the current hits you hard" 36.4]
                                    C dips the staff and reads the waterline       [C "drift... compass needle" 30-35]
   HEAVE2  0.382-0.404 (45.8-48.5)  M second hitch ["Your muscles get tired" 45.8]  C second reading ["an operator to run a test" 46.0]
   (butterfly 0.41-0.51, 49.2-61.2 s: both hold still, braced, breathing)
   NOTICE  0.513-0.528 (61.6-63.4)  M looks down at the rock and the water          C raises the compass head and checks it
   (cloud 0.53-0.613, 63.6-73.6 s: both hold still)
   KEY     0.620-0.670 (74.4-80.4)  M lowers the rock into the water (submerged by ~79.5), lets go at 80.4; it sinks to the bed
                                    C realigns the staff (twist + upright, 74.4-77.4), lowers it, its foot meets the bed at 80.4
   SOFTEN  0.675-0.720 (81.0-86.4)  both straighten and stop bracing; M rests open hands on the surface ["The struggle is gone" 84.8]
                                    C slides his hands up and rests them on the staff top
   GAZE    0.885-0.950 (106-114)    both turn the head downstream and back (M follows the water; C sights along the course)
   ---------- */
// current surges (fractions): 8.4 s, 15 s, 27 s, 42.6 s at 120 s (onsets 20.4, 34.8, 49.2 ... are kept clear)
const GUSTS = [0.07, 0.125, 0.225, 0.355];
const K = { HOLD: [77.6 / 120, 78.6 / 120], H1: [0.300, 0.330], H2: [0.382, 0.404], NOTICE: [0.513, 0.528], KEY: 0.62, ADJ: 0.645, REL: 0.67, SOFT: [0.675, 0.72], GAZE: [0.885, 0.95] };

export default {
  id: 'letting_go_river',
  label: 'Letting Go, T05B intro (river)',
  metaLabel: 'Letting Go (T05B intro, river with wader)',
  scriptIds: { mindfulness: 'SOMA-M-T05B', control: 'SOMA-C-T05B' },
  condLabels: { mindfulness: 'Mindfulness (Letting Go, M-T05B)', control: 'Control (Orientation, C-T05B)' },
  durationS: 120,
  lines: LINES,
  build(ctx) {
    const { stdMat, scene } = ctx, { mulberry32, nA, nB, nC } = ctx.helpers;
    const group = new THREE.Group(); scene.add(group);
    const PL = buildPlace(ctx, group);
    const { H } = PL;
    const MFOG = { color: new THREE.Color(0xc3d2de), near: 140, far: 3400 };

    /* ---------- The man ---------- */
    const HK = createHiker(ctx, group, { person: 'wader' });
    const { root, pelvis, chest, straps, pack, map, packet, blob, packBlob, applyPose, reach, gripPoint, feet, hands } = HK;
    straps.visible = false; pack.visible = false; map.visible = false; packet.visible = false;
    const BED = H(ACTOR.x, ACTOR.z);                                   // flat gravel pad under him
    const HEAD_ = 0.85;                                                // heading: faces upstream, three-quarter to the seat
    const FWD = new V3(Math.sin(HEAD_), 0, Math.cos(HEAD_)), LEFT = new V3(Math.cos(HEAD_), 0, -Math.sin(HEAD_));
    const S0 = new V3(ACTOR.x, BED, ACTOR.z);                          // stance centre on the bed
    const FOOT = { L: 0.16, R: -0.13 };                                // boots: left (upstream) ahead, right behind (body frame)
    const WLr = WL - BED;                                              // water surface above the bed (~0.78)

    // the rock (mindfulness): a rounded grey river stone, about 0.38 x 0.28 x 0.32 m
    const rock = (() => {
      const r = mulberry32(77), g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new V3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const n = (nA(v.x * 1.3 + 4, v.y * 1.3 + 2, 4096) + nB(v.y * 1.3 + 7, v.z * 1.3, 4096) + nC(v.z * 1.3, v.x * 1.3 + 9, 4096)) / 3;
        v.multiplyScalar(0.78 + 0.46 * n); if (v.y < -0.62) v.y = -0.62 + (v.y + 0.62) * 0.35;   // a flatter underside it can rest on
        p.setXYZ(i, v.x * 0.145, v.y * 0.105, v.z * 0.125);
      }
      g.computeVertexNormals();
      const col = []; for (let i = 0; i < p.count; i++) { const k = 0.4 + 0.1 * nC(p.getX(i) * 20 + 3, p.getZ(i) * 20 + p.getY(i) * 9, 4096) + 0.04 * r(); col.push(k * 1.02, k, k * 0.97); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const m = new THREE.Mesh(g, stdMat({ map: ctx.T.stone, roughness: 0.8, vertexColors: true }));
      m.castShadow = true; m.receiveShadow = true; m.visible = false; group.add(m); return m;
    })();
    const RX = 0.145 * 1.12, RY = 0.105, RZ = 0.125 * 1.12;               // rock half extents (for the grips and the foam ring)
    // the staff (control): 1.0 m graduated wading staff, compass head on top, a small current meter near the foot
    const STAFF_L = 1.0;
    let staffHead = null;
    const staff = (() => {
      const headParts = []; let tgt;
      const parts = [], add = (geo, hex, ...tr) => {
        const [x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] = tr; geo.rotateX(rx); geo.rotateY(ry); geo.rotateZ(rz); geo.translate(x, y, z);
        if (geo.attributes.uv) geo.deleteAttribute('uv');
        const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
        geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); tgt.push(geo.index ? geo.toNonIndexed() : geo);
      };
      tgt = parts;
      for (let i = 0; i < 10; i++) add(new THREE.CylinderGeometry(0.028, 0.028, 0.1, 12, 1, true), i % 2 ? 0xe2dcc8 : 0xc29a48, 0, 0.05 + i * 0.1);   // 10 cm bands
      for (let i = 1; i < 20; i++) add(new THREE.BoxGeometry(0.01, 0.005, 0.008), 0x262422, 0, i * 0.05, 0.028);                                 // ticks
      add(new THREE.ConeGeometry(0.02, 0.06, 10), 0x3a3a38, 0, -0.03, 0, Math.PI);                                                              // foot ferrule
      tgt = headParts;
      add(new THREE.CylinderGeometry(0.055, 0.05, 0.045, 20), 0xcfc8b4, 0, STAFF_L + 0.022);                                                    // compass head
      add(new THREE.CylinderGeometry(0.048, 0.048, 0.004, 20), 0xf2efe6, 0, STAFF_L + 0.046);                                                     // dial
      add(new THREE.BoxGeometry(0.008, 0.003, 0.075), 0xb8432f, 0, STAFF_L + 0.049, 0.01);                                                      // needle
      add(new THREE.BoxGeometry(0.008, 0.003, 0.035), 0x2e3234, 0, STAFF_L + 0.049, -0.027);
      tgt = parts;
      add(new THREE.CapsuleGeometry(0.028, 0.12, 3, 10), 0x8c9396, 0.0, 0.24, 0.085, Math.PI / 2);                                              // current meter body
      add(new THREE.BoxGeometry(0.03, 0.014, 0.02), 0x3a3a38, 0, 0.24, 0.035);
      for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(0.012, 0.05, 0.004), 0x3a3a38, Math.sin(k * 2.094) * 0.025, 0.24 + Math.cos(k * 2.094) * 0.025, 0.17, 0, 0, k * 2.094);   // propeller
      const mergeP = L => { const g = new THREE.BufferGeometry(); let n = 0; for (const q of L) n += q.attributes.position.count;
        for (const nm of ['position', 'normal', 'color']) { const arr = new Float32Array(n * 3); let o = 0; for (const q of L) { arr.set(q.attributes[nm].array, o); o += q.attributes[nm].array.length; } g.setAttribute(nm, new THREE.BufferAttribute(arr, 3)); }
        g.computeBoundingSphere(); return g; };
      const m = new THREE.Mesh(mergeP(parts), stdMat({ vertexColors: true, roughness: 0.6, metalness: 0.05 }));
      m.castShadow = true; m.receiveShadow = true; m.visible = false; group.add(m);
      // the gauge head is its own mesh so its face can be toned down to mid-grey after the key moment
      staffHead = new THREE.Mesh(mergeP(headParts), stdMat({ vertexColors: true, roughness: 0.6, metalness: 0.05 })); staffHead.castShadow = true; m.add(staffHead);
      return m;
    })();

    // rock resting on the bed: a fixed orientation and position (computed once; lowest vertex 5 mm into the gravel)
    const REL_P = new V3(), REL_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, HEAD_ + 0.05, 0.05, 'YXZ')), REST_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, HEAD_ + 0.4, -0.08, 'YXZ')), REST_P = new V3();
    {
      const p = rock.geometry.attributes.position, v = new V3(); let mn = 1e9;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyQuaternion(REST_Q); mn = Math.min(mn, v.y); }
      // released 0.47 m ahead of the stance centre and a little to his right; it drifts 6 cm downstream while it sinks
      REL_P.copy(S0).addScaledVector(FWD, 0.40).addScaledVector(LEFT, 0.01); REL_P.y = WL + 0.04;
      const fd = flowDir(REL_P.x, new V3());
      REST_P.copy(REL_P).addScaledVector(fd, 0.06); REST_P.y = H(REST_P.x, REST_P.z) - mn - 0.005;
    }
    const REST_MIN_Y = (() => { const p = rock.geometry.attributes.position, v = new V3(); let mn = 1e9; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyQuaternion(REST_Q); mn = Math.min(mn, v.y); } return mn; })();

    // Seen through the water, submerged parts lose light and take the water's colour (the transparent surface alone
    // leaves them too clear). Patched on this theme's own instances of the materials (hiker.js is not changed).
    const UW = `vec3 uwC = vec3( 0.075, 0.13, 0.14 ); float uwK = clamp( 0.4 + ( ${WL.toFixed(3)} - vUwY ) * 1.2, 0.0, 0.85 ) * step( vUwY, ${WL.toFixed(3)} ); gl_FragColor.rgb = mix( gl_FragColor.rgb, uwC * ( 0.8 + 0.2 * gl_FragColor.rgb / max( 0.001, max( gl_FragColor.r, max( gl_FragColor.g, gl_FragColor.b ) ) ) ), uwK );`;
    const underwater = m => {
      if (m.userData.uw) return; m.userData.uw = true; const prev = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => {
        if (prev) prev(sh, r);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUwY;').replace('#include <skinning_vertex>', '#include <skinning_vertex>\n vUwY = ( modelMatrix * vec4( transformed, 1.0 ) ).y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUwY;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + UW);
      };
      m.customProgramCacheKey = () => 'uw' + WL;
      m.needsUpdate = true;
    };
    root.traverse(n => { if (n.isMesh) underwater(n.material); });
    underwater(rock.material); underwater(staff.material); underwater(staffHead.material);

    /* ---------- Poses ---------- */
    // Upper body keys only; the legs are solved each frame so both boots stay where they are on the bed.
    const BRACE = P({ tx: 0.22, tz: -0.05, hx: 0.06, hy: 0.05 });
    const HITCH = P({ tx: 0.12, tz: -0.03, hx: 0.1, hy: 0.0 });         // shoulders come back as the load is pulled up
    const LOOKDN = P({ tx: 0.24, tz: -0.05, hx: 0.42, hy: 0.06 });       // M: looks down at the rock and the water
    const LOOKCP = P({ tx: 0.22, tz: -0.05, hx: 0.3, hy: 0.32 });       // C: looks at the compass head by his left shoulder
    const BEND = P({ tx: 1.15, tz: -0.02, hx: 0.25, hy: 0.0 });
    const REST = P({ tx: -0.02, tz: 0.0, hx: 0.12, hy: -0.04 });   // upright and at ease
    const GAZE = P({ tx: 0.13, hx: 0.08, hy: -0.62 });
    // pelvis height above the bed and how far the hips sit back of the stance centre, per phase
    const HP = { brace: 0.86, bend: 0.52, rest: 0.89 }, BACK = { brace: 0.03, bend: 0.10, rest: 0.0 };

    // breathing: [fraction, period s, depth]; the phase is integrated so a change of rate never jumps (cached per dur/arm)
    const BREATH = {
      m: [[0, 2.3, 0.05], [0.3, 2.1, 0.055], [0.41, 2.4, 0.048], [0.62, 2.4, 0.045], [0.67, 3.2, 0.06], [0.72, 4.6, 0.04], [1, 4.6, 0.035]],
      c: [[0, 2.3, 0.05], [0.3, 2.1, 0.055], [0.41, 2.4, 0.048], [0.62, 2.4, 0.045], [0.67, 2.9, 0.05], [0.72, 3.6, 0.035], [1, 3.6, 0.032]],
    };
    const brAt = (Kb, f, j) => { for (let i = 1; i < Kb.length; i++) if (f <= Kb[i][0]) return lerp(Kb[i - 1][j], Kb[i][j], smooth((f - Kb[i - 1][0]) / (Kb[i][0] - Kb[i - 1][0]))); return Kb[Kb.length - 1][j]; };
    const brCache = new Map(), BR_DT = 0.05;
    function breath(st, dur, Mi) {
      const key = dur + (Mi ? 'm' : 'c'), Kb = BREATH[Mi ? 'm' : 'c'];
      let tab = brCache.get(key);
      if (!tab) { const n = Math.ceil(dur / BR_DT) + 2; tab = new Float64Array(n); for (let i = 1; i < n; i++) tab[i] = tab[i - 1] + 2 * Math.PI * BR_DT / brAt(Kb, Math.min(1, (i - 0.5) * BR_DT / dur), 1); brCache.set(key, tab); }
      const x = Math.max(0, st) / BR_DT, i = Math.min(tab.length - 2, Math.floor(x)), ph = tab[i] + (tab[i + 1] - tab[i]) * (x - i);
      return brAt(Kb, Math.min(1, st / dur), 2) * Math.sin(ph);
    }
    // key-action progress: two smooth segments with a still hold at HOLD (77.6-78.6 s at 120 s), so nothing starts or
    // changes at the chimes onset (78.0 s); 55 % of the lowering before the hold, the rest after it (both arms)
    const keyP = (f, e) => 0.55 * ramp(f, K.KEY, K.HOLD[0]) + 0.45 * ramp(f, K.HOLD[1], K.REL - e);
    // a bell 0 -> 1 -> 0 over [a, b] (fractions)
    const bell = (f, a, b) => f <= a || f >= b ? 0 : Math.sin(Math.PI * smooth((f - a) / (b - a)));
    const ramp = (f, a, b) => smooth((f - a) / (b - a));

    // leg solve: hip joint `hp` above the bed; each ankle `f` metres ahead of its hip (body frame), sole on the bed
    const A_ = 0.45, B_ = 0.385;
    let maxLegL = 0;
    function solveLegs(o, hp, back) {
      for (const s of ['L', 'R']) {
        const f = FOOT[s] + back, D = hp - 0.08, Lr = Math.hypot(f, D); maxLegL = Math.max(maxLegL, Lr);
        const L = Math.min(A_ + B_ - 1e-3, Lr);
        o['k' + s] = Math.PI - Math.acos(Math.max(-1, Math.min(1, (A_ * A_ + B_ * B_ - L * L) / (2 * A_ * B_))));
        o['th' + s] = -(Math.atan2(f, D) + Math.acos(Math.max(-1, Math.min(1, (A_ * A_ + L * L - B_ * B_) / (2 * A_ * L)))));
      }
      return o;
    }

    // world helpers (all scratch, no allocation per frame)
    const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _up = new V3(0, 1, 0), _fd = new V3();
    const CW = (x, y, z, out) => chest.localToWorld(out.set(x, y, z));
    const RW = (x, y, z, out) => root.localToWorld(out.set(x, y, z));
    const diag = { gapL: 0, gapR: 0, phase: '', rockY: 0, staffFootY: 0, legL: 0 };
    const rockQ0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, 0.08, 0.05));   // carried orientation (chest space)
    const ROCK_IN_CHEST = new V3(0.0, -0.06, 0.262);
    const _rockCarryP = new V3(), _rockCarryQ = new THREE.Quaternion(), _cq = new THREE.Quaternion();
    // grip points on the rock's sides (rock space), a little below its middle so the hands support it
    const POLE = [0.9, -0.6, -0.5];
    const GRIP_L = new V3(RX + 0.012, -0.035, 0.02), GRIP_R = new V3(-RX - 0.012, -0.035, 0.02);
    const _staffFoot = new V3(), _staffTop = new V3(), _sdir = new V3();
    function placeStaff(foot, top, roll) {
      _sdir.subVectors(top, foot).normalize();
      staff.position.copy(foot); staff.quaternion.setFromUnitVectors(_up, _sdir);
      _q2.setFromAxisAngle(_sdir, roll); staff.quaternion.premultiply(_q2);
      staff.updateMatrixWorld(true);
    }

    // Foam weight where the held rock crosses the surface, as a function of time only (the chest path is the same in
    // both arms): used for the rock in M and, with the same size and timing, for the staff's plunge in C.
    function entryRing(st, dur, f, heave, h1, h2) {
      const slip = h1 * Math.sin(Math.PI * clamp01((f - K.H1[0]) / (K.H1[1] - K.H1[0]))) + h2 * Math.sin(Math.PI * clamp01((f - K.H2[0]) / (K.H2[1] - K.H2[0])));
      CW(ROCK_IN_CHEST.x, ROCK_IN_CHEST.y - 0.04 * heave + 0.03 * slip, ROCK_IN_CHEST.z, _e);
      const tRel = K.REL * dur, lw = keyP(f, 0.006);
      let y = lerp(_e.y, REL_P.y, lw);
      if (st >= tRel) { const u = clamp01((st - tRel) / 1.1); y = lerp(REL_P.y, REST_P.y, u * u * (3 - 2 * u)); }
      const top = y + RY, bot = y - RY;
      return bot < WL && top > WL - 0.06 ? clamp01((WL - bot) / 0.1) * clamp01((top - WL + 0.06) / 0.1) : 0;
    }
    function update(st, dur, cond) {
      const vis = st != null;
      root.visible = blob.visible = vis; rock.visible = vis && cond !== 'control'; staff.visible = vis && cond === 'control'; packBlob.visible = false;
      straps.visible = false; pack.visible = false; map.visible = false; packet.visible = false;
      for (let i = 0; i < 5; i++) PL.setSource(i, 0, 0, 0, 0);
      if (!vis) return;
      const Mi = cond !== 'control', f = st / dur;
      // ---- body ----
      const h1 = bell(f, K.H1[0], K.H1[1]), h2 = bell(f, K.H2[0], K.H2[1]), heave = Math.max(h1, h2);
      const notice = ramp(f, K.NOTICE[0], K.NOTICE[1]) * (1 - ramp(f, K.KEY, K.KEY + 0.012));
      const bend = keyP(f, 0.004) * (1 - ramp(f, K.SOFT[0], K.SOFT[1]));
      const rest = ramp(f, K.SOFT[0], K.SOFT[1]);
      const gaze = ramp(f, K.GAZE[0], K.GAZE[0] + 0.025) * (1 - ramp(f, K.GAZE[1] - 0.025, K.GAZE[1]));
      let pose = mixP(BRACE, HITCH, heave * 0.7);
      pose = mixP(pose, Mi ? LOOKDN : LOOKCP, notice);
      pose = mixP(pose, BEND, bend);
      pose = mixP(pose, REST, rest * (1 - bend));
      if (gaze > 0) { const g = mixP(pose, GAZE, gaze); pose.hx = g.hx; pose.hy = g.hy; }
      if (!Mi && heave > 0) { pose.hx += 0.28 * heave; pose.hy -= 0.12 * heave; }   // C: reads the waterline mark on the staff
      if (!Mi && rest > 0) { pose.hx -= 0.06 * rest; pose.hy += 0.1 * rest; }   // C looks at the compass head on the staff top (in front of him)
      const braceW = 1 - rest;                                     // the current's push shows while he braces
      // the current: a slow deterministic sway (pure function of st), weaker once he stops bracing
      const sw = Math.sin(2 * Math.PI * st / 3.7) * 0.6 + Math.sin(2 * Math.PI * st / 1.9 + 1.1) * 0.4;
      pose.tx += 0.012 * sw * (0.5 + 0.5 * braceW); pose.tz += 0.015 * sw; pose.px = 0.012 * sw * (0.4 + 0.6 * braceW);
      // stronger surges of the current while he braces (same moments in both arms, clear of every event onset): he is
      // pushed a little, gives at the knees and leans back into it
      let gust = 0; for (const g of GUSTS) gust = Math.max(gust, bell(f, g, g + 1.8 / dur) * (1 - rest));
      const gk = Math.sin(Math.PI * gust) * Math.sign(gust);
      pose.tx += 0.03 * gust - 0.015 * gk; pose.tz += 0.02 * gust; pose.hx -= 0.05 * gust; pose.px += 0.008 * gust;
      pose.br = (pose.br || 0) + breath(st, dur, Mi);
      let hp = lerp(HP.brace, HP.bend, bend); hp = lerp(hp, HP.rest, rest * (1 - bend)); hp -= 0.035 * heave + 0.025 * gust;
      let back = lerp(BACK.brace, BACK.bend, bend); back = lerp(back, BACK.rest, rest * (1 - bend));
      // fingers: spread around the stone, open after it goes; closed on the staff
      pose.gL = pose.gR = Mi ? lerp(0.34, 0.14, ramp(f, K.REL, K.REL + 0.006)) + 0.08 * rest : 0.92; pose.tL = pose.tR = Mi ? 0.15 : 0.8;
      HK.person.blink(st);
      solveLegs(pose, hp, back);
      applyPose(pose);
      pelvis.position.y = hp;
      root.position.copy(S0).addScaledVector(FWD, -back); root.rotation.y = HEAD_;
      root.updateMatrixWorld(true);

      // ---- hands and the held object ----
      let gL = 0, gR = 0;
      if (Mi) {
        // carried pose (chest space), with the slip and hitch on the heaves
        const slip = h1 * Math.sin(Math.PI * clamp01((f - K.H1[0]) / (K.H1[1] - K.H1[0]))) + h2 * Math.sin(Math.PI * clamp01((f - K.H2[0]) / (K.H2[1] - K.H2[0])));
        CW(ROCK_IN_CHEST.x, ROCK_IN_CHEST.y - 0.04 * heave + 0.03 * slip, ROCK_IN_CHEST.z, _rockCarryP);
        chest.getWorldQuaternion(_cq); _rockCarryQ.copy(_cq).multiply(rockQ0);
        const lw = keyP(f, 0.006);                                // lowering: from carried to the release point at the surface
        const tRel = K.REL * dur, tSink = 1.1;                      // sink to the bed over 1.1 s after the hands open
        if (st < tRel) {
          rock.position.copy(_rockCarryP).lerp(REL_P, lw); rock.quaternion.copy(_rockCarryQ).slerp(REL_Q, lw);
          rock.updateMatrixWorld(true);
          rock.localToWorld(_a.copy(GRIP_L)); rock.localToWorld(_b.copy(GRIP_R));
          gL = reach('L', _a, 1, POLE); gR = reach('R', _b, 1, POLE);
          diag.phase = lw > 0 ? 'lowering' : 'carry';
        } else {
          const u = clamp01((st - tRel) / tSink), e = u * u * (3 - 2 * u);
          rock.quaternion.copy(REL_Q).slerp(REST_Q, e);
          rock.position.copy(REL_P).lerp(REST_P, e);
          rock.updateMatrixWorld(true);
          // hands: open and part a little where they let go, then hang open at his sides, a little forward
          const op = ramp(st, tRel, tRel + 0.6), toRest = ramp(f, K.SOFT[0], K.SOFT[1]);
          _a.copy(GRIP_L).applyQuaternion(REL_Q).add(REL_P).addScaledVector(LEFT, 0.06 * op); _a.y += 0.03 * op;
          _b.copy(GRIP_R).applyQuaternion(REL_Q).add(REL_P).addScaledVector(LEFT, -0.06 * op); _b.y += 0.03 * op;
          RW(0.27, 0.83, 0.13, _c); RW(-0.27, 0.83, 0.11, _d);
          _a.lerp(_c, toRest); _b.lerp(_d, toRest);
          gL = reach('L', _a, 1, POLE); gR = reach('R', _b, 1, POLE);
          diag.phase = toRest > 0 ? 'rest' : 'released';
          // contact shade under the stone on the bed
          packBlob.visible = e > 0.3; packBlob.material.opacity = 0.45 * e; packBlob.position.set(REST_P.x, H(REST_P.x, REST_P.z) + 0.02, REST_P.z); packBlob.scale.set(0.55, 1, 0.48); packBlob.quaternion.identity();
        }
        // foam ring where the rock meets the surface (while it crosses it)
        const top = rock.position.y + RY, bot = rock.position.y - RY;
        if (bot < WL && top > WL - 0.06) PL.setSource(2, rock.position.x, rock.position.z, 0.17, clamp01((WL - bot) / 0.1) * clamp01((top - WL + 0.06) / 0.1));
        diag.rockY = rock.position.y;
      } else {
        // the staff: carried diagonally (top by the left shoulder, foot dipped in the water ahead, upstream), readings
        // on the heaves, compass check, one realignment (twist + upright), lowered until its foot stands on the bed
        CW(0.15 + 0.03 * notice, 0.2 + 0.12 * notice, 0.24 + 0.06 * notice, _staffTop);
        RW(-0.06, WLr - 0.14 - 0.08 * heave, 0.78, _a);           // where the carried foot points (in the water)
        _sdir.subVectors(_a, _staffTop).normalize();
        _staffFoot.copy(_staffTop).addScaledVector(_sdir, STAFF_L);
        // upright and lowered: foot on the bed 0.42 m ahead; top 1 m above it
        _b.copy(S0).addScaledVector(FWD, 0.56).addScaledVector(LEFT, 0.06); _b.y = BED;   // planted at a fixed spot, clear of his head
        const up = ramp(f, K.KEY + 0.008, K.HOLD[0]), lo = ramp(f, K.HOLD[1], K.REL);
        // upright but still held up: foot 0.28 m above the bed (in the water), then lowered onto it
        _c.copy(_b); _c.y += 0.28 * (1 - lo);
        _d.copy(_c); _d.y += STAFF_L;
        _staffFoot.lerp(_c, up); _staffTop.lerp(_d, up);
        if (up >= 1) { _staffFoot.copy(_c); _staffTop.copy(_d); }
        { const lean = 0.34 * ramp(f, K.SOFT[0] - 0.004, K.SOFT[0] + 0.022); if (lean > 0) { _staffTop.addScaledVector(FWD, -lean); _sdir.subVectors(_staffTop, _staffFoot).setLength(STAFF_L); _staffTop.copy(_staffFoot).add(_sdir); } }   // as he straightens he draws its top towards him and rests on it
        const roll = 0.65 * ramp(f, K.KEY, K.ADJ - 0.006) + 0.12 * Math.sin(Math.PI * clamp01((f - K.H1[0]) / (K.H1[1] - K.H1[0]))) * 0;   // the realignment twist
        placeStaff(_staffFoot, _staffTop, roll);
        // hands along the staff: carried grips (0.22 and 0.5 m from the top); after the plant they slide up to rest on the top
        const along = (dTop, out) => out.copy(_staffTop).addScaledVector(_sdir.subVectors(_staffFoot, _staffTop).normalize(), dTop);
        const slide = ramp(f, K.SOFT[0], K.SOFT[1]);
        const dn = 0.36 * bend;   // bent low, he holds the staff lower down
        along(lerp(lerp(0.17, 0.12, up), -0.01, slide) + dn, _a); along(lerp(lerp(0.36, 0.3, up), 0.06, slide) + dn, _b);
        // the grip point sits in the curled fingers, just off the staff's axis on the body side
        RW(0, 0, 0, _c); _e.subVectors(_c, _staffTop); _e.y = 0; _e.normalize();
        _a.addScaledVector(_e, 0.028); _b.addScaledVector(_e, 0.028);
        gL = reach('L', _a, 1, POLE); gR = reach('R', _b, 1, POLE);
        diag.phase = slide > 0 ? 'rest' : lo > 0 ? 'lowering' : up > 0 ? 'adjust' : 'carry';
        diag.staffFootY = _staffFoot.y - BED;
        // foam where the staff (and its current meter) meets the surface
        if (_staffFoot.y < WL && _staffTop.y > WL) {
          const t = (WL - _staffFoot.y) / Math.max(1e-3, _staffTop.y - _staffFoot.y);
          const ew = entryRing(st, dur, f, heave, h1, h2);   // the rock's entry-foam profile, so both key moments make the same ring
          PL.setSource(2, lerp(_staffFoot.x, _staffTop.x, t), lerp(_staffFoot.z, _staffTop.z, t), ew > 0.02 ? 0.17 : 0.035, ew > 0.02 ? ew : 0.9);
        }
      }
      // resting hands turn palm-down (onto the water in M, onto the staff top in C): a forearm twist about the wrist
      if (rest > 0) { const tw = (Mi ? -0.5 : 1.2) * rest; hands.L.rotation.y = tw; hands.R.rotation.y = -tw; hands.L.updateMatrixWorld(true); hands.R.updateMatrixWorld(true); }
      if (!Mi && staffHead) staffHead.material.color.setScalar(1 - 0.6 * ramp(f, K.SOFT[0], K.SOFT[1]));   // pale -> mid-grey (~0x9a968f) after the key moment
      diag.gapL = gL; diag.gapR = gR;
      // ---- legs meet the water: foam rings on the thighs ----
      for (const [i, s] of [[0, 'L'], [1, 'R']]) {
        feet[s].parent.getWorldPosition(_a); feet[s].parent.parent.getWorldPosition(_b);   // knee, hip
        const t = clamp01((WL - _a.y) / Math.max(1e-3, _b.y - _a.y));
        PL.setSource(i, lerp(_a.x, _b.x, t), lerp(_a.z, _b.z, t), lerp(0.075, 0.15, t * t), 0.55);   // the thigh widens into the hips near the hip joint
      }
      // contact shade on the bed under him
      blob.position.set(root.position.x, BED + 0.02, root.position.z); blob.scale.set(0.95, 1, 0.8); blob.quaternion.identity();
    }

    let fogOn = false, savedFog = null;
    function frame(st, dur, cond, t) {
      const on = group.visible;
      if (on !== fogOn && scene.fog) {
        if (on) { savedFog = { c: scene.fog.color.clone(), n: scene.fog.near, f: scene.fog.far }; scene.fog.color.copy(MFOG.color); scene.fog.near = MFOG.near; scene.fog.far = MFOG.far; }
        else if (savedFog) { scene.fog.color.copy(savedFog.c); scene.fog.near = savedFog.n; scene.fog.far = savedFog.f; }
        fogOn = on;
      }
      update(st, dur, cond);
    }
    const dev = () => ({ root, rock, staff, feet, hands, gripPoint, H, diag, BED, WL, REST_P, REST_MIN_Y, maxLegL: () => maxLegL, place: PL, group, stats: HK.stats });
    return { group, ownPlace: true, backdrop: 'river', update: frame, ambience: PL.ambience, dev };
  },
};
