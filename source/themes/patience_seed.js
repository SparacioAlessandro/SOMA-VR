// Patience theme (SOMA-M-T03A / SOMA-C-T03A intro): a kitchen garden of its own, and a gardener kneeling at a raised bed
// who acts out the script. Contract with the core page: see themes/README.md. The place is in patience_seed_place.js.
//
// Mindfulness (Patience): the gardener makes a small hole with two fingers, takes one seed from a paper packet, sets it
//   in, covers it and pats the soil, later reaches towards a seedling, stops short of it and leaves it alone,
//   waters the spot from a small can, then sits back on the heels with the hands on the thighs and waits.
// Synchronization (the control theme; not a version of Patience): the same gardener, bed, timing and amount of motion. He runs
//   a drip line from one stake to the other and sets three bamboo tippers under its taps, opens the line at the stake, pours
//   the same water on the same spot and sits back. Each tipper fills and tips in its own time; he goes along the taps with a
//   fingertip (small adjustments), after which the three draw together and tip as one.
// Deliberate matching: the watering (same can, same amount, same spot) and the calm kneeling posture are shared by both
//   arms on purpose, so the arms differ only in the meaning of the actions (planting and waiting vs bringing things into time with each other);
//   the shared parts are not meant as a mindfulness cue. Both beds carry matched light-tan markers from ~10 s
//   (M: one plant label at the seed spot; C: three tippers and the drip line).
// Everything the actor does is a pure function of session time (st, dur, cond); seeks give identical poses.
import * as THREE from '../../vendor/three.module.js';
import { P, KEYS, createHiker } from './hiker.js';
import { buildPlace, makeH, mergeAll, paint } from './patience_seed_place.js';
const V3 = THREE.Vector3;
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const clamp01 = x => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (u, a, b) => smooth((u - a) / (b - a));          // 0 before a, 1 after b
const env = (u, a, b, c, d) => seg(u, a, b) * (1 - seg(u, c, d));   // rise a-b, hold, fall c-d

// Narration: intro and bridge of each script, from the SOMA library sheet (G), one caption per line.
const LINES = {
  mindfulness: [
    'Welcome to this practice. Today we will explore Patience.',
    'Consider a gardener planting a seed.',
    'The gardener waters the soil and gives it light.',
    'But they do not pull on the sprout to make it grow faster.',
    'They know that if they force it, they will break it.',
    'Trees do not struggle to grow leaves in the middle of winter; they wait for the warmth of the spring.',
    'We cannot hurry the sunrise, and we cannot force a flower to bloom.',
    'Everything in nature requires a specific amount of time to unfold.',
    'In the same way, our bodies have their own seasons.',
    'Some days we feel open and flexible; other days we feel tight or tired.',
    'Patience is the ability to work with the season we are in right now, rather than wishing for a different one.',
    'Growth happens on its own timeline.',
    'The season changes when it is ready, not when we demand it.',
    'Patience is the willingness to respect this natural pace.',
    'It is the wisdom to know that rushing does not help; it only creates tension.',
    'We often treat our bodies like machines that we can force.',
    'But the body is like a garden. It opens up when it is ready.',
    'Now, we will move into a short practice to explore this.',
  ],
  control: [
    'Welcome to this practice. Today we will explore Synchronization.',
    'Think of the last time you watched a flock of birds in flight.',
    'Hundreds of individuals, turning as one. No conductor. No signal.',
    'Yet somehow, they move together — a single fluid shape shifting across the sky.',
    'This is not chaos. But it is not random either.',
    'It is something in between: a state where each part is coordinated with the whole, operating at exactly the right moment.',
    'We often experience our days as fragmented.',
    'We rush from one thing to the next, out of step with ourselves and the world around us.',
    'Our thoughts move at one pace, our bodies at another.',
    'We feel like gears that are spinning, but not quite catching.',
    'Synchronization is not about forcing everything into line through sheer effort.',
    'It is more like calibrating a system — small, careful adjustments until the timing clicks into place.',
    'Until things that were slightly off begin to align.',
    'When we are synchronized, we are not working against ourselves.',
    'There is an efficiency to coordinated movement that effort alone cannot produce.',
    'Things that felt effortful become smooth. Things that felt clumsy become precise.',
    'Now, we will move into a short practice to explore this.',
  ],
};

/* ---------- Shared beats (fractions of the session; seconds at 120 s in brackets) ----------
   Events (core): bird L 0.17 (20.4), breeze 0.29 (34.8), butterfly 0.41-0.51 (49.2-61.2), cloud 0.53-0.613 (63.6-73.6),
   chimes 0.65 (78), bird R 0.79 (94.8). Actions are placed between onsets; nothing starts at an onset.
   LEAN   0.040-0.050  both: leans in to the bed
   TASK   0.050-0.150  M: smooths the row, hole, pushes in a plant label (0.076-0.086), seed, cover, pat    C: string line, rule, three pegs
   CHECK  0.185-0.235  M: hand stops short of a seedling, left alone  C: sights along the line, fingertip on the stake
   WATER  0.238-0.286  both: the same can, the same amount, on the same spot (ends before the breeze onset 0.29)
   PROP   0.366-0.386  M: takes up the seed packet   C: takes up the rule; each rests on the left thigh to the end
   SIT    0.380-0.403  both: sits back on the heels; rest gaze M: the seed spot, C: along the line to the far stake
   BEAT1  0.620-0.642  M: open hand passes over the row and seed spot   C: fingertip runs along the string over the pegs
   LOOK   0.715-0.775  both: lifts the head to the hills ahead of him (away from the seat) and back
   BEAT2  0.860-0.890  M: fingertips rest on the moist soil by the seed   C: fingertip presses the middle peg's head
*/
const B = { lean: [0.04, 0.05], task: [0.05, 0.15], check: [0.185, 0.235], water: [0.238, 0.286], sit: [0.38, 0.403], look: [0.715, 0.775], beat1: [0.62, 0.642], beat2: [0.86, 0.89] };

/* ---------- Layout: the gardener's frame. K = knee point (on the ground, between the knees); f = facing; r = his right. */
const K = new V3(2.95, 0, -4.95), YAW = -1.5;
const F = new V3(Math.sin(YAW), 0, Math.cos(YAW)), RT = new V3(-Math.cos(YAW), 0, Math.sin(YAW));
const W = (a, b, y = 0) => new V3(K.x + F.x * a + RT.x * b, y, K.z + F.z * a + RT.z * b);
const BED_YAW = Math.atan2(-RT.z, RT.x);   // the bed's own x axis runs along his right
const BED1 = (() => { const c = W(0.62, 0.95); return { cx: c.x, cz: c.z, yaw: BED_YAW, L: 2.4, W: 1.0, Hh: 0.32 }; })();
const PAD = { w: 0.44, d: 0.3, t: 0.025 };
const KH = PAD.t + 0.054;       // knee joint height when kneeling on the pad (kneecap radius ~0.062)
const SOIL = 0.305;             // soil surface in the middle of the gardener's bed
const S_AB = [0.34, 0.1];         // the seed spot / middle peg (a along F, b along RT)
const STAKE_AB = [[0.34, -0.17], [0.34, 0.5]];
const PEG_B = [-0.1, 0.1, 0.3];
const SEEDLING_AB = [0.41, 0.43];

