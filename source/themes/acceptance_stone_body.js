// Acceptance theme: a theme-local copy of hands.js createSeatedBody (the shared file is not changed). Differences: the
// thigh tube tapers into the knee and the knee caps are flattened (y scale 0.6), so they do not read as two domes when
// the participant looks down at the hands.
import * as THREE from '../../vendor/three.module.js';
import { clothHook } from '../realism/materials.js';
import { CLOTH, mergeStatic, seatedLegs } from './hands.js';
const V3 = THREE.Vector3;
const lin = hex => { const c = new THREE.Color().setHex(hex); return [c.r, c.g, c.b]; };
export function createSeatedBody(ctx, o = {}) {
  const seatY = o.seatY ?? 0.45, top = lin(CLOTH.sleeve), topDk = lin(CLOTH.cuff), tr = lin(CLOTH.trousers), trDk = lin(CLOTH.trousersDk), shoe = lin(CLOTH.shoe), sole = lin(CLOTH.sole);
  const geos = [];
  const colourGeo = (g, fn) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), v = new V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(fn(v), i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  // loft along a path of ring centres with radii; rings: [[x, y, z, rx, ry, (normal axis 'y' or 'z')]]
  const loftY = (rings, seg, fn) => {   // rings stacked in y: [y, rx, rz, cz, cx]
    const pos = [], idx = [];
    rings.forEach(([y, rx, rz, cz = 0, cx = 0]) => { for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2; pos.push(cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz); } });
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return colourGeo(g, fn);
  };
  const tube = (pts, radii, seg, fn, upHint = new V3(0, 1, 0)) => {   // tube through points (V3) with radii [rx, ry]
    const pos = [], idx = [], n = pts.length;
    for (let j = 0; j < n; j++) {
      const t = pts[Math.min(n - 1, j + 1)].clone().sub(pts[Math.max(0, j - 1)]).normalize();
      const u = upHint.clone().addScaledVector(t, -upHint.dot(t)).normalize(), s = new V3().crossVectors(t, u);
      for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, [rx, ry] = radii[j]; const p = pts[j].clone().addScaledVector(s, Math.cos(a) * rx).addScaledVector(u, Math.sin(a) * ry); pos.push(p.x, p.y, p.z); }
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return colourGeo(g, fn);
  };
  // torso: from the seat to the neck. The spine is a little behind the eyes; the chest front is just below them.
  const tz = 0.1;
  geos.push(loftY([[seatY + 0.02, 0.17, 0.12, tz + 0.01], [seatY + 0.1, 0.175, 0.13, tz - 0.005], [seatY + 0.2, 0.165, 0.125, tz - 0.01], [seatY + 0.3, 0.16, 0.115, tz - 0.005],
    [seatY + 0.4, 0.17, 0.112, tz], [seatY + 0.5, 0.185, 0.11, tz + 0.004], [seatY + 0.56, 0.19, 0.1, tz + 0.01], [seatY + 0.6, 0.165, 0.085, tz + 0.02],
    [seatY + 0.625, 0.1, 0.07, tz + 0.03], [seatY + 0.635, 0.062, 0.055, tz + 0.035]], 28,
    v => v.y < seatY + 0.13 ? tr : v.y < seatY + 0.16 ? topDk : v.y > seatY + 0.615 ? topDk : top));
  // shoulders: caps over the top of the arms
  for (const sd of [-1, 1]) {
    const g = new THREE.SphereGeometry(0.062, 14, 10); g.scale(1, 0.85, 1.05); g.translate(sd * 0.175, seatY + 0.56, tz + 0.01); g.deleteAttribute('uv'); geos.push(colourGeo(g, () => top));
  }
  if (o.simpleLegs) for (const sd of [-1, 1]) {
    const x0 = sd * 0.095, x1 = sd * 0.115, x2 = sd * 0.125;
    const hip = new V3(x0, seatY + 0.085, tz - 0.02), knee = new V3(x1, seatY + 0.085, -0.4), ankle = new V3(x2, 0.1, -0.47);
    const th = [hip, hip.clone().lerp(knee, 0.3), hip.clone().lerp(knee, 0.65), knee.clone().add(new V3(0, 0, 0.02)), knee.clone().add(new V3(0, -0.01, -0.03))];
    geos.push(tube(th, [[0.085, 0.07], [0.08, 0.068], [0.066, 0.058], [0.054, 0.048], [0.05, 0.044]], 18, () => tr));
    const sh = [knee.clone().add(new V3(0, 0.0, -0.035)), knee.clone().add(new V3(0, -0.06, -0.045)), knee.clone().lerp(ankle, 0.5), ankle.clone().add(new V3(0, 0.03, 0)), ankle.clone().add(new V3(0, -0.005, 0))];
    geos.push(tube(sh, [[0.052, 0.05], [0.05, 0.048], [0.046, 0.046], [0.044, 0.044], [0.046, 0.046]], 16, v => v.y < 0.13 ? trDk : tr, new V3(0, 0, -1)));
    for (const [c, r] of [[knee.clone().add(new V3(0, -0.012, -0.022)), 0.058], [hip, 0.075]]) { const g = new THREE.SphereGeometry(r, 16, 10); g.deleteAttribute('uv'); g.scale(1, r < 0.06 ? 0.6 : 0.92, 1); g.translate(c.x, c.y, c.z); geos.push(colourGeo(g, () => tr)); }
    const g = new THREE.SphereGeometry(1, 18, 10); g.deleteAttribute('uv');
    const pp = g.attributes.position, v = new V3();
    for (let i = 0; i < pp.count; i++) { v.fromBufferAttribute(pp, i); const front = v.z < 0 ? 1 : 0; v.set(v.x * 0.047, Math.max(v.y, -0.75) * 0.045, v.z * (front ? 0.155 : 0.07)); if (v.y < -0.033) v.y = -0.033; pp.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); g.translate(x2 + sd * 0.005, 0.034, ankle.z - 0.06); geos.push(colourGeo(g, p => p.y < 0.008 ? sole : shoe));
  }
  const all = geos.map(g => { const n = g.toNonIndexed ? g : g; return n; });
  const merged = mergeStatic(all);
  const mat = ctx.stdMat({ vertexColors: true, roughness: 0.92, metalness: 0 }); clothHook(mat, { fold: 1.5 });
  const mesh = new THREE.Mesh(merged, mat); mesh.castShadow = true; mesh.receiveShadow = true; if (!o.simpleLegs) mesh.add(seatedLegs(ctx, seatY));
  return { mesh, shoulders: [new V3(-0.18, seatY + 0.55, tz + 0.01), new V3(0.18, seatY + 0.55, tz + 0.01)], triangles: merged.index.count / 3 };
}
