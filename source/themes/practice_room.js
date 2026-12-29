// Practices in one living room. In four SOMA pairs both scripts turn the person towards the place around them (A looks,
// K and L listen, C does both), so the picture is the same and only the voice differs. The control of pair A speaks of a room, the nearest
// wall, right angles and furniture, and pairs C and K also name the room: hence a living room, open to a garden, and not the garden itself.
// Nobody acts in it and nothing moves by itself except the light, the leaves and the six sensory events of every scene.
// In three more pairs (B, F, I) the mindfulness script stays with the senses, the breath or the body, while the control script builds something in
// the mind: the day as a ruler, the week as seven columns, things in groups. The room is the same; in the control a board draws that structure.
import * as THREE from '../../vendor/three.module.js';
import { PRACTICE } from './practice_lines.js';
import { buildRoom } from './calibration_lab.js';
import { createSeatedBody } from './hands.js';
import { buildLand } from './flock.js';
import { mergeAll, paint } from './patience_seed_place.js';
import { createBoard } from './planning_board.js';

function buildLivingRoom(ctx) {
  const { stdMat, M } = ctx, group = new THREE.Group(), r = buildRoom(ctx, group, { lab: false, wall: 0xe8e2d5 }), W = [], S = [], C = [];
  buildLand(ctx, group, { lake: false, seat: false, keep: (x, z) => Math.abs(x) < 3.7 && z > -2.1 && z < 3.9 });
  const wb = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); W.push(g.toNonIndexed()); };
  const put = (A, g, hex, x = 0, y = 0, z = 0, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); A.push(paint(n, hex)); };
  const soft = (w, h, d, q = 0.05) => { const g = new THREE.BoxGeometry(w, h, d, 6, 4, 6), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const c = new THREE.Vector3(Math.max(-w / 2 + q, Math.min(w / 2 - q, v.x)), Math.max(-h / 2 + q, Math.min(h / 2 - q, v.y)), Math.max(-d / 2 + q, Math.min(d / 2 - q, v.z))), n = v.clone().sub(c); if (n.lengthSq() > 1e-9) v.copy(c).addScaledVector(n.normalize(), q); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
  const cyl = (a, b, h, s = 24) => new THREE.CylinderGeometry(a, b, h, s), lathe = P => new THREE.LatheGeometry(P.map(p => new THREE.Vector2(...p)), 28);
  // rug and a low table with a bowl of oranges, a cup and two books
  put(S, new THREE.BoxGeometry(2.5, 0.012, 1.45), 0xb9604a, 0, 0.036, -0.72); put(S, new THREE.BoxGeometry(2.26, 0.0125, 1.21), 0xe2cfa8, 0, 0.0375, -0.72); put(S, new THREE.BoxGeometry(2.1, 0.013, 1.05), 0x9c4f3f, 0, 0.0385, -0.72);
  wb(0.95, 0.035, 0.5, 0, 0.42, -0.98); for (const x of [-0.42, 0.42]) for (const z of [-1.18, -0.78]) wb(0.045, 0.38, 0.045, x, 0.22, z);
  put(C, lathe([[0, 0.002], [0.05, 0.002], [0.055, 0.012], [0.125, 0.07], [0.13, 0.075], [0.122, 0.07], [0.05, 0.018], [0, 0.016]]), 0x3f7f86, 0.2, 0.4375, -1.02);
  for (const [x, y, z] of [[0.15, 0.052, -1.03], [0.235, 0.052, -1.06], [0.22, 0.052, -0.975], [0.195, 0.105, -1.02]]) put(C, new THREE.SphereGeometry(0.038, 20, 14), 0xe58a2e, x, 0.4375 + y, z);
  put(C, lathe([[0, 0.002], [0.032, 0.002], [0.036, 0.01], [0.038, 0.082], [0.035, 0.082], [0.033, 0.012], [0, 0.01]]), 0xf3efe6, -0.08, 0.4375, -0.9); put(C, new THREE.TorusGeometry(0.022, 0.005, 8, 18), 0xf3efe6, -0.12, 0.48, -0.9);
  put(S, new THREE.BoxGeometry(0.24, 0.03, 0.17), 0x2f4a6c, -0.29, 0.4525, -1.03, 0.2); put(S, new THREE.BoxGeometry(0.21, 0.024, 0.15), 0xd6b24a, -0.285, 0.4795, -1.03, -0.12);
  // armchair on the right, side table and lamp; low shelf with books and a plant on the left
  const ax = 2.35, az = -0.75, ry = -0.75, arm = (w, h, d, x, y, z, hex) => { const c = Math.cos(ry), s = Math.sin(ry); put(S, soft(w, h, d, 0.055), hex, ax + x * c + z * s, y, az - x * s + z * c, ry); };
  arm(0.78, 0.22, 0.76, 0, 0.3, 0, 0x5f7f6c); arm(0.56, 0.14, 0.58, 0, 0.46, 0.06, 0x6f927d); arm(0.78, 0.62, 0.18, 0, 0.62, -0.33, 0x5f7f6c); arm(0.15, 0.36, 0.72, -0.34, 0.46, 0, 0x5f7f6c); arm(0.15, 0.36, 0.72, 0.34, 0.46, 0, 0x5f7f6c); arm(0.36, 0.3, 0.12, 0.02, 0.66, -0.18, 0xe3c46a);
  wb(1.5, 0.035, 0.32, -2.42, 0.8, -1.42); wb(1.5, 0.035, 0.32, -2.42, 0.42, -1.42); wb(1.5, 0.035, 0.32, -2.42, 0.08, -1.42); for (const x of [-3.16, -2.42, -1.68]) wb(0.035, 0.82, 0.32, x, 0.41, -1.42);
  { const rr = ctx.helpers.mulberry32(5), H = [0x8c3f34, 0x2f4a6c, 0xd6b24a, 0x5f7f6c, 0xe3dcc9, 0x4c4a58, 0xb9783f]; for (const [x0, x1, y] of [[-3.12, -2.46, 0.4375], [-2.38, -1.95, 0.4375], [-3.12, -2.7, 0.0975], [-2.38, -1.72, 0.0975]]) { let x = x0; while (x < x1) { const w = 0.022 + 0.026 * rr(), h = 0.2 + 0.09 * rr(); put(S, new THREE.BoxGeometry(w, h, 0.2), H[Math.floor(rr() * 7)], x + w / 2, y + h / 2, -1.4); x += w + 0.002; } } }
  put(C, lathe([[0, 0], [0.085, 0], [0.11, 0.17], [0.115, 0.175], [0.1, 0.172], [0.08, 0.12], [0, 0.12]]), 0xc77a52, -2.75, 0.8175, -1.42);
  { const rr = ctx.helpers.mulberry32(8); for (let i = 0; i < 26; i++) { const a = i * 2.4, el = 0.35 + 0.95 * rr(), L = 0.2 + 0.16 * rr(), g = new THREE.PlaneGeometry(0.05, L, 2, 5), p = g.attributes.position; g.translate(0, L / 2, 0); for (let k = 0; k < p.count; k++) { const v = p.getY(k) / L, w = Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * v)); p.setX(k, p.getX(k) * w); p.setZ(k, 0.09 * v * v + 0.2 * Math.abs(p.getX(k))); } g.computeVertexNormals(); g.rotateX(1.35 - el); put(S, g, [0x4f7d45, 0x5f8f50, 0x456f3f][i % 3], -2.75 + 0.02 * Math.sin(a), 0.945, -1.42 + 0.02 * Math.cos(a), a); } }
  put(C, lathe([[0, 0], [0.05, 0], [0.075, 0.09], [0.05, 0.19], [0.028, 0.235], [0.036, 0.255]]), 0x8fb3bf, -2.1, 0.8175, -1.44);
  // floor lamp behind the armchair; a small radio on the window board
  put(C, cyl(0.14, 0.15, 0.025), 0x3a3d40, 1.62, 0.043, -1.42); put(C, cyl(0.012, 0.012, 1.42, 10), 0x3a3d40, 1.62, 0.75, -1.42); put(C, new THREE.CylinderGeometry(0.12, 0.2, 0.24, 28, 1, true), 0xf0e3c4, 1.62, 1.52, -1.42);
  put(S, new THREE.BoxGeometry(0.24, 0.13, 0.08), 0x7a4f36, 0.86, 0.725, r.Z0 + 0.09); put(S, new THREE.BoxGeometry(0.12, 0.1, 0.004), 0xd9c9a3, 0.81, 0.725, r.Z0 + 0.132); put(C, cyl(0.016, 0.016, 0.012, 18).rotateX(Math.PI / 2), 0xe3dcc9, 0.93, 0.74, r.Z0 + 0.135);
  // at the back: a sofa, a door, two pictures and a round clock face without hands moving
  const sofa = (w, h, d, x, y, z, hex) => put(S, soft(w, h, d, 0.06), hex, -1.2 + x, y, 2.85 + z); sofa(2.0, 0.24, 0.8, 0, 0.28, 0, 0x7b6f86); sofa(2.0, 0.6, 0.2, 0, 0.6, 0.32, 0x7b6f86); sofa(0.9, 0.15, 0.6, -0.46, 0.46, -0.06, 0x8b7f97); sofa(0.9, 0.15, 0.6, 0.46, 0.46, -0.06, 0x8b7f97); sofa(0.2, 0.4, 0.8, -0.95, 0.44, 0, 0x7b6f86); sofa(0.2, 0.4, 0.8, 0.95, 0.44, 0, 0x7b6f86);
  put(S, new THREE.BoxGeometry(0.92, 2.05, 0.05), 0xcbb692, 1.7, 1.03, r.Z1 - 0.07); put(C, new THREE.SphereGeometry(0.025, 14, 10), 0xb08d4a, 1.34, 1.02, r.Z1 - 0.12);
  for (const [x, y, w, h, A] of [[-1.75, 1.62, 0.7, 0.5, [0xd9a45b, 0x4f7f86]], [-0.75, 1.62, 0.5, 0.5, [0xe9dfc6, 0xb9604a]]]) { put(S, new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.03), 0x4a3a2c, x, y, r.Z1 - 0.08); put(S, new THREE.BoxGeometry(w, h, 0.004), A[0], x, y, r.Z1 - 0.097); put(S, new THREE.BoxGeometry(w, h * 0.42, 0.004), A[1], x, y - h * 0.29, r.Z1 - 0.1); }
  // the post of the chimes stands outside, behind on the right
  { const P = ctx.CHIME_POS; wb(0.13, 2.95, 0.13, P.x + 0.72, 1.4, P.z); wb(0.86, 0.07, 0.08, P.x + 0.36, 2.37, P.z); }
  const mesh = (A, m) => { const o = new THREE.Mesh(mergeAll(A), m); o.castShadow = o.receiveShadow = true; group.add(o); return o; };
  mesh(W, M.wood); mesh(S, stdMat({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.7, side: THREE.DoubleSide })); mesh(C, stdMat({ vertexColors: true, roughness: 0.35, side: THREE.DoubleSide }));
  const body = createSeatedBody(ctx); group.add(body.mesh); return { group, body };
}

