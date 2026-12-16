"""Cut the opening and trailer at 30 fps against the original 48 kHz performances."""

import argparse
import hashlib
import json
import shutil
import subprocess
from dataclasses import dataclass
from math import cos, pi
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from interlude import SPAN, extend, shelf_contact
from radio import radio

FFMPEG = ["ffmpeg", "-nostdin", "-y", "-v", "error", "-threads", "2"]
COLOR = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
H264 = ["-c:v", "libx264", "-profile:v", "high", "-movflags", "+faststart"]
AUDIO = ["-ar", "48000", "-ac", "2"]
TRACKS = [
    "-map",
    "0:v",
    "-map",
    "0:a",
    "-map",
    "1:s",
    "-c:s",
    "mov_text",
    "-metadata:s:s:0",
    "language=eng",
    "-metadata:s:s:0",
    "handler_name=English dialogue and sound effects",
    "-disposition:s:0",
    "0",
]
ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "public/lamplight/film"
STANDALONE = 660  # Original standalone export in the offline archive.
GAME_FRAMES = 726  # Described game cut, including the held arrival and fade.
TRAILER = 1620 + SPAN * 30
TITLE_AT = TRAILER - 123
TITLE_FADE = 34
WIDTH, HEIGHT = 1920, 1080
LUMA = WIDTH * HEIGHT
FRAME_SIZE = LUMA * 3 // 2


@dataclass(frozen=True)
class Shot:
    name: str
    start: int
    end: int  # exclusive
    head: int = 0  # leading frames of still picture
    lift: int = 0  # luma change at midpoint of dissolve
    tail: int = 0


# Fixed cuts keep the beam, landing, library conversation and title locked to the score.
CUT = [
    Shot("watch", 0, 168),
    Shot("sound", 150, 276, lift=-4),
    Shot("deck", 264, 395, lift=5),
    Shot("depart", 395, 450),
    Shot("signal", 438, 563, lift=1),
    Shot("plunge", 553, 595, lift=2),
    Shot("arrive", 595, 667),
    Shot("martha", 667, 891),
    Shot("harbor", 876, 948, lift=-4),
    Shot("map", 939, 1008),
    Shot("cathedral", 996, 1090, lift=-4),
    Shot("theatre", 1078, 1166, lift=-4),
    Shot("observatory", 1154, 1376, lift=-4),
    Shot("university", 1364, 1452, lift=-4),
    Shot("locked", 1440, 1480, lift=-4),
    Shot("tally", 1476, 1539),
    Shot("unlocked", 1535, 1586),
    # An ordinary recovery. Hold on the plate, then take the shorter gesture.
    Shot("caravan", 1570, 1635, lift=-4, tail=2),
    Shot("sinbad", 1630, 1709, head=3, tail=14),
    Shot("valley", 1704, 1754),
    Shot("garden", 1748, 1854, lift=-4),
    Shot("pool", 1842, 1905, lift=-3),
    # The fifth note coincides with the raised page. Keep the whole move.
    Shot("poem", 1899, 1991, lift=1),
    Shot("prize", 1985, 2040),
    Shot("walkback", 2040, 2063),
    # Match the transporter columns while both sets of rings are in motion.
    Shot("home", 2061, 2106),
    Shot("lift", 2096, 2161),
    # Start the gallery camera at its original cue to keep the knock on frame 2227.
    # Keep it behind the travelling volume until the two projections coincide.
    Shot("bind", 2145, 2307, tail=18),
    # Bring in the glint of dawn as soon as the gallery camera settles.
    # Four frames of the dissolve lead the camera move. It continues
    # until the title is opaque, with no change to the musical cues.
    Shot("evening", 2289, TRAILER, head=4, lift=3, tail=TRAILER - TITLE_AT - TITLE_FADE),
]
CYCLES = {"watch", "signal", "evening", "sound", "garden", "bind", "plunge"}
# Saturation, shadow lift, highlight roll-off on limited-range Rec.709.
# Leave gameplay, the low-chroma fog and cloud bank, and type untouched.
GRADE = {
    "watch": (0.93, 4, 4),
    "signal": (0.90, 4, 6),
    "evening": (0.91, 3, 5),
    "garden": (0.86, 7, 5),
    "bind": (0.92, 2, 3),
}


