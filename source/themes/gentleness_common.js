// Shared parts of the Gentleness themes (SOMA-M-T06B "Gentleness (B)" and its matched control SOMA-C-T06B "Calibration"):
// narration lines, the shared timeline of key moments, the precision scale used in the control arm, and the
// choreography of a pair of cupped hands holding either a small bird (mindfulness) or the scale (control).
// Both arms use the same beats at the same fractions of the session with the same amount of hand movement; only the
// held object and its script-matched action differ. Everything is a pure function of session time.
import * as THREE from '../../vendor/three.module.js';
import { HP, mixHP, addHP, smooth, clamp01, lerp, HB, THUMB } from './hands.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;

/* ---------- Narration: intro and bridge of each script, verbatim from the SOMA library ---------- */
export const LINES = {
  mindfulness: [
    'Welcome to this practice. Today we will explore Gentleness.',
    'Let’s start with an image.',
    'Imagine you are holding a very small, fragile bird in your cupped hands.',
    'This creature is delicate.',
    'If you hold your hands too loosely, the bird might fall, or it might fly away before it is ready.',
    'But if you close your hands even a little bit too tightly, you will crush it.',
    'To hold the bird safely, you need a very specific kind of effort.',
    'You need to be steady enough to provide support, but soft enough to do no harm.',
    'You are using your strength to protect, rather than to force.',
    'This balance is the true meaning of Gentleness.',
    'This quality changes how we feel. It softens the tension in our shoulders.',
    'It slows down our rushing mind.',
    'Instead of forcing our way through the moment, we move with a quiet respect for ourselves and the world around us.',
    'In our daily lives, we often rush or push ourselves. We treat our bodies like machines.',
    'But we can choose to handle our experience, and ourselves, with the same intentional care we would give to that small bird.',
    'Now, we will move into a short practice to explore this.',
  ],
  control: [
    'Welcome to this practice. Today we will explore the concept of Calibration.',
    'In our daily lives, we function as data processors, managing a constant stream of sensory inputs.',
    'However, our internal \'sensors\' often drift from accuracy.',
    'Instead of reading the raw data, we overlay our accumulated habits and expectations onto the incoming signal.',
    'This creates \'noise\' and distortion. We believe we are observing reality, but often, we are simply observing our own bias.',
    'Calibration is the process of identifying and eliminating this error to ensure precision.',
    'Think of a high-precision digital scale in a laboratory.',
    'Before you weigh a sample, you must verify the reading is accurate.',
    'You place a standard reference weight on the scale to test the output.',
    'If the numbers are skewed, you do not ignore the discrepancy.',
    'You manually hit the \'Tare\' or \'Reset\' button to zero out the error.',
    'When we practice Calibration, we are hitting that specific reset button. We stop assuming the data is correct.',
    'We actively audit our sensory inputs.',
    'We strip away the distraction to return to a neutral baseline.',
    'We verify that the input matches reality, ensuring that our system is zeroed, stable, and ready for accurate perception.',
    'Now, we will move into a short practice to explore this.',
  ],
};

/* ---------- Shared beats (fractions of the session). Word positions (0.02 + 0.9 * words before / total) in brackets.
   LIFT    0.082  M "Imagine you are holding ... bird" (0.082)            C "we function as data processors" (0.072-0.14)
   LOOSE   0.180  M "too loosely" (0.183)                                 C "'sensors' often drift" (0.14-0.175), "overlay" (0.175)
   TIGHT   0.290  M "too tightly" (0.294), "crush" (0.307)                C "'noise' and distortion ... our own bias" (0.25-0.33)
   RIGHT   0.385  M "steady enough" (0.391) ... "soft enough" (0.417)     C "Think of a high-precision digital scale" (0.39)
   PLACE   0.465  M "using your strength to protect" (0.444-0.49)         C "place a standard reference weight" (0.481-0.515; "reference" 0.498)
   SKEW    0.545  M "It softens the tension" (0.558)                      C "If the numbers are skewed" (0.554)
   TARE    0.595  M "It slows down our rushing mind" (0.585)              C "hit the 'Tare' or 'Reset' button" (0.593-0.61)
   RESPECT 0.665  M "a quiet respect" (0.669)                             C "hitting that specific reset button" (0.666)
   CARE    0.790  M "the same intentional care ... small bird" (0.80-0.867) C "We verify ... zeroed, stable" (0.79-0.85; "zeroed" 0.843)
   ---------- */
export const ACTS = {
  mindfulness: [{ id: 'lift', line: 2, from: 9.8, to: 13.2 }, { id: 'loose', line: 4, from: 21.6, to: 28.6 }, { id: 'tight', line: 5, from: 34.8, to: 41.6 }, { id: 'right', line: 7, from: 46.2, to: 51.2 }, { id: 'shelter', line: 8, from: 55.8, to: 64.8 }, { id: 'rouse', line: 10, from: 65.4, to: 69.2 }, { id: 'thumb', line: 11, from: 71.4, to: 75.6 }, { id: 'rest', line: 12, from: 79.8, to: 83.6 }, { id: 'stroke', line: 14, from: 94.8, to: 103.6 }],
  control: [{ id: 'lift', line: 1, from: 9.8, to: 13.2 }, { id: 'loose', line: 3, from: 21.6, to: 28.6 }, { id: 'tight', line: 4, from: 34.8, to: 41.6 }, { id: 'right', line: 5, from: 46.2, to: 51.2 }, { id: 'weight', line: 8, from: 55.8, to: 64.8 }, { id: 'skewed', line: 9, from: 65.4, to: 69.2 }, { id: 'tare', line: 10, from: 71.4, to: 75.6 }, { id: 'rest', line: 11, from: 79.8, to: 83.6 }, { id: 'remove', line: 14, from: 94.8, to: 103.6 }],
};
export const KEY = { LIFT: 0.082, LOOSE: 0.18, TIGHT: 0.29, RIGHT: 0.385, PLACE: 0.465, SKEW: 0.545, TARE: 0.595, RESPECT: 0.665, CARE: 0.79 };

