"""Open captions for the 124-second, audio-described East Branch trailer.

From the checkout root run: python3 scripts/lamplight-film/uhd/accessible.py "$CUT"
Add --proof to rehearse from the earlier HD film, or --check to audit an existing export.
"""

import argparse
import json
from pathlib import Path
import re
import shutil
import subprocess as sp

import numpy as np

qa = Path('.scratch/qa/accessible')
release = Path('artifacts/4k')
master = release / 'Starship-Alexandria-Described-4K.mp4'
dest = release / 'Starship-Alexandria-Accessible-4K.mp4'
# This build has libass. Homebrew's smaller default build can omit that filter.
full = Path('/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg')
ff = [full if full.exists() else 'ffmpeg', '-nostdin', '-v', 'error', '-y',
      '-xerror', '-threads', '3', '-filter_threads', '3']
# Preserve 16:9 exactly with even dimensions for 4:2:0 and an unclipped, separate band.
band = (
    'pad=3840:2160:304:0:color=0x071624,'
    'drawbox=x=0:y=1818:w=3840:h=4:color=0x508184:t=fill,'
    f'ass={qa}/open.ass:fontsdir={qa}/fonts:shaping=complex'
)
layout = ('scale=3232:1818:flags=lanczos,setsar=1,' + band +
          ',setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709')
speakers = {'Narrator', 'Alexandria', 'Martha Penrose', 'Dr. Park', 'June', 'Walter', 'Reader'}


def prepare(cut):
    """Retain the public film's line breaks, exact frame timing, and Atkinson type."""
    fonts = qa / 'fonts'
    fonts.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(cut / 'type/AtkinsonHyperlegible-Bold.woff2', fonts / 'AtkinsonHyperlegible-Bold.woff2')
    text = (cut / 'render/open.ass').read_text()

    def ink(match):
        # ASS colors use BGR. Give sounds their own lavender alongside gold
        # speaker labels and mint descriptions. Retain every explicit tag.
        tag = match.group(1)
        color = 'DFF4AC' if tag == 'AD' else 'A4DFFF' if tag in speakers else 'FED5DE'
        return r'{\1c&H' + color + '&}[' + tag + ']'

    text = re.sub(r'\{\\1c&H[0-9A-F]{6}&\}\[([^\]]+)\]', ink, text)
    (qa / 'open.ass').write_text(text)
    rows = [line.split(',', 9) for line in text.splitlines() if line.startswith('Dialogue:')]
    blocks = (cut / 'render/Alexandria-Haven-Described.vtt').read_text().strip().split('\n\n')[1:]

    def seconds(stamp):
        h, m, s = stamp.split(':')
        return 3600 * int(h) + 60 * int(m) + float(s)

    times = []
    if len(rows) != 50 or len(blocks) != 50:
        raise ValueError('Expected 50 open and 50 switchable cues')
    for row, block in zip(rows, blocks):
        spoken = re.sub(r'\{[^}]*\}', '', row[9]).replace(r'\N', '\n')
        when, words = block.split('\n', 1)
        start, end = map(seconds, when.split(' --> '))
        on, off = seconds(row[1]), seconds(row[2])
        if (spoken != words or len(spoken.splitlines()) > 2 or abs(on - start) > .03
                or off < end - .03 or off > end + .4):
            raise ValueError(f'Check transcript and timing for {when}')
        times.append((round(15 * (on + off)), spoken))
    return times


def probe(path):
    return json.loads(sp.check_output(['ffprobe', '-v', 'error', '-show_streams',
                                       '-show_chapters', '-of', 'json', path]))


def audio(path):
    return sp.check_output([*ff, '-i', path, '-map', '0:a:0', '-c:a', 'copy', '-f', 'streamhash', '-'])


def check_video(path):
    original, export = probe(master), probe(path)
    v, a = export['streams'][:2]
    if (v['width'], v['height'], v['nb_frames'], v['avg_frame_rate'], v['pix_fmt'],
        v['color_space'], v['color_primaries'], v['color_transfer']) != (
            3840, 2160, '3720', '30/1', 'yuv420p', 'bt709', 'bt709', 'bt709'):
        raise ValueError('Unexpected frame clock, color or picture')
    if (a['sample_rate'] != '48000' or a['channels'] != 2 or a['disposition']['default'] != 1
            or not a['disposition']['descriptions'] or abs(float(a['duration']) - 124) > .025
            or audio(master) != audio(path)):
        raise ValueError('The described soundtrack changed')
    # MOV can change the chapter timescale while retaining the times and labels.
    def chapters(info):
        return [(c['start_time'], c['end_time'], c['tags']['title']) for c in info['chapters']]

    if (any(s['codec_type'] == 'subtitle' for s in export['streams'])
            or len(original['chapters']) != 15 or chapters(original) != chapters(export)):
        raise ValueError('Check chapters or duplicate captions')


