// The planning board of three control practices whose scripts work on something in the mind: B (the day as a ruler with hourly slots),
// F (the week as seven columns) and I (things put into groups). It stands in the shared living room, in the control condition only.
//
// The board shows structure, never content: hours without numbers, columns without tasks, empty cards. The words on it are taken from the
// script ("Morning", "Priority 1", "a pot, a spoon, a plate"), so nothing on it answers for the participant. Each picture comes with the line
// that speaks of it and fades in over one second. No picture changes while a bird calls, the butterfly passes or the chimes sound.
// Function of session time: starts of the lines come from the plan, or from the cue sheet of a recording.
import * as THREE from '../../vendor/three.module.js';
import { mergeAll, paint } from './patience_seed_place.js';
const W = 1280, H = 640, INK = '#24323c', SOFT = '#8b9aa3', LINE = '#8fa0a8', BG = '#f7f5ee', C3 = ['#d9a93a', '#5b9c8c', '#6379b3'], P3 = ['#f5dc9a', '#acd6cb', '#b7c4e6'];
const FADE = 1, STEPS = 12;
export const BOARD = { x: 0, y: 1.2, z: -1.5, w: 1.36, h: 0.68 };

/* ---------- drawing helpers: all in board pixels ---------- */
const T = (g, s, x, y, size = 40, { c = INK, a = 'center', b = 600 } = {}) => { g.fillStyle = c; g.font = `${b} ${size}px "Helvetica Neue", Arial, "Liberation Sans", sans-serif`; g.textAlign = a; g.textBaseline = 'middle'; g.fillText(s, x, y); };
const fit = (g, s, x, y, w, size) => { const L = s.length > 9 && s.includes(' ') ? [s.slice(0, s.lastIndexOf(' ')), s.slice(s.lastIndexOf(' ') + 1)] : [s]; let z = size; g.font = `600 ${z}px "Helvetica Neue", Arial, "Liberation Sans", sans-serif`; const m = Math.max(...L.map(l => g.measureText(l).width)); if (m > w) z = Math.floor(z * w / m); L.forEach((l, i) => T(g, l, x, y + (i - (L.length - 1) / 2) * z * 1.15, z)); };
const label = (g, s, x, y, size, o = {}) => { g.font = `600 ${size}px Arial, sans-serif`; const w = g.measureText(s).width + 50; box(g, x - w / 2, y - size * 0.75, w, size * 1.5, { fill: '#ffffff', line: null }); T(g, s, x, y, size, o); };
const box = (g, x, y, w, h, { fill = null, line = INK, lw = 4, dash = null, r = 14 } = {}) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); } };
const path = (g, P, { c = INK, lw = 6, dash = null } = {}) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.strokeStyle = c; g.lineWidth = lw; g.lineJoin = g.lineCap = 'round'; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
const dot = (g, x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); };
const span = (g, x0, x1, y, s) => { path(g, [[x0, y - 14], [x0, y + 14]]); path(g, [[x1, y - 14], [x1, y + 14]]); path(g, [[x0, y], [x1, y]], { lw: 4 }); if (s) T(g, s, (x0 + x1) / 2, y + 44, 38); };

