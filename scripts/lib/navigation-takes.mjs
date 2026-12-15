import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { recordingRequest, shortHash } from './survivor-lines.mjs';

/** A list read in one sitting gives the short cardinals and labels a
 * consistent delivery. A single changed label can still be picked up alone. */
export function navigationTakes(lines, cache) {
  const groups = Map.groupBy(lines, ({ lineId }) => /^nav\.(number|fragment)\./.exec(lineId)?.[1] ?? 'other');
  const takes = [];
  for (const group of groups.values()) {
    for (let i = 0; i < group.length; i += 12) {
      const parts = group.slice(i, i + 12);
      const { voice, voiceId } = parts[0];
      const input = parts.map((part) => part.input).join('\n\n');
      const hash = shortHash(JSON.stringify(recordingRequest(voiceId, input)));
      const lineId = 'session-' + hash;
      takes.push({ lineId, input, voice, voiceId, parts, file: path.join(cache, lineId + '.mp3') });
    }
  }
  return takes;
}

// Alignment marks identify the word. Cut in the actual acoustic gap, never
// through a quiet consonant just because the text alignment ended early.
export function splitNavigationTake({ file, input, parts }, destination) {
  const { alignment } = JSON.parse(readFileSync(file + '.json', 'utf8'));
  if (alignment?.characters.join('') !== input) throw new Error('Check alignment for ' + file);
  const samples = execFileSync('ffmpeg', [
    '-nostdin', '-v', 'error', '-i', file, '-ac', '1', '-ar', '44100', '-c:a', 'pcm_s16le', '-f', 'wav', '-',
  ], { maxBuffer: 32 * 1024 * 1024 });
  const rate = 44100;
  const offset = samples.indexOf('data') + 8;
  if (offset < 44) throw new Error('Invalid WAVE header in ' + file);
  const length = (samples.length - offset) / 2;
  const gaps = [];
  let start = 0;
  for (let i = 0; i <= length; i++) {
    if (i < length && Math.abs(samples.readInt16LE(offset + i * 2)) < 165) continue;
    if (i - start > rate * 0.05) gaps.push({ start: start / rate, end: i / rate });
    start = i + 1;
  }
  // On a few lists the alignment drifts more than a second early. If
  // there's one unambiguous long break per join, use those in order.
  const breaks = gaps.filter((g) => g.end - g.start > 0.45 && g.start > 0.12 && g.end < length / rate - 0.1);
  const regular = breaks.length === parts.length - 1 && parts.every((p) => !/[.?!]\s/.test(p.input));
  const cuts = [0];
  let pos = 0;
  for (const part of parts.slice(0, -1)) {
    pos += [...part.input].length;
    const expected = alignment.character_start_times_seconds[pos - 1] + 0.22;
    pos += 2;
    const score = (g) => Math.max(g.start - expected, expected - g.end, 0)
      + Math.max(0, 0.28 - (g.end - g.start));
    const gap = regular ? breaks[cuts.length - 1] : gaps.filter((g) => g.start > cuts.at(-1) + 0.12 && g.end < length / rate - 0.1)
      .sort((a, b) => score(a) - score(b))[0];
    if (!gap || score(gap) > (regular ? 1.7 : 0.45)) throw new Error('Check the cut after ' + part.lineId + ' in ' + file);
    cuts.push((gap.start + gap.end) / 2);
  }
  cuts.push(length / rate);
  for (const [i, part] of parts.entries()) {
    const output = destination(part);
    if (existsSync(output)) continue;
    const from = offset + Math.round(cuts[i] * rate) * 2;
    const to = offset + Math.round(cuts[i + 1] * rate) * 2;
    const wave = Buffer.concat([samples.subarray(0, offset), samples.subarray(from, to)]);
    wave.writeUInt32LE(wave.length - 8, 4);
    wave.writeUInt32LE(to - from, offset - 4);
    writeFileSync(output, wave, { flag: 'wx' });
    writeFileSync(output + '.json', JSON.stringify({
      input: part.input, session: path.basename(file), start: cuts[i], end: cuts[i + 1],
    }));
  }
}
