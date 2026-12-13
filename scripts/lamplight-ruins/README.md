# The eight archives

All buildings, furniture, terrain, plants and materials are original procedural Blender models under the repository MIT license. Only baked 2D assets ship. The orthographic camera looks north from 60 degrees above the floor. One bay spans 80 logical pixels. Each frame has a deterministic seed and a projected anchor `ox, oy` relative to the upper left of its packed rectangle.

## Base artwork

The original four destinations and shared helpers live in `bake.py`. The quay, opera house, observatory and caravanserai share the second atlas built by `journeys.py`. From the repository root, use Blender 5.3.0 (build 02f0899d78e3) to rebuild either. For a quick layout test, append `-- --layout --out /tmp/ruins-layout`.

```sh
blender -b -t 5 --factory-startup --python-exit-code 1 -P scripts/lamplight-ruins/bake.py
blender -b -t 5 --factory-startup --python-exit-code 1 -P scripts/lamplight-ruins/journeys.py
```

Each pair contains a material pass at 32 samples and an emission pass at eight samples encoding world normals with east, north and up in RGB. A level floor reads (128, 128, 255).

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
node scripts/lamplight-ruins/manifest.mjs --write
```

Run `node scripts/lamplight-ruins/manifest.mjs` alone to verify the checked-in SHA-256 hashes, dimensions, distinct names, bounds and alpha gutters. Blender builds and devices can affect exact bytes. Inspect every changed frame before accepting a new manifest or screenshot.

## Placement and review

The expedition generator commits furniture bases once for the renderer, movement and chart. The rotunda has a solid footprint and a path around it. `src/game/lamplight/ruins.ts` and `journeys.ts` place the structures on this map. `afterRain.ts` puts debris beneath feet and furniture. The broken theatre box, its floor pool and the drips share world coordinates. The scene supplies the clock and reduced motion setting, owns the dynamic lights and calls the layer’s `destroy()` when leaving.

Review the lamps, geometry and broken edges at full resolution. Walk behind every new fitting in WebGL and Canvas. Check the player’s swinging lantern, hands and feet, the nearest fragment silhouette and the boundary between the wall and the walkable ground. Review both desktop sizes and reduced motion. The physics tests and alpha gutters catch some errors, but only an in-game view will show, for instance, a spill crossing a cart.
