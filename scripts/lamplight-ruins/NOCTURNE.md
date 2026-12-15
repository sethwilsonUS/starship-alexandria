# Nocturne • the view beyond the walls

The floor deposits are eight broken architectural details, eight personal objects and eight areas of weathering. The letters, glass, brass, branches and silk all use the same 60° projection as the existing floors. A separate seeded pass checks the projected rectangle of each piece against walls, wet tiles, the transporter, props and interactions. With too little room the piece shrinks or is omitted. Walking, light placement, map generation and exploration are independent of this artwork.

The drowned ferry quarter and old mountain railway use 4,096 × 2,304 Cycles plates with local mist. The distant image fades in outside the playable boundary. It contains no information about the expedition. A single small texture is masked at arrival and destroyed on departure. The market uses the same soft boundary in the color of the fog. The player’s field of view and the fog renderer are unchanged.

The pool has 96 unique poses over eight seconds. Relative shape keys deform a rain-fed surface under a real broken fanlight. The three main impacts coincide with the drips in the opera house. The sun pass has 100 unique poses over sixteen seconds. Animated overhead branches and ironwork cast shadows onto a white receiver. The cover and water each use one sprite per opening. Both clocks return to frame zero with reduced motion. Neither uses a browser video player or creates textures per frame.

## Rebuild

From the repository root, use Blender 5.3.0 and colab-force. Start with a new output directory and an available GPU. The following example uses a Tesla T4 and requires verified OptiX. Substitute a different unused path for `d` if the production masters are already present.

```sh
(
  set -eu
  s=scripts/lamplight-ruins
  d=.asset-cache/nocturne/earth
  mkdir -p "$d/production" "$d/dev/public/lamplight/ruins"
  gpu=T4
  session=alex-nocturne-earth-$(date +%H%M%S)
  colab-force usage
  colab-force session start --name "$session" --gpu "$gpu"
  trap 'colab-force session stop --name "$session" && colab-force usage' EXIT
  render_earth() {
    folder=$1
    script=$2
    shift 2
    colab-force blender-run "$s/$script.py" --target colab --gpu "$gpu" --session "$session" \
      "$@" --out "$d/production/$folder" --wall-timeout 1600 --idle-timeout 1200
  }
  render_earth marks traces --input "$s/bake.py"
  render_earth glass rainpool
  render_earth quay further --input "$s/bake.py" --arg quay
  render_earth summit further --input "$s/bake.py" --arg summit
  render_earth dapple dapple
  render_earth wear weathering --input "$s/bake.py"
)
```

For a local layout preview, replace `production` with `local`, skip the assignment commands, and use `--target local --arg preview` instead of `--target colab --gpu "$gpu" --session "$session"`. On Apple Silicon, set `COLAB_FORCE_ALLOW_METAL=1`. Add `--arg loop` to the rainpool job for all 97 preview frames. Without it, only a short contact sheet sample is rendered. Pack previews with `node scripts/lamplight-ruins/nocturne.mjs "$d" --preview`.

Run `colab-force inspect` on each editable master with a separate output folder and `--max-tris 1500000`. Review the report, four views, and the rendered plate. These are sets for an orthographic camera. Atlas rows are deliberately lifted along the viewing ray so they do not shade each other. A volume and the foundations of the exterior sets extend below their receiving planes. Check the finished projections and the alignment in the game as well as the generalized grounding warning.

`node scripts/lamplight-ruins/nocturne.mjs .asset-cache/nocturne/earth --test` packs the full production masters into the isolated test directory. It checks OptiX, quality, dimensions and the extra closing frame. The closing frame is discarded. After in-game review, omit `--test` to write the release assets. Finish with `node scripts/lamplight-ruins/manifest.mjs --write`, then run it again without the flag. Base and Nocturne assets share one manifest. Repack both before updating the hashes if starting from an empty directory.

## Check the gameplay framing

Rebuild the game when the `frames`, `journeys`, `aftermath` or `traces` atlas JSON changes. The browser bundles these four small coordinate tables into the game code. This prevents a stale or empty server response from blocking the first departure.

Inspect both 1,440 × 900 and 1,280 × 720. On the four later journeys, the boundary is 200 world pixels north of the transporter. Even the lowest step of each landmark stays above its four-pixel outline. The lamp and moving beam share the same projected lens location. The tests in `src/game/lamplight/__tests__/ruinsTraces.test.ts` cover these clearances, loop timing, atlas loading and visibility masks. The same expedition seed should preserve map layout, markers and walkability.