/* ---------- small timing helpers ---------- */
// trapezoid envelope 0 -> 1 -> 0 (smooth edges): starts at t0, rises over r, holds h, falls over f (seconds)
export const env = (t, t0, r, h, f) => t < t0 ? 0 : t < t0 + r ? smooth((t - t0) / r) : t < t0 + r + h ? 1 : t < t0 + r + h + f ? 1 - smooth((t - t0 - r - h) / f) : 0;
export const ramp = (t, t0, r) => smooth((t - t0) / r);
// deterministic hash in [0, 1)
export const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// keyframe track of numbers [[t, v], ...] with smooth interpolation
export function track(t, K) {
  if (t <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return lerp(K[i - 1][1], K[i][1], smooth((t - K[i - 1][0]) / (K[i][0] - K[i - 1][0])));
  return K[K.length - 1][1];
}
export function trackV(t, K, out = new V3()) {   // [[t, [x,y,z]], ...]
  if (t <= K[0][0]) return out.fromArray(K[0][1]);
  for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const u = smooth((t - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return out.fromArray(K[i - 1][1]).lerp(_tv.fromArray(K[i][1]), u); }
  return out.fromArray(K[K.length - 1][1]);
}
const _tv = new V3();

// merge non-indexed geometries with position + normal
function mergeGeo(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3); let o = 0;
  for (const g of list) { if (!g.attributes.normal) g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nrm.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); return out;
}
/* ---------- The precision pocket scale, the reference weight and its case (control arm) ---------- */
// Scale frame: origin at the middle of its underside, long axis along z with the display at +z (towards the holder), top +y.
export const SCALE = { w: 0.066, h: 0.0175, l: 0.11, panZ: -0.017, panW: 0.058, dispZ: 0.034, tareX: 0.019, tareZ: 0.047 };
export function createScaleProp(ctx) {
  const { stdMat } = ctx, group = new THREE.Group(), parts = [];
  const plastic = stdMat({ color: 0x2b2e33, roughness: 0.42, metalness: 0.05 });
  const steel = stdMat({ color: 0xc9ccd0, roughness: 0.22, metalness: 1.0, envMapIntensity: 1.0 });
  const rbox = (w, h, d, r) => {   // rounded box (corners in plan view), y from 0 to h
    const s = new THREE.Shape(), x = w / 2 - r, z = d / 2 - r;
    s.moveTo(-x, -d / 2); s.lineTo(x, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -z); s.lineTo(w / 2, z); s.quadraticCurveTo(w / 2, d / 2, x, d / 2);
    s.lineTo(-x, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, z); s.lineTo(-w / 2, -z); s.quadraticCurveTo(-w / 2, -d / 2, -x, -d / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: 0.0018, bevelSize: 0.0018, bevelSegments: 2, curveSegments: 4 });
    g.rotateX(Math.PI / 2); g.translate(0, h, 0); return g;
  };
  const body = new THREE.Mesh(rbox(SCALE.w - 0.004, SCALE.h - 0.0036, SCALE.l - 0.004, 0.008), plastic); body.position.y = 0.0018; body.castShadow = body.receiveShadow = true; group.add(body);
  const pan = new THREE.Mesh(rbox(SCALE.panW - 0.003, 0.0012, SCALE.panW - 0.003, 0.004), steel); pan.position.set(0, SCALE.h + 0.0006, SCALE.panZ); pan.castShadow = pan.receiveShadow = true; group.add(pan);
  // faceplate: printed labels, the LCD (backlit) and two buttons
  const cw = 256, chh = 128, cv = document.createElement('canvas'), ce = document.createElement('canvas'); cv.width = ce.width = cw; cv.height = ce.height = chh;
  const fpW = 0.06, fpD = 0.03, fpZ = 0.039;
  const tex = new THREE.CanvasTexture(cv), etex = new THREE.CanvasTexture(ce); tex.colorSpace = etex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = etex.anisotropy = 4;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(fpW, fpD).rotateX(-Math.PI / 2), stdMat({ map: tex, emissiveMap: etex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.35, transparent: true }));
  face.position.set(0, SCALE.h + 0.0002, fpZ); group.add(face);
  let shown = null;
  // reading: { text, unit, zero, stable, on } ; draws only when it changes
  function setReading(r) {
    const key = JSON.stringify(r); if (key === shown) return; shown = key;
    for (const [c, lit] of [[cv, false], [ce, true]]) {
      const g = c.getContext('2d'); g.clearRect(0, 0, cw, chh);
      // LCD window
      const lx = 22, ly = 8, lw = 212, lh = 62;
      if (!lit) { g.fillStyle = '#16181b'; g.fillRect(lx - 6, ly - 5, lw + 12, lh + 10); }
      g.fillStyle = r.on ? (lit ? '#7f9a8c' : '#a9c4b4') : (lit ? '#000' : '#3b443f'); g.fillRect(lx, ly, lw, lh);
      if (r.on) {
        g.fillStyle = lit ? '#000' : '#16201b'; g.textBaseline = 'alphabetic'; g.textAlign = 'right';
        g.font = 'bold 50px "DejaVu Sans Mono", "Courier New", monospace'; g.fillText(r.text, lx + lw - 30, ly + 52);
        g.font = 'bold 20px sans-serif'; g.textAlign = 'left'; g.fillText(r.unit || 'g', lx + lw - 24, ly + 52);
        g.font = 'bold 13px sans-serif';
        if (r.zero) g.fillText('→0←', lx + 6, ly + 18);
        if (r.stable) { g.beginPath(); g.arc(lx + 13, ly + 46, 6, 0, Math.PI * 2); g.fill(); }
      }
      if (!lit) {   // printed labels next to the buttons
        g.fillStyle = '#c9ccd0'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center';
        g.fillText('TARE', 52, 120); g.fillText('ON/OFF', 204, 120);
        g.font = '10px sans-serif'; g.fillStyle = '#8d9196'; g.fillText('200 g × 0.01 g', 128, 96);
      }
    }
    tex.needsUpdate = etex.needsUpdate = true;
  }
  const btnGeo = new THREE.CylinderGeometry(0.0042, 0.0045, 0.0022, 16); btnGeo.translate(0, 0.0011, 0);
  const btnMat = stdMat({ color: 0x55595f, roughness: 0.5 });
  // the ON/OFF button is merged into the housing; TARE moves, so it is its own mesh
  { const g = btnGeo.clone(); g.translate(SCALE.tareX, SCALE.h - 0.0018, SCALE.tareZ); const b = body.geometry.toNonIndexed(); const gg = g.toNonIndexed(); gg.deleteAttribute('uv'); b.deleteAttribute('uv');
    body.geometry = mergeGeo([b, gg]); }
  const onBtn = null;
  const tare = new THREE.Mesh(btnGeo, btnMat); tare.position.set(-SCALE.tareX, SCALE.h, SCALE.tareZ); group.add(tare);
  setReading({ on: false });

  // reference weight (100 g, polished steel knob weight). Origin at its base centre.
  const weight = new THREE.Group();
  {
    const prof = [[0, 0], [0.0112, 0], [0.0118, 0.0008], [0.0118, 0.0185], [0.011, 0.0198], [0.0055, 0.0205], [0.0046, 0.0222], [0.0047, 0.0238],
      [0.0068, 0.0262], [0.0072, 0.0282], [0.0062, 0.0302], [0.003, 0.0314], [0, 0.0316]].map(([r, y]) => new THREE.Vector2(r, y));
    const g = new THREE.LatheGeometry(prof, 24); const m = new THREE.Mesh(g, steel); m.castShadow = true; m.receiveShadow = true; weight.add(m);
  }
  weight.userData.knob = new V3(0, 0.028, 0);   // where fingers pinch it
  // its case: a small wooden box with a felt insert and a round well (2 meshes)
  const caseG = new THREE.Group();
  {
    const wood = stdMat({ color: 0x9a7350, roughness: 0.65 }), felt = stdMat({ color: 0x2a3b4a, roughness: 0.95 });
    const box = new THREE.Mesh(rbox(0.05, 0.018, 0.05, 0.005), wood); box.castShadow = box.receiveShadow = true; caseG.add(box);
    const ring = new THREE.RingGeometry(0.0128, 0.0225, 28, 1); ring.rotateX(-Math.PI / 2); ring.translate(0, 0.0185, 0);
    const well = new THREE.CylinderGeometry(0.0128, 0.0128, 0.012, 24, 1, true); well.scale(-1, 1, 1); well.translate(0, 0.0125, 0);   // inside faces
    const bottom = new THREE.CircleGeometry(0.0128, 24).rotateX(-Math.PI / 2); bottom.translate(0, 0.0068, 0);
    const fg = mergeGeo([ring, well, bottom].map(g => { const n = g.toNonIndexed(); n.deleteAttribute('uv'); return n; }));
    caseG.add(new THREE.Mesh(fg, felt));
  }
  caseG.userData.seat = new V3(0, 0.0068, 0);   // where the weight stands in the case
  return { group, weight, caseG, setReading, tare, onBtn, panTop: new V3(0, SCALE.h + 0.0018, SCALE.panZ) };
}
// What the scale shows at time st (control arm)
export function scaleReading(st, tl) {
  const F = f => tl.at(f), k = tl.k, on = st > F(KEY.LIFT) + 1.2 * k;
  if (!on) return { on: false };
  if (st < F(KEY.LIFT) + 1.9 * k) return { on: true, text: '888.88' };
  const fmt = v => (Math.round(v * 100) / 100).toFixed(2);
  let v = 0;
  // drift while the hands loosen
  const tD = F(KEY.LOOSE) + 0.6 * k, dSteps = [0.01, 0.03, 0.06, 0.11, 0.17, 0.22, 0.28, 0.31, 0.34, 0.36];
  if (st > tD) { const i = Math.min(dSteps.length - 1, Math.floor((st - tD) / (0.55 * k))); v = dSteps[i]; }
  // noise while the hands grip
  const tN0 = F(KEY.TIGHT) + 0.5 * k, tN1 = F(KEY.TIGHT) + 5.2 * k;
  if (st > tN0 && st < tN1) { const n = Math.floor((st - tN0) / (0.18 * k)); v = 0.36 + (Math.round((hash(n) - 0.5) * 8) / 100); }
  // the reference weight: lands at PLACE + ~4.6 s, lifted off at CARE + ~3 s
  const tOn = F(KEY.PLACE) + WEIGHT_T.land * k, tOff = F(KEY.CARE) + WEIGHT_T.lift * k;
  const tTare = F(KEY.TARE) + 1.1 * k, tCal = tTare + 1.4 * k;
  const loaded = st > tOn && st < tOff;
  let text, zero = false, stable = false, offset = st < tTare ? 0.36 : 0;
  if (loaded) {
    const u = st - tOn;
    v = 100 + offset + (u < 0.25 ? 1.3 : u < 0.45 ? -0.42 : u < 0.6 ? 0.09 : 0);
    if (st > tTare && st < tCal) text = ' CAL ';
  } else if (st >= tOff) {
    const u = st - tOff; v = u < 0.2 ? 0.6 : u < 0.4 ? -0.05 : 0;
    zero = st > F(KEY.CARE + 0.05) ; stable = st > F(KEY.CARE + 0.052);
  }
  if (!text) text = fmt(v);
  // "skewed": the off reading blinks
  const tB = F(KEY.SKEW) + 0.3 * k; if (st > tB && st < tB + 2.4 * k && Math.floor((st - tB) / (0.4 * k)) % 2 === 1) return { on: true, text: '', unit: ' ' };
  return { on: true, text, zero, stable };
}
// timing (seconds at 120 s, scaled) of the right hand's trips with the weight
export const WEIGHT_T = { grab: 2.0, land: 4.6, lift: 2.6, drop: 5.0 };

