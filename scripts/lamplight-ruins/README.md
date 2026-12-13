# The eight archives

All architecture, furniture, terrain, foliage and materials are original procedural Blender models. The modelling helpers and furniture grew out of the original Starship Alexandria Scriptorium bake-off. The original four destinations and shared helpers live in `bake.py`. The quay, opera house, observatory and caravanserai use a second atlas built by `journeys.py`. Both builds are self-contained. The repository MIT license applies.

From the repository root, use Blender 5.3.0 (build 02f0899d78e3) and Node to rebuild and record the output.

```sh
blender -b -t 5 --factory-startup --python-exit-code 1 -P scripts/lamplight-ruins/bake.py
blender -b -t 5 --factory-startup --python-exit-code 1 -P scripts/lamplight-ruins/journeys.py
node scripts/lamplight-ruins/manifest.mjs --write
```

Run `node scripts/lamplight-ruins/manifest.mjs` alone to verify the checked-in SHA-256 hashes, image dimensions and frame bounds. Blender builds and processors can affect the exact PNG bytes. For a quick layout test, append `-- --layout --out /tmp/ruins-layout` to the Blender command.

The orthographic camera looks north from 60 degrees above the floor. One bay spans 80 logical pixels. Each mesh has its own deterministic seed and a projected anchor `ox, oy` relative to the upper left of its packed rectangle. Each pair of matching images contains a Cycles material pass at 32 samples and a raw emission pass at 8 samples encoding world normals with east, north and up in RGB. A level floor reads (128, 128, 255).

`src/game/lamplight/ruins.ts` places the pieces from the expedition seed, terrain and zones. The two sets of destinations share placement helpers in `scenery.ts`, using both texture pairs across trips. `journeys.ts` dresses the four later destinations. The scene passes its clock and reduced motion setting to the layer's optional `update` method for weather and light effects. The scene owns the dynamic lights. Call the returned layer's `destroy()` when replacing an expedition in place.
