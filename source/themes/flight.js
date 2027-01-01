// Orientation (SOMA-C-T05B) with a scene of its own: the pilot of its script, seen from the edge of a grass airfield.
//
// The script: "any complex system will slowly drift off target ... a compass needle might pull slightly away from true north ... it requires
// an operator to run a test. Think of a pilot flying a plane ... They check the altitude. They verify the course. If the wind pushes the
// plane off track, they steer it back into place right away."
// A small plane flies a course marked by striped cones. On the table in front of the participant three instruments show what the script names:
// altitude, course (a map with the plane's place) and a compass. The needle creeps away from north, the plane creeps off its line; the
// participant's own finger sets the compass; the pilot corrects; a gust pushes the plane off, the wind sock fills, and he steers it back.
// The participant is not in the cockpit on purpose: a moving horizon can make people sick in a headset, and the bird calls, butterfly and
// chimes would make no sense in the air. Everything is a function of session time.
import * as THREE from '../../vendor/three.module.js';
import { createDeskHands } from './desk_hands.js';
import { buildLand } from './flock.js';
import { dressAirfield } from './control_dressing.js';
import { mergeAll, paint } from './patience_seed_place.js';
const V3 = THREE.Vector3, clamp01 = x => Math.min(1, Math.max(0, x)), smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); }, seg = (u, a, b) => smooth((u - a) / (b - a));
const TOP = 0.72;
/* ---------- What happens, in base seconds (120 s session); lines of C-T05B in brackets ---------- */
export const SET_AT = 46.4, SET_DT = 1.3;                                                                  // [46.0 "requires an operator to run a test"]
export const compassError = b => 13 * seg(b, 20, 45) * (1 - seg(b, SET_AT + SET_DT, SET_AT + SET_DT + 1.4));    // degrees [19-45 drift]
export const gust = b => seg(b, 71.6, 73.6) * (1 - seg(b, 76.5, 80.5));                                      // [71.3 "If the wind pushes the plane off track"]
export const offCourse = b => 11 * seg(b, 21, 46) * (1 - seg(b, 53, 59.5)) + 24 * seg(b, 71.8, 75.4) * (1 - seg(b, 75.8, 83));   // metres downwind
export const altitudeError = b => -6 * seg(b, 24, 48) * (1 - seg(b, 64, 69));                                // metres [63 "They check the altitude"]
const ALT = 27, C = { x: -16, z: -120, a: 100, b: 66 }, V = 18, WIND = new V3(0.86, 0, 0.51);
const ARC = (() => { const n = 720, t = new Float64Array(n + 1); for (let i = 0; i < n; i++) { const p = (i + 0.5) / n * 2 * Math.PI; t[i + 1] = t[i] + Math.hypot(C.a * Math.sin(p), C.b * Math.cos(p)) * 2 * Math.PI / n; } return t; })(), LEN = ARC[720];
const angleAt = s => { s = ((s % LEN) + LEN) % LEN; let lo = 0, hi = 720; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ARC[m] <= s) lo = m; else hi = m; } return (lo + (s - ARC[lo]) / (ARC[hi] - ARC[lo])) / 720 * 2 * Math.PI; };
// st: session time (the plane keeps its natural speed at every length); b: base time (what happens when)
export function planeAt(st, b, out) { const p = angleAt(V * st + 0.62 * LEN); return out.set(C.x + C.a * Math.cos(p), ALT + altitudeError(b) + 1.1 * Math.sin(st * 0.37), C.z - C.b * Math.sin(p)).addScaledVector(WIND, offCourse(b)); }