/* ---------- Hand choreography ---------- */
// Poses (right hand; the left hand uses the same values, the rig mirrors them)
export const POSE = {
  cupM: HP({ f: [[0.38, 0.5, 0.3], [0.38, 0.55, 0.3], [0.42, 0.55, 0.3], [0.48, 0.55, 0.3]], spread: [-0.2, -0.02, 0.17, 0.36], th: [0.35, 0.5, 0.25, 0.3], arch: 0.3 }),
  cupC: HP({ f: [[0.3, 0.42, 0.25], [0.3, 0.45, 0.25], [0.3, 0.4, 0.22], [0.32, 0.38, 0.2]], spread: [-0.2, -0.02, 0.17, 0.36], th: [0.3, 0.12, 0.2, 0.25], arch: 0.22 }),
  open: { all: [-0.3, -0.35, -0.2], th: [-0.25, -0.35, -0.15, -0.15], arch: -0.15, spread: [-0.06, 0, 0.05, 0.1] },
  close: { all: [0.2, 0.28, 0.16], f: [null, null, [-0.04, -0.04, 0], [-0.08, -0.06, 0]], th: [0.25, 0.2, 0.15, 0.2], arch: 0.08, spread: [0.03, 0.0, -0.02, -0.03] },
  closeC: { all: [0.14, 0.2, 0.14], th: [0.1, 0.0, 0.08, 0.1], arch: 0.08, spread: [0.03, 0.0, -0.02, -0.03] },
  pinch: HP({ f: [[0.55, 0.6, 0.35], [0.7, 0.9, 0.5], [0.95, 1.2, 0.7], [1.05, 1.3, 0.7]], spread: [-0.1, 0, 0.1, 0.2], th: [0.55, 0.65, 0.25, 0.2], arch: 0.15 }),
  shelter: HP({ f: [[0.25, 0.35, 0.2], [0.25, 0.4, 0.22], [0.3, 0.42, 0.22], [0.35, 0.45, 0.22]], spread: [-0.18, -0.02, 0.14, 0.3], th: [0.15, 0.25, 0.15, 0.15], arch: 0.25 }),
  stroke: HP({ f: [[0.2, 0.3, 0.16], [0.24, 0.34, 0.18], [0.75, 0.95, 0.55], [0.85, 1.05, 0.55]], spread: [-0.22, -0.06, 0.12, 0.25], th: [0.45, 0.5, 0.3, 0.3], arch: 0.2 }),
};
// Base placement of the wrists in the cradle frame (origin where the held thing rests; x right, y up, z towards the holder)
// e = [pitch, yaw, roll]: pitch tilts the fingers up, yaw turns the fingers inwards (towards the other hand), roll raises the
// thumb side (about pi turns the palm down).
export const BASE = {
  M: { p: [0.038, -0.017, 0.064], e: [0.05, -0.01, 0.42] },
  C: { p: [0.04, -0.019, 0.07], e: [0.03, 0.0, 0.3] },
};
const _e = new THREE.Euler();
// wrist orientation for a right-hand state (mirrored for the left with side = -1)
export function handQuat(e, side, out = new Q4()) { return out.setFromEuler(_e.set(e[0], side * e[1], side * e[2], 'YXZ')); }