def ffmpeg(*args, **kwargs):
    return subprocess.run([*FFMPEG, *args], check=True, **kwargs)


def info(path):
    result = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", path]
    )
    return json.loads(result)


def source(shot, work, preview):
    name = shot.name
    if name == "lift":
        # Recapturing the return invalidates the previous reverse angle even
        # if that movie still has the right number of frames.
        record = json.loads((work / "rushes/lift.json").read_text())
        plates = hashlib.sha256()
        for frame in (*range(57, 74), 139):
            plates.update((work / f"rushes/home/{frame:04d}.jpg").read_bytes())
        if record.get("plateDigest") != plates.hexdigest():
            raise ValueError("Run lift.mjs on the current return before editing")
    if name not in CYCLES:
        return work / "rushes" / (name + ".mp4")
    path = work / name / (name + ".mp4")
    if path.is_file():
        return path
    if preview:
        # A small selection of actual Blender stills is enough to rehearse the edit.
        path = work / "proxy" / (name + ".mp4")
        frames = sorted((work / "test").glob(name + "-????.png"))
        if not frames:
            raise FileNotFoundError(f"Missing rehearsal stills for {name}")
        sequence = path.with_suffix(".ffconcat")
        lines = []
        for i in range(1, shot.end - shot.start - shot.head - shot.tail + 1):
            frame = min(frames, key=lambda f: abs(int(f.stem[-4:]) - i))
            lines.append("file '../test/" + frame.name + "'")
            lines.append("option framerate 30")
            lines.append("duration 0.033333333")
        sequence.write_text("\n".join(lines) + "\n")
        inputs = ["-f", "concat", "-safe", "0", "-i", sequence]
    else:
        inputs = ["-framerate", "30", "-start_number", "1", "-i", work / name / (name + "-%04d.png")]
    ffmpeg(
        *inputs,
        "-vf",
        "scale=896:504:flags=lanczos:out_color_matrix=bt709,format=yuv420p"
        if preview
        else "scale=1920:1080:flags=lanczos:out_color_matrix=bt709,format=yuv420p",
        *COLOR,
        *H264,
        "-preset",
        "fast",
        "-crf",
        "13",
        "-threads",
        "4",
        path,
    )
    return path


def decode(path, shot, limit, preview):
    count = shot.end - shot.start - shot.head - shot.tail
    video = info(path)["streams"][0]
    if not preview and (video["width"], video["height"]) != (WIDTH, HEIGHT):
        raise ValueError(f"{path} is not {WIDTH} × {HEIGHT}")
    if int(video["nb_frames"]) < count or video["avg_frame_rate"] != "30/1":
        raise ValueError(f"{path} needs {count} frames at 30 fps")
    print(f"{shot.start:4d}–{shot.end - 1:4d}  {path.name}", flush=True)
    filters = "scale=1920:1080:flags=lanczos"
    if shot.name in GRADE:
        saturation, lift, roll = GRADE[shot.name]
        filters += f",eq=saturation={saturation},lutyuv=y='val+{lift}*pow(max(0,1-(val-16)/95),2)-{roll}*pow(max(0,(val-174)/61),2)'"
    if shot.name == "plunge":
        # Match the final ten frames to the arrival fade in ExploreScene.
        filters += ",fade=t=out:s=31:n=10:c=0x09273f"
    command = [
        *FFMPEG,
        "-i",
        path,
        "-vf",
        filters,
        "-frames:v",
        str(count),
        "-pix_fmt",
        "yuv420p",
        "-f",
        "rawvideo",
        "-",
    ]
    with subprocess.Popen(command, stdout=subprocess.PIPE) as proc:
        previous = -1
        for i in range(min(limit, shot.end) - shot.start):
            n = min(count - 1, max(0, i - shot.head))
            if n != previous:
                frame = proc.stdout.read(FRAME_SIZE)
                if len(frame) != FRAME_SIZE:
                    raise EOFError(f"{path} missing frame {n}")
                previous = n
            yield frame
        # The opening fades out a few frames before Martha's shot.
        while proc.stdout.read(FRAME_SIZE):
            pass
        if proc.wait():
            raise RuntimeError(f"Could not decode {path}")