/* ---------- B: the day as a ruler ---------- */
const RX = 110, RW = 1060, RY = 330, HOURS = 12, hx = h => RX + RW * h / HOURS;
const ruler = (g, y = RY) => { path(g, [[RX, y], [RX + RW, y]], { lw: 8 }); for (let i = 0; i <= HOURS; i++) path(g, [[hx(i), y - (i % 4 ? 20 : 34)], [hx(i), y]], { lw: i % 4 ? 4 : 7 }); };
const block = (g, a, b, s, k, o = {}) => { box(g, hx(a) + 4, 150, hx(b) - hx(a) - 8, 120, { fill: P3[k], line: C3[k], ...o }); if (s) T(g, s, hx((a + b) / 2), 210, o.size || 42); };
const DAY = [[0, 4, 'Morning'], [4, 8, 'Mid-day'], [8, 12, 'Evening']], day = g => { DAY.forEach(([a, b, s], k) => block(g, a, b, s, k)); ruler(g); };
const ends = (g, A = 190, B = 1090) => { dot(g, A, 320, 34, C3[0]); T(g, 'A', A, 322, 42); dot(g, B, 320, 34, C3[1]); T(g, 'B', B, 322, 42); }, TURN = [[190, 320], [440, 320], [440, 170], [760, 170], [760, 450], [1000, 450], [1000, 320], [1090, 320]];
const slots = (g, W4) => W4.forEach((s, i) => { const x = 95 + i * 280; box(g, x, 230, 250, 180, { fill: s ? P3[0] : null, line: s ? C3[0] : LINE, dash: s ? null : [14, 12] }); if (s) fit(g, s, x + 125, 320, 220, 42); });
const two = (g, a1, b0, o = {}) => { block(g, 1.5, a1, 'Event 1', 0); block(g, b0, b0 + 4, 'Event 2', 1, o); ruler(g); };
const hours = (g, n) => { ['Hour 1', 'Hour 2', 'Hour 3'].forEach((s, k) => block(g, 1.5 + 3 * k, 4.5 + 3 * k, s, k, k < n ? {} : { fill: null, line: LINE, dash: [14, 12] })); ruler(g); };
const PB = [[0, () => {}], [13, g => path(g, [[RX, RY], [RX + RW, RY]], { lw: 8 })], [14, g => ruler(g)], [16, day],
  [17, g => { day(g); for (const h of [4, 8]) { path(g, [[hx(h), 110], [hx(h), 400]], { lw: 5, dash: [16, 12] }); T(g, '?', hx(h), 440, 56); } }], [19, day],
  [21, g => ends(g)], [23, g => { path(g, TURN, { c: SOFT, dash: [4, 18], lw: 10 }); ends(g); }], [24, g => { path(g, [TURN[0], TURN[7]], { c: SOFT, dash: [4, 18], lw: 10 }); path(g, TURN, { c: SOFT, dash: [4, 18], lw: 10 }); ends(g); }],
  [26, g => { box(g, 90, 200, 300, 240, { line: C3[0] }); T(g, 'bedroom', 240, 480, 40); box(g, 890, 200, 300, 240, { line: C3[1] }); T(g, 'kitchen', 1040, 480, 40); path(g, [[270, 320], [1000, 320]], { c: SOFT, dash: [4, 18], lw: 10 }); }],
  [28, g => { path(g, TURN, { c: SOFT, dash: [4, 18], lw: 10 }); ends(g); T(g, '1  here', 190, 400, 38); T(g, '2  path', 600, 120, 38); T(g, '3  there', 1090, 400, 38); }],
  [31, g => slots(g, ['', '', '', ''])], [33, g => slots(g, ['keys', 'bag', 'shoes', 'water bottle'])],
  [35, g => two(g, 5, 7)], [36, g => { two(g, 5, 7); span(g, hx(5), hx(7), 400, '? min'); }], [39, g => { two(g, 5, 7); block(g, 5, 7, '?', 2, { dash: [14, 12], fill: null }); }], [41, g => { two(g, 5, 7); block(g, 5, 7, 'A', 2); T(g, 'Transition A', hx(6), 400, 40); }],
  [42, g => { block(g, 1.5, 6.2, '', 0); block(g, 5, 9, '', 1); ruler(g); T(g, 'Event 1', hx(3.25), 210, 42); T(g, 'Event 2', hx(7.6), 210, 42); box(g, hx(5) + 4, 150, hx(6.2) - hx(5) - 8, 120, { fill: '#e6b8a8', line: '#b9583e' }); }], [43, g => two(g, 5, 6.2)], [44, day],
  [47, g => { ruler(g); block(g, 5, 7, '', 2); T(g, 'Time Block', hx(6), 110, 40); T(g, 'start', hx(5), 390, 36); T(g, 'end', hx(7), 390, 36); }], [48, g => { ruler(g); block(g, 5, 7, '', 2); block(g, 7, 9, '', 1, { fill: null, dash: [14, 12] }); }],
  [51, g => hours(g, 1), 0], [51, g => hours(g, 2), 0.36], [51, g => hours(g, 3), 0.7], [53, g => { ['X', 'Y', 'Z'].forEach((s, k) => { block(g, 1.5 + 3 * k, 4.5 + 3 * k, s, k); }); ruler(g); }],
  [56, g => { path(g, [TURN[0], TURN[7]], { c: SOFT, dash: [4, 18], lw: 10 }); ends(g); span(g, 230, 1050, 430, 'time allowed ?'); }], [58, g => two(g, 5, 6)], [59, g => two(g, 5, 7.5)], [61, day], [63, () => {}]];