// State of both hands, the bird and the prop in the cradle frame at session time st.
// Returns { R: { p: V3, e: [3], hp }, L: {...}, bird: pose, wt: weight placement mode, k }
export function gentleState(st, tl, cond) {
  const M = cond !== 'control', F = f => tl.at(f), k = tl.k, S = s => s * k;
  const base = M ? BASE.M : BASE.C, cup = M ? POSE.cupM : POSE.cupC;
  const out = {};
  for (const side of [1, -1]) {
    const p = new V3(base.p[0], base.p[1], base.p[2]), e = base.e.slice();
    let hp = cup;
    // LIFT: the hands come up a little and towards the body, and stay there
    const lift = ramp(st, F(KEY.LIFT), S(2.6));
    p.y += 0.012 * lift; p.z += 0.01 * lift; e[0] += 0.04 * lift;
    // LOOSE: the hands part and flatten, the fingers open
    const lo = env(st, F(KEY.LOOSE), S(1.6), S(2.6), S(1.9));
    p.x += 0.007 * lo; e[2] -= 0.13 * lo; p.y -= 0.004 * lo; hp = addHP(hp, POSE.open, lo);
    // TIGHT: the hands close in and the fingers curl closer
    const ti = env(st, F(KEY.TIGHT), S(1.4), S(2.8), S(2.0));
    p.x -= 0.002 * ti; e[2] += 0.1 * ti; hp = addHP(hp, M ? POSE.close : POSE.closeC, ti);
    // RIGHT: settle into a soft, steady hold (a touch softer and lower than at the start), kept from now on
    const ri = ramp(st, F(KEY.RIGHT), S(3.0));
    p.y -= 0.004 * ri; hp = addHP(hp, { all: [-0.04, -0.06, -0.03] }, ri);
    // RESPECT: the hands rest a little lower
    const re = ramp(st, F(KEY.RESPECT), S(3.5));
    p.y -= 0.006 * re; p.z += 0.004 * re; e[0] -= 0.03 * re;
    out[side > 0 ? 'R' : 'L'] = { p, e, hp };
    out.lo = lo; out.ti = ti;
  }
  out.homeY = (out.R.p.y + out.L.p.y) / 2 - base.p[1];
  // ----- the right hand's trips (PLACE and CARE) -----
  // Positions are targets for the grip point (control) or the touch point (mindfulness), in the cradle frame;
  // the theme converts them to wrist placements with the hand rig's measured offsets.
  const R = out.R, home = R.p.clone();
  const trip = (t0, keys) => {   // keys: [[t (s after t0), weight 0..1 of the trip pose]]
    return track(st - t0, keys);
  };
  // PLACE
  const tP = F(KEY.PLACE), tC = F(KEY.CARE);
  const wP = trip(tP, [[0, 0], [S(1.6), 1], [S(6.6), 1], [S(8.8), 0]]), wC = trip(tC, [[0, 0], [S(1.6), 1], [S(6.4), 1], [S(8.6), 0]]);
  R.trip = null;
  if (wP > 0 || wC > 0) {
    if (M) {
      // shelter (PLACE): the right hand rises and curves around the far side of the bird; stroke (CARE): two fingers stroke its back
      if (wP > 0) R.trip = { mode: 'shelter', w: wP, u: (st - tP) / S(8.8) };
      else R.trip = { mode: 'stroke', w: wC, u: (st - tC) / S(8.6), s: st - tC, k };
    } else {
      if (wP > 0) R.trip = { mode: 'place', w: wP, s: st - tP, k };
      else R.trip = { mode: 'remove', w: wC, s: st - tC, k };
    }
  }
  // while the right hand is away the left hand moves under the middle and cups a little more
  const away = R.trip ? R.trip.w : 0;
  if (away > 0) { const L = out.L; L.p.x -= 0.016 * away; L.e[2] -= 0.1 * away; L.hp = addHP(L.hp, { all: [0.08, 0.1, 0.05] }, away); }
  // TARE: the left thumb moves (presses the button / strokes the bird's flank)
  const ta = env(st, F(KEY.TARE) + S(0.4), S(0.7), S(M ? 1.2 : 0.5), S(0.8));
  out.L.hp = addHP(out.L.hp, M ? { th: [0.35, 0.35, 0.25, 0.25] } : { th: [0.5, 0.85, 0.3, 0.2] }, ta);
  if (M) out.L.hp = addHP(out.L.hp, { th: [0.12 * Math.sin((st - F(KEY.TARE)) * 3.0), 0, 0, 0] }, ta);
  out.k = k; home.x += 0;
  return out;
}