def picture(work, dest, length, preview):
    command = [
        *FFMPEG,
        "-f",
        "rawvideo",
        "-pix_fmt",
        "yuv420p",
        "-s",
        "1920x1080",
        "-r",
        "30",
        "-i",
        "-",
        *H264,
        *COLOR,
        "-crf",
        "12",
        "-threads",
        "4",
        "-preset",
        "veryfast",
        dest,
    ]
    shots = [s for s in CUT if s.start < length]
    readers = {s: decode(source(s, work, preview), s, length, preview) for s in shots}
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        for index in range(length):
            active = [s for s in shots if s.start <= index < s.end]
            if not 1 <= len(active) <= 2:
                raise ValueError(f"{index}: {len(active)} active shots")
            first = active[0]
            frame = next(readers[first])
            if len(active) == 2:
                second = active[1]
                incoming = next(readers[second])
                p = (index - second.start + 1) / (first.end - second.start + 1)
                if second.name == "bind":
                    # Camera and gallery are fully matched at film frame 2159.
                    p = max(0, (index - second.start - 13) / 3)
                t = 0.5 - 0.5 * cos(pi * p)
                # Interpolate video-range planes, with a small light change at the cut.
                mix = np.frombuffer(frame, dtype="u1").astype("f4") * (1 - t)
                mix += np.frombuffer(incoming, dtype="u1").astype("f4") * t
                mix[:LUMA] += 4 * t * (1 - t) * second.lift
                np.clip(mix[:LUMA], 16, 235, out=mix[:LUMA])
                frame = np.rint(mix).astype("u1").tobytes()
            encoder.stdin.write(frame)
            for s in active:
                if index + 1 == min(s.end, length) and next(readers[s], None) is not None:
                    raise ValueError(f"Unconsumed frames in {s.name}")
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError("Could not encode picture")


