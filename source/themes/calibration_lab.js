// Calibration (SOMA-C-T06B) with a scene of its own: the scale of its script, in a small laboratory open to the fields.
//
// The script: "Think of a high-precision digital scale in a laboratory ... You place a standard reference weight on the scale to test the
// output. If the numbers are skewed ... you manually hit the 'Tare' or 'Reset' button to zero out the error."
// The participant's own hands work a bench balance: switch on; the empty reading creeps away from zero and then jitters ("sensors often
// drift", "noise and distortion"); the 100 g weight goes on and reads too much; TARE; the weight comes off and the scale rests at zero.
// A screen behind the balance draws the same error as a line, so the change can be followed without bending the head.
// Reading, beats and cues are those of the shared-place version (gentleness_common.js). Pure function of session time.
import * as THREE from '../../vendor/three.module.js';
import { createHand, skinMaterial, createSeatedBody, mergeStatic, HB, FINGERS, THUMB, HP, mixHP, smooth, lerp } from './hands.js';
import { KEY, WEIGHT_T, scaleReading, createScaleProp, measureRefs, handQuat, tripTarget, env, track } from './gentleness_common.js';
import { buildLand } from './flock.js';
import { mergeAll, paint } from './patience_seed_place.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const TOP = 0.735;                                             // bench top
export const BAL = { x: 0, z: -0.43, w: 0.2, d: 0.27, h: 0.062, panR: 0.05, panZ: -0.055 };   // balance on the bench
const PAN = new V3(BAL.x, TOP + BAL.h + 0.0125, BAL.z + BAL.panZ);
const CASE = new V3(0.185, TOP, -0.475);
const POINT = HP({ f: [[0.2, 0.22, 0.12], [1.0, 1.25, 0.6], [1.1, 1.35, 0.7], [1.15, 1.35, 0.7]], spread: [-0.08, 0, 0.08, 0.16], th: [0.5, 0.35, 0.35, 0.3], arch: 0.15 });
const FLAT = HP({ f: [[0.16, 0.26, 0.14], [0.14, 0.26, 0.14], [0.15, 0.27, 0.15], [0.18, 0.3, 0.16]], spread: [-0.1, 0, 0.1, 0.22], th: [0.12, 0.1, 0.12, 0.12], arch: 0.08 });
const E_POINT = [-0.62, 0.22, 2.95], REST = { R: { p: [0.235, TOP + 0.031, -0.195], e: [0.02, 0.3, Math.PI - 0.06] }, L: { p: [0.2, TOP + 0.031, -0.215], e: [0.02, 0.32, Math.PI - 0.06] } };