/* ---------- The bird's behaviour (mindfulness arm) ---------- */
// pose for createBird().setPose: a calm, alert little bird with small head saccades, blinks and visible breathing,
// reacting to the hold: alert and ready to fly when the hands loosen, sleek and still when they close in (a startled
// posture only), then soft, fluffed and slow-breathing in the right hold.
export function birdPose(st, tl, trip) {
  const F = f => tl.at(f), k = tl.k, S = s => s * k;
  const calm = ramp(st, F(KEY.RIGHT) + S(1.0), S(3.0));
  // idle head saccades: a new gaze every ~2 s (longer once calm), a quick 0.15 s turn between them
  const slot = 2.1 + 1.2 * calm, n = Math.floor(st / slot), on = n * slot + hash(n) * 0.9;
  const tgt = i => [(hash(i + 11) - 0.5) * 1.1, (hash(i + 37) - 0.35) * 0.35, (hash(i + 59) - 0.5) * 0.35];
  const cur = st >= on ? tgt(n) : tgt(n - 1), prev = st >= on ? tgt(n - 1) : tgt(n - 2), tt = st >= on ? smooth((st - on) / 0.16) : 1;
  let yaw = lerp(prev[0], cur[0], tt) * (1 - 0.45 * calm), pitch = lerp(prev[1], cur[1], tt) * (1 - 0.4 * calm), roll = lerp(prev[2], cur[2], tt);
  // occasional quick blink
  const bs = 4.3, bn = Math.floor(st / bs), bt = st - (bn * bs + hash(bn + 101) * 3.2);
  let blink = bt > 0 && bt < 0.17 ? Math.sin(Math.PI * bt / 0.17) : 0;
  const p = { yaw, pitch, roll, neck: 0, fluff: 0.01, wing: 0, droop: 0, tailUp: 0, tailSpread: 0, eyeWide: 0, lean: [0, 0], crouch: 0 };
  // LIFT: looks up at you, head tilted
  const lk = env(st, F(KEY.LIFT) + S(0.9), 0.35, S(3.2), 0.6);
  p.yaw = lerp(p.yaw, 0.35, lk); p.pitch = lerp(p.pitch, 0.42, lk); p.roll = lerp(p.roll, 0.32, lk);
  // LOOSE: alert, leaning, wings half open; at "fly away" a crouch with the wings lifting, as if about to take off
  const lo = env(st, F(KEY.LOOSE) + S(1.0), 0.45, S(3.3), S(1.3));
  const fly = env(st, F(KEY.LOOSE) + S(3.0), 0.3, S(0.9), 0.5);
  const flut = env(st, F(KEY.LOOSE) + S(3.05), 0.15, 0.5, 0.3) * Math.sin((st - F(KEY.LOOSE)) * 2 * Math.PI * 9);
  p.wing = 0.55 * lo + 0.4 * fly + 0.22 * flut; p.tailUp = 0.25 * lo - 0.15 * fly; p.tailSpread = 0.8 * lo;
  p.neck += 0.005 * lo; p.eyeWide = Math.max(p.eyeWide, lo); p.lean = [0.14 * lo, 0.1 * fly]; p.crouch = 0.004 * fly;
  p.yaw = lerp(p.yaw, -0.7, lo * 0.7); p.pitch = lerp(p.pitch, 0.15, lo);
  // TIGHT: sleek, head drawn in, still, eyes wide, quick shallow breaths
  const ti = env(st, F(KEY.TIGHT) + S(0.7), 0.5, S(3.4), S(1.9));
  p.fluff -= 0.06 * ti; p.neck -= 0.0065 * ti; p.crouch += 0.004 * ti; p.eyeWide = Math.max(p.eyeWide, ti);
  p.yaw *= 1 - 0.85 * ti; p.pitch = lerp(p.pitch, -0.05, ti); p.roll *= 1 - ti; p.wing = Math.max(0, p.wing - ti); blink *= 1 - ti;
  // RIGHT: calm, fluffed, slow deep breaths; a slow blink as it settles
  p.fluff += 0.055 * calm; p.crouch += 0.002 * calm;
  const slowBlink = (t0, d) => { const u = (st - t0) / d; return u > 0 && u < 1 ? Math.sin(Math.PI * Math.min(1, u * 1.6)) ** 0.6 * (u < 0.62 ? 1 : 1 - smooth((u - 0.62) / 0.38)) : 0; };
  blink = Math.max(blink, slowBlink(F(KEY.RIGHT) + S(3.4), S(1.5)));
  // PLACE (shelter hand): looks up at the hand, then half-closes its eyes
  let half = 0;
  if (trip && trip.mode === 'shelter') {
    const u = trip.u; p.pitch = lerp(p.pitch, 0.5, env(u, 0.12, 0.08, 0.12, 0.1)); half = env(u, 0.35, 0.1, 0.35, 0.12) * 0.55;
  }
  // SKEW: a rousing shake of the feathers, then fluffier still
  const rs = st - F(KEY.SKEW) - S(0.9), rouse = rs > 0 && rs < 0.9 ? Math.sin(Math.PI * rs / 0.9) : 0;
  p.fluff += 0.09 * rouse + 0.015 * ramp(st, F(KEY.SKEW) + S(1.6), 1.0);
  p.roll += 0.25 * rouse * Math.sin(rs * 2 * Math.PI * 6); p.yaw += 0.2 * rouse * Math.sin(rs * 2 * Math.PI * 6 + 1);
  // TARE (thumb stroke on the flank): leans into it, eyes half closed
  const th = env(st, F(KEY.TARE) + S(0.6), 0.5, S(1.4), 0.7);
  p.roll = lerp(p.roll, -0.25, th); half = Math.max(half, 0.5 * th); p.lean[0] -= 0.05 * th;
  // RESPECT: a long, slow blink and settling
  blink = Math.max(blink, slowBlink(F(KEY.RESPECT) + S(0.6), S(2.0)));
  p.crouch += 0.0015 * ramp(st, F(KEY.RESPECT), S(2)); p.yaw *= 1 - 0.3 * ramp(st, F(KEY.RESPECT), S(2));
  // CARE (stroke on the back): eyes closed with each stroke, head tilted into it
  if (trip && trip.mode === 'stroke') { const c = env(trip.s, S(1.7), 0.4, S(4.0), 0.6); half = Math.max(half, 0.85 * c); p.roll = lerp(p.roll, 0.2, c); p.pitch = lerp(p.pitch, 0.1, c); }
  p.blinkL = p.blinkR = Math.max(blink, half);
  // breathing: quick and shallow when tense, slow and deep when calm
  p.breath = 0;
  const fast = Math.max(ti, lo * 0.6), slow = calm * (1 - fast);
  p.breath = Math.sin(st * 2 * Math.PI * 0.7) * (1 - fast - slow) + Math.sin(st * 2 * Math.PI * 1.6) * fast * 0.55 + Math.sin(st * 2 * Math.PI * 0.42) * slow * 1.35;
  p.breathAmp = 0.025;
  return p;
}

