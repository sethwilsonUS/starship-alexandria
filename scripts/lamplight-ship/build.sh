#!/bin/sh
# The Blender binary must be on PATH. Run from anywhere in the checkout.
set -eu
cd "$(dirname "$0")/../.."
dir=scripts/lamplight-ship
output=public/lamplight/ship
mkdir -p "$output"
temp="$(mktemp -d)"
trap 'rm -f "$temp/empty.png" "$temp/full.png" && rmdir "$temp"' EXIT
export SHIP_SCALE=100 SHIP_SAMPLES=32
SHIP_FULL="" SHIP_OUT="$temp/empty.png" blender -b --factory-startup --python-exit-code 1 -P "$dir/deck.py"
SHIP_FULL=1 SHIP_OUT="$temp/full.png" blender -b --factory-startup --python-exit-code 1 -P "$dir/deck.py"
cp "$temp/empty.png" "$output/deck.png"
node --experimental-strip-types "$dir/folios.mjs" "$temp/full.png"
node "$dir/binding.mjs"
node "$dir/orbit.mjs"
node --experimental-strip-types "$dir/verify.mjs" --write