function buildRoom(ctx, group) {
  const { stdMat, M, Q } = ctx, W = 3.3, Z0 = -1.72, Z1 = 3.4, HH = 2.75;
  const white = [], wood = [], dark = [];
  const box = (L, w, h, d, x, y, z, hex) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); const n = g.toNonIndexed(); L.push(hex != null ? paint((n.deleteAttribute('uv'), n), hex) : n); };
  // walls: low sills with wide openings, so that the trees of the bird calls and the fields can be seen
  const WALL = 0xe9e6de, SILL = 0.86, HEAD = 2.36;
  box(white, 2 * W + 0.2, HH, 0.12, 0, HH / 2, Z1, WALL);
  for (const s of [-1, 1]) { box(white, 0.12, SILL, Z1 - Z0, s * W, SILL / 2, (Z0 + Z1) / 2, WALL); box(white, 0.12, HH - HEAD, Z1 - Z0, s * W, (HH + HEAD) / 2, (Z0 + Z1) / 2, WALL); for (const z of [Z0 + 0.06, 0.85, Z1 - 0.3]) box(white, 0.12, HEAD - SILL, z > 3 ? 0.6 : 0.12, s * W, (HEAD + SILL) / 2, z, WALL); }
  box(white, 2 * W, 0.62, 0.12, 0, 0.31, Z0, WALL); box(white, 2 * W, HH - HEAD, 0.12, 0, (HH + HEAD) / 2, Z0, WALL);
  box(white, 2 * W + 0.9, 0.12, Z1 - Z0 + 0.9, 0, HH + 0.06, (Z0 + Z1) / 2, 0xf1efe9);
  for (const x of [-1.75, 1.75]) box(white, 0.07, HEAD - 0.62, 0.09, x, (HEAD + 0.62) / 2, Z0, 0xd9d6cd);
  { const m = new THREE.Mesh(mergeAll(white), stdMat({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.4, emissive: 0xfff6e8, emissiveIntensity: 0.1 })); m.castShadow = m.receiveShadow = true; group.add(m); }
  { const L = [], sh = (y, n, sd) => { box(L, 1.9, 0.03, 0.26, -0.9, y, Z1 - 0.2, 0xb48a5e); for (let i = 0; i < n; i++) { const w = 0.1 + 0.07 * ((i * 37 + sd) % 5) / 4, hh = 0.16 + 0.11 * ((i * 53 + sd) % 7) / 6; box(L, w, hh, 0.18, -1.7 + i * 0.2, y + 0.015 + hh / 2, Z1 - 0.19, [0x5f7f8c, 0xd9d2c2, 0x8a9a78, 0xb7654a, 0xe6e0d2, 0x46586a][(i * 5 + sd) % 6]); } };
    sh(1.05, 9, 2); sh(1.5, 8, 5); sh(1.95, 9, 1); box(L, 0.92, 2.05, 0.05, 1.5, 1.03, Z1 - 0.07, 0xc9b28f); box(L, 0.03, 0.03, 0.08, 1.14, 1.02, Z1 - 0.12, 0x55595f);
    const m = new THREE.Mesh(mergeAll(L), stdMat({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.5 })); m.receiveShadow = true; m.castShadow = true; group.add(m); }
  // floor, bench top with its frame, stool of the participant, window boards
  box(wood, 2 * W, 0.05, Z1 - Z0, 0, 0.005, (Z0 + Z1) / 2); box(wood, 2 * W - 0.14, 0.035, 0.16, 0, 0.64, Z0 + 0.08);
  box(wood, 0.42, 0.05, 0.36, 0, 0.445, 0.1); for (const sx of [-0.16, 0.16]) for (const sz of [-0.02, 0.22]) box(wood, 0.035, 0.42, 0.035, sx, 0.21, sz);
  { const m = new THREE.Mesh(mergeAll(wood), M.wood); m.castShadow = m.receiveShadow = true; group.add(m); }
  const bench = []; box(bench, 3.4, 0.035, 0.74, 0, TOP - 0.0175, -0.6, 0xd7dad8); box(bench, 3.4, 0.05, 0.02, 0, TOP - 0.06, -0.25, 0xb9bdbb);
  for (const sx of [-1.62, 1.62]) for (const sz of [-0.28, -0.92]) box(bench, 0.05, TOP - 0.03, 0.05, sx, (TOP - 0.03) / 2, sz, 0x9aa09e);
  { const m = new THREE.Mesh(mergeAll(bench), stdMat({ vertexColors: true, roughness: 0.42 })); m.castShadow = m.receiveShadow = true; group.add(m); }
  // on the bench: a rack of weights, a notebook with a pencil, glassware
  const cyl = (L, r, h, x, y, z, hex, r2 = r, seg = 18) => { const g = new THREE.CylinderGeometry(r2, r, h, seg); g.translate(x, y + h / 2, z); const n = g.toNonIndexed(); n.deleteAttribute('uv'); L.push(paint(n, hex)); };
  box(dark, 0.3, 0.022, 0.07, 0.62, TOP + 0.011, -0.58, 0x7a5a3e); const steel = []; [0.019, 0.0165, 0.014, 0.0118, 0.0095, 0.008].forEach((r, i) => { const x = 0.505 + i * 0.046; cyl(steel, r, r * 1.7, x, TOP + 0.022, -0.58, 0xffffff); cyl(steel, r * 0.42, r * 0.8, x, TOP + 0.022 + r * 1.7, -0.58, 0xffffff); });
  { const g = new THREE.BoxGeometry(0.17, 0.012, 0.235); g.rotateY(0.16); g.translate(-0.46, TOP + 0.006, -0.42); const n = g.toNonIndexed(); n.deleteAttribute('uv'); dark.push(paint(n, 0x2f4a5c)); const h = new THREE.BoxGeometry(0.16, 0.002, 0.225); h.rotateY(0.16); h.translate(-0.46, TOP + 0.013, -0.42); const k = h.toNonIndexed(); k.deleteAttribute('uv'); dark.push(paint(k, 0xf3f0e6)); const c = new THREE.CylinderGeometry(0.0035, 0.0035, 0.16, 6); c.rotateX(Math.PI / 2); c.rotateY(0.7); c.translate(-0.44, TOP + 0.018, -0.42); const q = c.toNonIndexed(); q.deleteAttribute('uv'); dark.push(paint(q, 0xd9a441)); }
  cyl(dark, 0.028, 0.045, -0.98, TOP + 0.004, -0.66, 0x6f9fb4); cyl(dark, 0.021, 0.07, -0.86, TOP + 0.004, -0.72, 0xc58f4a);
  { const m = new THREE.Mesh(mergeAll(dark), stdMat({ vertexColors: true, roughness: 0.7 })); m.castShadow = m.receiveShadow = true; group.add(m); }
  { const m = new THREE.Mesh(mergeAll(steel), stdMat({ color: 0xc4a263, roughness: 0.32, metalness: 0.75 })); m.castShadow = true; group.add(m); }
  { const lathe = (P, x, z) => { const g = new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), 24); g.translate(x, TOP, z); const n = g.toNonIndexed(); n.deleteAttribute('uv'); return n; };
    const G = [lathe([[0, 0.002], [0.034, 0.002], [0.036, 0.006], [0.036, 0.1], [0.039, 0.104]], -0.98, -0.66), lathe([[0, 0.002], [0.024, 0.002], [0.025, 0.2], [0.028, 0.203]], -0.86, -0.72), lathe([[0, 0.002], [0.052, 0.003], [0.054, 0.01], [0.018, 0.105], [0.016, 0.15], [0.019, 0.153]], -1.15, -0.62)];
    const m = new THREE.Mesh(mergeStatic(G, ['position', 'normal']), new THREE.MeshStandardMaterial({ color: 0xdfeef0, transparent: true, opacity: 0.26, roughness: 0.04, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 2; group.add(m); }
}

function buildBalance(ctx, group) {
  const { stdMat } = ctx, L = [];
  const add = (g, hex) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); L.push(paint(n, hex)); };
  { // body: a wedge with a sloping front, drawn from the side and pulled out
    const s = new THREE.Shape(), b = 0.008, f = BAL.d / 2; s.moveTo(-f, 0.006); s.lineTo(f, 0.006); s.lineTo(f, 0.024); s.lineTo(f - 0.062, BAL.h); s.lineTo(-f, BAL.h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: BAL.w - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: 0.003, bevelSegments: 3 }); g.translate(0, 0, -(BAL.w / 2 - b)); g.rotateY(-Math.PI / 2); g.translate(BAL.x, TOP, BAL.z); add(g, 0xe8eae9); }
  for (const x of [-0.08, 0.08]) for (const z of [-0.11, 0.11]) { const c = new THREE.CylinderGeometry(0.012, 0.012, 0.008, 12); c.translate(BAL.x + x, TOP + 0.004, BAL.z + z); add(c, 0x33363a); }
  const m = new THREE.Mesh(mergeAll(L), stdMat({ vertexColors: true, roughness: 0.45 })); m.castShadow = m.receiveShadow = true; group.add(m);
  const steel = stdMat({ color: 0xcfd2d5, roughness: 0.24, metalness: 1 }), pan = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [BAL.panR, 0], [BAL.panR + 0.0015, 0.0012], [BAL.panR + 0.001, 0.0035], [BAL.panR - 0.001, 0.0035], [BAL.panR - 0.002, 0.0025], [0, 0.0025]].map(p => new THREE.Vector2(...p)), 40), steel);
  pan.position.set(PAN.x, PAN.y - 0.0025, PAN.z); pan.castShadow = pan.receiveShadow = true; group.add(pan);
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.012, 16), steel); st.position.set(PAN.x, PAN.y - 0.008, PAN.z); group.add(st);
  // front: display above, two keys below
  const cv = document.createElement('canvas'), ce = document.createElement('canvas'), CW = 512, CH = 200; cv.width = ce.width = CW; cv.height = ce.height = CH;
  const tex = new THREE.CanvasTexture(cv), et = new THREE.CanvasTexture(ce); tex.colorSpace = et.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = et.anisotropy = 8;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.178, 0.0695).rotateX(-Math.PI / 2), stdMat({ map: tex, emissiveMap: et, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.4 }));
  const slope = Math.atan2(BAL.h - 0.024, 0.062); face.position.set(BAL.x, TOP + (BAL.h + 0.024) / 2 + 0.0042, BAL.z + BAL.d / 2 - 0.031 + 0.0022); face.rotation.x = slope; group.add(face);
  const key = (x, hex) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0102, 0.005, 22).translate(0, 0.0025, 0), stdMat({ color: hex, roughness: 0.5 })); g.position.set(x, 0, 0.0165); face.add(g); g.castShadow = true; return g; };
  const tare = key(0.0520, 0x2f7f8f), power = key(-0.052, 0x55595f);
  let shown = null;
  const setReading = r => { const k = JSON.stringify(r); if (k === shown) return; shown = k;
    for (const [c, lit] of [[cv, 0], [ce, 1]]) { const g = c.getContext('2d'); g.fillStyle = lit ? '#000' : '#e4e7e6'; g.fillRect(0, 0, CW, CH); if (!lit) { g.fillStyle = '#16181b'; g.fillRect(38, 6, 436, 108); }
      g.fillStyle = r.on ? (lit ? '#7f9a8c' : '#a9c4b4') : lit ? '#000' : '#3b443f'; g.fillRect(48, 14, 416, 92);
      if (r.on) { g.fillStyle = lit ? '#000' : '#16201b'; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.font = 'bold 82px "DejaVu Sans Mono", "Courier New", monospace'; g.fillText(r.text, 408, 90); g.font = 'bold 34px sans-serif'; g.textAlign = 'left'; g.fillText(r.unit || 'g', 418, 90); g.font = 'bold 22px sans-serif'; if (r.zero) g.fillText('→0←', 56, 42); if (r.stable) { g.beginPath(); g.arc(68, 84, 9, 0, 7); g.fill(); } }
      if (!lit) { g.fillStyle = '#2b2f33'; g.font = 'bold 21px sans-serif'; g.textAlign = 'center'; g.fillText('TARE', 405, 192); g.fillText('ON / OFF', 107, 192); g.font = '16px sans-serif'; g.fillStyle = '#6b7075'; g.fillText('200 g  ×  0.01 g', 256, 168); } }
    tex.needsUpdate = et.needsUpdate = true; };
  return { setReading, tare, power, face };
}

