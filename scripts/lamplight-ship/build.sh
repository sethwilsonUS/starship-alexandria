#!/bin/sh
# Pass a render root, optionally followed by a separate weather bake.
# With no arguments, run the complete local rebuild (no Colab charges).
set -eu
cd "$(dirname "$0")/../.."
dir=scripts/lamplight-ship
mkdir -p public/lamplight/ship
plates="${1:-$PWD/.asset-cache/nocturne/local}"
weather="${2:-$plates/weather}"
render() {
  script="$1"
  folder="$2"
  shift 2
  blender -b --factory-startup --python-exit-code 1 -P "$dir/$script.py" -- \
    --out "$plates/$folder" --blend "$@"
}
if [ "$#" -eq 0 ]; then
  mkdir -p "$plates"
  render deck hearth --plan hearth --scale 275 --samples 320
  for room in garden orrery; do
    render deck "$room" --plan "$room" --scale 275 --samples 320 --passes sunrise day sunset night
  done
  render deck rose --plan rose --scale 350 --samples 384 --passes sunrise day sunset night
  render gleam gleam --scale 250 --samples 192
  render wren wren
  python3 "$dir/orbit-render.py" --cpu --ss 6 --out "$weather"
fi
node --experimental-strip-types "$dir/folios.mjs" "$plates"
node "$dir/binding.mjs"
node "$dir/orbit.mjs"
node "$dir/orbit-weather.mjs" "$weather"
node "$dir/wren.mjs" "$plates/wren"
node "$dir/reflections.mjs" "$plates/gleam"
node --experimental-strip-types "$dir/verify.mjs" --write
