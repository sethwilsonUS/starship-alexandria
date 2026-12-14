// Project the cirrus shell and auroral curtains into the same sphere as
// orbit.mjs. Units are logical deck pixels, with +Z towards the observer.
// Only the resulting textures are used by the browser.
#include <math.h>
#include <stdio.h>
#ifdef __CUDACC__
#include <cuda_runtime.h>
#define FIELD __device__ inline
#else
#define FIELD inline
#endif

struct Light { float r, g, b; };
constexpr float PI2 = 6.28318530718f;
constexpr float R = 1530.f;

FIELD float sat(float x) { return fminf(fmaxf(x, 0.f), 1.f); }
FIELD float mix(float a, float b, float t) { return a + t * (b - a); }
FIELD float smooth(float x) { return x*x*(3.f - 2.f*x); }
FIELD float gate(float a, float b, float x) { return smooth(sat((x-a)/(b-a))); }
FIELD float square(float a) { return a*a; }
FIELD float bell(float x, float s) { return expf(-square(x/s)); }

FIELD float corner(unsigned int i) {
    i ^= i >> 16; i *= 0x7feb352dU;
    i ^= i >> 15; i *= 0x846ca68bU; i ^= i >> 16;
    return ((float) i / 2147483648.f) - 1.f;
}
FIELD float noise(float x, float y, float z) {
    int a = (int)floorf(x), b = (int)floorf(y), c = (int)floorf(z);
    float u = smooth(x-a), v = smooth(y-b), w = smooth(z-c);
    constexpr unsigned int dx = 1759u, dy = 11939u, dz = 43787u;
    unsigned int off = a*dx + b*dy + c*dz;
    float front = mix(mix(corner(off), corner(off+dx),u),
                      mix(corner(off+dy), corner(off+dy+dx),u),v);
    off += dz;
    return mix(front,mix(mix(corner(off),corner(off+dx),u),
                         mix(corner(off+dy),corner(off+dy+dx),u),v),w);
}

FIELD void fold(float &x, float &y, float px, float py, float w, float d, float rotation) {
    float a = rotation*bell(x-px,w)*bell(y-py,d);
    float u = x-px, v = y-py;
    x = u*cosf(a) - v*sinf(a) + px;
    y = u*sinf(a) + v*cosf(a) + py;
}

// Advect on closed paths. The phase travels west to east.
// Higher layers catch a faster wind.
FIELD float density(float x, float y, float h, float t) {
    if (h >= 5.6f || h <= 0.f) return 0.f;
    float u = x, v = y;
    float w = t - x*0.017f + y*0.012f;
    u += (7.f + h*.65f)*sinf(w) + 2.5f*sinf(w*2.f+x*.043f);
    v += (4.f + h*.55f)*cosf(w) + 3.4f*sinf(w*2.f+y*.026f);

    // Cyclonic bands curl around a warmer core, above the baked low clouds.
    float X = u, Y = v;
    fold(X,Y,-427.f,429.f,164.f,151.f,1.83f);
    fold(X,Y,369.f,395.f,146.f,165.f,-2.28f);
    fold(X,Y,39.f,309.f,183.f,109.f,.97f);
    float field = noise(X*.008f,Y*.012f,4.07f);
    float bend = noise(X*.023f,Y*.017f,12.9f+h*.062f);
    float p = X*.014f + .41f*bend, q = Y*.033f + .75f*field;
    float d = field*.38f + .32f*bend + .53f*noise(p,q,h*.108f+19.3f);
    d += .32f*noise(p*1.93f+.31f*q,q*2.1f-.21f*p,h*.204f+41.6f);
    d += .19f*noise(X*.099f, Y*.163f, h*.34f+33.f);
    d += .09f*noise(X*.23f,Y*.33f,h*.79f+102.f);
    return gate(.14f,.53f,d-.23f*square((h-2.64f)*.36f)) *
           gate(0.f,1.3f,h) * gate(5.6f,3.4f,h);
}

FIELD Light storm(float x, float y, float t, int steps) {
    float dx = x - 736.f, dy = y - 1643.f;
    float d = sqrtf(dx*dx+dy*dy), depth = R-d;
    if (depth<0.f) return {};
    float z0 = sqrtf(square(R+5.6f)-d*d);
    float dz = (z0-sqrtf(R*R-d*d))/steps;
    float T = 1.f, sum = 0.f;
    for(int i=0;i<steps && T>.025f;i++) {
        float z = z0 - (i+.5f)*dz;
        float h = sqrtf(z*z+d*d)-R;
        float u = R*dx/d, v = R*atan2f(z,d);
        float rho = density(u,v,h,t);
        if (rho<.003f) continue;
        // Optical depth towards the sun lights crests and darkens their lee.
        float optical = 0.f;
        for(int j=1;j<=5;j++)
            optical += density(u-.53f*j,v-1.93f*j,h+.72f*j,t);
        float transmittance = expf(-rho*dz*.157f);
        sum += T * (1.f-transmittance) * (.38f+.62f*expf(-optical*.79f));
        T *= transmittance;
    }
    float light = sum*gate(1.5f,38.f,depth)*gate(381.f,324.f,y);
    return {light*.83f,light*.916f,light};
}

