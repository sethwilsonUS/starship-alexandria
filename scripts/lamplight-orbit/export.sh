#!/bin/zsh
set -eu -o pipefail
frames=${2:-32}
case "$1" in
  1) name=approach; end=209;;
  2) name=beam; end=149;;
  3) name=homeward; end=149;;
  8) name=descent; end=149;;
  *) echo "Choose shot 1, 2, 3 or 8" >&2; exit 2;;
esac
nice -n 9 ./film "$1" 0 $end 1920 $frames | nice -n 9 ffmpeg -v error -f rawvideo -pix_fmt rgba -video_size 1920x1080 -framerate 30 -i pipe:0 -an -vf 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p' -c:v libx264 -threads 4 -crf 12 -preset medium -color_range tv -color_primaries bt709 -colorspace bt709 -color_trc bt709 -movflags +faststart -y "$name.mp4"
ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,nb_frames,width,height,r_frame_rate,duration -of compact "$name.mp4"
