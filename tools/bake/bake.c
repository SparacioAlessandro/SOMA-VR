// SOMA-VR offline sky and landscape renderer.
//   gcc -O3 -march=native -ffast-math -fopenmp bake.c -o bake -lm && ./bake <out dir> [sky|clouds|alpine|river|hills ...]
// Everything here is at least several hundred metres away, where stereo and head movement give no parallax, so it is
// rendered once and shown fixed at infinity. World axes match the page: +x right, +y up, -z ahead; the sun is at
// azimuth -38 deg (left of ahead), elevation 36 deg.
// Radiance is in the page's own light units (sun irradiance outside the atmosphere = E0), so baked and live parts match.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#define PI 3.14159265358979f
#define D2R (PI / 180.f)
typedef struct { float x, y, z; } v3;
static inline v3 V(float x, float y, float z) { v3 a = { x, y, z }; return a; }
static inline v3 add(v3 a, v3 b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline v3 mul(v3 a, v3 b) { return V(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline v3 sc(v3 a, float s) { return V(a.x * s, a.y * s, a.z * s); }
static inline float dot(v3 a, v3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline v3 norm(v3 a) { return sc(a, 1.f / sqrtf(dot(a, a) + 1e-20f)); }
static inline v3 mixv(v3 a, v3 b, float t) { return add(sc(a, 1 - t), sc(b, t)); }
static inline v3 vexp(v3 a) { return V(expf(a.x), expf(a.y), expf(a.z)); }
static inline float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float ss(float a, float b, float x) { x = clampf((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
static inline float lerp(float a, float b, float t) { return a + (b - a) * t; }
static const float E0 = 4.1f;
static const float SKYGAIN = 1.9f;   // brighter sky than one clean exposure gives: closer to how the adapted eye sees shade
static v3 SUN;

/* ---------- noise ---------- */
static uint8_t P[512]; static float R1[256];
static void seedNoise(uint32_t s) {
  uint8_t p[256]; for (int i = 0; i < 256; i++) p[i] = i;
  for (int i = 255; i > 0; i--) { s = s * 1664525u + 1013904223u; int j = (s >> 16) % (i + 1); uint8_t t = p[i]; p[i] = p[j]; p[j] = t; }
  for (int i = 0; i < 512; i++) P[i] = p[i & 255];
  for (int i = 0; i < 256; i++) { s = s * 1664525u + 1013904223u; R1[i] = (s >> 8) / 16777216.f; }
}
static inline float fade(float t) { return t * t * t * (t * (t * 6 - 15) + 10); }
static inline float grad(int h, float x, float y, float z) { h &= 15; float u = h < 8 ? x : y, v = h < 4 ? y : (h == 12 || h == 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); }
static float pn(float x, float y, float z) {   // gradient noise, about -1..1
  int X = (int)floorf(x), Y = (int)floorf(y), Z = (int)floorf(z); x -= X; y -= Y; z -= Z; X &= 255; Y &= 255; Z &= 255;
  float u = fade(x), v = fade(y), w = fade(z);
  int A = P[X] + Y, AA = P[A & 255] + Z, AB = P[(A + 1) & 255] + Z, B = P[X + 1] + Y, BA = P[B & 255] + Z, BB = P[(B + 1) & 255] + Z;
#define G(i, a, b, c) grad(P[(i) & 255], a, b, c)
  return lerp(lerp(lerp(G(AA, x, y, z), G(BA, x - 1, y, z), u), lerp(G(AB, x, y - 1, z), G(BB, x - 1, y - 1, z), u), v),
              lerp(lerp(G(AA + 1, x, y, z - 1), G(BA + 1, x - 1, y, z - 1), u), lerp(G(AB + 1, x, y - 1, z - 1), G(BB + 1, x - 1, y - 1, z - 1), u), v), w);
}
static float fbm(float x, float y, float z, int o) { float s = 0, a = .5f; for (int i = 0; i < o; i++) { s += a * pn(x, y, z); a *= .5f; x = x * 2.03f + 7.1f; y = y * 2.03f + 3.7f; z = z * 2.03f + 1.3f; } return s; }
static float worley(float x, float y, float z) {   // 1 at cell points, falls to 0
  int X = (int)floorf(x), Y = (int)floorf(y), Z = (int)floorf(z); float m = 9;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
    int h = P[(P[(P[(X + i) & 255] + Y + j) & 255] + Z + k) & 255];
    float dx = X + i + R1[h] - x, dy = Y + j + R1[(h + 57) & 255] - y, dz = Z + k + R1[(h + 131) & 255] - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d;
  }
  return 1 - clampf(sqrtf(m), 0, 1);
}
static float wfbm(float x, float y, float z) { return worley(x, y, z) * .625f + worley(x * 2.1f, y * 2.1f, z * 2.1f) * .25f + worley(x * 4.3f, y * 4.3f, z * 4.3f) * .125f; }

/* ---------- atmosphere (single scattering plus Hillaire's multiple-scattering term), km ---------- */
#define RG 6360.f
#define RT 6460.f
static const v3 bR = { 5.802e-3f, 13.558e-3f, 33.1e-3f }, bO = { .650e-3f, 1.881e-3f, .085e-3f };
static float MIE = 1.5f;
static inline v3 ext(float h, v3 *sR, float *sM) {
  float r = expf(-h / 8.f), m = expf(-h / 1.2f) * MIE, o = fmaxf(0, 1 - fabsf(h - 25) / 15);
  *sR = sc(bR, r); *sM = 3.996e-3f * m; return add(add(*sR, V(8.396e-3f * m, 8.396e-3f * m, 8.396e-3f * m)), sc(bO, o));
}
static float rayTop(float r, float mu) { return -r * mu + sqrtf(fmaxf(0, r * r * (mu * mu - 1) + RT * RT)); }
static int hitsGround(float r, float mu) { return mu < 0 && r * r * (mu * mu - 1) + RG * RG >= 0; }
static float rayGround(float r, float mu) { return -r * mu - sqrtf(fmaxf(0, r * r * (mu * mu - 1) + RG * RG)); }
static v3 transTop(float r, float mu) {
  if (hitsGround(r, mu)) return V(0, 0, 0);
  float d = rayTop(r, mu), n = 40; v3 od = V(0, 0, 0), a; float b;
  for (int i = 0; i < n; i++) { float t = d * (i + .5f) / n, rr = sqrtf(r * r + t * t + 2 * r * mu * t); od = add(od, sc(ext(rr - RG, &a, &b), d / n)); }
  return vexp(sc(od, -1));
}
#define TN 64
static v3 TL[TN][TN];
static v3 trans(float r, float mu) { float a = clampf((r - RG) / (RT - RG), 0, 1), u = sqrtf(a) * (TN - 1), v = clampf((mu + .2f) / 1.2f, 0, 1) * (TN - 1); int i = u, j = v; if (i > TN - 2) i = TN - 2; if (j > TN - 2) j = TN - 2; u -= i; v -= j; return mixv(mixv(TL[i][j], TL[i + 1][j], u), mixv(TL[i][j + 1], TL[i + 1][j + 1], u), v); }
#define MN 24
static v3 ML[MN][MN];
static v3 msLookup(float r, float mu) { float u = clampf((r - RG) / (RT - RG), 0, 1) * (MN - 1), v = clampf(mu * .5f + .5f, 0, 1) * (MN - 1); int i = u, j = v; if (i > MN - 2) i = MN - 2; if (j > MN - 2) j = MN - 2; u -= i; v -= j; return mixv(mixv(ML[i][j], ML[i + 1][j], u), mixv(ML[i][j + 1], ML[i + 1][j + 1], u), v); }
static void initAtmo(void) {
  for (int i = 0; i < TN; i++) for (int j = 0; j < TN; j++) { float a = (float)i / (TN - 1); TL[i][j] = transTop(RG + a * a * (RT - RG) + .001f, (float)j / (TN - 1) * 1.2f - .2f); }
  #pragma omp parallel for
  for (int i = 0; i < MN; i++) for (int j = 0; j < MN; j++) {
    float r = RG + (float)i / (MN - 1) * (RT - RG - .1f) + .02f, mus = (float)j / (MN - 1) * 2 - 1; v3 L2 = V(0, 0, 0), F = V(0, 0, 0); int N = 8;
    for (int a = 0; a < N; a++) for (int b = 0; b < N; b++) {
      float ct = 1 - 2 * (a + .5f) / N, ph = 2 * PI * (b + .5f) / N, st = sqrtf(1 - ct * ct); int g = hitsGround(r, ct); float d = g ? rayGround(r, ct) : rayTop(r, ct); int S = 20; v3 T = V(1, 1, 1);
      for (int k = 0; k < S; k++) {
        float t = d * (k + .5f) / S, rr = sqrtf(r * r + t * t + 2 * r * ct * t), ms = (r * mus + t * (ct * mus + st * cosf(ph) * sqrtf(1 - mus * mus))) / rr; v3 sR; float sM; v3 e = ext(rr - RG, &sR, &sM), sct = add(sR, V(sM, sM, sM)), dT = vexp(sc(e, -d / S));
        v3 w = mul(T, V((1 - dT.x) / e.x, (1 - dT.y) / e.y, (1 - dT.z) / e.z)); L2 = add(L2, sc(mul(mul(w, sct), trans(rr, ms)), 1 / (4 * PI))); F = add(F, mul(w, sct)); T = mul(T, dT);
      }
      if (g) { float t = d, rr = RG, ms = (r * mus + t * (ct * mus + st * cosf(ph) * sqrtf(1 - mus * mus))) / rr; L2 = add(L2, sc(mul(T, trans(rr + .001f, ms)), fmaxf(0, ms) * .15f / PI)); }
    }
    L2 = sc(L2, 1.f / (N * N)); F = sc(F, 1.f / (N * N)); ML[i][j] = V(L2.x / (1 - F.x), L2.y / (1 - F.y), L2.z / (1 - F.z));
  }
}
static float phR(float c) { return 3 / (16 * PI) * (1 + c * c); }
static float phM(float c) { float g = .78f, g2 = g * g; return 3 / (8 * PI) * (1 - g2) * (1 + c * c) / ((2 + g2) * powf(1 + g2 - 2 * g * c, 1.5f)); }
// radiance along a ray from height h0 over distance dmax (km; <= 0: to space); T returns the transmittance
static v3 inscatter(float h0, v3 dir, float dmax, v3 *Tout) {
  float r = RG + h0, mu = dir.y, d = hitsGround(r, mu) ? rayGround(r, mu) : rayTop(r, mu); if (dmax > 0 && dmax < d) d = dmax;
  float c = dot(dir, SUN), pR = phR(c), pM = phM(c); v3 L = V(0, 0, 0), T = V(1, 1, 1); int S = 48; float t0 = 0;
  for (int k = 0; k < S; k++) {
    float q = (k + 1.f) / S, t1 = d * q * q, t = (t0 + t1) * .5f, dt = t1 - t0; t0 = t1;
    float rr = sqrtf(r * r + t * t + 2 * r * mu * t), ms = (r * SUN.y + t * c) / rr; v3 sR; float sM; v3 e = ext(rr - RG, &sR, &sM), dT = vexp(sc(e, -dt)), w = mul(T, V((1 - dT.x) / e.x, (1 - dT.y) / e.y, (1 - dT.z) / e.z));
    v3 src = add(mul(add(sc(sR, pR), V(sM * pM, sM * pM, sM * pM)), trans(rr, ms)), mul(add(sR, V(sM, sM, sM)), msLookup(rr, ms)));
    L = add(L, mul(w, src)); T = mul(T, dT);
  }
  if (Tout) *Tout = T; return sc(L, E0 * SKYGAIN);
}
static v3 dirAE(float az, float el) { return V(sinf(az) * cosf(el), sinf(el), -cosf(az) * cosf(el)); }
static v3 skyAmb;   // mean sky radiance over the upper hemisphere (cosine weighted)
static v3 sunE;     // sun irradiance at the ground (normal to the beam)
static void initLight(float h) {
  sunE = sc(trans(RG + h, SUN.y), E0); v3 s = V(0, 0, 0); float w = 0;
  for (int i = 0; i < 12; i++) for (int j = 0; j < 24; j++) { float el = (i + .5f) / 12 * PI / 2, az = j / 24.f * 2 * PI, q = sinf(el) * cosf(el); s = add(s, sc(inscatter(h, dirAE(az, el), 0, 0), q)); w += q; }
  skyAmb = sc(s, 1 / w); fprintf(stderr, "sun %.2f %.2f %.2f  sky mean %.3f %.3f %.3f\n", sunE.x, sunE.y, sunE.z, skyAmb.x, skyAmb.y, skyAmb.z);
}
static FILE *openOut(const char *dir, const char *n) { char p[512]; snprintf(p, 512, "%s/%s", dir, n); FILE *f = fopen(p, "wb"); if (!f) { perror(p); exit(1); } return f; }

/* ---------- clouds: fair-weather cumulus volume plus thin cirrus ---------- */
#define CX 800
#define CY 80
static const float CELL = .03f, CB = 1.35f;                // km; domain 24 x 24 x 2.4 km around the viewer, repeated beyond
static float *DEN, *LIT;
static float vol(const float *A, float x, float y, float z) {
  float fx = x / CELL + CX * .5f - .5f, fz = z / CELL + CX * .5f - .5f, fy = (y - CB) / CELL - .5f; if (fy < 0 || fy >= CY - 1) return 0;
  int X = (int)floorf(fx), Z = (int)floorf(fz), Y = (int)fy; fx -= X; fz -= Z; fy -= Y; int X0 = ((X % CX) + CX) % CX, X1 = (X0 + 1) % CX, Z0 = ((Z % CX) + CX) % CX, Z1 = (Z0 + 1) % CX;
#define AT(i, j, k) A[((size_t)(k) * CX + (i)) * CY + (j)]
  float a = lerp(lerp(AT(X0, Y, Z0), AT(X1, Y, Z0), fx), lerp(AT(X0, Y, Z1), AT(X1, Y, Z1), fx), fz), b = lerp(lerp(AT(X0, Y + 1, Z0), AT(X1, Y + 1, Z0), fx), lerp(AT(X0, Y + 1, Z1), AT(X1, Y + 1, Z1), fx), fz);
  return lerp(a, b, fy);
}
static void buildClouds(void) {
  DEN = malloc((size_t)CX * CX * CY * 4); LIT = malloc((size_t)CX * CX * CY * 4);
  float dom = CX * CELL;
  #pragma omp parallel for schedule(dynamic, 8)
  for (int k = 0; k < CX; k++) for (int i = 0; i < CX; i++) {
    float x = (i + .5f - CX * .5f) * CELL, z = (k + .5f - CX * .5f) * CELL;
    // coverage: scattered cells of different size; wraps at the domain edge
    float e = fmaxf(fabsf(x), fabsf(z)) / (dom * .5f), n = fbm(x * .21f + 5, 0, z * .21f + 9, 2) * 1.15f + .75f * (worley(x * .36f + 3, .5f, z * .36f + 1) - .52f) + .25f * fbm(x * 1.1f, 3, z * 1.1f, 3);
    float cov = ss(.05f, .50f, n) * (1 - ss(.9f, 1.f, e));
    // keep the sun and the sky it crosses clear: the scripted cloud must be the only one that dims it
    float d = sqrtf(x * x + z * z), az = atan2f(x, -z) / D2R, el = atan2f(1.9f, d) / D2R;
    cov *= 1 - (ss(-66, -54, az) * (1 - ss(-10, 4, az))) * ss(15, 21, el) * (1 - ss(58, 68, el));
    cov *= ss(1.5f, 4.2f, d);                                // nothing directly overhead
    float top = .12f + 1.05f * powf(cov, 1.15f);             // cloud depth, km
    for (int j = 0; j < CY; j++) {
      float y = (j + .5f) * CELL, h = y / top, v = 0;
      if (cov > .01f && h < 1.15f) {
        float prof = ss(0, .07f, h) * (1 - ss(.25f, 1.08f, h)), w = wfbm(x * 1.9f, y * 2.1f, z * 1.9f), p = fbm(x * 3.1f, y * 3.1f, z * 3.1f, 4);
        float b = powf(cov, .7f) * prof * 1.35f + (w - .5f) * 1.05f + p * .35f - .50f; v = clampf(b * 1.9f, 0, 1);
      }
      DEN[((size_t)k * CX + i) * CY + j] = v;
    }
  }
  // sun optical depth per cell
  #pragma omp parallel for schedule(dynamic, 8)
  for (int k = 0; k < CX; k++) for (int i = 0; i < CX; i++) for (int j = 0; j < CY; j++) {
    size_t q = ((size_t)k * CX + i) * CY + j; float x = (i + .5f - CX * .5f) * CELL, z = (k + .5f - CX * .5f) * CELL, y = CB + (j + .5f) * CELL, od = 0, st = .04f, t = st * .6f;
    if (j > 0 && DEN[q] <= 0 && DEN[q - 1] <= 0 && (j + 1 >= CY || DEN[q + 1] <= 0)) { LIT[q] = 0; }
    for (int s = 0; s < 18; s++) { od += vol(DEN, x + SUN.x * t, y + SUN.y * t, z + SUN.z * t) * st; t += st; st *= 1.16f; if (y + SUN.y * t > CB + CY * CELL) break; }
    LIT[q] = od;
  }
}
float sunCloudDen(float, float, float);
static float hg(float c, float g) { return (1 - g * g) / (4 * PI * powf(1 + g * g - 2 * g * c, 1.5f)); }
static void clouds(const char *out) {
  buildClouds(); fprintf(stderr, "cloud volume done\n");
  const int W = 4096, H = 1024; const float SIG = 34; float *I = calloc((size_t)W * H * 4, 4);
  #pragma omp parallel for schedule(dynamic, 4)
  for (int py = 0; py < H; py++) for (int px = 0; px < W; px++) {
    float v = 1 - (py + .5f) / H, el = 90 * v * v * D2R, az = ((px + .5f) / W * 2 - 1) * PI; v3 D = dirAE(az, el); if (el < .8f * D2R) continue;
    float c = dot(D, SUN), t0 = CB / D.y, t1 = (CB + CY * CELL) / D.y; if (t0 > 45) continue; if (t1 > 60) t1 = 60;
    v3 L = V(0, 0, 0); float T = 1, dm = 0, dw = 0, t = t0; float jit = R1[(px * 7 + py * 113) & 255];
    v3 skyC = inscatter(.05f, D, 0, 0), up = skyAmb, dn = V(.09f, .12f, .07f);   // light from above, and bounced off green land below
    t += jit * .02f;
    while (t < t1 && T > .01f) {
      float st = clampf(t * .0035f, .012f, .06f); v3 p = sc(D, t); float d = vol(DEN, p.x, p.y, p.z);
      if (d <= 0) { t += st * 1.6f; continue; }
      float fr = 1 - ss(12, 30, t);                          // fine billows, faded where they would be sub-pixel
      float w = wfbm(p.x * 5.5f, p.y * 5.5f, p.z * 5.5f), f = fr > 0 ? wfbm(p.x * 17, p.y * 17, p.z * 17) - .45f : 0;
      d = clampf(d * 1.35f - (1.15f - d) * ((.70f - w) * 1.25f - f * .55f * fr), 0, 1);
      if (d > .002f) {
        float od = vol(LIT, p.x, p.y, p.z) * SIG, hh = clampf((p.y - CB) / 1.1f, 0, 1), s = 0, a = 1, b = 1, g = 1;
        for (int o = 0; o < 4; o++) { s += a * (.72f * hg(c, .72f * g) + .28f * hg(c, -.28f * g)) * expf(-od * b); a *= .62f; b *= .32f; g *= .55f; }   // multiple-scattering octaves
        float pow_ = 1 - .55f * expf(-(od + d * 2.0f) * 2.2f);
        v3 src = add(sc(sunE, s * pow_ * 2.5f), add(sc(up, (.42f + .45f * hh)), sc(dn, .55f * (1 - hh))));
        float dT = expf(-d * SIG * st); L = add(L, sc(src, T * (1 - dT))); float q = T * (1 - dT); dm += q * t; dw += q; T *= dT;
      }
      t += st;
    }
    float A = 1 - T;
    if (dw > 0) {   // haze between the viewer and the cloud
      float dist = dm / dw; v3 Ta; v3 in = inscatter(.05f, D, dist, &Ta); L = add(mul(L, Ta), sc(in, A)); float far = 1 - ss(13, 36, dist); L = sc(L, far); A *= far;
    }
    // cirrus, 9 km up, behind the cumulus: wind-drawn streaks
    { float tc = 9 / fmaxf(.03f, D.y), x = D.x * tc, z = D.z * tc, r = tc < 90 ? 1 - ss(35, 85, tc) : 0; if (r > 0) {
        float wx = x * .8f + z * .6f, wz = -x * .6f + z * .8f, q = fbm(wx * .035f, 1.5f, wz * .07f, 3) * 2.2f, m = fbm(wx * .06f + q * .5f, 4.f, wz * .36f + q, 6);
        float dns = ss(-.02f, .5f, m + .5f * fbm(wx * .03f + 9, 2, wz * .03f, 2)), daz = fabsf(az / D2R + 32), clr = 1 - (1 - ss(18, 40, daz)) * ss(12, 24, el / D2R) * (1 - ss(60, 75, el / D2R));
        float a = dns * dns * .42f * r * clr; v3 cc = add(sc(sunE, .12f + .25f * hg(c, .6f)), sc(up, .3f)); L = add(L, sc(cc, a * (1 - A))); A = A + (1 - A) * a * .75f; } }
    float *o = I + ((size_t)py * W + px) * 4; o[0] = L.x; o[1] = L.y; o[2] = L.z; o[3] = A; (void)skyC;
  }
  FILE *f = openOut(out, "clouds.f32"); fwrite(I, 16, (size_t)W * H, f); fclose(f); fprintf(stderr, "clouds %dx%d\n", W, H);
  // the cloud that crosses the sun: one cumulus seen from below, drawn in its own patch (2:1)
  { const int w = 1024, h = 512; float *J = calloc((size_t)w * h * 4, 4);
    #pragma omp parallel for schedule(dynamic, 4)
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
      float X = (x + .5f) / w * 2 - 1, Y = 1 - (y + .5f) / h * 2, T = 1; v3 L = V(0, 0, 0); const int S = 90;
      for (int s = 0; s < S && T > .01f; s++) {
        float Z = (s + R1[(x * 7 + y * 113) & 255]) / S * 2 - 1;

        float d = sunCloudDen(X, Y, Z); if (d <= .003f) continue;
        float od = 0; for (int q = 1; q <= 6; q++) od += sunCloudDen(X, Y + q * .03f, Z + q * .07f) * .076f;   // the sun is behind it, a little above
        od *= 15; float ed = expf(-od * .9f), sct = .55f * expf(-od * 2.2f) + .34f * ed + .2f * expf(-od * .28f), dT = expf(-d * 15 * 2.f / S);
        v3 src = add(sc(sunE, sct * .62f), sc(skyAmb, 1.0f + .3f * Y)); L = add(L, sc(src, T * (1 - dT))); T *= dT;
      }
      float *o = J + (y * w + x) * 4; o[0] = L.x; o[1] = L.y; o[2] = L.z; o[3] = 1 - T;
    }
    f = openOut(out, "suncloud.f32"); fwrite(J, 16, (size_t)w * h, f); fclose(f); fprintf(stderr, "sun cloud\n"); }
}
float sunCloudDen(float x, float y, float z) {
  float ex = x / .84f, ey = (y + .12f) / (y > -.12f ? .62f : .3f), ez = z / .8f, r = sqrtf(ex * ex + ey * ey + ez * ez); if (r > 1.25f) return 0;
  float w = wfbm(x * 2.6f + 3, y * 1.5f + 7, z * 2.3f), f = fbm(x * 7, y * 4, z * 7, 4), w2 = wfbm(x * 7.5f, y * 4.2f, z * 7);
  float d = 1.02f - r + (w - .55f) * .95f + f * .32f - (.6f - w2) * .3f; return clampf(d * 3.2f, 0, 1) * (1 - ss(.86f, .99f, fabsf(x))) * (1 - ss(.8f, .98f, fabsf(y)));
}

/* ---------- terrain panoramas ---------- */
#define HN 2048
static float HC;            // cell size, m
static float *HM, *SH, *AO; // height, sun visibility, ambient occlusion
static inline float hAt(const float *A, float x, float z) {
  float fx = x / HC + HN * .5f, fz = z / HC + HN * .5f; int X = (int)floorf(fx), Z = (int)floorf(fz); fx -= X; fz -= Z; X &= HN - 1; Z &= HN - 1; int X1 = (X + 1) & (HN - 1), Z1 = (Z + 1) & (HN - 1);
  return lerp(lerp(A[Z * HN + X], A[Z * HN + X1], fx), lerp(A[Z1 * HN + X], A[Z1 * HN + X1], fx), fz);
}
static float ridged(float x, float z, int o) { float s = 0, a = .5f, w = 1; for (int i = 0; i < o; i++) { float n = 1 - fabsf(pn(x, 3.3f + i, z)) * 1.7f; n = clampf(n, 0, 1); n *= n; n *= w; w = clampf(n * 1.8f, 0, 1); s += n * a; a *= .5f; float t = x * 1.62f + z * 1.2f; z = -x * 1.2f + z * 1.62f + 4.7f; x = t + 2.9f; } return s; }
static void erode(int drops, uint32_t seed, float cap) {   // droplet erosion: cuts gullies, builds fans
  static float bw[49]; int br = 3; float bs = 0; for (int j = -br; j <= br; j++) for (int i = -br; i <= br; i++) { float w = fmaxf(0, br - sqrtf(i * i + j * j)); bw[(j + br) * 7 + i + br] = w; bs += w; } for (int i = 0; i < 49; i++) bw[i] /= bs;
  uint32_t s = seed; const int m = HN - 1;
  for (int n = 0; n < drops; n++) {
    s = s * 1664525u + 1013904223u; float x = (s >> 8) / 16777216.f * HN; s = s * 1664525u + 1013904223u; float z = (s >> 8) / 16777216.f * HN, dx = 0, dz = 0, sp = 1, wa = 1, sed = 0;
    for (int k = 0; k < 70; k++) {
      int X = (int)x, Z = (int)z; float u = x - X, v = z - Z; int a = (Z & m) * HN + (X & m), b = (Z & m) * HN + ((X + 1) & m), c = ((Z + 1) & m) * HN + (X & m), d = ((Z + 1) & m) * HN + ((X + 1) & m);
      float h = lerp(lerp(HM[a], HM[b], u), lerp(HM[c], HM[d], u), v), gx = lerp(HM[b] - HM[a], HM[d] - HM[c], v), gz = lerp(HM[c] - HM[a], HM[d] - HM[b], u); dx = dx * .1f - gx * .9f; dz = dz * .1f - gz * .9f; float l = sqrtf(dx * dx + dz * dz); if (l < 1e-6f) break; dx /= l; dz /= l; x += dx; z += dz; if (x < 0) x += HN; if (z < 0) z += HN; if (x >= HN) x -= HN; if (z >= HN) z -= HN;
      int X2 = (int)x, Z2 = (int)z; float u2 = x - X2, v2 = z - Z2, h2 = lerp(lerp(HM[(Z2 & m) * HN + (X2 & m)], HM[(Z2 & m) * HN + ((X2 + 1) & m)], u2), lerp(HM[((Z2 + 1) & m) * HN + (X2 & m)], HM[((Z2 + 1) & m) * HN + ((X2 + 1) & m)], u2), v2), dh = h2 - h;
      float C = fmaxf(-dh / HC, .01f) * sp * wa * cap;
      if (sed > C || dh > 0) { float dep = dh > 0 ? fminf(dh, sed) : (sed - C) * .3f; sed -= dep; HM[a] += dep * (1 - u) * (1 - v); HM[b] += dep * u * (1 - v); HM[c] += dep * (1 - u) * v; HM[d] += dep * u * v; }
      else { float er = fminf((C - sed) * .3f, -dh); for (int j = -br; j <= br; j++) for (int i = -br; i <= br; i++) HM[((Z + j) & m) * HN + ((X + i) & m)] -= er * bw[(j + br) * 7 + i + br]; sed += er; }
      sp = sqrtf(fmaxf(0, sp * sp - dh / HC * 4)); if (sp > 6) sp = 6; wa *= .985f;
    }
  }
}
typedef struct { const char *name; int kind; float eye, cell, elLo, elHi; int W, Hh; uint32_t seed; } Pano;   // kind 0 alpine view, 1 valley floor, 2 wooded hills
static void terrain(const Pano *p, const char *out) {
  seedNoise(p->seed); HC = p->cell; float L = HN * HC;
  HM = malloc((size_t)HN * HN * 4); SH = malloc((size_t)HN * HN * 4); AO = malloc((size_t)HN * HN * 4);
  #pragma omp parallel for
  for (int k = 0; k < HN; k++) for (int i = 0; i < HN; i++) {
    float x = (i - HN * .5f) * HC, z = (k - HN * .5f) * HC, d = sqrtf(x * x + z * z), X = x / 1000, Z = z / 1000, h, e = fmaxf(fabsf(x), fabsf(z)) / (L * .5f), wr = 1 - ss(.86f, 1, e);
    float wx = X + .55f * fbm(X * .35f, 1, Z * .35f, 3), wz = Z + .55f * fbm(X * .35f + 5, 2, Z * .35f, 3);
    if (p->kind == 2) {
      float r = ss(350, 2600, d); h = (fbm(wx * .55f + 4, 0, wz * .55f, 5) * .9f + .34f) * 330 * r + fbm(X * 2.2f, 7, Z * 2.2f, 4) * 38 * r - 26 * (1 - r); h += 150 * ss(3500, 9000, d) * (.5f + fbm(X * .2f, 3, Z * .2f, 3));
    } else {
      float in = p->kind == 0 ? 900 : 500, ou = p->kind == 0 ? 6200 : 5200, r = ss(in, ou, d), m = ridged(wx * .2f + 1.7f, wz * .2f + .4f, 7), big = .55f + .75f * (fbm(X * .11f + 2, 0, Z * .11f + 8, 2) + .35f);
      if (p->kind == 1) { float ax = fabsf(z + 40 + 120 * sinf(X * .8f)) / 1000, along = ss(.25f, 1.9f, ax); r *= .25f + .75f * along; }   // the river runs left to right through a valley
      h = 1050 + 2650 * powf(m, 1.25f) * big * (.12f + .88f * r) * r + 220 * fbm(X * .9f, 5, Z * .9f, 5) * r;
      if (p->kind == 1) h = 1050 + (h - 1050) * .62f;
      if (p->kind == 0) h -= 260 * ss(200, 1200, d) * (1 - ss(1500, 3800, d));                       // the valley below the viewpoint
    }
    HM[k * HN + i] = lerp(p->kind == 2 ? 60 : 1500, h, wr);
  }
  erode(p->kind == 2 ? 260000 : 2200000, 99 + p->seed, p->kind == 2 ? 2.5f : 7.f); fprintf(stderr, "%s: eroded\n", p->name);
  // sun visibility (soft) and ambient occlusion from the horizon in 8 directions
  #pragma omp parallel for
  for (int k = 0; k < HN; k++) for (int i = 0; i < HN; i++) {
    float x = (i - HN * .5f) * HC, z = (k - HN * .5f) * HC, h = HM[k * HN + i], vis = 1, hl = sqrtf(SUN.x * SUN.x + SUN.z * SUN.z), sl = SUN.y / hl, t = HC * 1.5f;
    for (int s = 0; s < 90; s++) { float q = hAt(HM, x + SUN.x / hl * t, z + SUN.z / hl * t), g = (h + sl * t + 4 - q) / t; vis = fminf(vis, ss(-.012f, .02f, g)); if (vis <= 0 || h + sl * t > 4200) break; t *= 1.055f; t += HC * .3f; }
    float ao = 0; for (int a = 0; a < 8; a++) { float ca = cosf(a * PI / 4), sa = sinf(a * PI / 4), mx = 0, tt = HC * 2; for (int s = 0; s < 9; s++) { float g = (hAt(HM, x + ca * tt, z + sa * tt) - h) / tt; if (g > mx) mx = g; tt *= 1.7f; } ao += 1 - mx / sqrtf(1 + mx * mx); }
    SH[k * HN + i] = vis; AO[k * HN + i] = ao / 8;
  }
  const int W = p->W, H = p->Hh, SSX = 2, SSY = 3; float *I = calloc((size_t)W * H * 4, 4); float eye = p->kind == 2 ? HM[HN / 2 * HN + HN / 2] + p->eye : 1050 + p->eye, eh = p->kind == 2 ? .1f : eye / 1000;
  v3 amb = skyAmb;
  #pragma omp parallel for schedule(dynamic, 16)
  for (int px = 0; px < W; px++) {
    float *col = calloc(H * SSY * 4, 4);
    for (int sx = 0; sx < SSX; sx++) {
      float az = ((px + (sx + .5f) / SSX) / W * 2 - 1) * PI, ca = -cosf(az), sa = sinf(az), hor = p->elLo; memset(col, 0, H * SSY * 16); float d = p->kind == 2 ? 520 : p->kind == 1 ? 420 : 300;
      while (d < 46000 && hor < p->elHi) {
        float x = sa * d, z = ca * d, h = hAt(HM, x, z), eps = fmaxf(HC, d * .0009f), hx = hAt(HM, x + eps, z) - hAt(HM, x - eps, z), hz = hAt(HM, x, z + eps) - hAt(HM, x, z - eps); v3 N = norm(V(-hx, 2 * eps, -hz)); float slope = 1 - N.y, X = x / 1000, Z = z / 1000, lod = 1 - ss(5000, 14000, d);
        // cover
        float nz = fbm(X * 2.1f, 11, Z * 2.1f, 4), fine = fbm(X * 24, 13, Z * 24, 4), forest, tree = 0;
        if (p->kind == 2) forest = ss(-.04f, .06f, nz + fbm(X * .8f + 3, 2, Z * .8f, 2) * .8f + slope * 1.2f - .02f); else forest = (1 - ss(1780, 2020, h + nz * 420)) * (1 - ss(.24f, .40f, slope + fine * .12f)) * ss(-.30f, -.12f, nz + slope * .9f - .02f);
        if (forest > .02f) { float fq = p->kind == 2 ? 105 : 92, c = worley(X * fq, 5, Z * fq), c2 = pn(X * 40, 1, Z * 40); if (p->kind == 2) c = sqrtf(clampf(c * 1.25f, 0, 1)); tree = forest * (p->kind == 2 ? 12 : 19) * (.35f + .65f * c) * (.75f + .5f * (c2 * .5f + .5f)); if (p->kind) tree *= ss(p->kind == 2 ? 560 : 460, p->kind == 2 ? 1300 : 1200, d); }
        float cur = h - d * d / (2 * 6371000.f), el = atan2f(cur + tree - eye, d) / D2R;
        if (el > hor) {
          v3 alb, rock = mixv(V(.205f, .195f, .185f), V(.33f, .315f, .29f), clampf(.5f + 1.3f * fbm(X * 6, h * .012f, Z * 6, 5), 0, 1));
          rock = sc(rock, 1.10f + .20f * clampf(.5f + pn(X * 1.5f + h * .003f, h * .035f, Z * 1.5f), 0, 1));                                           // bedding
          v3 grass = mixv(V(.075f, .105f, .032f), V(.16f, .15f, .062f), clampf(.45f + nz * 1.4f + ss(1500, 2300, h) * .5f, 0, 1)), wood = mixv(V(.040f, .070f, .028f), V(.100f, .135f, .048f), clampf(.5f + fine * 1.6f, 0, 1));
          if (p->kind == 2) { float fl = worley(X * 3.1f, 9, Z * 3.1f), id = pn(X * 1.7f, 3, Z * 1.7f) * 1.4f; grass = mixv(V(.085f, .125f, .035f), V(.21f, .185f, .085f), clampf(.45f + id * .8f + fl * .15f, 0, 1)); }
          float rk = p->kind == 2 ? 0 : clampf(ss(.20f, .36f, slope + fine * .13f) + ss(2050, 2500, h + nz * 300) * .8f, 0, 1), snow = p->kind == 2 ? 0 : ss(1950, 2350, h + nz * 520 + N.z * 160) * (1 - ss(.36f, .62f, slope + fine * .16f));
          alb = mixv(mixv(grass, rock, rk), wood, forest); alb = mixv(alb, V(.80f, .83f, .87f), snow);
          // small-scale relief that the grid cannot hold
          float b = (rk * .55f + forest * .5f) * (.35f + .65f * lod) * (1 - snow * .75f), f1 = 40, bx = fbm(X * f1 + .01f, 21, Z * f1 + h * .02f, 3) - fbm(X * f1 - .35f, 21, Z * f1 + h * .02f, 3), bz = fbm(X * f1, 22, Z * f1 + .35f + h * .02f, 3) - fbm(X * f1, 22, Z * f1 - .01f + h * .02f, 3); N = norm(add(N, V(bx * b * 1.6f, 0, bz * b * 1.6f)));
          float nl = fmaxf(0, dot(N, SUN)), vis = hAt(SH, x, z), ao = hAt(AO, x, z); if (forest > 0) ao *= 1 - .45f * forest * (1 - tree / (forest * 17 + .01f));
          v3 lit = add(sc(sunE, nl * vis / PI), sc(amb, ao * (1.0f + .5f * N.y))); lit = add(lit, sc(V(.05f, .06f, .035f), ao * (1 - N.y)));  v3 C = mul(alb, lit);
          v3 T, in = inscatter(eh, norm(V(sa, (cur + tree - eye) / d, ca)), d / 1000 * 1.25f, &T); C = add(mul(C, T), in);
          int r0 = (int)ceilf((p->elHi - el) / (p->elHi - p->elLo) * H * SSY - .5f), r1 = (int)ceilf((p->elHi - hor) / (p->elHi - p->elLo) * H * SSY - .5f); if (r0 < 0) r0 = 0; if (r1 > H * SSY) r1 = H * SSY;
          for (int r = r0; r < r1; r++) { col[r * 4] = C.x; col[r * 4 + 1] = C.y; col[r * 4 + 2] = C.z; col[r * 4 + 3] = 1; } hor = el;
        }
        d += fmaxf(1.6f, d * .00055f);
      }
      for (int y = 0; y < H; y++) for (int s = 0; s < SSY; s++) for (int c = 0; c < 4; c++) I[((size_t)y * W + px) * 4 + c] += col[(y * SSY + s) * 4 + c] / (SSX * SSY);
    }
    free(col);
  }
  char n[64]; snprintf(n, 64, "%s.f32", p->name); FILE *f = openOut(out, n); fwrite(I, 16, (size_t)W * H, f); fclose(f); fprintf(stderr, "%s %dx%d eye %.0f\n", p->name, W, H, eye); free(I); free(HM); free(SH); free(AO);
}

int main(int argc, char **argv) {
  const char *out = argc > 1 ? argv[1] : "."; SUN = dirAE(-38 * D2R, 36 * D2R); seedNoise(7); initAtmo(); initLight(.3f);
#define WANT(s) (argc < 3 || ({ int w_ = 0; for (int q_ = 2; q_ < argc; q_++) if (!strcmp(argv[q_], s)) w_ = 1; w_; }))
  if (WANT("sky")) {   // sky radiance table: u = |azimuth from the sun| 0..180 deg, v: elevation = 90 v^2
    const int W = 64, H = 64; FILE *f = openOut(out, "sky.f32"); for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { float v = (float)j / (H - 1), az = -38 * D2R + (float)i / (W - 1) * PI; v3 c = inscatter(.3f, dirAE(az, fmaxf(90 * v * v, .15f) * D2R), 0, 0); float o[4] = { c.x, c.y, c.z, 1 }; fwrite(o, 16, 1, f); } fclose(f);
    fprintf(stderr, "sky table: zenith %.3f, horizon opposite the sun %.3f\n", inscatter(.3f, V(0, 1, 0), 0, 0).z, inscatter(.3f, dirAE(142 * D2R, .5f * D2R), 0, 0).z);
  }
  if (WANT("clouds")) clouds(out);
  Pano ps[] = { { "alpine", 0, 330, 12, -14, 21, 8192, 820, 21 }, { "river", 1, 6, 10, -2, 28, 8192, 704, 58 }, { "hills", 2, 9, 9, -3, 9, 8192, 288, 33 } };
  for (int i = 0; i < 3; i++) if (WANT(ps[i].name)) terrain(&ps[i], out);
  return 0;
}
