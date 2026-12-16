"""Refresh the five in-game pictures from the full-frame, described UHD edit.

Run from the checkout root. Only the reviewed game files supply the soundtrack,
including the separate opening fade. All new files stay under .scratch/web.
"""
import argparse
import json
import math
from pathlib import Path
import subprocess as sp
import tempfile

MASTER = Path('artifacts/4k/Starship-Alexandria-Described-4K.mp4')
GAME = Path('public/lamplight/film')
OUT = Path('.scratch/web')
FF = ['ffmpeg', '-nostdin', '-hide_banner', '-loglevel', 'error', '-xerror', '-y']
FILES = ['opening.mp4', 'opening.webm', 'trailer.mp4', 'trailer.webm', 'trailer-1080.webm']


def probe(path, *options):
    return sp.check_output(['ffprobe', '-v', 'error', *options, path])


def info(path):
    return json.loads(probe(path, '-show_streams', '-show_format', '-of', 'json'))


def check_source():
    picture, mix, *_ = info(MASTER)['streams']
    if (picture['width'], picture['height'], picture['nb_frames'], picture['avg_frame_rate'],
        mix['disposition']['descriptions']) != (3840, 2160, '3720', '30/1', 1):
        raise ValueError('Expected the full-frame 124-second described cut')
    if MASTER.with_suffix('.vtt').read_text().strip() != (GAME / 'trailer.vtt').read_text().strip():
        raise ValueError('Check the game captions against the master before replacing the picture')


def audio_packets(path):
    # Include presentation time, codec delay and end padding alongside every audio payload.
    return probe(path, '-select_streams', 'a:0', '-show_packets', '-show_data_hash', 'sha256',
                 '-show_entries', 'packet=pts_time,duration_time,data_hash', '-of', 'compact')


def check(path, original, width, height, frames):
    data = info(path)
    video, audio = data['streams']
    codecs = ('h264', 'aac') if original.suffix == '.mp4' else ('vp9', 'opus')
    if (video['codec_name'], audio['codec_name']) != codecs:
        raise ValueError(f'Unexpected codecs in {path}')
    if (video['width'], video['height'], video['avg_frame_rate'], video['pix_fmt'],
        audio['channels'], audio['sample_rate']) != (width, height, '30/1', 'yuv420p', 2, '48000'):
        raise ValueError(f'Unexpected streams in {path}')
    if any(video.get(key) != 'bt709' for key in ('color_space', 'color_transfer', 'color_primaries')):
        raise ValueError(f'Unexpected color space in {path}')
    # WebM uses a millisecond timebase. The final Opus packet can add 8 ms of padding.
    pts = probe(path, '-select_streams', 'v:0', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0')
    times = sorted(map(float, pts.splitlines()))
    if (len(times) != frames or abs(float(data['format']['duration']) - frames / 30) > .01
            or any(abs(t - i / 30) > .001 for i, t in enumerate(times))):
        raise ValueError(f'Unexpected frame cadence or duration in {path}')
    if audio_packets(path) != audio_packets(original):
        raise ValueError(f'The soundtrack or its timing changed in {path}')
    sp.run([*FF, '-threads', '3', '-i', path, '-f', 'null', '-'], check=True)


def framing(opening):
    # Keep the tighter HD landing on small screens. At 2x the 1080p edition
    # still uses one source pixel per output pixel. Each command falls between
    # two frame timestamps to keep the cut stable across video time bases.
    commands = []

    def frame(n, w, h, x, y):
        args = ','.join(f'crop@web {key} {value}' for key, value in zip('whxy', (w, h, x, y)))
        commands.append(f'{(n - .5) / 30:.6f} {args};')

    # Leave Martha entirely outside the right edge until her entrance at 667.
    frame(595, 1920, 1080, 870, 540)
    if not opening:
        # The HD edit moved in on the two speakers and their lower-third text.
        # Leave the map and Haven at full width. Ease out before each transition.
        def closeup(n, amount):
            x, y = round(256 * amount) * 2, round(248 * amount) * 2
            frame(n, 3840 - 2 * x, 2160 - round(288 * amount) * 2, x, y)

        def move(start, stop, inward):
            for n in range(start + 1, stop + 1):
                t = .5 - .5 * math.cos(math.pi * (n - start) / (stop - start))
                closeup(n, t if inward else 1 - t)

        closeup(667, 1)
        move(891, 937, False)
        move(1162, 1196, True)
        move(1320, 1354, False)
    return "sendcmd=c='" + ''.join(commands) + "',crop@web=3840:2160,"


def render(name, work):
    original = GAME / name
    output = work / name
    opening = name.startswith('opening')
    width, height = (1920, 1080) if '1080' in name else (1280, 720)
    scale = framing(opening) + f'scale={width}:{height}:flags=lanczos,setsar=1'
    # Stop before Martha. Leave the landing in view while Daniel finishes speaking.
    if opening:
        scale = f'trim=end_frame=667,{scale},tpad=stop_mode=clone:stop=59,fade=t=out:s=705:n=20'
    source = [*FF, '-filter_threads', '2', '-threads', '3', '-i', MASTER]
    picture = ['-map', '0:v:0', '-map_metadata', '-1', '-map_chapters', '-1', '-vf', scale,
               '-pix_fmt', 'yuv420p', '-threads', '5', '-colorspace', 'bt709',
               '-color_primaries', 'bt709', '-color_trc', 'bt709']
    encode = [*source, '-i', original, *picture, '-map', '1:a:0', '-c:a', 'copy']
    if original.suffix == '.mp4':
        quality = ['-crf', '25'] if opening else [
            '-crf', '23', '-maxrate', '1350k', '-bufsize', '1200k', '-x264-params', 'vbv-init=0.50', '-g', '60']
        sp.run([*encode, '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '3.1',
                '-preset', 'slow', *quality, '-movflags', '+faststart', output], check=True)
    else:
        rate = ['-b:v', '1550k']
        if not opening:
            average, peak, buffer = ('1650k', '2400k', '3000k') if width == 1920 else ('990k', '1500k', '2000k')
            rate = ['-b:v', average, '-maxrate', peak, '-bufsize', buffer, '-g', '60']
        vp9 = ['-c:v', 'libvpx-vp9', '-row-mt', '1', '-tile-columns', '1', '-deadline', 'good',
               *rate, '-passlogfile', work / 'vp9']
        speed = 3 if opening else (5 if width == 1920 else 4)
        sp.run([*source, *picture, *vp9, '-pass', '1', '-cpu-used', '4', '-an', '-f', 'null', '-'], check=True)
        sp.run([*encode, *vp9, '-pass', '2', '-cpu-used', str(speed), '-cluster_time_limit', '1000',
                '-cues_to_front', '1', output], check=True)
    check(output, original, width, height, 726 if opening else 3720)
    print(f'Checked {name} at {output.stat().st_size:,} bytes ({output.stat().st_size - original.stat().st_size:+,})',
          flush=True)
    output.replace(OUT / name)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('files', nargs='*', help='Specific game filenames to refresh, default all five')
    args = parser.parse_args()
    if not set(args.files).issubset(FILES):
        parser.error('Choose from ' + ', '.join(FILES))
    check_source()
    OUT.mkdir(parents=True, exist_ok=True)
    for filename in args.files or FILES:
        print(f'Encoding {filename}', flush=True)
        with tempfile.TemporaryDirectory(dir=OUT) as temp:
            render(filename, Path(temp))
