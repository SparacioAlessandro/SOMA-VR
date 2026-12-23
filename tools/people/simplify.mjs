// Fewer triangles for figures that are never closer than a few metres.  node simplify.mjs <person.bin> <triangles> (needs: npm i meshoptimizer)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { MeshoptSimplifier: M } = await import(createRequire(process.cwd() + '/').resolve('meshoptimizer').replace(/index\.\w+$/, 'index.js').replace('.cjs', '.js')); await M.ready; M.useExperimentalFeatures = true;
const [,, f, want] = process.argv, b = readFileSync(f), hl = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + hl)); let o = 4 + hl; const pad = n => n + (-n & 3), take = n => { const r = b.subarray(o, o + n); o += pad(n); return r; };
const n = h.n, parts = [6, 4, 3, 3, 4, 4].map(k => take(n * k)), ib = take(h.tri * 6), idx = new Uint32Array(h.tri * 3); for (let i = 0; i < idx.length; i++) idx[i] = ib.readUInt16LE(i * 2);
const nf = Object.keys(h.face || {}).length; for (let i = 0; i < nf; i++) parts.push(take(n * 3));
const SZ = [6, 4, 3, 3, 4, 4, ...Array(nf).fill(3)], P = new Float32Array(n * 3), AT = new Float32Array(n * 5); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = h.lo[k] + (h.hi[k] - h.lo[k]) * parts[0].readUInt16LE((i * 3 + k) * 2) / 65535; AT[i * 5 + k] = parts[2].readInt8(i * 3 + k) / 127; } AT[i * 5 + 3] = parts[1].readUInt16LE(i * 4) / 65535; AT[i * 5 + 4] = parts[1].readUInt16LE(i * 4 + 2) / 65535; }
const [out, err] = M.simplifyWithAttributes(idx, P, 3, AT, 5, [0.25, 0.25, 0.25, 1.5, 1.5], null, +want * 3, 0.02);
const map = new Int32Array(n).fill(-1), keep = []; for (const i of out) if (map[i] < 0) { map[i] = keep.length; keep.push(i); }
const np = SZ.map((k, j) => { const r = Buffer.alloc(pad(keep.length * k)); keep.forEach((s, i) => parts[j].copy(r, i * k, s * k, s * k + k)); return r; }), ni = Buffer.alloc(pad(out.length * 2)); out.forEach((v, i) => ni.writeUInt16LE(map[v], i * 2));
h.n = keep.length; h.tri = out.length / 3; let hb = Buffer.from(JSON.stringify(h)); hb = Buffer.concat([hb, Buffer.alloc(-hb.length & 3, 32)]); const l = Buffer.alloc(4); l.writeUInt32LE(hb.length); writeFileSync(f, Buffer.concat([l, hb, ...np.slice(0, 6), ni, ...np.slice(6)])); console.log(f.split('/').pop(), idx.length / 3, '->', h.tri, 'triangles', h.n, 'vertices, error', err.toFixed(4));
