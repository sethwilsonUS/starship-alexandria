# Lamplight character art

The archivist and all sixteen survivors are original vector artwork for Starship Alexandria, © 2025–2026 Seth Wilson, released under the [project MIT license](../../LICENSE). The character identities come from [the game catalog](../../public/content/npcs.yaml). The new art uses the Lamplight treatment from the character study.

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

After changing the source, omit `--check` to write the seventeen portraits, eighteen sprite sheets and manifest. Re-run the verification command. A change to the archivist's lantern motion also requires the updated `sheet('lamplight').offsets` from [archivist.mjs](archivist.mjs) in `lanternOffsets`.

The render pass tests all 128 Earth poses against the painted lantern cores. It checks that every shipboard frame is distinct, the former handle position is transparent, and the footwork matches the Earth sheet pixel for pixel. It also checks that each survivor has 24 distinct frames, clear cell margins and grounded feet.

## Drawing and animation

The art uses a 96-unit square. The transparent 480-pixel portraits use the neutral pose. Sheet cells are 192 pixels with the soles at (96, 172). Use a Phaser origin of (0.5, 86 / 96) and scale the hand offsets by displayed width divided by 96.

Both [archivist](archivist.mjs) sheets have 16 columns and 8 rows. Rows 0–3 face down, left, right and up. Column 0 rests. Columns 1–12 complete a stride over two footsteps. Columns 13–15 hold extra facial and breathing poses. Rows 4–7 loop over all 16 columns for breathing.

On Earth, `sheet('lamplight')` draws the swinging lantern in `archivist-sheet.png`. Aboard Alexandria, `sheet('deck')` draws `deck-archivist.png` with a relaxed gloved hand, opposing arm swing and a cool reflection on the hood. The shipboard poses have no lantern offsets. Both versions share one portrait.

[Survivors](survivors.mjs), including the [eight newer characters](travelers.mjs), share a set of [drawing helpers](brush.mjs). Their sprite sheets have six columns and four rows. Their 24-pose idle cycles run at slightly different rates. The outer ink contour and cream edge follow each pose. Both disappear inside overlapping shapes so that limbs and props read as one silhouette.

| Survivor | Distinguishing gesture |
| --- | --- |
| Martha Penrose | Leans on one hip and tips a red book under one arm |
| Eli Ward | Offers a tin of peaches while his pack shifts |
| Imani Vale | Beats time beside a hymnal |
| Brother Anselm | Turns stained glass beneath a conservation brush |
| Cora Bell | Waves a campus pennant and carries a folded plan |
| Dr. Rowan Reyes | Adjusts a pair of square glasses beside a blinking terminal |
| Noor Sen | Cradles a seedling whose leaves sway behind the pot's movement |
| Theo Moss | Balances a watering can as a vine waves from the brim of a hat |
| Nell Byrne | Tips a hand lamp as the light flickers behind its glass |
| Tomás Flores | Takes up slack on a life ring while his red scarf trails behind him |
| Beatrice Okafor | Unwinds a spool of silk between her hands |
| Lucien Tran | Tries a line with a smiling comedy mask |
| Dr. Yuna Park | Turns a photograph of the Alexandria crossing the moon towards the light |
| Ivo Kovač | Tests his spanner while holding a spare nut |
| Zahra Haddad | Airs a freshly dyed indigo shawl with a swinging fringe |
| Samir Darzi | Raises a quill and looks over his spectacles |
