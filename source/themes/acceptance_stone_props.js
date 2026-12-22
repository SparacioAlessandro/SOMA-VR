// Acceptance theme (SOMA-M-T04B intro / SOMA-C-T04B intro): the two hand-held objects.
// Both are built from signed-distance fields (the same field gives the mesh and the contact measure), are palm-sized and
// lie across the palm: x is the long axis (towards the thumb, +x), y is up out of the palm, z runs along the fingers'
// direction (+z towards the wrist). Origin at the object's centre.
//  - Mindfulness: a smooth river stone, grey with a faint pale quartz band (no saturated colour).
//  - Control (Analysis, the archivist): a small hand-held field recorder of the same size, in a neutral stone-grey
//    housing with a darker rubber band, a mic grille at the little-finger end, a record button where the thumb lands,
//    a matte (unlit) counter window and a tiny, dim record lamp. No screen glare.
import * as THREE from '../../vendor/three.module.js';
import { SDF, surfaceNets, smin } from './hands.js';
const V3 = THREE.Vector3;

export const STONE = { r: [0.0265, 0.0155, 0.0215] };
export const REC = { h: [0.0265, 0.0148, 0.021], rad: 0.0088 };
// the thumb's working point (object frame): on the thumb end of the object, a little above the middle; the recorder's
// record button sits here (a side button, pressed along -x)
export const BTN = new V3(0, 0.0035, 0.004);

export function stoneField() {
  const e = SDF.ellipsoid([0, 0, 0], STONE.r);
  // a river stone: low, smooth undulations, a slightly flatter underside
  return (x, y, z) => e(x, y, z) + 0.0009 * Math.sin(x * 70 + 1.3) * Math.sin(z * 64 + 0.4) + 0.0006 * Math.sin(x * 40 - z * 55 + 2.0)
    + (y < 0 ? 0.08 * y * y / STONE.r[1] : 0);
}
export function recorderField() {
  const box = SDF.roundBox([0, 0, 0], REC.h, REC.rad);
  const btn = SDF.cone([REC.h[0] - 0.002, BTN.y, BTN.z], [REC.h[0] + 0.0017, BTN.y, BTN.z], 0.0062, 0.0056);
  return (x, y, z) => smin(box(x, y, z), btn(x, y, z), 0.0015);
}
// top of the object at x/z (marching down the field), and the thumb end's surface at y/z (marching in along -x)
export function topAt(f, x, z) { let y = 0.05; for (let i = 0; i < 80 && f(x, y, z) > 0.0002; i++) y -= Math.max(0.0002, f(x, y, z) * 0.8); return y; }
export function endAt(f, y, z) { let x = 0.06; for (let i = 0; i < 80 && f(x, y, z) > 0.0002; i++) x -= Math.max(0.0002, f(x, y, z) * 0.8); return x; }

function meshOf(f, lo, hi, h, colour) {
  const m = surfaceNets(f, lo, hi, h), N = m.pos.length / 3, col = new Float32Array(N * 3), p = new V3(), n = new V3();
  for (let v = 0; v < N; v++) { p.fromArray(m.pos, v * 3); n.fromArray(m.nrm, v * 3); const c = colour(p, n); col[v * 3] = c[0]; col[v * 3 + 1] = c[1]; col[v * 3 + 2] = c[2]; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nrm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(m.idx), 1)); g.computeBoundingSphere();
  return g;
}
const lin = hex => { const c = new THREE.Color().setHex(hex); return [c.r, c.g, c.b]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export function createStone(ctx, o = {}) {
  const { valueNoise } = ctx.helpers, n1 = valueNoise(901), n2 = valueNoise(902), f = stoneField(), h = o.h || 0.0021;
  const base = lin(0x9a968f), dark = lin(0x7c7974), warm = lin(0xa89e92), quartz = lin(0xc2bcb0);
  const geo = meshOf(f, [-0.035, -0.024, -0.03], [0.035, 0.024, 0.03], h, p => {
    const a = n1(p.x * 260 + 9, p.z * 260 + 3 + p.y * 120, 256), b = n2(p.x * 900, (p.y + p.z) * 900, 4096);
    let c = mix(mix(dark, base, sm(a * 1.3 - 0.1)), warm, 0.35 * sm((p.y + 0.01) / 0.03));
    c = mix(c, dark, 0.18 * (b > 0.82 ? 1 : 0));   // fine dark grains
    // the pale quartz band: a plane slanting across the stone
    const band = Math.abs(p.x * 0.85 + p.z * 0.5 - 0.004 + 0.002 * Math.sin(p.y * 200)) / 0.0026;
    c = mix(c, quartz, 0.62 * (1 - sm(band)));
    return c;
  });
  const mat = ctx.stdMat({ vertexColors: true, roughness: 0.46, metalness: 0, envMapIntensity: 0.55 });
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, field: f, triangles: geo.index.count / 3 };
}