/* ---------- F: the week as seven columns ---------- */
const DN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], CX = 90, CW = 157, cx = i => CX + CW * i, on5 = i => i < 5;
const week = (g, { names = true, hi = () => false, fill = P3[0], y0 = 150, y1 = 560, nums = false } = {}) => { for (let i = 0; i < 7; i++) { box(g, cx(i) + 5, y0, CW - 10, y1 - y0, { fill: hi(i) ? fill : '#ffffff', line: hi(i) ? INK : LINE, r: 8 }); if (names) T(g, nums ? String(i + 1) : DN[i], cx(i) + CW / 2, 105, 42); } };
const band = (g, y, h, days, fill, line) => { for (const i of days) box(g, cx(i) + 13, y, CW - 26, h, { fill, line, r: 6 }); };
const key = (g, L) => L.forEach(([s, f], i) => { const x = 130 + i * 385; box(g, x, 582, 34, 34, { fill: f, lw: 3, r: 6 }); T(g, s, x + 50, 600, 36, { a: 'left' }); });
const one = (g, k) => { T(g, 'Tomorrow', 640, 80, 46); ['Morning', 'Daytime', 'Evening'].forEach((s, i) => { box(g, 100 + i * 365, 150, 350, 330, { fill: i === k ? P3[i] : '#ffffff', line: i === k ? INK : LINE, r: 8 }); T(g, s, 275 + i * 365, 530, 40, { c: i === k ? INK : SOFT }); }); };
const rows = (g, L, n = L.length, tail = '') => L.forEach((s, i) => { const y = 120 + i * 150; box(g, 120, y, 1040, 120, { fill: i < n ? P3[i % 3] : '#ffffff', line: i < n ? C3[i % 3] : LINE, dash: i < n ? null : [14, 12] }); if (i < n) { T(g, s, 160, y + 62, 44, { a: 'left' }); if (tail) T(g, tail, 1100, y + 62, 50); } });
const gaps = (g, L) => { T(g, 'Daytime', 640, 90, 44); [[110, 250], [500, 210], [850, 320]].forEach(([x, w]) => box(g, x, 210, w, 150, { fill: P3[1], line: C3[1] })); [[360, 140], [710, 140]].forEach(([x, w]) => { box(g, x + 6, 210, w - 12, 150, { line: '#b9583e', dash: [12, 10] }); T(g, '?', x + w / 2, 286, 56); }); L.forEach((s, i) => T(g, s, 250 + i * 390, 470, 42)); };
const PF = [[0, () => {}], [4, g => week(g, { names: false })], [6, g => week(g)], [12, g => week(g, { nums: true })], [13, g => week(g, { hi: on5 })], [14, g => week(g, { hi: () => true })], [16, g => { week(g, { y1: 540 }); key(g, [['Structured', C3[0]], ['Semi-Structured', C3[1]], ['Open', '#ffffff']]); }],
  [18, g => one(g, 0)], [19, g => { one(g, 0); path(g, [[125, 215], [425, 215]], { lw: 7 }); T(g, 'wake time ?', 275, 260, 38); }], [22, g => { one(g, 0); ['getting ready', 'eating', 'prep work'].forEach((s, i) => { box(g, 118, 165 + i * 103, 314, 94, { fill: '#ffffff', line: C3[0], r: 8 }); T(g, s, 275, 213 + i * 103, 40); }); }], [23, g => { T(g, 'Tomorrow', 640, 80, 46); box(g, 100, 150, 350, 330, { fill: P3[0], line: INK, r: 8 }); T(g, 'Morning', 275, 530, 40); ['getting ready', 'eating', 'prep work'].forEach((s, i) => { box(g, 118, 165 + i * 103, 314, 94, { fill: '#ffffff', line: C3[0], r: 8 }); T(g, s, 275, 213 + i * 103, 40); }); T(g, '=  ? minutes', 720, 316, 60); }], [26, g => { week(g); band(g, 165, 90, [0, 1, 2, 3, 4, 5, 6], '#ffffff', C3[0]); }],
  [28, g => one(g, 1)], [31, g => rows(g, ['Priority 1', 'Priority 2', 'Priority 3'], 1)], [33, g => rows(g, ['Priority 1', 'Priority 2', 'Priority 3'], 2)], [35, g => rows(g, ['Priority 1', 'Priority 2', 'Priority 3'])], [36, g => rows(g, ['Priority 1', 'Priority 2', 'Priority 3'], 3, '?')],
  [39, g => [['short', 200], ['medium', 480], ['long', 860]].forEach(([s, w], i) => { box(g, 330, 130 + i * 150, w, 100, { fill: P3[i], line: C3[i] }); T(g, s, 290, 182 + i * 150, 44, { a: 'right' }); })], [40, g => gaps(g, [])], [44, g => gaps(g, ['Break', 'Buffer', 'Dead Time'])],
  [47, g => one(g, 2)], [49, g => ['travel time', 'cooking', 'exercise', 'family time'].forEach((s, i) => { box(g, 95 + i * 280, 230, 250, 180, { fill: P3[2], line: C3[2] }); T(g, s, 220 + i * 280, 320, 40); })], [52, g => { week(g); band(g, 420, 125, [0, 1], P3[2], INK); }], [56, g => { week(g, { y1: 540 }); band(g, 400, 125, [0, 1], '#ffffff', INK); key(g, [['fixed', C3[0]], ['flexible', C3[1]]]); }],
  [58, g => week(g)], [59, g => { for (let i = 0; i < 7; i++) { box(g, cx(i) + 5, 150, CW - 10, 410, { fill: P3[on5(i) ? 0 : 1], line: C3[on5(i) ? 0 : 1], r: 8 }); T(g, DN[i], cx(i) + CW / 2, 105, 42); } }], [60, g => { week(g); for (let i = 0; i < 7; i++) path(g, [[cx(i) + 24, 230], [cx(i) + CW - 24, 230]], { c: C3[on5(i) ? 0 : 1], lw: 9 }); label(g, 'wake time', 640, 320, 44); }], [62, g => { week(g); path(g, [[cx(0) + 20, 340], [cx(6) + CW - 20, 340]], { c: C3[2], lw: 26 }); }], [64, g => { week(g); path(g, [[cx(0) + 20, 340], [cx(6) + CW - 20, 340]], { c: C3[2], lw: 26 }); label(g, '? hours', 640, 440, 60); }],
  [66, g => { week(g); T(g, 'most densely packed ?', 640, 600, 42); }], [67, g => { week(g); T(g, 'most flexibility ?', 640, 600, 42); }], [68, g => { week(g); for (const o of [0, 46]) box(g, cx(3) + 18 + o, 280 + o, CW - 70, 100, { fill: 'rgba(230,184,168,0.75)', line: '#b9583e', r: 6 }); }],
  [69, g => { box(g, 110, 250, 1060, 140, { fill: '#ffffff' }); path(g, [[640, 220], [640, 420]], { dash: [16, 12] }); T(g, 'committed  ? %', 375, 322, 46); T(g, 'open  ? %', 905, 322, 46); }], [73, g => week(g)], [75, () => {}]];

