// Analysis (SOMA-C-T04B) with a scene of its own: the archivist of its script, with a ledger.
//
// The script: "Imagine you are a professional recording the facts of a specific site for a permanent ledger ... ensuring that every component
// is identified and classified ... You are noting the exact locations, the timing, and the changes".
// Six numbered finds lie on the table of an archive room. The participant's own hand enters them in the ledger, one line for each: what it is,
// how long, where it lies, at what time. Nothing is written while an event with a place (bird calls, butterfly, chimes) begins. Function of time.
import * as THREE from '../../vendor/three.module.js';
import { createDeskHands } from './desk_hands.js';
import { buildRoom } from './calibration_lab.js';
import { POSE, track } from './gentleness_common.js';
import { HP } from './hands.js';
import { buildLand } from './flock.js';
import { dressArchive } from './control_dressing.js';
import { mergeAll, paint } from './patience_seed_place.js';
const V3 = THREE.Vector3, clamp01 = x => Math.min(1, Math.max(0, x)), smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const TOP = 0.735;
// lines of the ledger: base seconds in which each is written; a line of C-T04B goes with each (see acts)
export const ROWS = [
  { from: 27.2, to: 32.2, line: 4, t: ['1', 'Key, iron', '84 mm', 'Tray A', '10:04'] }, { from: 34.4, to: 39.4, line: 4, t: ['2', 'Shell, white', '41 mm', 'Tray A', '10:05'] }, { from: 41.8, to: 46.8, line: 6, t: ['3', 'Coin, bronze', '26 mm', 'Tray A', '10:06'] },
  { from: 62.4, to: 67.4, line: 8, t: ['4', 'Bottle, glass', '96 mm', 'Tray B', '10:07'] }, { from: 70, to: 75, line: 9, t: ['5', 'Tile, blue', '50 mm', 'Tray B', '10:08'] }, { from: 86.4, to: 91.4, line: 11, t: ['6', 'Spoon, brass', '88 mm', 'Tray B', '10:09'] },
];
export const ACTS = ROWS.map((r, i) => ({ id: 'entry ' + (i + 1), line: r.line, from: r.from - 1.4, to: r.to + 1.6 }));
const BOOK = { x: 0.03, z: -0.345, w: 0.27, d: 0.2, yaw: -0.06 }, COLS = [0.02, 0.09, 0.44, 0.63, 0.83], R0 = 0.235, RH = 0.105;   // page: columns and rows as fractions
const WRITE = HP({ f: [[0.62, 0.62, 0.3], [0.72, 0.82, 0.42], [0.95, 1.05, 0.6], [1.05, 1.15, 0.6]], spread: [-0.1, 0, 0.1, 0.2], th: [0.5, 0.6, 0.3, 0.25], arch: 0.2 });
const E_WRITE = [-0.42, 0.62, 2.42], LEAN = new V3(0.42, 0.8, 0.46).normalize(), HOLD = 0.036;   // how the pencil leans; the grip is HOLD above its point

