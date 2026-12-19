# The Meridian · Library deck

The reading room, domed galleries, clockwork wren, orbital panorama and bindings are original art for Starship Alexandria. © 2025–2026 Seth Wilson, under the [project MIT license](../../LICENSE). The coastlines and weather on Earth are fictional.

[Deck runtime](../../src/game/lamplight/ship.ts) · [Sky and weather](ORBIT.md) · [Asset inventory](../../public/lamplight/ship/manifest.json) · [Production ledger](../../docs/RENDER_LEDGER.md)

## A room that remembers

In the archive dome, an embroidered runner leads to the central shelves and the clockwork wren. Kit Finch works on the left. A loose end of red thread trails over her bench beside an unfinished gathering. On the right, Felix Moss keeps a letter under a brass sighting compass. A wax seal catches the light.

The reading desk sits in its own bay on the left. Across the floor, two beacon lamps mark the back of the transporter. A path leads from the pad to the glass passage in the left foreground. Look for a star over an open book on the archway and three arrows inlaid in the floor. The other galleries beyond the windows mark the growing collection.

Click Kit Finch or Felix Moss, or walk up and press E. With game controls focused, K and F visit Kit and Felix and start a conversation. Ask Kit about the flowers and about the little blue pane. On an empty ship, visit Felix three times to learn where the wren got its spring.

| Fragments recovered | What changes |
| ---: | --- |
| 0 | An open reading room. The clockwork wren perches in the space between two observation windows. |
| 7 | A restored manuscript appears under glass on the sill. |
| 12 | Flowers, trailing vines and lamps fill the balcony. |
| 21 | The first full shelf opens the gallery to port, on the left. |
| 42 | The second shelf opens the gallery to starboard. Two high stacks of books rise on either side of a pierced brass dial. |
| 84 | A vaulted bridge joins the two outer galleries. |
| 105 | The fifth full shelf brings fan vaults, arched canopies and stained glass around the wren. |
| 147 | The Dome of the Index rises beside the port gallery. |
| 155 | The present collection is complete. The eighth shelf holds eight volumes. |

One fragment fills one socket. Three rows of seven fill a bay. The latest occupied bay is shown on arrival. The selector can display any older bay without changing the building. Only the visible bindings need sprites. The shelf model also supports future books, lighting another gallery window at 168 fragments and every 42 thereafter, up to twenty lights.

The orbital light advances every three fragments through sunrise, day, sunset and night. The current collection determines both the light and the architecture, with no new save fields. Boot requests one room and one matching sky. If older fragment IDs have retired, the launch gate waits for the corrected view. On the return trip we load only changed artwork during transport. A failed transfer leaves the previous complete pair in place, with its own description, and the new fragments still saved. Reopening the game requests the correct artwork. The Deck tab describes what is actually visible.

## The moving parts

- A brass wren turns on the pin at (720, 177). [Wren](wren.py) animates its individual parts in Blender. [The packer](wren.mjs) checks for clipped feathers and compares the last and first pose. It packs 96 unique poses at 20 fps. The wren wakes about seven seconds after boarding, then rests between turns.
- [Gleam](gleam.py) borrows the exact deck camera, materials and furniture. The ordinary light sources are disabled so only the moving reflection from the port window contributes. [Reflections](reflections.mjs) feathers the edges, tests the extra closing frame, packs 24 samples of reflected light and adds two small plumes of steam above the cup. Only these small rectangles change.
- [Orbital weather](ORBIT.md) shares the projection of the planet. Clouds, aurora and a passing telescope have different periods. Glass, railings and wings cover the sky as they would in a physical set. Phaser blends successive light samples on WebGL and Canvas.
- The same ship clock controls the glints, dust and reflected light. Reduced motion holds a quiet composition and places a new binding immediately. With motion on, the existing short flight from the pad still plays. The continuous close-up of a book entering the shelf belongs to [the film](../lamplight-film/README.md).

## Verify the game

Run these commands from the repository root with the Node version in `.nvmrc`, dependencies from `npm ci` and Playwright Chromium installed.

