#include <metal_stdlib>
using namespace metal;
struct SkySample {
  float3 direction, axisX, axisY;
};
struct Frame {
  float3 eye, right, up, fwd, sun, sx, sy;
  float4 info, shift;
  SkySample hemi[32];
};
struct Vertex {
  float3 p, n, c, prop;
};
struct Surf {
  float4 coord [[position]];
  float3 p, n, c, prop;
};
struct Screen {
  float4 coord [[position]];
  float2 uv;
};
constexpr sampler rep(filter::linear, address::repeat, mip_filter::linear);
constexpr sampler lin(filter::linear, address::clamp_to_edge, mip_filter::linear);
constexpr sampler depth(filter::linear, address::clamp_to_edge, compare_func::less_equal);

float sq(float a) { return a * a; }
float gauss(float x, float s) { return exp(-sq(x / s)); }
float curve(float edge0, float edge1, float x) { return smoothstep(0., 1., (x - edge0) / (edge1 - edge0)); }
float hash(float2 u) {
  float3 p = fract(u.xyx * float3(.1031, .11369, .13787));
  p += dot(p, p.yzx + 19.19);
  return fract((p.x + p.y) * p.z);
}
float2 spin(float2 v, float a) { return v * cos(a) + float2(-v.y, v.x) * sin(a); }
float randn(texture2d<float> rnd, float2 p) { return rnd.sample(rep, p / 1024., level(0)).r * 2. - 1.; }
float fb(texture2d<float> rnd, float2 p, int oct = 6, float w = .55) {
  float amp = .56, acc = 0;
  for (int i = 0; i < oct; i++) {
    acc += amp * randn(rnd, p);
    p = float2(p.x * 1.736 - p.y * 1.133, p.y * 1.736 + p.x * 1.133) + float2(95, 62);
    amp *= w;
  }
  return acc;
}

