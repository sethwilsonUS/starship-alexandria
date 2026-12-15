# The Fifth Light

The school on the far shore has the same windows, stone steps and lamp path in three places. The landing uses the wide exposure. Nell and the child's letter open a closer view. The last shot of [Red silk](../fifth-film/README.md) returns to that view. Lamp positions and ray angles live in [fifthLight.ts](../../src/game/lamplight/fifthLight.ts).

## Rebuild the shore

Use the project lockfile, Playwright Chromium, Blender 5.3.0 and colab-force. Work from the repository root. The local Metal preview uses 9 samples. The optional full render allocates a paid, ephemeral GPU. Check the account and outstanding sessions first. To rebuild from the delivered plates, put the two master PNGs in the directory below and skip the Blender commands.

```sh
node scripts/fifth/school.mjs
D=.asset-cache/fifth/harbour
B=scripts/lamplight-ruins/bake.py
S=scripts/fifth-quay/inlet.py
COLAB_FORCE_ALLOW_METAL=1 colab-force blender-run "$S" --target local --input "$B" --arg preview --out "$D/study"
colab-force usage
colab-force session list
colab-force blender-run "$S" --target colab --gpu L4 --input "$B" --out "$D/master"
colab-force usage
colab-force session list
COLAB_FORCE_ALLOW_METAL=1 colab-force inspect "$D/master/harbour.blend" --out "$D/inspection" --target local --samples 9 --resolution 540 --max-tris 500000
node scripts/fifth-quay/exposure.mjs
node scripts/fifth-quay/waterline.mjs
```

Inspect the contact sheet and summary. The mooring piles extend 14 camera units below the surface by design. The mast, house and boat share a 22° projection with the waves. The full-width 4800 × 1200 beauty and foreground matte are combined with the school drawing, cropped to the safe 15 × 5 cell area and exported at 1200 × 400. The image ends immediately above the playable pier. The clock still peeks out of the water at the left. If the art is unavailable or a future layout needs the space, the original landing remains.

At the pier the lamp rests for ten seconds, descends in five, stays behind the wall for eight and returns in three. The cycle is 32 seconds. The broken beacon turns once every 19.04 seconds, moving only through about eight degrees in the visible portion of the turn. The beam never touches the player. Motion off keeps the beam still and all five lamps at home.

### Water at the pier

The 600 × 100 lossless waterline map uses the same foreground matte. Its red channel limits the moving surface to open water. Green and blue encode distances to the hull or stonework and the lower pier. [Channel waves](../../src/game/lamplight/channel.ts) cross at different speeds and break up reflected light. [Outer water](../../src/game/lamplight/outerWater.ts) follows each generated shoreline, with less contrast on the shallow crossings.

One [tide clock](../../src/game/lamplight/tide.ts) sets the side and strength of each contact, 3.05 to 4.95 seconds apart after the first swell. The [wash and retreat](../../src/game/audio/lapping.ts) play through the harbour Ambience channel and duck with narration. Reduced motion leaves the surface still and respects the separate audio preference. Without Web Audio the original loop continues. With no waterline map the channel keeps its original painted surface.

## Print and opera

Place the pinned 16-pixel-per-degree lunar elevation TIFF in `.asset-cache/fifth/plate/ldem_16_uint.tif` or let the print tool retrieve it from NASA. Only elevation is sampled. The tool checks the source digest before drawing. Clang with Apple's SIMD headers and FFmpeg produce the transit silhouette using the original orbital hull.

```sh
bash scripts/fifth-film/build.sh transit
node scripts/fifth/plate.mjs
node scripts/fifth/wings.mjs
```

The two wings exposures share a drawing. The second is revealed by Lucien's invitation. [Resonance](../../src/game/audio/resonance.ts) synthesizes the chair, spoon and porcelain, the struck copper basin and its answer aboard ship. These effects use the sound-effects channel and leave room for dialogue. There are no new voice files.

## Companion builds

- [Nave, wet screen and distant street](../fifth-choir/README.md)
- [Kit, Felix and the second cup](../lamplight-cast/README.md)
- [Eight keepsakes, including the hinged locket and cylinder](../fifth-bench/README.md)
- [Three illustrated bookplates](../fifth-reader/README.md)
- [Film, captions, mix and four stills](../fifth-film/README.md)

After inspecting the running game on both renderers, pin an approved export with `node scripts/fifth/manifest.mjs --write`. The routine `npm run validate-assets` compares the exact file list, hashes, byte counts and picture sizes to [the approved manifest](../../public/fifth/manifest.json). Media container metadata can change on re-encode. Check the decoded streams and cues before accepting any changes. The crew sheets have their own cast manifest. All production media is served locally.