function buildPlane(ctx, group) {
  const L = [], add = (g, hex, x = 0, y = 0, z = 0) => { g.translate(x, y, z); const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); L.push(paint(n, hex)); };
  // nose towards +z; sizes in metres (span 9.6)
  const body = new THREE.LatheGeometry([[0.02, 3.0], [0.3, 2.9], [0.5, 2.3], [0.56, 1.2], [0.58, 0], [0.46, -1.4], [0.24, -3.2], [0.1, -4.2], [0.02, -4.25]].map(p => new THREE.Vector2(...p)), 14).rotateX(Math.PI / 2); body.scale(1, 1.15, 1); add(body, 0xf2efe6);
  add(new THREE.BoxGeometry(0.02, 0.2, 5.6).translate(0.55, 0.02, -0.6), 0xc4452f); add(new THREE.BoxGeometry(0.02, 0.2, 5.6).translate(-0.55, 0.02, -0.6), 0xc4452f);
  const wing = (span, c, th, x, y, z, hex) => { const g = new THREE.CylinderGeometry(1, 1, span, 14, 1).rotateZ(Math.PI / 2); g.scale(1, th / 2, c / 2); add(g, hex, x, y, z); };
  wing(9.6, 1.45, 0.2, 0, 0.72, 0.55, 0xf2efe6); wing(1.3, 1.46, 0.21, 4.2, 0.72, 0.55, 0xc4452f); wing(1.3, 1.46, 0.21, -4.2, 0.72, 0.55, 0xc4452f); wing(3.2, 0.85, 0.1, 0, 0.12, -3.85, 0xf2efe6);
  { const g = new THREE.CylinderGeometry(1, 1, 1.35, 12, 1); g.scale(0.05, 1, 0.5); add(g, 0xc4452f, 0, 0.72, -3.9); }
  add(new THREE.BoxGeometry(0.98, 0.5, 1.5), 0x31465a, 0, 0.52, 0.75); for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(0.035, 0.035, 2.3, 6).rotateZ(s * 1.02); add(g, 0xd9d5ca, s * 1.45, 0.1, 0.6); const w = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14).rotateZ(Math.PI / 2); add(w, 0x26282b, s * 0.85, -1.0, 0.7); const l = new THREE.CylinderGeometry(0.04, 0.04, 0.8, 6).rotateZ(s * 0.6); add(l, 0xd9d5ca, s * 0.62, -0.72, 0.7); }
  const m = new THREE.Mesh(mergeAll(L), ctx.stdMat({ vertexColors: true, roughness: 0.55, envMapIntensity: 0.9 })); m.castShadow = false; m.frustumCulled = false;
  const prop = new THREE.Mesh(new THREE.CircleGeometry(0.95, 24), new THREE.MeshBasicMaterial({ color: 0x8a8f94, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })); prop.position.z = 3.05; m.add(prop); m.scale.setScalar(1.45); group.add(m); return m;
}

function buildField(ctx, group) {
  const { stdMat, M } = ctx, L = [], add = (g, hex, x, y, z) => { g.translate(x, y, z); const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); L.push(paint(n, hex)); };
  // the course: striped cones a little inside the line the plane should fly over
  for (let i = 0; i < 8; i++) { const p = i / 8 * 2 * Math.PI + 0.3, x = C.x + C.a * Math.cos(p), z = C.z - C.b * Math.sin(p); for (let k = 0; k < 5; k++) add(new THREE.CylinderGeometry(1.25 - 0.22 * (k + 1), 1.25 - 0.22 * k, 1.9, 14), k % 2 ? 0xf4f1e8 : 0xd0512f, x, 0.95 + 1.9 * k, z); }
  // a hangar and a hut on the left, white edge boards along a mown strip
  { const g = new THREE.CylinderGeometry(9, 9, 22, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2); g.rotateY(0.5); g.scale(1, 0.8, 1); add(g, 0xb9c0be, -74, 0, -72); const d = new THREE.BoxGeometry(11, 5, 0.3); d.rotateY(0.5 + Math.PI / 2); add(d, 0x6d7c80, -74 + 11.1 * Math.cos(0.5), 2.5, -72 - 11.1 * Math.sin(0.5)); }
  for (let i = -7; i <= 7; i++) for (const z of [-34, -52]) add(new THREE.BoxGeometry(1.5, 0.3, 0.3), 0xf4f1e8, i * 11, 0.16, z);
  add(new THREE.CylinderGeometry(0.05, 0.07, 6.2, 8), 0xe6e2d8, 14, 3.1, -27);
  { const m = new THREE.Mesh(mergeAll(L), stdMat({ vertexColors: true, roughness: 0.85 })); m.castShadow = m.receiveShadow = true; group.add(m); }
  // table
  const W = []; const b = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); W.push(g.toNonIndexed()); }; b(1.5, 0.035, 0.62, 0, TOP - 0.0175, -0.5); b(1.36, 0.07, 0.03, 0, TOP - 0.07, -0.24); for (const x of [-0.68, 0.68]) for (const z of [-0.26, -0.75]) b(0.05, TOP - 0.03, 0.05, x, (TOP - 0.03) / 2, z);
  { const m = new THREE.Mesh(mergeAll(W), M.wood); m.castShadow = m.receiveShadow = true; group.add(m); }
  // wind sock: a cone of five rings; droop and swing follow the wind
  const N = 5, sock = new THREE.Group(); sock.position.set(14, 6.0, -27); group.add(sock); const seams = []; let par = sock;
  for (let i = 0; i < N; i++) { const r0 = 0.42 - 0.05 * i, g = new THREE.CylinderGeometry(r0 - 0.05, r0, 0.56, 14, 1, true).translate(0, 0.28, 0), m = new THREE.Mesh(g, stdMat({ color: i % 2 ? 0xf4f1e8 : 0xe07a2c, side: THREE.DoubleSide, roughness: 0.9 })), h = new THREE.Group(); if (i) h.position.y = 0.55; h.add(m); par.add(h); par = h; seams.push(h); }
  return { wind(st, g) { const w = 0.28 + 0.62 * g + 0.05 * Math.sin(st * 0.9) + 0.03 * Math.sin(st * 2.3); sock.rotation.set(0, -Math.atan2(WIND.z, WIND.x), -Math.PI / 2 - 1.15 * (1 - w), 'YXZ'); seams.forEach((h, i) => { h.rotation.z = i ? -0.16 * (1 - w) + 0.05 * w * Math.sin(st * 5.2 - i * 1.1) : 0; h.rotation.x = i ? 0.04 * w * Math.sin(st * 4.1 - i) : 0; }); } };
}

