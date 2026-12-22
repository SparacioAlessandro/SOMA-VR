// The sky, the clouds, the far landscape and the cloud that crosses the sun, all drawn in one shader from the direction
// of each view ray. Nothing here is a camera-facing sprite: every part is fixed to the world at infinite distance, so it
// stays still when the head turns, tilts or moves, and looks the same to both eyes.
const VS = `varying vec3 vW; void main() { vW = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vW, 1.0 ); gl_Position.z = gl_Position.w; }`;
const FS = `varying vec3 vW;
uniform sampler2D uLut, uClouds, uSunCloud, uPano; uniform vec2 uPanoEl; uniform vec3 uSunDir, uRight, uUp, uCloudPos; uniform float uRot, uDim, uDisk, uPanoOn, uWarm; uniform vec3 uHaze; uniform float uHazeK;
const float PI = 3.14159265;
vec3 dec( vec3 c ) { return c * c * 2.0; }
void main() {
  vec3 d = normalize( vW - cameraPosition ); float el = asin( clamp( d.y, -1.0, 1.0 ) ) * 180.0 / PI, az = atan( d.x, -d.z ), sunAz = atan( uSunDir.x, -uSunDir.z );
  float v = sqrt( max( el, 0.0 ) / 90.0 ), da = abs( mod( az - sunAz + PI, 2.0 * PI ) - PI ) / PI;
  vec3 col = texture2D( uLut, vec2( da, v ) * ( 63.0 / 64.0 ) + 0.5 / 64.0 ).rgb;
  // two copies of the longitude, one with its seam ahead and one behind: use the one that is continuous at this pixel
  float ua = az / ( 2.0 * PI ) + 0.5, ub = fract( ua + 0.5 ) - 0.5; float u = fwidth( ua ) <= fwidth( ub ) + 1e-5 ? ua : ub;
  float c = dot( d, uSunDir ), ang = acos( clamp( c, -1.0, 1.0 ) ) * 180.0 / PI, vis = 1.0;
  vec4 cl = texture2D( uClouds, vec2( u + uRot, v ) ); float ca = cl.a * smoothstep( 0.0, 1.5, el );
  float cc = dot( d, normalize( uCloudPos ) ); vec3 q = d * length( uCloudPos ) / max( cc, 0.2 ) - uCloudPos; vec2 s = vec2( dot( q, uRight ) / 320.0 + 0.5, dot( q, uUp ) / 160.0 + 0.5 );   // a level card, 320 x 160 m at about 600 m
  vec2 inside = step( vec2( 0.004 ), s ) * step( s, vec2( 0.996 ) ); vec4 sc = texture2D( uSunCloud, clamp( s, 0.0, 1.0 ) ); sc.a *= inside.x * inside.y * step( 0.3, cc );
  vis = ( 1.0 - sc.a ) * ( 1.0 - ca );
  vec3 warm = vec3( 1.0, 0.93, 0.80 );
  col += warm * uDisk * ( 0.55 * exp( -ang / 1.6 ) + 0.10 * exp( -ang / 7.0 ) );
  col = mix( col, dec( cl.rgb ), ca ); col = mix( col, dec( sc.rgb ) * ( 1.0 + uDisk * 2.2 * exp( -ang / 4.5 ) * ( 1.0 - sc.a * 0.6 ) ), sc.a );
  col += warm * uDisk * 45.0 * ( 1.0 - smoothstep( 0.27, 0.36, ang ) ) * vis * vis;
  float pv = ( el - uPanoEl.x ) / ( uPanoEl.y - uPanoEl.x ); vec4 pn = texture2D( uPano, vec2( u, clamp( pv, 0.004, 0.996 ) ) ); pn.a *= uPanoOn * ( 1.0 - smoothstep( 0.985, 1.0, pv ) );
  col = mix( col, dec( pn.rgb ), pn.a );
  col = mix( col, uHaze, uHazeK * exp( -max( el, 0.0 ) / 2.2 ) );
  if ( el < uPanoEl.x ) col *= 0.92;
  gl_FragColor = vec4( col * uDim, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) / 255.0;   // breaks up banding
}`;
export const BACKDROPS = { hills: [-3, 9], alpine: [-14, 21], river: [-2, 28] };   // elevation range of each panorama, degrees
export function createSky(THREE, A, SUN_DIR, size = 1000, forLight = false) {
  const path = new THREE.Vector3().crossVectors(SUN_DIR, new THREE.Vector3(0, 1, 0)).normalize(), right = path.clone(), up = new THREE.Vector3(), pos = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  // Same path as in earlier versions: along a level line through the sun, x metres to its right, 6 m lower, 600 m away
  const placeSunCloud = x => { pos.copy(SUN_DIR).multiplyScalar(600).addScaledVector(path, x); pos.y -= 6; right.crossVectors(pos, Y).normalize(); up.crossVectors(right, pos).normalize(); };
  placeSunCloud(260);
  const u = { uLut: { value: A.sky }, uClouds: { value: A.clouds }, uSunCloud: { value: A.suncloud }, uPano: { value: A.hills }, uPanoEl: { value: new THREE.Vector2(...BACKDROPS.hills) },
    uSunDir: { value: SUN_DIR.clone() }, uRight: { value: right }, uUp: { value: up }, uRot: { value: 0 }, uDim: { value: 1 }, uCloudPos: { value: forLight ? new THREE.Vector3(0, -600, 0) : pos }, uDisk: { value: forLight ? 0 : 1 }, uPanoOn: { value: forLight ? 0 : 1 }, uWarm: { value: 0 },
    uHaze: { value: new THREE.Color(1, 0.86, 0.66) }, uHazeK: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, side: THREE.BackSide, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), m); mesh.frustumCulled = false; mesh.renderOrder = 100;   // after the other opaque things, so hidden sky costs nothing
  return { mesh, uniforms: u,
    placeSunCloud,   // offset of the crossing cloud from the sun, in metres at 600 m
    setBackdrop(b) { const o = typeof b === 'string' ? { map: b } : b, k = o.map || 'hills'; u.uPano.value = A[k]; u.uPanoEl.value.set(...BACKDROPS[k]); u.uHazeK.value = o.haze || 0; if (o.hazeColor) u.uHaze.value.setRGB(...o.hazeColor); } };
}