```sh
node --experimental-strip-types scripts/lamplight-ship/verify.mjs
npm test -- src/game/lamplight/__tests__ src/game/scenes/__tests__/BootScene.test.ts
SHIP_PREVIEW=.asset-cache/meridian/views node scripts/lamplight-ship/playtest.mjs
SHIP_CANVAS=1 node scripts/lamplight-ship/playtest.mjs
npm run test:e2e -- e2e/deck.spec.ts e2e/deck-restoration.spec.ts
```

The verifier checks hashes, dimensions, preload names, windows, every pixel of the walkable floor, binding frames and shelf arithmetic through 1,000 fragments. It tests the registration of the open book, transporter star and wren’s pin in each painting. Unit tests include a library of 10,000 fragments. The isolated Phaser playtest exercises all four rooms and times of day, advances the real update loop, freezes motion and changes shelves mid-flight. The browser journeys use real saves, keyboard and pointer input. They include retiring an ID, collecting fragment 42 and returning to a previously filled shelf.

## Render and rebuild

[Deck](deck.py) builds a physical set in Blender 5.3.0. All four rooms share the 1440 × 864 reference projection, extended to 2336 × 1312 to reveal the sides or ceiling as the desktop window changes. The cap on each axis limits the drawing buffer. The deck has a subfloor beneath the walking plane. Its lowest point at −0.275 m is intentional. Switch collection visibility in both the viewport and render panels to inspect the exterior galleries. The saved light pass has a render border around the floor.

### Archive projection

The walking rectangle runs from (218, 554) to (1270, 818) in logical pixels. The camera and 21 book sockets still use the original projection. Keep the same framing in all four architectural stages. The desk and pad are built from their floor points with `backproject`, while the book and lamp coordinates below describe where to centre their overlays.

| Feature | Logical point |
| --- | --- |
| Reading desk approach | (228, 604) |
| Open book and reading lamp | (214, 425) and (318, 386) |
| Kit and Felix, at the feet | (550, 518) and (890, 518) |
| Felix’s desk lamp | (1032, 403) |
| Transporter star | (1200, 610) |
| Passage arch and nearby floor arrows | (75, 575) and (187, 830) |
| Foreground ledge lamps | (5, 849) and (1435, 849) |

### Local production

For a local composition study, set the plan to `hearth`, `garden`, `orrery` or `rose`. The optional blend file saves the first pass.

```sh
blender -b --factory-startup --python-exit-code 1 -P scripts/lamplight-ship/deck.py -- \
  --out "$PWD/.asset-cache/meridian/preview" --scale 50 --samples 8 --blend \
  --plan garden --passes sunrise sunset
```

For a complete local rebuild run `sh scripts/lamplight-ship/build.sh`. It uses Blender, Python 3, a C++17 compiler and the project dependencies. On macOS the deck script can use Metal. Set `SHIP_CPU=1` for CPU comparisons. For an offline repack of existing masters, supply the render root and the directory containing the [orbital bake](ORBIT.md).

```sh
sh scripts/lamplight-ship/build.sh /path/to/Rooms /path/to/Weather
```

The render root holds one directory per plan plus `wren` and `gleam`. Keep the generated JSON and the PNGs beside each other. The first three plans render at 275% (6424 × 3608, up to 320 samples), the rose at 350% (8176 × 4592, up to 384). Each gets sunrise, day, sunset and night. The hearth also supplies five cropped passes, `full`, `wings`, `bridge`, `crown` and `case`.

### Optional high-resolution decks

The **Graphics** selector appears on the launch screen when loading finishes on compatible WebGL desktops. Standard is always selected initially. Reload to recover Standard. This choice never enters the save file. Touch-only and Canvas play keep their existing sizing.

| Setting | Drawing buffer at 16∶9 | Relative pixel count |
| --- | ---: | ---: |
| Standard | 1536 × 864 | 1.00 |
| Enhanced, experimental | 1920 × 1080 | 1.56 |
| Ultra, experimental | 2560 × 1440 | 2.78 |

