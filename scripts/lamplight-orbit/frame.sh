#!/bin/zsh
set -e -o pipefail
size=${3:-1280}
./film "$1" "$2" "$2" $size ${4:-1} | ffmpeg -hide_banner -loglevel error -f rawvideo -pix_fmt rgba -s ${size}x$((size*9/16)) -i - -frames:v 1 -y "shot-$1-$2.png"
