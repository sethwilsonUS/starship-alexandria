"""Make review excerpts with synchronized, selectable English captions."""

import argparse
from pathlib import Path

from edit import (
    COLOR,
    H264,
    TRACKS,
    TRAILER,
    ffmpeg,
    optional_captions,
    sidecars,
    verify,
)


def millis(stamp):
    hh, mm, ss = stamp.split(":")
    return ((int(hh) * 60 + int(mm)) * 60) * 1000 + round(float(ss) * 1000)


def timecode(ms):
    return f"00:{ms // 60000:02d}:{ms // 1000 % 60:02d}.{ms % 1000:03d}"


def excerpt(captions, start, duration):
    blocks = []
    for block in captions:
        span, text = block.split("\n", 1)
        a, b = (millis(value) - start * 1000 for value in span.split(" --> "))
        a, b = max(a, 0), min(b, duration * 1000)
        if a < b:
            blocks.append(f"{timecode(a)} --> {timecode(b)}\n{text}")
    return blocks


def deliver(dest):
    full = dest / "Alexandria-Trailer.mp4"
    captions = full.with_suffix(".vtt").read_text().strip().split("\n\n")[1:]

    def clip(name, start, duration, picture, sound, crf):
        path = dest / f"Alexandria-{name}.mp4"
        sidecars(dest, name, excerpt(captions, start, duration))
        subtitles = path.with_suffix(".srt")
        # Seek the uncompressed master to the exact sample. Seeking the
        # trailer's AAC track ties its preroll to the nearest video keyframe.
        tracks = ["2:a" if stream == "0:a" else stream for stream in TRACKS]
        ffmpeg(
            "-ss",
            str(start),
            "-i",
            full,
            "-i",
            subtitles,
            "-ss",
            str(start),
            "-i",
            dest / "soundtrack.wav",
            *tracks,
            "-t",
            str(duration),
            "-vf",
            picture,
            "-af",
            sound,
            *H264,
            *COLOR,
            "-threads",
            "4",
            "-preset",
            "fast",
            "-crf",
            str(crf),
            "-c:a",
            "aac",
            "-b:a",
            "256k",
            path,
        )
        optional_captions(path)
        verify(path, duration * 30, subtitles)

    clip("Ending", 48, TRAILER // 30 - 48, "fade=in:s=0:n=11", "afade=t=in:d=0.22", 17)
    clip(
        "Flight",
        63,
        14,
        "fade=in:s=0:n=9,fade=out:s=403:n=16",
        "afade=t=in:d=0.24,afade=t=out:st=13.43:d=0.57",
        16,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work", type=Path, required=True)
    deliver(parser.parse_args().work / "release")
