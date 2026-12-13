# Lamplight character art

The archivist and all eight survivors are original vector artwork for Starship Alexandria, © 2025–2026 Seth Wilson, released under the [project MIT license](../../LICENSE). The character identities come from [the game catalog](../../public/content/npcs.yaml). The new art uses the Lamplight treatment from the character study.

[Runtime files and SHA-256 inventory](../../public/lamplight/cast/manifest.json) · [Frame selectors](../../src/game/lamplight/cast.ts)

## Check the committed art

The browser loads local PNGs. Ordinary development and production builds need only the usual root dependencies. From the repository root, after `npm ci`, run the following command with Node 22.13 or newer.

```sh
node --experimental-strip-types scripts/lamplight-cast/verify.mjs
```

This checks the roster, PNG dimensions and hashes, source hashes, runtime preload keys, complete idle and walk frame ranges, reduced-motion poses and the archivist's hand positions. Source hashes treat line endings as LF. PNG hashes use the exact bytes.

## Repaint or reproduce

The optional renderer is [resvg-js 2.6.2](https://www.npmjs.com/package/@resvg/resvg-js/v/2.6.2), an MPL-2.0 development tool. The project ships the rendered PNG files. The reference render used Node 22.15 on macOS arm64. Install the pinned renderer into a temporary directory and compare all generated files in memory before making edits.

```sh
tools_dir=$(mktemp -d)
npm install --prefix "$tools_dir" --no-audit --no-fund @resvg/resvg-js@2.6.2
NODE_PATH="$tools_dir/node_modules" node scripts/lamplight-cast/build.cjs --check
```

After changing the source, omit `--check` to write the nine portraits, nine sprite sheets and manifest. Re-run the verification command. A change to the archivist's wrist motion also requires the updated `sheet('lamplight').offsets` from [archivist.mjs](archivist.mjs) in `lanternOffsets`.

The render pass tests the light source against painted lantern cores in all 128 player cells. It also checks that each survivor has 24 distinct frames, clear cell margins and grounded feet.

## Drawing and animation

The art uses a 96-unit square. The transparent 480-pixel portraits use the neutral pose. Sheet cells are 192 pixels with the soles at (96, 172). Use a Phaser origin of (0.5, 86 / 96) and scale the hand offsets by displayed width divided by 96.

[Archivist](archivist.mjs) has 16 columns and 8 rows. Rows 0–3 face down, left, right and up. Column 0 rests. Columns 1–12 complete a stride over two footsteps. Columns 13–15 hold extra facial and breathing poses. Rows 4–7 loop over all 16 columns for breathing and lantern sway.

[Survivors](survivors.mjs) have six columns and four rows. Their 24-pose idle cycles run at slightly different rates. The outer ink contour and cream edge follow each pose. Both disappear inside overlapping shapes so that limbs and props read as one silhouette.

| Survivor | Distinguishing gesture |
| --- | --- |
| Martha Penrose | Adjusts her gold-rimmed spectacles with a red book tucked under one arm |
| Eli Ward | Offers a tin of peaches while his pack shifts |
| Imani Vale | Beats time beside a hymnal |
| Brother Anselm | Turns stained glass beneath a conservation brush |
| Cora Bell | Waves a campus pennant and carries a folded plan |
| Dr. Rowan Reyes | Adjusts a pair of square glasses beside a blinking terminal |
| Noor Sen | Cradles a seedling whose leaves sway behind the pot's movement |
| Theo Moss | Balances a watering can as a vine waves from the brim of a hat |