/* ---------- I: things in groups ---------- */
const cards = (g, L, y = 90) => { const n = L.length, w = Math.min(186, 1100 / n - 14), x0 = 640 - (n * (w + 14) - 14) / 2; L.forEach((s, i) => { box(g, x0 + i * (w + 14), y, w, 110, { fill: s ? '#ffffff' : null, line: s ? INK : LINE, dash: s ? null : [12, 10], r: 10 }); if (s) fit(g, s, x0 + i * (w + 14) + w / 2, y + 56, w - 22, 40); }); };
const trays = (g, L, { n = L.length, y = 270, h = 250, q = '', from = 0 } = {}) => { const m = L.length, w = 1100 / m - 24; L.forEach((s, i) => { const x = 102 + i * (w + 24), k = (i + from) % 3; if (i >= n) { box(g, x, y, w, h, { line: LINE, dash: [14, 12] }); return; } box(g, x, y, w, h, { fill: P3[k], line: C3[k] }); T(g, s, x + w / 2, y + h + 44, 40); if (q) T(g, q, x + w / 2, y + h / 2, 84); }); };
const E = n => Array(n).fill(''), ROOM = ['bathroom', 'kitchen', 'bedroom'], SIZE = ['pocket-sized', 'bag-sized', 'larger than a bag'], FREQ = ['daily', 'weekly', 'infrequent'], USE = ['Functional', 'Decorative'], KIT = ['eat or drink from', 'cooking'];
const THINGS = ['phone', 'keys', 'bag', 'jacket', 'water bottle', 'wallet'], TALK = ['texting', 'calling', 'talking in person', 'sending messages', 'emails', 'video calls'], HOME = ['chair', 'lamp', 'clock', '', '', ''], KI = ['pot', 'spoon', 'plate', '', '', ''], AM = ['brushing teeth', 'getting dressed', 'eating breakfast', 'checking messages', ''];
const odd = (L, k) => g => L.forEach((s, i) => { const x = 95 + i * 280, o = i === k; box(g, x, o ? 330 : 190, 250, 170, { fill: o ? P3[0] : '#ffffff', line: o ? C3[0] : INK }); fit(g, s, x + 125, (o ? 330 : 190) + 86, 220, 46); });
const F1 = ['apple', 'banana', 'carrot', 'orange'], F2 = ['car', 'bicycle', 'bus', 'airplane'], F3 = ['Monday', 'January', 'Wednesday', 'Friday'];
const PI = [[0, () => {}], [2, g => trays(g, ['', ''], { y: 190 })], [8, g => cards(g, E(6), 250)], [10, g => cards(g, KI, 250)], [12, g => { cards(g, KI); trays(g, KIT, { n: 1 }); }], [13, g => { cards(g, KI); trays(g, KIT); }], [14, g => trays(g, KIT, { q: '?' })], [16, g => { g.globalCompositeOperation = 'multiply'; box(g, 160, 190, 560, 280, { fill: P3[0], line: C3[0] }); box(g, 560, 190, 560, 280, { fill: P3[1], line: C3[1] }); g.globalCompositeOperation = 'source-over'; T(g, KIT[0], 360, 520, 40); T(g, KIT[1], 920, 520, 40); T(g, 'both ?', 640, 332, 40); }],
  [18, () => {}], [20, g => cards(g, E(5), 250)], [21, g => cards(g, AM, 250)], [23, g => { cards(g, AM); trays(g, ROOM, { n: 1 }); }], [24, g => { cards(g, AM); trays(g, ROOM, { n: 2 }); }], [25, g => { cards(g, AM); trays(g, ROOM); }], [27, g => trays(g, ROOM, { q: '?' })],
  [30, g => cards(g, E(6), 250)], [31, g => cards(g, THINGS, 250)], [34, g => { cards(g, THINGS); trays(g, SIZE, { n: 1 }); }], [35, g => { cards(g, THINGS); trays(g, SIZE, { n: 2 }); }], [36, g => { cards(g, THINGS); trays(g, SIZE); }], [38, g => trays(g, SIZE, { q: '?' })],
  [41, g => cards(g, E(6), 250)], [42, g => cards(g, TALK, 250)], [47, g => { cards(g, TALK); trays(g, FREQ, { n: 1 }); }], [49, g => { cards(g, TALK); trays(g, FREQ, { n: 2 }); }], [51, g => { cards(g, TALK); trays(g, FREQ); }], [52, g => trays(g, FREQ, { q: '?' })],
  [55, g => cards(g, E(6), 250)], [56, g => cards(g, HOME, 250)], [58, g => { cards(g, HOME); trays(g, USE, { n: 1 }); }], [60, g => { cards(g, HOME); trays(g, USE); }], [62, g => trays(g, USE, { q: '?' })], [64, () => {}],
  [66, odd(E(4), -1)], [68, odd(F1, -1)], [71, odd(F1, 2)], [72, odd(F2, -1)], [75, odd(F2, 3)], [76, odd(F3, -1)], [79, odd(F3, 1)], [81, g => trays(g, ['', ''], { y: 190 })], [83, () => {}]];