Other aspect ratios retain the same framing as Standard. The game keeps its 60 fps target. Device capabilities only determine whether to show the choices. They cannot predict frame rate. Standard loads no optional decks. Choosing a higher setting requests just the current room and time of day on boarding. The regular painting stays visible during download and on failure. Leaving the deck releases the extra texture.

For a local comparison on a Mac with Chrome and Metal, run the [film build](../lamplight-film/uhd/README.md) and use `FILM_URL=http://127.0.0.1:33604 ROUNDS=2 node scripts/measure-graphics.mjs`. To include the offline 4K camera, first pack the filming deck and add `WITH_FILM=1`. The script records timestamps of animation ticks with actual WebGL draws, including the full beam-down and site load. It checks that the expected drawing buffer and deck appeared. The result measures frame submission. Actual display refresh also depends on the monitor and compositor.

[Deck detail](deck-detail.mjs) packs the sixteen Blender room exposures directly from the original PNGs. Each 3,942 × 2,214 WebP in `public/graphics/deck` uses the same view as the standard 2,336 × 1,312 plate. Both axes scale by 27/16, which keeps the shelf sockets in place and fits a 4,096-pixel texture limit. The standard artwork stays intact.

The first two commands accept either a `Rooms` directory or a studio ZIP containing `Rooms/` (requires `unzip`). The first rebuilds the experimental deck files. The second writes a 5,840 × 3,280 sunrise plate for a 4K camera to `.scratch/deck/4k.webp`. Run the last command on its own to verify the game files without the masters.

```sh
node --experimental-strip-types scripts/lamplight-ship/deck-detail.mjs /path/to/Meridian-Studio.zip
node --experimental-strip-types scripts/lamplight-ship/deck-detail.mjs /path/to/Meridian-Studio.zip --trailer
node --experimental-strip-types scripts/lamplight-ship/deck-detail.mjs --check
```

The packer checks the original dimensions, camera rectangle and all 21 shelf positions before encoding. The verifier decodes each WebP and compares its opacity and visible colours with the matching standard room and time of day.

### Colab production

These examples spend Colab units. Check the live balance, assignments and the approved budget first. Start with an unused output directory. The following Bash function batches jobs on one warm L4. It releases the session on exit. For a split run use separate session names and output folders. Keep all passes for the same plan together, or combine the per-pass entries in `meridian.json` after checking the plan, scale, settings, anchors and file hashes.

```bash
set -eu
dir=scripts/lamplight-ship
out="$PWD/.asset-cache/meridian/production"
name=meridian
colab-force usage
colab-force session start --name "$name" --gpu L4
trap 'colab-force session stop --name "$name"; colab-force usage' EXIT
render_set() {
  local script="$1" target="$2"
  shift 2
  colab-force blender-run "$dir/$script.py" --target colab --gpu L4 \
    --session "$name" --out "$out/$target" --arg=--blend \
    --wall-timeout 9000 --idle-timeout 3000 "$@"
}
render_set deck hearth --arg=--plan=hearth --arg=--scale=275 --arg=--samples=320
for plan in garden orrery rose; do
  scale=275
  samples=320
  if [ "$plan" = rose ]; then scale=350; samples=384; fi
  render_set deck "$plan" --arg=--plan="$plan" --arg=--scale="$scale" --arg=--samples="$samples" \
    --arg=--passes --arg=sunrise --arg=day --arg=sunset --arg=night
done
render_set gleam gleam --input "$dir/deck.py" --arg=--scale=250 --arg=--samples=192
render_set wren wren
```

Run this block in its own Bash script so the exit trap fires immediately after the last job. Verify the CLI file manifest, the device name and the active GPU backend in each scene report. Inspect the saved blend files and both ends of each loop before packing. Run the weather recipe separately. [Folios](folios.mjs) checks the projected sockets, downsamples all passes with Lanczos and packs 21 spines. [Binding](binding.mjs) draws six covers paired to the spine colours. The nineteenth binding leaves room for Dickinson’s *Hope* between plum and brown books in the film. Only the packed textures and inventory belong in the game. CPU, GPU and encoder versions can change the final bytes.