/* The screen: the error of the reading over the session so far, as one line around zero */
function buildScreen(ctx, group) {
  const { stdMat } = ctx, W = 640, H = 360, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const L = [], add = (g, hex) => { const n = g.toNonIndexed(); n.deleteAttribute('uv'); L.push(paint(n, hex)); }, z = -0.86, y = 1.045;
  add(new THREE.BoxGeometry(0.52, 0.3, 0.022).translate(0, y, z), 0x25282c); add(new THREE.BoxGeometry(0.05, 0.16, 0.02).translate(0, TOP + 0.08, z - 0.012), 0x3a3e43); add(new THREE.BoxGeometry(0.2, 0.012, 0.14).translate(0, TOP + 0.006, z - 0.01), 0x3a3e43);
  const m = new THREE.Mesh(mergeAll(L), stdMat({ vertexColors: true, roughness: 0.5 })); m.castShadow = m.receiveShadow = true; group.add(m);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.496, 0.279), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false })); s.position.set(0, y, z + 0.0116); group.add(s);
  let key = null, cache = null; const DT = 0.25;
  const err = (st, tl) => { const r = scaleReading(st, tl); if (!r.on) return null; const v = parseFloat(r.text); if (!Number.isFinite(v) || v > 500) return undefined; return Math.max(-0.62, Math.min(0.62, v > 50 ? v - 100 : v)); };
  return { update(st, tl) {
    const n = Math.floor(st / DT), k = tl.key + '|' + n; if (k === key) return; key = k;
    if (!cache || cache.key !== tl.key) { const a = []; for (let i = 0; i * DT <= tl.dur; i++) { const e = err(i * DT, tl); a.push(e === undefined ? a[i - 1] : e); } cache = { key: tl.key, a }; }
    const g = cv.getContext('2d'), X = i => 58 + 556 * i * DT / tl.dur, Y = e => 190 - e * 210; g.fillStyle = '#10181c'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#26343a'; g.lineWidth = 2; for (const e of [-0.5, -0.25, 0.25, 0.5]) { g.beginPath(); g.moveTo(58, Y(e)); g.lineTo(614, Y(e)); g.stroke(); }
    g.strokeStyle = '#7f959c'; g.lineWidth = 2; g.beginPath(); g.moveTo(58, Y(0)); g.lineTo(614, Y(0)); g.stroke();
    g.fillStyle = '#a9bbc1'; g.font = '22px sans-serif'; g.textAlign = 'left'; g.fillText('Error of the reading (g)', 58, 42); g.textAlign = 'right'; g.font = '20px sans-serif'; g.fillText('0.5', 50, Y(0.5) + 7); g.fillText('0', 50, Y(0) + 7); g.fillText('−0.5', 50, Y(-0.5) + 7);
    g.strokeStyle = '#6fd3c0'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); let pen = false, lx = 0, ly = 0; for (let i = 0; i <= Math.min(n, cache.a.length - 1); i++) { const e = cache.a[i]; if (e == null) { pen = false; continue; } lx = X(i); ly = Y(e); pen ? g.lineTo(lx, ly) : g.moveTo(lx, ly); pen = true; } g.stroke();
    if (pen) { g.fillStyle = '#d8fff6'; g.beginPath(); g.arc(lx, ly, 6, 0, 7); g.fill(); } tex.needsUpdate = true; } };
}

