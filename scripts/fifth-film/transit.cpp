// A plate through the observatory telescope, and a pass from the island.
// Reproject every triangle of the approved opening hull. No copies of the mesh.
#include "../lamplight-orbit/ship.h"

int main(int argc, char **argv) {
  if (argc != 4) return 1;
  int w = atoi(argv[1]), h = w * 3 / 8;
  float t = atof(argv[2]);  // 0 to 1 from the school, negative for the telescope
  float lamps = atof(argv[3]);
  if (w < 8 || w > 8192) return 2;
  build();
  auto eye = t < 0 ? Z : normalize(V{.35f - .7f * t, -.38f, 1});
  auto u = normalize(cross(Y, eye)), v = cross(eye, u);
  auto side = normalize(V{-.32f, .58f, -.33f});
  auto glint = normalize(side + eye);
  vector<simd_uchar4> pixels(w * h);
  vector<float> depth(w * h, -1e4f);
  auto project = [&](V p) {
    return V{w * .5f + w / 55.f * dot(p, u), h * .5f - w / 55.f * dot(p, v), dot(p, eye)};
  };
  for (size_t i = 0; i < verts.size(); i += 3) {
    auto a = verts[i], b = verts[i+1], c = verts[i+2];
    auto A = project(a.p), B = project(b.p), C = project(c.p);
    auto lo = simd::min(A, simd::min(B, C)), hi = simd::max(A, simd::max(B, C));
    auto U = B - A, Vv = C - A;
    auto area = U.x * Vv.y - U.y * Vv.x;
    if (fabsf(area) < 1e-6f) continue;
    for (int y = max(0, int(ceilf(lo.y))); y <= min(h - 1, int(hi.y)); y++) {
      for (int x = max(0, int(ceilf(lo.x))); x <= min(w - 1, int(hi.x)); x++) {
        float q = ((x - A.x) * Vv.y - (y - A.y) * Vv.x) / area;
        float r = ((y - A.y) * U.x - (x - A.x) * U.y) / area;
        if (min(q, r) < -1e-5f || q + r > 1.00001f) continue;
        float z = A.z + q * U.z + r * Vv.z;
        int j = x + y * w;
        if (z < depth[j]) continue;
        depth[j] = z;
        pixels[j].a = 255;
        if (t < 0) continue;
        auto n = normalize(a.n * (1 - q - r) + b.n * q + c.n * r);
        auto rim = powf(1 - fabsf(dot(n, eye)), 2.f);
        auto key = max(dot(n, side), 0.f);
        auto spec = 1.4f * powf(max(dot(n, glint), 0.f), 14.f / a.prop.x);
        auto hue = V{1,.76,.47} * (key * 1.4f + spec) + V{.11,.3,.64} * (.66f - n.y * .4f + rim*.58f);
        auto col = a.c * (hue + a.prop.z * lamps) + V{.005,.009,.022};
        col = col / (col + .72f);
        for (int k = 0; k < 3; k++) pixels[j][k] = roundf(255 * powf(col[k], .46f));
      }
    }
  }
  return fwrite(pixels.data(), 4, w*h, stdout) != size_t(w*h);
}
