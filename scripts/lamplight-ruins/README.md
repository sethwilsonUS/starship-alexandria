# The twelve archives

All buildings, furniture, terrain, plants and materials are original procedural Blender models under the repository MIT license. Only baked 2D assets ship. The orthographic camera looks north from 60 degrees above the floor. One bay spans 80 logical pixels. Each frame has a deterministic seed and a projected anchor `ox, oy` relative to the upper left of its packed rectangle.

Use an isolated checkout for rebuilds. The neighborhood and aftermath base bakes produce intermediate sheets. Finish either with the [foreground detail passes](#foreground-detail-passes) before serving the game or refreshing the manifest. For a detail-only change, start with the checked-in sheets.

## Base artwork

The original four destinations and shared helpers live in `bake.py`. The quay, opera house, observatory and caravanserai share the second atlas built by `journeys.py`. From the repository root, use Blender 5.3.0 (build 02f0899d78e3) to rebuild either. For a quick layout test, append `-- --layout --out /tmp/ruins-layout`.

```sh
blender -b -t 5 --factory-startup --python-exit-code 1 -P scripts/lamplight-ruins/bake.py
blender -b -t 5 --factory-startup --python-exit-code 1 -P scripts/lamplight-ruins/journeys.py
```

Each pair contains a material pass at 32 samples and an emission pass at eight samples encoding world normals with east, north and up in RGB. A level floor reads (128, 128, 255).

## Startup textures

The transporter prepares lossless WebP copies of the archive, aftermath and traces sheets and their normal maps on the first trip to Earth. A neighborhood destination also needs the neighborhoods sheet and its normal map. The checked-in PNGs remain the reference. To regenerate all seven copies and refresh the manifest, put `cwebp` from libwebp 1.6.0 on your path and run `node scripts/lamplight-ruins/manifest.mjs --write` from the repository root. The encoder uses `-lossless -exact -m 6` to preserve the RGB channels even under fully transparent pixels.

Normal builds and validation need no encoder. Run `node scripts/lamplight-ruins/manifest.mjs` to verify the stored hashes, dimensions, lossless encoding, size savings and every decoded RGBA byte against each PNG.

## Around the neighborhood

The last four destinations share [one set of miniatures](neighborhoods.py). A pirate map in chalk and a model solar system made of painted beads hang below the clock at Maple Street. The library has a sunburst window between two green lamps. At Riverside the home team is up by one. A locomotive stands at Union Station. Across the concourse, a neon sign still glows over the two remaining paperbacks at Booked Solid.

The 84 pieces include a school locker with a half-open door, an upturned desk, a gym floor stencil, a wet strip of pool tile, clay tiles splashed with slip, platform rails and the shop counter with an open till. The mobile, shop sign and bulbs use the same camera as the furniture. The map generator reserves floor space beside the locker and till for readable notes. Tests check the ground under each facade and the tile under each solid object.

At the circulation desk, the last receipt curls over the edge of the counter. Haven left a paw print on the printer lid in blue stamp ink. The `checkoutTerminal` frame keeps the printer out of the computer lab. It occupies spare space on the last row of the base bake so the older pieces keep their original wood grain.

The last row also holds four signs of life at East Branch. The paired crocks sit on a striped tea towel by checkout. A shallow green litter pan with a scoop fits in the tiled computer lab. Look beside the armchairs for a red mouse in the children’s room and a ball of yarn in the reading room. The fixtures take a single tile each. The toys have smaller shadows and can be stepped over. Place these pieces after fitting the cart so they never claim a destination or displace an existing chair.

The library’s parquet alternates the grain direction every three boards. Keep the wood tones close together so a sunbeam can cross the floor without the seams competing with books, paws or the edges of furniture. Check the aisle under the sunburst window and the darker paths between shelves at play size.

From the repository root, run the following commands with Blender 5.3.0 and colab-force. The first command creates and releases one L4 assignment. The material pass uses 128 samples at 4,096 × 2,432. The 2,048 × 1,216 pass records raw world normals at eight samples. The editable Blender file and QA images stay in the ignored cache.

```sh
s=scripts/lamplight-ruins
d=.asset-cache/miniatures
colab-force blender-run "$s/neighborhoods.py" --input "$s/bake.py" --target colab --gpu L4 \
  --out "$d/approved" --wall-timeout 1800 --idle-timeout 1200
colab-force usage
colab-force inspect "$d/approved/neighborhoods.blend" --out "$d/inspection" --max-tris 1500000
node "$s/neighborhoods.mjs" "$d/approved"
```

For a local production bake on Apple Silicon, prefix the render command with `COLAB_FORCE_ALLOW_METAL=1` and replace `--target colab --gpu L4` with `--target local`. Different GPU backends can introduce tiny differences in the original paint. For an addition to the last row, verify the existing rectangles still match and copy just the new RGBA rectangles from each packed pass onto the previous sheet before writing the manifest.

To check framing locally, replace `--target colab --gpu L4` with `--target local --arg preview` and write to a different directory. Review both color and normals. The rows in the Blender master are separated along the camera ray to isolate shadows. Judge grounding at the projected origins in the game. Check the paper airplane and locker, the slant of the sun through the branch window, the column of light from the headlamp, the sign over the cashbox and the edge of the wet tiles with and without motion.

In Room Twelve, the stain, wet worksheets and animated drips share an unoccupied spot near the center. The furniture generator chooses each desk pose once so the chart and movement agree about which tiles are blocked. In the shop, even the randomly placed racks have been stripped down to their price tags. The station clock belongs on the wall of the concourse, clear of the tracks.

## The keeper’s lantern

`conservatory.py` reconstructs the old glasshouse from its original pieces for a controlled test. The benchmark uses a fixed 64 samples, seed 1508, the same camera and 1,792 × 1,008 pixels on both machines. On Apple silicon, run this with the colab-force CLI and local Blender.

```sh
d=.asset-cache/deluge
s=scripts/lamplight-ruins
COLAB_FORCE_ALLOW_METAL=1 colab-force blender-run "$s/conservatory.py" \
  --input "$s/bake.py" --arg benchmark --target local --out "$d/m2"
```

The production pass replaces the glasshouse with the rotunda in `orangery.py`. A suspended bronze cage lights the arch. A second lamp stands beside the saved books. The damaged dome, glass, rippled basin and local mist use one baked radiance layer so the water retains the reflection of the door. At game scale the building is 336 × 189 pixels. Its WebP supplies twice that resolution for zoom.

`aftermath.py` builds 53 more pieces, including the eight arrival-room objects, the damage beneath them, broken wall bays and loose material. It renders at 4,096 × 1,920 with up to 128 samples. The normals stay at 2,048 × 960 in raw RGB. Low-cost Apple silicon studies use the same commands below with `--target local --arg preview` instead of the GPU/session flags, `COLAB_FORCE_ALLOW_METAL=1` and separate output directories.

## Reproduce the production layers

Use the installed colab-force CLI with an authorized GPU budget and an unused session name. These commands allocate one L4 and release it at shell exit. A single warm session covers the benchmark and both production passes. Keep the PNG, JSON and editable Blender masters outside the shipped asset tree.

```sh
(
  set -e
  d=.asset-cache/deluge
  s=scripts/lamplight-ruins
  session=alex-ruins
  colab-force usage
  colab-force session start --gpu L4 --name "$session"
  trap 'colab-force session stop --name "$session" && colab-force usage' EXIT
  colab-force blender-run "$s/conservatory.py" --target colab --gpu L4 --session "$session" \
    --input "$s/bake.py" --arg benchmark --out "$d/l4" --wall-timeout 750
  colab-force blender-run "$s/conservatory.py" --target colab --gpu L4 --session "$session" \
    --input "$s/bake.py" --input "$s/orangery.py" --out "$d/final" --wall-timeout 2400 --idle-timeout 1800
  colab-force blender-run "$s/aftermath.py" --target colab --gpu L4 --session "$session" \
    --input "$s/bake.py" --out "$d/atlas" --wall-timeout 1800 --idle-timeout 1200
)
node scripts/lamplight-ruins/pack.mjs .asset-cache/deluge
```

## Foreground detail passes

The twelve arrival pieces and five nearby library props share the existing two atlas pairs. The return cart has two level stacks for Haven’s paws. Check the page edges, bookmark and gilt rules at the closest camera position. In the game, each cart wheel should touch its small shadow. The cart has three texels per world unit and the other sixteen pieces have two. Atlas `left, top` are texel coordinates. Multiply `w, h` by `density` (default 1) for sampling, keeping the logical dimensions and anchor for placement, shadows and occlusion.

These commands reproduce the 128-sample Cycles color and eight-sample raw world-normal passes on Apple Silicon. The cart renders at 16×, the library furniture and parquet at 8×, the lamp and inlays at 7× and the earlier arrival pieces at 4×. For an available Colab GPU, substitute `--target colab --gpu L4` for `--target local`. Pick an empty output directory when preserving earlier Blender masters.

```sh
s=scripts/lamplight-ruins
d=.scratch/detail
export COLAB_FORCE_ALLOW_METAL=1
colab-force blender-run "$s/neighborhoods.py" --input "$s/bake.py" --target local --arg cart --out "$d/returns"
colab-force blender-run "$s/neighborhoods.py" --input "$s/bake.py" --target local --arg closeups --out "$d/neighborhoods"
colab-force blender-run "$s/neighborhoods.py" --input "$s/bake.py" --target local --arg inlay --out "$d/inlay"
colab-force blender-run "$s/aftermath.py" --input "$s/bake.py" --target local --arg closeups --out "$d/aftermath"
colab-force usage
for model in returns neighborhoods inlay aftermath; do
  colab-force inspect "$d/$model/detail.blend" --out "$d/$model-inspection" --max-tris 1500000
done
node "$s/detail.mjs" "$d"
node "$s/manifest.mjs" --write
node "$s/manifest.mjs"
```

For only the two Haven takes, omit the aftermath pass and run `node "$s/detail.mjs" "$d" --film-only` in place of the last three commands. Keep `film.json`, `film.png` and `film-normal.png` together in `.scratch/detail/` for the offline camera. This 4096 × 3968 pair stays out of the game download.

Check the cart alone at ground level. In multi-object Blender inspections, the rows are separated along the camera ray to isolate shadows. Confirm contact at the projected origins in game. Run `node scripts/lamplight-ruins/manifest.mjs` alone to verify the checked-in SHA-256 hashes, dimensions, distinct names, bounds and alpha gutters. Blender builds and devices can affect exact bytes. Inspect every changed frame before accepting a new manifest or screenshot.

## Placement and review

The expedition generator commits furniture bases once for the renderer, movement and chart. The rotunda has a solid footprint and a path around it. `src/game/lamplight/ruins.ts` and `journeys.ts` place the structures on this map. `afterRain.ts` puts debris beneath feet and furniture. The broken theatre box, its floor pool and the drips share world coordinates. The scene supplies the clock and reduced motion setting, owns the dynamic lights and calls the layer’s `destroy()` when leaving.

Review the lamps, geometry and broken edges at full resolution. Walk behind every new fitting in WebGL and Canvas. Check the player’s swinging lantern, hands and feet, the nearest fragment silhouette and the boundary between the wall and the walkable ground. Review both desktop sizes and reduced motion. The physics tests and alpha gutters catch some errors, but only an in-game view will show, for instance, a spill crossing a cart.
