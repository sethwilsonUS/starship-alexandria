"""Conform the UHD pickups to the East Branch audio-described edit, on its original frame clock."""
import argparse
import math
import json
from pathlib import Path
import shutil
import subprocess as sp
import sys
import tempfile
import time

import numpy as np

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('cut', type=Path, help='Original East Branch edit directory')
parser.add_argument('--standard', action='store_true', help='Use the shorter 108 second stereo edit')
parser.add_argument('--wait', action='store_true', help='Start the edit while Blender finishes later shots')
parser.add_argument('--proof', action='store_true', help='Small rehearsal using HD proxies for unfinished shots')
args = parser.parse_args()
cut = args.cut.resolve()
# Keep the editing archive read-only. Import its shot list, grades, and exact dissolve cues.
sys.dont_write_bytecode = True
sys.path.insert(0, str(cut))
import described_picture

edit = described_picture.e
if not args.standard:
    described_picture.timeline()
seconds = 108 if args.standard else 124
assert edit.TRAILER == seconds * 30 and edit.TITLE_AT == edit.TRAILER - 123
takes = Path('.scratch/uhd')
out = Path('artifacts/4k') if not args.proof else takes / 'proof'
out.mkdir(parents=True, exist_ok=True)
name = 'Starship-Alexandria-4K' if args.standard else 'Starship-Alexandria-Described-4K'
audio = 'English stereo' if args.standard else 'English audio description'
disposition = 'default' if args.standard else 'default+descriptions'
title = 'Starship Alexandria | Keep That Light On' + ('' if args.standard else ' | Audio description')
release = cut / 'render'
clock = release / ('Alexandria-Haven' if args.standard else 'Alexandria-Haven-Described')
mix = release / ('branch.wav' if args.standard else 'described.wav')
w, h = (640, 360) if args.proof else (3840, 2160)
luma = w * h
size = 3 * luma // 2
ff = ['ffmpeg', '-hide_banner', '-v', 'error', '-nostdin', '-y', '-threads', '2', '-filter_threads', '2']
raw = ['-pix_fmt', 'yuv420p', '-f', 'rawvideo']
# Preserve the Cycles light volumes on the lighthouse, engines and beam,
# along with eight frames of the original matched return transition.
hd = {'plunge', 'signal', 'sound', 'evening', 'home', 'lift'}


def frames(inputs, filters, n):
    cmd = [*ff, *inputs, *filters, '-frames:v', str(n), *raw, '-']
    with sp.Popen(cmd, stdout=sp.PIPE) as decoder:
        for i in range(n):
            buf = decoder.stdout.read(size)
            if len(buf) != size:
                raise EOFError(f'Short read at frame {i} in {inputs}')
            yield buf
        decoder.stdout.close()
        if decoder.wait():
            raise RuntimeError(f'Failed decoding {inputs}')


