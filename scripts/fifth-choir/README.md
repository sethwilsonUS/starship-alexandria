# The nave leaks in B-flat

The broken choir screen occupies eleven solid north-wall cells. Follow the runner
to its north end. A copper basin rests on the right, beneath a broken channel.
Look left for washing in the attic, then follow the submerged street into rain.
The two stained-glass pools slide over the floor beneath furniture and pickups.
Reduced motion holds the colour and water still. The text map describes the view
and names the note. Sound uses the same B-flat as the cylinder aboard ship.

## Rebuild

Run from the project root with Blender 5.3.0, colab-force and the pinned npm
dependencies. The first commands make the two small local studies on Metal.
The master command uses a paid ephemeral GPU assignment. Check the project
budget before running it.

```sh
D=.asset-cache/fifth/choir
S=scripts/fifth-choir
B=scripts/lamplight-ruins/bake.py
COLAB_FORCE_ALLOW_METAL=1 colab-force blender-run "$S/canticle.py" --target local --input "$B" --arg preview --arg sill --out "$D/sill"
COLAB_FORCE_ALLOW_METAL=1 colab-force blender-run "$S/canticle.py" --target local --input "$B" --arg preview --out "$D/arch"
node "$S/pack.mjs" "$D/sill" "$D/sill" sill
node "$S/pack.mjs" "$D/arch" "$D/arch"
colab-force blender-run "$S/canticle.py" --input "$B" --target colab --gpu L4 --wall-timeout 1200 --out "$D/master"
colab-force usage
colab-force session list
COLAB_FORCE_ALLOW_METAL=1 colab-force inspect "$D/master/canticle.blend" --out "$D/inspect" --target-height 20 --max-tris 300000 --samples 9 --resolution 512
node "$S/pack.mjs" "$D/master"
shasum -a 256 public/fifth/choir/*.webp
npm test -- src/game/lamplight/__tests__/choir.test.ts
```

The script reuses the Lamplight masonry primitives. Its editable blend preserves
the beauty shot before the unlit mask pass. A 40 mm lens at (0, −16, 3.45)
looks down the canal. The red mask identifies the town, green the water and
blue the opaque screen. The packer cuts away the outside sky while preserving
openings within the screen. The two light masks use the same diamond grid and
missing panes as the model. Rain, rings and the basin drop use the local
880 × 320 projection in `src/game/lamplight/choir.ts`. Keep the vessel,
channel and projected coordinates aligned if the camera moves.

The lower sixty units of the image stay behind the votives so their flames can
stand above the stone. Four units remain clear before the navigation outline.
If the screen is unavailable or a future layout introduces a walkable cell, the
ordinary wall bays take its place. No mesh loads in the browser.

## Inspection and cost

On 15 December 2026 UTC the nine-sample Metal study took 2.397 seconds.
The low sill left the avenue unframed at laptop size. The selected pointed
arch has a second order behind the gold moulding. Job `1691141eca` rendered
the 2640 × 960 master at up to 192 samples on L4 OptiX. All four hashes
matched the receipt. The outer interval from 04:33:21 through 04:34:44 was
83 seconds at 2.73 CU/hour, or approximately 0.062942 CU, including setup,
transfer and release. The assignment and session lists were empty at close.

The complete set has 206,102 triangles. The screen alone sits at Z = 0.
The town extends to −2 m under the water at −0.78 m, accounting for the
grounding warning. Inspect the foreground and distant meshes separately
without the fog volume to see the profiles. The three WebPs total 160,882
bytes and occupy 2,780,160 bytes at four decoded bytes per pixel.

Keyboard checks used `alexandria-25`, `choir-b` and `choir-c`. The seeds
`nave-0`, `nave-10` and `nave-20` place pickups near the moving glass patterns.
A sweep of `nave-0` through `nave-299` checked 3,300 boundary cells.