function buildArchive(ctx, group) {
  const { stdMat, M } = ctx, r = buildRoom(ctx, group, { lab: false, wall: 0xe4dcc9 }), W = [], L = [];
  const wb = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); W.push(g.toNonIndexed()); }, add = (g, hex) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); L.push(paint(n, hex)); };
  // table
  wb(1.7, 0.035, 0.76, 0, TOP - 0.0175, -0.6); wb(1.56, 0.08, 0.03, 0, TOP - 0.075, -0.26); for (const x of [-0.79, 0.79]) for (const z of [-0.28, -0.92]) wb(0.06, TOP - 0.03, 0.06, x, (TOP - 0.03) / 2, z);
  // shelves with archive boxes along the sides behind the seat and at the back
  const h1 = ctx.helpers.mulberry32(77), BOXC = [0x8d9a86, 0x7f8f9a, 0xb59a72, 0x9c8570, 0x6f7f74, 0xa9a08c], tag = [];
  const rack = (cx, cz, len, along) => { for (const y of [0.35, 0.85, 1.35, 1.85]) { along ? wb(0.36, 0.03, len, cx, y, cz) : wb(len, 0.03, 0.36, cx, y, cz); let u = -len / 2 + 0.05; while (u < len / 2 - 0.12) { const w = 0.1 + 0.05 * h1(), hh = 0.32 + 0.06 * h1(); if (h1() > 0.1) { const g = along ? new THREE.BoxGeometry(0.28, hh, w) : new THREE.BoxGeometry(w, hh, 0.28); g.translate(along ? cx : cx + u + w / 2, y + 0.015 + hh / 2, along ? cz + u + w / 2 : cz); add(g, BOXC[Math.floor(h1() * 6)]); const t = along ? new THREE.BoxGeometry(0.004, 0.07, w * 0.6) : new THREE.BoxGeometry(w * 0.6, 0.07, 0.004); t.translate(along ? cx - Math.sign(cx) * 0.142 : cx + u + w / 2, y + hh * 0.7, along ? cz + u + w / 2 : cz - 0.142); add(t, 0xf3eedf); } u += w + 0.012; } }
    for (const s of [-1, 1]) along ? wb(0.36, 2.25, 0.04, cx, 1.12, cz + s * len / 2) : wb(0.04, 2.25, 0.36, cx + s * len / 2, 1.12, cz); };
  rack(-1.6, r.Z1 - 0.26, 2.6, false); rack(1.4, r.Z1 - 0.26, 2.6, false);
  // archive boxes on the window board
  for (let i = 0; i < 5; i++) { const g = new THREE.BoxGeometry(0.1, 0.2, 0.13); g.translate(-2.95 + i * 0.112, 0.76, r.Z0 + 0.09); add(g, BOXC[(i * 2 + 1) % 6]); const g2 = new THREE.BoxGeometry(0.1, 0.2, 0.13); g2.translate(2.5 + i * 0.112, 0.76, r.Z0 + 0.09); add(g2, BOXC[(i + 2) % 6]); }
  { const m = new THREE.Mesh(mergeAll(W), M.wood); m.castShadow = m.receiveShadow = true; group.add(m); }
  // two felt trays, number cards and a ruler
  for (const [x, n] of [[-0.31, 0], [0.31, 3]]) { const g = new THREE.BoxGeometry(0.5, 0.012, 0.2); g.translate(x, TOP + 0.006, -0.665); add(g, 0x4c3b2c); const f = new THREE.BoxGeometry(0.478, 0.004, 0.178); f.translate(x, TOP + 0.0135, -0.665); add(f, 0x3d5a50); }
  { const g = new THREE.BoxGeometry(0.3, 0.003, 0.028); g.rotateY(0.1); g.translate(-0.33, TOP + 0.0015, -0.44); add(g, 0xe3c987); for (let i = 0; i <= 15; i++) { const q = new THREE.BoxGeometry(0.0012, 0.0006, i % 5 ? 0.007 : 0.012); q.translate(-0.142 + i * 0.019, 0, -0.008); q.rotateY(0.1); q.translate(-0.33, TOP + 0.0033, -0.44); add(q, 0x3b3226); } }
  { const m = new THREE.Mesh(mergeAll(L), stdMat({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.7 })); m.castShadow = m.receiveShadow = true; group.add(m); }
  // the six finds, on the trays from left to right
  const y = TOP + 0.0155, X = i => (i < 3 ? -0.46 + i * 0.15 : 0.16 + (i - 3) * 0.15), Z = -0.685, iron = [], brass = [], misc = [], put = (A, g, hex) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); A.push(paint(n, hex)); }, cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s);
  put(iron, new THREE.TorusGeometry(0.013, 0.0035, 8, 20).rotateX(Math.PI / 2).translate(X(0), y + 0.0035, Z - 0.03), 0xffffff); put(iron, cyl(0.003, 0.003, 0.058, 10).rotateX(Math.PI / 2).translate(X(0), y + 0.0035, Z + 0.012), 0xffffff); for (const q of [0.026, 0.036]) put(iron, new THREE.BoxGeometry(0.012, 0.004, 0.005).translate(X(0) + 0.007, y + 0.0035, Z + q), 0xffffff);
  { const g = new THREE.SphereGeometry(0.021, 26, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i) + 0.024), k = 1 + 0.055 * Math.cos(a * 17); p.setXYZ(i, p.getX(i) * k * 1.0, Math.max(0, p.getY(i)) * 0.55 * k, p.getZ(i) * 0.98); } g.computeVertexNormals(); put(misc, g.translate(X(1), y, Z), 0xf0e7d8); }
  put(brass, cyl(0.013, 0.013, 0.0022, 28).translate(X(2), y + 0.0011, Z), 0xb07a45); put(brass, new THREE.TorusGeometry(0.0112, 0.0007, 6, 28).rotateX(Math.PI / 2).translate(X(2), y + 0.0024, Z), 0xc28a52);
  put(misc, new THREE.BoxGeometry(0.05, 0.007, 0.05).rotateY(0.25).translate(X(4), y + 0.0035, Z), 0x3f6f9e); put(misc, new THREE.RingGeometry(0.009, 0.014, 4).rotateX(-Math.PI / 2).rotateY(0.25).translate(X(4), y + 0.0073, Z), 0xe9eef0); put(misc, new THREE.CircleGeometry(0.004, 12).rotateX(-Math.PI / 2).translate(X(4), y + 0.0073, Z), 0xe9eef0);
  { const s = new THREE.SphereGeometry(0.013, 18, 10); s.scale(0.8, 0.3, 1.25); put(brass, s.translate(X(5), y + 0.004, Z - 0.032), 0xd2a650); put(brass, cyl(0.0022, 0.0032, 0.062, 8).rotateX(Math.PI / 2).translate(X(5), y + 0.004, Z + 0.013), 0xd2a650); }
  const mesh = (A, o) => { const m = new THREE.Mesh(mergeAll(A), stdMat({ vertexColors: true, ...o })); m.castShadow = m.receiveShadow = true; group.add(m); }; mesh(iron, { color: 0x5b5a58, roughness: 0.55, metalness: 0.8 }); mesh(brass, { roughness: 0.35, metalness: 0.75 }); mesh(misc, { roughness: 0.6 });
  { const g = new THREE.LatheGeometry([[0, 0.001], [0.017, 0.001], [0.018, 0.004], [0.018, 0.055], [0.008, 0.07], [0.008, 0.088], [0.0105, 0.09], [0.0105, 0.096], [0.006, 0.096]].map(p => new THREE.Vector2(...p)), 24).translate(X(3), y, Z), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x7fb59a, transparent: true, opacity: 0.5, roughness: 0.06, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 2; m.castShadow = true; group.add(m); }
  { const cv = document.createElement('canvas'); cv.width = 384; cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#f6f1e3'; g.fillRect(0, 0, 384, 64); g.fillStyle = '#2b2620'; g.font = 'bold 48px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 6; i++) g.fillText(String(i + 1), 32 + i * 64, 34); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const G = []; for (let i = 0; i < 6; i++) { const q = new THREE.PlaneGeometry(0.03, 0.03).rotateX(-Math.PI / 2 + 0.35), u = q.attributes.uv; for (let k = 0; k < 4; k++) u.setX(k, (u.getX(k) + i) / 6); q.translate(X(i) + 0.045 * (i === 0 ? 1 : 0.9), y + 0.007, Z + 0.062); G.push(q.toNonIndexed()); } const m = new THREE.Mesh(mergeAll(G), stdMat({ map: t, roughness: 0.9 })); m.receiveShadow = true; group.add(m); }
}