def read_shot(s):
    count = s.end - s.start - s.head - s.tail
    trim = {'rec': 18, 'lift': 59}.get(s.name, 0)
    # Described shot names already start with ad-. The standard version takes the
    # last 94 frames of the chase and returns the blink and pet to real time.
    take = 'ad-' + s.name if s.name in {'tag', 'run', 'leap', 'printer', 'nuzzle'} else s.name
    path = takes / (take + '.mp4')
    if s.name in hd or (args.proof and not path.exists()):
        path = edit.source(s, cut / 'work', False)
    if args.wait and not path.exists() and s.name in {'watch', 'garden', 'bind'}:
        print('Awaiting', path, flush=True)
        for _ in range(1200):
            time.sleep(2)
            if path.is_file():
                time.sleep(1)
                break
    video = edit.info(path)['streams'][0]
    native = (video['width'], video['height']) == (3840, 2160)
    if s.name == 'fortune' and not args.proof:
        assert (video['width'], video['height']) == (2304, 1296)
    elif not args.proof and s.name not in hd and not native:
        raise ValueError(f'{s.name} requires a 3840 × 2160 original')
    n = count
    if native:
        n = {'leap': 345, 'nuzzle': 235, 'ad-printer': 96}.get(s.name, count)
        if s.name == 'tag':
            trim = 73
    if int(video['nb_frames']) < trim + n or video['avg_frame_rate'] != '30/1':
        raise ValueError(f'{path} needs {n} frames at 30 fps after trim')
    print(f'{s.start:4}  {s.name:14}  {video["width"]} × {video["height"]}', flush=True)
    filters = []
    if s.name in edit.GRADE:
        saturation, lift, roll = edit.GRADE[s.name]
        filters += [f'eq=saturation={saturation}',
                    f"lutyuv=y='val+{lift}*pow(max(0,1-(val-16)/95),2)-{roll}*pow(max(0,(val-174)/61),2)'"]
    if s.name == 'plunge':
        filters.append('fade=t=out:s=31:n=10:c=0x09273f')
    if video['width'] != w:
        filters.append(f'scale={w}:{h}:flags=lanczos')
    if not native and not args.proof:
        filters.append('unsharp=5:5:0.24:3:3:0')
    stream = frames(['-ss', str(trim / 30), '-i', path], ['-vf', ','.join(filters) or 'null'], n)
    if n != count and s.name in {'leap', 'nuzzle'}:
        indices = np.rint(np.linspace(0, n - 1, count))
    elif n != count:
        # Match the cue on the last piano note. The original camera has 96 keys.
        indices = np.rint(np.interp(np.arange(count), [0, 68, 78, 99, 179], [0, 68, 77, 84, 95]))
    else:
        indices = range(n)
    pos = -1
    for i in range(s.end - s.start):
        index = indices[max(0, min(count - 1, i - s.head))]
        while pos < index:
            buf = next(stream)
            pos += 1
        if take == 'ad-printer' and i > count - 12:
            # Graded holds must always start from the unmodified camera frame.
            graded = bytearray(buf)
            y = np.frombuffer(graded, 'u1', count=luma)
            y[:] = np.maximum(16, y.astype('i2') - round(18 * (i - count + 12) / 11))
            yield graded
        else:
            yield buf
    if next(stream, None) is not None:
        raise ValueError(f'Unused frames in {s.name}')


def title_card():
    # The slate and type are newly drawn at UHD. Only the small animated
    # glint over the star comes from the original optical effect.
    with tempfile.TemporaryDirectory(dir=takes) as temp:
        sparkle = Path(temp) / 'glint.rgba'
        edit.glint(cut / 'project/cut/title.png', sparkle)
        inputs = ['-loop', '1', '-framerate', '30', '-i', takes / 'title.png',
                  '-itsoffset', '2.1', '-f', 'rawvideo', '-pix_fmt', 'rgba',
                  '-s', '320x256', '-framerate', '30', '-i', sparkle]
        graph = ('[1:v]scale=640:512:flags=lanczos[glint];'
                 '[0:v][glint]overlay=1600:312:format=rgb:eof_action=pass,'
                 f'scale={w}:{h}:out_color_matrix=bt709:out_range=tv,format=yuv420p,fade=out:105:17')
        yield from frames(inputs, ['-filter_complex_threads', '2', '-filter_complex', graph],
                          edit.TRAILER - edit.TITLE_AT)


def blend(a, b, t, lift=0):
    planes = np.frombuffer(a, 'u1').astype('f4') * (1 - t)
    planes += np.frombuffer(b, 'u1').astype('f4') * t
    planes[:luma] += lift * 4 * t * (1 - t)
    np.clip(planes[:luma], 16, 235, out=planes[:luma])
    return np.rint(planes).astype('u1')


def picture():
    readers = {s: read_shot(s) for s in edit.CUT}
    title = title_card()
    for i in range(edit.TRAILER):
        active = [s for s in readers if s.start <= i < s.end]
        assert 1 <= len(active) <= 2
        first = active[0]
        frame = next(readers[first])
        if len(active) == 2:
            second = active[1]
            p = (i - second.start + 1) / (first.end - second.start + 1)
            if second.name == 'bind':
                p = max(0, (i - second.start - 13) / 3)
            frame = blend(frame, next(readers[second]), .5 - .5 * math.cos(p * math.pi), second.lift)
        if i >= edit.TITLE_AT:
            slate = next(title)
            alpha = (i - edit.TITLE_AT) / edit.TITLE_FADE
            frame = slate if alpha >= 1 else blend(frame, slate, alpha)
        yield frame
        for s in active:
            if i + 1 == s.end:
                assert next(readers[s], None) is None
    assert next(title, None) is None


