"""Pack a self-contained offline edit and editable Cycles scenes for the filmmaker."""

import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

from edit import CUT, CYCLES


def archive(work, project):
    repo = Path(__file__).resolve().parents[2]
    destination = work / "release/Alexandria-Source.zip"
    destination.parent.mkdir(parents=True, exist_ok=True)
    assets = {
        repo: [
            "ASSET_CREDITS.md",
            "LICENSE",
            "public/lamplight/film/opening.vtt",
            "public/lamplight/plates/dickinson.svg",
            "public/content/gameloop.yaml",
            "public/content/books.yaml",
            "public/content/npcs.yaml",
            "src/content/openingTranscript.json",
            "src/game/audio/recoveryChime.ts",
            "public/audio/voices/npc/npc.yuna.first-meet.0.ogg",
            "public/lamplight/locks/locked.ogg",
            "public/lamplight/locks/open.ogg",
            "scripts/lamplight-locks/foley.py",
            *[
                f"public/game-assets/audio/footsteps/footstep-{surface}-{take}.ogg"
                for surface in ("wood", "grass", "stone", "dirt")
                for take in range(1, 5)
            ],
            *[
                f"public/game-assets/audio/cues/{cue}.ogg"
                for cue in ("book-open", "page-turn-1", "page-turn-2")
            ],
            *[
                "scripts/lamplight-film/" + file
                for file in (
                    "reel.py",
                    "nocturne.py",
                    "stage.sh",
                    "transfer.mm",
                    "capture.mjs",
                    "hope.mjs",
                    "glide.py",
                    "approach.py",
                    "lift.mjs",
                    "review.py",
                    "edit.py",
                    "interlude.py",
                    "radio.py",
                    "verify.mjs",
                    "archive.py",
                    "README.md",
                    "Transcript.md",
                )
            ],
            *[
                "scripts/lamplight-orbit/" + file
                for file in (
                    "ship.h",
                    "cinema.mm",
                    "vault.metal",
                    "LICENSE",
                    "Makefile",
                    "frame.sh",
                    "export.sh",
                    "README.md",
                )
            ],
            *[
                "scripts/lamplight-ruins/" + file
                for file in ("bake.py", "conservatory.py", "orangery.py", "README.md")
            ],
        ],
        project: [
            "pages/Final-mix.wav",
            "pages/Orbit-and-descent.wav",
            "pages/The-call.wav",
            "pages/atmosphere.py",
            "pages/dialogue_mix.py",
            "pages/last_step.py",
            "pages/levels.py",
            "pages/material.py",
            *[f"pages/{take}.mp3" for take in ("colony", "pages", "visitor", "title")],
            "pages/frames.json",
            "score/A-second-page.wav",
            "score/material.py",
            "score/levels.py",
            "score/mix.py",
            "score/score.py",
            "cut/title.png",
            *[f"cut/{n}.png" for n in range(1, 10)],
        ],
        work: [
            "source/orangery.blend",
            "source/wren.png",
            "source/hull.bin.gz",
            "source/skylight.f16.gz",
            "rushes/recovery.wav",
            "rushes/complete.wav",
            *[
                f"rushes/{shot.name}.{ext}"
                for shot in CUT
                if shot.name not in CYCLES
                for ext in ("mp4", "json")
            ],
        ],
    }
    assets[work].extend(f"rushes/home/{i:04d}.jpg" for i in range(144))
    for name, first, last in (("glide", 2123, 2168), ("approach", 2139, 2160)):
        folder = work / name
        timing = json.loads((folder / (name + ".json")).read_text())
        if set(map(int, timing["frames"])) != set(range(first, last + 1)):
            raise ValueError(f"Missing flight frames for {name}")
        if timing["device"]["backend"] != "OPTIX" or not timing["device"]["gpu_active"]:
            raise ValueError(f"Missing GPU timings for {name}")
        manifest = json.loads((folder / "manifest.json").read_text())
        hashes = {item["path"]: item["sha256"] for item in manifest["files"]}
        expected = [f"{name}.blend", f"{name}.json"]
        if name == "glide":
            expected.append("framing.json")
        expected.extend(f"{name}-{frame}.png" for frame in range(first, last + 1))
        for file in expected:
            path = folder / file
            if hashlib.sha256(path.read_bytes()).hexdigest() != hashes.get(file):
                raise ValueError(f"Changed since GPU download: {path}")
            assets[work].append(str(path.relative_to(work)))
        assets[work].append(name + "/manifest.json")
    assets[work].extend(["render-ledger.json", "nocturne-ledger.json"])
    for shot in CUT:
        if shot.name not in CYCLES:
            continue
        name = shot.name
        count = shot.end - shot.start - shot.tail - shot.head
        record = f"{name}/{name}-1-{count}.json"
        run = json.loads((work / record).read_text())
        if set(map(int, run["frames"])) != set(range(1, count + 1)) or not run["device"]["gpu_active"]:
            raise ValueError(f"Missing GPU timings for {name}")
        files = [record, f"{name}/{name}.blend", f"{name}/{name}.mp4"]
        manifest = f"{name}/manifest.json"
        if name in {"watch", "evening", "signal"} and (
            run["device"]["backend"] != "OPTIX" or not (work / manifest).is_file()
        ):
            raise ValueError(f"Missing OptiX receipt for {name}")
        if (work / manifest).exists():
            hashes = {f["path"]: f["sha256"] for f in json.loads((work / manifest).read_text())["files"]}
            for file in files:
                digest = hashes.get(Path(file).name)
                # When the worker has no FFmpeg, the local editor encodes
                # the downloaded PNGs. Check the source sequence instead.
                if not digest and file.endswith(".mp4"):
                    for i in range(1, count + 1):
                        frame = f"{name}-{i:04d}.png"
                        if hashlib.sha256((work / name / frame).read_bytes()).hexdigest() != hashes.get(
                            frame
                        ):
                            raise ValueError(f"Changed since GPU download: {frame}")
                    continue
                if hashlib.sha256((work / file).read_bytes()).hexdigest() != digest:
                    raise ValueError(f"Changed since GPU download: {file}")
            files.append(manifest)
        assets[work].extend(files)
    prefix = {repo: Path(), work: Path("work"), project: Path("project")}
    pending = destination.with_suffix(".tmp")
    with ZipFile(pending, "w") as out:
        for base, names in assets.items():
            for file in names:
                compression = (
                    ZIP_STORED if Path(file).suffix in (".blend", ".gz", ".png", ".mp4") else ZIP_DEFLATED
                )
                out.write(base / file, Path("Keep-That-Light-On") / prefix[base] / file, compression)
        guide = (repo / "scripts/lamplight-film/README.md").read_text()
        out.writestr(
            "Keep-That-Light-On/README.md",
            guide.replace("(Transcript.md)", "(scripts/lamplight-film/Transcript.md)")
            .replace("(../lamplight-ruins/", "(scripts/lamplight-ruins/")
            .replace("(../../ASSET_CREDITS.md)", "(ASSET_CREDITS.md)"),
        )
    with ZipFile(pending) as check:
        bad = check.testzip()
        if bad:
            raise ValueError(f"Failed CRC check for {bad}")
    pending.replace(destination)
    with (destination.parent / "SHA256SUMS").open("w") as sums:
        for path in sorted(destination.parent.glob("Alexandria-*")):
            sha = hashlib.sha256()
            with path.open("rb") as stream:
                for block in iter(lambda: stream.read(1 << 20), b""):
                    sha.update(block)
            print(sha.hexdigest(), path.name, sep="  ", file=sums)
    print(f"{destination}  {destination.stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work", type=Path, default=Path(".asset-cache/nocturne/film/work"))
    parser.add_argument("--project", required=True, type=Path)
    args = parser.parse_args()
    archive(args.work, args.project)
