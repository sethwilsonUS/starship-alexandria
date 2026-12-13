#include "ship.h"
#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#include <cerrno>
#include <chrono>
#include <climits>
#include <cstdlib>
#include <string>
using namespace std;

struct SkySample {
  V direction, axisX, axisY;
};
constexpr int SKY = 32;
struct Frame {
  V eye, right, up, fwd, sun, sx, sy;
  W info, shift;
  SkySample hemi[SKY];
};
using Device = id<MTLDevice>;
using Tex = id<MTLTexture>;
using Pipe = id<MTLRenderPipelineState>;
Device gpu;
id<MTLLibrary> library;
id<MTLCommandQueue> commandPool;
id<MTLBuffer> model;
Tex hemiMap, randomTex, shadowmap, canvas, zeye, composite, results, temporal;
Pipe shadowpipe, art, space, optic, tone, combine;
id<MTLDepthStencilState> readwrite;
int width = 1280, height = 720, samples = 1;
auto rgba = MTLPixelFormatRGBA16Float;
auto dp = MTLPixelFormatDepth32Float;
auto rgba8 = MTLPixelFormatRGBA8Unorm;
void error(NSError *e) {
  if (e) {
    NSLog(@"%@", e);
    exit(1);
  }
}
Tex tex(int w, int h, MTLPixelFormat fmt, bool levels = false, bool shared = false) {
  auto cfg = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:fmt
                                                                width:w
                                                               height:h
                                                            mipmapped:levels];
  cfg.usage = MTLTextureUsageShaderRead | MTLTextureUsageRenderTarget;
  cfg.storageMode = shared ? MTLStorageModeShared : MTLStorageModePrivate;
  return [gpu newTextureWithDescriptor:cfg];
}
Pipe pipe(NSString *v, NSString *f, MTLPixelFormat col, bool depth = false, bool blend = false) {
  auto cfg = [MTLRenderPipelineDescriptor new];
  cfg.vertexFunction = [library newFunctionWithName:v];
  if (f)
    cfg.fragmentFunction = [library newFunctionWithName:f];
  if (col)
    cfg.colorAttachments[0].pixelFormat = col;
  if (blend) {
    cfg.colorAttachments[0].blendingEnabled = YES;
    cfg.colorAttachments[0].sourceRGBBlendFactor = MTLBlendFactorOne;
    cfg.colorAttachments[0].destinationRGBBlendFactor = MTLBlendFactorOne;
  }
  if (depth)
    cfg.depthAttachmentPixelFormat = dp;
  NSError *e = nil;
  auto p = [gpu newRenderPipelineStateWithDescriptor:cfg error:&e];
  error(e);
  return p;
}
void setup() {
  gpu = MTLCreateSystemDefaultDevice();
  if (!gpu) {
    fprintf(stderr, "A local Metal renderer is required.\n");
    exit(2);
  }
  commandPool = [gpu newCommandQueue];
  NSError *e = nil;
  NSString *src = [NSString stringWithContentsOfFile:@"vault.metal" encoding:NSUTF8StringEncoding error:&e];
  error(e);
  library = [gpu newLibraryWithSource:src options:nil error:&e];
  if (!library)
    error(e);
  shadowpipe = pipe(@"shadowVert", nil, MTLPixelFormatInvalid, true);
  art = pipe(@"paintVert", @"paint", rgba, true);
  space = pipe(@"full", @"sky", rgba, true);
  optic = pipe(@"full", @"effects", rgba);
  combine = pipe(@"full", @"combine", rgba, false, true);
  tone = pipe(@"full", @"lens", rgba8);
  auto st = [MTLDepthStencilDescriptor new];
  st.depthCompareFunction = MTLCompareFunctionLess;
  st.depthWriteEnabled = true;
  readwrite = [gpu newDepthStencilStateWithDescriptor:st];
  build();
  fprintf(stderr, "%.2f M triangles\n", verts.size() / 3e6);
  model = [gpu newBufferWithBytes:verts.data()
                           length:sizeof(Vertex) * verts.size()
                          options:MTLResourceStorageModeShared];
  verts.clear();
  verts.shrink_to_fit();
  randomTex = tex(1024, 1024, MTLPixelFormatR8Unorm, false, true);
  vector<uint8_t> r(1024u * 1024u);
  for (auto &el : r)
    el = uint8_t(rnd() * 256);
  [randomTex replaceRegion:MTLRegionMake2D(0, 0, 1024, 1024)
               mipmapLevel:0
                 withBytes:r.data()
               bytesPerRow:1024];

  auto cfg = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:dp
                                                                width:2048
                                                               height:1024
                                                            mipmapped:NO];
  cfg.textureType = MTLTextureType2DArray;
  cfg.arrayLength = SKY;
  cfg.usage = MTLTextureUsageRenderTarget | MTLTextureUsageShaderRead;
  cfg.storageMode = MTLStorageModePrivate;
  hemiMap = [gpu newTextureWithDescriptor:cfg];
  shadowmap = tex(4096, 2048, dp);
  canvas = tex(width, height, rgba);
  zeye = tex(width, height, dp);
  composite = tex(width, height, rgba);
  temporal = tex(width, height, rgba, true);
  results = tex(width, height, rgba8, false, true);
}
void draw(id<MTLCommandBuffer> command, const Frame &f, Pipe pipe, Tex color, Tex depth, Tex input = nil,
          bool sum = false, int slice = 0) {
  auto p = [MTLRenderPassDescriptor renderPassDescriptor];
  if (color) {
    auto a = p.colorAttachments[0];
    a.texture = color;
    a.loadAction = sum ? MTLLoadActionLoad : MTLLoadActionClear;
    a.storeAction = MTLStoreActionStore;
    a.clearColor = MTLClearColorMake(0, 0, 0, 0);
  }
  if (depth) {
    auto a = p.depthAttachment;
    a.texture = depth;
    a.slice = slice;
    a.loadAction = MTLLoadActionClear;
    a.storeAction = MTLStoreActionStore;
    a.clearDepth = 1.;
  }
  auto enc = [command renderCommandEncoderWithDescriptor:p];
  [enc setRenderPipelineState:pipe];
  if (depth)
    [enc setDepthStencilState:readwrite];
  [enc setVertexBytes:&f length:sizeof(f) atIndex:1];
  [enc setFragmentBytes:&f length:sizeof(f) atIndex:1];
  if (pipe == art)
    [enc setFragmentTexture:hemiMap atIndex:2];
  if (input)
    [enc setFragmentTexture:input atIndex:0];
  [enc setFragmentTexture:randomTex atIndex:1];
  if (depth) {
    [enc setVertexBuffer:model offset:0 atIndex:0];
    [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:model.length / sizeof(Vertex)];
    if (pipe == art) {
      [enc setRenderPipelineState:space];
      [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
    }
  } else
    [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
  [enc endEncoding];
}
float smooth(float t) {
  t = clamp(t, 0.f, 1.f);
  return t * t * (3.f - 2.f * t);
}
// The ship origin lies on the transporter axis. Each shot samples a continuous
// camera path multiple times per frame for natural motion blur.
Frame camera(int shot, float sec, int idx) {
  Frame f = {};
  V target = Y * .65f;
  float x = 0, y = 0, roll = 0, beam = 0, aperture = .478;

  for (int i = 0; i < SKY; i++) {
    float a = i * 2.39996323f, alpha = (i + .5f) / SKY * 2.f - 1.f, b = sqrtf(1 - alpha * alpha);
    V q = V{cosf(a) * b, alpha, sinf(a) * b};
    V r = normalize(cross(q, Y));
    f.hemi[i] = {q, r, normalize(cross(r, q))};
  }
  float t = sec / 7.f;
  if (shot == 7) {
    t = 101.f / 210.f;
    shot = 1;
  }
  if (shot == 8) {
    t = sec / 5.f;
    float dive = smooth((sec - 2.48f) / 2.58f), aim = smooth((sec - 2.11f) / 2.46f);

    f.eye = V{(-9.5f + 5.1f * sec) * (1.f - .861f * dive), -17.f + 1.81f * sec - 72.f * dive * dive,
              (61.f - 7.16f * sec) * (1.f - .942f * dive)};
    target = V{0.f, -3.48f - .31f * sec - 13.f * aim - 107.f * dive * dive, 0.f};
    beam = smooth((sec - 2.04f) / .319f);
    roll = -.054f + .093f * t + .34f * dive;
    aperture = .49f + .17f * aim;
  } else if (shot >= 4) {
    t = .45f;
    f.eye = V{36.f, 11.f, 32.4f};
    target = V{4.8f, .5f, 0};
    roll = -.006f;
    aperture = .54f;
    if (shot == 4) {
      x = .02f;
      y = .31f;
    }
    if (shot == 5) {
      x = .55f;
      y = .13f;
      aperture = .86f;
    }
    if (shot == 6) {
      x = .01f;
      y = -.013f;
      aperture = .57f;
    }
    shot = 1;
  } else if (shot == 1) {
    f.eye = V{87.f - 87.0f * t, 20.f - 19.8f * t, 44.f - 39.0f * t};
    roll = .104f - .164f * t;
    target = V{4.f * (1.f - t), .75f - .72f * t, 2.93f * t * t * t};
    x = -.28f * (1.f - t);
    y = .13f * (1.f - t);
    aperture = .53f + .058f * t;
  } else if (shot == 2) {
    t = sec / 5.f;
    f.eye = V{-10.f + 28.f * t, -19.f + 9.f * t, 58.f - 33.f * t};
    roll = -.061f + .13f * t;
    target = V{0.f, -3.36f - 3.78f * t, 0.f};
    beam = smooth((sec - 2.16f) / .32f);
    aperture = .52f;
  } else {
    t = sec / 5.f;
    f.eye = V{-15.f - 96.f * t, 7.f + 27.f * t, 15.f + 53.f * t};
    roll = .076f - .12f * t;
    target = V{1, .54, 0};
    x = .12f + .12f * t;
    y = .29f * (1.f - t);
    aperture = .52f;
  }
  f.fwd = normalize(target - f.eye);
  V right = normalize(cross(f.fwd, Y)), up = normalize(cross(right, f.fwd));
  f.right = right * cosf(roll) + up * sinf(roll);
  f.up = up * cosf(roll) - right * sinf(roll);

  float angle = shot == 1 ? -.57f : (shot == 2 || shot == 8) ? -.087f : 1.31f;
  float vertical = shot == 3 ? 7080 : 7160;
  float planet = shot == 1 ? -.86f : (shot == 2 || shot == 8) ? 0.f : .92f;
  float angleDelta = planet - angle;
  float pitch = atan2f(vertical, 4090 * cosf(angleDelta)) -
                asinf(6470.f / hypotf(vertical, 4090 * cosf(angleDelta))) - .005f;
  f.sun = normalize(V{sinf(angle), -tanf(pitch), -cosf(angle)});

  f.sx = normalize(cross(f.sun, Y));
  f.sy = normalize(cross(f.sx, f.sun));
  // Shader controls share a four-float word. The last value stores the
  // perspective preset in the hundreds and the sample count below 100.
  f.info = {aperture, sec, beam, float(samples + shot * 100)};
  float j = float(idx), px = fmodf((idx * .754877666f + .5f), 1.f) - .5f,
        py = fmodf((idx * .569840296f + .5f), 1.f) - .5f;
  if (samples == 4) {
    px = (float((int(j) * 2 + int(j) / 2) % 4) + .5f) * .25f - .5f;
  }
  f.shift = {x, y, px * 2.f / width, py * 2.f / height};
  return f;
}
void render(int shot, int num, bool first) {
  auto cmd = [commandPool commandBuffer];
  Frame f = {};
  for (int j = 0; j < samples; j++) {
    float sec = (num + ((j + .5f) / samples - .5f) * ((shot >= 4 && shot < 8) ? 0.f : .46f)) / 30.f;
    f = camera(shot, sec, j);

    // Geometry stays in the ship frame. Reuse the directional and ambient
    // shadow maps through the complete camera move.
    if (first && j == 0) {
      draw(cmd, f, shadowpipe, nil, shadowmap);
      Frame tmp = f;
      for (int i = 0; i < SKY; i++) {
        tmp.sun = f.hemi[i].direction;
        tmp.sx = f.hemi[i].axisX;
        tmp.sy = f.hemi[i].axisY;
        draw(cmd, tmp, shadowpipe, nil, hemiMap, nil, false, i);
      }
    }
    draw(cmd, f, art, canvas, zeye, shadowmap);
    draw(cmd, f, optic, composite, nil, canvas);
    draw(cmd, f, combine, temporal, nil, composite, j);
  }
  auto blit = [cmd blitCommandEncoder];
  [blit generateMipmapsForTexture:temporal];
  [blit endEncoding];
  draw(cmd, f, tone, results, nil, temporal);
  [cmd commit];
  [cmd waitUntilCompleted];
  error(cmd.error);
  static vector<uint8_t> pixels(width * height * 4u);
  [results getBytes:pixels.data()
        bytesPerRow:width * 4
         fromRegion:MTLRegionMake2D(0, 0, width, height)
        mipmapLevel:0];
  if (fwrite(pixels.data(), 1, pixels.size(), stdout) != pixels.size()) {
    perror("Output stream");
    exit(2);
  }
}
#ifndef ALEXANDRIA_METAL_LIBRARY
static int argument(const char *value) {
  char *end = nullptr;
  errno = 0;
  long parsed = strtol(value, &end, 10);
  if (errno != 0 || end == value || *end != 0 || parsed < 0 || parsed > INT_MAX)
    return -1;
  return int(parsed);
}
int main(int argc, char **argv) {
  @autoreleasepool {
    if (argc != 6) {
      fprintf(stderr, "Use ./film SHOT START END WIDTH SAMPLES > clip.rgba\n");
      return 1;
    }
    int shot = argument(argv[1]), start = argument(argv[2]), end = argument(argv[3]);
    width = argument(argv[4]);
    samples = argument(argv[5]);
    if (shot < 1 || shot > 8 || start < 0 || end < start || end > 209 || width < 320 || width > 4096 ||
        width % 16 != 0 || samples < 1 || samples > 96) {
      fprintf(stderr, "Expected a shot from 1 to 8, ascending frames 0 to 209, width 320 to 4096 divisible "
                      "by 16, and 1 to 96 samples.\n");
      return 2;
    }
    height = width * 9 / 16;
    setup();
    auto before = chrono::steady_clock::now();
    for (int i = start; i <= end; i++) {
      @autoreleasepool {
        render(shot, i, i == start);
        if (i == end || (i - start) % 30 == 0) {
          float t = chrono::duration<float>(chrono::steady_clock::now() - before).count();
          fprintf(stderr, "Frame %4d, %.1fs elapsed, %.2f fps\n", i, t, (i - start + 1) / t);
        }
      }
    }
  }
}
#endif