def mix_sound(project, work, dest, opening):
    def stereo(path, *filters):
        pcm = ffmpeg("-i", path, *filters, *AUDIO, "-f", "f32le", "-", stdout=subprocess.PIPE).stdout
        return np.frombuffer(pcm, "<f4").reshape(-1, 2)

    score = stereo(project / "pages/Final-mix.wav")
    length = STANDALONE if opening else TRAILER
    mix = score[: STANDALONE * 1600].copy() if opening else extend(project, score)
    if len(mix) != length * 1600:
        raise ValueError("The score and picture have different durations")

    def place(frame, audio, db, pan=0.0):
        index = frame * 1600
        gain = 10 ** (db / 20)
        mix[index : index + len(audio)] += audio * gain * np.sqrt([1 - pan, 1 + pan])

    # Play the same four-take banks as the game. Grid contact and surface
    # come directly from the recorded run. On deck the stride is 63 pixels.
    rushes = work / "rushes"
    game = ROOT / "public/game-assets/audio"
    levels = {
        "deck": -10,
        "martha": -10,
        "harbor": -7,
        "cathedral": -6,
        "theatre": -6,
        "observatory": -6,
        "university": -5,
        "caravan": -6,
        "pool": -6,
        "walkback": -10,
    }
    samples = {}
    for shot in CUT:
        if shot.start >= length or shot.name not in levels:
            continue
        if shot.name == "deck":
            contacts = [(frame, "wood") for frame in (72, 77, 83, 88, 94, 99)]
        else:
            contacts = []
            events = json.loads((rushes / (shot.name + ".json")).read_text())
            previous_steps = events[0]["status"]["moves"]
            for event in events:
                status = event["status"]
                if status["moves"] > previous_steps + len(contacts):
                    contacts.append((event["frame"], status["surface"]))
            if not contacts:
                raise ValueError(f"No footfalls recorded for {shot.name}")
        for i, (frame, surface) in enumerate(contacts):
            take = (1, 3, 2, 4)[(i + shot.start) % 4]
            key = f"footstep-{surface}-{take}"
            if key not in samples:
                samples[key] = stereo(
                    game / "footsteps" / (key + ".ogg"), "-af", "highpass=f=75,lowpass=f=7000"
                )
            db = levels[shot.name] + (0, -1.7, 0.25, -1.2)[i % 4]
            pan = (0.05 * i if shot.name == "deck" else 0) + 0.04 * (-1) ** i
            place(shot.start + shot.head + frame, samples[key], db, pan)

    if not opening:
        # The same recovery bell heard on Earth, down a semitone from D
        # to D-flat for the score. The completed site earns two extra notes.
        paper = game / "cues"
        place(942, stereo(paper / "page-turn-2.ogg"), -6)
        # Let the excuse land, then bring the strings back up on the walk
        # to the Collegium. The in-game take runs from 40.033 to 44.399.
        start = 39 * 48000
        t = np.arange(7 * 48000) / 48000
        bed = np.interp(t, [0, 0.52, 1, 5.64, 6.60, 7], [1, 1, 0.30, 0.30, 1, 1])
        mix[start : start + len(t)] *= bed[:, None]
        place(1201, stereo(ROOT / "public/audio/voices/npc/npc.yuna.first-meet.0.ogg"), 2.2)
        locks = ROOT / "public/lamplight/locks"
        place(1452, stereo(locks / "locked.ogg"), -6)
        place(1476, stereo(paper / "page-turn-1.ogg"), -6)
        place(1543, stereo(locks / "open.ogg"), -3)
        # Let the audience see each page before the bell. A shorter figure on
        # the carpet, then carry the full phrase over the cut to the salute.
        for book, frame, cue in [(1633, 1656, "recovery.wav"), (1902, 1969, "complete.wav")]:
            bell = stereo(rushes / cue, "-af", "asetrate=45306,aresample=48000")
            place(book, stereo(paper / "book-open.ogg"), -1)
            final = cue == "complete.wav"
            start = frame * 1600
            t = np.arange(2 * 48000) / 48000
            depth = 0.42 if final else 0.60
            envelope = np.interp(t, [0, 0.22, 1.36, 2], [1, depth, depth, 1])
            mix[start : start + len(t)] *= envelope[:, None]
            lift = np.interp(np.arange(len(bell)) / 48000, [0.2, 1.2], [1, 1.82 if final else 1.4])
            place(frame, bell * lift[:, None], 7.5 if final else 6.9)
        place(1706, stereo(paper / "page-turn-1.ogg"), -8)
        place(1985, stereo(paper / "page-turn-1.ogg"), -11)
        # Five frames of leather sliding before the cover meets the back
        # of the case at Blender frame 83. The settling tap follows at 88.
        place(2222, shelf_contact(), -12.4)
    mix = radio(mix, stereo(project / "pages/Orbit-and-descent.wav"))
    if not np.max(np.abs(mix)) < 0.9:
        raise ValueError("Check film audio headroom")
    ffmpeg("-f", "f32le", *AUDIO, "-i", "-", "-c:a", "pcm_s24le", dest, input=mix.tobytes())


def sidecars(dest, name, blocks):
    (dest / f"Alexandria-{name}.vtt").write_text("WEBVTT\n\n" + "\n\n".join(blocks) + "\n")
    with (dest / f"Alexandria-{name}.srt").open("w") as output:
        for i, block in enumerate(blocks, 1):
            timing, caption = block.split("\n", 1)
            print(i, timing.replace(".", ","), caption, "", sep="\n", file=output)