def transcript(srt, chapters, standard):
    """Use the verified subtitle stream and the chapter clock for this edition."""
    edition = 'Standard edit · 1 minute 48 seconds' if standard else 'Audio description · 2 minutes 4 seconds'
    blocks = srt.strip().split('\n\n')
    if len(blocks) != (40 if standard else 50) or ('[AD]' in srt) == standard:
        raise ValueError(f'Unexpected caption track for {edition}')
    sections = []
    for chapter in chapters:
        minute, second = divmod(round(float(chapter['start_time'])), 60)
        sections.append([f"## {minute}:{second:02d} · {chapter['tags']['title']}"])
    for block in blocks:
        _, interval, *lines = block.splitlines()
        hours, minutes, seconds = interval.split(' --> ')[0].replace(',', '.').split(':')
        start = int(hours) * 3600 + int(minutes) * 60 + float(seconds)
        index = next(i for i, chapter in enumerate(chapters) if start < float(chapter['end_time']))
        words = ' '.join(lines).replace('[AD]', '[Audio description]')
        if len(sections[index]) > 1 and not words.startswith('['):
            sections[index][-1] += ' ' + words
        else:
            sections[index].append(words)
    guide = '[Visual descriptions and credits for both edits](Starship-Alexandria-Visual-Guide.md)'
    return '\n\n'.join(['# Starship Alexandria · Keep That Light On', edition, guide,
                        *('\n\n'.join(section) for section in sections if len(section) > 1)]) + '\n'


def master():
    cmd = [*ff, *raw, '-s', f'{w}x{h}', '-r', '30', '-i', 'pipe:0',
           '-i', mix, '-i', clock.with_suffix('.srt'),
           '-f', 'ffmetadata', '-i', clock.with_suffix('.ffmeta'),
           '-map', '0:v', '-map', '1:a', '-map', '2:s', '-map_chapters', '3',
           '-c:v', 'libx264', '-threads', '7', '-profile:v', 'high', '-level:v', '5.1',
           '-vf', 'setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
           '-crf', '16', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', *edit.COLOR,
           '-c:a', 'aac', '-b:a', '320k', '-disposition:a:0', disposition,
           '-metadata:s:a:0', 'language=eng', '-metadata:s:a:0', 'handler_name=' + audio,
           '-c:s', 'mov_text', '-disposition:s:0', '0', '-metadata:s:s:0', 'language=eng',
           '-metadata:s:s:0', 'handler_name=English CC', '-metadata', 'artist=Seth Wilson',
           '-metadata', 'title=' + title,
           '-movflags', '+faststart', out / (name + '.partial.mp4')]
    with sp.Popen(cmd, stdin=sp.PIPE) as encoder:
        for frame in picture():
            encoder.stdin.write(frame)
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError('Encoding failed')
    temp = out / (name + '.partial.mp4')
    edit.optional_captions(temp)
    info = edit.info(temp)
    vid = info['streams'][0]
    assert (vid['width'], vid['height'], vid['nb_frames'], vid['avg_frame_rate']) == (w, h, str(edit.TRAILER), '30/1')
    assert all(vid[key] == 'bt709' for key in ('color_space', 'color_transfer', 'color_primaries'))
    assert info['streams'][2]['disposition']['default'] == 0
    assert abs(float(info['format']['duration']) - seconds) < .01
    audio_stream = info['streams'][1]
    assert audio_stream['sample_rate'] == '48000' and audio_stream['channels'] == 2
    assert abs(float(audio_stream['duration']) - seconds) < .025
    assert bool(audio_stream['disposition']['descriptions']) != args.standard
    encoded = sp.check_output([*ff, '-i', temp, '-map', '0:s', '-f', 'srt', '-']).decode()
    assert encoded.strip() == clock.with_suffix('.srt').read_text().strip()
    chapters = json.loads(sp.check_output(
        ['ffprobe', '-v', 'error', '-show_chapters', '-of', 'json', temp]))['chapters']
    assert len(chapters) == 15 and float(chapters[-1]['end_time']) == seconds
    text = transcript(encoded, chapters, args.standard)
    temp.replace(out / (name + '.mp4'))
    for ext in ('.srt', '.vtt'):
        shutil.copyfile(clock.with_suffix(ext), out / (name + ext))
    shutil.copyfile(release / 'Transcript.md', out / 'Starship-Alexandria-Visual-Guide.md')
    (out / (name + '.md')).write_text(text, encoding='utf-8')


if __name__ == '__main__':
    master()
