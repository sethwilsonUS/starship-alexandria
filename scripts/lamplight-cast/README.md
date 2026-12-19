# Lamplight character art

The Archivist, six shipmates and all twenty-four survivors are original vector artwork for Starship Alexandria, © 2025–2026 Seth Wilson, released under the [project MIT license](../../LICENSE). The [survivor catalog](../../public/content/npcs.yaml) covers the twelve sites on Earth. The crew work aboard the Alexandria and stay out of the expedition pool.

[Runtime files and SHA-256 inventory](../../public/lamplight/cast/manifest.json) · [Frame selectors](../../src/game/lamplight/cast.ts)

## Check the committed art

The browser loads PNG portraits and lossless WebP sprite sheets. Ordinary development and production builds need only the usual root dependencies. From the repository root, after `npm ci`, run the following command with Node 22.13 or newer.

```sh
node --experimental-strip-types scripts/lamplight-cast/verify.mjs
```

This checks the roster, image dimensions, file hashes, source hashes, runtime preload keys, idle, walk and victory frame ranges, reduced-motion poses and the archivist's hand positions. It also flags leftover sheets. Source hashes treat line endings as LF. Image hashes use the exact file bytes. For each sheet a second hash compares the decoded RGBA pixels to the original raster. Only the invisible RGB values of fully transparent pixels are ignored.

## Repaint or reproduce