function buildLedger(ctx, group) {
  const { stdMat } = ctx, g0 = new THREE.Group(); g0.position.set(BOOK.x, TOP, BOOK.z); g0.rotation.y = BOOK.yaw; group.add(g0);
  { const L = [], add = (g, hex) => { const n = g.toNonIndexed(); n.deleteAttribute('uv'); L.push(paint(n, hex)); }; add(new THREE.BoxGeometry(BOOK.w + 0.014, 0.006, BOOK.d + 0.014).translate(0, 0.003, 0), 0x5b2f2a); add(new THREE.BoxGeometry(BOOK.w, 0.012, BOOK.d).translate(0, 0.012, 0), 0xe9dfc6); const m = new THREE.Mesh(mergeAll(L), stdMat({ vertexColors: true, roughness: 0.85 })); m.castShadow = m.receiveShadow = true; g0.add(m); }
  const W = 1024, H = Math.round(W * BOOK.d / BOOK.w), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const page = new THREE.Mesh(new THREE.PlaneGeometry(BOOK.w, BOOK.d).rotateX(-Math.PI / 2), stdMat({ map: t, roughness: 0.95 })); page.position.y = 0.0183; page.receiveShadow = true; g0.add(page);
  let shown = null;
  const draw = f => { const k = f.map(x => Math.round(x * 90)).join(); if (k === shown) return; shown = k; const g = cv.getContext('2d'); g.fillStyle = '#efe6cd'; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = '#6d2f2a'; g.font = 'bold 46px Georgia, serif'; g.fillText('LEDGER OF FINDS', 0.02 * W, 0.085 * H); g.font = 'bold 32px Georgia, serif'; ['No.', 'Object', 'Length', 'Place', 'Time'].forEach((s, i) => g.fillText(s, COLS[i] * W, 0.175 * H));
    g.strokeStyle = '#9fb2bd'; g.lineWidth = 2; for (let i = 0; i <= 7; i++) { const y = (R0 - 0.03 + i * RH) * H; g.beginPath(); g.moveTo(0.015 * W, y); g.lineTo(0.985 * W, y); g.stroke(); } g.strokeStyle = '#d3a59b'; for (const c of COLS.slice(1)) { g.beginPath(); g.moveTo((c - 0.012) * W, 0.115 * H); g.lineTo((c - 0.012) * W, 0.945 * H); g.stroke(); }
    ROWS.forEach((r, i) => { if (f[i] <= 0) return; g.save(); g.beginPath(); g.rect(0, (R0 + i * RH - 0.03) * H, (0.02 + 0.96 * f[i]) * W, RH * H); g.clip(); g.fillStyle = '#101a33'; g.font = 'bold 42px "Segoe Print", "Bradley Hand", "DejaVu Sans", sans-serif'; r.t.forEach((s, j) => g.fillText(s, COLS[j] * W, (R0 + i * RH + 0.047) * H)); g.restore(); }); t.needsUpdate = true; };
  const at = (row, f, out) => { out.set((0.02 + 0.96 * f - 0.5) * BOOK.w, 0.0186, (R0 + row * RH + 0.045 - 0.5) * BOOK.d); return g0.localToWorld(out); };
  return { g0, draw, at };
}

