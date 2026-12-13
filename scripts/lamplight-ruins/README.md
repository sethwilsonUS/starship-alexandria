# The four archives

All architecture, furniture, terrain, foliage and materials are original procedural Blender models. The modelling helpers and furniture grew out of the original Starship Alexandria Scriptorium bake-off. The complete source is in `bake.py`. It needs no reference files or external assets. The repository MIT license applies.

From the repository root, use Blender 5.3.0 (build 02f0899d78e3) and Node to rebuild and record the output.

```sh
blender -b -t 5 --factory-startup --python-exit-code 1 -P scripts/lamplight-ruins/bake.py
node scripts/lamplight-ruins/manifest.mjs --write
```

Run `node scripts/lamplight-ruins/manifest.mjs` alone to verify the checked-in SHA-256 hashes, image dimensions and frame bounds. Blender builds and processors can affect the exact PNG bytes. For a quick layout test, append `-- --layout --out /tmp/ruins-layout` to the Blender command.

The orthographic camera looks north from 60 degrees above the floor. One bay spans 80 logical pixels. Each mesh has its own deterministic seed and a projected anchor `ox, oy` relative to the upper left of its packed rectangle. The two matching images contain a Cycles material pass at 32 samples and a raw emission pass at 8 samples encoding world normals with east, north and up in RGB. A level floor reads (128, 128, 255).

`src/game/lamplight/ruins.ts` places the pieces from the expedition seed, terrain and zones. It shares the texture pair across trips. The scene owns the dynamic lights. Call the returned layer's `destroy()` when replacing an expedition in place.