float stars(float2 uv, float cells, float rate, float t) {
  float2 p = uv * cells, g = floor(p);
  float x = hash(g);
  float2 d = fract(p) - mix(float2(.19), float2(.81), float2(hash(g + 67.2), hash(-g - 5.9)));
  float b = hash(g + 21.81);
  float w = (.00038 + .00017 * pow(b, 7.)) * cells;
  float f = exp(-dot(d, d) / sq(w)) * curve(.19, .11, length(d));
  return f * (.18 + b * b) * (x < rate ? 1. : 0.) * (.86 + .14 * sin(6.28 * x + t * 1.6));
}
float giants(float2 uv, float t) {
  float2 p = uv * 48., g = floor(p);
  float x = hash(g);
  float2 d = fract(p) - mix(float2(.32), float2(.68), float2(hash(g + 67.2), hash(-g - 5.9)));
  float b = hash(g + 21.81);
  float w = .031 + .023 * b;
  float f = exp(-dot(d, d) / sq(w));
  float h = exp(-dot(d, d) / sq(w * 2.95));
  float k = exp(-abs(d.x) / (w * .21) - abs(d.y) / (w * 2.64)) +
            exp(-abs(d.y) / (w * .27) - abs(d.x) / (w * 1.83));
  return (1.71 * f + h * .19 + k * .75) * curve(.32, .21, length(d)) * (.55 + b * b) *
         (x < .055 ? 1. : 0.) * (.82 + .18 * sin(6.28 * x + t * 1.6));
}
float3 shadowCoord(float3 p, constant Frame &f) {
  return float3(dot(p, f.sx) / 29., dot(p, f.sy) / 16., .5 - dot(p, f.sun) / 80.);
}
vertex float4 shadowVert(uint idx [[vertex_id]], device const Vertex *vs [[buffer(0)]],
                         constant Frame &f [[buffer(1)]]) {
  return float4(shadowCoord(vs[idx].p, f), 1);
}
vertex Surf paintVert(uint idx [[vertex_id]], device const Vertex *vs [[buffer(0)]],
                      constant Frame &f [[buffer(1)]]) {
  Vertex v = vs[idx];
  float3 a = v.p - f.eye;
  float z = dot(a, f.fwd);
  float2 q = float2(dot(a, f.right), dot(a, f.up) * 1.77777778) / f.info.x;
  return {float4(q + (f.shift.xy + f.shift.zw) * z, z - .1, z), v.p, v.n, v.c, v.prop};
}
fragment half4 paint(Surf v [[stage_in]], constant Frame &f [[buffer(1)]],
                     depth2d<float> zlight [[texture(0)]], texture2d<float> rnd [[texture(1)]],
                     depth2d_array<float> hemiMap [[texture(2)]]) {
  float3 R = normalize(f.eye - v.p), N = normalize(v.n), L = f.sun;
  float3 h = reflect(-R, N);
  float ndl = saturate(dot(N, L)), ndv = saturate(dot(N, R));
  float metal = v.prop.y, rough = v.prop.x, emit = v.prop.z;
  float3 A = v.c;
  float side = .5 - .5 * N.y;
  float3 sc = shadowCoord(v.p + N * .020, f);
  sc.xy = float2(.5, -.5) * sc.xy + .5;
  float shade = zlight.sample_compare(depth, sc.xy, sc.z - .00024);

  float diff = 0., total = 0., reflected = 0., weighted = 0.;
  float3 px = v.p + N * .033;
  for (int i = 0; i < 32; i++) {
    SkySample a = f.hemi[i];
    float3 screen =
        float3(dot(px, a.axisX) / 58. + .5, .5 - dot(px, a.axisY) / 32., .5 - dot(px, a.direction) / 80.);
    float light = hemiMap.sample_compare(depth, screen.xy, i, screen.z - .00026);
    float front = saturate(dot(a.direction, N));
    float sm = pow(saturate(dot(a.direction, h)), 6.) * front;
    float w = front;
    total += w;
    diff += w * light;
    weighted += sm;
    reflected += sm * light;
  }
  float ao = pow(.14 + .86 * diff / max(.001, total), 1.72);
  float shine = .10 + .90 * reflected / max(.04, weighted);
  float3 sunlight = float3(1.0, .605, .302) * (3.68 * shade);
  float3 earthLight = float3(.059, .101, .24);
  float3 k = normalize(float3(.71, .79, .58));
  float3 amb = mix(float3(.012, .019, .04), earthLight, side * side);
  float3 direct = (amb + float3(.15, .19, .25) * saturate(dot(k, N)) + .025 * saturate(dot(h, k))) * ao +
                  ndl * sunlight;
  float3 color = A * direct * (1. - .55 * metal);
  float3 specColor = mix(float3(.072), A, metal);
  float3 fresnel = specColor + (1. - specColor) * pow(1. - ndv, 4.);
  float3 env = mix(float3(.0033, .006, .012), float3(.021, .056, .14), curve(.08, -.34, h.y));
  env += float3(.19, .59, 1.75) * gauss(h.y + .12, .044 + rough * .22) * curve(-.52, .64, h.z);
  env += float3(.25, .32, .39) * gauss(h.y - .52, .031 + rough * .18) * (.68 + .32 * h.x);
  env += float3(.62, .37, .14) * gauss(h.y + .36, .043) * gauss(h.x - .63, .56);
  float spec = saturate(dot(L, h)), edge = saturate(dot(k, h));
  float3 refl = env * shine + sunlight * (pow(spec, 3. / sq(rough)) * 1.83 + pow(spec, 17.) * .33);
  refl += float3(.49, .59, .83) * shine * (2.9 * pow(edge, 3.1 / sq(rough)));
  color += fresnel * refl * (.59 + metal * .53);
  float occ = saturate((length(v.p.yz) - 1.73) * .78);
  color *= .63 + .37 * occ;
  if (emit > 0.) {
    float osc = .927 + .07 * sin(f.info.y * 3 + v.p.x * 2.6);
    float shade = saturate((v.p.y + .70) * .78);
    float alcove = gauss(abs(v.p.z) - 3.16, .20) * (gauss(v.p.x, 4.3) + gauss(v.p.x + 13.61, 3.1));
    float3 glass = mix(float3(1.), float3(.42, .27, .36) + float3(.86, .86, .64) * shade, alcove);
    color = v.c * emit * osc * .62 * glass * (.69 + .37 * saturate(dot(R, N)));
  } else {
    float deck =
        gauss(v.p.y, .82) * gauss(abs(v.p.z) - 3.05, .56) * (gauss(v.p.x, 4.) + gauss(v.p.x + 13.61, 3.12));

    color += deck * float3(.48, .135, .022) * (A + .045) * (.23 + .77 * ao);
    float port = gauss(abs(v.p.z) - 2.45, .38) * gauss(v.p.y, .58);
    float band = .31 + .69 * sq(sin(v.p.x * 5.84));
    color += port * band * float3(.39, .145, .023) * (A + .039) * ao;
    // Metallic leaf inlay catches glancing sunrise along the ridges.
    float leaf = saturate((A.r - A.b) * 1.6);
    color += leaf * (.18 + .48 * pow(saturate(dot(R, N)), 3.)) * A * ao;
    float key = gauss(h.x - .39, .17) * gauss(h.y - .45, .43);
    color += key * shine * float3(.48, .39, .27) * fresnel;
    float third = gauss(h.y - .13, .065) * gauss(h.x + .61, .48);
    color += third * shine * float3(.33, .54, 1.) * fresnel;
    float brushed = randn(rnd, float2(v.p.x * 22 + v.p.y * 115., v.p.z * 31.));
    color *= .98 + .06 * brushed;
  }
  float port = gauss(length(v.p.xz), 3.24) * curve(-1.7, -3.38, v.p.y);
  color += port * float3(.04, .42, 1.10) * (.13 + f.info.z * .58);
  color += float3(.017, .10, .26) * curve(-19.4, -21.3, v.p.x);
  float p = hash(floor(v.p.xy * 210.) + floor(v.p.z * 70.));
  return half4(half3(color * (.989 + .022 * p)), half(length(f.eye - v.p)));
}
vertex Screen full(uint idx [[vertex_id]]) {
  float2 uv = float2((idx << 1) & 2, idx & 2);
  return {float4(uv * float2(2, -2) + float2(-1, 1), .99999, 1), uv};
}
float3 earth(float3 ray, constant Frame &f, texture2d<float> rnd) {
  // Rotate the planet into the shot's orbital plane. Units are kilometers.
  float t = f.info.y;

  int shot = int(f.info.w / 100.);
  float center = shot == 1 ? -.86 : (shot == 2 || shot == 8) ? 0. : .92;
  float3 C = float3(sin(center) * 4090., shot == 3 ? -7080. : -7160., -cos(center) * 4090.);

  float fall = shot == 8 ? curve(3.22, 5.33, t) : 0.;
  C.y += fall * 680.;
  C.z += fall * 1400.;
  // The terrain expands in depth as the camera dives into the atmosphere.

  const float r = 6470;
  float z = dot(C, ray);
  float h = sqrt(max(0., dot(C, C) - z * z));
  float altitude = h - r;
  float2 uv = float2(atan2(ray.x, -ray.z), asin(ray.y));
  float2 delta = uv - float2(atan2(f.sun.x, -f.sun.z), asin(f.sun.y));
  float disk = length(ray - f.sun);
  float direct = gauss(delta.x, .186) * (shot == 8 ? curve(-1.05, -.62, uv.y) : 1.);
  float dusk = saturate(.45 - .24 * delta.x + .53 * direct);
  if (shot == 8)
    dusk = saturate(.44 - .29 * sin(delta.x) * cos(uv.y) + .53 * direct);
  float3 color;
  if (altitude > 0 || z < 0) {
    altitude = z < 0 ? 20000. : altitude;
    float neb = fb(rnd, uv * 6. + 7.21, 8, .59);
    float strip = gauss(uv.y - .18 + uv.x * .40 + neb * .19, .155);
    float wave = fb(rnd, uv * 12. - 13.35, 7, .58);
    color = float3(.0015, .0033, .0136) + float3(.007, .011, .027) * wave;
    color += float3(.036, .048, .135) * sq(saturate(neb + .33)) * strip;
    color += float3(.12, .043, .079) * strip * sq(saturate(wave + .11));
    float star =
        stars(uv + 4., 137, .085, t) * .85 + stars(uv - 7.1, 233, .068, t) * .38 + giants(uv + 9., t);
    color += mix(float3(.33, .62, 1.), float3(1., .77, .56), saturate(.51 + neb)) * star;
    color += float3(.23, .54, 1.) * exp(-altitude / 96.) * (.18 + .22 * dusk);
    color += float3(.28, .98, 1.87) * exp(-altitude / 23.) * (.18 + .91 * dusk);
    color += float3(.41, .85, .96) * exp(-altitude / 6.);
    color += float3(1.21, .36, .08) * exp(-altitude / 92.) * direct;
  } else {
    float near = z - sqrt(max(0., r * r - h * h));
    float3 normal = normalize(ray * near - C);
    float limb = saturate(-dot(ray, normal));
    float2 local = spin(normal.xz, -center);
    // True angular coordinates coupled to the derivative of the camera ray. Spiral
    // air masses stay tangent to the sphere even near the edges of the wide lens.
    float2 map = float2(atan2(local.x, normal.y), asin(local.y)) * 1680.;
    map.x += .017 * map.y;
    map = spin(map, .271);
    map.x += 62.;
    map.x += t * 5.1;
    float continental = fb(rnd, map * .014 + 41.3, 8, .57) + .078 * fb(rnd, map * .111 + 7.32, 5);
    float land = curve(.051, .101, continental);
    float lake = curve(-.16, .09, continental);
    float3 water = mix(float3(.0021, .021, .119), float3(.006, .122, .265), lake);
    float3 hills = mix(float3(.005, .039, .08), float3(.075, .21, .166),
                       saturate(.14 + continental + fb(rnd, map * .036, 5)));
    float3 surface = mix(water, hills, land);
    float2 q = map;
    for (int i = 0; i < 4; i++) {
      float4 cyclone = i == 0   ? float4(51, 402, 99, 2.26)
                       : i == 1 ? float4(-176, 388, 121, -1.54)
                       : i == 2 ? float4(-49, 123, 89, .94)
                                : float4(291, 257, 94, -.81);
      float2 p = q - cyclone.xy;
      q = cyclone.xy + spin(p, cyclone.w * exp(-dot(p, p) / sq(cyclone.z)));
    }
    float2 warp = float2(fb(rnd, q * .033, 4), fb(rnd, q * .021 + 11.7, 4)) * 13.;
    float bank = fb(rnd, q * float2(.039, .056) + warp * .073, 7, .615);
    float scale = fb(rnd, q * .013 + 29.91, 6);
    float flecks = fb(rnd, q * .179 - 16.3, 4, .54);
    float cloud = saturate((bank + scale * .64 + flecks * .35 - .05) * 1.68);
    float high = fb(rnd, q * float2(.081, .18) + 47.9, 4);
    cloud = saturate(cloud + .14 * high);
    float haze = saturate((.48 + scale + bank) * .23);
    float3 white = mix(float3(.059, .19, .399), float3(.56, .755, .989), saturate(.14 + cloud));
    color = mix(mix(surface, float3(.039, .197, .41), haze), white, cloud);
    color *= float3(.66, .78, 1.) * (.13 + .78 * dusk);
    float glint = pow(saturate(dot(reflect(ray, normal), f.sun)), 51.);
    color += float3(1., .54, .3) * glint * (2.52 - 1.3 * land - .69 * cloud);
    color = mix(color, float3(.052, .22, .64) * (.57 + .7 * dusk), .71 * exp(altitude / 228.));
    color = mix(color, float3(.14, .59, 1.09), .92 * exp(altitude / 41.));
    color += float3(.46, .95, 1.61) * exp(altitude / 9.);
    color += float3(1.28, .46, .11) * direct * exp(altitude / 124.);
  }
  color += float3(1.91, .41, .084) * gauss(disk, .057);
  color += float3(.47, .121, .032) * gauss(disk, .154);
  color += float3(12., 7.1, 3.7) * gauss(disk, .019);
  color += float3(32., 22., 13.) * curve(.010, .009, disk);
  return max(color, 0.);
}
fragment half4 sky(Screen s [[stage_in]], constant Frame &f [[buffer(1)]],
                   texture2d<float> rnd [[texture(1)]]) {
  float2 ndc = s.uv * float2(2., -2.) + float2(-1., 1.) - f.shift.xy - f.shift.zw;
  float3 ray = normalize(f.fwd + f.info.x * (ndc.x * f.right + ndc.y * .5625 * f.up));
  return half4(half3(earth(ray, f, rnd)), 3000.);
}
float3 engine(float3 eye, float3 ray, float3 at, float radius, float hidden, float t) {
  float2 delta = at.yz - eye.yz;
  float d = clamp(dot(ray.yz, delta) / max(.001, dot(ray.yz, ray.yz)), 0., hidden);
  float3 p = eye + ray * d - at;
  float r = length(p.yz) / radius, u = -p.x / radius;
  float beam = curve(-1.56, .44, u) * curve(-.2, .36, u + r * .88);
  float3 blue = float3(.08, .52, 1.33);
  float3 plume = blue * (gauss(r, 1.38) * exp(-abs(u) * .15) + gauss(r, 2.85) * .25 * exp(-abs(u) * .26));
  float streak = gauss(r, .59 + .032 * sin(u * 5. - t * 6.4)) * exp(-abs(u) * .284);
  plume += float3(.68, 1.24, 1.87) * streak * 2.66;
  plume += blue * (.17 * gauss(r, .89) * exp(-abs(u) * .056));
  return beam * plume * .59;
}
fragment half4 effects(Screen s [[stage_in]], constant Frame &f [[buffer(1)]],
                       texture2d<half> frame [[texture(0)]]) {
  float2 ndc = s.uv * float2(2., -2.) + float2(-1., 1.) - f.shift.xy - f.shift.zw;
  float3 ray = normalize(f.fwd + f.info.x * (ndc.x * f.right + ndc.y * .5625 * f.up));
  float4 plate = float4(frame.sample(lin, s.uv));
  float3 col = plate.rgb;
  float t = f.info.y, boost = f.info.z;
  col += engine(f.eye, ray, float3(-20.94, 0, 0), 1.85, plate.a, t);
  col += engine(f.eye, ray, float3(-20.94, -.76, 4.06), .9, plate.a, t);
  col += engine(f.eye, ray, float3(-20.94, -.76, -4.06), .9, plate.a, t);
  float d = clamp(dot(ray.xz, -f.eye.xz) / max(.0001, dot(ray.xz, ray.xz)), 0., plate.a);
  float3 p = f.eye + d * ray;
  float r = length(p.xz);
  float y = -p.y - 3.55;
  float3 glow = float3(.088, .55, 1.36);
  float core = gauss(y, .59) * gauss(r, 1.56);
  col += glow * (.46 + boost * 1.5) * core;
  col += glow * boost * gauss(r, 3.54) * gauss(y, .89) * .55;
  float pulse = .84 + .16 * cos(y * 1.29 - t * 22.);
  float3 pillar = glow * (gauss(r, 1.52) * pulse + gauss(r, 3.12) * .25);
  pillar += float3(.81, 1.44, 1.66) * gauss(r, .45) * 1.94;
  pillar += glow * gauss(r - .84, .04) * .61;
  col += pillar * boost * curve(-.24, .01, y) * curve(0., .72, boost);

  if (f.info.w >= 800.) {
    float3 orb = float3(0, -3.67, 0);
    float charge = curve(.86, 2.15, t);
    float bloom = gauss(t - 2.17, .19);
    float catchup = curve(2.12, 2.55, t);
    float3 flare = float3(.10, .72, 1.56);
    float dis = dot(ray, orb - f.eye);
    float3 hit = f.eye + dis * ray - orb;
    float dist = length(hit);
    float stripe = gauss(dot(hit, f.up), .105) * gauss(dot(hit, f.right), 6.35);
    float under = curve(-.6, 1.6, plate.a - dis);
    col += (charge * (1. - catchup) + bloom) * flare *
           (.64 * gauss(dist, 3.65) + 1.61 * gauss(dist, 1.07) + .91 * stripe) * (.44 + .56 * under);
    // Coherent wavefronts travel down the same world-space axis as the transporter.
    if (t > .8) {
      float age = t - 2.1;
      for (int i = 0; i < 11; i++) {
        float dt = age - i * .274;
        float h = .44 + dt * 14.5 + dt * dt * 8.25;
        if (dt < 0.)
          continue;
        if (abs(ray.y) < 1.e-7)
          continue;
        float along = (-3.61 - h - f.eye.y) / ray.y;
        if (along < .01 || along > plate.a)
          continue;
        float3 pos = f.eye + along * ray;
        float radius = 1.20 + (1. - exp(-dt * 4.2)) * 2.85;
        float ring = length(pos.xz) - radius;
        float angle = atan2(pos.x, pos.z) + dt * 1.37;
        float width = clamp(along * .00054 / max(.19, abs(ray.y)), .032, .145);
        float glint = .55 + .45 * pow(abs(cos(angle * 5.)), 7.);
        float life = curve(.01, .15, dt) * curve(3.82, .86, dt);
        float3 ink = i % 3 == 0 ? float3(.47, 1.23, 1.56) : float3(.06, .55, 1.52);
        col += ink * life *
               (glint * gauss(ring, width) + .145 * gauss(ring, .24) +
                .29 * gauss(ring - .38, width * .6) * curve(.14, .5, cos(angle * 10.)));
      }
      // Swirling small amber leaves follow the electric downwash.
      if (r < 7. && y > -.11 && t > 2.05) {
        float3 forward = normalize(float3(-f.eye.x, 0, -f.eye.z));
        float3 tangent = float3(-forward.z, 0, forward.x);
        float axis = dot(p, tangent);
        for (int j = 0; j < 16; j++) {
          float idx = float(j);
          float noise = hash(float2(idx, 37.1));
          float angle = idx * 2.399963 + (.8 + .37 * noise) * t - y * .21;
          float radius = 1.38 + (.54 + 1.43 * noise) * curve(0., 5., y);
          float twist = sin(angle) * radius;
          float dx = axis - twist;
          float lengthwise = fract((y - (9.2 + noise * 11.) * age) / 9.4 + noise) - .53;
          float line = gauss(dx, .009 + .018 * noise) * gauss(lengthwise, .068);
          float trail = gauss(dx, .065) * gauss(lengthwise, .101);
          float3 tint = j % 4 == 0 ? float3(1.78, .83, .11) : float3(.21, .88, 1.61);
          col += tint * (2.34 * line + .25 * trail) * boost * curve(.03, 1.31, y) * curve(62., 26., y) *
                 curve(4.29, 3.79, t);
        }
      }
    }
    // Fall into blue light in preparation for the ground arrival.
    float nearBeam = curve(4.39, 4.96, t);
    col = mix(col, float3(.29, .83, 1.46) + glow * gauss(length(ndc * float2(1., .5625)), .21),
              nearBeam * .54);
  }
  float2 diff = float2(dot(ray, f.right), dot(ray, f.up)) / max(.025, dot(ray, f.fwd)) -
                float2(dot(f.sun, f.right), dot(f.sun, f.up)) / max(.025, dot(f.sun, f.fwd));
  if (f.info.w < 800.)
    diff = float2(dot(ray - f.sun, f.right), dot(ray - f.sun, f.up));

  float occlusion = (plate.a > 2500. ? 1. : .14) * curve(.54, .88, dot(ray, f.sun));
  col +=
      float3(1., .44, .13) * occlusion *
      (gauss(diff.y, .0015) * gauss(diff.x, .379) * .87 + gauss(diff.y, .004) * gauss(diff.x, .23) * .31);
  col += float3(.93, .385, .15) * gauss(length(diff), .109) * .115;
  return half4(half3(col), 1);
}
float3 grade(float3 c) {
  c = max(c, 0.);
  c = mix(c, float3(dot(c, float3(.2126, .7152, .0722))), -.045);
  float3 x = c * 1.06;
  x = (x * (2.51 * x + .025)) / (x * (2.43 * x + .59) + .14);
  return pow(saturate(x), float3(.4545));
}
fragment half4 lens(Screen s [[stage_in]], constant Frame &f [[buffer(1)]],
                    texture2d<half> frame [[texture(0)]]) {
  float3 col = float3(frame.sample(lin, s.uv, level(0)).rgb);
  float3 bloom = 0;
  float2 px = 1. / float2(frame.get_width(), frame.get_height());
  for (int i = 1; i < 8; i++) {
    float n = float(i), w = exp2(n);
    float3 bl = 0;
    for (int j = 0; j < 6; j++) {
      float a = float(j) * 1.04719755 + n;
      bl += float3(frame.sample(lin, s.uv + px * w * .80 * float2(cos(a), sin(a)), level(n)).rgb);
    }
    bloom += max(bl / 6. - .062, 0.) * .027;
  }
  col += bloom;
  float2 screen = (s.uv - .5) * float2(1., .74);
  col *= 1.06 - dot(screen, screen) * 1.12;
  float3 outColor = grade(col);
  if (f.info.w >= 800.) {
    float fade = curve(4.362, 4.947, f.info.y);
    float radius = length((s.uv - .5) * float2(1.778, 1.));
    float cover = curve(-.04, 1., fade * 1.48 + radius * .47 - .36);
    outColor = mix(outColor, float3(9., 39., 63.) / 255., cover);
  }
  outColor += .004 * (hash(s.coord.xy + f.info.w) - .5);
  return half4(half3(outColor), 1.);
}
fragment half4 combine(Screen s [[stage_in]], constant Frame &f [[buffer(1)]],
                       texture2d<half> frame [[texture(0)]]) {
  return frame.sample(lin, s.uv) / half(fmod(f.info.w, 100.));
}