/* ---------- The right hand's trips: targets in the cradle frame ---------- */
// G: { birdYaw, birdPos, caseSeat (V3, cradle frame), panTop (V3, cradle frame, top of the pan) }
// returns { grip: V3 (target of the hand's working point), e, hp, pose name for the working-point offset, attach }
const KNOB = 0.028;
const E_PINCH = [-0.75, 0.45, 2.75], E_SHELTER = [-0.15, 1.3, 2.45], E_STROKE = [-0.35, 1.2, 2.9];
export function tripTarget(trip, G) {
  const k = trip.k || 1, S = x => x * k, s = trip.s ?? trip.u * S(8.8);
  const at = (x, y, z, b) => new V3(x, y, z).applyAxisAngle(_Y, G.birdYaw).add(G.birdPos).add(b ? new V3(...b) : _zero);
  const kn = G.caseSeat.clone().add(new V3(0, KNOB, 0)), pk = G.panTop.clone().add(new V3(0, KNOB, 0));
  const up = (v, y, z = 0) => v.clone().add(new V3(0, y, z));
  const P = POSE, open = mixHP(P.pinch, P.cupC, 0.55);
  let K, attach = false;
  if (trip.mode === 'place') {
    K = [[S(1.6), up(kn, 0.045, 0.01), open], [S(2.0), kn, P.pinch], [S(2.6), up(kn, 0.05), P.pinch], [S(4.0), up(pk, 0.035), P.pinch], [S(4.6), pk, P.pinch],
      [S(5.0), up(pk, 0.003), open], [S(6.6), up(pk, 0.045, 0.02), open]];
    attach = s > S(WEIGHT_T.grab) && s < S(WEIGHT_T.land);
  } else if (trip.mode === 'remove') {
    K = [[S(1.6), up(pk, 0.035), open], [S(2.0), pk, P.pinch], [S(2.6), up(pk, 0.045), P.pinch], [S(4.2), up(kn, 0.045), P.pinch], [S(5.0), kn, P.pinch],
      [S(5.4), up(kn, 0.004), open], [S(6.4), up(kn, 0.05, 0.02), open]];
    attach = s > S(2.0) && s < S(WEIGHT_T.drop);
  } else if (trip.mode === 'shelter') {
    const b = G.birdPos.clone().add(new V3(-0.028, 0.06, -0.006));   // fingertips above the bird's far left, palm over its back
    K = [[S(1.6), up(b, 0.012), P.shelter], [S(4.0), up(b, 0.006), P.shelter], [S(6.6), up(b, 0.01), P.shelter]];
  } else {   // stroke
    const nape = at(0, 0.074, 0.006), tail = at(0, 0.052, -0.036), up2 = (v, y) => up(v, y);
    K = [[S(1.6), up2(nape, 0.025), P.stroke], [S(2.0), up2(nape, 0.0035), P.stroke], [S(3.2), up2(tail, 0.004), P.stroke], [S(3.6), up2(tail, 0.028), P.stroke],
      [S(4.2), up2(nape, 0.025), P.stroke], [S(4.6), up2(nape, 0.0035), P.stroke], [S(5.8), up2(tail, 0.004), P.stroke], [S(6.4), up2(tail, 0.03), P.stroke]];
  }
  const e = trip.mode === 'shelter' ? E_SHELTER : trip.mode === 'stroke' ? E_STROKE : E_PINCH;
  let i = 1; while (i < K.length - 1 && s > K[i][0]) i++;
  const u = s <= K[0][0] ? 0 : smooth((s - K[i - 1][0]) / (K[i][0] - K[i - 1][0])), a = s <= K[0][0] ? K[0] : K[i - 1], b = s <= K[0][0] ? K[0] : K[i];
  const grip = a[1].clone().lerp(b[1], s > K[K.length - 1][0] ? 1 : u), hp = mixHP(a[2], b[2], s > K[K.length - 1][0] ? 1 : u);
  return { grip, e, hp, ref: trip.mode === 'place' || trip.mode === 'remove' ? 'pinch' : trip.mode, attach };
}
const _Y = new V3(0, 1, 0), _zero = new V3();

