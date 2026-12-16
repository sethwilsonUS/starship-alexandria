# Keep That Light On · The late watch

The game opens with 24.2 seconds from the East Branch trailer. The ship answers a call from a flooded city. Daniel describes the beam cutting through the clouds and the Archivist appearing in the ruined library. The [descriptive transcript](Transcript.md) includes the dialogue, action and sounds.

The first mission and opening replay use the same short 720p cut. The phone preview and the title screen also offer the complete 2:04 trailer on request. Each playback requests one video and a separate English WebVTT track. Reduced motion keeps the soundtrack and captions over a still illustration. Skip or Escape takes the player to the deck on their first mission. During a replay or preview, it returns them to the screen where they started.

## Refresh the game films from the 4K edit

First prepare the [full-frame described master](uhd/README.md#conform-and-check) and its WebVTT file in `artifacts/4k/`. The web editor copies each existing game file’s audio packets so the narration, music, final chime and separate opening fade stay in sync. The December 15 source recipes below can recreate those soundtracks if needed.

Both web cuts move closer for the landing. Frames 595–666 use a 1920 × 1080 window just left of center, keeping the Archivist large on small screens and Martha outside the frame until her entrance. The full trailer also moves closer to Martha and Dr. Park so their dialogue spans about 82% of the screen. The camera eases back to full width for the map and for Haven’s chase. All web captions remain separate from the picture.

From the checkout root, use Python 3.11 or later, FFprobe and FFmpeg with libx264 and libvpx. A rebuild requires the same edit and captions. The script checks the picture size, cadence of every frame, color space, duration and audio packet hashes and times. It decodes both streams before saving each result in `.scratch/web/`.

```sh
node scripts/lamplight-film/verify.mjs
python3 scripts/lamplight-film/uhd/web.py
```

Inspect the frame 666 landing hold and fade, the camera moves with Haven at 0:55 and 1:14, and the final title. To redo one file, pass its filename to `web.py`. After review, install the five files in the checkout. The text tracks and fallback transcripts stay in place.

```sh
cp .scratch/web/opening.{mp4,webm} .scratch/web/trailer.{mp4,webm} .scratch/web/trailer-1080.webm public/lamplight/film/
node scripts/lamplight-film/verify.mjs --write
node scripts/lamplight-film/verify.mjs
PLAYWRIGHT_BASE_URL=http://localhost:8080 npx playwright test e2e/first-visit.spec.ts e2e/opening.spec.ts
```

## December 15 game opening

Use Python 3.11 or later with NumPy, FFmpeg and FFprobe. Set `movie` to the approved 2:04 **Starship-Alexandria-Accessible.mp4** and `captions` to its **Accessible-trailer.srt**. Keep both originals outside the site. The editor checks their SHA-256 digests before encoding.

```sh
python3 scripts/lamplight-film/edit.py --accessible-trailer "$movie" "$captions" --work .asset-cache/opening
```

Review both encodes in `.asset-cache/opening/release`. The top 1920 × 1080 pixels preserve the picture and exclude the 200-pixel caption strip. Check the lighthouse at 0:06 and the close landing from frame 595 (0:19.833). The picture holds on frame 666 before fading to black. The first ten timed cues include the two descriptions. Listen for the last word, “library,” through 0:23.840. The audio fade runs from 0:23.860 to 0:24.200, before Martha speaks at 0:24.367.

The editor verifies both exports at 726 frames, 30 fps and 48 kHz stereo. To install the reviewed files and check the fallback transcript, caption timing and source hashes, run these commands from the checkout root. The browser test uses a running test server.

```sh
cp .asset-cache/opening/release/opening.{mp4,webm,vtt} public/lamplight/film/
node scripts/lamplight-film/verify.mjs --write
node scripts/lamplight-film/verify.mjs
PLAYWRIGHT_BASE_URL=http://localhost:8080 npx playwright test e2e/opening.spec.ts
```

## December 15 in-game trailer

Use the same verified master and subtitle file as the opening. Retain all 3,720 frames, the full stereo mix with audio description and the final chime. Crop only the caption strip. Reflow its 50 cues below the picture using [trailer.vtt](../../public/lamplight/film/trailer.vtt). The [fallback transcript](../../src/content/trailerTranscript.json) groups the same text into paragraphs and spells out the audio description label.

The player picks one file when playback starts. Phones use 720p. The larger WebM is for desktop video frames wider than 1,280 physical pixels. Browsers without VP9 and Opus use the 720p H.264 and AAC version. Switching orientation keeps the same stream. All files are static under `public/lamplight/film/`. Keep the MP4 index and WebM cues at the front for early playback and seeking.

To reproduce the exports in Bash, set `movie` and `captions` as above. Use FFmpeg with libx264, libvpx and libopus.

```bash
out=.asset-cache/trailer
mkdir -p "$out"
source_args=(-nostdin -i "$movie" -map_metadata -1)
picture=crop=1920:1080:0:0
ffmpeg "${source_args[@]}" -vf "$picture,scale=1280:-2:flags=lanczos,setsar=1" \
  -c:v libx264 -threads 6 -preset slow -crf 23 -maxrate 1350k -bufsize 1200k \
  -profile:v high -level:v 3.1 -x264-params vbv-init=0.50 -g 60 -pix_fmt yuv420p -c:a aac -b:a 128k \
  -movflags +faststart "$out/trailer.mp4"
encode_webm() {
  local settings=(-vf "$picture,scale=$2:-2:flags=lanczos,setsar=1" \
    -c:v libvpx-vp9 -row-mt 1 -tile-columns 1 -threads 6 -deadline good \
    -b:v "$3" -maxrate "$4" -bufsize "$5" -g 60 -pix_fmt yuv420p -passlogfile "$out/$1")
  ffmpeg "${source_args[@]}" "${settings[@]}" -cpu-used 4 -pass 1 -an -f null -
  ffmpeg "${source_args[@]}" "${settings[@]}" -cpu-used "$6" -pass 2 \
    -c:a libopus -b:a 112k -cluster_time_limit 1000 -cues_to_front 1 "$out/$1.webm"
}
encode_webm trailer 1280 990k 1500k 2000k 2
encode_webm trailer-1080 1920 1650k 2400k 3000k 3
python3 - "$captions" "$out/trailer.vtt" <<'PY'
from pathlib import Path
import sys
cues = []
for block in Path(sys.argv[1]).read_text().strip().split("\n\n"):
    _, timing, text = block.split("\n", 2)
    cues.append(timing.replace(",", ".") + "\n" + text)
Path(sys.argv[2]).write_text("WEBVTT\n\n" + "\n\n".join(cues) + "\n")
PY
```

Check the first ten cues against the opening. Verify Haven’s trilling meow at 1:15.467 and the final chime through 2:04. Copy the reviewed trailer files to the same folder as the opening. Run the two manifest commands above and the browser checks in `e2e/first-visit.spec.ts` and `e2e/opening.spec.ts`.

## Original standalone films

The following production notes cover the original 82-second trailer and its 22-second standalone opening. The trailer follows the Archivist through the eight original recovery sites. Watch the wren from “Hope” reappear on the volume that takes its place in the gallery. Standalone MP4s have the radio lines burned in. Each download has matching WebVTT and SRT captions for dialogue and sound effects. The trailer, share copy and both excerpts have selectable English captions.

## The late watch

A single camera move carries us from the whole ship to the lamp on the reader’s desk. At 0:05 the light on the desk becomes the lantern of a lighthouse at the same place in the frame. The beam starts just outside the flame, inside the steel cage. Its source moves with the sweep through the broken Fresnel lens. The lower edge grazes the brass railing. The radio crackles. The little blue cup on that desk has a counterpart in the game.

The forward gallery uses the game’s original hull. `nocturne.py` cuts away one solid bank of five windows, opens the loft behind it, then installs the brass arches, panes, recessed shelves, a pair of rolling ladders and an aisle in front of the desk. The writer left their pen resting on the curved pages beside a cup of tea. Reflections from Earth travel along the brass as the sun slips behind the hull.

For the launch, the lens tracks from the bow toward the ship’s belly. The light gathers, then we follow three fine threads through the atmosphere. The coda takes us the other way, past the lit windows and out over Earth toward sunrise. As soon as the gallery camera settles, the first light of dawn enters the room. The dissolve leads the orbital camera by four frames. The camera continues behind the title until it becomes opaque. The performances, score, title timing and final wren flight retain their original cues.

## The last recovery

At 0:54 the carpet opens to a three-note phrase. The Archivist draws Sinbad’s page close. That small gesture gives the final salute somewhere to go. When the wren appears on Dickinson’s page, let the first line sit before the bells begin. Listen for the high fifth note at 1:06.8, as the page reaches the top of the lift.

His three steps lead into the beam. Follow the wren as the volume rises past his shoulder. The brass plaque above the shelves dims as the room drops out of focus, leaving the gilt on the book in full light. The camera follows it all the way to the shelf, with a soft knock at 1:14.23.

## The flight home

The travelling camera runs for film frames 2123–2168 in the original gallery set. The approaching book and room meet the original shot at frame 2159. The remaining frames provide handles for checking the join. The first exposure keeps the background out of the camera rays and preserves its reflected light on the book. The second exposure includes both the book and gallery. The two share a motion path, lens, lighting and shutter. The shift in focus behind the bird is timed to the lift. The Blender frame number for both new passes is the film frame minus 2144.

The original camera file is `work/bind/bind.blend`. The matching camera passes are in `work/glide/glide.blend` and `work/approach/approach.blend`. Both contain the wren artwork. The accompanying PNG sequences, crop log and render timings allow the sequence to be inspected or recomposited. See `work/render-ledger.json` for the original GPU runs. The new capture reuses these passes. The three new orbital takes and their full session timing are listed in `work/nocturne-ledger.json`.

## Rebuild an export offline

Extract **Alexandria-Source.zip** to a fresh directory. In a terminal, enter the folder containing `work` and `project`. Use Python 3 with NumPy, FFmpeg and FFprobe. The encoders are libx264, libvpx-vp9, AAC and libopus.

```sh
python3 scripts/lamplight-film/edit.py --project project --work work
python3 scripts/lamplight-film/review.py --work work
```

The 14-second flight excerpt starts on the poem. The 34-second ending starts at the vault. Both excerpts use the 48 kHz master in `work/release/soundtrack.wav`. Open `work/release` for the standalone 1080p opening and trailer, 720p share copy and captions. Each `work/<shot>` also contains an editable Blender scene and per-frame GPU timings. The project folder contains the original mix, isolated effects, synthesized instruments and title artwork. The gameplay takes, movement logs and both recovery chimes are in `work/rushes`. Rebuilding from those files requires no account, voice synthesis, GPU session or running game. The frame numbers in `edit.py` are zero-based. The original Blender scenes start at 1. The matching book passes use the frame offset above.

To change the balance of the original voice performances, work in a copy of the archive. Edit `project/pages/dialogue_mix.py` and run it with Python. It rebuilds the 54-second base mix from the original recordings, effects and score. Run the editor again to add the new interlude, Dr. Park, radio treatment, footsteps and interactions. To recompose the underlying music or effects, run the following in the archive first.

```sh
(cd project/score && python3 score.py && python3 mix.py)
(cd project/pages && python3 last_step.py && python3 atmosphere.py && python3 dialogue_mix.py)
```

## Make new shots from the game checkout

Run commands from the checkout root. A fresh production uses the prior *Keep That Light On* editing project for `--project`. Set `project` to the folder containing `pages`, `score` and `cut` in that project, or the `project` folder of the new source archive.

`stage.sh` uses Metal on a Mac, Xcode Command Line Tools and the project’s installed Node dependencies. It transfers the actual hull, per-corner normals and material response from the orbital renderer. The half-float panorama lights the ship and reflects in the dome ribs. The book uses the same Dickinson illustration as the reading room. The Athenaeum comes from the [ruins production pass](../lamplight-ruins/README.md).

```sh
f=.asset-cache/nocturne/film/work
bash scripts/lamplight-film/stage.sh "$f/source"
cp .asset-cache/deluge/final/orangery.blend "$f/source/orangery.blend"
COLAB_FORCE_ALLOW_METAL=1 colab-force blender-run scripts/lamplight-film/nocturne.py \
  --target local --arg watch --arg=--frames=1,46,152 --arg=--width=800 --arg=--samples=8 \
  --input scripts/lamplight-film/reel.py --input "$f/source/hull.bin.gz" \
  --input "$f/source/skylight.f16.gz" --out "$f/test"
```

For a timing rehearsal, generate a few low-resolution PNGs for each missing scene in `$f/test`. After recording gameplay, run the editor with `--preview`. It uses new gameplay, any complete Cycles takes, and rehearsal stills for the rest. It writes `proxy/rehearsal.mp4` and rejects `--install` during rehearsal.

### Render on an authorized GPU

The production scenes use Blender 5.3.0 and Cycles. Check the available balance and rate before allocating a fresh session. Use a unique name. Keep the session warm across shots. The CLI logs the actual backend, device, elapsed time and balance. Confirm OptiX in each shot’s timing JSON and record each job and active session in the project ledger.

| Shot | Frames at 30 fps | Samples | Action |
| --- | ---: | ---: | --- |
| watch | 168 | 64 | The ship’s silhouette resolves into an intimate look into the gallery. |
| signal | 125 | 64 | Light gathers beneath the hull. The camera follows the beam toward Earth. |
| evening | 78 | 64 | The illuminated ship heads toward sunrise. |
| sound | 126 | 64 | The lighthouse shines through the fog above the drowned city. |
| plunge | 42 | 24 | The transporter descends through three layers of cloud. |
| garden | 106 | 32 | The camera sweeps in to the light beneath the broken glass. |
| bind | 144 | 32 | A restored volume settles on its shelf as the gallery opens up. |

```sh
(
  set -e
  f=.asset-cache/nocturne/film/work
  session=alex-nocturne-film-$(date +%H%M%S)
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
  for shot in evening watch signal; do
    colab-force blender-run scripts/lamplight-film/nocturne.py \
      --target colab --gpu L4 --session "$session" --arg "$shot" --arg=--samples=64 \
      --arg=--width=3200 --arg=--blend --input scripts/lamplight-film/reel.py \
      --input "$f/source/hull.bin.gz" --input "$f/source/skylight.f16.gz" \
      --wall-timeout 4550 --idle-timeout 1400 --out "$f/$shot"
  done
  # The East Branch opening uses this 1080p replacement for the original lighthouse.
  render_shot sound 64 --arg=--width=1920

  # For a new render of another retained take, run only its line below.
  # render_shot plunge 24
  # render_shot garden 32 --input "$f/source/orangery.blend"
  # render_shot bind 32 --input "$f/source/wren.png"
)
```

The three new shots render at 3200 × 1800 with 64 samples and a 0.46-frame shutter. A Lanczos filter resolves the image to the 1080p timeline. Each run emits a full 1920 × 1080 H.264 take if FFmpeg is installed on the worker. With no FFmpeg it returns a PNG sequence the editor can encode. For isolated review stills, add `--arg=--frames=46,152` to the watch command and change the output directory. `--arg=--no-render` with `--arg=--blend` rebuilds just the packed scene. Keep new stills, studies and production takes in separate directories.

### Record gameplay and finish

Work from the game checkout with the Node dependencies and Playwright Chromium installed. Start `npm run dev:e2e` in a separate terminal. Set `base` to a working copy of the unpacked archive, or stage the original mix and Cycles shots there first. Pass `--url` to use another E2E server. The camera drives ordinary keyboard controls on fixed seeds and advances time independently of screenshot latency. Pause edits that could trigger a page reload. Omit the setup names to record all eight sites plus the ship.

```sh
base=.asset-cache/nocturne/film
f="$base/work"
node scripts/lamplight-film/capture.mjs --work "$f" --preview
node scripts/lamplight-film/capture.mjs --work "$f" ship gardens landing caravan
node scripts/lamplight-film/capture.mjs --work "$f" harbor cathedral theatre observatory university
node scripts/lamplight-film/lift.mjs "$f"
```

The ship and close-ups use the 1440 × 864 desktop frame. For the radio call, the camera hides the HTML masthead and dock without changing their layout. A 1376 × 774 crop leaves both hanging lamps and the blue cup in view. Let the first cycle of the clockwork wren play for 7.75 seconds before the take. All 131 frames of the deck now move, with steps from frame 67 and the first wood contact at frame 72. The five wider location setups use the full 1536 × 864 desktop, including the HUD. At the start of each walk the camera briefly hides the offer to leave the transporter pad. The first step restores the live prompts, keeping reflections, weather and ambient animation in motion without adding a freeze at each cut. Their camera covers extra scenery on either side while retaining the same vertical framing. Check that Dr. Park’s portrait and the final line of text remain visible as the camera moves closer.

Sinbad and Dickinson come from separate expeditions. At the House of Caravans, leave the loose page of Oz in place after reading the tally. Collect the coffer reward, then read Sinbad. In the garden, a temporary browser profile starts with sixteen earlier finds including Sinbad. Recover Jane Eyre and the coffer reward on the way to Dickinson’s poem. The camera script checks the game’s completion state on both pages. Only the poem gets the last-page salute.

The reverse angle is a film insert. The game supplies the traveller, deck, shelving and transporter light. The recorder loads the normal ship assets. `home.mp4` holds 45 outbound frames. Keep all 144 original JPEGs under `rushes/home`. The `lift.mjs` step needs frames 57–73 of the returning traveller and the clear frame at 139. It joins them to the two Cycles passes using Sharp and FFmpeg. Repeat this step after any new garden take. The editor compares the current source frames to the SHA-256 digest in `lift.json` before using the reverse angle.

To rerender with Colab Force and an authorized GPU budget, run these commands in an unpacked copy. Use a fresh output folder for each run and verify the framing before replacing the plates.

```sh
colab-force blender-run scripts/lamplight-film/glide.py --target colab --gpu L4 --input work/bind/bind.blend --out takes/glide
colab-force blender-run scripts/lamplight-film/approach.py --target colab --gpu L4 --input takes/glide/glide.blend --out takes/approach
```

The close-up of the weaver’s tally uses the game’s compact view at 580 CSS pixels wide. For Dickinson’s poem the camera operator presses A+ twice for the reader’s 150% type. Both shots keep the full pixel density of the display.

| Setup | Seed after `alexandria-` | Goal |
| --- | ---: | --- |
| ship and landing | 4 | Board the transporter, then reach Martha diagonally. |
| harbor | 17 | Pick up the map and preview the lantern room route. |
| cathedral | 109 | Reach Imani beside the rose window. |
| theatre | 236 | Find the folded programme on stage. |
| observatory | 49 | Hear Dr. Park’s excuse for an overdue book. |
| university | 278 | Find the notes on forbidden knowledge. |
| caravan | 27 | Read “The Valley of Diamonds” with one page still to find. |
| gardens | 155 | Finish the site with “Hope,” walk back and follow the book into the gallery. |

Review sparse rehearsal frames under `$f/rehearsal` and full takes under `$f/rushes`. In a fresh capture directory, keep the JPEGs to adjust framing with `node scripts/lamplight-film/capture.mjs --work "$f" --encode gardens`. Existing recovery chime recordings are reused so their randomized room echo stays identical. Check the page lift, his turn, the beam, the wren at the angle change, the knock and the closing glint. Rebuild the movies before packing an updated archive.

```sh
python3 scripts/lamplight-film/edit.py --work "$f" --project "$base/project"
python3 scripts/lamplight-film/review.py --work "$f"
python3 scripts/lamplight-film/archive.py --work "$f" --project "$base/project"
```

Use `--opening-only` to finish the original 660-frame standalone opening independently or `--trailer-only` for the 2,460-frame trailer. Both read `original.vtt` for the call and landing. The editor checks duration, frame rate, captions, decoded audio and headroom. Only `--accessible-trailer` accepts `--install` for the game.

## Picture

Work at 30 fps in limited-range Rec. 709. The shot grades in `edit.py` soften saturation and compress bright highlights on the two orbital views, descent, glasshouse and binding before the transitions. The mist and clouds retain their original contrast. All gameplay keeps the game’s color. The two dialogue moves finish on the readable text panels. The frame follows the wren as the gallery comes into focus at the end of the flight. A single white-gold glint follows the four-point star in the title emblem, rising and fading with the closing notes.

## Sound and credits

The original score combines *The Call* and *A Second Page*. The approved ElevenLabs synthetic performances feature George, Laura, Chris, Lily and Bella. `radio.py` lifts receiver hiss and the handoff whistle from the isolated effects stem. Both cuts share a sample-identical first 22 seconds before the opening fades out.

The trailer adds *Six Stops*, a 14-bar interlude in D-flat major. `interlude.py` uses the original score’s synthesized instruments. Every ground footstep follows a recorded movement event and the surface underfoot. Dr. Park’s first line uses the in-game recording. The locked and opening sounds come from the game’s vault effects, synchronized with the two presses of E. The browser renders the game’s three-note and five-note chimes offline. For the film they sound a semitone lower to sit in the key of the score. The shelf sound is synthesized in `interlude.py`. A brief leather scrape gives way to a muted wooden knock when the book reaches the back of the case, with a quieter second touch as it settles. See [the game credits](../../ASSET_CREDITS.md) for the source recordings and artwork.
