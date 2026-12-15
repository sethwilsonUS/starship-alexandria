# Starship Alexandria in orbit

This source draws the starship and planet used for the title illustration and trailer. It runs offline on a Mac. The shipped illustrations and trailer work without this tool.

The exterior follows the game's illustrated twin-domed starship. Gold ribs divide the observatories, hanging lanterns and rows of miniature books appear behind the gallery windows, and the four-point compass on the hull matches the library deck. The Earth view has imagined coastlines. No external textures, models, fonts, or generative artwork are loaded.

## Reproduce the title illustration

Use a Mac with Metal, Xcode Command Line Tools, and FFmpeg with libx264. Run these commands in this directory. The renderer compiles its Metal shader at runtime through macOS.

```sh
make
./frame.sh 7 101 1920 64
mv shot-7-101.png hero.png
./frame.sh 7 101 3840 48
mv shot-7-101.png hero-4k.png
```

The 1920×1080 render on the reference M2 Max has SHA-256 hash
`a03f4989d30c6d0cf14006162f39e539b0f4df49905fee057fd0c66c6b6a58dd`.
Shader arithmetic and PNG compression can vary by hardware and tool version.

## Reproduce the motion masters

The clips use 1920×1080, 30 fps, Rec. 709 H.264 video with no soundtrack. The editing project supplies music and effects. Each command replaces the corresponding MP4 in this directory.

```sh
./export.sh 1 48   # approach.mp4, 210 frames
./export.sh 8 64   # descent.mp4, 150 frames
./export.sh 3 40   # homeward.mp4, 150 frames
./export.sh 2 32   # beam.mp4, 150 frames, alternate underside shot
```

In the descent shot the transporter charges at 0.86 seconds and ignites at 2.04 seconds. The camera follows the shaft down into the atmosphere. The closing frame matches the game's arrival fade in RGB (9, 39, 63).

To preview any individual frame, use `./frame.sh SHOT FRAME WIDTH SAMPLES`. Use 8 samples at width 960 for quick camera checks. The width must be a multiple of 16. The rendering program writes raw RGBA bytes to standard output. Both shell wrappers pass those bytes directly to FFmpeg.

## How to change the shot

- `ship.h` builds the original 3D model by lofting panels, rings, and domes. The X axis runs to the bow, Y points up, and the transporter lies on the central vertical axis.
- `cinema.mm` defines the camera moves and render passes. The renderer casts 32 ambient shadow maps and a separate sun shadow, samples each 1/30-second frame at subpixel offsets across a 46% shutter interval, and accumulates in linear light.
- `vault.metal` shades the metal and glass. A ray intersects a spherical Earth, which receives procedurally calculated continents, cyclonic clouds, and a glowing atmospheric limb. The transporter uses a volumetric core, accelerating wavefronts and spiraling amber and turquoise filaments. The final pass adds lens bloom and tone maps to display color.

Original artwork and software released under the included MIT license.
