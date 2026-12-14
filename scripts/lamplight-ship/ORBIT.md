# Earth through the Archive windows

The sky, low clouds and ocean share a 1,530 px radius measured from
deck coordinates (736, 1643). Sunrise and sunset put a small disc at
(311, 157) and (1129, 157). The highlight shoulder reserves white for
the disc so that the atmospheric rim stays legible behind the glass.

The thin cirrus shell runs on a 37 s cycle. The 29 s aurora is a folded
curtain viewed nearly edge on, with a blue-green base and violet upper
edge. Each volume uses a periodic phase with no repeated end frame. The
telescope takes 94 s to cross and return outside the artwork. All three
share the deck clock, respect reduced motion and sit behind the galleries.

## Reproduce

Run from the repository root with Node, the project dependencies and
Python 3. To rebuild the static skies and a local C++17 layout proof in
a separate folder, run

```sh
d=.asset-cache/nocturne/orbit
mkdir -p "$d/proof"
node scripts/lamplight-ship/orbit.mjs "$d/proof"
python3 scripts/lamplight-ship/orbit-render.py --cpu --ss 1 --draft --out "$d/preview"
node scripts/lamplight-ship/orbit-weather.mjs "$d/preview" "$d/proof"
```

Use this production recipe for a full bake. It consumes paid compute.
Check the current allowance and assignments before starting. The CUDA
job is ephemeral. Check that it has been released when the job finishes.

```sh
d=.asset-cache/nocturne/orbit
colab-force usage
colab-force gpu-run scripts/lamplight-ship/orbit-render.py --gpu T4 \
  --input scripts/lamplight-ship/orbit-volume.cu --out "$d/production" \
  --arg=--ss --arg=6 --wall-timeout 600 --idle-timeout 300
colab-force usage
node scripts/lamplight-ship/orbit.mjs
node scripts/lamplight-ship/orbit-weather.mjs "$d/production"
```

A local NVIDIA machine with nvcc can run the same kernel using
`python3 scripts/lamplight-ship/orbit-render.py --ss 6 --out "$d/production"`.
The production script checks the device and each synchronized kernel
launch. The renderer writes 40 RGB frames and `orbit-render.json`.
The packer checks the kernel digest and frames. To repack an unchanged
volume bake, run only the last Node command.

## Checks

The storm atlas is 1664 × 1280 with 16 frames, each 832 × 160.
The aurora atlas is 1664 × 1968 with 24 frames, each 832 × 164.
Both have two columns. Each uses two additive images interpolated
between adjacent frames with transparent margins. Night uses both
atlases, other phases only the storm. The 128 × 64 telescope uses a
normal alpha blend. The three textures add 20.65 MiB of decoded RGBA
before any renderer-specific copies.

Run `node_modules/.bin/vitest run src/game/lamplight/__tests__/orbit.test.ts`
for preloading, wraps, registration and reduced-motion checks. Compare
the live deck in WebGL and Canvas. Watch both sides of the 29 s and
37 s boundaries. The Sun and weather should follow Earth's motion
exactly. The telescope should pass behind the architecture and disappear
with reduced motion.
