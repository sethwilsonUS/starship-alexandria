// Alexandria – parametric orbital library. Positive X bow; positive Y zenith.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <simd/simd.h>
#include <vector>
using namespace std;
using V = simd_float3;
using W = simd_float4;
using simd::cross;
using simd::dot;
using simd::normalize;
constexpr float PI = M_PI, TAU = PI * 2;
uint32_t seed = 719262;
float rnd() {
  seed ^= seed << 13;
  seed ^= seed >> 17;
  seed ^= seed << 5;
  return (seed >> 8) * (1.0f / 16777216.f);
}
struct Mat {
  V c;
  float rough, metal, emission;
};
struct Vertex {
  V p, n, c, prop;
};
vector<Vertex> verts;
const V X{1, 0, 0}, Y{0, 1, 0}, Z{0, 0, 1};
V rgb(int n) { return V{float(n >> 16), float(n >> 8 & 255), float(n & 255)} / 255.f; }
Mat steel(int col, float rough = .27f, float metal = .54f, float emission = 0.f) {
  V c = rgb(col);
  return {c * c, rough, metal, emission};
}
Mat ivory = steel(0xb6c0c9, .34, .64), ice = steel(0x7e8a96, .27, .64), light = steel(0xe3dccc, .26),
    deep = steel(0x132138, .38f), blue = steel(0x1d304d, .3f), brass = steel(0xd8843b, .24, .75),
    gold = steel(0xffc368, .21, .8), yellow = steel(0xf4a24c, .2, .74), enamel = steel(0x115369, .24),
    cyan = steel(0x66dcff, .18, .1, 3.8), white = steel(0x99faff, .14, .1, 12),
    amber = steel(0xff882e, .2, .03, 4), warm = steel(0xffbf65, .16, .1, 5),
    red = steel(0xff5022, .2, .1, 4);