export default {
  id: 'patience_seed',
  label: 'Patience / Synchronization, T03A (garden)',
  metaLabel: 'Patience / Synchronization (T03A intro, gardener, kitchen garden)',
  scriptIds: { mindfulness: 'SOMA-M-T03A', control: 'SOMA-C-T03A' },
  condLabels: { mindfulness: 'Mindfulness (Patience, M-T03A)', control: 'Control (Synchronization, C-T03A)' },
  durationS: 120,
  lines: LINES,
  // what happens when: base seconds (120 s session), each act tied to a line of its own script (see timeline.js)
  acts: {
    mindfulness: [{ id: 'plant and water', line: 1, from: 1.2, to: 17.6 }, { id: 'leave alone', line: 4, from: 22, to: 28.4 }, { id: 'sit back', line: 7, from: 42.8, to: 48.6 }, { id: 'open hand', line: 12, from: 74.2, to: 77.2 }, { id: 'look up', line: 14, from: 85.6, to: 93.2 }, { id: 'touch soil', line: 16, from: 103, to: 107 }],
    control: [{ id: 'set up and water', line: 1, from: 1.2, to: 17.6 }, { id: 'open the line', line: 3, from: 22, to: 28.4 }, { id: 'sit back', line: 6, from: 42.8, to: 48.6 }, { id: 'adjust', line: 11, from: 74.2, to: 77.2 }, { id: 'look up', line: 13, from: 85.6, to: 93.2 }, { id: 'last touch', line: 15, from: 103, to: 107 }],
  },
  build(ctx) {
    const { stdMat, T, Q, scene } = ctx, { fbm, nA, nB, canvasToTex } = ctx.helpers;
    const group = new THREE.Group(); scene.add(group);
    const H = makeH(fbm, nA, nB);
    const segDist = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
    const layout = {
      beds: [
        { ...BED1, plants: [['s', -0.1, 0.28, 1.2], ['s', 0.15, 0.27, 1.3], ['s', 0.4, 0.29, 1.25], ['s', 0.65, 0.28, 1.3], ['l', 0.3, -0.25, 0.9], ['l', 0.7, -0.27, 0.95], ['l', -0.15, -0.26, 0.85], ['l', -0.6, -0.25, 0.8]] },
        { cx: -2.4, cz: -6.3, yaw: 0.12, L: 2.6, W: 1.1, Hh: 0.3, plants: [['l', -0.9, -0.25, 1], ['l', -0.45, -0.25, 1.1], ['l', 0, -0.25, 1], ['l', 0.45, -0.25, 1.05], ['l', 0.9, -0.25, 1], ['c', -0.8, 0.22, 1], ['c', -0.15, 0.22, 1.1], ['c', 0.5, 0.22, 1.0]] },
        { cx: 0.6, cz: -8.2, yaw: 0.05, L: 2.6, W: 1.0, Hh: 0.3, plants: [['c', -0.9, 0, 1.1], ['c', -0.3, 0, 1], ['c', 0.3, 0, 1.15], ['c', 0.9, 0, 1]] },
        { cx: 5.6, cz: -7.7, yaw: BED_YAW, L: 2.2, W: 1.0, Hh: 0.32, plants: [['l', -0.7, 0, 1], ['l', -0.2, 0, 1.1], ['l', 0.3, 0, 0.95], ['l', 0.8, 0, 1]] },
        { cx: -3.4, cz: -3.1, yaw: -0.08, L: 2.2, W: 0.9, Hh: 0.24, plants: [['l', -0.75, 0.15, 0.9], ['l', -0.25, 0.15, 1], ['l', 0.25, 0.15, 0.95], ['l', 0.75, 0.15, 1], ['s', -0.7, -0.2, 1.4], ['s', -0.35, -0.2, 1.3], ['s', 0, -0.2, 1.4], ['s', 0.35, -0.2, 1.3], ['s', 0.7, -0.2, 1.35]] },
        { cx: -5.8, cz: -8.4, yaw: 0.1, L: 2.4, W: 1.0, Hh: 0.3, plants: [['c', -0.8, 0, 1.1], ['c', -0.25, 0, 1.0], ['c', 0.3, 0, 1.1], ['c', 0.85, 0, 1.0]] },
        { cx: 6.4, cz: -3.3, yaw: 1.4, L: 2.2, W: 1.0, Hh: 0.3, plants: [['l', -0.7, 0.2, 1], ['l', -0.2, 0.2, 1.05], ['l', 0.3, 0.2, 1], ['l', 0.8, 0.2, 0.95], ['c', -0.5, -0.22, 0.95], ['c', 0.3, -0.22, 1.0]] },
      ],
      stakes: STAKE_AB.map(([a, b]) => { const p = W(a, b); return { x: p.x, z: p.z, y: SOIL, h: 0.3, depth: 0.1 }; }),
      seedlings: [],
      canes: [-7.6, -3.2],
      pad: (() => { const p = W(-0.04, 0); return { x: p.x, z: p.z, w: PAD.w, d: PAD.d, t: PAD.t, yaw: BED_YAW }; })(),
      exclude: (x, z) => Math.hypot(x - K.x + F.x * 0.2, z - K.z + F.z * 0.2) < 0.75 || (Math.abs(x) < 1.05 && z > -0.25 && z < 0.55),   // under the gardener, under the bench
      pathDist: (x, z) => Math.min(segDist(x, z, 0, -0.7, 0.9, -3.9), segDist(x, z, 0.9, -3.9, 1.3, -7.0), segDist(x, z, -4.2, -7.3, 7.5, -6.6) + 0.15, Math.hypot(x - K.x + F.x * 0.1, z - K.z + F.z * 0.1) - 0.35),
    };
    const place = buildPlace(ctx, group, H, layout);

    /* ---------- Fog: a soft, warm early-morning haze (restored when the theme is not shown) ---------- */
    const MFOG = { color: new THREE.Color(0xd2d3cc), near: 60, far: 3200 };

    /* ---------- The gardener ---------- */
    const ACT = (() => {
      const hk = createHiker(ctx, group, { person: 'gardener' });
      const { root, pelvis, chest, straps, blob, applyPose, reach, gripPoint, hands, feet, head } = hk;
      straps.visible = false;
      // the simple figure as a gardener (not used while a person from tools/people is worn): a faded work jacket, canvas trousers, a straw hat
      {
        const swap = [[0x3e6b70, 0x6d7f8a], [0x2c4a4e, 0x55646c], [0x5a5444, 0x6b5d48], [0x46412f, 0x56493a], [0xa89a70, 0xc9b98a], [0x5b4a30, 0x6e5a3a], [0xb8863a, 0x9c8f78]];
        const a = new THREE.Color(), b = new THREE.Color();
        root.traverse(o => {
          if (!o.isMesh || !o.geometry.attributes.color) return; const c = o.geometry.attributes.color;
          for (let i = 0; i < c.count; i++) for (const [from, to] of swap) {
            a.setHex(from); if (Math.abs(c.getX(i) - a.r) + Math.abs(c.getY(i) - a.g) + Math.abs(c.getZ(i) - a.b) < 1e-4) { b.setHex(to); c.setXYZ(i, b.r, b.g, b.b); break; }
          }
          c.needsUpdate = true;
        });
      }
      const g0 = (p, k) => p[k] || 0;

      /* ----- Props ----- */
      const propMat = stdMat({ vertexColors: true, roughness: 0.7 });
      // watering can: body, spout with rose, top handle. Origin at the middle of the base; spout along +x.
      const SPOUT_TIP = new V3(0.3, 0.27, 0), SPOUT_DIR = new V3(Math.cos(0.75), Math.sin(0.75), 0), CAN_GRIP = new V3(-0.01, 0.275, 0);
      const can = (() => {
        const parts = [];
        const body = new THREE.CylinderGeometry(0.085, 0.092, 0.2, 18); body.translate(0, 0.1, 0); parts.push(paint(body.toNonIndexed(), 0x6f8471));
        const rim = new THREE.TorusGeometry(0.084, 0.008, 5, 18).rotateX(Math.PI / 2); rim.translate(0, 0.2, 0); parts.push(paint(rim.toNonIndexed(), 0x5b6d5c));
        const sp = new THREE.CylinderGeometry(0.009, 0.016, 0.27, 8); sp.translate(0, 0.135, 0); sp.rotateZ(-(Math.PI / 2 - 0.75)); sp.translate(0.07, 0.06, 0); parts.push(paint(sp.toNonIndexed(), 0x6f8471));
        const rose = new THREE.CylinderGeometry(0.026, 0.014, 0.035, 10); rose.rotateZ(-(Math.PI / 2 - 0.75)); rose.translate(SPOUT_TIP.x - 0.012, SPOUT_TIP.y - 0.01, 0); parts.push(paint(rose.toNonIndexed(), 0x8a9a8a));
        const hd = new THREE.TorusGeometry(0.075, 0.009, 5, 14, Math.PI); hd.translate(0, 0.2, 0); parts.push(paint(hd.toNonIndexed(), 0x5b6d5c));
        for (const g of parts) g.deleteAttribute('uv');
        const m = new THREE.Mesh(mergeAll(parts), stdMat({ vertexColors: true, roughness: 0.45, metalness: 0.35 })); m.castShadow = true; group.add(m); return m;
      })();
      // the water: a thin tube along a ballistic arc from the rose to the soil (vertices rewritten in place)
      const NS = 16, NR = 5;
      const stream = (() => {
        const pos = new Float32Array((NS + 1) * NR * 3), idx = [];
        for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const a = i * NR + j, b = i * NR + (j + 1) % NR, c = a + NR, d = b + NR; idx.push(a, c, b, b, c, d); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
        const nrm = new Float32Array(pos.length); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
        const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xdfe9ee, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.3, depthWrite: false }));
        m.frustumCulled = false; m.visible = false; group.add(m); return m;
      })();
      // the rose breaks the water into drops; where they land a few jump up again
      const ND = 90, NJ = 18, drops = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xe6eff3, roughness: 0.1, transparent: true, opacity: 0.75, depthWrite: false }), ND + NJ);
      drops.frustumCulled = false; drops.visible = false; group.add(drops); const _dm = new THREE.Object3D(), hsh = n => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
      // seed packet (paper, a simple picture of a sprout), measuring rule, three pegs, the seed, the string line
      const packet = (() => {
        const c = document.createElement('canvas'); c.width = 64; c.height = 96; const g = c.getContext('2d');
        g.fillStyle = '#f1ead6'; g.fillRect(0, 0, 64, 96); g.fillStyle = '#c9b98e'; g.fillRect(0, 0, 64, 14);
        g.fillStyle = '#7f9a55'; g.beginPath(); g.ellipse(24, 52, 10, 5, -0.5, 0, 6.3); g.fill(); g.beginPath(); g.ellipse(40, 50, 10, 5, 0.5, 0, 6.3); g.fill();
        g.strokeStyle = '#6a7d45'; g.lineWidth = 3; g.beginPath(); g.moveTo(32, 80); g.lineTo(32, 54); g.stroke();
        g.fillStyle = '#7b6248'; g.fillRect(8, 80, 48, 8);
        const t = canvasToTex(c, true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.008, 0.15), stdMat({ map: t, roughness: 0.9 })); m.castShadow = true; group.add(m); return m;
      })();
      const RULE_L = 0.6;
      const rule = (() => {
        // a plain bamboo cane: held along the row while the posts go in, so they stand in line
        const L = [], rod = (r, h, x, hex) => { const g = new THREE.CylinderGeometry(r, r, h, 9).rotateZ(Math.PI / 2); g.translate(x, 0.004, 0); g.deleteAttribute('uv'); L.push(paint(g.toNonIndexed(), hex)); };
        rod(0.0125, RULE_L, 0, 0xcdb884); for (const x of [-0.21, -0.05, 0.1, 0.24]) rod(0.0142, 0.007, x, 0xa98f5a);
        const m = new THREE.Mesh(mergeAll(L), propMat); m.castShadow = true; group.add(m); return m;
      })();
      // three bamboo tippers (Synchronization): a post and a hollow arm that fills from the drip line, tips and swings back.
      // Until a post is planted its arm lies folded along it (and stays so in the Patience arm).
      const ARM_Y = 0.138, tips = (() => {
        const L = [], cyl = (r0, r1, h, z, hex) => { const g = new THREE.CylinderGeometry(r0, r1, h, 9).rotateX(Math.PI / 2); g.translate(0, 0, z); g.deleteAttribute('uv'); L.push(paint(g.toNonIndexed(), hex)); };
        cyl(0.0145, 0.0145, 0.2, 0.02, 0xcdb884); for (const z of [-0.076, -0.005, 0.062, 0.117]) cyl(0.0162, 0.0162, 0.007, z, 0xa98f5a); cyl(0.0105, 0.0105, 0.003, -0.081, 0x3a2f1e);
        const m = new THREE.InstancedMesh(mergeAll(L), propMat, 3); m.castShadow = true; m.frustumCulled = false; group.add(m); return m;
      })();
      // the drip line's three small taps, over the arms' open ends
      const taps = (() => { const L = []; const a = new THREE.CylinderGeometry(0.009, 0.006, 0.026, 7); a.translate(0, -0.012, 0); a.deleteAttribute('uv'); L.push(paint(a.toNonIndexed(), 0x3f4a44)); const b = new THREE.BoxGeometry(0.03, 0.007, 0.01); b.translate(0, 0.008, 0); b.deleteAttribute('uv'); L.push(paint(b.toNonIndexed(), 0x9a6a3c));
        const m = new THREE.InstancedMesh(mergeAll(L), propMat, 3); m.frustumCulled = false; m.visible = false; group.add(m); return m; })();
      const pegs = (() => {
        const g = new THREE.CylinderGeometry(0.011, 0.006, 0.15, 6); g.translate(0, 0.075, 0); g.deleteAttribute('uv');
        const top = new THREE.CylinderGeometry(0.016, 0.016, 0.016, 6); top.translate(0, 0.15, 0); top.deleteAttribute('uv');
        const m = new THREE.InstancedMesh(mergeAll([paint(g.toNonIndexed(), 0xcbbd9a), paint(top.toNonIndexed(), 0xbdae8a)]), propMat, 3);
        m.castShadow = true; m.frustumCulled = false; group.add(m); return m;
      })();
      const seed = (() => { const g = new THREE.SphereGeometry(0.008, 8, 6); g.scale(1, 0.7, 1.4); const m = new THREE.Mesh(g, stdMat({ color: 0xcdbb8e, roughness: 0.8 })); m.visible = false; group.add(m); return m; })();
      // plant label (mindfulness marker, matched to the pegs): 15 x 2.2 cm, light tan; lies on the soil in both arms at the start
      const label = (() => { const g = new THREE.BoxGeometry(0.022, 0.15, 0.004); g.translate(0, 0.075, 0); const m = new THREE.Mesh(g, stdMat({ color: 0xcbbd9a, roughness: 0.85 })); m.castShadow = true; group.add(m); return m; })();
      const line = (() => { const g = new THREE.CylinderGeometry(0.0046, 0.0046, 1, 6, 1, true); g.translate(0, 0.5, 0); g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, stdMat({ color: 0x46524a, roughness: 0.75 })); m.castShadow = false; m.visible = false; group.add(m); return m; })();
      // soil marks: the small hole (mindfulness) and the wet patch (both arms) - one decal mesh each
      const decal = (col, op) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: T.aoDot, color: col, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.renderOrder = 1; m.visible = false; group.add(m); return m; };
      const hole = decal(0x0c0805, 0.85), wet = decal(0x0f0b08, 0.6);
      // the touched seedling (its own mesh so it can give a little under the fingertip)
      const SEEDLING = W(SEEDLING_AB[0], SEEDLING_AB[1], SOIL - 0.004);
      const seedling = (() => {
        const parts = [];
        const st = new THREE.CylinderGeometry(0.004, 0.005, 0.09, 5); st.translate(0, 0.045, 0); st.deleteAttribute('uv'); parts.push(paint(st.toNonIndexed(), 0x93b35a));
        for (const sd of [-1, 1]) { const l = new THREE.IcosahedronGeometry(0.027, 0); l.deleteAttribute('uv'); l.scale(1.5, 0.35, 0.9); l.translate(sd * 0.034, 0, 0); l.rotateZ(sd * 0.25); l.translate(0, 0.092, 0); parts.push(paint(l.toNonIndexed(), 0x8fc24a)); }
        const m = new THREE.Mesh(mergeAll(parts), propMat); m.castShadow = true; m.position.copy(SEEDLING); m.rotation.y = 0.6; group.add(m); return m;
      })();

      // rest places of the props (identical in both arms at the start)
      const S = W(S_AB[0], S_AB[1], SOIL);
      const BOARD_Y = BED1.Hh + 0.003;
      const PACKET_REST = W(0.24, -0.16, SOIL + 0.004), RULE_REST = W(0.21, 0.2, SOIL + 0.0035);
      const PEG_REST = [0.16, 0.33, 0.5].map(b => W(0.14, b, BOARD_Y + 0.011));
      const CAN_REST = W(0.32, -0.41, 0);
      const STAKES = STAKE_AB.map(([a, b]) => W(a, b, SOIL + 0.18));
      const LINE_Y = SOIL + 0.172, REEL = W(STAKE_AB[0][0], STAKE_AB[0][1], SOIL + 0.11);
      const POUR_DIR = new V3().addScaledVector(F, 0.45).addScaledVector(RT, 0.89).normalize();
      const PEG_HOVER = W(0.3, 0.2, 0.5);
      const HILLS = new V3(-60, 9, -35), handR = () => _tR;
      // rest gaze from 0.40: M at the seed spot, C at the middle tipper on the same spot; both look at the hand in the beats
      const LOOK_M = [[0.185, S], [0.196, SEEDLING], [0.226, SEEDLING], [0.238, S], [0.618, S], [0.625, handR], [0.637, handR], [0.644, S], [0.858, S], [0.866, handR], [0.884, handR], [0.892, S]];
      const LOOK_C = [[0.05, S], [0.057, handR], [0.075, handR], [0.083, S], [0.185, S], [0.196, STAKES[0]], [0.226, STAKES[0]], [0.238, S], [0.618, S], [0.625, handR], [0.637, handR], [0.644, S], [0.858, S], [0.866, handR], [0.884, handR], [0.892, S]];
      const CAN_YAW = Math.atan2(-POUR_DIR.z, POUR_DIR.x), TILT = 0.95, EXIT_V = 1.3;
      const Y_AXIS = new V3(0, 1, 0), ONE = new V3(1, 1, 1);
      const Q_FLAT = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, BED_YAW), Q_PACKET = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, BED_YAW + 0.2);
      const Q_PEG_LYING = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, BED_YAW, Math.PI / 2)), Q_PEG_UP = Q_FLAT.clone();
      const Q_SEEDLING = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, 0.6);
      const Q_PK_HELD = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.1, BED_YAW + 1.4, 0.2, 'YXZ')), Q_PK_TIP = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.6, BED_YAW + 1.4, 0.2, 'YXZ'));
      const BOARD_L = W(0.14, -0.22, BED1.Hh + 0.035), BOARD_R = W(0.14, 0.38, BED1.Hh + 0.035);
      const RULE_DST = W(S_AB[0] + 0.022, S_AB[1], SOIL + 0.0035);
      const LINE_A = W(STAKE_AB[0][0], STAKE_AB[0][1], LINE_Y), LINE_B = W(STAKE_AB[1][0], STAKE_AB[1][1], LINE_Y);
      const PT = [0.092, 0.106, 0.12], PEG_DST = PEG_B.map(b => W(S_AB[0] - 0.045, b, SOIL - 0.06));
      // hand paths (fingertip targets); () => V3 keys are read each frame (the palm rests on the thighs)
      const restL = () => legRest.L, restR = () => legRest.R;
      const ABOVE = S.clone().setY(SOIL + 0.07), HP = W(S_AB[0], S_AB[1] - 0.02, SOIL - 0.014);
      const PK_UP = W(0.18, -0.05, 0.56), PK_TILT = W(0.2, 0.0, 0.5), PK_UNDER = PK_TILT.clone().setY(0.44);
      const KEYS_M_TASK = [[B.task[0], restR], [0.0535, W(S_AB[0] + 0.0, S_AB[1] - 0.14, SOIL + 0.014)], [0.0575, W(S_AB[0] - 0.03, S_AB[1] + 0.36, SOIL + 0.014)], [0.06, ABOVE], [0.0625, HP], [0.066, ABOVE], [0.072, ABOVE],
        [0.078, ABOVE], [0.086, PK_UNDER], [0.094, PK_UNDER], [0.104, ABOVE, 0.04], [0.11, S.clone().setY(SOIL + 0.012)], [0.114, ABOVE],
        [0.118, W(S_AB[0] - 0.07, S_AB[1] + 0.11, SOIL + 0.012)], [0.122, W(S_AB[0] + 0.01, S_AB[1] - 0.01, SOIL + 0.008)], [0.126, W(S_AB[0] + 0.02, S_AB[1] - 0.12, SOIL + 0.012)], [0.13, W(S_AB[0] - 0.01, S_AB[1] + 0.02, SOIL + 0.008)],
        [0.134, ABOVE], [0.137, S.clone().setY(SOIL + 0.004)], [0.14, ABOVE], [0.15, restR]];
      // the script says he does not pull on the sprout: the hand comes near, stops a few centimetres short and is taken back
      const TOUCH_SEEDLING = SEEDLING.clone().add(new V3(0.02, 0.15, 0.03)), HOV_SEEDLING = TOUCH_SEEDLING.clone().add(new V3(0.03, 0.05, 0.03));
      const KEYS_M_CHECK = [[0.185, restR], [0.198, HOV_SEEDLING], [0.204, TOUCH_SEEDLING], [0.218, TOUCH_SEEDLING], [0.224, HOV_SEEDLING], [0.235, restR]];
      const FAR_LINE = STAKES[1].clone().setY(LINE_Y + 0.03);
      const KEYS_C_TASK = [[B.task[0], restR], [0.058, REEL], [0.062, REEL], [0.074, FAR_LINE, 0.05], [0.076, W(STAKE_AB[1][0] + 0.03, STAKE_AB[1][1] + 0.02, LINE_Y + 0.02)],
        [0.078, W(STAKE_AB[1][0], STAKE_AB[1][1] + 0.03, LINE_Y + 0.05)], [0.08, FAR_LINE], [0.086, PEG_HOVER], [0.135, PEG_HOVER], [0.15, restR]];
      const TOUCH_STAKE = STAKES[0].clone().setY(STAKES[0].y + 0.005), HOV_STAKE = TOUCH_STAKE.clone().setY(TOUCH_STAKE.y + 0.06);
      const LABEL_REST = W(0.2, -0.04, SOIL + 0.002), LABEL_DST = W(S_AB[0] - 0.045, S_AB[1] - 0.07, SOIL - 0.05), LA = 0.076;
      const Q_LABEL_LYING = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, BED_YAW, 0, 'YXZ')), Q_LABEL_UP = Q_FLAT.clone();
      const Q_RULE_THIGH = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, BED_YAW + Math.PI / 2), Q_PK_THIGH = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, BED_YAW + 0.1);
      const KEYS_M_B1 = [[0.62, restR], [0.6265, W(0.33, 0.32, SOIL + 0.035)], [0.6355, W(0.33, 0.0, SOIL + 0.035)], [0.642, restR]];
      const KEYS_C_B1 = [[0.62, restR], [0.6265, W(STAKE_AB[0][0], PEG_B[0], LINE_Y + 0.004)], [0.6355, W(STAKE_AB[0][0], PEG_B[2], LINE_Y + 0.004)], [0.642, restR]];
      const KEYS_M_B2 = [[0.86, restR], [0.868, W(0.29, S_AB[1] + 0.07, SOIL + 0.002)], [0.882, W(0.29, S_AB[1] + 0.07, SOIL + 0.002)], [0.89, restR]];
      const KEYS_C_B2 = [[0.86, restR], [0.868, W(STAKE_AB[0][0], PEG_B[1], LINE_Y + 0.012)], [0.882, W(STAKE_AB[0][0], PEG_B[1], LINE_Y + 0.012)], [0.89, restR]];
      // When the tippers tip (s of a 120 s session). At first each keeps its own time; he adjusts the taps at 74.4-77 s ("small,
      // careful adjustments until the timing clicks into place", 73.0); then they draw together ("things that were slightly
      // off begin to align", 82.0) and stay together. No tip falls in the window of an event that has a place.
      const TIP_AT = [[29.4, 36.6, 43.8, 62.6, 69.8, 84.5, 92.6, 101.1, 109.4, 117.5], [31.9, 39.4, 45.4, 65.2, 72.2, 84.95, 92.75, 101.1, 109.4, 117.5], [33.4, 41.6, 46.8, 67.6, 73.6, 85.45, 92.9, 101.1, 109.4, 117.5]];
      // In longer sessions the tips keep their natural pace: the planned ones move with the narration, and the waits are filled
      // with more of the same (each arm in its own time before the adjustment, all three together afterwards).
      const tipCache = new Map(), tipTimes = tl => {
        let T = tipCache.get(tl.key + tl.dur); if (T) return T; const own = [7.2, 7.5, 8.2], adj = tl.at(75.6 / 120), W = tl.busy || [];
        T = TIP_AT.map(L => L.map(t => tl.at(t / 120)));
        if (tl.dur > 130) { const ok = t => !W.some(([a, b]) => t > a - 2.3 && t < b), first = tl.at(29.4 / 120);
          T = T.map((L, i) => { const out = [...L]; for (let t = first + i * 2.4 + own[i]; t < adj - 3; t += own[i]) if (ok(t) && !out.some(x => Math.abs(x - t) < 4.5)) out.push(t); return out; });
          const together = []; for (let t = tl.at(92.9 / 120) + 8.2; t < tl.dur - 2.5; t += 8.2) if (ok(t) && !T.some(L => L.some(x => x > adj && Math.abs(x - t) < 5))) together.push(t); T.forEach(L => { L.push(...together); L.sort((a, b) => a - b); }); }
        if (tipCache.size > 8) tipCache.clear(); tipCache.set(tl.key + tl.dur, T); return T; };
      const tipAngle = (i, st, tl) => { let a = 0.24; for (const t0 of tipTimes(tl)[i]) { const t = st - t0; if (t > -2.5 && t <= 0) a = 0.24 - 0.05 * smooth((t + 2.5) / 2.5); else if (t > 0 && t < 2.2) { const dn = smooth(t / 0.3), up = smooth((t - 0.62) / 0.5); a = lerp(lerp(0.19, -0.5, dn), 0.24, up) + (t > 1.12 ? 0.05 * Math.sin((t - 1.12) * 13) * Math.exp(-(t - 1.12) * 4) : 0); } } return a; };
      const TAP_P = PEG_B.map(b => W(STAKE_AB[0][0], b, LINE_Y)), _tm = new THREE.Matrix4(), _tq = new THREE.Quaternion(), _tp = new V3(), X_AXIS = new V3(1, 0, 0);
      TAP_P.forEach((p, i) => taps.setMatrixAt(i, _tm.compose(p, Q_FLAT, ONE)));
      const placeArms = (st, tl, u, on) => { for (let i = 0; i < 3; i++) { pegs.getMatrixAt(i, _tm); _tm.decompose(_tp, _tq, _a1); const open = on ? smooth((u - PT[i] - 0.004) / 0.006) : 0;
        _tp.add(_a1.set(open ? 0 : 0.0, ARM_Y - 0.03 * (1 - open), 0).applyQuaternion(_tq)); _tq.multiply(_q2.setFromAxisAngle(X_AXIS, lerp(-Math.PI / 2, on ? tipAngle(i, st, tl) : 0, open)));
        tips.setMatrixAt(i, _tm.compose(_tp, _tq, ONE)); } tips.instanceMatrix.needsUpdate = true; };
      const KEYS_C_CHECK = [[0.185, restL], [0.198, HOV_STAKE], [0.204, TOUCH_STAKE], [0.218, TOUCH_STAKE], [0.224, HOV_STAKE], [0.235, restL]];

      // ---------- body poses ----------
      // Kneeling: the knees stay planted on the pad; the thigh angle th sets the pelvis height and the root's offset.
      const ASH = 0.088;   // ankle joint height (the boot's instep rests on the ground)
      const AS = Math.acos((KH - ASH) / 0.385), FOOT_A = 1.52;   // shin angle (from down, backwards +): knee on the pad, instep on the ground
      const UPRIGHT = P({ tx: 0.08, hx: 0.45 }), WORK = P({ tx: 0.72, hx: 0.25 }), SITBACK = P({ tx: 0.05, hx: 0.55 });
      const TH_UP = -0.14, TH_WORK = -0.3, TH_SIT = -1.04;

      const _v = new V3(), _w = new V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _e = new THREE.Euler();
      const tmpA = new V3(), tmpB = new V3(), tipW = new V3();
      const TIP = new V3(0, -0.128, 0.006), TIP_EXT = new V3(0, -0.183, 0.01);
      // two extended fingers (index and middle) for the fingertip work: shown only while a hand works with its fingertips
      const fingers = {}, ext = { L: false, R: false };
      for (const [s, sd] of [['L', 1], ['R', -1]]) {
        const parts = [];
        for (const z of [0.022, -0.002]) { const c = new THREE.CapsuleGeometry(0.0085, 0.05, 2, 6); c.deleteAttribute('uv'); c.translate(-0.004 * sd, -0.15, z); parts.push(paint(c.toNonIndexed(), 0xd09e7a)); }
        const m = new THREE.Mesh(mergeAll(parts), propMat); m.castShadow = false; m.visible = false; hands[s].add(m); fingers[s] = m;
      }
      const tipPoint = (side, out) => (side === 'L' ? hands.L : hands.R).localToWorld(out.copy(ext[side] ? TIP_EXT : TIP));
      // reach with the fingertip (two corrections), returns the gap (m)
      function reachTip(side, target, w, pole) {
        tmpA.copy(target);
        for (let i = 0; i < 3; i++) { reach(side, tmpA, w, pole); tipPoint(side, tipW); tmpA.addScaledVector(_v.subVectors(target, tipW), w); }
        reach(side, tmpA, w, pole); tipPoint(side, tipW); return tipW.distanceTo(target);
      }
      // point on top of a thigh (where the palm rests); call after applyPose + root.updateMatrixWorld
      const thighTop = (side, out) => { const hip = side === 'L' ? 1 : -1; out.set(0.095 * hip + 0.02 * hip, 0, 0); pelvis.localToWorld(out);
        // knee world position from the leg pose
        return out; };
      void thighTop;
      // vector keyframes: keys [[u, V3 | () => V3, lift?]] -> smooth path, lifted in an arc between keys if lift given
      const track = (u, keys, out) => {
        const val = k => (typeof k[1] === 'function' ? k[1]() : k[1]);
        if (u <= keys[0][0]) return out.copy(val(keys[0]));
        for (let i = 1; i < keys.length; i++) if (u <= keys[i][0]) {
          const s = smooth((u - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
          out.copy(val(keys[i - 1])).lerp(val(keys[i]), s); const lift = keys[i][2] || 0; if (lift) out.y += lift * 4 * s * (1 - s); return out;
        }
        return out.copy(val(keys[keys.length - 1]));
      };

      // The world points the hands rest on (palms on the thighs), computed from the current pose each frame.
      const legRest = { L: new V3(), R: new V3() };
      const _kn = new V3();
      function updateLegRest(pose, rootPos) {
        for (let i = 0; i < 2; i++) {
          const s = i ? 'R' : 'L', sd = i ? -1 : 1, th = i ? pose.thR : pose.thL;
          // in body space: hip (0.095 sd, py, 0); knee = hip + 0.45 * (0, -cos th, -sin th) ; palm 62% down the thigh, on top
          const py = pelvis.position.y, kx = 0.1 * sd, ky = py - 0.45 * Math.cos(th), kz = -0.45 * Math.sin(th);
          // the palm rests on the front/top of the thigh: 0.1 m out from its axis, normal (0, -sin th, cos th)
          const f = lerp(0.3, 0.6, clamp01((-th - 0.3) / 0.7));
          _kn.set(kx + 0.02 * sd, lerp(py, ky, f) - 0.1 * Math.sin(th), lerp(0, kz, f) + 0.1 * Math.cos(th));
          legRest[s].copy(_kn).applyAxisAngle(_w.set(0, 1, 0), YAW).add(rootPos);
        }
      }

      const lastGap = { L: 0, R: 0, can: 0, packet: 0, rule: 0, peg: 0, tipL: 0, tipR: 0 };
      const POSE = P({}), ROOTP = new V3();
      // ----- the frame -----
      function update(rt, tl, cond) {   // rt: session time (breath, blinks, tippers); st: base time (the choreography)
        const vis = rt !== null && rt !== undefined, dur = 120, st = vis ? tl.base(rt) : 0;
        root.visible = blob.visible = vis;
        // The planting (M) or setting up (C) was drawn at u 0.05-0.15; it now runs at 1.5-10.7 s, 1.3 times as brisk, so that the
        // seed goes in on "planting a seed" (6.9 s) and the watering follows on its own line (9.9 s), before the first bird call.
        const u0 = vis ? st / dur : 0, M = cond !== 'control';
        const u = u0 < 0.0125 ? u0 * 4 : u0 < 0.0892 ? 0.05 + (u0 - 0.0125) * 1.3037 : u0 < 0.17 ? Math.min(0.17, 0.15 + (u0 - 0.0892)) : u0;
        // the water beat runs at 0.0905-0.1385 (10.9-16.6 s: on its line, before the bird call at 20.4 s); uw maps it
        // onto the original 0.298-0.366 choreography (compressed by 0.706, the same in both arms)
        const uw = 0.298 + (u0 - 0.0905) / 0.7059;
        // ---------- body ----------
        const lean = Math.min(1, seg(u, B.lean[0], B.lean[1]) * (1 - seg(u, 0.15, 0.165)) + env(u, 0.18, 0.19, 0.235, 0.245) + env(uw, 0.295, 0.305, 0.357, 0.366) + env(u, 0.358, 0.366, 0.378, 0.386));
        // two short rest beats (same timing both arms): he rises from the heels and leans in, then sits back
        const rise = env(u, 0.62, 0.625, 0.637, 0.642) + env(u, 0.86, 0.866, 0.884, 0.89);
        const sit = seg(u, B.sit[0], B.sit[1]) * (1 - rise), leanE = Math.max(lean, rise);
        const pose = POSE;
        for (const k of KEYS) pose[k] = lerp(lerp(UPRIGHT[k], WORK[k], leanE), SITBACK[k], sit);
        const th = lerp(lerp(TH_UP, TH_WORK, leanE), TH_SIT, sit);
        const kk = AS - th;   // shin angle fixed: the shins lie on the pad and the ground
        pose.thL = pose.thR = th; pose.kL = pose.kR = kk; pose.aL = pose.aR = -AS - FOOT_A;
        // control: leans and turns to the right to take the string to the far stake (0.062-0.082)
        if (!M) { const r = env(u, 0.06, 0.068, 0.078, 0.086); pose.ty += 0.3 * r; pose.px -= 0.05 * r; }
        // a turn to the left to reach the can on the ground (pick up / set down), same in both arms
        pose.ty -= 0.35 * (env(uw, 0.296, 0.305, 0.312, 0.32) + env(uw, 0.346, 0.354, 0.362, 0.37));
        pose.tx += 0.4 * (env(uw, 0.296, 0.305, 0.312, 0.32) + env(uw, 0.346, 0.354, 0.362, 0.37));
        // breathing: continuous, slower and deeper once he sits back
        const br = vis ? rt : 0, rate = lerp(0.25, 0.19, sit);
        pose.br = (0.012 + 0.012 * sit) * Math.sin(br * 2 * Math.PI * rate + 0.4 * Math.sin(br * 0.37));
        // head: looks at the work; lifts to the hills once (both arms)
        const look = env(u, B.look[0], B.look[0] + 0.02, B.look[1] - 0.02, B.look[1]);
        pose.hx = lerp(pose.hx, -0.18, look); pose.hy = lerp(0, 0.25, look);
        // pelvis height and root position: knees planted on the pad
        const pelvisY = KH + 0.45 * Math.cos(th);
        ROOTP.copy(K).addScaledVector(F, 0.45 * Math.sin(th)); ROOTP.y = 0;
        pelvis.position.y = pelvisY;
        root.position.copy(ROOTP); root.rotation.y = YAW;

        let propRest = 0;
        // ---------- hand targets per arm (defaults: palms on the thighs) ----------
        applyPose(pose); root.updateMatrixWorld(true);
        updateLegRest(pose, ROOTP);
        // while he leans in, a free hand rests on the bed's near board instead of the thigh
        const tL = _tL.copy(legRest.L).lerp(BOARD_L, lean * (1 - sit)), tR = _tR.copy(legRest.R).lerp(BOARD_R, lean * (1 - sit));
        let tipL = false, tipR = false;
        // --- props: rest poses (identical in both arms) ---
        packet.position.copy(PACKET_REST); packet.quaternion.copy(Q_PACKET);
        label.position.copy(LABEL_REST); label.quaternion.copy(Q_LABEL_LYING);
        rule.position.copy(RULE_REST); rule.quaternion.copy(Q_FLAT);
        for (let i = 0; i < 3; i++) { _m.compose(PEG_REST[i], Q_PEG_LYING, ONE); pegs.setMatrixAt(i, _m); }
        pegs.instanceMatrix.needsUpdate = true;
        seed.visible = false; hole.visible = false; wet.visible = false; line.visible = false; stream.visible = drops.visible = false; taps.visible = false;
        seedling.quaternion.copy(Q_SEEDLING);
        let canPos = _canP.copy(CAN_REST), canTilt = 0, canHeld = 0;

        if (vis) {
          if (M) {
            // TASK (mindfulness): hole with two fingers, a seed from the packet, cover, pat, packet back
            track(u, KEYS_M_TASK, tR); tipR = u > B.task[0] && u < 0.15;   // (0.05-0.0575: the flat of the fingers smooths the row first)
            // the plant label: taken from the soil (0.070-0.076), carried to the seed spot, pushed in (to 0.086); stays to the end
            {
              const p = label.position;
              if (u < LA) p.copy(LABEL_REST);
              else if (u < LA + 0.007) { const k = smooth((u - LA) / 0.007); p.copy(LABEL_REST).lerp(_a3.copy(LABEL_DST).setY(SOIL - 0.015), k); p.y += 0.08 * 4 * k * (1 - k); }
              else p.copy(LABEL_DST).setY(lerp(SOIL - 0.015, SOIL - 0.05, smooth((u - LA - 0.007) / 0.003)));
              if (u >= LA) label.quaternion.slerpQuaternions(Q_LABEL_LYING, Q_LABEL_UP, smooth((u - LA) / 0.005));
              const hold = env(u, LA - 0.01, LA - 0.004, LA + 0.01, LA + 0.014);
              if (hold > 0) { _a3.set(0, 0.15, 0).applyQuaternion(label.quaternion).add(p); if (u < LA) _a3.copy(p).addScaledVector(_a6.set(0, 1, 0).applyQuaternion(label.quaternion), 0.12); tR.lerp(_a3, hold); }
            }
            const held = packetPose(u);
            if (held > 0) tL.lerp(packet.position, held);
            // the seed: in the fingers from 0.09 to 0.11 (placed below, after the IK), then in the hole (covered by 0.124)
            if (u > 0.093 && u < 0.124) { seed.visible = true; if (u >= 0.11) seed.position.copy(S).setY(SOIL - 0.004); }
            hole.visible = u > 0.0625 && u < 0.126; hole.position.copy(HP).setY(SOIL + 0.002); hole.scale.setScalar(0.022 * seg(u, 0.061, 0.064) + 0.004);
            // CHECK (mindfulness): a fingertip on the seedling, which gives a little, then the hand leaves it alone
            if (u > 0.185 && u < 0.235) { track(u, KEYS_M_CHECK, tR); tipR = true; }
            const bend = env(u, 0.203, 0.206, 0.218, 0.222) * 0.06; if (bend > 0) seedling.rotateOnWorldAxis(F, -bend);
          } else {
            // TASK (control): the string from the reel to the far stake, the rule along it, three pegs at equal intervals
            track(u, KEYS_C_TASK, tR);
            let holdMax = 0;
            for (let i = 0; i < 3; i++) {
              const a = PT[i], restP = PEG_REST[i], dst = PEG_DST[i], p = _a2;
              if (u >= a - 0.006 && u < a + 0.012) {   // taken at a-0.006..a, carried to a+0.007, pressed in by a+0.01
                if (u < a) p.copy(restP);
                else if (u < a + 0.007) { const s = smooth((u - a) / 0.007); p.copy(restP).lerp(_a3.copy(dst).setY(SOIL - 0.02), s); p.y += 0.08 * 4 * s * (1 - s); }
                else { const s = smooth((u - a - 0.007) / 0.003); p.copy(dst).setY(lerp(SOIL - 0.02, SOIL - 0.06, s)); }
              } else p.copy(u < a ? restP : dst);
              if (u < a) _q.copy(Q_PEG_LYING); else if (u < a + 0.004) _q.slerpQuaternions(Q_PEG_LYING, Q_PEG_UP, smooth((u - a) / 0.004)); else _q.copy(Q_PEG_UP);
              _m.compose(p, _q, ONE); pegs.setMatrixAt(i, _m);
              // the fingertip on the peg's head while it is held
              const hold = env(u, a - 0.01, a - 0.004, a + 0.01, a + 0.014); holdMax = Math.max(holdMax, hold);
              if (hold > 0) { _a3.set(0, 0.166, 0).applyQuaternion(_q).add(p); tR.lerp(_a3, hold); tipR = true; }
            }
            if (u > 0.05 && u < 0.08) tipR = true;
            // left hand: lays the rule beside the line and holds its end while the pegs go in, then puts it back
            const held = rulePose(u);
            if (held > 0) { _a5.copy(rule.position).addScaledVector(_a6.set(1, 0, 0).applyQuaternion(rule.quaternion), -0.27); _a5.y += 0.004; tL.lerp(_a5, held); tipL = held > 0.5; }
            // CHECK (control): sights along the line, a fingertip on the near stake's head
            if (u > 0.185 && u < 0.235) { track(u, KEYS_C_CHECK, tL); tipL = true; }
            if (u >= 0.078) setLine(LINE_A, LINE_B);
            taps.visible = u >= 0.082;
            void holdMax;
          }
          // REST (from 0.366): the left hand takes up the packet (M) / the rule (C) and rests with it on the thigh to the end
          {
            const P = M ? packet : rule, k = seg(u, 0.372, 0.386);
            if (u > 0.366) {
              // the packet lies on the sloping thigh, the cane across both; the open hand rests on it
              const sT = Math.sin(th), cT = Math.cos(th), nT = _nT.set(-F.x * cT, sT, -F.z * cT); if (nT.y < 0) nT.negate();
              _a2.copy(legRest.L); if (!M) _a2.lerp(legRest.R, 0.5); _a2.addScaledVector(nT, M ? -0.03 : -0.022);
              const xT = _xT.set(-F.x * sT, -cT, -F.z * sT); if (M) _qT.setFromRotationMatrix(_mT.makeBasis(_zT.crossVectors(nT, xT), nT, xT)); else _qT.setFromRotationMatrix(_mT.makeBasis(_zT.set(F.z, 0, -F.x).normalize(), nT, _yT.crossVectors(_zT, nT)));
              P.position.copy(M ? PACKET_REST : RULE_REST).lerp(_a2, k); P.position.y += 0.08 * 4 * k * (1 - k);
              P.quaternion.copy(M ? Q_PACKET : Q_FLAT).slerp(_qT, k);
              _a3.copy(P.position); _a3.y += 0.03; if (!M) { _a4.copy(legRest.L).addScaledVector(nT, 0.004); _a3.addScaledVector(_a6.set(1, 0, 0).applyQuaternion(P.quaternion), -0.22 * (1 - k)).lerp(_a4, k); } propRest = k;   // C: takes the rule by its end
              tL.lerp(_a3, seg(u, 0.366, 0.372));
            }
          }
          // BEATS at 0.615-0.645 and 0.86-0.89 (same timing and reach in both arms):
          //   M: the open hand passes slowly over the row and the seed spot; later the fingertips rest on the moist soil beside it
          //   C: a fingertip runs along the string over the three pegs; later it presses the middle peg's head (checks it is firm)
          if (u > 0.62 && u < 0.642) { track(u, M ? KEYS_M_B1 : KEYS_C_B1, tR); tipR = true; }
          if (u > 0.86 && u < 0.89) { track(u, M ? KEYS_M_B2 : KEYS_C_B2, tR); tipR = true; }
          // WATER (both arms): the left hand lifts the can, pours on the spot, sets it back
          canHeld = env(uw, 0.298, 0.308, 0.357, 0.366);
          if (uw > 0.29 && uw < 0.37) {
            const lift = seg(uw, 0.309, 0.318) * (1 - seg(uw, 0.35, 0.357));
            canTilt = env(uw, 0.318, 0.324, 0.342, 0.348) * TILT;
            const aim = aimCan(canTilt, 0.24, S, _a6);   // aimed pose: the arc from the rose lands on the spot
            canPos.copy(CAN_REST).lerp(aim, lift); canPos.y = lerp(0, aim.y, lift) + 0.06 * 4 * lift * (1 - lift);
          }
          // wet patch: grows while the water lands, then stays (both arms)
          if (uw > 0.322) { const k = seg(uw, 0.322, 0.345); wet.visible = true; wet.position.copy(S).setY(SOIL + 0.0025); wet.scale.set(0.04 + 0.13 * k, 1, 0.035 + 0.105 * k); wet.material.opacity = 0.55 * Math.min(1, k * 3); }
        }
        pegs.instanceMatrix.needsUpdate = true; placeArms(rt, tl, u, vis && !M);
        // can pose
        can.position.copy(canPos);
        can.quaternion.setFromEuler(_e.set(0, CAN_YAW, -canTilt, 'YXZ'));
        if (canHeld > 0) { _a3.copy(CAN_GRIP).applyQuaternion(can.quaternion).add(can.position); tL.lerp(_a3, canHeld); }

        // ---------- arms: IK on the final targets ----------
        root.updateMatrixWorld(true);
        // head: looks at the work (pure function of u), lifts to the hills once
        if (vis) {
          const lt = track(u, M ? LOOK_M : LOOK_C, _a5).lerp(HILLS, look);   // the shared look-up goes to the hills ahead of him, away from the seat
          _hd.copy(lt); chest.worldToLocal(_hd); _hd.sub(head.position);
          let hy = Math.atan2(_hd.x, _hd.z), hx = Math.atan2(-_hd.y, Math.hypot(_hd.x, _hd.z));
          hy = Math.max(-1, Math.min(1, hy)); hx = Math.max(-0.4, Math.min(0.75, hx));   // the torso does the rest of a steep look down (no sideways roll)
          head.rotation.set(hx + pose.br * 0.45, hy, 0);
        }
        fingers.L.visible = fingers.R.visible = false; ext.L = vis && tipL; ext.R = vis && tipR; hk.person.grip.L = tipL ? 0.18 : 0.62 - 0.36 * propRest; hk.person.grip.R = tipR ? 0.18 : 0.62; hk.person.gaze(rt, 0, -0.16, 0.8); hk.person.blink(rt); hk.person.face(0, 0.55);
        lastGap.L = tipL ? reachTip('L', tL, 1, POLE_TIP) : reach('L', tL, 1, canHeld > 0 ? CAN_POLE : POLE_REST);
        lastGap.R = tipR ? reachTip('R', tR, 1, POLE_TIP) : reach('R', tR, 1, POLE_REST);
        root.updateMatrixWorld(true);
        // things that follow a hand
        if (vis && M && u > 0.093 && u < 0.11) { tipPoint('R', _a3); seed.position.copy(_a3); seed.position.y -= 0.006; }
        if (vis && !M && u > 0.062 && u < 0.078) { tipPoint('R', _a3); setLine(LINE_A, _a3); }
        // water stream
        if (vis && uw > 0.318 && uw < 0.352) streamUpdate(uw);
        // contact shadow
        blob.position.set(K.x - F.x * 0.12, 0.028, K.z - F.z * 0.12); blob.rotation.y = YAW; blob.scale.set(0.75, 1, 0.95);
      }
      const _nT = new V3(), _xT = new V3(), _yT = new V3(), _zT = new V3(), _qT = new THREE.Quaternion(), _mT = new THREE.Matrix4();
      const CAN_POLE = [0.35, -1, 0.1], POLE_TIP = [0.6, -0.6, -0.3], POLE_REST = [0.7, -0.5, -0.4], _hd = new V3(), _tL = new V3(), _tR = new V3(), _canP = new V3(), _a1 = new V3(), _a2 = new V3(), _a3 = new V3(), _a4 = new V3(), _a5 = new V3(), _a6 = new V3();
      // packet: lifted from the soil (0.074-0.082), tipped to let one seed out (0.084-0.097), put back (0.138-0.148)
      function packetPose(u) {
        const up = seg(u, 0.074, 0.082), back = seg(u, 0.138, 0.148), tilt = env(u, 0.084, 0.088, 0.093, 0.097), k = up * (1 - back);
        packet.position.copy(PACKET_REST).lerp(_a6.copy(PK_UP).lerp(PK_TILT, tilt), k); packet.position.y += 0.06 * 4 * k * (1 - k);
        _q2.slerpQuaternions(Q_PK_HELD, Q_PK_TIP, tilt); packet.quaternion.copy(Q_PACKET).slerp(_q2, k);
        return env(u, 0.07, 0.074, 0.148, 0.152);
      }
      // rule: from the board (0.08-0.088) to beside the line, held, back to the board (0.136-0.146)
      function rulePose(u) {
        const k = seg(u, 0.08, 0.088) * (1 - seg(u, 0.136, 0.146));
        rule.position.copy(RULE_REST).lerp(RULE_DST, k); rule.position.y += 0.07 * 4 * k * (1 - k);
        return env(u, 0.074, 0.08, 0.146, 0.152);
      }
      // string line between two points
      const _ld = new V3();
      function setLine(a, b) { _ld.subVectors(b, a); const L = _ld.length(); line.position.copy(a); line.scale.set(1, 1, Math.max(1e-3, L)); line.lookAt(_ld.add(a)); line.visible = true; }
      // can pose that makes the water land on target (tilt rad, rose height above the soil)
      const _o = new V3(), _d = new V3(), _qc = new THREE.Quaternion();
      function arc(tilt, origin, out) {   // landing point of the stream for a can at origin with the given tilt
        _qc.setFromEuler(_e.set(0, CAN_YAW, -tilt, 'YXZ'));
        _o.copy(SPOUT_TIP).applyQuaternion(_qc).add(origin); _d.copy(SPOUT_DIR).applyQuaternion(_qc).multiplyScalar(EXIT_V);
        const g = 9.8, a = -0.5 * g, b = _d.y, c = _o.y - SOIL, tl = (-b - Math.sqrt(b * b - 4 * a * c)) / (2 * a);
        return out.set(_o.x + _d.x * tl, SOIL, _o.z + _d.z * tl);
      }
      function aimCan(tilt, h, target, out) {
        out.set(0, 0, 0); _qc.setFromEuler(_e.set(0, CAN_YAW, -tilt, 'YXZ'));
        out.y = target.y + h - _w.copy(SPOUT_TIP).applyQuaternion(_qc).y;   // rose h above the soil
        arc(tilt, out, _a4); out.x += target.x - _a4.x; out.z += target.z - _a4.z; return out;
      }
      function streamUpdate(u) {
        const tilt = env(u, 0.318, 0.324, 0.342, 0.348) * TILT;
        if (tilt < 0.7) return;
        _qc.setFromEuler(_e.set(0, CAN_YAW, -tilt, 'YXZ'));
        _o.copy(SPOUT_TIP).applyQuaternion(_qc).add(can.position); _d.copy(SPOUT_DIR).applyQuaternion(_qc).multiplyScalar(EXIT_V);
        const g = 9.8, a = -0.5 * g, b = _d.y, c = _o.y - SOIL, tl = (-b - Math.sqrt(b * b - 4 * a * c)) / (2 * a);
        const head = clamp01((u - 0.318) / 0.004), tail = clamp01((u - 0.346) / 0.004);
        const pos = stream.geometry.attributes.position, nrm = stream.geometry.attributes.normal;
        for (let i = 0; i <= NS; i++) {
          const t = tl * (tail + (head - tail) * i / NS), x = _o.x + _d.x * t, y = _o.y + _d.y * t - 4.9 * t * t, z = _o.z + _d.z * t;
          // tangent and a perpendicular frame
          const vx = _d.x, vy = _d.y - 9.8 * t, vz = _d.z, vl = Math.hypot(vx, vy, vz);
          let px = -vz, pz = vx; const pl = Math.hypot(px, pz) || 1; px /= pl; pz /= pl;   // horizontal perpendicular
          const qx = (vy * pz) / vl, qy = (vz * px - vx * pz) / vl, qz = (-vy * px) / vl;
          const rr = 0.0045 + 0.004 * i / NS;
          for (let j = 0; j < NR; j++) {
            const an = j / NR * Math.PI * 2, c1 = Math.cos(an), s1 = Math.sin(an), k = (i * NR + j) * 3;
            const nx = px * c1 + qx * s1, ny = qy * s1, nz = pz * c1 + qz * s1;
            pos.array[k] = x + nx * rr; pos.array[k + 1] = y + ny * rr; pos.array[k + 2] = z + nz * rr;
            nrm.array[k] = nx; nrm.array[k + 1] = ny; nrm.array[k + 2] = nz;
          }
        }
        pos.needsUpdate = true; nrm.needsUpdate = true; stream.visible = drops.visible = head > tail;
        const sec = u * 120, px = -_d.z, pz = _d.x, pl = Math.hypot(px, pz) || 1;
        for (let i = 0; i < ND; i++) {   // each drop keeps its own small direction, so the spray widens on the way down
          const f = (i / ND + sec / tl * 1.0 + hsh(i) * 0.02) % 1, on = f >= tail && f <= head, t = tl * f, a = hsh(i + 200) * 6.283, w = Math.sqrt(hsh(i + 400)) * 0.036 * (0.12 + 0.88 * f), sx = Math.cos(a) * w * px / pl, sz = Math.cos(a) * w * pz / pl;
          const vy = _d.y - 9.8 * t; _dm.position.set(_o.x + _d.x * t + sx, _o.y + _d.y * t - 4.9 * t * t + Math.sin(a) * w * 0.6 * (1 - f), _o.z + _d.z * t + sz); _dm.scale.set(0.0016, 0.0016, on ? 0.0075 : 1e-6); _w.set(_d.x, vy, _d.z).add(_dm.position); _dm.lookAt(_w); _dm.updateMatrix(); drops.setMatrixAt(i, _dm.matrix);
        }
        for (let i = 0; i < NJ; i++) {
          const q = (sec * 3.1 + hsh(i + 50)) % 1, n = Math.floor(sec * 3.1 + hsh(i + 50)), a = hsh(n * 7 + i) * 6.283, v = 0.12 + 0.12 * hsh(n * 3 + i), up = 0.55 + 0.35 * hsh(n + i * 5), t = q * up / 4.9;
          _dm.position.set(_o.x + _d.x * tl + Math.cos(a) * (0.012 + v * t), SOIL + 0.004 + Math.max(0, up * t - 4.9 * t * t), _o.z + _d.z * tl + Math.sin(a) * (0.012 + v * t)); _dm.rotation.set(0, 0, 0); _dm.scale.setScalar(head >= 1 && tail <= 0 ? 0.0019 : 1e-6); _dm.updateMatrix(); drops.setMatrixAt(ND + i, _dm.matrix);
        }
        drops.instanceMatrix.needsUpdate = true;
        lastGap.land = _w.set(_o.x + _d.x * tl, SOIL, _o.z + _d.z * tl).distanceTo(S);
      }
      return { update, root, dev: () => ({ CAN_REST, root, lastGap, POSE, K, F, RT, S, STAKES, can, packet, rule, pegs, tips, seed, hands, feet, pelvis, head, tipPoint, gripPoint, stats: hk.stats, W }) };
    })();

    /* ---------- Per frame ---------- */
    let fogOn = false, savedFog = null;
    function update(st, dur, cond, t, tl) {
      const on = group.visible;
      if (on !== fogOn && scene.fog) {
        if (on) { savedFog = { c: scene.fog.color.clone(), n: scene.fog.near, f: scene.fog.far }; scene.fog.color.copy(MFOG.color); scene.fog.near = MFOG.near; scene.fog.far = MFOG.far; }
        else if (savedFog) { scene.fog.color.copy(savedFog.c); scene.fog.near = savedFog.n; scene.fog.far = savedFog.f; }
        fogOn = on;
      }
      ACT.update(st, tl, cond);
    }
    return { group, ownPlace: true, backdrop: { map: 'hills', haze: 0.2, hazeColor: [0.80, 0.70, 0.55] }, update, ambience: { water: null }, focus: o => ACT.dev().head.getWorldPosition(o), dev: () => ({ ...ACT.dev(), place, H }) };
  },
};
