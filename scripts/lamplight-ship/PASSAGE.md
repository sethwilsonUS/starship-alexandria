# Through the glass passage

This is the everyday route between the archive dome and the lending dome. The vaulted gallery bridge in the [archive view](README.md) still appears at 84 fragments.

A short nave runs beneath nine phases of a brass moon. Two amber lanterns hang over the rail. The arch on the left bears the open book and star from the archive doorway. It leads to the lending dome. The wren on a stack of books marks the way back on the right. A strip of plain blue enamel at the centre of the sill leaves room for a small moving object beside the archivist.

## Registration

Each of the four [passage views](../../public/lamplight/passage/) uses the archive projection. Place its centre at (720, 432). The transparent painting is 2336 × 1312 with a top left of (−448, −224). The matching [optional views](../../public/graphics/passage/) use the same framing at 3942 × 2214. Show the appropriate orbital sky and passing hulls behind the glass. The route and pickup can change without repainting the room.

| Landmark | Logical point |
| --- | --- |
| Lending dome door | (240, 652) |
| Passage window | (720, 554) |
| Dark enamel beside the window | (818, 470) |
| Archive dome door | (1200, 652) |

The fleet is a horizontal sheet of three 448 × 192 frames. Its camera is orthographic to preserve each ship’s silhouette across the window. The hulls were built to fit the sheet. Their dimensions in the studio do not establish a scale for the ships in the story.

| Frame | Vessel | Bow | Detail |
| --- | --- | --- | --- |
| 0 | School ship | Right | Two blue classroom domes. The forward running light has gone dark. |
| 1 | Parcel carrier | Right | Stacked red crates and a small ivory parcel tied in red. |
| 2 | Tug | Left | Brass-edged teal fins and two articulated jaws. |

## Rebuild

[Passage](passage.py) uses the archive’s materials, bevels, phase lighting and lens. Its two scene files hold the glazed corridor and three hulls. The production frames use Blender 5.3.0 and Cycles. The corridor renders at 4672 × 2624 and up to 96 samples. The fleet renders at 4032 × 576 and up to 192 samples. The [packer](passage.mjs) downsamples both with Lanczos and records the recipes and WebP hashes in the [manifest](../../public/lamplight/passage/manifest.json).

Run from the project root with the dependencies from `npm ci`. This Bash recipe uses a local Blender installation. It can use Metal on macOS. In a new directory run the fleet and each phase separately to keep render receipts and scene files with the corresponding view.

```bash
set -eu
dir=scripts/lamplight-ship
out="$PWD/.asset-cache/meridian/passage"
export COLAB_FORCE_ALLOW_METAL=1
render_passage() {
  local name="$1"
  shift
  colab-force blender-run "$dir/passage.py" --target local --input "$dir/deck.py" \
    --out "$out/$name" --wall-timeout 5400 "$@" --arg=--passes="$name"
}
render_passage fleet --arg=--scale=300 --arg=--samples=192 --arg=--blend
render_passage sunrise --arg=--scale=200 --arg=--samples=96 --arg=--blend
for phase in day sunset night; do
  render_passage "$phase" --arg=--scale=200 --arg=--samples=96
done
node --experimental-strip-types "$dir/passage.mjs" "$out"
node --experimental-strip-types "$dir/passage.mjs" --check
```

Check the full width of the floor, the two door crests, the open view beneath the moon and the three hulls in motion and at rest. For a neutral studio inspection of the fleet, clear the render border in a copy of its scene. Check that only the Fleet collection remains. The three studio lamps and six small engine lights travel with the models. The four Earth lights and solar mirror belong to the corridor. The corridor has a subfloor at −0.275 m. Each hull floats about its frame centre, with the lowest fitting at −0.626 m.

## Production checks

On 19 December 2026 UTC, Blender reported Metal on the Apple M2 Max for all five production jobs. These were local renders at 0 CU. The twelve source files matched the SHA-256 hashes in their receipts. The neutral four-angle checks measured 103,615 triangles across the passage and 34,310 across the three ships. Only flat artwork ships with the game.

| View | Cycles seconds |
| --- | ---: |
| Sunrise | 183.504 |
| Day | 180.510 |
| Sunset | 185.276 |
| Night | 202.731 |
| Fleet | 13.796 |

The art is original to Starship Alexandria. © 2025–2026 Seth Wilson under the [project MIT license](../../LICENSE).