def captions(dest, opening_only=False, trailer_only=False):
    # The original downloads have no audio description. Keep the game cues
    # separate so the final description cannot overlap the trailer's next shot.
    blocks = Path(__file__).with_name("original.vtt").read_text().strip().split("\n\n")[1:]
    if not trailer_only:
        sidecars(dest, "Opening", blocks)
    if opening_only:
        return
    yuna = ("In my defense, the book was only", "two days overdue\nwhen the world ended.")
    greeting = " ".join(yuna).replace("\n", " ")
    recorded = json.loads((dest.parent / "rushes/observatory.json").read_text())[-1]["status"]["text"]
    transcript = Path(__file__).with_name("Transcript.md").read_text()
    if greeting != recorded or f"**Dr. Yuna Park** “{greeting}”" not in transcript:
        raise ValueError("Dr. Park's captured dialogue, captions and transcript must match")
    blocks += [
        "00:00:22.467 --> 00:00:24.167\n[Quick steps on floorboards.]",
        "00:00:24.367 --> 00:00:26.333\n[Martha Penrose] Oh! A visitor.",
        "00:00:26.433 --> 00:00:28.633\nI didn’t think anyone\nwould find this place.",
        "00:00:29.933 --> 00:00:32.767\n[Steps on a pier. A map unfolds.]",
        "00:00:33.367 --> 00:00:36.000\n[The strings answer the piano.]",
        "00:00:38.800 --> 00:00:39.967\n[Footsteps on stone.]",
        f"00:00:40.033 --> 00:00:42.200\n[Dr. Yuna Park]\n{yuna[0]}",
        f"00:00:42.200 --> 00:00:44.933\n{yuna[1]}",
        "00:00:45.933 --> 00:00:47.967\n[Steps soften on grass.]",
        "00:00:48.367 --> 00:00:49.233\n[A lock rattles.]",
        "00:00:49.233 --> 00:00:51.300\n[Paper rustles.]\n[Weaver’s tally] 1-9-0-0.",
        "00:00:51.433 --> 00:00:53.750\n[Four clicks and a latch sliding open.]",
        "00:00:54.433 --> 00:00:57.150\n[A book opens. Three notes chime.]",
        "00:00:58.833 --> 00:01:01.200\n[The strings rise.]",
        "00:01:03.400 --> 00:01:05.800\n[On the page]\nHope is the thing with feathers",
        "00:01:05.800 --> 00:01:07.950\n[Five notes rise to a high chime.\nA page rustles.]",
        "00:01:08.100 --> 00:01:11.767\n[Three quick steps. A rush of air,\nthen the piano returns.]",
        "00:01:14.000 --> 00:01:16.933\n[A soft thud. The engine sweeps past.]",
        "00:01:18.300 --> 00:01:20.367\n[Narrator] Starship Alexandria.",
        "00:01:20.433 --> 00:01:22.000\n[Final chime fades.]",
    ]
    for name in ("Trailer", "Share"):
        sidecars(dest, name, blocks)


def glint(title, target):
    """One soft, local glint in the star, cued to the last two celesta notes."""
    rgb = ffmpeg(
        "-i",
        title,
        "-vf",
        "crop=320:256:800:156",
        "-pix_fmt",
        "rgb24",
        "-f",
        "rawvideo",
        "-",
        stdout=subprocess.PIPE,
    ).stdout
    color = np.frombuffer(rgb, "u1").reshape(256, 320, 3).astype("f4")
    y, x = np.mgrid[-127.5:128, -159.5:160].astype("f4")
    radius = np.hypot(x, y)
    # Sample the turquoise fill from the actual four-point mark. The mask
    # confines the gold to the same outline, leaving the book untouched.
    star = np.clip((color[:, :, 1] - color[:, :, 0] - 29) / 57, 0, 1) * (radius < 59)
    with target.open("wb") as output:
        for i in range(42):
            # D-flat 80.04 opens into A-flat at 80.29. A single slow release.
            t = i / 9 if i <= 9 else 1 - (i - 9) / 32
            light = t * t * (3 - 2 * t)
            r = radius / (0.58 + 0.42 * light)
            halo = np.exp(-0.5 * (r / 30) ** 2)
            ray = np.exp(-abs(x) / 2.2 - abs(y) / 42) + np.exp(-abs(y) / 1.65 - abs(x) / 40)
            ray *= np.exp(-((x / 110) ** 6 + (y / 90) ** 6))
            relief = star * np.exp(-0.5 * (r / 36) ** 2)
            alpha = light * np.clip(0.37 * halo + 0.82 * relief + 0.92 * ray * light, 0, 1)
            core = np.exp(-0.5 * (r / 16) ** 2)
            rgba = np.stack([np.full_like(r, 255), 225 + 30 * core, 137 + 114 * core, 255 * alpha], axis=-1)
            output.write(np.rint(rgba).astype("u1").tobytes())


