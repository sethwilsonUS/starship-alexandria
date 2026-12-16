# Reviewing the artwork

The review is local. Start at `artifacts/polish/Review.html`. Its two media folders, `before` and `after`, must remain alongside it. The links to the three films use the adjacent `artifacts/4k` directory. These files, the local diagnostic inputs and the uncompressed film takes are excluded from Git.

## Repeat a walk

Run the scripts on Node 26 from the checkout root with Chrome, Playwright and FFmpeg. Start each revision independently with `npm run build:e2e` and `NEXT_PUBLIC_E2E=1 node_modules/.bin/next start -H 127.0.0.1 -p PORT`. Keep the baseline and revised camera outputs in separate folders. The example uses the baseline and review ports from this pass. The before build includes the experimental selector.

```sh
FILM_URL=http://127.0.0.1:33614 node scripts/visual-polish/walk.mjs before
FILM_URL=http://127.0.0.1:33618 node scripts/visual-polish/walk.mjs after
```

Use a new pass name to avoid overwriting previous walks. A list after the name restricts the visits, for example `deck0 library library-b`. The script installs an isolated local save, advances the scene clock and drives the keyboard. The clips retain their simulated duration. The JSON files record controls, positions, camera, fragments and a map fingerprint. Texture estimates count the first mip level of 2D textures on the game’s WebGL context at four bytes per texel. They exclude renderbuffers, browser caches and driver overhead.

## Measure without the capture clock

Use the same hardware and viewport for both builds. Change the pass and URL together when repeating the commands for the other side. The measurement scripts use real browser time.

```sh
export FILM_URL=http://127.0.0.1:33618
node scripts/visual-polish/delivery.mjs after
ROUNDS=2 node scripts/measure-graphics.mjs > artifacts/polish/after/timing.jsonl
```

## Rebuild the local viewer

The generator reads the walk results. It can reuse the paired diagnostic stills and clips already in the review directory. To refresh them from working material, the two sets of cart and contact captures live in `.scratch/contact/{before,after}`, the 3× detail comparisons in `.scratch/dressing/{original,final}`, and the original and revised Haven proofs independently in `.scratch/baseline/original/.scratch/uhd` and `.scratch/uhd`. The two proof sets are captured from their own checkouts, using the [film instructions](../lamplight-film/uhd/README.md). The review package includes the separate staging scripts and map measurements under `evidence`.

For a fresh edit, regenerate the silent excerpts from the two folders containing the full-frame described movies. This rewrites only the local comparison media. The generator verifies map, route and pose matches, checks for missing media and embeds the catalog in the local page.

```sh
sh scripts/visual-polish/compare-film.sh "$ORIGINAL_4K" artifacts/4k
node scripts/visual-polish/gallery.mjs
FULL=1 node artifacts/polish/evidence/gallery.mjs
```

The last command uses the local Playwright and axe installations and writes diagnostic screenshots to `.scratch/qa`. It checks zoom, keyboard controls, playhead preservation, narrow layouts and the dimensions and durations of the paired files. Review the images as well. A structural test cannot decide whether a pose feels grounded.
