// Letting Go, T05B intro (river): SOMA-M-T05B / SOMA-C-T05B. A place of its own (letting_go_river_place.js): the
// participant sits on a mossy boulder on the bank of a clear mountain river and stays there.
// Mindfulness: a man stands chest-deep and clings to a large boulder rooted in the riverbed, because he fights the current
// that pushes him downstream. He notices the strain, opens one hand, then the other, lifts his feet, lies back and floats
// away with the water. The boulder never moves and the river never changes: only what he does changes.
// Control (Orientation): the same man, in the same place, braced the same way against the same current, holds a graduated
// wading staff with a compass head and reads it. At the same moment he takes a new line, turns and wades the same path at the
// same speed, checking the instrument and steering back when the current sets him off his line.
// Every pose is a pure function of session time (st, dur, cond). Contract: themes/README.md.
import * as THREE from '../../vendor/three.module.js';
import { phaseTable } from './timeline.js';
import { P, mixP, walk, legH, footFwd, createHiker } from './hiker.js';
import { buildPlace, WL, ACTOR, BOULDER, flowSpeed, sAfter, flowDir, pathAt } from './letting_go_river_place.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const clamp01 = x => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ramp = (t, a, b) => smooth((t - a) / (b - a));
const bump = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(Math.PI * smooth((t - a) / (b - a)));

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

/* ---------- Shared beats, in seconds of a 120 s session (script line that is being spoken) ----------
   HOLD     0 - 44     braced against the current; pushes of water at 7, 14, 26, 38; small changes of grip and footing between
                       the events [M "hold onto a heavy rock, the current hits you hard" 36.4]
   NOTICE  44.6 - 48.6 M looks at his hands  [M "Your muscles get tired" 45.8]     C reads the compass  [C "run a test" 46.0]
   (butterfly 49.2 - 61.2: nothing new begins; both keep still, braced, breathing)
   WATER   61.4 - 63.4 both look along the water, downstream
   OPEN    64.6 - 66.4 M's grip softens [M "Now, imagine you let go of the rock" 64.2]     C lifts the staff clear
   HAND 1  66.2 - 67.4 M's near hand leaves the rock                                          C begins to turn to his new line
   HAND 2  67.6 - 68.6 the other hand follows
   LIFT    68.0 - 70.4 both leave the spot on the same path at the same speed. M: feet leave the bed ["You lift your feet"]
   LIE     68.6 - 73.8 M lies back, supported by the water ["You lie back in the water"]
   (chimes 78.0, bird 94.8: both are already moving evenly)
   DRIFT   to 120      M floats, slowly turning; C wades, reads (80 - 84, 92 - 94, 101 - 105) and corrects his line (72 - 78)
   All of it falls in the cloud event (63.6 - 73.6), which has no place in space and is not scored for orienting.
   In sessions of another length each beat starts at the same fraction; longer sessions do not play it in slow motion. */
const GUSTS = [7, 14, 26, 38], REGRIP = [[10.6, 11.8, 'L'], [28.8, 30.0, 'R'], [41.4, 42.5, 'L']], STEP = [[16.4, 17.5, 'R'], [31.6, 32.7, 'L']];
const T_GO = 68.0;