def master(project, base, audio, dest, opening):
    # Caption the radio scenes in standalone copies. The in-game player
    # displays the English WebVTT track below the picture instead.
    sources = ["-i", base, "-i", audio]
    filters = []
    last = "0:v"
    for n, (a, b) in enumerate(json.loads((project / "pages/frames.json").read_text())):
        sources += ["-i", project / "cut" / f"{n + 1}.png"]
        filters.append(f"[{last}][{n + 2}:v]overlay=(W-w)/2:H-h-54:enable='between(n,{a},{b - 1})'[c{n}]")
        last = f"c{n}"
    length = (STANDALONE if opening else TRAILER) // 30
    if opening:
        filters.append(f"[{last}]fade=t=out:s=645:n=15[v]")
    else:
        sources += ["-loop", "1", "-framerate", "30", "-i", project / "cut/title.png"]
        filters.append(f"[{n + 3}:v]format=rgba,fade=t=in:s={TITLE_AT}:n={TITLE_FADE}:alpha=1[title]")
        filters.append(f"[{last}][title]overlay=shortest=1:enable='gte(n,{TITLE_AT})'[card]")
        filters.append(
            f"[card][{n + 4}:v]overlay=800:156:eof_action=pass,fade=t=out:s={TRAILER - 18}:n=17[v]"
        )
    with TemporaryDirectory() as temp:
        if not opening:
            sparkle = Path(temp) / "glint.rgba"
            glint(project / "cut/title.png", sparkle)
            sources += [
                "-itsoffset",
                str(length - 2),
                "-f",
                "rawvideo",
                "-pix_fmt",
                "rgba",
                "-s",
                "320x256",
                "-framerate",
                "30",
                "-i",
                sparkle,
            ]
        ffmpeg(
            "-filter_complex_threads",
            "3",
            *sources,
            "-filter_complex",
            ";".join(filters),
            "-map",
            "[v]",
            "-map",
            "1:a",
            "-t",
            str(length),
            "-pix_fmt",
            "yuv420p",
            *H264,
            *COLOR,
            "-crf",
            "16",
            "-preset",
            "fast",
            "-level:v",
            "4.1",
            "-threads",
            "5",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            *(["-af", "afade=t=out:st=21.2:d=0.8"] if opening else []),
            "-metadata",
            "title=Starship Alexandria — Keep That Light On",
            "-metadata",
            "artist=Seth Wilson",
            dest,
        )


