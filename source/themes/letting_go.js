// Letting Go theme (SOMA-M-T05A / SOMA-C-T05A intro): an alpine viewpoint of its own, and a hiker who acts out the script.
// Contract with the core page: see themes/README.md.
import * as THREE from '../../vendor/three.module.js';
import { phaseTable } from './timeline.js';
const V3 = THREE.Vector3;
import { P, mixP, kf, walk, legH, footFwd, hipFor, createHiker } from './hiker.js';
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const clamp01 = x => Math.min(1, Math.max(0, x));
const softplus = (u, k) => { const a = u * k; return a > 30 ? u : Math.log1p(Math.exp(a)) / k; };
const sig = u => 1 / (1 + Math.exp(-u));
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
const lerp = (a, b, t) => a + (b - a) * t;
// Merge geometries that share the attributes of the first one (indexed or not) into one indexed geometry.
function mergeAll(list) {
  const names = Object.keys(list[0].attributes); let vc = 0, ic = 0;
  for (const g of list) { vc += g.attributes.position.count; ic += g.index ? g.index.count : g.attributes.position.count; }
  const out = new THREE.BufferGeometry(), idx = new Uint32Array(ic);
  for (const n of names) {
    const sz = list[0].attributes[n].itemSize, arr = new Float32Array(vc * sz); let o = 0;
    for (const g of list) { arr.set(g.attributes[n].array, o); o += g.attributes[n].count * sz; }
    out.setAttribute(n, new THREE.BufferAttribute(arr, sz));
  }
  let vo = 0, io = 0;
  for (const g of list) { const n = g.attributes.position.count; if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo; else for (let i = 0; i < n; i++) idx[io++] = i + vo; vo += n; }
  out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}

// Narration: intro and bridge of each script, from the SOMA library sheet (M)
const LINES = {
  mindfulness: [
    'Welcome to this practice. Today we will explore Letting Go.',
    'We often move through our days carrying a heavy mental load.',
    'It is like hiking up a mountain while wearing a heavy backpack.',
    'This backpack is filled with rocks.',
    'One rock is a worry about the future. Another rock is a regret about the past.',
    'Another rock is the pressure to rush and get things done.',
    'We get so used to the weight that we forget we are carrying it.',
    'We think the heaviness is just part of who we are.',
    'Letting Go is the moment you choose to take the backpack off.',
    'You set it down on the side of the trail.',
    'You do not have to destroy the backpack; you simply choose not to carry it for a few minutes.',
    'When we let go, we stop carrying the burden of "what comes next."',
    'We stop carrying the need to control every outcome.',
    'We allow ourselves to walk light.',
    'We simply set the heavy backpack down by the side of the trail, allowing ourselves to rest exactly as we are.',
    'Now, we will move into a short practice to explore this.',
  ],
  control: [
    'Welcome to this practice. Today we will explore the concept of Orientation.',
    'In our daily lives, we move, listen, or eat without truly thinking about the details.',
    'We assume that the body knows what to do, so we switch off our focus.',
    'This state of drifting is natural, but it can lead to mistakes or a loss of precision.',
    'By ignoring the data around us, we lose the ability to act with total accuracy.',
    'Orientation is the practice of verifying our exact position and course.',
    'It is the opposite of "going with the flow." Think of a pilot flying a plane.',
    'They do not simply let the plane float through the sky. They constantly scan the instruments.',
    'They check the altitude and verify the coordinates.',
    'If the wind blows them off track, they make a specific change to fix it.',
    'They are actively navigating the flight to ensure a successful mission.',
    'When we practice Orientation, we step into the role of the pilot. We stop drifting.',
    'We use the analytical mind to monitor reality. We collect data, verify our status, and fix any errors.',
    'We ensure that our actions are deliberate, efficient, and fully aligned with our goal.',
    'Now, we will move into a short practice to explore this.',
  ],
};

/* ---------- The place: an alpine viewpoint ----------
   The participant sits on a rustic bench on a meadow shoulder (y 0). In front the slope falls away, gently at first,
   then over a brow into a deep valley; three ranges stand beyond it. The trail climbs the slope in front in switchbacks
   (it comes up from behind a crag front-right), passes a painted trail marker about 8.7 m away (the key moment), a flat
   rock at the edge of the drop (where the hiker rests), runs past the left end of the bench and climbs behind right,
   past a signpost that holds the shared wind chimes. */
// Trail control points (x, z). Indices used below: 4 second hairpin (pack hitch), 5 marker (key moment), 6 rest rock.
const TRAIL_PTS = [[27, -34], [18.6, -26.2], [11.2, -21.4], [3.2, -17.6], [9.6, -12.9], [1.5, -8.6], [-4.7, -6.2], [-3.5, -2.6],
  [-2.5, 1.3], [0.3, 3.9], [4.9, 4.7], [9.3, 6.9], [12.6, 11.5], [14.6, 19], [14.2, 30], [17.5, 42]];
const trailCurve = new THREE.CatmullRomCurve3(TRAIL_PTS.map(([x, z]) => new V3(x, 0, z)), false, 'centripetal');
trailCurve.arcLengthDivisions = 4000;
const TRAIL_LEN = trailCurve.getLength();
const TS = trailCurve.getSpacedPoints(Math.ceil(TRAIL_LEN * 4)), TSN = TS.length, TSTEP = TRAIL_LEN / (TSN - 1);
const arcAt = (x, z) => { let best = 0, bd = 1e9; TS.forEach((q, i) => { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; best = i; } }); return best * TSTEP; };
const ARC = { start: arcAt(15.2, -23.9), hitch: arcAt(...[9.6, -12.9]) , key: arcAt(1.5, -8.6), rest: arcAt(-4.7, -6.2) };
const STEP_IN = 0.35;   // the hiker stops this far before the hairpin apex, so he stands on the trail