Mat tint(Mat m, float x) {
  m.c *= x;
  return m;
}
Mat lit() {
  float a = rnd();
  return tint(a > .62 ? warm : amber, a > .11 ? .34 + rnd() * .8 : .024);
}
void push(V p, V n, Mat m) { verts.push_back({p, n, m.c, {m.rough, m.metal, m.emission}}); }
void tri(V p, V q, V r, V n, Mat m) {
  push(p, n, m);
  push(q, n, m);
  push(r, n, m);
}
void quad(V a, V b, V c, V d, V n, Mat m) {
  tri(a, b, c, n, m);
  tri(a, c, d, n, m);
}
void box(V c, V x, V y, V z, Mat m) {
  x *= .5f;
  y *= .5f;
  z *= .5f;
  for (float s : {-1.f, 1.f}) {
    V p = c + x * s;
    quad(p - y - z, p - y + z, p + y + z, p + y - z, normalize(x) * s, m);
    p = c + y * s;
    quad(p - x - z, p - x + z, p + x + z, p + x - z, normalize(y) * s, m);
    p = c + z * s;
    quad(p - x - y, p - x + y, p + x + y, p + x - y, normalize(z) * s, m);
  }
}
void box(float x, float y, float z, float w, float h, float d, Mat m) {
  box(V{x, y, z}, X * w, Y * h, Z * d, m);
}
void surf(V p, V q, V r, V s, V n, V o, Mat m) {
  push(p, n, m);
  push(q, o, m);
  push(r, o, m);
  push(p, n, m);
  push(r, o, m);
  push(s, n, m);
}
void loft(V a, V b, float ra, float rb, Mat m, int seg = 24, float lo = 0, float hi = TAU, float sy = 1) {
  V u = normalize(b - a), w = fabs(u.y) > .91f ? Z : normalize(cross(u, Y)), v = normalize(cross(w, u));
  w = cross(u, v);
  V pp, qq, nn;
  for (int i = 0; i <= seg; i++) {
    float ang = lo + (hi - lo) * i / seg, c = cosf(ang), s = sinf(ang);
    V r = c * w + s * v * sy, n = normalize((c * w + s * v / sy) + (ra - rb) / simd::length(b - a) * u);
    V p = a + r * ra, q = b + r * rb;
    if (i)
      surf(pp, p, q, qq, nn, n, m);
    pp = p;
    qq = q;
    nn = n;
  }
}
void tube(V a, V b, float r, Mat m, int seg = 8) { loft(a, b, r, r, m, seg); }
void spindle(V o, V d, float a, float b, float ra, float rb, Mat m, int seg = 40) {
  loft(o + a * d, o + b * d, ra, rb, m, seg);
}
void ring(V o, V axis, float x, float w, float r, Mat m, int seg = 48, float bevel = .06f) {
  bevel = fminf(bevel, w * .4f);
  spindle(o, axis, x - w * .5f, x - w * .5f + bevel, r - bevel * 2, r, m, seg);
  spindle(o, axis, x - w * .5f + bevel, x + w * .5f - bevel, r, r, m, seg);
  spindle(o, axis, x + w * .5f - bevel, x + w * .5f, r, r - bevel * 2, m, seg);
}
void cap(V p, V axis, float r, Mat m, int n = 40) { loft(p, p + axis * .008f, r, 0, m, n); }
void rail(V p, V u, V v, float radius, float a, float b, float thickness, Mat m, int n = 18) {
  V q = p + (u * cosf(a) + v * sinf(a)) * radius;
  for (int i = 1; i <= n; i++) {
    float ang = a + (b - a) * i / n;
    V r = p + (u * cosf(ang) + v * sinf(ang)) * radius;
    tube(q, r, thickness, m, 6);
    q = r;
  }
}
void star(V, V, V, V, float);
void arch(V o, V u, V v, V w, float width, float height, Mat m, bool special = false) {
  float h = height - width * .5f, r = width * .5f;
  auto shape = [&](V pos, float s, Mat k) {
    quad(pos - r * s * u, pos + r * s * u, pos + h * v + r * s * u, pos + h * v - r * s * u, w, k);
    V tip = pos + h * v;
    for (int j = 0; j < 10; j++) {
      float a = PI * j / 10, b = a + PI / 10;
      tri(tip, tip + (u * cosf(a) + v * sinf(a)) * s * r, tip + (u * cosf(b) + v * sinf(b)) * s * r, w, k);
    }
  };
  shape(o, 1.24, brass);
  shape(o + w * .014f + v * .012f, 1.115, deep);
  shape(o + w * .023f + v * .02f, .96, m);
  if (special) {
    V g = o + w * .046f;
    box(g + v * h * .16f, u * width, v * h * .32f, w * .03f, tint(m, .38));
    box(g + v * h * .25f + w * .012f, u * width, v * .025f, w * .02f, brass);
    for (float s : {-1.f, 1.f}) {
      box(g + v * (height * .46f) + u * (s * .195f * width), u * (width * .042f), v * (height * .88f),
          w * .026f, deep);
      box(g + v * (h * .5f) + u * (s * .54f * width), u * (width * .09f), v * h, w * .083f, gold);
    }
    rail(g + v * h, u, v, r * 1.08, 0, PI, .041f, gold);

    box(g + v * h, u * width, v * .03f, w * .02f, deep);
    // Lattice and lamp inset: five archivist galleries, with low shelf shadows.
    if (width > .58f) {
      V q = g + w * .045f;
      for (float side : {-1.f, 1.f}) {
        V low = q + u * (side * width * .44f);
        box(low + v * (h * .52f), v * (h * 1.01f), u * .024f, w * .028f, deep);
        V top = q + v * h;
        rail(top + u * (side * .22f * width), u, v, .225f * width, 0, PI, .018f, brass, 12);
        tube(top + u * (side * width * .295f) + v * (width * .23f), top + v * (.42f * width), .012f, brass,
             5);
      }
      V rose = q + v * (h + .275f * width);
      rail(rose, u, v, width * .118f, 0, TAU, .014f, brass, 20);
      star(rose + w * .015f, u, v, w, width * .103f);
      tube(q + v * (h + .40f * width), q + v * (h + .51f * width), .011f, deep, 6);
      tube(q + v * (h + .15f * width), q + v * (h - .12f * width), .009f, deep, 6);
      V lamp = q + v * (h - .16f * width);
      tube(lamp - v * width * .065f, lamp + v * width * .064f, .052f * width, warm, 8);
      tube(lamp + v * width * .064f, lamp + v * width * .082f, .063f * width, brass, 8);
      tube(lamp - v * width * .065f, lamp - v * width * .082f, .053f * width, brass, 8);
      box(q + v * (h * .185f), u * (width * .88f), v * (h * .336f), w * .012f,
          steel(0x472229, .59, .23, .93));
      for (int k = 0; k < 2; k++) {
        V stack = q + v * (.082f + h * .157f * k) + w * .022f;
        box(stack, u * (width * .87f), v * .031f, w * .023f, brass);
        for (int i = 0; i < 14; i++) {
          float high = (.085f + .014f * ((i * 7 + k) % 5)) * h;
          Mat spine = steel((i + k) % 3 == 0 ? 0x633a23 : (i + k) % 2 ? 0x452739 : 0x273745, .43, .31, .94);
          box(stack + u * (width * (i - 6.5f) * .059f) + v * high * .54f + w * .022f, u * (width * .049f),
              v * high, w * .022f, spine);
          box(stack + u * (width * (i - 6.5f) * .059f) + v * high * .75f + w * .038f, u * (width * .042f),
              v * .009f, w * .007f, brass);
        }
      }
      box(q + v * (h * .372f) + w * .027f, u * (width * .92f), v * .046f, w * .112f, gold);
    }
  }
}
void star(V p, V u, V v, V w, float r) {
  for (int j = 0; j < 8; j++) {
    float a = j * PI / 4, b = a + PI / 4;
    V left = u * cosf(a) + v * sinf(a), right = u * cosf(b) + v * sinf(b);
    V e = p + r * left * (j % 2 == 0 ? 1.f : .31f), f = p + r * right * (j % 2 == 0 ? .31f : 1.f),
      tip = p + w * (r * .18f);
    tri(e, f, tip, normalize(w + .65f * (left + right)), (j % 2) ? brass : gold);
  }
}
// Dome observatories sit upon octastyle glazed rotundas.
void observatory(V pos, float radius, float height, bool regal) {
  const V B = pos;
  auto lift = [&](float a, float b, float r0, float r1, Mat m) {
    spindle(B, Y, a, b, r0 * radius, r1 * radius, m, 64);
  };
  auto belt = [&](float y, float w, float r, Mat m) { ring(B, Y, y, w, r * radius, m, 64); };
  lift(-1.08, -.33, .91, 1.051, blue);
  lift(-.33, 0, 1.051, 1.05, blue);
  belt(-.52f, .33f, 1.084, ice);
  belt(-.31f, .09f, 1.093, gold);
  belt(-.13f, .26f, 1.08, deep);
  belt(0, .082, 1.096, brass);
  lift(0, height, 1, 1, deep);
  int num = regal ? 24 : 20;
  for (int k = 0; k < num; k++) {
    float a = TAU * k / num;
    V u = Z * cosf(a) + X * sinf(a), v = X * cosf(a) - Z * sinf(a), base = B + u * (radius + .012f);
    arch(base + Y * .07f, v, Y, u, TAU * radius / num * .71f, height - .13f, lit(), true);
    V col = B + (u * cosf(PI / num) + v * sinf(PI / num)) * (radius + .042f);
    tube(col, col + Y * height, k % 3 == 0 ? .096f : .043f, k % 3 == 0 ? ivory : gold, 10);
    if (k % 3 == 0) {
      ring(col, Y, .13, .22, .14f, brass, 10);
      ring(col, Y, height - .13, .22, .14f, gold, 10);
    }
  }
  belt(height, .13f, 1.104, gold);
  belt(height + .12, .184, 1.089, deep);
  belt(height + .24, .111, 1.07, brass);
  V C = B + Y * (height + .23f);
  float h = radius * .68f;
  for (int j = 0; j < 15; j++) {
    float a = PI * j / 30, b = PI * (j + 1) / 30;
    spindle(C, Y, h * sinf(a), h * sinf(b), radius * cosf(a), radius * cosf(b), j == 2 ? enamel : blue, 64);
    for (int k = 0; k < 16; k++) {
      float ang = TAU * k / 16;
      V w = Z * cosf(ang) + X * sinf(ang);
      tube(C + Y * h * sinf(a) + w * radius * cosf(a), C + Y * h * sinf(b) + w * radius * cosf(b),
           k % 2 == 0 ? .043f : .027f, k % 2 == 0 ? gold : brass, 6);
    }
  }
  ring(C, Y, h * .23f, .075, radius * .984f, gold, 64);
  ring(C, Y, h * .50f, .052, radius * .882f, brass, 64);
  V finial = C + Y * (h - .077f);
  ring(finial, Y, 0, .14, .55, brass, 32);
  spindle(finial, Y, 0, .34, .47, .28, deep);
  ring(finial, Y, .26, .102, .345, gold, 32);
  ring(finial, Y, .42, .25, .25, amber, 20);
  spindle(finial, Y, .53, .98, .32, .083, brass);
  spindle(finial, Y, .97, regal ? 2.85 : 2.22, .09, .015, gold, 14);
  ring(finial, Y, regal ? 2.62 : 2.11, .095, .07, warm, 12);
}
// Articulated bands and alternating facets make the hull catch the horizon as the camera banks.
void section(float a, float b, float r0, float r1, int n = 20) {
  float slope = (r1 - r0) / (b - a);
  auto at = [&](float x) { return r0 + (x - a) * slope; };
  loft(X * a, X * b, r0 - .07f, r1 - .07f, deep, 64);
  int spans = max(1, int(roundf((b - a) / 2.44f)));
  const float step = (b - a) / spans;
  for (int k = 0; k < n; k++) {
    float theta = TAU * k / n, delta = PI / n;
    float seam = .014f;
    float ex = fabsf(sinf(theta));
    if (ex < .22f)
      continue;
    for (int j = 0; j < spans; j++) {
      float x = a + j * step + .016f, y = a + (j + 1) * step - .016f;
      Mat base = k % 4 == 0 ? blue : (k % 3 ? ivory : ice);
      if (sinf(theta) < -.08f)
        base = k % 4 == 0 ? deep : ice;
      loft(X * x, X * y, at(x) + .016, at(y) + .016, tint(base, .76f + .25f * rnd()), 5,
           theta - delta + seam, theta + delta - seam);
      V u = Z * cosf(theta) + Y * sinf(theta), v = Y * cosf(theta) - Z * sinf(theta);
      if (j % 2 == 0) {
        V p = X * (x + .25f) + u * (at(x + .25f) + .012f);
        for (int w = 0; w < 4; w++) {
          box(p, X * .041f, v * (.08f * at(x)), u * .03f, deep);
          p += X * .082f + u * (slope * .082f);
        }
      }
    }
    V u = Z * cosf(theta - delta) + Y * sinf(theta - delta);
    tube(X * a + r0 * u, X * b + r1 * u, k % 3 == 0 ? .045f : .025f, k % 3 == 0 ? yellow : brass, 6);
  }
  for (float side : {1.f, -1.f}) {
    V w = Z * side, u = normalize(X + w * slope), v = normalize(w - X * slope);
    for (float height : {-.443f, -.291f, .245f, .397f}) {
      float f = cosf(height);
      tube(X * a + (Y * sinf(height) + w * f) * r0, X * b + (Y * sinf(height) + w * f) * r1,
           fabsf(height) > .42f ? .09 : .046, gold, 10);
    }
    int count = max(2, int((b - a) / .55f));
    for (int i = 0; i < count; i++) {
      float x = a + (i + .5f) * (b - a) / count, r = at(x);
      V p = X * x + w * r;
      arch(p - Y * .15f * r, u, Y, v, .23f, .295f * r, lit());
      if (i % 4 == 0)
        box(p - u * .25f, u * .10f, Y * (r * .46f), v * .12f, blue);
      if (i % 8 == 1)
        box(p - u * .25f, u * .038f, Y * (r * .46f), v * .08f, brass);
      if (i % 3) {
        float h = -.36f;
        V loc = X * x + (w * cosf(h) + Y * sinf(h)) * (r + .04f);
        box(loc, u * .22f, Y * .07f, w * .032f, lit());
      }
    }
  }
}
void drive(V base, float r) {
  spindle(base, X, -.95, .1, .99 * r, r, deep);
  for (int i = 0; i < 3; i++)
    ring(base, X, -.77 + i * .28, .155, r * 1.02, i == 1 ? brass : blue);
  ring(base, X, -.93, .16, r * 1.012, gold);
  cap(base - X * .95f, -X, r, blue);
  cap(base - X * .966f, -X, r * .82f, cyan);
  cap(base - X * .984f, -X, r * .62f, white);
  rail(base - X * .99f, Z, Y, r * .678, 0, TAU, .065, deep, 40);
  for (int k = 0; k < 14; k++) {
    float a = TAU * k / 14;
    tube(base + X * -.996f + (Z * cosf(a) + Y * sinf(a)) * r * .76f,
         base + X * -.996f + (Z * cosf(a) + Y * sinf(a)) * r * .96f, .035f, gold, 6);
  }
}
void build() {
  section(-20, -17, 1.84, 2.45);
  section(-17, -10, 2.45, 2.64);
  section(-10, -5, 2.64, 2.61);
  section(-5, 5, 2.61, 2.69);
  section(5, 12, 2.69, 2.45);
  section(12, 17, 2.45, 2.12);
  section(17, 22, 2.12, 1.22);
  section(22, 24.7, 1.22, .12);
  for (auto [x, r] : vector<pair<float, float>>{{-20, 1.84},
                                                {-17, 2.45},
                                                {-10, 2.64},
                                                {-5, 2.61},
                                                {5, 2.69},
                                                {12, 2.45},
                                                {17, 2.12},
                                                {22, 1.22}}) {
    for (float s : {-1.f, 1.f})
      ring(X * 0, X, x + s * .259f, .085f, r + .11f, gold, 60);
    ring(X * 0, X, x, .465f, r + .155f, deep, 60);
    ring(X * 0, X, x, .268f, r + .176f, ice, 60);
    ring(X * 0, X, x, .095f, r + .206f, brass, 60);
    for (int j = 0; j < 16; j++) {
      float a = TAU * j / 16;
      V u = Z * cosf(a) + Y * sinf(a), v = Y * cosf(a) - Z * sinf(a), p = X * x + u * (r + .227f);
      box(p, X * .37f, v * .28f, u * .12f, blue);
      box(p + u * .07f, X * .18f, v * .132f, u * .044f, j % 3 == 0 ? cyan : brass);
    }
  }
  // Senatorial keel, prow, beak.
  for (float s : {1.f, -1.f}) {
    tube(X * 5 + Y * 2.69f + Z * .37f * s, X * 17 + Y * 2.11f + Z * .32f * s, .09, brass);
    tube(X * 17 + Y * 2.11f + Z * .32f * s, X * 24.8f + Y * .16f, .075, gold);
    tube(X * 13 - Y * 2.3f + Z * .44f * s, X * 23 - Y * .74f, .095, brass);
  }
  spindle(X * 0, X, 24.6, 26.5, .185, .018, gold, 18);
  ring(X * 0, X, 25.02, .18, .126, cyan, 12);
  // Port and starboard colonnades, observatories, and solar ribs.
  observatory(X * 0 + Y * 2.28, 3.17, 1.18, true);
  observatory(X * -13.61 + Y * 2.18, 2.37, .92, false);
  for (float s : {1.f, -1.f}) {
    V u = Z * s;
    for (auto [x, rad] : vector<pair<float, float>>{{0, 3.04f}, {-13.61f, 2.28f}}) {
      V center = X * x + u * 2.68f - Y * .09f;
      box(center, X * (2 * rad + .26f), Y * 2.71f, u * .89f, deep);
      box(center + Y * 1.47f, X * (2 * rad + .38f), Y * .26f, u * 1.08f, blue);
      box(center - Y * 1.5f, X * (2 * rad + .34f), Y * .22f, u * .97f, ice);
      center += u * .49f;
      for (float sign : {1.f, -1.f}) {
        box(center + Y * (sign * 1.43f) + u * .045f, X * (2 * rad + .39f), Y * .055f, u * .143f, brass);
        box(center + Y * (sign * 1.57f) + u * .014f, X * (2 * rad + .29f), Y * .042f, u * .063f, gold);
        for (int j = -12; j <= 12; j++) {
          V head = center + Y * (sign * 1.49f) + u * .093f + X * (j * rad * .082f);
          box(head, X * .041f, Y * .034f, u * .032f, gold);
        }
      }

      for (int j = -2; j <= 2; j++) {
        float width = rad * .376f;
        V base = center + X * (j * width) - Y * .80f;
        arch(base, X, Y, u, width * .76f, j == 0 ? 1.96 : 1.78, tint(amber, 1.07f + .37f * rnd()), true);
        tube(base - X * width * .49f - Y * .45f, base - X * width * .49f + Y * 2.26f, .07f, brass, 10);
        tube(base - X * width * .49f - Y * .451f, base - X * width * .49f - Y * .98f - u * .57f, .07f, gold,
             10);
      }
      tube(center + Y * 1.24f - X * rad, center + Y * 1.24f + X * rad, .067f, gold);
      tube(center - Y * 1.12f - X * rad, center - Y * 1.12f + X * rad, .11f, gold);
      for (float a : {1.f, -1.f}) {
        V q = center + X * rad * a;
        tube(q - Y * 1.46f, q + Y * 1.42f, .163f, blue, 12);
        for (float dy : {1.35f, .75f, -.81f, -1.32f})
          ring(q, Y, dy, .105f, .196f, gold, 12);
        star(q + u * .172f, X, Y, u, .141f);
        for (float dy : {1.35f, -1.32f})
          tube(q + Y * dy, q + Y * (dy * 1.65f) - u * .76f, .14f, brass, 12);
      }
    }
    // Outrigger solar gondolas, engine cores, and gilded fins.
    for (float x : {-17.f, -12.f, -8.f}) {
      box(V{x, -.77f, s * 2.59f}, X * .84f, Y * .24f, u * 3.31f, blue);
      box(V{x, -.63f, s * 2.59f}, X * .55f, Y * .06f, u * 3.31f, gold);
      tube(V{x + .4f, -.62f, s * 4.07f}, V{x + 1.22f, -1.55f, s * 1.48f}, .14f, brass);
    }
    V motor = u * 4.06f - Y * .76f;
    spindle(motor, X, -20, -10, .89f, .66f, blue, 32);
    spindle(motor, X, -10, -4, .66f, .047f, ivory, 32);
    for (float k : {-19.6f, -17.f, -13.2f, -10.4f}) {
      ring(motor, X, k, .27f, .92f - ((k + 20) * .019f), brass, 32);
      ring(motor, X, k + .21f, .082f, .93f - ((k + 20) * .019f), gold, 32);
    }
    for (int k = 0; k < 10; k++) {
      float a = TAU * k / 10;
      V d = Z * cosf(a) + Y * sinf(a);
      tube(motor - X * 20 + d * .87f, motor - X * 10 + d * .67f, .068f, k % 2 == 0 ? ice : yellow, 6);
      tube(motor - X * 10 + d * .67f, motor - X * 4 + d * .053f, .032f, gold, 6);
    }
    drive(motor - X * 20, .9f);
    for (float a : {-1.f, 1.f}) {
      V p = motor - X * 18 + u * .68f, q = motor - X * 10 + u * .37f,
        f = motor - X * 22 + u * 1.38f + Y * (a * 1.96f);
      V n = normalize(cross(q - p, f - p)) * a * s;
      tri(p, q, f, n, blue);
      tube(f, p, .068f, gold);
      tube(f, q, .057f, ivory);
      tube(f, f + X * .23f, .065f, a > 0 ? red : cyan);
    }
    tube(motor - X * 19 + u * .86f, motor - X * 12 + u * .75f, .052f, cyan);
    // Flanks: braced compass with enamel and four points.
    V boss = X * 8.45f + u * 2.63f;
    ring(boss, u, .088f, .264f, 1.1f, brass);
    cap(boss + u * .22f, u, 1.075, blue);
    rail(boss + u * .245f, X, Y, .93f, 0, TAU, .039f, gold, 48);
    rail(boss + u * .245f, X, Y, .73f, 0, TAU, .029f, enamel, 48);
    star(boss + u * .25f, X, Y, u, .93f);
    for (int j = 0; j < 12; j++) {
      float a = TAU * j / 12;
      cap(boss + u * .27f + (X * cosf(a) + Y * sinf(a)) * .83f, u, .039f, j % 3 == 0 ? cyan : gold, 8);
    }
  }
  drive(-X * 20, 1.85f);
  // Ventral transporter, a layered concentric lens.
  V o = Y * -2.21f;
  spindle(o, -Y, -.73, .38, 3.29, 2.5, blue, 64);
  spindle(o, -Y, .37, .92, 2.49, 1.91, ice, 64);
  spindle(o, -Y, .9, 1.32, 1.91, 1.34, deep, 64);
  for (auto [h, r] :
       vector<pair<float, float>>{{0, 2.89}, {.4, 2.56}, {.97, 1.99}, {1.19, 1.68}, {1.32, 1.48}}) {
    ring(o, -Y, h, .155, r, gold, 64);
    ring(o, -Y, h + .11, .074, r - .065f, h >= .97 ? cyan : deep, 64);
  }
  cap(o - Y * 1.37f, -Y, 1.39f, deep);
  cap(o - Y * 1.39f, -Y, 1.07f, cyan);
  cap(o - Y * 1.41f, -Y, .73f, white);
  for (int j = 0; j < 32; j++) {
    float a = TAU * j / 32;
    V n = Z * cosf(a) + X * sinf(a), t = Z * sinf(a) - X * cosf(a);
    box(o + n * 2.45f - Y * .57f, t * .21f, n * .26f, Y * .30f, j % 4 ? brass : cyan);
    tube(o + n * 1.95f - Y * .91f, o + n * 2.46f - Y * .48f, .07f, brass, 6);
  }
  V stern = X * -13.61f - Y * 2.17f;
  spindle(stern, -Y, -.51, .48, 2.23, 1.74, deep, 40);
  ring(stern, -Y, .42, .18, 1.82, brass);
  spindle(stern, -Y, .47, 2.95, 1.74, .17, blue, 40);
  for (int j = 0; j < 12; j++) {
    float a = TAU * j / 12;
    V n = Z * cosf(a) + X * sinf(a);
    tube(stern - Y * .49f + n * 1.74f, stern - Y * 2.87f + n * .22f, .048f, gold, 8);
  }
  ring(stern, -Y, 1.17, .14, 1.37, brass);
  ring(stern, -Y, 2.83, .093, .29, cyan);
  spindle(stern, -Y, 2.91, 4.2, .18, .012, gold, 14);
  for (float x : {-18.f, -8.f, 6.5f, 13.f, 17.f}) {
    V p = X * x + Y * (fabsf(x) >= 17 ? 2.21f : 2.55f);
    float h = fabsf(x) >= 17 ? 1.23f : 2.09f;
    spindle(p, Y, -.38, .33, .44, .26, blue, 12);
    ring(p, Y, .21, .08, .33, gold, 14);
    spindle(p, Y, .33, h, .091, .012, yellow, 12);
    ring(p, Y, h, .097, .052, warm, 10);
  }
}
