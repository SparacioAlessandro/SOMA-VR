// The flock of the Synchronization scene: same picture at the same second, plausible speeds, together / apart / together.
import { together } from '../../source/themes/flock.js';
import * as THREE from '../../vendor/three.module.js';
import { buildBirds } from '../../source/themes/flock.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const B = buildBirds({ Q: { leaves: 1 }, helpers: { mulberry32 } }, new THREE.Group()), a = new THREE.Vector3(), b = new THREE.Vector3();
ok(together(20) === 1 && together(60) === 0 && together(95) === 1, 'one flock at 20 s, every bird for itself at 60 s, one flock again at 95 s');
let vmax = 0, vs = [], low = 1e9, near = 1e9; for (let t = 0.05; t < 120; t += 0.1) for (let i = 0; i < B.N; i += 3) { B.at(i, t, t, a); B.at(i, t + 0.05, t + 0.05, b); const v = a.distanceTo(b) / 0.05; vs.push(v); vmax = Math.max(vmax, v); low = Math.min(low, a.y); near = Math.min(near, a.length()); }
vs.sort((x, y) => x - y); console.log('     speed m/s: median', vs[vs.length >> 1].toFixed(1), ' 99%', vs[Math.floor(vs.length * 0.99)].toFixed(1), ' max', vmax.toFixed(1), '; lowest', low.toFixed(1), 'm; nearest', near.toFixed(1), 'm');
ok(vmax < 45, 'no bird jumps'); ok(low > 1.5, 'no bird in the water'); ok(near > 8, 'no bird close to the face');
const spread = t => { const L = []; for (let i = 0; i < B.N; i++) L.push(B.at(i, t, t, new THREE.Vector3())); const m = L.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / L.length); return Math.sqrt(L.reduce((s, v) => s + v.distanceToSquared(m), 0) / L.length); };
const align = t => { const m = new THREE.Vector3(); for (let i = 0; i < B.N; i++) { B.at(i, t, t, a); B.at(i, t + 0.1, t + 0.1, b); m.add(b.sub(a).normalize()); } return m.length() / B.N; };
const S = [12, 30, 60, 78, 100].map(t => [t, spread(t).toFixed(1), align(t).toFixed(2)]); console.log('     second, spread (m), common heading (0-1):', S.map(x => x.join(' / ')).join('   '));
ok(align(30) > 0.85 && align(60) < 0.35 && align(100) > 0.85, 'common heading high, low, high'); ok(spread(60) > 1.7 * spread(100), 'spread out when apart');
B.at(7, 33.3, 33.3, a); for (let t = 0; t < 9; t++) B.at(7, t, t, b); B.at(7, 33.3, 33.3, b); ok(a.equals(b), 'the same second gives the same place');
const m0 = performance.now(); for (let k = 0; k < 60; k++) B.update(40 + k / 60, 40 + k / 60, 1); console.log('     ' + ((performance.now() - m0) / 60).toFixed(2) + ' ms per frame here for', B.N, 'birds'); process.exit(bad ? 1 : 0);