def application(trailer, subtitles, dest):
    """Make the in-game opening from the December 15 accessible edition."""
    for path, expected in (
        (trailer, "0372a71fd98c161b7978398ca56ed95e974eea8a047e16c8325ed35f88be37a8"),
        (subtitles, "cd6aeb2155cf37ff8ea42d5de5bff76b6ae3794f4731d1f38fed19703371c022"),
    ):
        with path.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
                raise ValueError(f"Expected the December 15 accessible edition of {path.name}")

    # The final description ends at 23.840. Martha's first line is at 24.367.
    cues = []
    for block in subtitles.read_text().strip().split("\n\n")[:10]:
        _, timing, text = block.split("\n", 2)
        cues.append(timing.replace(",", ".") + "\n" + text)
    (dest / "opening.vtt").write_text("WEBVTT\n\n" + "\n\n".join(cues) + "\n")

    # Only the bottom 200 rows of the social file carry open captions.
    # Hold the last close-up before the next shot at frame 667. The score
    # fades separately so Daniel finishes the word “library” at full level.
    common = [
        "-i", trailer, "-map", "0:v:0", "-map_metadata", "-1", "-map_chapters", "-1",
        "-t", str(GAME_FRAMES / 30),
        "-vf", "trim=end_frame=667,crop=1920:1080:0:0,scale=1280:720:flags=lanczos,setsar=1,"
               f"tpad=stop_mode=clone:stop={GAME_FRAMES - 667},fade=t=out:s=705:n=20",
        *COLOR, "-threads", "4",
    ]
    audio = ["-map", "0:a:0", "-af", "afade=t=out:st=23.86:d=0.34:curve=hsin"]
    ffmpeg(
        *common, *audio, *H264, "-level:v", "3.1", "-crf", "25", "-preset", "slow",
        "-c:a", "aac", "-b:a", "128k", dest / "opening.mp4",
    )
    vp9 = [
        *common, "-c:v", "libvpx-vp9", "-b:v", "1550k", "-row-mt", "1",
        "-passlogfile", dest / "vp9",
    ]
    ffmpeg(*vp9, "-cpu-used", "4", "-pass", "1", "-an", "-f", "null", "-")
    ffmpeg(
        *vp9, "-cpu-used", "1", "-pass", "2", *audio, "-c:a", "libopus", "-b:a", "112k",
        dest / "opening.webm",
    )
    for name in ("opening.mp4", "opening.webm"):
        path = dest / name
        verify(path, GAME_FRAMES)
        video, sound = info(path)["streams"]
        if (video["width"], video["height"], sound["channels"]) != (1280, 720, 2):
            raise ValueError(f"Expected 720p and stereo in {path}")


def optional_captions(path):
    """Keep captions selectable without covering the visible radio lines twice."""
    # FFmpeg enables the only track of each type in MP4, even with
    # -disposition:s 0. Clear just the subtitle track's tkhd enabled bit.
    track = next(s for s in info(path)["streams"] if s["codec_type"] == "subtitle")
    if not track["disposition"]["default"]:
        return
    with path.open("r+b") as file:

        def atoms(start, end, kind):
            while start + 8 <= end:
                file.seek(start)
                size = int.from_bytes(file.read(4), "big")
                if not 8 <= size <= end - start:
                    raise ValueError("Unexpected MP4 atom size")
                if file.read(4) == kind:
                    yield start + 8, start + size
                start += size

        movie = next(atoms(0, path.stat().st_size, b"moov"))
        for section in atoms(*movie, b"trak"):
            start, end = next(atoms(*section, b"tkhd"))
            file.seek(start)
            version, _, _, flags = file.read(4)
            if version not in (0, 1) or end - start < 24:
                raise ValueError("Unexpected MP4 track header")
            file.seek(start + (20 if version else 12))
            if int.from_bytes(file.read(4), "big") == int(track["id"], 0):
                file.seek(start + 3)
                file.write(bytes([flags & ~1]))
                return
    raise ValueError("English caption track missing")


def verify(path, length, subtitles=None):
    data = info(path)
    streams = {s["codec_type"]: s for s in data["streams"]}
    if streams["video"]["avg_frame_rate"] != "30/1" or streams["audio"]["sample_rate"] != "48000":
        raise ValueError(f"Unexpected stream properties in {path}")
    if abs(float(data["format"]["duration"]) - length / 30) > 1 / 30:
        raise ValueError(f"Unexpected duration for {path}")
    frames = streams["video"].get("nb_frames")
    if frames is None:  # WebM does not store a frame count.
        frames = subprocess.check_output([
            "ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0",
            "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", path,
        ])
    if int(frames) != length:
        raise ValueError(f"Unexpected frame count for {path}")
    if subtitles:
        track = streams["subtitle"]
        if (
            track["codec_name"] != "mov_text"
            or track["tags"]["language"] != "eng"
            or track["disposition"]["default"]
        ):
            raise ValueError(f"Missing optional English captions in {path}")
        cues = ffmpeg("-i", path, "-map", "0:s:0", "-f", "srt", "-", stdout=subprocess.PIPE).stdout
        if cues.decode().strip() != subtitles.read_text().strip():
            raise ValueError(f"Captions changed in {path}")
    ffmpeg("-xerror", "-i", path, "-f", "null", "-")
    print(f"{path.name}  {length} frames  {path.stat().st_size / 1e6:.2f} MB", flush=True)


