// Shader hooks that put the photo textures on terrain and rock without visible stretching or tiling.
const WORLD_V = s => s.replace('#include <common>', '#include <common>\nvarying vec3 vRW; varying vec3 vRN;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRW = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vRN = mat3( modelMatrix ) * normal;');
const chain = (mat, fn) => { const prev = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); fn(sh); }; const key = String(Math.random()); mat.customProgramCacheKey = () => key; return mat; };
// Rock: colour and relief projected from three sides (world space), multiplied by the vertex colour
export function rockHook(A, mat, { scale = 0.42, bump = 0.9, gain = 1.75 } = {}) {
  return chain(mat, sh => {
    sh.uniforms.uRock = { value: A.rock }; sh.uniforms.uRockN = { value: A.rock_n };
    sh.vertexShader = WORLD_V(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW; varying vec3 vRN; uniform sampler2D uRock, uRockN;')
      .replace('#include <map_fragment>', `vec3 rN = normalize( vRN ), rW = pow( abs( rN ), vec3( 4.0 ) ); rW /= rW.x + rW.y + rW.z; vec3 rP = vRW * ${scale.toFixed(3)};
        diffuseColor.rgb *= ( texture2D( uRock, rP.zy ).rgb * rW.x + texture2D( uRock, rP.xz + 0.31 ).rgb * rW.y + texture2D( uRock, rP.xy + 0.67 ).rgb * rW.z ) * ${gain.toFixed(2)};`)
      .replace('#include <normal_fragment_maps>', `vec2 rx = texture2D( uRockN, rP.zy ).xy * 2.0 - 1.0, ry = texture2D( uRockN, rP.xz + 0.31 ).xy * 2.0 - 1.0, rz = texture2D( uRockN, rP.xy + 0.67 ).xy * 2.0 - 1.0;
        vec3 rB = rW.x * vec3( 0.0, rx.y, rx.x ) + rW.y * vec3( ry.x, 0.0, ry.y ) + rW.z * vec3( rz.x, rz.y, 0.0 );
        normal = normalize( ( viewMatrix * vec4( normalize( rN + rB * ${bump.toFixed(2)} ), 0.0 ) ).xyz ) * ( gl_FrontFacing ? 1.0 : 1.0 );`);
  });
}
// Terrain: the vertex colour keeps the large pattern; photo turf, soil and rock add the detail; beyond about 60 m dark green areas become a
// forest canopy. Each photo is divided by its own mean, so the overall colour stays the vertex colour's.
export function terrainHook(A, mat, { turf = 1.5, soil = 1.3, canopy = 74, forest = 0, fields = 0, bump = 0.6 } = {}) {
  return chain(mat, sh => {
    Object.assign(sh.uniforms, { uTurf: { value: A.turf }, uSoil: { value: A.soil }, uSoilN: { value: A.soil_n }, uRock: { value: A.rock }, uCanopy: { value: A.canopy } });
    sh.vertexShader = WORLD_V(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW; varying vec3 vRN; uniform sampler2D uTurf, uSoil, uSoilN, uRock, uCanopy; float gSoil;')
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 gp = vRW.xz; float gd = length( vViewPosition ); vec3 base = diffuseColor.rgb;
          vec2 gq = mat2( 0.8, -0.6, 0.6, 0.8 ) * gp; float far = smoothstep( 14.0, 60.0, gd );
          float grass = smoothstep( 1.0, 1.28, base.g / max( base.r, 1e-3 ) ); gSoil = 1.0 - grass;
          vec3 tf = mix( texture2D( uTurf, gp / ${turf.toFixed(2)} ).rgb, texture2D( uTurf, gq / ${(turf * 4.3).toFixed(2)} ).rgb, 0.35 + 0.4 * far ) / vec3( 0.067, 0.075, 0.034 );
          vec3 so = mix( texture2D( uSoil, gp / ${soil.toFixed(2)} ).rgb, texture2D( uSoil, gq / ${(soil * 5.1).toFixed(2)} ).rgb, 0.35 + 0.4 * far ) / vec3( 0.075, 0.047, 0.035 );
          vec3 rk = texture2D( uRock, vec2( gp.x + gp.y * 0.3, vRW.y * 1.1 + gp.y * 0.7 ) / 3.4 ).rgb / vec3( 0.248, 0.234, 0.202 );
          float macro = texture2D( uCanopy, gp / 23.0 ).g / 0.047; macro = mix( 1.0, macro, 0.10 );
          tf = mix( vec3( dot( tf, vec3( 0.333 ) ) ), tf, 0.6 ); so = mix( vec3( dot( so, vec3( 0.333 ) ) ), so, 0.5 );
          float steep = 1.0 - smoothstep( 0.62, 0.84, normalize( vRN ).y );
          vec3 det = mix( mix( so, tf, grass ), rk, steep );
          #if ${fields ? 1 : 0}
          { // farmland beyond the near slope: fields of different greens and straw, hedgerows between them, copses
            float ff = smoothstep( 110.0, 190.0, length( gp ) ); vec2 fq = mat2( 0.87, -0.5, 0.5, 0.87 ) * gp; fq += 16.0 * sin( fq.yx * 0.021 + 1.7 ); vec2 fc = fq / vec2( 118.0, 84.0 ); fc.x += 0.5 * floor( mod( fc.y, 2.0 ) );
            vec2 id = floor( fc ), fr = fract( fc ); float h1 = fract( sin( dot( id, vec2( 12.99, 78.23 ) ) ) * 4375.85 ), h2 = fract( h1 * 57.3 );
            vec3 fcol = mix( vec3( 0.105, 0.155, 0.045 ), vec3( 0.25, 0.21, 0.095 ), smoothstep( 0.55, 0.8, h1 ) ); fcol = mix( fcol, vec3( 0.075, 0.125, 0.04 ), smoothstep( 0.45, 0.2, h1 ) ) * ( 0.85 + 0.3 * h2 );
            vec2 ed = min( fr, 1.0 - fr ) * vec2( 118.0, 84.0 ); float nse = texture2D( uCanopy, gp / 61.0 ).g / 0.047, hedge = 1.0 - smoothstep( 2.5, 5.0 + 2.0 * nse, min( ed.x, ed.y ) );
            float copse = max( hedge * step( 0.25, h2 ), step( 0.80, fract( h1 * 7.7 ) ) ); base = mix( base, fcol, ff ); base = mix( base, vec3( 0.026, 0.046, 0.02 ), ff * copse * smoothstep( 0.25, 0.6, nse + 0.2 ) ); }
          #endif
          float wood = smoothstep( 0.10, 0.052, base.g ) * grass * smoothstep( 40.0, 80.0, gd ) * ${forest.toFixed(2)};
          vec3 cn = mix( texture2D( uCanopy, gp / ${canopy.toFixed(1)} ).rgb, texture2D( uCanopy, gq / ${(canopy * 2.7).toFixed(1)} ).rgb, 0.4 ) / vec3( 0.028, 0.047, 0.010 );
          det = mix( vec3( 0.88 ), det, 0.62 + 0.15 * far );
          diffuseColor.rgb = base * mix( det * macro, mix( vec3( dot( cn, vec3( 0.333 ) ) ), cn, 0.35 ) * 1.25, wood ); }`)
      .replace('#include <normal_fragment_maps>', `{ vec2 gn = texture2D( uSoilN, vRW.xz / ${soil.toFixed(2)} ).xy * 2.0 - 1.0; float k = ${bump.toFixed(2)} * ( 1.0 - smoothstep( 6.0, 26.0, length( vViewPosition ) ) );
          normal = normalize( normal + ( viewMatrix * vec4( gn.x * k, 0.0, gn.y * k, 0.0 ) ).xyz ); }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectSpecular *= 0.25; reflectedLight.directSpecular *= 0.3;');
  });
}