export function createRecorder(ctx, o = {}) {
  const f = recorderField(), h = o.h || 0.0021, group = new THREE.Group();
  const shell = lin(0x9a968f), shellDk = lin(0x938f88), rubber = lin(0x8c8982), grille = lin(0x84827c), btn = lin(0x948f88), btnRing = lin(0x8b8780);   // housing at the stone's grey, low-contrast detail
  const H = REC.h;
  const geo = meshOf(f, [-0.034, -0.021, -0.028], [0.034, 0.023, 0.028], h, (p, n) => {
    let c = shell;
    if (Math.abs(p.y + 0.002) < 0.0075 && p.x < H[0] - 0.003) c = rubber;                                   // the grip band all round
    if (p.y < -0.0085) c = shellDk;
    // mic grille at the little-finger end: dark perforated cap
    if (p.x < -H[0] + 0.012) { const dots = (Math.sin(p.y * 900) * Math.sin(p.z * 900) > 0.35) ? 0.6 : 1; c = mix(grille, [grille[0] * dots, grille[1] * dots, grille[2] * dots], 1); }
    // the record button (a red ring round a grey cap)
    const rb = Math.hypot(p.y - BTN.y, p.z - BTN.z);
    if (p.x > H[0] - 0.0028 && rb < 0.0071) c = rb > 0.0052 ? btnRing : btn;
    return c;
  });
  const mat = ctx.stdMat({ vertexColors: true, roughness: 0.55, metalness: 0.02, envMapIntensity: 0.5 });
  const body = new THREE.Mesh(geo, mat); body.castShadow = body.receiveShadow = true; group.add(body);
  // matte counter window on the top (reflective LCD, no backlight): drawn into a small canvas only when the text changes
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.021, 0.0115).rotateX(-Math.PI / 2), ctx.stdMat({ map: tex, roughness: 0.3, metalness: 0, envMapIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }));
  const wy = topAt(f, -0.008, -0.006); win.position.set(-0.008, wy + 0.0003, -0.006); group.add(win);
  // the record lamp: a tiny dim dot next to the window (unlit material, low brightness, so it never glares)
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x5c5b58 });   // the lamp is off (no glow)
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.0016, 12).rotateX(-Math.PI / 2), lampMat);
  lamp.position.set(0.011, topAt(f, 0.011, -0.011) + 0.0003, -0.011); group.add(lamp);
  let shown = null;
  function setDisplay(text, rec) {
    const key = text + '|' + rec; if (key === shown) return; shown = key;
    const g = cv.getContext('2d'); g.fillStyle = '#8c8d88'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#a3a8a1'; g.fillRect(5, 5, 118, 54);
    g.fillStyle = '#72786f'; g.font = 'bold 30px "DejaVu Sans Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 36);
    g.font = 'bold 11px sans-serif'; g.textAlign = 'left'; void rec;
    tex.needsUpdate = true;
  }
  setDisplay('04:12', false);   // static reading (no running digits)
  return { group, body, field: f, setDisplay, triangles: geo.index.count / 3 + 4 };
}