def edit():
    ap = argparse.ArgumentParser(description=__doc__)
    source = ap.add_mutually_exclusive_group(required=True)
    source.add_argument("--project", type=Path, help="Original standalone project")
    source.add_argument("--accessible-trailer", nargs=2, type=Path, metavar=("MP4", "SRT"),
                        help="December 15 described trailer and timed captions for the game")
    ap.add_argument("--work", type=Path, default=ROOT / ".asset-cache/nocturne/film/work")
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--install", action="store_true")
    cuts = ap.add_mutually_exclusive_group()
    cuts.add_argument("--opening-only", action="store_true")
    cuts.add_argument("--trailer-only", action="store_true")
    args = ap.parse_args()
    if args.accessible_trailer and (args.preview or args.opening_only or args.trailer_only):
        ap.error("The accessible trailer produces only the finished game opening")
    if args.install and not args.accessible_trailer:
        ap.error("Install the game opening from --accessible-trailer MP4 SRT")
    work, project = args.work, args.project
    dest = work / ("proxy" if args.preview else "release")
    dest.mkdir(parents=True, exist_ok=True)
    if args.accessible_trailer:
        application(*args.accessible_trailer, dest)
        if args.install:
            for name in ("opening.mp4", "opening.webm", "opening.vtt"):
                shutil.copyfile(dest / name, APP / name)
        return
    base = dest / "picture.mp4"
    audio = dest / "soundtrack.wav"
    if args.preview:
        mix_sound(project, work, audio, args.opening_only)
        picture(work, base, STANDALONE if args.opening_only else TRAILER, True)
        master(project, base, audio, dest / "rehearsal.mp4", args.opening_only)
        return
    if not args.trailer_only:
        # Keep codec lookahead identical when the opening is delivered separately.
        intro = dest / "opening-picture.mp4"
        call = dest / "opening-soundtrack.wav"
        mix_sound(project, work, call, True)
        picture(work, intro, STANDALONE, False)
        opening = dest / "Alexandria-Opening.mp4"
        master(project, intro, call, opening, True)
        verify(opening, STANDALONE)
    captions(dest, args.opening_only, args.trailer_only)
    if args.opening_only:
        return
    mix_sound(project, work, audio, False)
    picture(work, base, TRAILER, False)
    trailer = dest / "Alexandria-Trailer.mp4"
    share = dest / "Alexandria-Share.mp4"
    subtitles = share.with_suffix(".srt")
    master(project, base, audio, trailer, False)
    ffmpeg(
        "-i",
        trailer,
        "-i",
        subtitles,
        *TRACKS,
        "-vf",
        "scale=1280:720:flags=lanczos",
        *H264,
        *COLOR,
        "-threads",
        "4",
        "-crf",
        "21",
        "-level:v",
        "3.1",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        share,
    )
    optional_captions(share)
    verify(share, TRAILER, subtitles)
    # Add the optional text track without re-encoding the finished HD master.
    with TemporaryDirectory(dir=dest) as temp:
        output = Path(temp) / trailer.name
        hd_subtitles = trailer.with_suffix(".srt")
        ffmpeg(
            "-i",
            trailer,
            "-i",
            hd_subtitles,
            *TRACKS,
            "-c:v",
            "copy",
            "-c:a",
            "copy",
            "-movflags",
            "+faststart",
            output,
        )
        optional_captions(output)
        verify(output, TRAILER, hd_subtitles)
        output.replace(trailer)
    shutil.copyfile(Path(__file__).with_name("Transcript.md"), dest / "Alexandria-Transcript.md")
    with (dest / "SHA256SUMS").open("w") as file:
        for path in sorted(dest.glob("Alexandria-*")):
            if path.suffix == ".zip":
                continue
            print(hashlib.sha256(path.read_bytes()).hexdigest(), path.name, sep="  ", file=file)


if __name__ == "__main__":
    edit()
