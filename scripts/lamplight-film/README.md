# Keep That Light On

The 22-second opening and 82-second trailer share the call from Earth, the ship’s reply, the dive through the clouds and the landing. The trailer follows the Archivist through all eight recovery sites. Watch the wren from “Hope” reappear on the volume that takes its place in the gallery.

The game loads one 720p file on request. A separate caption band remains readable against the changing light. The still version keeps the audio and WebVTT captions while showing a single illustration. Escape or Skip returns focus to the launch panel. Standalone MP4s have the radio lines burned in. Each download has matching WebVTT and SRT captions for the dialogue and sound effects. The 720p share copy also has a selectable English caption track. The [descriptive transcript](Transcript.md) includes visual action too.

## Rebuild an export offline

In an unpacked **Alexandria-Source.zip**, open a terminal in the folder containing `work` and `project`. Use Python 3 with NumPy, FFmpeg and FFprobe. The encoders are libx264, libvpx-vp9, AAC and libopus.

```sh
python3 scripts/lamplight-film/edit.py --project project --work work
```

Open `work/release` for the standalone 1080p opening and trailer, 720p share copy, app movies and captions. Each `work/<shot>` also contains an editable Blender scene and per-frame GPU timings. The project folder contains the original mix, isolated effects, synthesized instruments, two Metal shots and title artwork. The gameplay takes, movement logs and both recovery chimes are in `work/rushes`. Rebuilding from those files requires no account, voice synthesis, GPU session or running game. The frame numbers in `edit.py` are zero-based. The Blender scenes start at 1.

To change the balance of the original voice performances, work in a copy of the archive. Edit `project/pages/dialogue_mix.py` and run it with Python. It rebuilds the 54-second base mix from the original recordings, effects and score. Run the editor again to add the new interlude, Dr. Park, radio treatment, footsteps and interactions. To recompose the underlying music or effects, run the following in the archive first.

```sh
(cd project/score && python3 score.py && python3 mix.py)
(cd project/pages && python3 last_step.py && python3 atmosphere.py && python3 dialogue_mix.py)
```

## Make new shots from the game checkout

Run commands from the checkout root. A fresh production uses the prior *Keep That Light On* editing project for `--project`. Set `project` to the folder containing `pages`, `score` and `cut` in that project, or the `project` folder of the new source archive.

`stage.sh` uses Metal on a Mac, Xcode Command Line Tools and the project’s installed Node dependencies. It transfers the actual hull, per-corner normals and material response from the orbital renderer. The half-float panorama lights the ship and reflects in the dome ribs. The book uses the same Dickinson illustration as the reading room. The Athenaeum comes from the [ruins production pass](../lamplight-ruins/README.md).

```sh
f=.asset-cache/deluge/films
bash scripts/lamplight-film/stage.sh "$f/source"
cp .asset-cache/deluge/final/orangery.blend "$f/source/orangery.blend"
COLAB_FORCE_ALLOW_METAL=1 colab-force blender-run scripts/lamplight-film/reel.py \
  --target local --arg dawn --arg=--frames=1,46,152 --arg=--width=800 --arg=--samples=8 \
  --input "$f/source/hull.bin.gz" --input "$f/source/skylight.f16.gz" --out "$f/test"
```

For a timing rehearsal, generate a few low-resolution PNGs for each missing scene in `$f/test`. After recording gameplay, run the editor with `--preview`. It uses new gameplay, any complete Cycles takes, and rehearsal stills for the rest. It writes `proxy/rehearsal.mp4` and rejects `--install` during rehearsal.

### Render on an authorized GPU

The production scenes use Blender 5.3.0 and Cycles. Check the available balance and rate before allocating a fresh session. Use a unique name. Keep the session warm across shots. The CLI logs the actual backend, device, elapsed time and balance. Confirm OptiX in each shot’s timing JSON and record each job and active session in the project ledger.

| Shot | Frames at 30 fps | Samples | Action |
| --- | ---: | ---: | --- |
| dawn | 168 | 32 | The penumbra leaves the twin domes. |
| sound | 126 | 24 | A lighthouse beam crosses the drowned city and ferry. |
| plunge | 42 | 24 | The transporter descends through three layers of cloud. |
| garden | 106 | 32 | The camera sweeps in to the light beneath the broken glass. |
| bind | 144 | 32 | A restored volume settles on its shelf as the gallery opens up. |

```sh
(
  set -e
  f=.asset-cache/deluge/films
  session=alexandria-film
  colab-force usage
  colab-force session start --name "$session" --gpu L4
  trap 'colab-force session stop --name "$session" && colab-force usage' EXIT
  render_shot() {
    shot=$1
    samples=$2
    shift 2
    colab-force blender-run scripts/lamplight-film/reel.py \
      --target colab --gpu L4 --session "$session" --arg "$shot" --arg=--samples="$samples" \
      --arg=--blend --wall-timeout 14400 --idle-timeout 1250 --out "$f/$shot" "$@"
  }
  render_shot dawn 32 --input "$f/source/hull.bin.gz" --input "$f/source/skylight.f16.gz"
  render_shot sound 24
  render_shot plunge 24
  render_shot garden 32 --input "$f/source/orangery.blend"
  render_shot bind 32 --input "$f/source/wren.png"
)
```

