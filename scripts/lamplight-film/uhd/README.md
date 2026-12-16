# Keep That Light On in 4K

Build from the root of the checkout. The movies go to `artifacts/4k/` and never replace the in-game film. Scratch footage stays under `.scratch/uhd/`. Neither folder is part of the game download.

The standard cut runs 108 seconds with the original stereo mix and 40 switchable English cues. The 124-second described edit retains the longer chase, slow blink, printer and nuzzle, Daniel’s narration and 50 switchable English cues. The open-caption version uses that same audio track and shows the entire scene above a dedicated caption band. All three keep the original 15 chapter markers and run at 3840 × 2160, 30 fps, SDR Rec. 709.

Each edit has its own Markdown transcript generated from its verified caption track and chapter times. Both transcripts link to the shared visual guide and credits. The open-caption edition uses the described transcript.

## Production sources

Supply these locations in your shell. The original projects remain read-only. The capture scripts use the game's own saves, artwork and keyboard controls. One local E2E camera exposes the running game for filming. The normal build ignores its URL parameter.

| Variable | Source |
| --- | --- |
| `CUT` | East Branch edit directory with `described_picture.py`, `work/`, `desk/`, `type/`, `project/`, `fortune/` and `render/` |
| `STUDIO` | Meridian-Studio.zip containing the original Blender room passes |
| `WORK` | Nocturne film work folder with the packed orbital, greenhouse and binding scenes |
| `WELCOME` | Fortune handoff’s `Take-notes/welcome/` folder, including its original plates and vector sources |
| `LOCKET` | Austen locket master directory with `fortune-000.png` through `fortune-118.png` at 2304 × 1296 |

Use the project’s Node toolchain, Chrome with Metal, Blender 5.3 through colab-force, Python 3 with NumPy, FFprobe and FFmpeg with x264. Rendering open captions also needs libass. The caption script recognizes Homebrew’s ffmpeg-full installation.

## Film the game

For both Haven takes, including proofs, prepare the [foreground detail passes](../../lamplight-ruins/README.md#foreground-detail-passes) with the film-only option. The camera reads the local color and normal pair in `.scratch/detail/` to keep the library props and book cart sharp during the push in.

In one terminal, prepare the 5840 × 3280 sunrise deck and start a local, instrumented release build.

```sh
node --experimental-strip-types scripts/lamplight-ship/deck-detail.mjs "$STUDIO" --trailer
npm run build:e2e
NEXT_PUBLIC_E2E=1 node_modules/.bin/next start -H 127.0.0.1 -p 33604
```

In another terminal, run the takes. The launcher’s playable settings stop at Ultra. The filming scripts use the separate `?capture=uhd` camera, rerasterize cast poses from vectors, and run the simulation on a controlled clock. They can take longer than real time.

```sh
u=scripts/lamplight-film/uhd
node "$u/archive.mjs"
node "$u/haven.mjs" --tag
node "$u/haven.mjs"
node "$u/chest.mjs"
node "$u/reader.mjs"
node "$u/recovery.mjs" "$CUT"
node "$u/welcome.mjs" "$WELCOME"
```

Use `PROOF=1` for archive, chest and recovery or `--proof` for Haven, reader and welcome to check framing. For individual archive retakes, pass one or more names from the script’s take list. The ship take covers the deck, departure and arrival. Harbor includes the map.

## Film the miniatures

The local Eevee pass keeps the original camera keys, depth of field and timing. Keep each render in its own directory so the source stills stay out of the game. The printer has 96 camera keys and runs longer in the audio-described cut.

```sh
u=scripts/lamplight-film/uhd
d=.scratch/uhd
export COLAB_FORCE_ALLOW_METAL=1
colab-force blender-run "$u/blender.py" --target local --arg eevee --wall-timeout 2400 \
  --input "$CUT/desk/East-Branch.blend" --out "$d/desk"
cp "$d/desk/ad-printer.mp4" "$d/"
for shot in watch garden bind; do
  colab-force blender-run "$u/blender.py" --target local --arg eevee --wall-timeout 2400 \
    --input "$WORK/$shot/$shot.blend" --out "$d/render-$shot"
  cp "$d/render-$shot/$shot.mp4" "$d/"
done
ffmpeg -framerate 30 -start_number 0 -i "$LOCKET/fortune-%03d.png" -frames:v 119 \
  -vf 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709' \
  -c:v libx264 -crf 10 -threads 4 -preset veryfast "$d/fortune.mp4"
```

## Conform and check

```sh
u=scripts/lamplight-film/uhd
python3 "$u/master.py" "$CUT" --standard
python3 "$u/master.py" "$CUT"
python3 "$u/accessible.py" "$CUT"
```

The editor reads the original cut list and uses both original 48 kHz WAV mixes. Use `--proof` to rehearse with small proxies. A final encode requires the UHD takes. The script checks their dimensions, duration, caption text and timing, chapter count, and audio description flag. The accessible export compares the audio hash and chapter times against the clean described movie. It also measures every line of open captions in the encoded movie. Use `accessible.py "$CUT" --check` to repeat that audit.

These are mixed-source UHD masters. The lighthouse, ship’s signal, descent and final engine glow retain the 1080p Cycles shots because the alternate renders lost their volumetric light. Two return transitions use eight frames of the existing HD footage. The locket comes from the higher-resolution PNG sequence. The 4K game scenes retain some lower-resolution game textures, and Kit’s welcome combines new vector renders with the original plates. Open captions use a 342-pixel band below an uncropped 3232 × 1818 image on a 3840 × 2160 frame.