/* ---------- The actors (hands, bird, scale) driven in a cradle frame: shared by the variants ---------- */
// opts: { hands: { R, L } from createHand, bird (createBird), prop (createScaleProp), birdYaw, birdPos (V3, frame),
//   scaleP (V3, frame), caseWorld: () => { p: V3, q: Q4 } (where the case sits), place(sideName, W, q) (positions an arm+hand),
//   frame: () => { O: V3, Q: Q4 } (cradle frame in world), refOffsets { pinch, shelter, stroke } (right-hand wrist space) }
export function createGentleActors(o) {
  const { hands, bird, prop } = o, _q = new Q4(), _qe = new Q4(), _p = new V3(), _m = new THREE.Matrix4();
  const G = { birdYaw: o.birdYaw, birdPos: o.birdPos, caseSeat: new V3(), panTop: prop.panTop.clone().add(o.scaleP) };
  const toW = (F, p, out = new V3()) => out.copy(p).applyQuaternion(F.Q).add(F.O);
  const _tt = new V3(), _tw = [0, 0, 0, 0], THUMB_STEPS = [0.4, 0.2, 0.1, 0.05, 0.025, 0.012], THUMB_PTS = [];
  // the thumb must come over the edge onto the button, never through the scale: points along the thumb inside the
  // housing (scale space, with a 9 mm skin margin) are penalised
  const _sp = new V3(), _inv = new THREE.Matrix4();
  const inside = p => { _sp.copy(p).applyMatrix4(_inv); const m = 0.009;
    const dx = SCALE.w / 2 + m - Math.abs(_sp.x), dy = Math.min(_sp.y + m, SCALE.h + m - _sp.y), dz = SCALE.l / 2 + m - Math.abs(_sp.z);
    return dx > 0 && dy > 0 && dz > 0 ? Math.min(dx, dy, dz) : 0; };
  function solveThumb(H, hp, target, w) {
    const base = hp.th.slice(), cur = base.slice(), tb = H.bones[HB.thumb[2]], tm = H.bones[HB.thumb[1]], len = THUMB.len[2] - 0.004;
    prop.group.updateMatrixWorld(true); _inv.copy(prop.group.matrixWorld).invert();
    const thv = hp.th = base.slice();
    const cost = th => { for (let j = 0; j < 4; j++) thv[j] = th[j]; H.setPose(hp); H.mesh.updateMatrixWorld(true);
      let c = tb.localToWorld(_tt.set(0, 0, -len)).distanceTo(target);
      c += 3 * (inside(tb.localToWorld(_tt.set(0, 0, 0))) + inside(tb.localToWorld(_tt.set(0, 0, -len * 0.5))) + inside(tm.localToWorld(_tt.set(0, 0, 0))) + inside(tm.localToWorld(_tt.set(0, 0, -THUMB.len[1] * 0.5))));
      return c; };
    let best = cost(cur);
    for (const step of THUMB_STEPS) for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 4; i++) for (let sg = 1; sg >= -1; sg -= 2) {
      for (let j = 0; j < 4; j++) _tw[j] = cur[j]; _tw[i] = Math.max(-0.6, Math.min(1.9, _tw[i] + sg * step));
      const c = cost(_tw); if (c < best) { best = c; cur[i] = _tw[i]; }
    }
    for (let j = 0; j < 4; j++) thv[j] = lerp(base[j], cur[j], w); H.setPose(hp); H.mesh.updateMatrixWorld(true);
    return best;
  }
  function update(st, tl, cond) {
    const vis = st != null, M = cond !== 'control';
    for (const x of [hands.R.mesh, hands.L.mesh]) x.visible = vis;
    bird.mesh.visible = vis && M; prop.group.visible = prop.weight.visible = prop.caseG.visible = vis && !M;
    if (!vis) return null;
    const F = o.frame(), cw = o.caseWorld(), Fi = F.Q.clone().invert();
    G.caseSeat.copy(prop.caseG.userData.seat).applyQuaternion(cw.q).add(cw.p).sub(F.O).applyQuaternion(Fi);
    prop.caseG.position.copy(cw.p); prop.caseG.quaternion.copy(cw.q);
    const S = gentleState(st, tl, cond), R = S.R;
    if (R.trip) {
      const T = tripTarget(R.trip, G), off = o.refOffsets[T.ref];
      handQuat(T.e, 1, _qe);
      const wrist = T.grip.clone().sub(off.clone().applyQuaternion(_qe)), w = R.trip.w;
      R.p.lerp(wrist, w); R.e = R.e.map((v, i) => lerp(v, T.e[i], w)); R.hp = mixHP(R.hp, T.hp, w); R.attach = T.attach;
    }
    for (const [nm, sd] of [['R', 1], ['L', -1]]) {
      const hs = S[nm];
      _p.set(hs.p.x * sd, hs.p.y, hs.p.z); toW(F, _p, _p);
      _q.copy(F.Q).multiply(handQuat(hs.e, sd, _qe));
      hands[nm].setPose(hs.hp); o.place(nm, _p.clone(), _q.clone(), hs);
    }
    if (M) {
      bird.setPose(birdPose(st, tl, R.trip));
      const bp = o.birdPos.clone(); bp.y += S.homeY * 0.8 - 0.004 * S.lo; bp.x += 0.009 * S.lo;
      toW(F, bp, bird.mesh.position); bird.mesh.quaternion.copy(F.Q).multiply(_qe.setFromAxisAngle(_Y, o.birdYaw));
      hands.R.mesh.material.userData.hold.value.set(bird.mesh.position.x, bird.mesh.position.y + 0.027 * bird.mesh.scale.y, bird.mesh.position.z, 0.034 * bird.mesh.scale.y);
    } else {
      const sp = o.scaleP.clone(); sp.y += S.homeY * 0.85;
      toW(F, sp, prop.group.position);
      const tilt = R.trip ? R.trip.w : 0;
      prop.group.quaternion.copy(F.Q).multiply(_qe.setFromEuler(_e.set(0.02, 0, 0.035 * tilt)));
      hands.R.mesh.material.userData.hold.value.set(prop.group.position.x, prop.group.position.y + 0.012, prop.group.position.z, 0.046);
      prop.setReading(scaleReading(st, tl));
      // TARE: the left thumb tip is solved onto the button (small search over its joint angles, blended in with the
      // choreography's thumb envelope), and the button goes down only once the thumb is on it
      const taT = env(st, tl.at(KEY.TARE) + 0.4 * S.k, 0.7 * S.k, 0.5 * S.k, 0.8 * S.k);
      prop.tare.scale.y = 1 - 0.6 * smooth((taT - 0.82) / 0.18);
      if (taT > 0) { prop.group.updateMatrixWorld(true); prop.tare.updateMatrixWorld(true); solveThumb(hands.L, S.L.hp, prop.tare.localToWorld(_p.set(0, 0.0021, 0)), taT); }
      const onPan = st > tl.at(KEY.PLACE) + WEIGHT_T.land * S.k && st < tl.at(KEY.CARE) + 2.0 * S.k;
      if (R.trip && R.attach) {
        hands.R.mesh.updateMatrixWorld(true);
        prop.weight.position.copy(o.refOffsets.pinch).applyMatrix4(hands.R.wrist.matrixWorld).sub(prop.weight.userData.knob); prop.weight.quaternion.copy(F.Q);
      } else if (onPan) {
        prop.group.updateMatrixWorld(true); prop.weight.position.copy(prop.panTop).applyMatrix4(prop.group.matrixWorld); prop.weight.quaternion.copy(prop.group.quaternion);
      } else { prop.weight.position.copy(prop.caseG.userData.seat).applyQuaternion(cw.q).add(cw.p); prop.weight.quaternion.copy(cw.q); }
    }
    return S;
  }
  return { update, G };
}
// Measure the working points of a right hand (wrist space) for the trip poses
export function measureRefs(H, HB, FINGERS, THUMB) {
  const tipOf = (b, len) => b.localToWorld(new V3(0, 0, -len));
  const m = (hp, ref) => {
    H.setPose(hp); H.placeWrist(new V3(), new Q4()); H.mesh.updateMatrixWorld(true);
    const it = tipOf(H.bones[HB.fingers[0][2]], FINGERS[0].len[2] - 0.004), mt = tipOf(H.bones[HB.fingers[1][2]], FINGERS[1].len[2] - 0.004), tt = tipOf(H.bones[HB.thumb[2]], THUMB.len[2] - 0.004);
    const pad = H.bones[HB.fingers[0][2]].localToWorld(new V3(0, 0.0075, -(FINGERS[0].len[2] - 0.008))).add(H.bones[HB.fingers[1][2]].localToWorld(new V3(0, 0.0075, -(FINGERS[1].len[2] - 0.008)))).multiplyScalar(0.5);
    const out = ref === 'pinch' ? it.add(tt).multiplyScalar(0.5) : ref === 'stroke' ? pad : it.add(mt).multiplyScalar(0.5).add(new V3(0, 0.008, 0));
    return out.applyMatrix4(new THREE.Matrix4().copy(H.mesh.matrixWorld).invert());
  };
  return { pinch: m(POSE.pinch, 'pinch'), shelter: m(POSE.shelter, 'shelter'), stroke: m(POSE.stroke, 'stroke') };
}