export default {
  id: 'letting_go_river',
  label: 'Letting Go / Orientation, T05B (river)',
  metaLabel: 'Letting Go / Orientation (T05B intro, river, man at a boulder)',
  scriptIds: { mindfulness: 'SOMA-M-T05B', control: 'SOMA-C-T05B' },
  condLabels: { mindfulness: 'Mindfulness (Letting Go, M-T05B)', control: 'Control (Orientation, C-T05B)' },
  durationS: 120,
  lines: LINES,
  // what happens when: base seconds (120 s session), each act tied to a line of its own script (see timeline.js)
  acts: {
    mindfulness: [{ id: 'notice', line: 6, from: 44.6, to: 48.8 }, { id: 'release', line: 8, from: 61.4, to: 113 }],
    control: [{ id: 'read', line: 7, from: 44.6, to: 48.8 }, { id: 'set off', line: 9, from: 61.4, to: 113 }],
  },
  build(ctx) {
    const { stdMat, scene } = ctx;
    const group = new THREE.Group(); scene.add(group);
    const PL = buildPlace(ctx, group);
    const { H } = PL;
    const MFOG = { color: new THREE.Color(0xc3d2de), near: 140, far: 3400 };

    /* ---------- The man ---------- */
    const HK = createHiker(ctx, group, { person: 'wader' }), _fd0 = new THREE.Vector3(), _fd1 = new THREE.Vector3(), _fq0 = new THREE.Quaternion(), _fq1 = new THREE.Quaternion();
    const { root, pelvis, chest, head, straps, pack, map, packet, blob, packBlob, applyPose, reach, gripPoint, feet, hands } = HK;
    straps.visible = false; pack.visible = false; map.visible = false; packet.visible = false;
    const BED = H(ACTOR.x, ACTOR.z);
    const F0 = flowDir(ACTOR.x, new V3());
    const YAW_UP = Math.atan2(BOULDER.x - ACTOR.x, BOULDER.z - ACTOR.z);      // he faces the boulder, upstream
    const FWD = new V3(Math.sin(YAW_UP), 0, Math.cos(YAW_UP)), LEFT = new V3(Math.cos(YAW_UP), 0, -Math.sin(YAW_UP));
    const S0 = new V3(ACTOR.x, BED, ACTOR.z);

    // the staff (control): 1.45 m graduated wading staff, compass head on top, a small current meter near the foot
    const STAFF_L = 1.45;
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
      for (let i = 0; i < 14; i++) add(new THREE.CylinderGeometry(0.02, 0.02, 0.1036, 12, 1, true), i % 2 ? 0xe2dcc8 : 0xc29a48, 0, 0.0518 + i * 0.1036);   // 10 cm bands
      for (let i = 1; i < 29; i++) add(new THREE.BoxGeometry(0.01, 0.005, 0.008), 0x262422, 0, i * 0.05, 0.02);                                 // ticks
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

    // Seen through the water, submerged parts lose light and take the water's colour (the transparent surface alone
    // leaves them too clear). Patched on this theme's own instances of the materials (hiker.js is not changed).
    const UW = `vec3 uwC = vec3( 0.075, 0.13, 0.14 ); float uwK = clamp( 0.4 + ( ${WL.toFixed(3)} - vUwY ) * 1.5, 0.0, 0.92 ) * step( vUwY, ${WL.toFixed(3)} ); gl_FragColor.rgb = mix( gl_FragColor.rgb, uwC * ( 0.8 + 0.2 * gl_FragColor.rgb / max( 0.001, max( gl_FragColor.r, max( gl_FragColor.g, gl_FragColor.b ) ) ) ), uwK );`;
    const wet = { value: 0 };   // 1 once he has lain in the water: cloth and hair stay dark
    const underwater = m => {
      if (m.userData.uw) return; m.userData.uw = true; const prev = m.onBeforeCompile, pkey = m.customProgramCacheKey();
      m.onBeforeCompile = (sh, r) => {
        if (prev) prev(sh, r); sh.uniforms.uWetAll = wet;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUwY; varying vec3 vUwB;').replace('#include <skinning_vertex>', '#include <skinning_vertex>\n vUwB = position; vUwY = ( modelMatrix * vec4( transformed, 1.0 ) ).y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUwY; varying vec3 vUwB; uniform float uWetAll;').replace('#include <dithering_fragment>', `#include <dithering_fragment>
          { // water climbs into the cloth in an uneven line, darkens it and gives it a shine of sky
            float ed = 0.035 * sin( vUwB.x * 47.0 + 2.0 * sin( vUwB.z * 31.0 ) ) + 0.02 * sin( vUwB.z * 83.0 + vUwB.x * 29.0 );
            float wetK = max( uWetAll * 0.85, 1.0 - smoothstep( ${(WL + 0.10).toFixed(3)}, ${(WL + 0.24).toFixed(3)}, vUwY + ed ) );
            #ifdef PERSON
              wetK *= 1.0 - 0.75 * max( vHead, vHand );   // skin hardly darkens
            #else
              wetK *= 1.0 - 0.65 * smoothstep( 1.35, 1.8, gl_FragColor.r / max( gl_FragColor.b, 1e-3 ) );
            #endif
            gl_FragColor.rgb *= 1.0 - 0.42 * wetK; float fr = pow( 1.0 - clamp( dot( normalize( normal ), normalize( vViewPosition ) ), 0.0, 1.0 ), 3.0 );
            gl_FragColor.rgb += wetK * ( 0.16 * fr + 0.05 * pow( max( 0.0, ( vec4( normalize( normal ), 0.0 ) * viewMatrix ).y ), 6.0 ) ) * vec3( 0.75, 0.86, 1.0 ); }
` + UW);
      };
      m.customProgramCacheKey = () => pkey + 'uw' + WL;
      m.needsUpdate = true;
    };
    root.traverse(n => { if (n.isMesh) { underwater(n.material); PL.refract(n.material); } });
    underwater(staff.material); underwater(staffHead.material); PL.refract(staff.material); PL.refract(staffHead.material);

    /* ---------- Where the hands hold the boulder (found once on its real surface) ---------- */
    // From his side towards the crest: the first place, 0.2 m left and right of the middle, where the stone stands clear of
    // the water and is flat enough to hook the fingers over.
    const GRIPS = {};
    for (const [s, sd, clear] of [['L', 1, 0.27], ['R', -1, 0.27]]) {
      let best = null;
      for (let d = 0.5; d < 1.7; d += 0.01) {
        const x = S0.x + FWD.x * d + LEFT.x * 0.17 * sd, z = S0.z + FWD.z * d + LEFT.z * 0.17 * sd, h = PL.boulderAt(x, z);
        if (h && h.y > WL + clear && h.n.y > 0.6) { best = { p: new V3(x, h.y, z), n: h.n }; break; }
      }
      if (!best) best = { p: S0.clone().addScaledVector(FWD, 0.8).setY(WL + 0.25), n: new V3(0, 1, 0) };
      best.p.addScaledVector(best.n, 0.022); GRIPS[s] = best;
    }

    /* ---------- Poses (upper body) ---------- */
    const HANG = P({ tx: 0.44, tz: 0.02, hx: -0.78, hy: -0.06, sh: 0.036 });                 // M: stretched out from the rock
    const HANGH = P({ tx: 0.44, tz: 0.02, hx: -0.3, hy: 0.0, sh: 0.036 }), HANGW = P({ tx: 0.42, tz: 0.02, hx: -0.5, hy: -0.85, ty: -0.1, sh: 0.034 });
    const BRACE = P({ tx: 0.42, tz: 0.02, hx: -0.1, hy: 0.0, sh: 0.034 });                 // C: leaning on the staff
    const LOOKH = P({ tx: 0.5, tz: 0.02, hx: 0.36, hy: 0.0, sh: 0.034 });                 // at his hands, or the compass
    const LOOKW = P({ tx: 0.46, tz: 0.02, hx: 0.16, hy: -0.85, ty: -0.1, sh: 0.03 });     // along the water, on the near side
    const EASE = P({ tx: 0.16, hx: 0.05, sh: 0.0 });
    const SIT = P({ tx: 0.32, hx: 0.1, thL: -1.15, thR: -1.0, kL: 1.15, kR: 1.0 });
    const FLOAT = P({ tx: 0.0, hx: -0.06, thL: -0.12, thR: -0.05, kL: 0.2, kR: 0.13 });
    const WADE = P({ tx: 0.1, hx: 0.06, thL: 0, thR: 0, kL: 0.06, kR: 0.06 });
    const HP0 = 0.79, HP_WADE = 0.885, FLOAT_Y = WL - 0.055, FLOAT_TILT = -1.47;

    // the leg reaches from the hip to a world point for the ankle (any body attitude)
    const A_ = 0.45, B_ = 0.385, _h = new V3();
    let maxLeg = 0;
    function legTo(s, ankle, out) {
      const sd = s === 'L' ? 1 : -1;
      _h.copy(ankle); root.worldToLocal(_h); const y = _h.y - pelvis.position.y, z = _h.z, L0 = Math.hypot(y, z), L = Math.min(A_ + B_ - 1e-3, L0); maxLeg = Math.max(maxLeg, L0); void sd;
      out.k = Math.PI - Math.acos(Math.max(-1, Math.min(1, (A_ * A_ + B_ * B_ - L * L) / (2 * A_ * B_))));
      out.th = -(Math.atan2(z, -y) + Math.acos(Math.max(-1, Math.min(1, (A_ * A_ + L * L - B_ * B_) / (2 * A_ * L)))));
      return out;
    }

    // breathing: [second, period, depth]; the phase is integrated so a change of rate never jumps (cached per length and arm)
    const BREATH = {
      m: [[0, 2.4, 0.05], [44, 2.2, 0.056], [49, 2.4, 0.05], [64, 2.5, 0.05], [70, 3.4, 0.06], [80, 4.8, 0.042], [120, 4.8, 0.038]],
      c: [[0, 2.4, 0.05], [44, 2.2, 0.056], [49, 2.4, 0.05], [64, 2.5, 0.05], [70, 3.0, 0.05], [80, 3.6, 0.038], [120, 3.6, 0.034]],
    };
    const brAt = (Kb, t, j) => { for (let i = 1; i < Kb.length; i++) if (t <= Kb[i][0]) return lerp(Kb[i - 1][j], Kb[i][j], smooth((t - Kb[i - 1][0]) / (Kb[i][0] - Kb[i - 1][0]))); return Kb[Kb.length - 1][j]; };
    const brCache = new Map();
    function breath(st, tl, Mi) {
      const key = tl.dur + tl.key + (Mi ? 'm' : 'c'), Kb = BREATH[Mi ? 'm' : 'c']; let ph = brCache.get(key);
      if (!ph) { if (brCache.size > 8) brCache.clear(); brCache.set(key, ph = phaseTable(tl, b => brAt(Kb, b, 1))); }
      return brAt(Kb, tl.base(st), 2) * Math.sin(ph(st));
    }

    /* ---------- The way downstream, the same in both arms ---------- */
    // Distance along the streamline: he is taken up by the water over 2.4 s, then moves exactly as fast as it does.
    const T_UP = 2.4;
    function travelled(t, k) {          // t in beat seconds, k real seconds per beat second
      const u = Math.max(0, t - T_GO) * k, U = T_UP * k;
      return sAfter(u < U ? u * u / (2 * U) : u - U / 2);   // seconds spent at the water's own speed -> metres
    }
    // sideways set of the current and the return to the line (m, + to the near bank); C steers it, M just rides it
    const setOff = t => 0.32 * ramp(t, 71.6, 74.6) * (1 - ramp(t, 75.0, 79.5)) - 0.16 * bump(t, 84, 94) + 0.14 * bump(t, 98, 110);
    const PTH = { x: 0, z: 0, dx: 0, dz: 0 };
    function pathPoint(t, k, out) { pathAt(travelled(t, k), PTH); const o = setOff(t); return out.set(PTH.x + PTH.dz * -o * -1 * -1, 0, PTH.z + Math.abs(PTH.dx) * o); }

    /* ---------- One moment ---------- */
    const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _p = new V3(), _q = new Q4(), _q2 = new Q4(), _qr = new Q4(), _up = new V3(0, 1, 0), _x = new V3(1, 0, 0), _z = new V3(0, 0, 1);
    const _staffFoot = new V3(), _staffTop = new V3(), _sdir = new V3(), LG = { L: {}, R: {} };
    const CW = (x, y, z, out) => chest.localToWorld(out.set(x, y, z)), RW = (x, y, z, out) => root.localToWorld(out.set(x, y, z));
    const diag = { gapL: 0, gapR: 0, phase: '', travelled: 0, speed: 0, tilt: 0, headY: 0, footL: 0, footR: 0, holdL: 0, holdR: 0 };
    const FOOT = Mi => Mi ? { L: [0.1, -0.26], R: [-0.11, -0.4] } : { L: [0.1, -0.05], R: [-0.11, -0.36] };                 // boots on the bed: [left, ahead] of the pelvis; the right leg props him from behind
    const POLE_ROCK = [0.75, -0.75, -0.2], POLE_ST = [0.9, -0.6, -0.5], POLE_FL = [0.6, -0.4, -0.7];
    function placeStaff(foot, top, roll) {
      _sdir.subVectors(top, foot).normalize(); staff.position.copy(foot); staff.quaternion.setFromUnitVectors(_up, _sdir);
      _q2.setFromAxisAngle(_sdir, roll); staff.quaternion.premultiply(_q2); staff.updateMatrixWorld(true);
    }
    // While he waits for the narration in a longer session, the struggle goes on at its natural pace: the 44 s of pushes, small
    // changes of grip and footing repeat (every other round the boots shift back again).
    const ROUND = 43.9;
    function struggle(st, tl) {
      const t = tl.base(st), a = tl.at(44 / 120), b = tl.at(48.8 / 120), c = tl.at(61 / 120);
      if (tl.dur <= 130) return { t, n: 0 };
      if (st < a) return { t: st % ROUND, n: Math.floor(st / ROUND) };
      const n0 = Math.floor(a / ROUND); if (st < b || c - b < 20) return { t: ROUND, n: n0 };
      if (st < c) { const x = st - b, m = Math.floor((c - b) / ROUND); return m > 0 && x < m * ROUND ? { t: x % ROUND, n: n0 + 1 + Math.floor(x / ROUND) } : { t: ROUND, n: n0 + m }; }
      return { t: ROUND, n: n0 + Math.max(0, Math.floor((c - b) / ROUND)) };
    }
    function update(st, tl, cond) {
      const vis = st != null;
      root.visible = blob.visible = vis; staff.visible = vis && cond === 'control'; packBlob.visible = false;
      straps.visible = false; pack.visible = false; map.visible = false; packet.visible = false;
      for (let i = 0; i < 5; i++) PL.setSource(i, 0, 0, 0, 0);
      if (!vis) return;
      const Mi = cond !== 'control', t = tl.base(st), k = 1, G = struggle(st, tl), gt = G.t;
      // ---- shared time courses ----
      let gust = 0; for (const g of GUSTS) gust = Math.max(gust, bump(gt, g, g + 2.2));
      let shove = 0; for (const g of GUSTS) shove += bump(gt, g + 0.15, g + 1.1) - 0.45 * bump(gt, g + 1.1, g + 2.6);
      const hands1 = ramp(t, 66.2, 67.4), hands2 = ramp(t, 67.6, 68.6), soft = ramp(t, 64.6, 66.4);
      const go = ramp(t, 68.2, 70.4), lift = ramp(t, 68.4, 70.4), lie = ramp(t, 68.6, 73.4);
      const lookH = ramp(t, 44.6, 45.8) * (1 - ramp(t, 47.6, 48.7)), lookW = ramp(t, 61.4, 62.6) * (1 - ramp(t, 63.6, 64.8));
      const hold = 1 - go;                                                       // 1 while he fights the current
      const sw = Math.sin(2 * Math.PI * st / 3.7) * 0.6 + Math.sin(2 * Math.PI * st / 1.9 + 1.1) * 0.4;   // the water never pushes evenly
      const trem = (Math.sin(st * 21) * 0.6 + Math.sin(st * 33.7 + 1) * 0.4) * 0.0022 * hold * (0.5 + 0.5 * ramp(t, 20, 45)) * (1 - soft);   // tiring arms
      const s = travelled(t, k); diag.travelled = s; diag.speed = (travelled(t + 0.05, k) - travelled(t - 0.05, k)) / (0.1 * k);
      pathPoint(t, k, _p);

      // ---- body: place, attitude, spine ----
      let pose = mixP(Mi ? HANG : BRACE, Mi ? HANGH : LOOKH, lookH); pose = mixP(pose, Mi ? HANGW : LOOKW, lookW); pose = mixP(pose, EASE, Math.max(soft * 0.22 + hands1 * 0.15, go));
      let hp, yaw, tilt = 0, roll = 0, py;
      const back = 0.045 * shove * hold + 0.012 * sw * hold;                      // he is pushed downstream and pulls himself back
      const flowYaw = Math.atan2(PTH.dx, PTH.dz);
      if (Mi) {
        // from standing to sitting back into the water to lying on it; the body turns about the hips
        const sit = ramp(t, 68.4, 70.4), ext = ramp(t, 70.4, 73.8);
        const leg0 = mixP(SIT, FLOAT, ext);
        // awake and at ease: a slow, loose paddle of the feet, the head turning to the sky and the trees, one knee drawn up and let go
        const pad = 0.055 * Math.sin(2 * Math.PI * st / 4.6), knee = bump(t, 88.5, 93.5) + bump(t, 108, 113);
        leg0.thL += (pad - 0.42 * knee) * ext; leg0.kL += (0.05 - 0.6 * pad + 0.75 * knee) * ext; leg0.thR -= pad * ext; leg0.kR += (0.05 + 0.6 * pad) * ext;
        leg0.hy += (0.3 * bump(t, 79, 87) - 0.34 * bump(t, 90, 100) + 0.25 * bump(t, 103, 111)) * ext; leg0.tz += 0.03 * Math.sin(2 * Math.PI * st / 6.1) * ext;
        pose = mixP(pose, leg0, sit);
        tilt = FLOAT_TILT * lie * (1 + 0.02 * Math.sin(st * 0.9)) + 0.42 * (1 - ramp(t, 67.6, 69.6)) + 0.03 * shove * hold;
        hp = HP0;
        const bob = 0.014 * Math.sin(2 * Math.PI * st / 3.9) + 0.007 * Math.sin(2 * Math.PI * st / 2.3 + 0.8);
        py = lerp(BED + HP0 + 0.01 * sw * hold, FLOAT_Y, ramp(t, 68.8, 72.4)) + (bob - 0.05 * bump(t, 69.6, 73.2)) * lie;
        // head downstream at first (he lay back from the rock); the current turns him slowly side-on, then a little to and fro
        yaw = YAW_UP + (1.35 * ramp(t, 72.5, 92) + 0.12 * Math.sin((t - 72) * 0.19) * ramp(t, 74, 84)) * lie + (flowYaw - Math.atan2(F0.x, F0.z));
        roll = 0.045 * Math.sin(2 * Math.PI * st / 5.3 + 0.6) * lie;
      } else {
        const w = ramp(t, 68.4, 70.6), stop = clamp01(diag.speed / 0.12);
        pose = mixP(pose, WADE, go);
        hp = lerp(HP0, HP_WADE, go); py = BED + hp;
        yaw = YAW_UP + (flowYaw - YAW_UP) * ramp(t, 67.4, 70.8);          // turning by way of the participant's bank, so his face is seen
        yaw += 0.22 * bump(t, 73.6, 78.6) - 0.1 * bump(t, 86, 93);                 // steers back to his line
        if (w > 0) pose = walk(pose, s, w * stop, 0.78, 0.55, 0.42, 0);
        const lookI = Math.max(ramp(t, 79.6, 80.6) * (1 - ramp(t, 83.4, 84.4)), ramp(t, 91.6, 92.4) * (1 - ramp(t, 93.6, 94.4)), ramp(t, 101, 102) * (1 - ramp(t, 104.6, 105.6)));
        pose.hx += 0.36 * lookI * go; pose.hy += 0.25 * bump(t, 72.2, 75.4) - 0.2 * bump(t, 85, 90) + 0.2 * bump(t, 96, 100);
        roll = 0;
      }
      pose.tx += (0.02 * sw + 0.05 * shove) * hold; pose.tz = (pose.tz || 0) + 0.018 * sw * hold + 0.03 * shove * hold; pose.px = 0.01 * sw * hold;
      pose.sh = (pose.sh || 0) + 0.012 * gust * hold; pose.br = (pose.br || 0) + breath(st, tl, Mi);
      // grip: hard while he holds on, softer, then open and loose
      if (Mi) { const g1 = lerp(lerp(0.46 + 0.1 * gust, 0.26, soft), 0.2, hands1), g2 = lerp(lerp(0.46 + 0.1 * gust, 0.26, soft), 0.2, hands2); pose.gR = lerp(g1, 0.3, lie); pose.gL = lerp(g2, 0.27, lie); pose.tL = pose.tR = lerp(0.12, 0.2, lie); pose.pR = ramp(t, 64.9, 66.7) * (1 - lie); pose.pL = ramp(t, 66.2, 68.0) * (1 - lie); }
      else { pose.gL = pose.gR = 0.95; pose.tL = pose.tR = 0.8; }
      HK.person.gaze(st, 0, 0, 1 - 0.7 * lie); HK.person.blink(st, Mi ? 0.5 * ramp(t, 73.5, 76) : 0);   // floating: heavy, half-closed lids
      HK.person.face(Mi ? (0.75 + 0.25 * gust) * hold * (1 - 0.6 * soft) : 0.4 * hold, Mi ? ramp(t, 71, 76) : 0);   // effort while he holds on, ease on the water; Orientation: effort while braced, then neutral

      if (!Mi && go > 0) {   // the hips ride at the height that puts the lower boot on the bed
        const fx = Math.sin(yaw), fz = Math.cos(yaw); let y = -1e9;
        for (const [L, sd] of [['L', 1], ['R', -1]]) { const f = footFwd(pose['th' + L], pose['k' + L]); y = Math.max(y, H(_p.x + fx * f + fz * 0.095 * sd, _p.z + fz * f - fx * 0.095 * sd) + legH(pose['th' + L], pose['k' + L])); }
        py = lerp(BED + HP0, y, go);
      }
      pelvis.position.y = hp;
      _q.setFromAxisAngle(_up, yaw); _qr.copy(_q).multiply(_q2.setFromAxisAngle(_x, tilt)).multiply(_q2.setFromAxisAngle(_up, roll));
      root.quaternion.copy(_qr);
      _a.set(0, hp, 0).applyQuaternion(_qr);
      root.position.set(_p.x - FWD.x * back, py, _p.z - FWD.z * back).sub(_a);
      root.updateMatrixWorld(true);
      // ---- legs: planted while he stands, then carried by the pose ----
      const FT = FOOT(Mi), plant = Mi ? 1 - lift : 1 - ramp(t, 68.2, 69.4);
      if (plant > 0) for (const L of ['L', 'R']) {
        let hop = 0; for (const [a, b, w] of STEP) if (w === L) hop = Math.max(hop, bump(gt, a, b));
        let shift = 0; for (const [a, b, w] of STEP) if (w === L) shift += ramp(gt, a, b); if (G.n % 2) shift = 1 - shift;
        const F = FT[L]; _c.copy(S0).addScaledVector(LEFT, F[0]).addScaledVector(FWD, F[1] + 0.05 * shift); _c.y = H(_c.x, _c.z) + 0.08 + 0.05 * hop;
        legTo(L, _c, LG[L]);
        pose['th' + L] = lerp(pose['th' + L], LG[L].th, plant); pose['k' + L] = lerp(pose['k' + L], LG[L].k, plant);
      }
      if (Mi) for (const L of ['L', 'R']) pose['a' + L] = lerp(pose['a' + L] || 0, -(pose['th' + L] + pose['k' + L]) - 0.62, lie);   // toes relax
      applyPose(pose); pelvis.position.y = hp; root.updateMatrixWorld(true);
      { let d = 0; for (const L of ['L', 'R']) { feet[L].getWorldPosition(_c); d = Math.max(d, 0.078 - (_c.y - H(_c.x, _c.z))); } if (d > 0) { root.position.y += d; root.updateMatrixWorld(true); } }   // boots stand on the bed, never in it

      // ---- hands ----
      if (Mi) {
        for (const [L, sd, off] of [['R', -1, hands1], ['L', 1, hands2]]) {
          const G = GRIPS[L]; let adj = 0; for (const [a, b, w] of REGRIP) if (w === L) adj = Math.max(adj, bump(gt, a, b));
          _a.copy(G.p).addScaledVector(G.n, 0.05 * adj + trem).addScaledVector(LEFT, 0.02 * adj * sd);
          // off the rock: a hand's breadth clear, then out to the side of the body, resting on the water
          _b.copy(G.p).addScaledVector(G.n, 0.09).addScaledVector(FWD, -0.1); _a.lerp(_b, ramp(off, 0, 0.45));
          CW(0.44 * sd, 0.02, 0.3 - 0.02 * sd, _c);                                 // in front of him, on the way out
          { const T = 5.4, p = 2 * Math.PI * (st / T + (sd > 0 ? 0 : 0.08)), a = 0.92 + 0.3 * Math.sin(p) + 0.05 * Math.sin(st * 0.37 + sd);   // loose arms sweep out and back through the water, no stroke
            CW((0.182 + 0.55 * Math.sin(a)) * sd, 0.19 - 0.55 * Math.cos(a), 0.085 + 0.03 * Math.cos(p), _d); } if (lie > 0) _d.y = lerp(_d.y, Math.min(_d.y, WL + 0.055), lie);
          _c.lerp(_d, lie); _a.lerp(_c, ramp(off, 0.35, 1) * (L === 'R' ? ramp(t, 66.9, 69.2) : ramp(t, 68.0, 69.8)));
          const g = reach(L, _a, 1, lie > 0.5 ? POLE_FL : POLE_ROCK);
          diag['gap' + L] = g; diag['hold' + L] = off <= 0 && adj < 0.02 ? 1 : 0;
          const tw = lerp(-0.9 * sd * (1 - off), 1.25 * sd, lie); hands[L].rotation.y = tw; hands[L].rotation.x = lerp(-0.35 * (1 - off), 0.12, lie); hands[L].updateMatrixWorld(true);
          if (lie > 0) {   // floating: the hand lies along the surface instead of standing up out of it
            const hd = hands[L], e = hd.matrixWorld.elements, dir = _fd0.set(-e[4], -e[5], -e[6]).normalize(), flat = _fd1.set(dir.x, -0.1, dir.z).normalize();
            const an = Math.min(1.15, dir.angleTo(flat)) * lie; if (an > 1e-3) { hd.parent.getWorldQuaternion(_fq0); _fd1.crossVectors(dir, flat).normalize(); _fq1.setFromAxisAngle(_fd1, an); hd.quaternion.premultiply(_fq0.clone().invert().multiply(_fq1).multiply(_fq0)); hd.updateMatrixWorld(true); }
          }
        }
        diag.phase = lie >= 1 ? 'float' : lift > 0 ? 'lift' : hands2 > 0 ? 'hand2' : hands1 > 0 ? 'hand1' : soft > 0 ? 'soften' : 'hold';
      } else {
        // the staff stands on the bed ahead of him and he leans on it; then it is carried across the body, its foot in the water
        _b.copy(S0).addScaledVector(FWD, 0.5).addScaledVector(LEFT, 0.02); _b.y = BED;
        let adj = 0; for (const [a, b] of REGRIP) adj = Math.max(adj, bump(gt, a, b));
        _b.y += 0.05 * adj; _staffFoot.copy(_b);
        _staffTop.copy(_b).addScaledVector(FWD, -0.12 + 0.02 * shove); _staffTop.y += STAFF_L; _sdir.subVectors(_staffTop, _staffFoot).setLength(STAFF_L); _staffTop.copy(_staffFoot).add(_sdir);
        const up = ramp(t, 65.0, 68.6), ph = s / 0.78;
        CW(0.1, 0.12, 0.36, _c); RW(-0.12, 0.35 + 0.05 * Math.cos(ph * 2 * Math.PI), 0.86, _d); _sdir.subVectors(_d, _c).setLength(STAFF_L); _d.copy(_c).add(_sdir);
        _staffTop.lerp(_c, up); _staffFoot.lerp(_d, up); _sdir.subVectors(_staffTop, _staffFoot).setLength(STAFF_L); _staffTop.copy(_staffFoot).add(_sdir);
        placeStaff(_staffFoot, _staffTop, 0.5 * ramp(t, 65, 67) + 0.4 * bump(t, 73, 77));
        const along = (dTop, out) => out.copy(_staffTop).addScaledVector(_sdir.subVectors(_staffFoot, _staffTop).normalize(), dTop);
        along(lerp(0.12, 0.1, up), _a); along(lerp(0.36, 0.27, up), _b);
        RW(0, hp, 0, _c); _e.subVectors(_c, _staffTop); _e.y = 0; _e.normalize(); _a.addScaledVector(_e, 0.024); _b.addScaledVector(_e, 0.024);
        diag.gapL = reach('L', _a, 1, POLE_ST); diag.gapR = reach('R', _b, 1, POLE_ST); diag.holdL = diag.holdR = 1;
        diag.phase = go >= 1 ? 'wade' : up > 0 ? 'set off' : 'hold';
        const tt = (WL - _staffFoot.y) / Math.max(1e-3, _staffTop.y - _staffFoot.y);
        if (tt > 0 && tt < 1) PL.setSource(1, lerp(_staffFoot.x, _staffTop.x, tt), lerp(_staffFoot.z, _staffTop.z, tt), 0.03, lerp(0.8, 0.3, go));
      }
      // ---- the water round him: the same in both arms. It piles up against a body that stands still and closes quietly
      // around one that travels with it (the river itself does not change) ----
      chest.getWorldPosition(_a); pelvis.getWorldPosition(_b);
      PL.setSource(0, lerp(_a.x, _b.x, 0.4), lerp(_a.z, _b.z, 0.4), lerp(0.19, 0.24, lie), lerp(0.85 + 0.15 * gust, 0.1, ramp(t, 68.4, 72)));
      // his hands and heels stir the surface a little as they drift
      const li = Mi ? Math.max(0, (lie - 0.3) / 0.7) : 0; ['L', 'R'].forEach((h, k) => { gripPoint(h, _c); PL.setSource(2 + k, _c.x, _c.z, 0.045, 0.34 * li * (1 - Math.min(1, Math.abs(_c.y - WL) / 0.12))); }); feet.L.getWorldPosition(_c); PL.setSource(4, _c.x, _c.z, 0.05, 0.2 * li);
      wet.value = Mi ? lie : 0;
      head.getWorldPosition(_a); feet.L.getWorldPosition(_b); feet.R.getWorldPosition(_c); _b.add(_c).multiplyScalar(0.5);   // how the surface meets him: along the body when he lies, round the waist when he stands
      if (lie < 1) { chest.getWorldPosition(_c); _a.lerp(_c, 1 - lie); _b.lerp(_c, 1 - lie); } PL.setBody(_a.x, _a.z, _b.x, _b.z, lerp(0.2, 0.17, lie), 0.35 + 0.65 * lie);
      head.getWorldPosition(_c); diag.headY = _c.y; diag.tilt = tilt; for (const L of ['L', 'R']) { feet[L].getWorldPosition(_c); diag['foot' + L] = _c.y - H(_c.x, _c.z); }
      // contact shade on the bed under him, gone when he floats
      blob.visible = plant > 0.02 || !Mi; blob.position.set(_p.x, H(_p.x, _p.z) + 0.02, _p.z); blob.scale.set(0.9, 1, 0.8); blob.quaternion.identity(); blob.material.opacity = 0.5 * (Mi ? plant : 1);
    }

    let fogOn = false, savedFog = null;
    function frame(st, dur, cond, t, tl) {
      const on = group.visible;
      if (on !== fogOn && scene.fog) {
        if (on) { savedFog = { c: scene.fog.color.clone(), n: scene.fog.near, f: scene.fog.far }; scene.fog.color.copy(MFOG.color); scene.fog.near = MFOG.near; scene.fog.far = MFOG.far; }
        else if (savedFog) { scene.fog.color.copy(savedFog.c); scene.fog.near = savedFog.n; scene.fog.far = savedFog.f; }
        fogOn = on;
      }
      update(st, tl, cond);
    }
    const dev = () => ({ root, staff, feet, hands, head, pelvis, chest, gripPoint, H, diag, BED, WL, GRIPS, BOULDER, flowSpeed, flowDir, maxLeg: () => maxLeg, rock: PL.rockMesh, inside: PL.boulderInside, place: PL, group, stats: HK.stats });
    return { group, ownPlace: true, backdrop: 'river', update: frame, ambience: PL.ambience, focus: o => head.getWorldPosition(o), dev };
  },
};
