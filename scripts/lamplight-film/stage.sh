#!/bin/bash
# Stage original art for the Blender shots. Run from the repository root.
set -euo pipefail
dest=${1:-.asset-cache/nocturne/film/work/source}
mkdir -p "$dest"
dest=$(cd "$dest" && pwd)
orbit=scripts/lamplight-orbit
compiler=$(mktemp -d)
trap 'rm -rf "$compiler"' EXIT
clang++ scripts/lamplight-film/transfer.mm -O2 -std=c++20 -framework Metal -framework Foundation -fobjc-arc -o "$compiler/transfer"
(cd "$orbit" && "$compiler/transfer" "$dest")
gzip -f "$dest/hull.bin" "$dest/skylight.f16"
node -e "require('sharp')('public/lamplight/plates/dickinson.svg', {density:360}).png().toFile(process.argv[1])" "$dest/wren.png"