The optional renderer is [resvg-js 2.6.2](https://www.npmjs.com/package/@resvg/resvg-js/v/2.6.2), an MPL-2.0 development tool. The reference render used Node 22.15 on macOS arm64. The project's locked version of Sharp encodes the sheets with lossless WebP, quality 100 and effort 6. This search takes longer during an art rebuild and keeps the browser downloads smaller. Install the pinned renderer into a temporary directory and compare all generated files in memory before making edits.

```sh
tools_dir=$(mktemp -d)
npm install --prefix "$tools_dir" --no-audit --no-fund @resvg/resvg-js@2.6.2
NODE_PATH="$tools_dir/node_modules" node scripts/lamplight-cast/build.cjs --check
```

After changing the source, omit `--check` to write the thirty-two portraits, thirty-two sprite sheets and manifest. Re-run the verification command. A change to the archivist's lantern motion also requires the updated `sheet('lamplight').offsets` from [archivist.mjs](archivist.mjs) in `lanternOffsets`.

The render pass tests all 288 Earth poses against the painted lantern cores and compares the soles in each victory gesture to the resting pose. Each shipboard frame must have a transparent area where the handle was and match its Earth counterpart's footwork pixel for pixel. Every sheet is checked for duplicate frames, clear cell margins and grounded feet.

## Drawing and animation

The art uses a 96-unit square. The transparent 480-pixel portraits use the neutral pose. Sheet cells are 192 pixels with the soles at (96, 172). Use a Phaser origin of (0.5, 86 / 96) and scale the hand offsets by displayed width divided by 96.

Both [archivist](archivist.mjs) sheets share the first eight rows of 16 columns. Rows 0–3 face down, left, right and up. Column 0 rests. Columns 1–12 complete a stride over two footsteps. Columns 13–15 hold extra facial and breathing poses. Rows 4–7 loop over all 16 columns for breathing.

On Earth, `sheet('lamplight')` draws the swinging lantern in `archivist-sheet.webp`. Aboard Alexandria, `sheet('deck')` draws `deck-archivist.webp` with a relaxed gloved hand, opposing arm swing and a cool reflection on the hood. The shipboard poses have no lantern offsets. Both versions share one portrait.

The first six extra Earth rows carry three victory gestures. Each uses eight poses per direction in the same down, left, right and up order. Pose 6 slightly overshoots, pose 7 settles into the hold and poses 5 through 1 bring the arm back down. Reduced motion shows only pose 7.

| Rows | Frames | Gesture |
| --- | --- | --- |
| 8–9 | 128–159 | Cradle the recovered leaf and close the eyes |
| 10–11 | 160–191 | Lift the lantern to see into a newly opened vault |
| 12–13 | 192–223 | Raise the last leaf in the area, revealing the gold star |
| 14–15 | 224–255 | Bend to stroke Haven on the floor, facing right or left |
| 16–17 | 256–287 | Reach up to Haven on a chair, cart or terminal, facing right or left |

During a pet the archivist carries the lantern behind the satchel. Six drawings lead into two slow strokes and an answering blink. Reduced motion holds pose 11. The [glove and lantern positions](../../src/game/lamplight/petDrawing.mjs) drive both the vector drawings and the [contact points](../../src/game/lamplight/petting.ts). For a raised perch the boots brace up to 15 drawing pixels behind the shoulders. The [player](../../src/game/entities/Player.ts) keeps the two shadows and the cyan locator anchored to those soles while the hand reaches behind the near ear. When approaching from above or below, the archivist steps into the side aisle first. This keeps the boots outside the furniture and all four paws on the same surface.

[Kit Finch](bookbinder.mjs) looks over her half-moon glasses and tips a newly bound book toward the light. Her hands follow the boards, the ribbon swings from its stitch and the soles stay planted.

[Felix Moss](keeper.mjs) checks his index cards while cradling the accession book. Each card pivots around his thumb. His pencil follows his head as he glances down at the stack.

The deck uses `npcKey(BOOKBINDER_ID)`, `npcKey(FELIX_ID)` and `npcFrame`. Both sheets add 18 welcome poses after the 24-frame idle cycle. [`welcomeFrame`](../../src/game/lamplight/cast.ts) samples these rows on the same clock as the arriving book.

- Kit marks her place with her index finger. Her other hand releases the board, takes the chipped cup by its handle in frame 33 and raises it to frame 41. Reversing the reach brings the cup back to its saucer at 2.11 seconds. The tea stand sits beside her on deck. The original steaming cup remains on the foreground table.
- Felix listens at the radio as the traveller materializes. He drops his hand, lets out a breath in frame 34 and draws his cards from his waistcoat. The earpiece stays over the same ear while he works.
- The first homecoming of the session includes an empty-handed return. Later recoveries repeat the welcome. With motion reduced, frames 41 and 34 hold still and the Deck tab describes the gestures.

Kit has nine columns and ten rows. Frames 0–41 keep her original book and cup. Frames 42–83 add a dimpled silver thimble and a stitching gesture after the handoff. The final six cells stay clear. Use `kitFrame(frame, thimbleReturned)` after selecting an idle or welcome frame and `npcPortrait(id, thimbleReturned)` for the matching portrait. The sheet is already present at launch, so returning the thimble preserves the pose and the timing of the cup.

[Nessa Pike, Otis Hale, Red and Captain Venn](crew.mjs) have separate 24-frame sheets. Load the matching `castSheet(id)` on a visit to their room, leaving launch and Earth expeditions alone. Each frame uses the archivist's foot pivot. Red's treads stay grounded as his lamp extends. In reduced motion, `npcFrame` holds the same pose as the portrait.

| Station | Gesture |
| --- | --- |
| Pantry | Nessa checks a golden pancake balanced on her turner. Her gaze follows the rising edge. |
| Armory | Otis raises the brass loupe with one fingertip. His eye is visible through the moving lens. |
| Workshop | Red raises his inspection lamp between two pincers. The light stays steady. |
| Bridge | Venn straightens a folded paper star in the breast pocket of her uniform. |

The crew and the [survivors](survivors.mjs), including the [travelers](travelers.mjs) and [neighbors](neighbors.mjs), share a set of [drawing helpers](brush.mjs). The 24-pose idle cycles run at slightly different rates. All but Kit's sheet use six columns. The outer ink contour and cream edge follow each pose. Both disappear inside overlapping shapes so that limbs and props read as one silhouette.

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
| Dot Price | Tilts a dry mop in her gloved hand as the strands drag along the hallway floor |
| Luis Vega | Points out the landing with the eraser of his pencil on a folded treasure map |
| June Kim | Gives the dragon puppet a voice by working its hinged jaw |
| Walter Hill | Adjusts the shoulder strap of a bag laden with hardbacks |
| Denise Brooks | Raises her stopwatch as a whistle swings on its lanyard |
| Ravi Shah | Tilts a two-handled mug with stars in the glaze |
| Pearl Harris | Works a ticket punch and holds up a strip of paper lace |
| Benji Cruz | Offers a peanut as two more bounce in the bag |
