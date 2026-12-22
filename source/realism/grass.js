// Grass: instanced tufts, each two crossed upright cards with a drawn tuft (realism textures), swaying in the shared wind.
// Takes the positions, sizes and colours a place has already laid out: off [x, y, z], shp [blade width, height, turn, phase],
// tnt [r, g, b] (linear). `every` thins the list, since one tuft stands for many blades.
export function createTufts(ctx, A) {
  const { THREE, stdMat, helpers } = ctx;
  let mat = null;
  const material = () => {
    if (mat) return mat;
    mat = stdMat({ map: A.tuft, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 1, alphaToCoverage: true });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = ctx.U.time; sh.uniforms.uWind = ctx.U.wind;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aOffset; attribute vec4 aShape; attribute vec3 aTint; uniform float uTime; uniform float uWind; varying float vH; varying vec3 vTint;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv.x = ( vMapUv.x * 0.98 + 0.01 + floor( fract( aShape.w * 5.7 ) * 4.0 ) ) * 0.25;')
        .replace('#include <begin_vertex>', `vec3 p = vec3( position ); float h = p.y; vH = h; vTint = aTint; p.xz *= aShape.x; p.y *= aShape.y;
          float c = cos( aShape.z ), s = sin( aShape.z ); p = vec3( c * p.x - s * p.z, p.y, s * p.x + c * p.z );
          float w = sin( uTime * 1.7 + aOffset.x * 0.45 + aOffset.z * 0.3 ) * 0.6 + sin( uTime * 3.1 + aShape.w ) * 0.25 + 0.35, bend = ( 0.22 + 0.8 * uWind ) * h * h * aShape.y;
          p.x += w * bend; p.z += w * bend * 0.35; p.y -= abs( w ) * bend * 0.3; vec3 transformed = p + aOffset;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; varying vec3 vTint;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vTint * 2.9 * mix( 0.72, 1.12, vH );')
        .replace('#include <alphatest_fragment>', helpers.A2C_TEST).replace('#include <normal_fragment_begin>', helpers.KEEP_NORMAL)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectSpecular *= 0.15; reflectedLight.directSpecular *= 0.1;');
    };
    return mat;
  };
  return function tufts(parent, { off, shp, tnt }, { every = 3, width = 0.26, height = 1.5 } = {}) {
    const n = Math.floor(off.length / 3 / every), o = new Float32Array(n * 3), s = new Float32Array(n * 4), t = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const k = i * every, H = shp[k * 4 + 1] * height; o.set([off[k * 3], off[k * 3 + 1] - 0.012, off[k * 3 + 2]], i * 3); s.set([width * (0.7 + 0.6 * ((shp[k * 4 + 3] * 3.7) % 1)), H, shp[k * 4 + 2], shp[k * 4 + 3]], i * 4); t.set([tnt[k * 3], tnt[k * 3 + 1], tnt[k * 3 + 2]], i * 3); }
    const g = new THREE.InstancedBufferGeometry(), pos = [], uv = [], nrm = [], idx = [];
    for (const [ax, az] of [[0.5, 0], [0, 0.5]]) { const b = pos.length / 3; for (const [e, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(ax * e, y, az * e); uv.push((e + 1) / 2, y); nrm.push(0, 1, 0); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(o, 3)); g.setAttribute('aShape', new THREE.InstancedBufferAttribute(s, 4)); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(t, 3)); g.instanceCount = n;
    const m = new THREE.Mesh(g, material()); m.frustumCulled = false; m.receiveShadow = true; parent.add(m); return m;
  };
}
