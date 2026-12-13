# The Meridian · Orbital reading room

The library deck, the orbital vista and the illuminated transit cover are original artwork for Starship Alexandria. © 2025–2026 Seth Wilson, under the [project MIT license](../../LICENSE). All geometry, materials, lighting, illustrations and star positions are generated locally. The Earth is an artistic rendering with fictional cloud systems and coastlines.

[Runtime code](../../src/game/lamplight/ship.ts) · [Asset inventory, SHA-256 and renderer versions](../../public/lamplight/ship/manifest.json)

## Run the checks

Use the repository's Node 22 environment after `npm ci`. The game and the verification tools use the committed textures directly.

```sh
node --experimental-strip-types scripts/lamplight-ship/verify.mjs
node scripts/lamplight-ship/playtest.mjs
```

The first command checks the local assets, their generation sources, preload names, frame bounds, transparent window, reachable stations and the occupancy of every bay at totals from zero through 1,000.

The second launches the installed Playwright Chromium. Set `SHIP_BROWSER=chrome` to use an existing desktop Chrome installation instead. Set `SHIP_PREVIEW` to a directory to save inspection frames. The scene runs in a fresh browser context with local request interception and exercises the real Phaser rendering and update loop. It uses synthetic totals to check shelf growth past 21, the golden book's arrival, paging during flight, freezing motion mid-animation and cleanup across restarts. It never edits the game catalog or the player's save.

## Rebuild the artwork

Use Blender 5.3.0 with Cycles and the repository's locked sharp dependency. From the repository root run

```sh
sh scripts/lamplight-ship/build.sh
```

The reference render uses 32 samples and Metal on an Apple M2 Max. Set `SHIP_CPU=1` to use CPU rendering. Different GPUs, denoisers and Blender releases may produce slightly different pixels. The build writes a fresh manifest with hashes of the delivered bytes. Inspect the output after rebaking.

- [deck.py](deck.py) models the room, carves the compass rose, lights the desk and renders separate empty and full bookcase passes. Its camera projects the world at 1440 × 864. The window opening is transparent for parallax.
- [folios.mjs](folios.mjs) extracts 21 separate volumes using the projected coordinates in the runtime module. If the camera or shelves change, compare the `Folio` coordinates in Blender's output with `SHIP_BINDINGS`.
- [orbit.mjs](orbit.mjs) shades a spherical limb, atmospheric scatter, warped fractal cloud banks and a star field with room for motion at the edges.
- [binding.mjs](binding.mjs) draws the enlarged hand-bound volume carried from the transporter to the library.
- The Phaser scene renders the orbital drift, warm lamp bloom, glints, dust, counter-rotating pad lights, charge reflection and the arrival's golden sparks. Motion settings are read live.

To save an editable Blender file as well as a still, use `SHIP_BLEND` with a full path.

```sh
SHIP_BLEND=/tmp/Meridian.blend SHIP_OUT=/tmp/Meridian.png blender -b --factory-startup --python-exit-code 1 -P scripts/lamplight-ship/deck.py
```

## Shelf behavior

Each recovered fragment fills one bracket. A new bay starts after each 21st volume. The ship opens to the latest occupied bay, and earlier bays remain available through `deck.setBay(index)` with a zero-based index. Only the active bay needs book sprites. A return with fresh fragments plays the last binding's flight once. With motion reduced, the books are shelved immediately. An ordinary load also shows the books already shelved.
