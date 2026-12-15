#!/bin/bash
set -eu
root=$PWD/.asset-cache/fifth/bench
mkdir -p "$root/neutral" "$root/inspection"
for file in "$root/$1/"*.blend; do
  name=$(basename "$file" .blend)
  echo "Checking $name"
  blender -b "$file" -P scripts/fifth-bench/neutral.py -- "$root/neutral/$name.blend" > "$root/inspection/$name.log" 2>&1
  COLAB_FORCE_ALLOW_METAL=1 colab-force inspect "$root/neutral/$name.blend" --out "$root/inspection/$name" --max-tris 500000 --samples 4 --resolution 256 >> "$root/inspection/$name.log" 2>&1
done