export function buildAnalysis(ctx, parent) {
  const group = new THREE.Group(); parent.add(group); buildLand(ctx, group, { lake: false, seat: false, keep: (x, z) => Math.abs(x) < 3.7 && z > -2.1 && z < 3.9 }); buildArchive(ctx, group); dressArchive(ctx, group, { TOP, Z0: -1.72 });
  const led = buildLedger(ctx, group), desk = createDeskHands(ctx, group, { top: TOP, x: [0.25, 0.225], z: [-0.215, -0.225] });
  const pencil = (() => { const L = [], c = (a, b, h, y, hex) => { const g = new THREE.CylinderGeometry(a, b, h, 7); g.translate(0, y + h / 2, 0); const n = g.toNonIndexed(); n.deleteAttribute('uv'); L.push(paint(n, hex)); }; c(0.0011, 0.0003, 0.004, 0, 0x2b2b2e); c(0.0037, 0.0011, 0.014, 0.004, 0xdab27c); c(0.0037, 0.0037, 0.125, 0.018, 0x2f6f5d); c(0.0038, 0.0038, 0.008, 0.143, 0xc9ccd0); const m = new THREE.Mesh(mergeAll(L), ctx.stdMat({ vertexColors: true, roughness: 0.5 })); m.castShadow = true; group.add(m); return m; })();
  group.updateMatrixWorld(true); const UP = new V3(0, 1, 0), qL = new THREE.Quaternion().setFromUnitVectors(UP, LEAN), REST = new V3(0.2, TOP + 0.0042, -0.44), qR = new THREE.Quaternion().setFromUnitVectors(UP, new V3(0.35, 0, -0.94).normalize()), tip = new V3(), a = new V3(), b = new V3(), dev = { group, desk, pencil, led };
  // the pencil is picked up before the first line and put down after the last; between lines the hand waits beside the page
  const T0 = ROWS[0].from - 3.4, T1 = ROWS[5].to + 3.6, wait = i => led.at(i, 0.99, new V3()).add(new V3(0.045, 0.012, 0.012));
  function pen(B, out) {   // where the point is at base time B, and whether it touches
    let i = 0; while (i < 6 && B > ROWS[i].to + 1.0) i++;
    const r = ROWS[Math.min(i, 5)], prev = i ? wait(i - 1) : wait(0).add(new V3(0.02, 0.02, 0.02));
    if (i === 6) return out.copy(wait(5)), 0; const f = clamp01((B - r.from) / (r.to - r.from));
    if (B < r.from) { const u = smooth((B - (r.from - 1.1)) / 1.1); led.at(i, 0, a); out.lerpVectors(prev, a, u); out.y += 0.02 * 4 * u * (1 - u); return 0; }
    if (f < 1) { led.at(i, f, out); const w = B * 21; out.z += 0.0013 * Math.sin(w) + 0.0007 * Math.sin(w * 1.7); out.y += 0.0012 * Math.max(0, Math.sin(w * 0.37)); return 1; }
    const u = smooth((B - r.to) / 1.0); led.at(i, 1, a); out.lerpVectors(a, wait(i), u); out.y += 0.012 * 4 * u * (1 - u); return 0; }
  function update(st, tl) {
    const vis = st != null; desk.show(vis); const B = vis ? tl.base(st) : 0;
    led.draw(ROWS.map(r => vis ? clamp01((B - r.from) / (r.to - r.from)) : 0));
    const w = vis ? track(B, [[T0, 0], [T0 + 1.4, 1], [T1 - 1.4, 1], [T1, 0]]) : 0, held = vis && B > T0 + 1.4 && B < T1 - 1.4; pen(B, tip);
    const pick = REST.clone().addScaledVector(new V3(0.35, 0, -0.94).normalize(), HOLD), k = vis ? smooth((B - (T0 + 1.4)) / 0.9) * (1 - smooth((B - (T1 - 2.4)) / 1.0)) : 0;   // from the table to the page and back
    if (held) { pencil.quaternion.slerpQuaternions(qR, qL, k); pencil.position.lerpVectors(REST, tip, k); pencil.position.y += 0.03 * 4 * k * (1 - k); } else { pencil.position.copy(REST); pencil.quaternion.copy(qR); }
    const grip = held ? b.set(0, HOLD, 0).applyQuaternion(pencil.quaternion).add(pencil.position) : b.copy(pick); dev.w = w;
    if (vis) desk.pose(st, w > 0 ? { w, grip, e: E_WRITE, hp: WRITE, ref: 'pinch' } : null, w); dev.tip = tip;
  }
  return { group, update, focus: o => o.set(BOOK.x, TOP + 0.02, BOOK.z), dev };
}