export function buildLab(ctx, parent) {
  const group = new THREE.Group(); parent.add(group); const low = (ctx.Q.leaves || 1) < 0.9;
  buildLand(ctx, group, { lake: false, seat: false, keep: (x, z) => Math.abs(x) < 3.7 && z > -2.1 && z < 3.9 }); buildRoom(ctx, group);
  const bal = buildBalance(ctx, group), screen = buildScreen(ctx, group), prop = createScaleProp(ctx), { weight, caseG } = prop; group.add(weight, caseG); caseG.position.copy(CASE); caseG.scale.setScalar(1.15); weight.scale.setScalar(1.15);
  const seat = caseG.userData.seat.clone().multiplyScalar(1.15).add(CASE), body = createSeatedBody(ctx); group.add(body.mesh);
  const skin = skinMaterial(ctx.stdMat), h = low ? 0.0042 : 0.0036, hands = { R: createHand(ctx, { side: 1, mat: skin, h }), L: createHand(ctx, { side: -1, mat: skin, h }) }; group.add(hands.R.mesh, hands.L.mesh);
  const refs = measureRefs(hands.R, HB, FINGERS, THUMB), tipOf = () => hands.R.bones[HB.fingers[0][2]].localToWorld(new V3(0, 0.004, -(FINGERS[0].len[2] + 0.004)));
  hands.R.setPose(POINT); hands.R.placeWrist(new V3(), new Q4()); hands.R.mesh.updateMatrixWorld(true); refs.point = tipOf().applyMatrix4(new THREE.Matrix4().copy(hands.R.mesh.matrixWorld).invert());
  const S0 = { R: body.shoulders[1], L: body.shoulders[0] }, pole = { R: new V3(0.75, -0.6, 0.35).normalize(), L: new V3(-0.75, -0.6, 0.35).normalize() };
  group.updateMatrixWorld(true); const keyTop = b => b.localToWorld(new V3(0, 0.005, 0)), TARE = keyTop(bal.tare), POWER = keyTop(bal.power);
  const G = { birdYaw: 0, birdPos: new V3(), caseSeat: seat, panTop: PAN }, q = new Q4(), qe = new Q4(), W = new V3(), KN = 0.028 * 0.15;
  const press = (tl, f, dt, target, st) => { const k = tl.k, s = (st - tl.at(f)) / k; if (s < 0 || s > dt + 2.2) return null;   // reach, press at dt, back
    const w = track(s, [[0, 0], [dt - 0.3, 1], [dt + 0.7, 1], [dt + 2.2, 0]]), down = env(s, dt - 0.25, 0.25, 0.22, 0.3); return { w, grip: target.clone().add(new V3(0, 0.02 * (1 - down) - 0.0015 * down, 0.006 * (1 - down))), e: E_POINT, hp: POINT, ref: 'point', down }; };
  function place(nm, p, e, hp) { const sd = nm === 'R' ? 1 : -1; hands[nm].setPose(hp); hands[nm].placeArm(S0[nm], W.set(p[0] * sd, p[1], p[2]), handQuat(e, sd, q), pole[nm]); }
  const dev = {};
  function update(st, tl) {
    const vis = st != null; for (const m of [hands.R.mesh, hands.L.mesh, body.mesh, weight, caseG]) m.visible = vis; if (!vis) { bal.setReading({ on: false }); return; }
    const k = tl.k, br = 0.0012 * Math.sin(st * 1.35);
    place('L', [REST.L.p[0], REST.L.p[1] + br * 0.3, REST.L.p[2]], REST.L.e, FLAT);
    const tP = tl.at(KEY.PLACE), tC = tl.at(KEY.CARE), trip = (t0, end, lead) => track(st - t0, [[0, 0], [1.6 * k, 1], [lead * k, 1], [end * k, 0]]), wP = trip(tP, 8.8, 6.6), wC = trip(tC, 8.6, 6.4);
    let T = press(tl, KEY.LIFT, 1.2, POWER, st) || press(tl, KEY.TARE, 1.1, TARE, st), w = T ? T.w : 0;
    bal.power.position.y = -0.0022 * (T && st < tl.at(KEY.LOOSE) ? T.down : 0); bal.tare.position.y = -0.0022 * (T && st > tl.at(KEY.LOOSE) ? T.down : 0);
    if (!T && wP > 0) { T = tripTarget({ mode: 'place', w: wP, s: st - tP, k }, G); w = wP; } else if (!T && wC > 0) { T = tripTarget({ mode: 'remove', w: wC, s: st - tC, k }, G); w = wC; }
    let p = REST.R.p, e = REST.R.e, hp = FLAT;
    if (T) { if (T.ref === 'pinch') T.grip.y += KN; const wr = T.grip.clone().sub(refs[T.ref].clone().applyQuaternion(handQuat(T.e, 1, qe))), lift = 4 * w * (1 - w) * 0.035; p = [lerp(p[0], wr.x, w), lerp(p[1], wr.y, w) + lift, lerp(p[2], wr.z, w)]; e = e.map((v, i) => lerp(v, T.e[i], w)); hp = mixHP(FLAT, T.hp, w); }
    place('R', p, e, hp); dev.T = T; dev.w = w;
    if (T && T.attach) { hands.R.mesh.updateMatrixWorld(true); group.updateWorldMatrix(true, false); weight.position.copy(refs.pinch).applyMatrix4(hands.R.wrist.matrixWorld); weight.position.y -= weight.userData.knob.y * 1.15; }
    else weight.position.copy(st > tP + WEIGHT_T.land * k && st < tC + 2 * k ? PAN : seat);
    bal.setReading(scaleReading(st, tl)); screen.update(st, tl);
  }
  return { group, update, focus: o => o.set(BAL.x, TOP + 0.09, BAL.z), dev: { group, hands, refs, weight, PAN, seat, TARE, POWER, bal, state: dev, tip: tipOf } };
}
