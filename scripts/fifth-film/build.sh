#!/bin/bash
# Run from the repository checkout with Node, FFmpeg, NumPy and a C++20 compiler.
set -euo pipefail
d=.asset-cache/fifth/film
src=scripts/fifth-film
dest=public/fifth/film
mkdir -p "$d" "$dest"
case "${1:-}" in
  transit)
    clang++ -std=c++20 -O3 "$src/transit.cpp" -o "$d/transit"
    "$d/transit" 6144 -1 0 | ffmpeg -v error -f rawvideo -s 6144x2304 -pix_fmt rgba -i - \
      -vf 'scale=1536:576:flags=lanczos' -frames:v 1 -y "$d/transit.png"
    ;;
  plates)
    export COLAB_FORCE_ALLOW_METAL=1
    for n in binding ferry; do
      colab-force blender-run "$src/plates.py" --input scripts/lamplight-film/reel.py \
        --arg "$n" --arg=--width=2304 --arg=--samples=192 --target local --out "$d/plates/$n"
      colab-force inspect "$d/plates/$n/$n.blend" --out "$d/inspection/$n" --samples 3 --resolution 440 --target local
    done
    ;;
  picture)
    WIDTH=1920 node "$src/edit.mjs" | ffmpeg -v error -f rawvideo -s 1920x1080 -pix_fmt rgba -r 30 -i - \
      -vf 'scale=out_color_matrix=bt709,format=yuv420p' -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
      -c:v libx264 -preset fast -crf 12 -movflags +faststart -y "$d/picture.mp4"
    ;;
  sound)
    python3 "$src/foley.py"
    ;;
  finish)
    inputs=(-v error -y -i "$d/picture.mp4" -i "$d/red-silk.wav")
    ffmpeg "${inputs[@]}" -i "$dest/red-silk.vtt" -map 0:v -map 1:a -map 2:s \
      -c:v copy -c:a aac -b:a 256k -c:s mov_text -metadata:s:s:0 language=eng \
      -metadata title="Red silk" -disposition:s:0 default -movflags +faststart "$d/Red-silk.mp4"
    inputs+=(-vf scale=1280:720:flags=lanczos -colorspace bt709 -color_primaries bt709 -color_trc bt709 -g 90)
    ffmpeg "${inputs[@]}" -c:v libx264 -preset slow -crf 17 -c:a aac -b:a 192k \
      -movflags +faststart "$dest/red-silk.mp4"
    ffmpeg "${inputs[@]}" -c:v libvpx-vp9 -crf 22 -b:v 0 -row-mt 1 -threads 6 -cpu-used 2 \
      -c:a libopus -b:a 160k "$dest/red-silk.webm"
    node "$src/stills.mjs"
    ;;
  *)
    echo 'Use transit, plates, picture, sound or finish' >&2
    exit 2
    ;;
esac
