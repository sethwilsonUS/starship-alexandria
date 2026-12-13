#!/bin/sh
# Run from anywhere in the checkout. A Colab render directory skips Blender.
set -eu
cd "$(dirname "$0")/../.."
dir=scripts/lamplight-ship
mkdir -p public/lamplight/ship
plates="${1:-.asset-cache/meridian/local}"
if [ "$#" -eq 0 ]; then
  mkdir -p "$plates"
  blender -b --factory-startup --python-exit-code 1 -P "$dir/deck.py" -- \
    --out "$PWD/$plates" --blend
fi
node --experimental-strip-types "$dir/folios.mjs" "$plates"
node "$dir/binding.mjs"
node "$dir/orbit.mjs"
node --experimental-strip-types "$dir/verify.mjs" --write