Each run emits a full 1920 × 1080 H.264 take if FFmpeg is installed on the worker. With no FFmpeg it returns a PNG sequence the editor can encode. For isolated review stills, add `--arg=--frames=46,152` to the dawn command and change the output directory. `--arg=--no-render` with `--arg=--blend` rebuilds just the packed scene. Keep new stills, studies and production takes in separate directories.

### Record gameplay and finish

Launch the E2E development server on port 8080 with `npm run dev:e2e`. Close other build tasks editing the live game while recording. The Playwright camera drives keyboard input on deterministic seeds and advances time independently of the speed of screenshots.

```sh
node scripts/lamplight-film/capture.mjs --preview
node scripts/lamplight-film/capture.mjs
python3 scripts/lamplight-film/edit.py --project "$project"
```

Each setup uses ordinary game controls in a fresh session. These are separate expeditions. In the caravan take, the script tries the lock, obtains the weaver’s tally and opens the same coffer. It collects another fragment and the coffer reward off camera. The last page then triggers the five-note salute. Dickinson is the first recovery of a different expedition. The counter stays out of frame across that cut. The close-up of the weaver’s tally uses the game’s compact view at 580 CSS pixels wide. For Dickinson’s poem the camera operator presses A+ twice for the reader’s 150% type. Both shots keep the full pixel density of the display.

| Setup | Seed after `alexandria-` | Goal |
| --- | ---: | --- |
| ship and landing | 4 | Board the transporter, then reach Martha diagonally. |
| harbor | 17 | Pick up the map and preview the lantern room route. |
| cathedral | 109 | Reach Imani beside the rose window. |
| theatre | 236 | Find the folded programme on stage. |
| observatory | 49 | Hear Dr. Park’s excuse for an overdue book. |
| university | 278 | Find the notes on forbidden knowledge. |
| caravan | 27 | Finish the site with Sinbad’s “The Valley of Diamonds.” |
| gardens | 155 | Recover “Hope,” return and watch the volume settle on the shelf. |

Review the rehearsal frames under `$f/rehearsal`. Full takes live under `$f/rushes`. To adjust framing from saved JPEGs, use `node scripts/lamplight-film/capture.mjs --encode landing` or substitute another setup. Inspect the deck and return, silhouette separation, beam continuity, approach to Martha, poem, lantern reflection, book edges and final title. Confirm the gallery lights and sky remain continuous through the dolly. Compare the master and actual 720p player with motion enabled and reduced.

```sh
python3 scripts/lamplight-film/edit.py --project "$project" --install
node scripts/lamplight-film/verify.mjs --write
node scripts/lamplight-film/verify.mjs
PLAYWRIGHT_BASE_URL=http://localhost:8080 npx playwright test e2e/opening.spec.ts
python3 scripts/lamplight-film/archive.py --project "$project"
```

`--opening-only` can finish the 660-frame opening as soon as the three opening renders and the landing are ready. The full trailer runs 2,460 frames. The editor checks duration, frame rate, decoded audio and headroom. The game’s offline verifier checks source and media hashes and compares the caption words to `public/content/gameloop.yaml`.

## Picture

Work at 30 fps in limited-range Rec. 709. The shot grades in `edit.py` soften saturation and compress bright highlights on the two orbital views, descent, glasshouse and binding before the transitions. The mist and clouds retain their original contrast. All gameplay keeps the game’s color. The two dialogue moves finish on the readable text panels. The final push follows the actual shelf animation. A single white-gold glint follows the four-point star in the title emblem, rising and fading with the closing notes.

## Sound and credits

The original score combines *The Call* and *A Second Page*. The approved ElevenLabs synthetic performances feature George, Laura, Chris, Lily and Bella. `radio.py` lifts receiver hiss and the handoff whistle from the isolated effects stem. Both cuts share a sample-identical first 22 seconds before the opening fades out.

The trailer adds *Six Stops*, a 14-bar interlude in D-flat major. `interlude.py` uses the original score’s synthesized instruments. Every ground footstep follows a recorded movement event and the surface underfoot. Dr. Park’s first line uses the in-game recording. The locked and opening sounds come from the game’s vault effects, synchronized with the two presses of E. The browser renders the game’s three-note and five-note chimes offline. For the film they sound a semitone lower to sit in the key of the score. The shelf sound is synthesized in `interlude.py`. A brief leather scrape gives way to a muted wooden knock when the book reaches the back of the case, with a quieter second touch as it settles. See [the game credits](../../ASSET_CREDITS.md) for the source recordings and artwork.
