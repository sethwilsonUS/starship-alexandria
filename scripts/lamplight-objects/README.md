# Lamplight objects and expedition paintings

Original artwork for Starship Alexandria, © 2025–2026 Seth Wilson, under the [project MIT license](../../LICENSE). The names and locations follow the [expedition catalog](../../public/content/sites.yaml). Each scene is drawn in code, using the same ink and ivory palette as the [cast](../lamplight-cast/README.md).

[Rendered PNGs and SHA-256 inventory](../../public/lamplight/objects/manifest.json) · [Runtime selectors](../../src/game/lamplight/objects.ts)

## Using the artwork

Call `preloadObjects(scene)` during Phaser preload. Use `objectKey(kind, themeId, open)` for the world sprites. They share a centered origin and a 256-pixel square canvas. The 96-unit drawings have room around the contours for smooth downscaling.

- [Pickups](pickups.mjs) include the manuscript, journal, map, transporter and clues. Both `book` and `fragment` select the illuminated manuscript. A shared brass key marks clues across all eight sites. Try 60–85 display pixels for a pickup. Set the transporter under the archivist’s feet at about 140 pixels wide.
- [Vaults](vaults.mjs) keep the same footprint when opened. Moving doors and lids reveal an empty interior, so the state is visible independently of the shift from amber to blue light.
- The [first four paintings](sites.mjs) and [sites 5–8](voyages.mjs) share [landscape drawing tools](landscape.mjs) and fill 800 × 350 pixels. Call `siteArt(themeId)` for a public URL. The title, description and keyboard controls stay in the interface. Each picture has a fixed seed for the foliage, stars and dust, independent of the playable map.

| Location | Clue | Vault | Landmark |
| --- | --- | --- | --- |
| Ruined Scriptorium | Catalog card | Archive safe | A candlelit manuscript beneath an arched window |
| Cathedral of the Last Canticle | Annotated hymnal | Reliquary | A stained glass rose reflected in the aisle |
| Shattered Collegium | Registrar memo | Lockbox | An armillary sphere and an observatory at sunset |
| Overgrown Athenaeum | Greenhouse log | Seed bank | Moonlit glasshouses beside a pond of water lilies |
| Drowned Quay | Tide table | Tide chest | A library ferry in the lighthouse beam |
| Last Opera House | Marked score | Prompt box | A ghost light on a stage strewn with pages |
| Aurora Observatory | Night log | Plate case | A winter reading room beside a cracked telescope dome |
| House of Caravans | Weaver’s tally | Merchant’s coffer | A book stall opposite hanging rugs at sunset |

## Verifying a checkout

Run the following command from the repository root with Node 22.13 or newer. It checks the SHA-256 inventory, PNG dimensions, unique files, runtime selectors, and every preload path against the eight expedition IDs. It requires only Node. Source hashes normalize CRLF to LF. PNG hashes cover exact bytes.

```sh
node --experimental-strip-types scripts/lamplight-objects/verify.mjs
```

## Rebuilding the artwork

The reference render used Node 22.15 on macOS arm64 and [resvg-js 2.6.2](https://www.npmjs.com/package/@resvg/resvg-js/v/2.6.2), an optional MPL-2.0 development tool. The game loads only PNGs. To reproduce the images in memory and check each file and the manifest, install the pinned renderer outside the project.

```sh
tools_dir=$(mktemp -d)
npm install --prefix "$tools_dir" --no-audit --no-fund @resvg/resvg-js@2.6.2
NODE_PATH="$tools_dir/node_modules" node scripts/lamplight-objects/build.cjs --check
```

After editing a drawing, omit `--check` to update the PNGs and manifest. The renderer checks for clear outer margins on the transparent sprites and opaque coverage across every painting. Run the verifier again and inspect the drawings at their intended display sizes.