// A ribbon is thin across the magnetic field and extends vertically through
// two emission layers. Look along a tangent through a succession of folds.
FIELD Light aurora(float x, float y, float t, int steps) {
    float dx = x - 736.f, dy = y - 1643.f;
    float d = sqrtf(dx*dx+dy*dy);
    float base = d-R;
    if(base < -78.f || base > 213.f) return {};
    float lon = R*atan2f(dx,-dy);
    Light C = {};
    for(int i=0;i<steps;i++){
        float z = ((i+.5f)/steps - .5f)*2.f;
        if (base<0.f && z<0.f) continue;
        float h = base+76.f*z*z;
        if(h<1.f) continue;
        float u = lon + h*(.095f + .047f*sinf(t+.014f*lon));
        float v = u*.0115f - z*.77f;
        float bend = .202f*sinf(3.5f*v+t+z*2.f) + .072f*sinf(7.6f*v-.67f*z-t);
        float ribbon = z + .51f*sinf(v + .63f*sinf(v*2.1f+2.9f) + .245f*sinf(t-v)) +
                       .22f*cosf(v*2.2f+2.3f) + bend;
        float gap = .75f+.25f*cosf(v*2.6f + 1.43f*sinf(v) - t);
        float envelope = bell(ribbon, .142f)*gate(1.f,.85f,fabsf(z))*gap*
                         (z<0.f ? gate(0.f,10.f,base) : 1.f);
        if (envelope<.001f) continue;
        float wave = .5f+.5f*sinf(2.f*t-.021f*u+z*.8f);
        float thread = .6f+.26f*noise(u*.14f+.31f*sinf(t-v),z*3.f,5.1f)+
                       .14f*noise(u*.43f,z*7.f,23.43f);
        float curtains = (1.14f+.72f*wave)*square(thread+.14f) * envelope *
                         (5.35f/steps)*gate(9.f,24.f,h);
        float height = h-24.f-6.f*wave;
        float oxygen = bell(height,13.f)+.54f*bell(height-19.f,38.f);
        float nitrogen = .52f*bell(height-52.f,40.f);
        float cherry = .42f*bell(height+8.f,4.f);
        C.r += curtains * (.09f*oxygen+.67f*nitrogen+cherry);
        C.g += curtains * (1.08f*oxygen+.2f*nitrogen+.06f*cherry);
        C.b += curtains * (.81f*oxygen+1.11f*nitrogen+.41f*cherry);
    }
    float fade = gate(-33.f,3.f,y) * gate(293.f,245.f,y);
    return {fade*(1.f-expf(-C.r)),fade*(1.f-expf(-C.g)), fade*(1.f-expf(-C.b))};
}

FIELD void sample(unsigned char *out, int i, int width, int height, int effect, float t, int ss, int steps) {
    int x=i%width, y=i/width;
    Light sum = {};
    for (int b=0;b<ss;b++) for (int a=0;a<ss;a++){
        float X=2.f*(x+(a+.5f)/ss)-112.f;
        float Y=2.f*(y+(b+.5f)/ss)+(effect ? -35.f : 62.f);
        Light value = effect ? aurora(X,Y,t,steps) : storm(X,Y,t,steps);
        sum.r += value.r; sum.g += value.g; sum.b += value.b;
    }
    float fade = gate(2.f,63.f,(float)x)*gate(width-3.f,width-63.f,(float)x) /
                 (ss*ss);
    out[i*3+0] = (unsigned char)(sat(fade*sum.r)*255.f+.5f);
    out[i*3+1] = (unsigned char)(sat(fade*sum.g)*255.f+.5f);
    out[i*3+2] = (unsigned char)(sat(fade*sum.b)*255.f+.5f);
}

#ifdef __CUDACC__
__global__ void tile(unsigned char *out, int width, int height, int effect, float t, int ss, int steps) {
    int i = blockIdx.x*blockDim.x+threadIdx.x;
    if (i<width*height) sample(out,i,width,height,effect,t,ss,steps);
}
#define GPU(f) do { cudaError_t code = (f); if (code != cudaSuccess) return cudaGetErrorString(code); } while (0)
extern "C" const char* device(char *name) {
    cudaDeviceProp props;
    GPU(cudaGetDeviceProperties(&props,0));
    snprintf(name,256,"%s, %d SMs, compute %d.%d",props.name,props.multiProcessorCount,props.major,props.minor);
    return nullptr;
}
#endif
extern "C" const char* render(unsigned char *out, int width, int height, int effect, float turns, int ss, int steps) {
#ifdef __CUDACC__
    unsigned char *buffer = nullptr;
    int bytes = width*height*3;
    GPU(cudaMalloc(&buffer, bytes));
    tile<<<(width*height+127)/128,128>>>(buffer,width,height,effect,turns*PI2,ss,steps);
    GPU(cudaGetLastError());
    GPU(cudaDeviceSynchronize());
    GPU(cudaMemcpy(out,buffer,bytes,cudaMemcpyDeviceToHost));
    GPU(cudaFree(buffer));
#else
    for(int i=0;i<width*height;i++) sample(out,i,width,height,effect,turns*PI2,ss,steps);
#endif
    return nullptr;
}
