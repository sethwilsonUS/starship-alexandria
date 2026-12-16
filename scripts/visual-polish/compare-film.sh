#!/bin/sh
# Run from the review checkout. Pass the original and revised 4K output folders in order.
set -eu
side=before
for folder in "$1" "$2"; do
  dir="artifacts/polish/$side"
  mkdir -p "$dir"
  film="$folder/Starship-Alexandria-Described-4K.mp4"
  test -f "$film"
  for second in 55 59 74; do
    ffmpeg -nostdin -v error -xerror -threads 3 -ss "$second" -i "$film" \
      -frames:v 1 -threads 2 -y "$dir/film-$second.png"
  done
  # Preserve edit timing. The review clips are silent. The complete
  # described film and its transcript are available from the same page.
  for shot in 'deck 9 5' 'transport 18.5 5.3' 'water 29.1 2.5' 'chase 48 7' \
      'blink 55 8.4' 'nuzzle 69 8.2' 'vault 81.9 5.3' 'recovery 108 3.5'; do
    set -- $shot
    ffmpeg -nostdin -v error -xerror -threads 3 -ss "$2" -i "$film" -t "$3" -map 0:v:0 -an \
      -map_chapters -1 -map_metadata -1 -filter_threads 2 -vf scale=1280:720:flags=lanczos \
      -c:v libx264 -threads 3 -preset veryfast -crf 14 -movflags +faststart -y "$dir/film-$1.mp4"
  done
  side=after
done
