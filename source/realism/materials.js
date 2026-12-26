// Shader hooks that put the photo textures on terrain and rock without visible stretching or tiling.
const WORLD_V = s => s.replace('#include <common>', '#include <common>\nvarying vec3 vRW; varying vec3 vRN;').replace('#include <begin_vertex>', `#include <begin_vertex>
 #ifdef USE_INSTANCING
  vRW = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz; vRN = mat3( modelMatrix ) * mat3( instanceMatrix ) * normal;
 #else
  vRW = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vRN = mat3( modelMatrix ) * normal;
 #endif`);
const chain = (mat, fn) => { const prev = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); fn(sh); }; const key = String(Math.random()); mat.customProgramCacheKey = () => key; return mat; };
// Rock: colour and relief projected from three sides (world space), multiplied by the vertex colour
export function rockHook(A, mat, { scale = 0.42, bump = 0.9, gain = 1.75 } = {}) {
  return chain(mat, sh => {
    sh.uniforms.uRock = { value: A.rock }; sh.uniforms.uRockN = { value: A.rock_n };
    sh.vertexShader = WORLD_V(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW; varying vec3 vRN; uniform sampler2D uRock, uRockN;')
      .replace('#include <map_fragment>', `vec3 rG = normalize( cross( dFdx( vRW ), dFdy( vRW ) ) ), rN = normalize( vRN ), rW = pow( abs( normalize( rN + rG * sign( dot( rG, rN ) ) ) ), vec3( 5.0 ) ); rW /= rW.x + rW.y + rW.z; vec3 rP = vRW * ${scale.toFixed(3)};
        diffuseColor.rgb *= ( texture2D( uRock, rP.zy ).rgb * rW.x + texture2D( uRock, rP.xy + 0.67 ).rgb * rW.z + texture2D( uRock, rP.xz + 0.31 ).rgb * rW.y ) * ${gain.toFixed(2)};`)
      .replace('#include <normal_fragment_maps>', `vec2 ry = texture2D( uRockN, rP.xz + 0.31 ).xy * 2.0 - 1.0, rx = texture2D( uRockN, rP.zy ).xy * 2.0 - 1.0, rz = texture2D( uRockN, rP.xy + 0.67 ).xy * 2.0 - 1.0;
        vec3 rB = rW.x * vec3( 0.0, rx.y, rx.x ) + rW.z * vec3( rz.x, rz.y, 0.0 ) + rW.y * vec3( ry.x, 0.0, ry.y );
        normal = normalize( ( viewMatrix * vec4( normalize( rN + rB * ${bump.toFixed(2)} ), 0.0 ) ).xyz );`);
  });
}
// Terrain: the vertex colour keeps the large pattern; photo turf, soil and rock add the detail; beyond about 60 m dark green areas become a
// forest canopy. Each photo is divided by its own mean, so the overall colour stays the vertex colour's.
// The field pattern of terrainHook( fields ) in JavaScript: 1 inside a copse, with the distance to its edge in m (so that trees can stand in it)
const wrap = (a, n) => ((a % n) + n) % n;
export function fieldAt(x, z) {
  let u = 0.87 * x + 0.5 * z, v = -0.5 * x + 0.87 * z; const u0 = u; u += 16 * Math.sin(v * 0.021 + 1.7); v += 16 * Math.sin(u0 * 0.021 + 1.7);
  let cx = u / 118; const cy = v / 84; cx += 0.5 * Math.floor(wrap(cy, 2)); const ix = Math.floor(cx), iy = Math.floor(cy), a = wrap(ix, 61), b = wrap(iy, 53);
  const h1 = (wrap(a * a * 7 + b * b * 11 + a * b * 13 + a * 5 + b * 3, 97) + 0.5) / 97, h2 = h1 * 57.3 % 1, fx = cx - ix, fy = cy - iy, edge = Math.min(Math.min(fx, 1 - fx) * 118, Math.min(fy, 1 - fy) * 84);
  return { copse: h1 * 7.7 % 1 >= 0.8, hedge: h2 >= 0.25 && edge < 3, edge };
}
export function terrainHook(A, mat, { turf = 1.5, soil = 1.3, canopy = 74, forest = 0, fields = 0, crowns = 0, bump = 0.6 } = {}) {
  return chain(mat, sh => {
    Object.assign(sh.uniforms, { uTurf: { value: A.turf }, uSoil: { value: A.soil }, uSoilN: { value: A.soil_n }, uRock: { value: A.rock }, uCanopy: { value: A.canopy } });
    sh.vertexShader = WORLD_V(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW; varying vec3 vRN; uniform sampler2D uTurf, uSoil, uSoilN, uRock, uCanopy; float gSoil;')
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 gp = vRW.xz; float gd = length( vViewPosition ); vec3 base = diffuseColor.rgb;
          vec2 gq = mat2( 0.8, -0.6, 0.6, 0.8 ) * gp; float far = smoothstep( 14.0, 60.0, gd );
          float grass = smoothstep( 1.0, 1.28, base.g / max( base.r, 1e-3 ) ); gSoil = 1.0 - grass;
          float nearK = 1.0 - smoothstep( 34.0, 60.0, gd );
          vec3 tf = vec3( 1.0 ), so = vec3( 1.0 );
          if ( nearK > 0.0 ) { vec2 dx = dFdx( gp ), dy = dFdy( gp ); if ( grass > 0.02 ) tf = mix( tf, textureGrad( uTurf, gp / ${turf.toFixed(2)}, dx / ${turf.toFixed(2)}, dy / ${turf.toFixed(2)} ).rgb / vec3( 0.067, 0.075, 0.034 ), nearK );
            if ( grass < 0.98 ) so = mix( so, textureGrad( uSoil, gp / ${soil.toFixed(2)}, dx / ${soil.toFixed(2)}, dy / ${soil.toFixed(2)} ).rgb / vec3( 0.075, 0.047, 0.035 ), nearK ); }
          float macro = texture2D( uCanopy, gp / 23.0 ).g / 0.047; macro = mix( 1.0, macro, 0.16 );
          tf = mix( vec3( dot( tf, vec3( 0.333 ) ) ), tf, 0.6 ); so = mix( vec3( dot( so, vec3( 0.333 ) ) ), so, 0.5 );
          float steep = 1.0 - smoothstep( 0.62, 0.84, normalize( vRN ).y ); vec2 rq = vec2( gp.x + gp.y * 0.3, vRW.y * 1.1 + gp.y * 0.7 ) / 3.4, rdx = dFdx( rq ), rdy = dFdy( rq );
          vec3 rk = steep > 0.01 ? textureGrad( uRock, rq, rdx, rdy ).rgb / vec3( 0.248, 0.234, 0.202 ) : vec3( 1.0 );
          vec3 det = mix( mix( so, tf, grass ), rk, steep );
          #if ${fields ? 1 : 0}
          { // farmland beyond the near slope: fields of different greens and straw, hedgerows between them, copses
            float ff = smoothstep( 110.0, 190.0, length( gp ) ); vec2 fq = mat2( 0.87, -0.5, 0.5, 0.87 ) * gp; fq += 16.0 * sin( fq.yx * 0.021 + 1.7 ); vec2 fc = fq / vec2( 118.0, 84.0 ); fc.x += 0.5 * floor( mod( fc.y, 2.0 ) );
            vec2 id = floor( fc ), fr = fract( fc ); vec2 im = mod( id, vec2( 61.0, 53.0 ) ); float h1 = ( mod( im.x * im.x * 7.0 + im.y * im.y * 11.0 + im.x * im.y * 13.0 + im.x * 5.0 + im.y * 3.0, 97.0 ) + 0.5 ) / 97.0, h2 = fract( h1 * 57.3 );   // whole numbers only: the same fields on every graphics chip, and the same as fieldAt()
            vec3 fcol = mix( vec3( 0.105, 0.155, 0.045 ), vec3( 0.25, 0.21, 0.095 ), smoothstep( 0.55, 0.8, h1 ) ); fcol = mix( fcol, vec3( 0.075, 0.125, 0.04 ), smoothstep( 0.45, 0.2, h1 ) ) * ( 0.85 + 0.3 * h2 );
            vec2 ed = min( fr, 1.0 - fr ) * vec2( 118.0, 84.0 ); float nse = texture2D( uCanopy, gp / 61.0 ).g / 0.047, hedge = 1.0 - smoothstep( 2.5, 5.0 + 2.0 * nse, min( ed.x, ed.y ) );
            float copse = max( hedge * step( 0.25, h2 ), step( 0.80, fract( h1 * 7.7 ) ) ); base = mix( base, fcol, ff ); base = mix( base, vec3( 0.026, 0.046, 0.02 ), ff * copse * smoothstep( 0.25, 0.6, nse + 0.2 ) ); }
          #endif
          float wood = smoothstep( 0.10, 0.052, base.g ) * grass * smoothstep( 40.0, 80.0, gd ) * ${forest.toFixed(2)};
          vec2 cq = ( gq${crowns ? ' + vRW.y * vec2( 0.77, 0.64 )' : ''} ) / ${canopy.toFixed(1)}, cdx = dFdx( cq ), cdy = dFdy( cq ); vec3 cn = wood < 0.01 ? vec3( 0.028, 0.047, 0.010 ) : textureGrad( uCanopy, cq, cdx, cdy ).rgb / vec3( 0.028, 0.047, 0.010 );
          det = mix( vec3( 0.88 ), det, 0.62 + 0.15 * far );
          diffuseColor.rgb = base * mix( det * macro, mix( vec3( dot( cn, vec3( 0.333 ) ) ), cn, 0.35 ) * 1.25, wood ); }`)
      .replace('#include <normal_fragment_maps>', `{ vec2 gu = vRW.xz / ${soil.toFixed(2)}, gdx = dFdx( gu ), gdy = dFdy( gu ); float k = ${bump.toFixed(2)} * ( 1.0 - smoothstep( 6.0, 26.0, length( vViewPosition ) ) );
          if ( k > 0.01 ) { vec2 gn = textureGrad( uSoilN, gu, gdx, gdy ).xy * 2.0 - 1.0; normal = normalize( normal + ( viewMatrix * vec4( gn.x * k, 0.0, gn.y * k, 0.0 ) ).xyz ); } }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectSpecular *= 0.25; reflectedLight.directSpecular *= 0.3;');
  });
}
// Cloth: soft folds and a fine knit on vertex-coloured clothes (skin, recognised by its warm colour, is left alone). The
// pattern is fixed to the garment (bind-pose position), so it moves with the arm.
export function clothHook(mat, { fold = 1, knit = 1 } = {}) {
  return chain(mat, sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vClP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vClP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vClP;
      float clothH( vec3 p ) { float w = sin( p.x * 31.0 + 2.0 * sin( p.z * 19.0 ) + p.y * 13.0 ) * sin( p.z * 27.0 + 1.7 * sin( p.y * 23.0 + p.x * 11.0 ) ); return w * w * sign( w ) * 0.0034 * ${fold.toFixed(2)} + 0.0016 * ${fold.toFixed(2)} * sin( p.z * 58.0 + 3.0 * sin( p.x * 24.0 + p.y * 17.0 ) ); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float clM = 1.0 - smoothstep( 1.18, 1.4, vColor.r / max( vColor.g, 1e-3 ) );
          if ( clM > 0.0 ) { float hh = clothH( vClP ); float kn = sin( ( vClP.x + vClP.y ) * 900.0 ) * sin( vClP.z * 1100.0 ) * ${knit.toFixed(2)} * ( 1.0 - smoothstep( 0.35, 1.1, length( vViewPosition ) ) );
            vec3 sx = dFdx( -vViewPosition ), sy = dFdy( -vViewPosition ); vec3 r1 = cross( sy, normal ), r2 = cross( normal, sx ); float dt = dot( sx, r1 );
            vec3 gr = sign( dt ) * ( dFdx( hh ) * r1 + dFdy( hh ) * r2 ); normal = normalize( mix( normal, normalize( abs( dt ) * normal - gr ), clM ) );
            diffuseColor.rgb *= 1.0 + clM * ( 0.07 * kn + 14.0 * hh ); } }`);
  });
}
