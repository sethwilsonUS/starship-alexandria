import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { assertFfmpegVersion, PINNED_FFMPEG_VERSION } from './asset-validation.mjs';
import { model, sha256 } from './survivor-lines.mjs';

function run(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(command + ' failed: ' + result.stderr.slice(-500));
  return result;
}

export function checkEncoder() {
  assertFfmpegVersion(run('ffmpeg', ['-version']).stdout);
}

function duration(file) {
  const seconds = Number(
    run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).stdout,
  );
  if (!Number.isFinite(seconds) || seconds < 0.2) throw new Error('Invalid duration: ' + file);
  return seconds;
}

function meter(input, filters) {
  const log = run('ffmpeg', [
    '-nostdin',
    '-hide_banner',
    '-nostats',
    '-i',
    input,
    '-af',
    filters.concat('ebur128=peak=true:framelog=verbose').join(','),
    '-f',
    'null',
    '-',
  ]).stderr;
  const level = Number(/\bI:\s*(-?[\d.]+) LUFS/.exec(log)?.[1]);
  const peak = Number(/Peak:\s*(-?[\d.]+) dB/.exec(log)?.[1]);
  if (!Number.isFinite(level + peak) || level < -52) throw new Error('Unusable audio: ' + input);
  return { log, level, peak };
}

/** Work from the same high-resolution mix for both codecs. Keep the actor's
 * breaths, internal pauses and dynamics. Leave a little air at either end. */
export function mixVoice(line, file, folder) {
  const [section] = line.lineId.split('.');
  const radio = section === 'prologue';
  const navigation = section === 'nav';
  const story = section === 'story';
  const channels = radio ? '2' : '1';
  const goal = radio ? -17 : -18;
  const filters = [];
  if (!radio) {
    // A one-word direction can be shorter than the 400ms R128 window.
    // Pad the analysis only, then measure the finished join separately.
    const { log } = meter(file, navigation
      ? ['silencedetect=n=-48dB:d=0.06', 'apad=pad_dur=0.4']
      : ['silencedetect=n=-50dB:d=0.11']);
    const gaps = Array.from(log.matchAll(/silence_(?:start|end): ([\d.]+)/g), (m) => Number(m[1]));
    const first = gaps[0] === 0 ? Math.max(0, gaps[1] - (navigation ? 0.045 : 0.085)) : 0;
    const tail = gaps.at(-1);
    const seconds = duration(file);
    const air = navigation ? 0.075 : 0.155;
    const last = tail && seconds - tail < 0.08 ? Math.min(seconds, gaps.at(-2) + air) : seconds;
    if (last - first < 0.14) throw new Error('Check short take: ' + file);
    const fade = story || section === 'book' ? 0.042 : 0.016;
    // Give fast clues room to breathe without changing anyone's pitch.
    // Leave short utterances and all naturally slower deliveries alone.
    const wordCount = line.text.split(/\s+/).length;
    const pace = (wordCount * 60) / (last - first);
    filters.push(
      'atrim=start=' + first + ':end=' + last,
      'asetpts=N/SR/TB',
      'highpass=f=70',
      'afade=t=in:d=0.004',
      'afade=t=out:st=' + Math.max(0, last - first - fade) + ':d=' + fade,
    );
    // A little space for the listener before a control prompt or reader
    // handoff. Directional phrases should instead run together promptly.
    if (story || section === 'book') filters.push('apad=pad_dur=0.18');
    if (navigation) filters.push('apad=whole_dur=0.5');
    if (line.lineId.startsWith('npc.captain.')) {
      // A narrower speaker with a little presence and two short, quiet
      // reflections off the deck glass. Leave the sibilants intelligible.
      filters.push(
        'highpass=f=225',
        'lowpass=f=5200',
        'equalizer=f=1960:t=q:w=1.15:g=2.1',
        'aecho=0.91:0.97:25|49:0.105|0.055',
      );
    }
    if (line.lineId.startsWith('npc.red.')) {
      // Red speaks through a little metal grille. Keep the dry consonants
      // prominent over the short reflections from inside his chassis.
      filters.push(
        'highpass=f=135',
        'lowpass=f=9000',
        'equalizer=f=1100:t=q:w=2:g=1.4',
        'aecho=0.56:0.92:7|13|17:0.205|0.145|0.07',
      );
    }
    if (wordCount >= 8 && pace > 192) filters.push('atempo=' + Math.max(0.84, 192 / pace).toFixed(4));
  }
  const measured = meter(file, filters);
  const mix = (gain) =>
    filters
      .concat(
        'volume=' + gain + 'dB',
        'aresample=96000',
        'alimiter=limit=0.7079:attack=5:release=90:level=false:latency=true',
        'aresample=44100',
      )
      .join(',');
  const formats = [];
  const relative = 'audio/voices/' + section + '/' + line.lineId;
  let durationMs;
  for (const format of ['mp3', 'ogg']) {
    const name = line.lineId + '.' + format;
    const output = join(folder, name);
    const codec =
      format === 'mp3'
        ? ['-c:a', 'libmp3lame', '-b:a', radio ? '160k' : '112k']
        : ['-c:a', 'libvorbis', '-q:a', '4'];
    let gain = goal - measured.level;
    let level, peak;
    // Check the decoded rendition. A breath or a sharp consonant can trip
    // the limiter even when the average input was close to target.
    for (let attempt = 0; attempt < 4; attempt++) {
      run('ffmpeg', [
        '-nostdin',
        '-loglevel',
        'error',
        '-y',
        '-i',
        file,
        '-map',
        '0:a:0',
        '-map_metadata',
        '-1',
        '-af',
        mix(gain),
        '-ac',
        channels,
        ...codec,
        output,
      ]);
      ({ level, peak } = meter(output, []));
      if (Math.abs(level - goal) < 0.8) break;
      gain += goal - level;
    }
    if (peak > -0.5 || Math.abs(level - goal) > 1.5)
      throw new Error(name + ' failed loudness check: ' + level + ' LUFS, ' + peak + ' dBTP');
    const bytes = readFileSync(output);
    if (format === 'mp3') durationMs = Math.round(duration(output) * 1000);
    formats.push({
      format,
      path: '/' + relative + '.' + format,
      bytes: bytes.length,
      sha256: sha256(bytes),
      provenance: {
        encoder: 'ffmpeg',
        encoderVersion: PINNED_FFMPEG_VERSION,
        sourceFormat: extname(file).slice(1),
      },
    });
  }
  const { lineId, voice, textHash, generationHash } = line;
  return { lineId, textHash, generationHash, path: formats[0].path, model, voice, durationMs, formats };
}