let shared = null;   // one room for all practices
const WPS = 2.35;    // words a second of the released recordings, for the planned captions
const NAMES = { A: ['Opening the Senses', 'Environmental Survey', 'P01'], B: ['Being with the Senses', 'Life Logistics Planning', 'P02'], C: ['Being with the Present', 'Mental Filing', 'P03'], F: ['Awareness of Breath', 'Weekly Schedule Optimization', 'P06'], I: ['Awareness of Body', 'Sorting and Grouping', 'P09'], K: ['Listening Practice', 'Sound Mapping', 'P11'], L: ['Tuning in to Sounds', 'Sound Tracking', 'P12'] };
// planned start of each sentence as a fraction of the session: speaking time by words, silences as the script gives them, stretched to the length
function plan(L) { const w = L.map(l => l[0].split(/\s+/).length / WPS + 0.55), total = w.reduce((a, b) => a + b, 0) + L.reduce((a, l) => a + l[1], 0); let t = 0; return L.map((l, i) => { const f = 0.006 + 0.985 * t / total; t += w[i] + l[1]; return f; }); }
const BOARDS = { B: 'the day as a ruler', F: 'the week as seven columns', I: 'things in groups' };
export const practiceRoom = k => { const [m, c, p] = NAMES[k], own = BOARDS[k], P = PRACTICE[k], arm = a => P[a].map(l => l[0]);
  return { id: 'practice_' + k.toLowerCase(), label: `${m} / ${c}, ${p}`, menu: own ? `Practice ${k}, control with a board: ${m} / ${c}, ${p} (10 min)` : `Practice ${k}, same room for both: ${m} / ${c}, ${p} (10 min)`, metaLabel: `${m} / ${c} (full practice ${p}, one living room for both conditions${own ? '; control: a board with ' + own : ''})`, role: 'practice', separateScenes: !!own, practiceS: 600,
    scriptIds: { mindfulness: 'SOMA-M-' + p, control: 'SOMA-C-' + p }, condLabels: { mindfulness: `Mindfulness (${m}, M-${p})`, control: `Control (${c}, C-${p})` }, durationS: 600,
    lines: { mindfulness: arm('mindfulness'), control: arm('control') }, plan: { mindfulness: plan(P.mindfulness), control: plan(P.control) }, acts: { mindfulness: [], control: [] },
    build(ctx) { if (!shared) shared = buildLivingRoom(ctx); const group = new THREE.Group(), scene = ctx.scene, HAZE = { color: new THREE.Color(0xc3cdd2), near: 70, far: 2600 }; scene.add(group); let on = false, saved = null; const board = own ? createBoard(ctx, k) : null; if (board) { board.group.visible = false; group.add(board.group); }
      return { group, board: () => board, ownPlace: true, backdrop: { map: 'hills', haze: 0.2, hazeColor: [0.80, 0.70, 0.55] }, ambience: { water: null },
        update(st, dur, cond, t, tl) { const v = group.visible; if (board) { board.group.visible = cond === 'control'; if (v && board.group.visible) board.update(st, tl); } if (v && shared.group.parent !== group) group.add(shared.group); shared.body.mesh.visible = st != null;
          if (v !== on && scene.fog) { const f = scene.fog; if (v) { saved = [f.color.clone(), f.near, f.far]; f.color.copy(HAZE.color); f.near = HAZE.near; f.far = HAZE.far; } else { f.color.copy(saved[0]); f.near = saved[1]; f.far = saved[2]; } on = v; } } }; } }; };