export default {
  id: 'letting_go',
  label: 'Letting Go / Orientation, T05A (mountain)',
  metaLabel: 'Letting Go / Orientation (T05A intro, traveller, mountain viewpoint)',
  scriptIds: { mindfulness: 'SOMA-M-T05A', control: 'SOMA-C-T05A' },
  condLabels: { mindfulness: 'Mindfulness (Letting Go, M-T05A)', control: 'Control (Orientation, C-T05A)' },
  durationS: 120,
  lines: LINES,
  // what happens when: base seconds (120 s session), each act tied to a line of its own script (see timeline.js)
  acts: {
    mindfulness: [{ id: 'climb', line: 0, from: 2.4, to: 32 }, { id: 'climb2', line: 5, from: 36, to: 51.2 }, { id: 'setdown', line: 8, from: 54, to: 89.4 }, { id: 'onward', line: 13, from: 90, to: 100.6 }],
    control: [{ id: 'climb', line: 0, from: 2.4, to: 32 }, { id: 'climb2', line: 4, from: 36, to: 51.2 }, { id: 'map', line: 7, from: 54, to: 89.4 }, { id: 'onward', line: 12, from: 90, to: 105 }],
  },
  build(ctx) {
    const { stdMat, T, Q, M, scene } = ctx, { mulberry32, fbm, nA, nB, nC, swayHook, KEEP_NORMAL, mergeGeos, canvasToTex } = ctx.helpers;
    const group = new THREE.Group(); scene.add(group);
    const LEAF = Q.leaves || 1, LOW = (Q.leaves || 1) < 0.9, GRASS_N = LOW ? 12000 : 32000;   // ?q=low halves the grass and thins trees, stones and flowers

    /* ---------- Terrain ---------- */
    // Height profile across the slope (z): integrated from grades so the shape is easy to tune.
    const PMIN = -1800, PN = 3601, prof = new Float32Array(PN), i0 = -PMIN;
    const gBehind = z => sig((z - 7.5) * 1.1) * (0.4 + 0.25 * smooth((z - 7) / 90) - 0.52 * smooth((z - 220) / 520));
    // in front: a rocky step below the bench knoll, a steeper climb, then a gentler alp, then the brow into the valley
    const stepG = (d, a, b, h) => { const t = (d - a) / (b - a); return t > 0 && t < 1 ? h * 6 * t * (1 - t) / (b - a) : 0; };
    const gFront = d => stepG(d, 2.1, 4.9, 1.35) + 0.3 * sig((d - 5) * 1.5) * (1 - sig((d - 12.5) * 0.7)) + 0.17 * sig((d - 12.5) * 0.7) + 1.05 * smooth((d - 42) / 75);
    for (let z = 1; z <= 1800; z++) prof[i0 + z] = prof[i0 + z - 1] + gBehind(z - 0.5);
    for (let d = 1; d <= 1800; d++) prof[i0 - d] = prof[i0 - d + 1] - gFront(d - 0.5);
    const profile = z => { const f = Math.min(PN - 1.001, Math.max(0, z - PMIN)), i = Math.floor(f); return prof[i] + (prof[i + 1] - prof[i]) * (f - i); };
    const FLOOR = -330;
    function Hnat(x, z) {
      const r = Math.hypot(x, z);
      let y = profile(z);
      const wM = clamp01((r - 90) / 500);
      if (wM > 0) y += (fbm(nA, x * 0.0035 + 11.3, z * 0.0035 + 5.7, 4096, 4) - 0.5) * 260 * wM;
      const wm = clamp01((r - 5) / 35);
      if (wm > 0) y += (fbm(nB, x * 0.03 + 3.1, z * 0.03 + 8.2, 4096, 3) - 0.5) * 3.2 * wm;
      const wu = clamp01((r - 1.6) / 2.5);
      if (wu > 0 && r < 140) y += (fbm(nC, x * 0.23 + 1.7, z * 0.23 + 9.1, 4096, 2) - 0.5) * 0.4 * wu * (z < -1.2 && r < 8 ? 0.25 : 1);   // keep the knoll edge clean: it must not hide the trail below
      if (y < FLOOR + 60) y = smax(y, FLOOR + (nB(x * 0.01, z * 0.01, 4096) - 0.5) * 24, 30);
      const d = -z; if (d > 480) y = smax(y, FLOOR + Math.min(0.95 * (d - 560), 190), 40);   // the far side, rising under the ranges
      return y;
    }
    // The trail is cut into the slope: level across, following the smoothed natural height along its length.
    const th = new Float32Array(TSN);
    for (let i = 0; i < TSN; i++) th[i] = Hnat(TS[i].x, TS[i].z);
    for (let pass = 0; pass < 3; pass++) { const c = th.slice(); for (let i = 0; i < TSN; i++) { let s = 0, n = 0; for (let k = -6; k <= 6; k++) { const j = i + k; if (j >= 0 && j < TSN) { s += c[j]; n++; } } th[i] = s / n; } }
    const grid = new Map(), gk = (cx, cz) => (cx + 1000) * 4000 + cz + 1000;
    TS.forEach((q, i) => { const k = gk(Math.floor(q.x / 2), Math.floor(q.z / 2)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
    function trailNear(x, z) {
      const cx = Math.floor(x / 2), cz = Math.floor(z / 2); let bd = 1e9, bi = -1;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = grid.get(gk(cx + a, cz + b)); if (L) for (const i of L) { const d = (TS[i].x - x) ** 2 + (TS[i].z - z) ** 2; if (d < bd) { bd = d; bi = i; } } }
      return { d: Math.sqrt(bd), i: bi };
    }
    const trailY = s => { const f = Math.min(TSN - 1.001, Math.max(0, s / TSTEP)), i = Math.floor(f); return th[i] + (th[i + 1] - th[i]) * (f - i) - 0.04; };
    const trailPt = s => trailCurve.getPointAt(Math.min(1, Math.max(0, s / TRAIL_LEN)));
    const headingAt = s => { const t = trailCurve.getTangentAt(Math.min(1, Math.max(0, s / TRAIL_LEN))); return Math.atan2(t.x, t.z); };

    // Staging points derived from the trail
    const DP = trailPt(ARC.key), hD = headingAt(ARC.key);
    const fD = new V3(Math.sin(hD), 0, Math.cos(hD)), lD = new V3(fD.z, 0, -fD.x);   // forward and the hiker's left at the marker
    const RP = trailPt(ARC.rest), hR = headingAt(ARC.rest);
    const REST_YAW = Math.atan2(-0.8, 0.45);   // seated side-on to the bench, looking along the valley to the left
    const fRest = new V3(Math.sin(REST_YAW), 0, Math.cos(REST_YAW));
    const SEAT = RP.clone().addScaledVector(new V3(-0.62, 0, -0.78), 0.55);         // on the rock at the valley edge of the trail
    const PADS = [
      { x: DP.x, z: DP.z, r: 1.0, y: trailY(ARC.key) },
      { x: SEAT.x + fRest.x * 0.3, z: SEAT.z + fRest.z * 0.3, r: 1.1, y: trailY(ARC.rest) },
      { x: 0, z: 0.1, r: 1.3, y: 0 },
    ];
    function H(x, z) {
      let y = Hnat(x, z);
      const n = trailNear(x, z);
      if (n.i >= 0 && n.d < 1.7) { const w = 1 - smooth((n.d - 0.55) / 1.15); y += (th[n.i] - 0.04 - y) * w; }
      for (const p of PADS) { const dd = Math.hypot(x - p.x, z - p.z); if (dd < p.r + 1.3) { const w = 1 - smooth((dd - p.r) / 1.3); y += (p.y - y) * w; } }
      return y;
    }

    /* ---------- Fog for a mountain view (restored when the theme is not shown) ---------- */
    const MFOG = { color: new THREE.Color(0xc3d2de), near: 140, far: 3400 };

    /* ---------- Textures made here ---------- */
    /* ---------- Ground: near disc (fine) and far ring (coarse), stitched ---------- */
    const R_NEAR = 70, AN = LOW ? 192 : 256, AF = AN / 2, R_FAR = 1500;
    const COL = {
      meadow: [0.12, 0.19, 0.055], dry: [0.2, 0.2, 0.08], lush: [0.08, 0.16, 0.045], dirt: [0.2, 0.15, 0.1], rock: [0.2, 0.19, 0.17],
      forest: [0.025, 0.05, 0.022], snow: [0.72, 0.75, 0.8], scree: [0.24, 0.22, 0.2],
    };
    const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const darkSpots = [];   // [x, z, radius, strength]: contact darkening under rocks and trees
    function groundColour(x, y, z, ny, r) {
      const n1 = fbm(nA, x * 0.05 + 3, z * 0.05 + 9, 4096, 3), n2 = fbm(nC, x * 0.13 + 1, z * 0.13 + 4, 4096, 2), n3 = fbm(nB, x * 0.012, z * 0.012, 4096, 3);
      let c = mixc(COL.meadow, COL.dry, smooth((n1 - 0.45) / 0.25) * 0.8);
      c = mixc(c, COL.lush, smooth((n2 - 0.55) / 0.2) * 0.6);
      // rock showing through on steep ground and in patches
      const rocky = Math.max(smooth((0.86 - ny) / 0.18), smooth((n2 - 0.74) / 0.1) * 0.4 * clamp01((r - 4) / 10));
      c = mixc(c, n1 > 0.5 ? COL.rock : COL.scree, rocky);
      if (r > 35) {   // the wider landscape: forest on the lower slopes, rock and snow up high
        const forest = smooth((n3 - 0.5) / 0.12) * smooth((ny - 0.6) / 0.15) * clamp01((140 - y) / 120) * clamp01((y + 320) / 40);
        c = mixc(c, COL.forest, forest * clamp01((r - 35) / 40));
        c = mixc(c, COL.forest, smooth((r - 150) / 130) * smooth((n1 * 0.5 + n3 * 0.5 - 0.36) / 0.07) * 0.97 * clamp01((190 - y) / 40));   // wooded valley with clearings, as in the panorama beyond
        const snow = smooth((y - 230 - 80 * (n3 - 0.5)) / 50) * smooth((ny - 0.55) / 0.2);
        c = mixc(c, COL.snow, snow);
      }
      // warm, sun-dried grass in the near field and a slightly cooler meadow further out (depth by colour, not haze)
      const warm = 0.55 * (1 - smooth((r - 3) / 13)) * smooth((fbm(nB, x * 0.21 + 7, z * 0.21 + 2, 4096, 2) - 0.38) / 0.3);
      c = mixc(c, [0.24, 0.2, 0.075], warm);
      c = mixc(c, [c[0] * 0.82, c[1] * 0.95, c[2] * 1.25], smooth((r - 18) / 50) * 0.6 * (r < 90 ? 1 : 0));
      const tn = trailNear(x, z);
      if (tn.i >= 0 && tn.d < 1.2) c = mixc(c, COL.dirt, (1 - smooth((tn.d - 0.35) / 0.8)) * 0.85);
      // worn, eroded edges: a darker band of trodden soil just outside the gravel
      if (tn.i >= 0 && tn.d > 0.5 && tn.d < 1.0) c = mixc(c, [0.13, 0.1, 0.07], 0.3 * (1 - Math.abs(tn.d - 0.72) / 0.28) * smooth((fbm(nC, x * 0.9, z * 0.9, 4096, 2) - 0.4) / 0.2));
      let ao = 1;
      for (const [sx, sz, sr, s] of darkSpots) { const dd = Math.hypot(x - sx, z - sz); if (dd < sr) ao *= 1 - s * (1 - smooth(dd / sr)); }
      return [c[0] * ao, c[1] * ao, c[2] * ao];
    }
    const nearRadii = [0]; { let r = 0; while (r < R_NEAR) { r += 0.22 + 0.02 * r; nearRadii.push(Math.min(r, R_NEAR)); } }
    const farRadii = [R_NEAR]; { let r = R_NEAR; while (r < R_FAR) { r += 1.5 + 0.035 * r; farRadii.push(Math.min(r, R_FAR)); } }
    function ring(radii, A, stitchOuter) {
      const NR = radii.length, pos = new Float32Array(NR * A * 3), idx = [];
      for (let k = 0; k < NR; k++) for (let j = 0; j < A; j++) {
        const a = j / A * Math.PI * 2, r = radii[k], x = Math.sin(a) * r, z = -Math.cos(a) * r, o = (k * A + j) * 3;
        pos[o] = x; pos[o + 2] = z; pos[o + 1] = H(x, z);
      }
      if (stitchOuter) { const k = NR - 1; for (let j = 1; j < A; j += 2) { const o = (k * A + j) * 3, a = (k * A + j - 1) * 3, b = (k * A + (j + 1) % A) * 3; for (let c = 0; c < 3; c++) pos[o + c] = (pos[a + c] + pos[b + c]) / 2; } }
      for (let k = 0; k < NR - 1; k++) for (let j = 0; j < A; j++) { const a = k * A + j, b = k * A + (j + 1) % A, c = a + A, d = b + A; idx.push(a, b, c, b, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      return g;
    }

    /* ---------- Rocks ---------- */
    const rockList = [];   // { x, z, sx, sy, sz, rot, sink, seed, detail, paint }
    const rockMat = ctx.rockHook(stdMat({ roughness: 0.9, vertexColors: true }));
    function rockGeo(o) {
      const r = mulberry32(o.seed), g = new THREE.IcosahedronGeometry(1, o.detail);
      const cuts = []; for (let k = 0; k < 6; k++) { const n = new V3(r() - 0.5, (r() - 0.3) * 1.2, r() - 0.5).normalize(); cuts.push([n, 0.62 + r() * 0.3]); }
      cuts.push([new V3(0, -1, 0), 0.45]);
      const p = g.attributes.position, v = new V3(), ox = r() * 50, oz = r() * 50;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const nn = (nA(v.x * 1.7 + ox, v.y * 1.7 + oz, 4096) + nB(v.y * 1.7 + oz, v.z * 1.7 + ox, 4096) + nC(v.z * 1.7 + ox, v.x * 1.7, 4096)) / 3;
        v.multiplyScalar(0.82 + 0.4 * nn);
        for (const [n, c] of cuts) { const dd = v.dot(n) - c; if (dd > 0) v.addScaledVector(n, -dd); }
        p.setXYZ(i, v.x, v.y, v.z);
      }
      g.scale(o.sx, o.sy, o.sz); g.rotateY(o.rot);
      const gy = H(o.x, o.z) - o.sink; g.translate(o.x, gy, o.z);
      g.computeVertexNormals();
      const n = g.attributes.normal, uv = g.attributes.uv, col = [], tint = 0.85 + 0.3 * r(), warm = r();
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i);
        uv.setXY(i, (x * 0.8 + z * 0.6) * 0.45, (y + (z * 0.8 - x * 0.6) * 0.3) * 0.45);
        const lich = fbm(nC, x * 2.2 + o.seed, z * 2.2 + y * 2, 4096, 3), moss = smooth((ny - 0.55) / 0.3) * smooth((lich - 0.42) / 0.2);
        const hRel = clamp01((y - gy) / (o.sy * 0.9)), ao = 0.55 + 0.45 * smooth(hRel * 1.6);
        let c = [0.62 * tint + 0.06 * warm, 0.6 * tint + 0.03 * warm, 0.57 * tint];
        if (lich > 0.6) c = mixc(c, [0.75, 0.72, 0.5], (lich - 0.6) * 2.2);
        c = mixc(c, [0.22, 0.3, 0.12], moss * 0.8);
        if (o.paint) {   // red-white-red trail mark on the face towards the trail
          const pn = o.paint, lx = x - o.x, lz = z - o.z, facing = (n.getX(i) * pn.x + n.getZ(i) * pn.z), along = lx * pn.z - lz * pn.x, yy = y - gy;
          if (facing > 0.35 && Math.abs(along) < 0.13 && yy > o.sy * 0.55 && yy < o.sy * 1.15) {
            const band = (yy - o.sy * 0.55) / (o.sy * 0.6); c = band > 0.36 && band < 0.66 ? [1.5, 1.5, 1.45] : [0.85, 0.07, 0.05];
          }
        }
        col.push(c[0] * ao, c[1] * ao, c[2] * ao);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return g;
    }

    /* ---------- Spruces and larches (tiers of drooping branches plus sprig cards; they sway with the breeze) ---------- */
    const trees = ctx.grove();
    function spruce(x, z, hgt, R, seed, kind = 'spruce', cardsOn = true) {   // photographed boughs, see realism/foliage.js
      darkSpots.push([x, z, R * 1.2, 0.35]);
      trees.add(x, H(x, z) - 0.1, z, hgt, R * 1.12, seed, kind, cardsOn && Math.hypot(x, z) < 26 ? 0 : 1);
    }
    function farTree(x, z, s, r) { r(); trees.addFar(x, H(x, z) - 0.2, z, s * 5.4, mulberry32(Math.round(x * 31 + z * 977))); }

    /* ---------- Layout: trees, rocks ---------- */
    const bfly = ctx.bflyCurve.getSpacedPoints(60);
    const nearBfly = (x, z, h) => bfly.some(p => Math.hypot(p.x - x, p.z - z) < 1.6 && p.y - 0.6 < h);
    // The two trees that hold the bird calls: (-7, 3.8, 1) and (8, 3.8, -6) sit inside their crowns.
    spruce(-7.55, 1.55, 9.5, 2.1, 301);
    spruce(8.65, -6.5, 10.5, 2.2, 302);
    const NEAR_TREES = [
      [-11.2, -2.6, 8.5, 1.9, 'spruce'], [-13.6, 4.5, 11, 2.3, 'spruce'], [-10.2, 9.2, 7.5, 1.8, 'larch'], [-16.5, -8.5, 9, 2.0, 'spruce'],
      [-19.5, 1.5, 12, 2.5, 'spruce'], [-22.5, 11, 10, 2.2, 'larch'], [-17, 17, 12, 2.4, 'spruce'], [-6.5, 15.5, 9, 2.0, 'spruce'],
      [1.5, 17.5, 10, 2.2, 'spruce'], [-11, 24, 13, 2.6, 'spruce'], [6.5, 23, 9, 2.0, 'larch'], [20.5, 20, 12, 2.4, 'spruce'],
      [12.4, -2.4, 7.5, 1.7, 'larch'], [16, 3, 11, 2.3, 'spruce'], [19.5, -6.5, 9.5, 2.1, 'spruce'], [21.5, 9, 10.5, 2.3, 'spruce'],
      [-15, -17, 8, 1.8, 'spruce'], [-21, -23, 10, 2.1, 'spruce'], [-26, -12, 11, 2.3, 'spruce'], [24.5, -16, 9, 2.0, 'larch'],
      [-9.5, -27, 9, 2.0, 'spruce'], [-28, 2, 12, 2.5, 'spruce'], [28, -2, 11, 2.3, 'spruce'], [-3, 27, 12, 2.4, 'larch'],
    ];
    NEAR_TREES.forEach((t, i) => spruce(t[0], t[1], t[2], t[3], 400 + i * 7, t[4], LEAF > 0.8 || i % 2 === 0));
    // Uneven groups of young trees on the outer brow, leaving the central trail open.
    for (const [x,z,height,seed] of [[-12,-26,5,721],[-7.6,-28,3.8,722],[-15,-24,6.1,723],
      [16,-26,6.4,724],[18,-24,8.4,725],[14,-27,4.2,726],[20,-26,5,727]]) {
      spruce(x,z,height,height*0.235,seed,seed%3===0?'larch':'spruce',false);
    }
    {   // more trees up the mountainside behind and along the slope, simpler further out
      const r = mulberry32(808); let n = 0;
      for (let k = 0; k < 900 && n < Math.round(42 * LEAF); k++) {
        const x = (r() - 0.5) * 120, z = -40 + r() * 110, rr = Math.hypot(x, z);
        if (rr < 26 || (z < -4 && Math.abs(x - 4) < 24 && z > -36)) continue;
        const dens = fbm(nB, x * 0.04 + 5, z * 0.04 + 2, 4096, 3); if (dens < 0.5) continue;
        const h = 8 + r() * 6; spruce(x, z, h, h * 0.22, 900 + k, r() < 0.2 ? 'larch' : 'spruce', false); n++;
      }
      const rf = mulberry32(909); let m = 0;
      for (let k = 0; k < 9000 && m < Math.round(1100 * LEAF); k++) {
        const a = (rf() - 0.5) * Math.PI * 2, d = 55 + Math.pow(rf(), 1.3) * 520, x = Math.sin(a) * d, z = -Math.cos(a) * d;
        const y = Hnat(x, z); if (y < FLOOR + 15 || y > 170) continue;
        if (Math.abs(a) < 1.35 && d < 78) continue;   // keep the view over the brow open
        const dens = fbm(nB, x * 0.012, z * 0.012, 4096, 3); if (dens < 0.5 + 0.06 * rf()) continue;
        farTree(x, z, 1.6 + rf() * 1.4 + d * 0.004, rf); m++;
      }
      // woods on the slope across the valley, with clearings
      for (let k = 0, w = 0; k < 9000 && w < Math.round(1500 * LEAF); k++) {
        const a = (rf() - 0.5) * 2.9, d = 260 + Math.pow(rf(), 0.7) * 1000, x = Math.sin(a) * d, z = -Math.cos(a) * d;
        if (fbm(nC, x * 0.009 + 3, z * 0.009 + 8, 4096, 3) < 0.44 + 0.1 * rf()) continue;
        farTree(x, z, 2.0 + rf() * 1.2 + d * 0.0016, rf); w++;
      }
    }
    // Rocks: the crag that hides the start of the trail, the marker, the rest rock and boulders around the meadow
    const LAND = DP.clone().addScaledVector(lD, 0.98).addScaledVector(fD, 0.55);        // the bag is set down on the open trail edge, short of this point
    const MARK = DP.clone().addScaledVector(lD, 0.95).addScaledVector(fD, 1.5);         // the painted marker stone stands further along, clear of the landing
    const paintDir = new V3(-MARK.x, 0, -MARK.z).normalize().lerp(fD.clone().negate(), 0.2).normalize();   // towards the viewer and the arriving hiker
    rockList.push({ x: MARK.x, z: MARK.z, sx: 0.42, sy: 0.62, sz: 0.4, rot: 0.4, sink: 0.12, seed: 71, detail: 3, paint: paintDir });
    const ROCK_SEAT = SEAT.clone().addScaledVector(fRest, -0.12);
    rockList.push({ x: ROCK_SEAT.x, z: ROCK_SEAT.z, sx: 0.62, sy: 0.6, sz: 0.5, rot: REST_YAW + 0.2, sink: 0.17, seed: 72, detail: 3 });
    rockList.push({ x: 12.3, z: -18.2, sx: 2.4, sy: 3.3, sz: 2.0, rot: 0.5, sink: 0.4, seed: 73, detail: 3 });
    rockList.push({ x: 10.4, z: -17.0, sx: 1.3, sy: 1.6, sz: 1.2, rot: 1.3, sink: 0.3, seed: 74, detail: 2 });
    rockList.push({ x: 14.0, z: -19.6, sx: 1.5, sy: 1.5, sz: 1.4, rot: 2.1, sink: 0.3, seed: 75, detail: 2 });
    {
      const r = mulberry32(515); let n = 0;
      for (let k = 0; k < 2000 && n < 46; k++) {
        const a = r() * Math.PI * 2, d = 3 + Math.pow(r(), 0.8) * 34, x = Math.sin(a) * d, z = -Math.cos(a) * d;
        const s = 0.25 + Math.pow(r(), 2.2) * 1.4, tn = trailNear(x, z);
        if (tn.d < 1.0 + s) continue;
        if (Math.hypot(x, z) < 2.6 + s || nearBfly(x, z, H(x, z) + s * 1.6)) continue;
        if (Math.hypot(x - SEAT.x, z - SEAT.z) < 2 || Math.hypot(x - MARK.x, z - MARK.z) < 1.5 || Math.hypot(x - 6.5, z - 6.2) < 1.8) continue;
        if (z < -4 && z > -20 && x > -3 && x < 12 && s > 0.5) continue;   // keep the view of the trail open
        rockList.push({ x, z, sx: s * (0.9 + r() * 0.5), sy: s * (0.6 + r() * 0.5), sz: s * (0.8 + r() * 0.5), rot: r() * 6.28, sink: s * 0.25, seed: 600 + k, detail: s > 0.7 ? 2 : 1 }); n++;
      }
    }
    {   // slabs of rock along the step below the bench knoll, so it reads as a rocky ledge
      const r = mulberry32(525);
      for (let k = 0; k < 60 && rockList.length < 400; k++) {
        const x = -14 + k * 0.5 + (r() - 0.5) * 0.4, d = 3.3 + r() * 1.8, z = -d;
        const azr = Math.atan2(x, -z) * 180 / Math.PI;
        if (trailNear(x, z).d < 1.1 || r() < 0.35 || (azr > -55 && azr < 32)) continue;   // never between the bench and the trail below
        const s = 0.35 + r() * 0.55;
        rockList.push({ x, z, sx: s * (1.2 + r() * 0.6), sy: s * (0.45 + r() * 0.3), sz: s * (0.9 + r() * 0.4), rot: (r() - 0.5) * 0.8, sink: s * 0.12, seed: 1500 + k, detail: 2 });
      }
    }
    {   // exposed bedrock on the outside of the switchback bends, where the trail has worn the turf away
      const r = mulberry32(535);
      for (const [i, out] of [[3, -1], [4, 1], [2, 1]]) {
        const [px, pz] = TRAIL_PTS[i], s0 = arcAt(px, pz), t = trailCurve.getTangentAt(Math.min(1, s0 / TRAIL_LEN)), nx = -t.z * out, nz = t.x * out;
        for (let k = 0; k < 3; k++) {
          const off = 1.1 + r() * 0.7, along = (r() - 0.5) * 1.6, x = px + nx * off + t.x * along, z = pz + nz * off + t.z * along;
          if (trailNear(x, z).d < 0.75) continue;
          const sz = 0.35 + r() * 0.35;
          rockList.push({ x, z, sx: sz * (1.4 + r() * 0.5), sy: sz * 0.32, sz: sz * (1 + r() * 0.4), rot: Math.atan2(t.x, t.z) + (r() - 0.5) * 0.6, sink: sz * 0.1, seed: 1700 + i * 10 + k, detail: 2 });
        }
      }
    }
    for (const o of rockList) darkSpots.push([o.x, o.z, Math.max(o.sx, o.sz) * 1.3, 0.35]);

    /* ---------- Build the ground meshes (after the dark spots are known) ---------- */
    const groundMat = ctx.terrainHook(stdMat({ vertexColors: true, roughness: 1 }), { forest: 1 });
    function colourGround(g, withUv) {
      const p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3), uv = withUv ? new Float32Array(p.count * 2) : null;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = groundColour(x, y, z, n.getY(i), Math.hypot(x, z));
        col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
        if (uv) { uv[i * 2] = x / 2.6; uv[i * 2 + 1] = z / 2.6; }
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    {
      const g = ring(nearRadii, AN, true); colourGround(g, true);
      const m = new THREE.Mesh(g, groundMat); m.receiveShadow = true; group.add(m);
      const gf = ring(farRadii, AF, false); colourGround(gf, false);
      const mf = new THREE.Mesh(gf, groundMat); mf.receiveShadow = true; group.add(mf);
    }

    // The ranges beyond the valley and the haze over it are part of the sky (realism/sky.js, backdrop 'alpine').
    let rockMesh = null;   // for seating the traveller on the rest rock
    /* ---------- Merge vegetation and rocks ---------- */
    {
      trees.finish(group);
      const rm = new THREE.Mesh(mergeAll(rockList.map(rockGeo)), rockMat); rm.castShadow = rm.receiveShadow = true; group.add(rm); rockMesh = rm;
    }
    {   // small stones scattered on the meadow and along the trail
      const r = mulberry32(616), n = Math.round(320 * LEAF), g = new THREE.IcosahedronGeometry(1, 0);
      const im = new THREE.InstancedMesh(g, stdMat({ map: ctx.A.rock, roughness: 0.9 }), n), o = new THREE.Object3D(), c = new THREE.Color();
      let k = 0;
      for (let t = 0; t < 5000 && k < n; t++) {
        const a = r() * Math.PI * 2, d = 1.5 + Math.pow(r(), 0.9) * 26, x = Math.sin(a) * d, z = -Math.cos(a) * d, tn = trailNear(x, z);
        const s = 0.04 + Math.pow(r(), 3) * 0.2;
        if (tn.d < 0.35 && r() < 0.7) continue;
        if (tn.d > 1.6 && r() < 0.45) continue;
        o.position.set(x, H(x, z) - s * 0.3, z); o.rotation.set(r() * 3, r() * 3, r() * 3); o.scale.set(s * (1 + r() * 0.6), s * (0.5 + r() * 0.4), s * (1 + r() * 0.5));
        o.updateMatrix(); im.setMatrixAt(k, o.matrix); const v = 1.0 + r() * 0.7; im.setColorAt(k, c.setRGB(v, v * 0.97, v * 0.93)); k++;
      }
      im.count = k; im.castShadow = true; im.receiveShadow = true; group.add(im);
    }

    /* ---------- Alpine grass and flowers near the seat ---------- */
    {
      const off = [], shp = [], tnt = [], r = mulberry32(31); let n = 0;
      // short, sparse grass on the knoll edge in the main view cone, so it never hides the trail below
      const edgeGap = (x, z) => { const d = Math.hypot(x, z), az = Math.atan2(x, -z) * 57.3; return z < -2.1 && d < 6.5 && az > -55 && az < 32 && r() < 0.8; };
      const rockHit = (x, z) => rockList.some(o => Math.hypot(x - o.x, z - o.z) < Math.max(o.sx, o.sz) * 0.8);
      for (let t = 0; t < GRASS_N * 4 && n < GRASS_N; t++) {
        const a = r() * Math.PI * 2, d = 13.5 * Math.pow(r(), 0.72), x = Math.sin(a) * d, z = -Math.cos(a) * d + 0.5;
        const tn = trailNear(x, z); if (tn.d < 0.5 + r() * 0.25) continue;
        if (Math.abs(x) < 1.0 && z > -0.15 && z < 0.4) continue;
        if (rockHit(x, z) || edgeGap(x, z)) continue;
        const patch = fbm(nC, x * 0.15 + 50, z * 0.15 + 50, 64, 2), y = H(x, z);
        off.push(x, y, z); shp.push(0.018 + r() * 0.016, (0.07 + r() * 0.13) * (0.7 + patch * 0.7) * (tn.d < 1.0 ? 0.6 : 1), r() * Math.PI, r() * 6.28);
        const k = 0.75 + r() * 0.45, dry = Math.min(1, smooth((fbm(nA, x * 0.05 + 3, z * 0.05 + 9, 4096, 3) - 0.45) / 0.25) * 0.7 + 0.75 * (1 - smooth((d - 2) / 10)) * smooth((fbm(nB, x * 0.21 + 7, z * 0.21 + 2, 4096, 2) - 0.3) / 0.3));
        tnt.push((0.08 + patch * 0.06 + dry * 0.11) * k, (0.15 + patch * 0.05 + dry * 0.025) * k, (0.03 + 0.015 * r()) * k); n++;
      }
      ctx.tufts(group, { off, shp, tnt }, { every: 2, height: 1.35 });
      // coarser clumps further out, so the meadow does not turn into a smooth lawn beyond the first metres
      const o2 = [], s2 = [], t2 = [], NF = LOW ? 500 : 1500; let m = 0;
      for (let t = 0; t < NF * 6 && m < NF; t++) {
        const a = (r() - 0.5) * 2.7, d = 12 + 42 * Math.pow(r(), 1.25), x = Math.sin(a) * d, z = -Math.cos(a) * d, tn = trailNear(x, z); if (tn.d < 0.9 || rockHit(x, z)) continue;
        const cl = fbm(nB, x * 0.16 + 21, z * 0.16 + 5, 4096, 2); if (cl < 0.47 && r() < 0.8) continue; const y = H(x, z), k = 0.8 + r() * 0.5, dry = smooth((fbm(nA, x * 0.05 + 3, z * 0.05 + 9, 4096, 3) - 0.45) / 0.25) * 0.7, far = d / 30;
        o2.push(x, y, z); s2.push(0.03 + 0.02 * far, (0.1 + r() * 0.12) * (0.9 + 0.5 * far), r() * Math.PI, r() * 6.28); t2.push((0.085 + dry * 0.11) * k, (0.145 + dry * 0.03) * k, 0.035 * k); m++;
      }
      ctx.tufts(group, { off: o2, shp: s2, tnt: t2 }, { every: 1, height: 1.3, width: 0.75 });
      // flowers: gentian blue, yellow, white, pink, violet
      const FC = [0x3f62d8, 0xf0c22a, 0xf4f1ea, 0xd85a9e, 0x8a62d0, 0xf0c22a].map(c => new THREE.Color(c));
      const nf = Math.round(1900 * LEAF), im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.045, 0.045).rotateX(-Math.PI / 2), stdMat({ map: T.flower, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 }), nf);
      const o = new THREE.Object3D(); let k = 0;
      for (let t = 0; t < nf * 6 && k < nf; t++) {
        const a = r() * Math.PI * 2, d = 1.2 + 13 * Math.pow(r(), 0.8), x = Math.sin(a) * d, z = -Math.cos(a) * d;
        if (trailNear(x, z).d < 0.7 || rockHit(x, z) || edgeGap(x, z)) continue;
        const cl = fbm(nB, x * 0.4 + 7, z * 0.4 + 3, 4096, 2); if (cl < 0.5 && r() < 0.8) continue;
        o.position.set(x, H(x, z) + 0.06 + r() * 0.1, z); o.rotation.set((r() - 0.5) * 0.6, r() * 6.28, (r() - 0.5) * 0.6); o.scale.setScalar(0.6 + r() * 0.6);
        o.updateMatrix(); im.setMatrixAt(k, o.matrix); im.setColorAt(k, FC[Math.floor(cl * 13 + r() * 2) % FC.length]); k++;
      }
      im.count = k; im.receiveShadow = true; group.add(im);
    }

    /* ---------- The trail surface ---------- */
    {
      const pos = [], col = [], uv = [], idx = [], xs = [-1, -0.55, 0, 0.55, 1], prof5 = [0, 0.8, 1, 0.8, 0];
      const s0 = arcAt(20.5, -27.6);
      const ids = []; for (let i = Math.floor(s0 / TSTEP); i < TSN; i += 2) ids.push(i);
      ids.forEach((i, row) => {
        const p = TS[i], q = TS[Math.min(TSN - 1, i + 1)], o = TS[Math.max(0, i - 1)];
        const tx = q.x - o.x, tz = q.z - o.z, tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl, d = i * TSTEP;
        const wob = fbm(nB, d * 0.5, 3.3, 4096, 2) - 0.5, half = 0.42 + wob * 0.16, fadeIn = clamp01((d - s0) / 4);
        for (let k = 0; k < 5; k++) {
          const x = p.x + nx * (xs[k] * half + wob * 0.12), z = p.z + nz * (xs[k] * half + wob * 0.12);
          pos.push(x, H(x, z) + 0.025, z); uv.push(xs[k] * half / 1.5, d / 1.5);
          col.push(1, 1, 1, Math.max(0, 0.9 * prof5[k] * fadeIn * (0.75 + 0.5 * (nC(x * 3, z * 3, 4096) - 0.5))));
        }
        if (row < ids.length - 1) for (let k = 0; k < 4; k++) { const a = row * 5 + k, b = a + 5; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, stdMat({ map: T.gravel, color: 0xb49c80, vertexColors: true, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.receiveShadow = true; m.renderOrder = 1; group.add(m);
    }

    /* ---------- The participant's bench, and the signpost that holds the wind chimes ---------- */
    {
      const parts = [], box = (w, h, d, x, y, z, rx = 0, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateY(ry); g.translate(x, y, z); parts.push(g); };
      box(1.9, 0.06, 0.2, 0, 0.45, -0.02); box(1.9, 0.06, 0.2, 0, 0.452, 0.19);               // seat planks
      for (const sx of [-0.72, 0.72]) {
        box(0.1, 0.42, 0.1, sx, 0.21, -0.04); box(0.1, 0.42, 0.1, sx, 0.21, 0.24);            // legs
        box(0.1, 0.07, 0.44, sx, 0.395, 0.1);                                                 // cross piece
        box(0.09, 0.62, 0.09, sx, 0.72, 0.36, -0.16);                                          // back posts
      }
      box(1.9, 0.12, 0.05, 0, 0.74, 0.4, -0.16); box(1.9, 0.12, 0.05, 0, 0.92, 0.43, -0.16); // backrest
      // signpost: post, an arm over the chimes, and a brace
      const CP = ctx.CHIME_POS, px = CP.x + 0.72, pz = CP.z, gy = H(px, pz);
      box(0.13, 2.95, 0.13, px, gy + 1.4, pz);
      box(0.86, 0.07, 0.08, CP.x + 0.36, 2.37, pz);
      const br = new THREE.BoxGeometry(0.05, 0.5, 0.05); br.rotateZ(-0.78); br.translate(px - 0.2, 2.2, pz); parts.push(br);
      box(0.18, 0.06, 0.18, px, gy + 2.9, pz);
      const m = new THREE.Mesh(mergeAll(parts), M.wood); m.castShadow = m.receiveShadow = true; group.add(m);
      darkSpots.push([0, 0.1, 1.4, 0.3], [px, pz, 0.5, 0.4]);
      // yellow trail signs, lettering too small to read from the bench
      const sign = (text, w) => {
        const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
        g.fillStyle = '#e8b520'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#1d1a14'; g.font = 'bold 22px sans-serif'; g.textBaseline = 'middle';
        g.fillText(text, 18, 32); g.strokeStyle = 'rgba(80,60,20,0.35)'; g.lineWidth = 3; g.strokeRect(2, 2, 252, 60);
        const t = canvasToTex(c, true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(w - 0.08, 0); s.lineTo(w, 0.065); s.lineTo(w - 0.08, 0.13); s.lineTo(0, 0.13); s.lineTo(0, 0);
        const sg = new THREE.ShapeGeometry(s), u = sg.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / w, u.getY(i) / 0.13);
        const sm = new THREE.Mesh(sg, stdMat({ map: t, roughness: 0.6, side: THREE.DoubleSide })); sm.castShadow = true; return sm;
      };
      const s1 = sign('Rifugio   1 h 20', 0.62), s2 = sign('Belvedere   0 h 25', 0.62);
      s1.position.set(px - 0.07, gy + 2.05, pz + 0.07); s1.rotation.y = Math.PI * 0.62 + Math.PI; group.add(s1);
      s2.position.set(px - 0.07, gy + 1.85, pz - 0.07); s2.rotation.y = -Math.PI * 0.12 + Math.PI; group.add(s2);
    }

    /* ---------- The traveller ---------- */
    // One hiker follows the same path and timing in both arms. Mindfulness (SOMA-M-T05A): at the trail marker he takes
    // the backpack off, sets it down beside the trail, stretches, walks on light and sits on the rock to rest,
    // looking out over the valley. Control (SOMA-C-T05A, Orientation): he stops at the same moment to check map and
    // compass against the marker, corrects course and sits on the same rock with the pack still on, studying the map.
    // The pose is a pure function of session time, so it never drifts and can be scrubbed.
    const TRAV = (() => {
      const { person, setPack, strapSwing, dayPack, root, pelvis, chest, straps, harness, packAnchor, pack, map, blob, packBlob, applyPose, reach, gripPoint, HAUL, feet, hands, packet, mapEdges } = createHiker(ctx, group, { person: 'traveller' });
      const g0 = (p, k) => p[k] || 0;
      const mir = p => ({ ...p, ty: -g0(p, 'ty'), tz: -g0(p, 'tz'), hy: -g0(p, 'hy'), px: -g0(p, 'px'), py: -g0(p, 'py'), pz: -g0(p, 'pz'), sLx: p.sRx, sRx: p.sLx, sLz: -p.sRz, sRz: -p.sLz, eL: p.eR, eR: p.eL, thL: p.thR, thR: p.thL, kL: p.kR, kR: p.kL, aL: g0(p, 'aR'), aR: g0(p, 'aL'), wL: g0(p, 'wR'), wR: g0(p, 'wL') });
      const HEAVY = P({ tx: 0.42, hx: -0.24, sh: -0.022, sLx: -0.25, sLz: 0.2, sRx: -0.25, sRz: -0.2, eL: -2.3, eR: -2.3, kL: 0.1, kR: 0.1 });   // fists on the shoulder straps
      // Orientation: a light day pack, hands on its straps, an easy upright climb (its script has no burden in it)
      const DAY = P({ ...HEAVY, tx: 0.14, hx: -0.08, sh: 0 }), DAY_SETTLE = P({ ...DAY, tx: 0.1, px: -0.02, pz: -0.02, kL: 0.05, kR: 0.09 });
      const UPR = P({ tx: -0.01, sh: 0.006, sLx: 0.05, sLz: 0.08, sRx: 0.05, sRz: -0.08, eL: -0.18, eR: -0.18, kL: 0.03, kR: 0.03 });
      const UPB = P({ ...UPR, tx: 0.06 });
      const LIGHT = P({ tx: 0.01, sh: 0.004, sLx: 0.05, sLz: 0.08, sRx: 0.05, sRz: -0.08, eL: -0.35, eR: -0.35, kL: 0.05, kR: 0.05 });
      // mindfulness: a careful set-down of a heavy object, on his left (towards the viewer).
      // u = progress through the removal window (54-67.2 s at 120 s). Arms are posed here and then pulled onto the
      // buckles, straps and haul loop by arm IK (see handTargets below); legs are re-solved so the boots stay planted.
      const SETTLE = P({ ...HEAVY, tx: 0.31, hx: -0.02, px: -0.035, pz: -0.04, tz: 0.035, kL: 0.05, kR: 0.13 });   // weight onto the right leg, a settling breath
      const UNBUCKLE = P({ tx: 0.24, sh: -0.02, hx: 0.32, px: -0.025, pz: -0.025, kL: 0.06, kR: 0.11, sLx: -0.5, sRx: -0.5, eL: -1.6, eR: -1.6 });   // head down to the clips
      const BELT = P({ ...UNBUCKLE, tx: 0.3, hx: 0.45 });
      const SHRUG_R = P({ tx: 0.18, ty: 0.24, tz: 0.12, sh: -0.012, hx: 0.08, hy: 0.4, px: -0.03, pz: -0.03, kL: 0.06, kR: 0.12, sRx: 0.3, sRz: -0.3, eR: -0.6, sLx: -0.4, eL: -1.4 });
      const HOLD_SIDE = P({ tx: 0.1, ty: 0.16, tz: -0.17, hx: 0.22, hy: 0.5, px: -0.06, pz: -0.05, kL: 0.2, kR: 0.26, sh: -0.012, sLx: -0.1, sLz: 0.25, eL: -0.3, sRx: 0.05, sRz: -0.18, eR: -0.3 });   // the bag hangs at his left; he leans away from it
      const LOWER = P({ tx: 0.46, ty: 0.3, tz: -0.1, hx: 0.3, hy: 0.42, px: -0.02, pz: -0.02, kL: 1.15, kR: 1.25, sLx: -0.5, sLz: 0.25, eL: -0.4, sRx: -0.45, sRz: -0.12, eR: -1.0 });   // knees and hips brake the descent
      const LOWER_DEEP = P({ ...LOWER, tx: 0.6, ty: 0.36, tz: -0.18, kL: 1.55, kR: 1.62, hx: 0.36 });
      const RISE = P({ tx: 0.22, ty: 0.1, hx: 0.2, hy: 0.3, kL: 0.4, kR: 0.45, sLx: -0.05, sLz: 0.06, eL: -0.35, sRx: 0.0, sRz: -0.06, eR: -0.3 });   // shoulders still low
      const REMOVE = [[0, HEAVY], [0.06, SETTLE], [0.12, UNBUCKLE], [0.2, BELT], [0.26, BELT], [0.34, SHRUG_R], [0.44, P({ ...SHRUG_R, ty: 0.24, hy: 0.55 })],
        [0.54, HOLD_SIDE], [0.66, LOWER], [0.78, LOWER_DEEP], [0.88, LOWER_DEEP], [0.95, RISE], [1, UPB]];
      // after the set-down: the shoulders drop on a long out-breath, then the chest opens and the arms ease back (no
      // overhead stretch, which read as celebration)
      const DROP = P({ tx: 0.1, hx: 0.12, sLx: 0.06, sLz: 0.04, sRx: 0.06, sRz: -0.04, eL: -0.12, eR: -0.12, kL: 0.05, kR: 0.05 });
      const OPEN = P({ tx: -0.1, hx: -0.28, sLx: 0.38, sLz: 0.26, sRx: 0.38, sRz: -0.26, eL: -0.08, eR: -0.08, kL: 0.03, kR: 0.03 });
      const STRETCH = [[0, UPB], [0.22, DROP], [0.42, DROP], [0.66, OPEN], [0.8, OPEN], [1, UPR]];
      const LOOK = [[0, UPR], [0.12, P({ ...UPR, hy: 0.75, hx: 0.35 })], [0.3, P({ ...UPR, hy: 0.75, hx: 0.35 })], [0.5, P({ ...UPR, hx: -0.12 })], [0.75, P({ ...UPR, hy: -0.5, hx: -0.15 })], [1, LIGHT]];
      // control (Orientation): the same stop, settle and timing. He takes the folded map from his right thigh pocket,
      // opens it with both hands on its edges, checks compass, marker and trail, turns the map to fit the ground (the
      // one deliberate correction) and points the new line, then folds it, stows it and goes on with the pack.
      const POCKET = P({ ...DAY, tx: 0.24, ty: -0.16, tz: 0.1, hx: 0.5, hy: -0.35, px: 0.02, pz: 0.02, kL: 0.28, kR: 0.4 });
      const READ = P({ tx: 0.15, hx: 0.55, kL: 0.07, kR: 0.09, px: -0.01 });
      const AT_MARK = P({ ...READ, tx: 0.12, ty: 0.12, hx: 0.3, hy: 0.62 });      // looks from the map to the marker stone
      const AHEAD = P({ ...READ, tx: 0.08, ty: -0.08, hx: -0.04, hy: -0.4 });      // and up the trail
      const TURNED = P({ ...READ, ty: -0.16, hx: 0.5 });
      const POINTING = P({ ...READ, ty: -0.18, hx: 0.08, hy: -0.32 });
      const MAP_OUT = [[0, DAY], [0.06, DAY_SETTLE], [0.12, DAY_SETTLE], [0.2, POCKET], [0.26, POCKET], [0.36, P({ ...READ, hx: 0.42 })], [0.58, READ], [1, READ]];
      const SCAN = [[0, READ], [0.14, READ], [0.24, AT_MARK], [0.34, AT_MARK], [0.43, READ], [0.51, AHEAD], [0.58, AHEAD], [0.66, TURNED], [0.78, TURNED], [0.84, POINTING], [0.92, POINTING], [1, P({ ...READ, ty: -0.1 })]];
      const MAP_AWAY = [[0, P({ ...READ, ty: -0.1 })], [0.3, READ], [0.45, POCKET], [0.62, POCKET], [0.85, DAY_SETTLE], [1, DAY]];
      // seated on the rock: leaning back on the hands, looking out (mindfulness); on the edge with the map (control)
      const SEATED = P({ tx: -0.16, hx: -0.14, sLx: 0.32, sLz: 0.16, sRx: 0.32, sRz: -0.16, eL: -0.08, eR: -0.08, thL: -1.36, thR: -1.24, kL: 1.3, kR: 1.12 });
      const SEATED_EDGE = P({ tx: 0.28, hx: -0.1, sLx: -0.2, sLz: 0.1, sRx: -0.2, sRz: -0.1, eL: -0.5, eR: -0.5, thL: -1.5, thR: -1.5, kL: 1.65, kR: 1.6 });
      const SEATED_MAP = P({ ...SEATED_EDGE, tx: 0.3, hx: 0.3, sLx: -0.75, sLz: 0.3, sRx: -0.75, sRz: -0.3, eL: -1.0, eR: -1.0 });

      // A walk from d0 to d1 that starts and stops without skating: the stride is adjusted so the walk begins and ends
      // at the gait phase where both feet are under the hips (one planted, the other mid-swing), the gait fades in and
      // out while the body stands still there, and the body itself speeds up and slows down over 0.5 s (with the gait
      // weight at 1 the planted foot never slides, whatever the speed). Returns d, the gait weight w, the adjusted
      // stride and dd, the distance to pass to walk().
      const seg = (st, t0, d0, d1, vNat, tEnd, stride0) => {
        const dist = d1 - d0, n = Math.max(1, Math.round(2 * dist / stride0)), stride = 2 * dist / n, A = 0.5;
        const tm0 = t0 + 0.4, v = Math.max(vNat, dist / Math.max(0.5, tEnd - tm0 - 0.4 - A)), Tm = dist / v + A, u = st - tm0;
        let d = d0;
        if (u >= Tm) d = d1; else if (u > 0) d = d0 + Math.min(dist, u < A ? v * u * u / (2 * A) : u > Tm - A ? dist - v * (Tm - u) ** 2 / (2 * A) : v * (u - A / 2));
        const w = smooth((st - t0) / 0.4) * (1 - smooth((st - tm0 - Tm) / 0.4));
        return { d, w, stride, dd: d - d0 + stride * 0.45 };
      };
      const lerpAng = (a, b, s) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * s;
      const D_START = ARC.start, D_HITCH = ARC.hitch - STEP_IN, D_KEY = ARC.key, D_REST = ARC.rest;
      // The pack: held at the left side, then standing on its base, sagging a little
      const toMark = new V3().subVectors(LAND, DP); toMark.y = 0; toMark.normalize();
      const yawIn = Math.atan2(-lD.x, -lD.z);
      const SIDE_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yawIn, 0, 'YXZ'));
      const GROUND_P = LAND.clone().addScaledVector(toMark, -0.5); GROUND_P.y = H(GROUND_P.x, GROUND_P.z) + 0.34;
      const GROUND_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.26, Math.atan2(toMark.x, toMark.z), 0, 'YXZ'));
      const _g = new V3(), _h = new V3(), _hp = new V3(), _p = new V3(), _pa = new V3(), _qa = new THREE.Quaternion(), _qw = new THREE.Quaternion(), _ew = new THREE.Euler(), _n = new V3(), _up = new V3(0, 1, 0);
      const gradeAt = (x, z, h) => { const fx = Math.sin(h), fz = Math.cos(h); return (H(x + fx * 0.35, z + fz * 0.35) - H(x - fx * 0.35, z - fz * 0.35)) / 0.7; };

      // ---- set-down geometry (fixed: the stop point, terrain and marker never move) ----
      // Probe points on the bag's underside (pack space): the sleeping-pad roll, base corners, side pockets, bottle.
      const PROBES = [];
      for (const x of [-0.22, -0.11, 0, 0.11, 0.22]) for (let a = 0; a < 8; a++) PROBES.push(new V3(x, -0.302 - 0.068 * Math.cos(a * Math.PI / 4), -0.005 + 0.068 * Math.sin(a * Math.PI / 4)));
      for (const x of [-0.155, 0.155]) for (const z of [-0.125, 0.125]) PROBES.push(new V3(x, -0.25, z));
      for (const x of [-0.175, 0.175]) for (const z of [-0.07, 0.07]) PROBES.push(new V3(x, -0.185, z));
      PROBES.push(new V3(-0.19, -0.2, 0), new V3(0.135, -0.2, 0.143), new V3(-0.135, -0.2, 0.143));
      const _pr = new V3(), SAG = [1.02, 0.955, 1.03];   // a full, soft bag standing on the ground: a little lower and wider than on the back
      // lowest clearance of the bag above the terrain for a pose (and which probe is lowest)
      const clearance = (pos, q) => {
        let best = 1e9, bi = 0;
        PROBES.forEach((pp, i) => { _pr.copy(pp).applyQuaternion(q).add(pos); const c = _pr.y - H(_pr.x, _pr.z); if (c < best) { best = c; bi = i; } });
        return { c: best, i: bi };
      };
      // final resting pose: standing on its padded roll, lowest probe 4 mm above the ground
      // the bag keeps its back panel towards him (as he carried it) and sits back a little on its load
      const REST_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.07, Math.atan2(toMark.x, toMark.z) + Math.PI, 0, 'YXZ')), REST_P = GROUND_P.clone();
      { const k = clearance(REST_P, REST_Q); REST_P.y -= k.c - 0.004; }
      const CONTACT_L = PROBES[clearance(REST_P, REST_Q).i].clone();                    // the edge that meets the ground first
      const CONTACT_W = CONTACT_L.clone().applyQuaternion(REST_Q).add(REST_P);
      const yawRest = new THREE.Euler().setFromQuaternion(REST_Q, 'YXZ').y;
      const TOUCH_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yawRest, 0, 'YXZ'));   // upright as it lands
      const TOUCH_P = CONTACT_W.clone().sub(CONTACT_L.clone().applyQuaternion(TOUCH_Q));
      { const k = clearance(TOUCH_P, TOUCH_Q); if (k.c < 0.004) TOUCH_P.y += 0.004 - k.c; }
      const loopOf = (pos, q, out) => out.copy(HAUL).applyQuaternion(q).add(pos);
      const TOUCH_LOOP = loopOf(TOUCH_P, TOUCH_Q, new V3());
      // keep the old names for the resting bag (used by the rest of the scene and the dev probe)
      GROUND_P.copy(REST_P); GROUND_Q.copy(REST_Q);
      const _a = new V3(), _b = new V3(), _c = new V3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _ax = new V3(), _m = new V3();
      const LW = (x, y, z, out) => chest.localToWorld(out.set(x, y, z));          // chest space -> world
      const PW = (x, y, z, out) => pelvis.localToWorld(out.set(x, y, z));         // pelvis space -> world
      const RW = (x, y, z, out) => root.localToWorld(out.set(x, y, z));           // body (root) space -> world
      const lerpV = (a, b, t, out) => out.copy(a).lerp(b, clamp01(t));
      const seq = (u, a, b) => smooth((u - a) / (b - a));
      let wornAt = 0;   // remembered worn transform for the roll-off
      const WORN_P = new V3(), WORN_Q = new THREE.Quaternion(), ROLL_P = new V3(), ROLL_Q = new THREE.Quaternion(), PIV = new V3();
      // fists on the shoulder straps while carrying
      const strapHands = w => { if (w <= 0) return; reach('L', LW(0.132, 0.1, 0.192, _a), w); reach('R', LW(-0.132, 0.1, 0.192, _b), w); };
      // plant the boots: re-solve both hips for the knee bend so each ankle stays where it stood; the hips move back
      // by `back` (the caller moves the root forward by the same amount) to keep the weight over the feet
      const FWD0 = footFwd(HEAVY.thL, HEAVY.kL);
      // Height of the rest rock's surface (or the ground) under a point: a downward ray against the merged rocks.
      const _ray = new THREE.Raycaster(), _dn = new V3(0, -1, 0);
      const surfaceAt = (x, z) => {
        _ray.set(_a.set(x, 50, z), _dn); _ray.far = 100; rockMesh.updateMatrixWorld();
        const hit = _ray.intersectObject(rockMesh, false)[0]; return Math.max(hit ? hit.point.y : -1e9, H(x, z));
      };
      // seated: the seat (pelvis origin 0.105 m above the bottom of the trousers) rests on the rock and the knees bend
      // until the boots reach the ground. Fixed place, so computed once.
      const STAND_S = SEAT.clone().addScaledVector(fRest, 0.62), STAND_D = Math.hypot(STAND_S.x - trailPt(D_REST).x, STAND_S.z - trailPt(D_REST).z);
      const SEAT_TOP = (() => { let m = -1e9; for (const [dx, dz] of [[0, 0], [0.08, 0], [-0.08, 0], [0, -0.06], [0, 0.04]]) m = Math.max(m, surfaceAt(SEAT.x + dx, SEAT.z + dz)); return m; })();
      // each boot goes to a point on the ground in front of the rock, F metres ahead of the hip (blended in with w)
      const seatLegs = (o, pelvisY, F, w) => {
        for (const [sd, f, side] of [['L', F[0], 0.1], ['R', F[1], -0.1]]) {
          RW(side, 0, f, _c); const drop = pelvisY - (surfaceAt(_c.x, _c.z) - root.position.y);
          // planar two-bone solve: hip -> ankle (the sole is 0.08 m under the ankle), knee forward
          const A = 0.45, B = 0.385, Da = Math.max(0.05, drop - 0.08), L = Math.min(A + B - 1e-3, Math.hypot(f, Da));
          const k = Math.PI - Math.acos(Math.max(-1, Math.min(1, (A * A + B * B - L * L) / (2 * A * B))));
          const th = -(Math.atan2(f, Da) + Math.acos(Math.max(-1, Math.min(1, (A * A + L * L - B * B) / (2 * A * L)))));
          o['k' + sd] += (k - o['k' + sd]) * w; o['th' + sd] += (th - o['th' + sd]) * w;
        }
        return o;
      };
      const plant = (o, back) => {
        const F = FWD0 + back;
        for (const sd of ['L', 'R']) o['th' + sd] = hipFor(F, o['k' + sd], o['th' + sd]);
        // both boots on the ground: the longer leg bends a little more until the hips sit level on both
        const hL = legH(o.thL, o.kL), hR = legH(o.thR, o.kR), lo = hL > hR ? 'L' : 'R', target = Math.min(hL, hR);
        if (Math.abs(hL - hR) > 1e-4) {
          let a = o['k' + lo], b = a + 1.0, th = o['th' + lo];
          for (let i = 0; i < 18; i++) { const m = (a + b) / 2; th = hipFor(F, m, th); if (legH(th, m) > target) a = m; else b = m; }
          o['k' + lo] = (a + b) / 2; o['th' + lo] = hipFor(F, o['k' + lo], th);
        }
        return o;
      };

      // Map handling for the control arm (u = progress through the phase; 'seat' uses seconds since sitting).
      const _eL = new V3(), _eR = new V3(), _pk = new THREE.Quaternion(), SV = Array.from({ length: 16 }, () => new V3());   // per-frame scratch vectors
      const pocketW = out => feet.R.parent.parent.localToWorld(out.set(-0.105, -0.2, 0.02));   // right thigh cargo pocket
      function controlHands(c) {
        const u = c.u; let open = -1, yaw = 0, pk = 0, wL = 0, wR = 0, ptR = 0;   // pk: packet in the right hand
        const tR = SV[9].set(0, 0, 0), tL = SV[10].set(0, 0, 0);
        const sL = LW(0.132, 0.1, 0.192, SV[11]), sR = LW(-0.132, 0.1, 0.192, SV[12]), pocket = pocketW(SV[13]);
        const front = LW(-0.04, -0.06, 0.3, SV[14]), frontL = LW(0.05, -0.06, 0.3, SV[15]);
        if (c.ph === 'out' || c.ph === 'seat') {
          const q = c.ph === 'out' ? u : 0.08 + 0.5 * clamp01(u / 3.0);   // seated: the same steps in about 3 s
          if (q < 0.2) lerpV(sR, pocket, seq(q, 0.08, 0.2), tR); else if (q < 0.26) tR.copy(pocket); else lerpV(pocket, front, seq(q, 0.26, 0.35), tR);
          lerpV(sL, frontL, seq(q, 0.28, 0.36), tL);
          wR = 1; wL = 1;
          pk = q >= 0.21 && q < 0.36 ? 1 : 0;
          open = q < 0.36 ? -1 : seq(q, 0.36, 0.58);
        } else if (c.ph === 'scan') {
          open = 1; yaw = -0.45 * seq(u, 0.62, 0.78); ptR = seq(u, 0.8, 0.85) * (1 - seq(u, 0.9, 0.96)); wL = wR = 1;
        } else {
          open = u < 0.3 ? 1 - seq(u, 0, 0.3) : -1; yaw = -0.45 * (1 - seq(u, 0, 0.3)); pk = u >= 0.3 && u < 0.6 ? 1 : 0;
          if (u >= 0.3) { lerpV(front, pocket, seq(u, 0.3, 0.45), tR); if (u > 0.6) lerpV(pocket, sR, seq(u, 0.62, 0.85), tR); lerpV(frontL, sL, seq(u, 0.32, 0.5), tL); }
          wL = wR = 1;
        }
        // the map, between the hands in front of the chest; folded it is the accordion, opened the whole sheet
        if (open >= 0) {
          map.visible = true; map.position.set(0, -0.05, 0.36); map.rotation.set(0.1, yaw, 0); map.scale.setScalar(0.4 + 0.6 * open);
          map.updateMatrixWorld(true); mapEdges(_eL, _eR);
          tL.copy(_eL); tR.copy(_eR);
          if (ptR > 0) tR.lerp(LW(-0.3, 0.2, 0.62, _a), ptR);      // points the corrected line
        }
        if (pk) { packet.visible = true; }
        reach('L', tL, wL); reach('R', tR, wR);
        if (pk) { gripPoint('R', packet.position); hands.R.getWorldQuaternion(packet.quaternion); }
      }
      // Breathing: period and depth follow the action, and the phase is integrated so a change of rate never jumps
      // (a pure function of session time, cached per duration and arm). [fraction, period s, depth]
      const BREATH = {
        m: [[0, 2.6, 0.025], [0.19, 2.6, 0.025], [0.21, 2.0, 0.05], [0.3, 2.4, 0.035], [0.43, 2.2, 0.045], [0.46, 2.4, 0.04], [0.56, 3.8, 0.045], [0.6, 5, 0.05], [0.66, 5, 0.022], [0.75, 4, 0.02], [0.82, 5.5, 0.022], [1, 5.5, 0.022]],
        c: [[0, 2.9, 0.022], [0.19, 2.9, 0.022], [0.21, 2.6, 0.03], [0.3, 2.8, 0.025], [0.43, 2.7, 0.028], [0.46, 2.8, 0.028], [0.56, 2.8, 0.03], [0.75, 2.6, 0.025], [0.82, 4.5, 0.018], [1, 4.5, 0.018]],
      };
      const brAt = (K, f, j) => { for (let i = 1; i < K.length; i++) if (f <= K[i][0]) return lerp(K[i - 1][j], K[i][j], smooth((f - K[i - 1][0]) / (K[i][0] - K[i - 1][0]))); return K[K.length - 1][j]; };
      const brCache = new Map(), BR_DT = 0.05;
      function breath(st, tl, Mi) {
        const key = tl.dur + tl.key + (Mi ? 'm' : 'c'), K = BREATH[Mi ? 'm' : 'c'];
        let ph = brCache.get(key); if (!ph) { if (brCache.size > 8) brCache.clear(); brCache.set(key, ph = phaseTable(tl, b => brAt(K, Math.min(1, b / 120), 1), BR_DT)); }
        return brAt(K, Math.min(1, tl.base(st) / 120), 2) * Math.sin(ph(st));
      }
      function update(rt, tl, cond) {   // rt: session time (breath, blinks); st: base time (the choreography)
        const vis = rt != null, dur = 120, st = vis ? tl.base(rt) : null;
        root.visible = pack.visible = blob.visible = vis; packBlob.visible = false;
        if (!vis) return;
        const T_ = f => f * dur, Mi = cond !== 'control', LOAD = Mi ? HEAVY : DAY; setPack(!Mi);
        let ctl = null, sitA = -1, turnWalk = null, d = D_START, heading = 0, pose, seat = 0, packMode = 'worn', packU = 0, mapOpen = -1, hOff = 0, heave = 0, bw = 0.025, bp = 2.6, walking = false, strapW = 0, back = 0;
        const tSit = T_(0.815), sitLen = Math.min(2.6, T_(0.06));
        const u1 = (st - T_(0.45)) / T_(0.11), u2 = (st - T_(0.56)) / T_(0.10), u3 = (st - T_(0.66)) / T_(0.085);
        if (st < T_(0.30)) {           // climb from behind the crag to the second hairpin, then stop to hitch the pack up
          const s1 = seg(st, T_(0.02), D_START, D_HITCH, 0.45, T_(0.235), 0.85);
          d = s1.d; heading = headingAt(d); pose = walk(LOAD, s1.dd, s1.w, s1.stride, 0.3, 0.6, 0); walking = s1.w > 0; strapW = 1;
          const hu = (st - T_(0.24)) / Math.min(3.2, T_(0.06));
          if (hu > 0 && hu < 1) heave = Math.sin(Math.PI * hu) * Math.max(0, Math.sin(hu * Math.PI * 4)) * (Mi ? 1 : 0.35);   // C only settles the straps
          if (s1.w === 0 && st > T_(0.2)) { bw = 0.05; bp = 2.0; }
        } else if (st < T_(0.45)) {    // on up to the trail marker, then stand under the weight
          const s2 = seg(st, T_(0.30), D_HITCH, D_KEY, 0.45, T_(0.425), 0.85);
          d = s2.d; heading = headingAt(d); pose = walk(LOAD, s2.dd, s2.w, s2.stride, 0.3, 0.6, 0); walking = s2.w > 0; strapW = 1;
          if (s2.w === 0) { bw = 0.045; bp = 2.2; }
        } else if (st < T_(0.75)) {    // the action that differs between arms
          d = D_KEY; heading = headingAt(d);
          if (Mi) {
            if (u1 < 1) {
              pose = kf(u1, REMOVE); packMode = 'remove'; packU = u1; bw = 0.03;
              const kn = (pose.kL + pose.kR) / 2; back = 0.12 * smooth((kn - 0.15) / 1.1); plant(pose, back);
              pose.br = (pose.br || 0) + 0.05 * Math.sin(Math.PI * clamp01(u1 / 0.1));   // the settling breath
            }
            else if (u2 < 1) { pose = plant(kf(u2, STRETCH), 0); packMode = 'ground'; bw = 0.05; bp = 5.0; }
            else { pose = plant(kf(u3, LOOK), 0); packMode = 'ground'; bw = 0.022; bp = 5; }
          } else {
            if (u1 < 1) { pose = kf(u1, MAP_OUT); ctl = { ph: 'out', u: u1 }; pose.br = (pose.br || 0) + 0.05 * Math.sin(Math.PI * clamp01(u1 / 0.1)); }
            else if (u2 < 1) { pose = kf(u2, SCAN); ctl = { ph: 'scan', u: u2 }; }
            else { pose = kf(u3, MAP_AWAY); ctl = { ph: 'away', u: u3 }; }
            plant(pose, 0); bw = 0.03;
          }
        } else if (st < tSit) {        // on to the rest rock: light and upright, or still loaded
          const s3 = seg(st, T_(0.75), D_KEY, D_REST, Mi ? 0.95 : 0.6, T_(0.805), Mi ? 1.3 : 0.85);
          d = s3.d; heading = headingAt(d); walking = s3.w > 0;
          if (Mi) { packMode = 'ground'; pose = walk(LIGHT, s3.dd, s3.w, s3.stride, 0.42, 0.7, 0.38); bw = 0.02; bp = 4; }
          else { pose = walk(LOAD, s3.dd, s3.w, s3.stride, 0.3, 0.6, 0); strapW = 1; }
        } else {                       // turn, sit down on the rock and rest (or study the map)
          // two turning steps to stand in front of the rock (where his boots will stay), then he sits back onto it
          const u = (st - tSit) / sitLen, ua = clamp01(u / 0.4); d = D_REST; if (Mi) packMode = 'ground';
          heading = lerpAng(headingAt(D_REST), REST_YAW, smooth(clamp01((ua - 0.15) / 0.7))); sitA = smooth(clamp01((ua - 0.15) / 0.7));
          seat = smooth((u - 0.4) / 0.6);
          turnWalk = walk(Mi ? LIGHT : LOAD, smooth(clamp01((ua - 0.15) / 0.7)) * STAND_D + STAND_D * 0.45, smooth(ua / 0.15) * (1 - smooth((ua - 0.85) / 0.15)), STAND_D, 0.3, 0.6, 0);
          let SEAT_P = SEATED;
          if (!Mi) { const mu = st - T_(0.85); SEAT_P = mixP(SEATED_EDGE, SEATED_MAP, smooth(mu / 2.5)); if (mu > 0) ctl = { ph: 'seat', u: mu }; else strapW = 1; }
          pose = mixP(turnWalk, SEAT_P, seat); bw = Mi ? 0.022 : 0.018; bp = Mi ? 5.5 : 4.5;
        }
        pose = Object.assign({}, pose);
        _p.copy(trailPt(d));
        const grade = seat > 0 ? 0 : gradeAt(_p.x, _p.z, heading);
        if (walking && packMode === 'worn') pose.tx += (Mi ? 0.45 : 0.25) * Math.max(0, grade);   // lean into the climb under the load
        pose.br += breath(rt, tl, Mi);
        if (seat === 0) { const ta = Math.atan(grade); pose.aL = (pose.aL || 0) + ta; pose.aR = (pose.aR || 0) + ta; }   // soles follow the slope
        if (heave) { pose.tx -= 0.12 * heave; pose.kL += 0.25 * heave; pose.kR += 0.25 * heave; pose.sLz += 0.08 * heave; pose.sRz -= 0.08 * heave; }
        person.gaze(rt, 0, -0.08); person.blink(rt);
        { const ff = st / dur; person.face(Mi ? 0.6 * (1 - smooth((ff - 0.5) / 0.05)) + 0.3 * smooth((ff - 0.505) / 0.01) * (1 - smooth((ff - 0.545) / 0.02)) : 0, Mi ? 0.8 * smooth((ff - 0.575) / 0.05) : 0); }   // the load shows in his face until it is down
        if (packMode === 'worn' && strapW > 0) { pose.gL = lerp(0.5, 0.85, strapW); pose.gR = pose.gL; pose.tL = pose.tR = 0.55; }   // fists round the straps
        applyPose(pose);
        if (sitA >= 0) { _p.lerp(STAND_S, sitA); _p.lerp(SEAT, seat); }
        const gY = sitA >= 0 ? lerp(trailY(d), H(_p.x, _p.z), sitA) : trailY(d);
        const hdg = heading + hOff;
        root.position.set(_p.x - Math.sin(hdg) * back, gY, _p.z - Math.cos(hdg) * back); root.rotation.y = hdg;
        // feet on a sloping trail: the pelvis rises until the lower foot (relative to the slope) touches the ground
        // the pelvis rises until the lower boot (measured on the real terrain under each boot) touches the ground
        const fx = Math.sin(hdg), fz = Math.cos(hdg);
        const footY = (th, k, side) => { const f = footFwd(th, k), x = root.position.x + fx * f + fz * 0.095 * side, z = root.position.z + fz * f - fx * 0.095 * side; return H(x, z) - root.position.y + legH(th, k); };
        const standH = Math.max(footY(pose.thL, pose.kL, 1), footY(pose.thR, pose.kR, -1));
        if (seat > 0) {   // sitting: lower onto the rock; the knees take up the difference so the boots stay on the ground
          const seatY = SEAT_TOP + 0.105 - gY, py = lerp(standH, seatY, seat);
          root.updateMatrixWorld(true);
          const F = (STAND_S.x - root.position.x) * Math.sin(hdg) + (STAND_S.z - root.position.z) * Math.cos(hdg);   // boots stay where he stood
          seatLegs(pose, py, [F + 0.03, F - 0.03], 1); applyPose(pose); pelvis.position.y = py;
        } else pelvis.position.y = standH;
        // the load follows the body a little late: it dips and rolls after each step
        const gaitPh = walking && packMode === 'worn' ? d * 2 * Math.PI / 0.425 : 0;
        packAnchor.position.y = 0.29 + 0.03 * heave + (gaitPh ? (Mi ? 0.009 : 0.004) * Math.sin(gaitPh - 0.9) : 0); packAnchor.rotation.z = gaitPh ? (Mi ? 0.022 : 0.01) * Math.sin(gaitPh / 2 - 0.6) : 0;
        pack.scale.set(1, 1, 1);
        const rm = packMode === 'remove';
        // the straps: taut on the shoulders, then loose, swinging out and coming to rest (right first, then left)
        for (const [L, u0] of [['R', 0.31], ['L', 0.47]]) {
          const v = packMode === 'ground' ? 9 : rm ? Math.max(0, packU - u0) / 0.12 : 0, on = smooth(v / 0.5), land = rm ? Math.max(0, packU - 0.78) / 0.12 : 9;
          strapSwing(L, on * (0.05 + 0.3 * Math.exp(-0.9 * v) * Math.sin(2.6 * v + 0.5)) + (land > 0 && land < 8 ? 0.12 * Math.exp(-1.3 * land) * Math.sin(3.4 * land) : 0), on);
        }
        straps.visible = packMode === 'worn' || (rm && packU < 0.47);
        harness.sternum.visible = !rm || packU < 0.13;                  // sternum clip opens
        harness.belt.visible = Mi && (!rm || packU < 0.22);                     // hip buckle opens
        harness.R.visible = !rm || packU < 0.31;                        // right shoulder slips free
        harness.L.visible = !rm || packU < 0.47;                        // left strap rolls off once the hand holds the bag
        map.visible = false; packet.visible = false;
        root.updateMatrixWorld(true);
        packAnchor.getWorldPosition(_pa); packAnchor.getWorldQuaternion(_qa);
        let handL = 0, handR = 0;
        if (!rm) {
          if (packMode === 'worn') { pack.position.copy(_pa); pack.quaternion.copy(_qa); }
          else { pack.scale.set(...SAG); pack.quaternion.copy(REST_Q); pack.position.copy(CONTACT_W).sub(_m.copy(CONTACT_L).multiply(pack.scale).applyQuaternion(REST_Q)); }
          if (ctl) controlHands(ctl); else strapHands(strapW);
          if (seat > 0 && Mi) {   // leaning back on both hands, palms on the rock behind the hips
            for (const [sd, x] of [['L', 0.25], ['R', -0.25]]) { RW(x, 0, -0.17, _c); _c.y = surfaceAt(_c.x, _c.z) + 0.035; reach(sd, _c, seat, [0.8, 0.2, -1]); }
          }
        } else {
          const u = packU;
          // --- the bag ---
          if (u < 0.28) { pack.position.copy(_pa); pack.quaternion.copy(_qa); }
          else if (u < 0.44) {                 // right shoulder free: the bag swings on the left strap and turns a little
            const r = seq(u, 0.28, 0.38);
            LW(0.105, 0.29, -0.03, PIV);       // top of the left strap, the pivot
            _q1.setFromAxisAngle(_ax.set(0, 0, 1).transformDirection(chest.matrixWorld), 0.42 * r);
            _q2.setFromAxisAngle(_ax.set(0, 1, 0).transformDirection(chest.matrixWorld), 0.32 * r); _q1.premultiply(_q2);
            pack.quaternion.copy(_q1).multiply(_qa); pack.position.copy(_pa).sub(PIV).applyQuaternion(_q1).add(PIV);
          } else {
            // the rolled pose at u = 0.44 is the start of the hand-carried part; recompute it from the body (pose is a pure function of time)
            LW(0.105, 0.29, -0.03, PIV);
            _q1.setFromAxisAngle(_ax.set(0, 0, 1).transformDirection(chest.matrixWorld), 0.42);
            _q2.setFromAxisAngle(_ax.set(0, 1, 0).transformDirection(chest.matrixWorld), 0.32); _q1.premultiply(_q2);
            ROLL_Q.copy(_q1).multiply(_qa); ROLL_P.copy(_pa).sub(PIV).applyQuaternion(_q1).add(PIV);
            const L0 = loopOf(ROLL_P, ROLL_Q, _a), L1 = RW(0.33, 0.9, 0.06, _b);
            if (u < 0.54) {                    // left strap off: the hand takes the weight and the bag swings round to the left side
              const s2 = seq(u, 0.44, 0.54); pack.quaternion.copy(ROLL_Q).slerp(SIDE_Q, s2); lerpV(L0, L1, s2, _c);
            } else if (u < 0.78) {             // lowered by bending the knees; the bottom trails the hand a little
              const s3 = (u - 0.54) / 0.24, e = smooth(s3);
              lerpV(L1, TOUCH_LOOP, e, _c); pack.quaternion.copy(SIDE_Q).slerp(TOUCH_Q, smooth(s3 / 0.8));
              _m.subVectors(TOUCH_LOOP, L1); _m.y = 0; _m.normalize(); _ax.set(0, 1, 0).cross(_m).normalize();
              pack.quaternion.premultiply(_q2.setFromAxisAngle(_ax, 0.105 * Math.pow(Math.sin(Math.PI * s3), 2) * Math.cos(Math.PI * s3) * 2.1));
            } else _c.copy(TOUCH_LOOP);
            if (u < 0.78) {
              pack.position.copy(_c).sub(_m.copy(HAUL).applyQuaternion(pack.quaternion));
              const k = clearance(pack.position, pack.quaternion); if (k.c < 0.004) pack.position.y += 0.004 - k.c;   // never into the ground
            } else {                           // one edge has met the ground: pivot onto it and settle
              const s4 = seq(u, 0.78, 0.87);
              pack.quaternion.copy(TOUCH_Q).slerp(REST_Q, s4);
              const w = clamp01((u - 0.86) / 0.1);   // a small damped settle about the contact edge
              if (w > 0 && w < 1) { _ax.set(1, 0, 0).applyQuaternion(REST_Q); pack.quaternion.premultiply(_q2.setFromAxisAngle(_ax, 0.018 * Math.sin(w * Math.PI * 2.2) * Math.exp(-3.5 * w) * (1 - w))); }
              { const q = clamp01((u - 0.775) / 0.13), sq = Math.sin(Math.PI * Math.sqrt(q)) * (1 - q); const r = smooth((q - 0.1) / 0.9); pack.scale.set(1 + 0.03 * sq + (SAG[0] - 1) * r, 1 - 0.075 * sq + (SAG[1] - 1) * r, 1 + 0.045 * sq + (SAG[2] - 1) * r); }   // a full bag gives when the ground takes it
              pack.position.copy(CONTACT_W).sub(_m.copy(CONTACT_L).multiply(pack.scale).applyQuaternion(pack.quaternion));
            }
          }
          // --- the hands (targets in world space) ---
          const tStrapL = LW(0.132, 0.1, 0.192, SV[0]), tStrapR = LW(-0.132, 0.1, 0.192, SV[1]);
          const tSternL = LW(0.04, 0.12, 0.205, SV[2]), tSternR = LW(-0.04, 0.12, 0.205, SV[3]);
          const tBeltL = PW(0.04, 0.07, 0.175, SV[4]), tBeltR = PW(-0.04, 0.07, 0.175, SV[5]);
          const loopW = loopOf(pack.position, pack.quaternion, SV[6]);
          const tL = SV[7].set(0, 0, 0), tR = SV[8].set(0, 0, 0);
          // left: strap -> sternum clip -> hip buckle -> back to its strap -> haul loop (held until the bag is supported)
          if (u < 0.14) lerpV(tStrapL, tSternL, seq(u, 0.06, 0.12), tL);
          else if (u < 0.24) lerpV(tSternL, tBeltL, seq(u, 0.14, 0.2), tL);
          else if (u < 0.33) lerpV(tBeltL, tStrapL, seq(u, 0.24, 0.3), tL);
          else lerpV(tStrapL, loopW, seq(u, 0.33, 0.43), tL);
          handL = u < 0.88 ? 1 : 1 - seq(u, 0.88, 0.95);
          // right: strap -> sternum -> buckle -> hooks the right strap and pushes it back off the shoulder, then lets go
          if (u < 0.14) lerpV(tStrapR, tSternR, seq(u, 0.06, 0.12), tR);
          else if (u < 0.24) lerpV(tSternR, tBeltR, seq(u, 0.14, 0.2), tR);
          else if (u < 0.28) lerpV(tBeltR, LW(-0.11, 0.21, 0.165, _a), seq(u, 0.24, 0.28), tR);
          else { lerpV(LW(-0.11, 0.21, 0.165, _a), LW(-0.27, 0.13, 0.03, _b), seq(u, 0.28, 0.335), tR); if (u > 0.335) tR.lerp(RW(-0.27, 0.86, 0.06, _a), seq(u, 0.335, 0.43)); }   // out of the strap and down to his side
          handR = u < 0.46 ? 1 : 1 - seq(u, 0.46, 0.54);
          // ...and braces on the right thigh, just above the knee, while he crouches
          const brace = seq(u, 0.56, 0.68) * (1 - seq(u, 0.88, 0.96));
          if (brace > 0) { feet.R.parent.localToWorld(_c.set(0.01, 0.07, 0.075)); tR.copy(_c); handR = brace; }
          reach('L', tL, handL); reach('R', tR, handR);
          // contact shadow of the bag: fades in and tightens as it comes down
          if (u >= 0.44) {
            const h = Math.max(0, clearance(pack.position, pack.quaternion).c), k = 1 - smooth(h / 0.55);
            packBlob.visible = k > 0.01; packBlob.material.opacity = 0.55 * k;
            packBlob.position.set(pack.position.x, H(pack.position.x, pack.position.z) + 0.03, pack.position.z); packBlob.scale.set(0.5 + 0.45 * k, 1, 0.42 + 0.3 * k);
          }
        }
        if (!rm && packMode === 'ground') { packBlob.visible = true; packBlob.material.opacity = 0.55; packBlob.position.set(REST_P.x, H(REST_P.x, REST_P.z) + 0.03, REST_P.z); packBlob.scale.set(0.95, 1, 0.72); }
        // Sit flush with sloped terrain, even while the shadow follows the moving pack.
        if (packBlob.visible) {
          const {x,z}=packBlob.position, d=0.16;
          _n.set(H(x-d,z)-H(x+d,z),2*d,H(x,z-d)-H(x,z+d)).normalize();
          packBlob.quaternion.setFromUnitVectors(_up,_n);
        }
        blob.position.set(root.position.x, root.position.y + 0.03, root.position.z); blob.scale.setScalar(seat > 0 ? 0.9 : 0.8);
        _n.set(H(root.position.x - 0.3, root.position.z) - H(root.position.x + 0.3, root.position.z), 0.6, H(root.position.x, root.position.z - 0.3) - H(root.position.x, root.position.z + 0.3)).normalize();
        blob.quaternion.setFromUnitVectors(_up, _n);
        lastHands.handL = handL; lastHands.handR = handR;
      }
      const lastHands = { handL: 0, handR: 0 };
      return { update, root, pack, dev: () => ({ chest, lightPack: () => dayPack.visible, DP, hD, MARK, GROUND_P, GROUND_Q, lD, fD, H, trailY, ARC, root, pack, packBlob, gripPoint, HAUL, clearance, lastHands, feet, hands }) };
    })();

    /* ---------- Per-frame: fog for the mountain air while this place is shown ---------- */
    let fogOn = false, savedFog = null;
    function update(st, dur, cond, t, tl) {
      const on = group.visible;
      if (on !== fogOn && scene.fog) {
        if (on) { savedFog = { c: scene.fog.color.clone(), n: scene.fog.near, f: scene.fog.far }; scene.fog.color.copy(MFOG.color); scene.fog.near = MFOG.near; scene.fog.far = MFOG.far; }
        else if (savedFog) { scene.fog.color.copy(savedFog.c); scene.fog.near = savedFog.n; scene.fog.far = savedFog.f; }
        fogOn = on;
      }
      TRAV.update(st, tl, cond);
    }

    return { group, ownPlace: true, backdrop: 'alpine', update, ambience: { water: null }, focus: o => TRAV.dev().root.localToWorld(o.set(0, 1.4, 0)), dev: TRAV.dev };   // dev: diagnostics only (not used by the page)
  },
};