function buildPanel(ctx, group) {
  const { stdMat } = ctx, box = new THREE.Group(); box.position.set(0, TOP + 0.118, -0.5); box.rotation.x = 0.75; group.add(box);   // the face is the local xz plane, tilted towards the eyes
  { const L = [], g = new THREE.BoxGeometry(0.62, 0.05, 0.25).translate(0, -0.026, 0).toNonIndexed(); g.deleteAttribute('uv'); L.push(paint(g, 0x3b4046)); for (const x of [-0.27, 0.27]) { const k = new THREE.BoxGeometry(0.03, 0.02, 0.2).translate(x, -0.06, 0).toNonIndexed(); k.deleteAttribute('uv'); L.push(paint(k, 0x24272b)); } const m = new THREE.Mesh(mergeAll(L), stdMat({ vertexColors: true, roughness: 0.55, metalness: 0.2 })); m.castShadow = m.receiveShadow = true; box.add(m); }
  const S = 512, R = 0.083, dial = (x, draw) => { const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'); g.fillStyle = '#15181b'; g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, 7); g.fill(); g.strokeStyle = '#8f979d'; g.lineWidth = 10; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 6, 0, 7); g.stroke(); draw(g); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.CircleGeometry(R, 48).rotateX(-Math.PI / 2), stdMat({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.4 })); m.position.set(x, 0.0012, -0.022); box.add(m); return m; };
  const text = (g, s, x, y, px, col = '#e9eef0') => { g.fillStyle = col; g.font = `bold ${px}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const ticks = (g, a0, a1, n, big, r = 236) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, l = i % big ? 16 : 34; g.strokeStyle = '#dfe6e8'; g.lineWidth = i % big ? 3 : 6; g.beginPath(); g.moveTo(256 + r * Math.sin(a), 256 - r * Math.cos(a)); g.lineTo(256 + (r - l) * Math.sin(a), 256 - (r - l) * Math.cos(a)); g.stroke(); } };
  const X = [-0.195, 0, 0.195], A0 = -2.2, A1 = 2.2, altA = m => A0 + (A1 - A0) * m / 50, KM = 196 / (C.a + 22);
  const alt = dial(X[0], g => { ticks(g, A0, A1, 25, 5); for (let m = 0; m <= 50; m += 10) text(g, String(m), 256 + 176 * Math.sin(altA(m)), 256 - 176 * Math.cos(altA(m)), 34); text(g, 'ALTITUDE', 256, 330, 32); text(g, 'm', 256, 370, 28, '#9fb0b6'); g.strokeStyle = '#6fd3c0'; g.lineWidth = 12; g.beginPath(); g.arc(256, 256, 246, altA(ALT - 2) - Math.PI / 2, altA(ALT + 2) - Math.PI / 2); g.stroke(); });
  const map = dial(X[1], g => { g.strokeStyle = '#6fd3c0'; g.lineWidth = 6; g.beginPath(); g.ellipse(256, 256, C.a * KM, C.b * KM, 0, 0, 7); g.stroke(); for (let i = 0; i < 8; i++) { const p = i / 8 * 2 * Math.PI + 0.3; g.fillStyle = '#e07a4c'; g.beginPath(); g.arc(256 + C.a * KM * Math.cos(p), 256 - C.b * KM * Math.sin(p), 7, 0, 7); g.fill(); } text(g, 'COURSE', 256, 256, 38); });
  const comp = dial(X[2], g => { ticks(g, 0, 2 * Math.PI, 36, 9); for (const [s, a] of [['N', 0], ['E', 1], ['S', 2], ['W', 3]]) text(g, s, 256 + 176 * Math.sin(a * Math.PI / 2), 256 - 176 * Math.cos(a * Math.PI / 2), s === 'N' ? 54 : 40, s === 'N' ? '#6fd3c0' : '#e9eef0'); text(g, 'COMPASS', 256, 356, 30); });
  const needle = (d, l, col, w = 0.0045) => { const s = new THREE.Shape(); s.moveTo(-w, -0.016); s.lineTo(w, -0.016); s.lineTo(w * 0.35, l); s.lineTo(-w * 0.35, l); s.closePath(); const h = new THREE.Group(), m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0012, bevelEnabled: false }).rotateX(-Math.PI / 2), stdMat({ color: col, emissive: col, emissiveIntensity: 0.4, roughness: 0.5 })); m.position.y = 0.003; h.add(m); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.005, 16), stdMat({ color: 0x9aa1a6, metalness: 0.7, roughness: 0.4 })); c.position.y = 0.004; h.add(c); d.add(h); return h; };
  const nA = needle(alt, 0.062, 0xf4f1e8), nC = needle(comp, 0.064, 0xe0532f, 0.0055), dot = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.003, 18), stdMat({ color: 0xfff2b0, emissive: 0xffe680, emissiveIntensity: 0.8 })); map.add(dot);
  const key = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0112, 0.006, 22).translate(0, 0.003, 0), stdMat({ color: 0x2f7f8f, roughness: 0.5 })); key.position.set(X[2], 0, 0.092); key.castShadow = true; box.add(key);
  { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#3b4046'; g.fillRect(0, 0, 256, 64); text(g, 'SET NORTH', 128, 34, 38); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.0175).rotateX(-Math.PI / 2), stdMat({ map: t, roughness: 0.6 })); m.position.set(X[2] - 0.055, 0.0008, 0.092); box.add(m); }
  const MS = KM * R / 256;
  return { box, key, nC, nA, dot, set(st, b, p, down) { nA.rotation.y = -altA(p.y); nC.rotation.y = -(compassError(b) * Math.PI / 180 + 0.012 * Math.sin(st * 1.7)); dot.position.set((p.x - C.x) * MS, 0.003, (p.z - C.z) * MS); key.position.y = -0.0025 * down; } };
}

export function buildFlight(ctx, parent) {
  const group = new THREE.Group(); parent.add(group);
  buildLand(ctx, group, { lake: false, airfield: true, keep: (x, z) => Math.abs(x) < 0.9 && z > -0.9 && z < 0.7 }); const field = buildField(ctx, group), plane = buildPlane(ctx, group); dressAirfield(ctx, group, plane.geometry); const panel = buildPanel(ctx, group), desk = createDeskHands(ctx, group, { top: TOP, x: [0.27, 0.25], z: [-0.2, -0.2] });
  group.updateMatrixWorld(true); const KEYTOP = panel.key.localToWorld(new V3(0, 0.006, 0)), KEYN = new V3(0, 1, 0).applyQuaternion(panel.box.quaternion);
  const p = new V3(), a = new V3(), b = new V3(), acc = new V3(), X = new V3(), Y = new V3(), Z = new V3(), m = new THREE.Matrix4(), e = 0.15;
  function fly(st, tl) { const B = t => tl ? tl.base(clamp01(t / tl.dur) * tl.dur) : 0; planeAt(st, B(st), p); planeAt(st - e, B(st - e), a); planeAt(st + e, B(st + e), b);
    Z.subVectors(b, a).normalize(); acc.copy(a).add(b).addScaledVector(p, -2).multiplyScalar(1 / (e * e)); Y.set(0, 9.8, 0).add(acc); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X); plane.quaternion.setFromRotationMatrix(m.makeBasis(X, Y, Z)); plane.position.copy(p); }
  return { group, focus: o => o.copy(plane.position), dev: { group, plane, panel, desk, KEYTOP },
    update(st, tl, idle = 0) { const vis = st != null, t = vis ? st : idle, B = vis ? tl.base(st) : 0; desk.show(vis); fly(t, vis ? tl : null); field.wind(t, gust(B));
      let T = null; if (vis) { T = desk.press(st, tl.at(SET_AT / 120), tl.k, SET_DT, KEYTOP, KEYN); desk.pose(st, T); } panel.set(t, B, p, T ? T.down : 0); } };
}
