# Rooms aboard Alexandria

The ship keeps its lamps lit throughout the orbit. Each room here has a single transparent painting over the live sky. The window panes catch the indoor light. Keep room-specific sounds, crew and any preview pieces separate so the room can change while we are standing in it.

## Registration

Like the [archive](README.md) and [passage](PASSAGE.md), the interior has a logical top left of (−448, −224), a centre of (720, 432) and a size of 2336 × 1312. Each optional high-resolution view has the same framing at 3942 × 2214. Use the same size and origin in game coordinates for both.

### Lending dome

The pantry has a steaming bowl, the armory a shield, the workshop a cog and the lift two opposing arrows. Each door has a different grille. The wren marks the glass passage back to the archive. The room has space for projects at either side of the table.

| Stop | Approach |
| --- | --- |
| Pantry | 98.099 | 3 | 127,400 |
| Armory | (395, 466) |
| Workshop | 105.559 | 3 | 197,076 |
| Bridge lift | (1270, 466) |
| Folding table | (720, 744) |
| Glass passage | (1252, 742) |

The walkable rectangle runs from (138, 434) to (1302, 824). Allow space around the table from (536, 510) to (904, 700). Leave the walnut wall bare outside preview. To show a sample, centre one of the two 768 × 384 textures at (720, 260) and display it at 384 × 192. The oak board has a scalloped edge and two rows of pegs. The blue board has brass orbits and a star clip. Look closely at either card to see the second dog keeping the first one company.

### Pantry

Use `room=pantry` in the recipe. Nessa’s feet are at (500, 504), with the counter approach at (500, 630). The arch on the right at (1100, 680) leads back to the lending dome. The side rooms share a clear floor from (280, 520) to (1160, 808).

Nessa’s clock reads six oh five at the end of the night shift. The stepladder is still at the counter. Her dad’s cutter sits beside the pot of soup and Red’s receipt for a pancake is next to the maintenance grille.

### Armory

Use `room=armory`. Otis stands at (920, 504) by the fitting bench. Approach at (920, 630). Use the arch on the left at (340, 680) to return to the lending dome.

The empty racks on the left leave space for future equipment. A spare spring sits coiled on the green bench felt. The brass clasp has its own square of cushioning. Count the pins in the pincushion.

### Workshop

Use `room=workshop`. Red stands at (440, 504). Approach the bench at (440, 630) or inspect the cart independently at (950, 615). The door to lending is on the right at (1110, 740).

The screw jack supports the cart while its front left wheel hangs just clear of the floor. Beside the lever, the paw on the switch matches a small customer waiting at the grille.

### Bridge

Use `room=bridge`. Venn stands at (440, 504), with an approach at (440, 630). The view opens at (875, 540), and the brass lift gate returns to the lending dome at (330, 740). Look for Venn’s microphone, the open register and the blanket someone left on her chair.

Place the [fleet atlas](PASSAGE.md) behind the glass in frame order. The school ship centres on (715, 182), the parcel carrier on (928, 271) and the tug on (1104, 179). Their respective widths are 217, 260 and 130. The ship verifier checks the window across each frame, including six pixels of travel up and down.

## Reproduction

From the project root, install dependencies with `npm ci`. Use Blender 5.3.0, Colab Force and the repository's version of sharp. For a local Metal run, choose a fresh output directory and use this Bash recipe.

```bash
set -eu
dir=scripts/lamplight-ship
room=lending
out="$PWD/.asset-cache/meridian/$room"
COLAB_FORCE_ALLOW_METAL=1 colab-force blender-run "$dir/$room.py" --target local \
  --input "$dir/deck.py" --input "$dir/passage.py" --input "$dir/rooms.py" \
  --out "$out" --wall-timeout 3600 --arg=--scale=200 --arg=--samples=96 --arg=--blend
node --experimental-strip-types "$dir/interiors.mjs" "$out"
node --experimental-strip-types "$dir/interiors.mjs" --check "$room"
```

The packer checks the room report, floor opacity, framing at both sizes and the clear margins around each insert. It stamps source and texture hashes in the room's manifest. The ship verifier repeats these checks against the committed manifest. For a quick layout study use the local Blender executable with `-b --factory-startup --python-exit-code 1 -P scripts/lamplight-ship/lending.py -- --out /path/to/study --scale=75 --samples=12`. To isolate an insert in the study, add `--passes=board-oak` or `--passes=board-orbits`.

## Production checks

Blender reported Metal on the Apple M2 Max for these local production jobs on 19 December 2026 UTC. They consumed 0 CU. Each downloaded scene, report and master image matched its SHA-256 receipt. Four-angle inspections include an intentional structural subfloor at −0.275 m. Only the flattened WebP views and their manifests ship with the game.

| Room | Cycles seconds | Render outputs | Triangles |
| --- | ---: | ---: | ---: |
| Lending dome | 118.497 | 5 including inserts | 172,682 |
| Oak board | 2.131 | | |
| Orbital board | 1.788 | | |
| Pantry | 97.900 | 3 | 127,400 |
| Armory | 118.191 | 3 | 154,141 |
| Workshop | 112.292 | 3 | 197,076 |
| Bridge | 78.306 | 3 | 81,330 |

Original artwork for Starship Alexandria. © 2025–2026 Seth Wilson under the [project MIT license](../../LICENSE).