def measure(path, cues):
    """Read native caption pixels in the middle of every cue and check safe margins."""
    select = "select='" + '+'.join(f'eq(n,{i})' for i, _ in cues) + "'"
    if path:
        inputs = ['-i', path, '-map', '0:v:0']
        graph = select
    else:
        inputs = ['-f', 'lavfi', '-i', 'color=size=3232x1818:r=30:d=124:c=black']
        graph = select + ',' + band
    cmd = [*ff, *inputs, '-vf', graph + ',crop=3840:338:0:1822,extractplanes=y',
           '-fps_mode', 'passthrough', '-f', 'rawvideo', '-']
    results = []
    with sp.Popen(cmd, stdout=sp.PIPE) as proc:
        for frame, words in cues:
            img = np.frombuffer(proc.stdout.read(3840 * 338), 'u1').reshape(338, 3840)
            y, x = np.where(img > 155)
            if x.size < 30000:
                raise ValueError(f'Missing caption at frame {frame}')
            results.append(dict(frame=frame, text=words, left=int(x.min()), right=3839 - int(x.max()),
                                top=int(y.min()), bottom=337 - int(y.max())))
        if proc.stdout.read(1) or proc.wait():
            raise RuntimeError('Caption decoding failed')
    report = qa / ('export.json' if path else 'proof.json')
    report.write_text(json.dumps(results, indent=2, ensure_ascii=False) + '\n')
    minima = {edge: min(r[edge] for r in results) for edge in ('left', 'right', 'top', 'bottom')}
    print('Measured', len(results), 'captions. Minimum clearances (px)', minima, flush=True)
    if min(minima['left'], minima['right']) < 192 or min(minima['top'], minima['bottom']) < 16:
        raise ValueError(f'Insufficient caption space, see {report}')


def proofs(path, cues, preview):
    for index in (1, 21, 29, 45, 49):
        frame, _ = cues[index - 1]
        graph = (f'setpts=PTS-STARTPTS+{frame}/30/TB,' + layout + ',') if preview else ''
        stem = 'proof' if preview else 'export'
        sp.run([*ff, '-ss', str(frame / 30), '-i', path, '-map', '0:v:0', '-frames:v', '1',
                '-vf', graph + 'scale=1280:720:flags=lanczos', '-fps_mode', 'passthrough',
                '-q:v', '2', qa / f'{stem}-{index:02}.jpg'], check=True)


def export(path):
    v = probe(master)['streams'][0]
    if (v['width'], v['height'], v['nb_frames'], v['avg_frame_rate']) != (3840, 2160, '3720', '30/1'):
        raise ValueError('Use the 4K audio-described master')
    sp.run([*ff, '-stats', '-stats_period', '10', '-i', master, '-map', '0:v:0', '-map', '0:a:0',
            '-map_chapters', '0', '-vf', layout, '-c:v', 'libx264', '-threads', '7', '-preset', 'veryfast',
            '-crf', '15', '-profile:v', 'high', '-level:v', '5.1', '-pix_fmt', 'yuv420p',
            '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
            '-c:a', 'copy', '-disposition:a:0', 'default+descriptions', '-metadata:s:a:0', 'language=eng',
            '-metadata', 'title=Starship Alexandria | Keep That Light On | Audio description and open captions',
            '-movflags', '+faststart', path], check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cut', type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--proof', action='store_true')
    mode.add_argument('--check', action='store_true')
    args = parser.parse_args()
    cues = prepare(args.cut)
    if args.proof:
        measure(None, cues)
        proofs(args.cut / 'render/Alexandria-Haven-Described.mp4', cues, True)
    else:
        path = dest if args.check else dest.with_suffix('.partial.mp4')
        if not args.check:
            export(path)
        check_video(path)
        measure(path, cues)
        proofs(path, cues, False)
        if path != dest:
            path.replace(dest)
        print(dest)
