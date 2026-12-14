# The Meridian · Orbital reading room

The walkable deck, domed galleries, orbital panorama and illuminated bindings are original artwork for Starship Alexandria. © 2025–2026 Seth Wilson, under the [project MIT license](../../LICENSE). The coastlines and weather on Earth are fictional.

[Runtime code](../../src/game/lamplight/ship.ts) · [Inventory and SHA-256 hashes](../../public/lamplight/ship/manifest.json)

## How the archive grows

The three main stations keep their original positions. Kit Finch reads beside the desk and Felix Moss keeps a pencil handy by the rolling ladder. Both have a walk-up conversation and a clickable portrait in the room. The archivist walks to the reading desk on the left, the active shelf in the centre and the transporter on the right. The galleries beyond the observation glass are scenery. The Deck tab describes the current view to screen readers.

| Recovered fragments | Change |
| ---: | --- |
| 7 | A restored manuscript under glass appears on the sill. |
| 21 | The first full shelf opens the gallery on the left. |
| 42 | Its counterpart appears on the right. |
| 84 | A vaulted bridge joins the two galleries. |
| 147 | The Dome of the Index rises on the port side of the bridge. |
| 168–966 | Every two further full shelves light another reading lamp, up to twenty across both domes. |

Three rows of seven bindings occupy the central case under the gallery. The chandelier, arched rail, brass ladder and paneled shelves follow the [film set](../lamplight-film/README.md). The deck extends beyond the 1440 × 864 composition on all four sides. The desktop camera can reveal more of the room without stretching the art.

Each fragment fills one bracket. The latest occupied shelf is shown on arrival. The shelf selector can still display any previous bay via `deck.setBay(index)`. Only the active bay needs book sprites, even for a collection of thousands. Returning with new fragments sends the last binding from the pad into the next bracket. Reduced motion puts it there immediately.

The orbital light advances every three fragments through sunrise, day, sunset and night. The same collection produces the same view after a reload. Browsing an earlier shelf leaves the architecture and lighting intact. No clock or new save fields are needed.

## Verify the shipped artwork

From the repository root with Node 22 and `npm ci` installed, run

```sh
node --experimental-strip-types scripts/lamplight-ship/verify.mjs
npm test -- src/game/lamplight/__tests__/ship.test.ts
SHIP_PREVIEW=.asset-cache/meridian/views node scripts/lamplight-ship/playtest.mjs
SHIP_CANVAS=1 node scripts/lamplight-ship/playtest.mjs
```

The verifier checks file hashes, dimensions, preload names, transparent windows, walkable stations, distinct binding frames and shelf arithmetic through 1,000 fragments. The unit tests cover architectural milestones and paging past 10,000 fragments. The Playwright sessions load the real Phaser assets in isolated browser contexts. They test all four lighting states, both renderer paths, the golden book’s flight, paging mid-flight, freezing motion and cleanup across restarts. Set `SHIP_BROWSER=chrome` to use installed Chrome.

## Rebuild the artwork

[deck.py](deck.py) constructs the entire Blender scene from geometry. It uses one fixed perspective projection for the room and every additional collection. The lighting rig models cool bounce from Earth, raking light from an overhead reflector, suspended dust in the room, thin reflective glazing, lacquered timber and warm practical lamps. The exterior galleries use their own lights and sit between the parallax layer and the observation glass.

A local layout preview with Blender 5.3.0 takes a few seconds per view. Add or remove pass names to inspect different collections. `--blend` saves all editable collections with the first pass visible. Toggle the eye and camera permissions of the other collections to inspect them.

```sh
blender -b --factory-startup --python-exit-code 1 -P scripts/lamplight-ship/deck.py -- \
  --out "$PWD/.asset-cache/meridian/preview" --scale 50 --samples 8 --blend \
  --passes sunrise day sunset night
```

The original deck used a Tesla T4. The two-story gallery used an NVIDIA L4 on Colab with OptiX. The following one-shot job requests the same GPU and tears down its assignment at exit. For an existing warm session, replace `--gpu L4` with `--session NAME` and stop that session after the final batch.

```sh
colab-force blender-run scripts/lamplight-ship/deck.py --target colab --gpu L4 \
  --out .asset-cache/meridian/production --arg=--blend --wall-timeout 3600 --idle-timeout 1200
colab-force usage
sh scripts/lamplight-ship/build.sh .asset-cache/meridian/production
```

`meridian.json` records the renderer, selected GPU backend, times, crop rectangles and shelf positions. The four 4672 × 2624 Cycles exposures use adaptive sampling up to 256 samples. The remaining five passes render only the bookcase, manuscript, wings, bridge and dome rectangles. Keep the PNG masters and `Meridian.blend` with the production job. Only the optimized textures enter the game.

[folios.mjs](folios.mjs) checks the projected anchors against `SHIP_SOCKETS`, downsamples every pass with a Lanczos filter, extracts 21 spines into a small PNG atlas and packs the lighting and gallery layers as WebP. [orbit.mjs](orbit.mjs) shades the same spherical Earth under four skies, including cloud shadows and folded curtains of aurora. [binding.mjs](binding.mjs) draws six illuminated transit covers. Each one shares the leather colour of its destination spine. `SHIP_BINDINGS` orders the sockets so the nineteenth volume, Dickinson’s *Hope* in the film, slides between the plum and brown books at the centre of the bottom row.

Running `sh scripts/lamplight-ship/build.sh` without a render directory reproduces the complete batch with local Blender. Metal is used on macOS unless `SHIP_CPU=1` is set. Renderer and machine differences can affect the final bytes. Inspect the artwork after every rebake before committing the regenerated manifest.
