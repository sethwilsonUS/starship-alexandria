// Transfer the exact procedural Metal hull, normals and linear light into
// Cycles. The equirectangular sky illuminates and reflects in the moving ship.
#define ALEXANDRIA_METAL_LIBRARY
#include "../lamplight-orbit/cinema.mm"

int main(int argc, char **argv) {
  @autoreleasepool {
    if (argc != 2) return 1;
    width = 4096;
    height = width / 2;
    setup();
    // setup has built the model once and advanced the shader noise seed.
    seed = 719262;
    build();
    string root = argv[1];
    auto file = fopen((root + "/hull.bin").c_str(), "wb");
    if (!file) return 2;
    for (const Vertex &v : verts)
      for (auto attr : {v.p, v.n, v.c, v.prop})
        if (fwrite(&attr, sizeof(float), 3, file) != 3) return 3;
    if (fclose(file)) return 4;
    NSError *err = nil;
    NSString *source = [NSString stringWithContentsOfFile:@"vault.metal" encoding:NSUTF8StringEncoding error:&err];
    error(err);
    // Convert equirectangular samples to ship coordinates, Y up, +Z south.
    NSString *shader = [source stringByAppendingString:@R"(
      fragment half4 panorama(Screen s [[stage_in]], constant Frame &f [[buffer(1)]],
                              texture2d<float> rnd [[texture(1)]]) {
        float3 light = 0.;
        for (int i=0; i<4; ++i) {
          float2 uv = s.uv + (float2(i%2, i/2)-.5) / float2(8192.,4096.);
          float lon = (.5-uv.x) * 2.*M_PI_F, lat = (.5-uv.y) * M_PI_F;
          float3 ray = float3(cos(lon)*cos(lat), sin(lat), -sin(lon)*cos(lat));
          light += earth(ray, f, rnd);
        }
        return half4(half3(light*.25), 1.);
      })"];
    library = [gpu newLibraryWithSource:shader options:nil error:&err];
    error(err);
    auto cmd = [commandPool commandBuffer];
    auto image = tex(width,height,rgba,false,true);
    draw(cmd,camera(1,2.,0),pipe(@"full",@"panorama",rgba),image,nil);
    [cmd commit];
    [cmd waitUntilCompleted];
    error(cmd.error);
    vector<uint16_t> data(width*height*4u);
    [image getBytes:data.data() bytesPerRow:width*8 fromRegion:MTLRegionMake2D(0,0,width,height) mipmapLevel:0];
    file = fopen((root + "/skylight.f16").c_str(),"wb");
    if (!file || fwrite(data.data(),sizeof(uint16_t),data.size(),file)!=data.size()) return 5;
    return fclose(file);
  }
}