const low = f => (g => { g.translate(0, 55); f(g); });
export const PICTURES = { B: PB.map(([i, f, q]) => [i, low(f), q]), F: PF, I: PI };   // [line of the script, drawing, how far into the line (0 to 1)]

// When each picture starts: with its line, but never while an event with a place is on; a picture overtaken by the next one is left out.
export function schedule(k, lines, dur, busy = []) {
  const o = []; PICTURES[k].forEach(([i, , f = 0], n) => { const a = lines[i], b = i + 1 < lines.length ? lines[i + 1] : dur; let t = n ? a + f * (b - a) : 0; for (const [x, y] of busy) if (n && t > x - FADE && t < y) t = y; while (o.length > 1 && o[o.length - 1].t >= t - FADE - 0.2) o.pop(); o.push({ n, t }); }); return o;
}

export function createBoard(ctx, k) {
  const { stdMat, M } = ctx, group = new THREE.Group(), B = BOARD, wood = [], put = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); wood.push(g.toNonIndexed()); };
  // a light wooden frame on two feet; the sheet stands 1.5 m from the seat, a little below eye level
  for (const s of [-1, 1]) { put(0.035, B.y + B.h / 2 - 0.03, 0.035, B.x + s * (B.w / 2 + 0.022), (B.y + B.h / 2 + 0.03) / 2, B.z); put(0.045, 0.03, 0.34, B.x + s * (B.w / 2 + 0.022), 0.05, B.z + 0.02); }
  for (const s of [-1, 1]) put(B.w + 0.08, 0.035, 0.035, B.x, B.y + s * (B.h / 2 + 0.018), B.z); put(B.w + 0.01, 0.016, 0.05, B.x, B.y - B.h / 2 - 0.004, B.z + 0.035);
  { const m = new THREE.Mesh(mergeAll(wood), M.wood); m.castShadow = m.receiveShadow = true; group.add(m); }
  { const g = new THREE.BoxGeometry(B.w, B.h, 0.012); g.translate(B.x, B.y, B.z - 0.004); const n = g.toNonIndexed(); n.deleteAttribute('uv'); const m = new THREE.Mesh(paint(n, 0xe6e1d2), stdMat({ vertexColors: true, roughness: 0.9 })); m.castShadow = true; group.add(m); }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.h), stdMat({ map: tex, roughness: 0.95, envMapIntensity: 0.5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.42 })); sheet.position.set(B.x, B.y, B.z + 0.0035); group.add(sheet);
  const layer = document.createElement('canvas'); layer.width = W; layer.height = H; let shown = null, cached = null, plan = null, last = -1;
  const paintOn = (g, n) => { g.globalAlpha = 1; g.fillStyle = BG; g.fillRect(0, 0, W, H); if (n >= 0) { g.save(); PICTURES[k][n][1](g); g.restore(); } };
  const show = (a, b, q) => { const key = a + '|' + b + '|' + q; if (key === shown) return; shown = key; const g = cv.getContext('2d'); if (q >= STEPS) paintOn(g, b); else { paintOn(g, a); if (q > 0) { if (last !== b) { paintOn(layer.getContext('2d'), b); last = b; } g.globalAlpha = q / STEPS; g.drawImage(layer, 0, 0); g.globalAlpha = 1; } } tex.needsUpdate = true; };
  function update(st, tl) {
    if (st == null) { show(0, 0, STEPS); return; }
    if (tl !== cached) { cached = tl; plan = schedule(k, tl.lines, tl.dur, tl.busy); }
    let i = 0; while (i + 1 < plan.length && plan[i + 1].t <= st) i++;
    const q = i ? Math.min(STEPS, Math.floor(STEPS * (st - plan[i].t) / FADE + 1e-6)) : STEPS; show(i ? plan[i - 1].n : 0, plan[i].n, q);
  }
  show(0, 0, STEPS); return { group, update, plan: () => plan, canvas: cv };
}
