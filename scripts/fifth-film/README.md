# Red silk

A 15-second epilogue for Starship Alexandria. The 450 frames run at 30 fps. The game loads a 1280 × 720 MP4 or WebM with a separate English caption track. Each of the four stills can also be read on its own. The film has no spoken lines. Keep the last shot out of promotional cuts.

## Descriptive transcript and sound

- **0–3 seconds** · Kit holds a book open under the bench light. The Archivist’s gloved hand pulls a steel needle up from the fold. A loop of red silk slips through an old hole in the paper. Kit presses the page with her thumb. The thread draws taut with a small pluck.
- **3–6 seconds** · The straight thread becomes the red pull cord on the ferry. Nell, in a yellow sou’wester, draws it down. The blind rattles up. The floor has been swept. A broom leans against the wall. On the table below the radio, someone has left a book open.
- **6–10 seconds** · From the island school, looking up over the bell, we see Alexandria cross the sky from left to right. Her light dips once and returns. We hear water under the engine hum.
- **10–15 seconds** · Across the dark channel, four lamps answer. After a pause the fifth comes hurrying up the steps, its reflection beside the others. Its handle knocks against the frame. The radio opens. Someone turns one page.

## Rebuild

Run from the project root. The standalone studio ZIP mirrors these relative paths, including the hidden directory `.asset-cache/fifth/film`. Use Node with the project lockfile, FFmpeg with libx264, VP9, AAC, Opus and WebP support, Python with NumPy, and Apple Clang with the system SIMD headers for the original hull renderer. The three still plates are included with their editable Blender files.

To re-export the film from the silent graded picture and the mix in the studio ZIP, run `npm ci` once to provide Sharp, then run the finish command below. To change the foley first, run the sound command. Neither operation requires a renderer or a running game.

```sh
bash scripts/fifth-film/build.sh sound
bash scripts/fifth-film/build.sh finish
```

The finish command overwrites only the Red silk files in `public/fifth/film` and the captioned 1080p review MP4 in the studio directory. Use a working copy. The file `public/fifth/film/red-silk.vtt` supplies both sets of captions.

For new animation, run these commands in order. The school command uses a temporary Playwright Chromium profile. It writes the 54 arrival frames, the dark and lit plates and the Quay backdrop. The transit command also supplies `transit.png` to the lunar print. The animatic is a quiet layout rehearsal at five frames per second with the same framing as the finished film.

```sh
bash scripts/fifth-film/build.sh transit
node scripts/fifth-film/boards.mjs
node scripts/fifth/school.mjs
bash scripts/fifth-film/build.sh picture
bash scripts/fifth-film/build.sh sound
bash scripts/fifth-film/build.sh finish
```

To rebuild the tabletop and ferry, run `bash scripts/fifth-film/build.sh plates` before the picture pass. This uses Blender 5.3 through Colab Force on the local Metal GPU. The setting for a remote assignment is absent. Review the device reports, neutral contact sheets and the camera images in `plates` and `inspection`. For individual camera checks, `WIDTH=960 node scripts/fifth-film/edit.mjs --still 32 89 90 137 240 271 376 409` writes PNGs to the film directory.

## Construction and measurements

- The two Cycles sets share curved page geometry and a mottled rag finish. Broken ink strokes suggest lines of type. The book cover stays out of view. The windows use the dimensions of the school ferry in the opening. The room has two exposures, before and after the blind rises. The illustrated hands, sleeves, needle, blind, cast shadows and cord are drawn separately. Cord and thread meet at column 550 on the 960-unit layout.
- The sky uses a fresh projection of the [original hull](../lamplight-orbit/ship.h) on every frame. The silhouettes of the bell and clock locate the camera. Across the water the same [Quay set](../fifth/school.mjs) and lamp path as the game supply the answer. The last lamp rises from frame 354. It reaches its window at frame 405.
- A local Apple M2 Max using Metal rendered the three 2304 × 1296 plates at up to 192 samples. The binding took 18.398 seconds and the two ferry exposures took 28.400 and 32.556 seconds. Total cloud cost was **0 CU**. Both neutral inspections warn about triangle count and depth below zero. The 35,616-triangle tabletop extends 82 mm below its work surface. The 47,300-triangle room has 52 mm floorboards below the walking plane. No meshes ship to the browser.
- The original Foley includes the opening call’s A-flat to D-flat receiver signal. The single page turn uses [Voltiment555’s Book Flip Sounds](https://opengameart.org/content/book-flip-sounds), CC0, from the game’s `page-turn-2.ogg`. The track is shortened to 840 ms, tapered, panned and mixed at 48 kHz. The decoded game cuts measured −22.5 LUFS integrated and at most −4.0 dB true peak.
