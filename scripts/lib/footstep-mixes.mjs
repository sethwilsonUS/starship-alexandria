import { execFileSync } from 'node:child_process';
import path from 'node:path';

// Each row pairs a heel strike with a secondary sound (scuff, leaves or splash).
// [recording, cut-in ms, speed], [recording, cut-in ms, speed, delay ms, weight].
// Cut the two shallow-water recordings just before contact, not at file start.
const mixes = {
  stone: [
    [['stone-1', 0, 0.98], ['gear-1', 24, 1.09, 34, 0.28]],
    [['stone-2', 3, 1.03], ['gear-2', 0, 0.96, 20, 0.32]],
    [['stone-2', 20, 0.91], ['stone-1', 23, 1.14, 49, 0.46]],
    [['stone-1', 18, 1.07], ['stone-2', 4, 0.86, 31, 0.54]],
  ],
  wood: [
    [['gear-1', 0, 0.98], ['stone-2', 18, 0.84, 12, 0.48]],
    [['gear-2', 0, 1.05], ['stone-1', 2, 0.87, 33, 0.42]],
    [['gear-1', 16, 0.91], ['stone-1', 17, 0.77, 5, 0.65]],
    [['gear-2', 35, 0.87], ['stone-2', 20, 0.9, 25, 0.61]],
  ],
  dirt: [
    [['dirt-1', 49, 0.98], ['gear-1', 0, 0.87, 9, 0.49]],
    [['dirt-1', 78, 1.13], ['dirt-2', 58, 0.89, 30, 0.54]],
    [['dirt-2', 129, 0.97], ['dirt-1', 65, 0.94, 6, 0.84]],
    [['dirt-1', 40, 0.84], ['gear-2', 0, 1.08, 15, 0.52]],
  ],
  grass: [
    [['dirt-2', 24, 1.12], ['sand-2', 47, 0.89, 18, 0.47]],
    [['dirt-2', 59, 0.96], ['gear-1', 1, 0.92, 6, 0.53]],
    [['dirt-2', 141, 1.19], ['sand-1', 15, 0.86, 4, 0.58]],
    [['gear-2', 2, 0.84], ['dirt-2', 35, 1.18, 12, 1.53]],
  ],
  sand: [
    [['sand-1', 14, 1.01], ['sand-2', 53, 0.82, 16, 0.38]],
    [['sand-2', 44, 0.94], ['sand-1', 78, 0.95, 30, 0.47]],
    [['sand-1', 76, 0.84], ['sand-2', 104, 1.13, 4, 0.8]],
    [['sand-2', 137, 1.13], ['sand-1', 14, 0.91, 11, 0.62]],
  ],
  water: [
    [['water-1', 552, 0.76], ['sand-2', 46, 0.87, 12, 0.86]],
    [['water-2', 676, 0.69], ['water-1', 571, 0.83, 17, 1.55], ['sand-1', 15, 0.82, 26, 1.2]],
    [['water-1', 615, 0.67], ['water-2', 674, 0.91, 54, 0.36], ['sand-2', 57, 0.98, 11, 0.78]],
    [['water-1', 550, 0.94], ['water-2', 675, 0.73, 83, 0.43], ['sand-1', 75, 0.7, 2, 0.85]],
  ],
};

const rate = 44100;
const frames = (ms) => Math.round(rate * ms / 1000);
const rms = (samples) => Math.sqrt(samples.reduce((sum, n) => sum + n * n, 0) / samples.length);

function layer(output, source, [, start, speed, delay = 0, weight = 1]) {
  const offset = frames(delay);
  const part = new Float64Array(output.length - offset);
  for (let i = 0; i < part.length; i++) {
    const pos = frames(start) + i * speed;
    const j = Math.floor(pos);
    if (j + 1 >= source.length) break;
    const fade = Math.min(1, i / frames(1), (source.length - pos) / frames(9));
    part[i] = (source[j] + (source[j + 1] - source[j]) * (pos - j)) * fade;
  }
  const level = rms(part.subarray(0, frames(100)));
  if (!level) throw new Error('Silent footstep layer');
  for (let i = 0; i < part.length; i++) output[i + offset] += part[i] * weight / level;
}

function mix(surface, take, layers, sources) {
  const output = new Float64Array(frames(surface === 'water' ? 220 : 164));
  for (const spec of layers) layer(output, sources.get(spec[0]).samples, spec);
  // A short, hollow board resonance under the leather and heel on the ship.
  if (surface === 'wood') {
    const pitch = [155, 142, 164, 149][take];
    for (let i = 0; i < output.length; i++) {
      const t = i / rate;
      const phase = 2 * Math.PI * pitch * t;
      output[i] += (Math.sin(phase) + 0.59 * Math.sin(phase * 2.61) + 0.35 * Math.sin(phase * 4.17))
        * 2.4 * Math.exp(-t * 43) * Math.min(1, t * 480);
    }
  }

  // The next dry step may arrive in 150 ms. Fade the scuff clear of that heel.
  const fade = frames(surface === 'water' ? 120 : 100);
  const shaped = output.map((v, i) => v * Math.min(1, (output.length - i) / fade) ** 2);
  const gain = (surface === 'grass' ? 0.083 : 0.105) / rms(shaped.subarray(0, frames(100)));
  return shaped.map((v) => 0.85 * Math.tanh(v * gain / 0.85));
}

export function bakeFootsteps(publicRoot, ffmpeg, entries) {
  const folder = 'game-assets/audio/footsteps';
  const sources = new Map();
  const records = [];
  // Decode once to mono 16-bit PCM. Preserve its WAV header for the encoder.
  let header;
  for (const entry of entries.filter((file) => file.relativeStem.startsWith('footsteps/'))) {
    const wav = execFileSync(ffmpeg, [
      '-v', 'error', '-i', path.join(publicRoot, folder, entry.name + '.ogg'),
      '-bitexact', '-af', 'highpass=f=72,lowpass=f=6000', '-ar', String(rate), '-ac', '1', '-f', 'wav', '-',
    ]);
    header = wav.subarray(0, wav.indexOf('data') + 8);
    const samples = Float64Array.from({ length: (wav.length - header.length) / 2 },
      (_, i) => wav.readInt16LE(header.length + 2 * i));
    sources.set(entry.name, { samples, id: entry.sourceId });
  }

  for (const [surface, takes] of Object.entries(mixes)) {
    for (const [take, recipe] of takes.entries()) {
      // Anchor bright textures to the softer thump of the same pair of boots.
      const layers = [...recipe];
      if (surface !== 'wood') {
        const weight = surface === 'water' ? 1.28 : 0.88;
        layers.push([`gear-${1 + take % 2}`, 0, 0.76 + 0.04 * take, 0, weight]);
      }
      const name = `footstep-${surface}-${take + 1}`;
      const samples = mix(surface, take, layers, sources);
      const pcm = Buffer.alloc(samples.length * 2);
      samples.forEach((x, i) => pcm.writeInt16LE(Math.round(x * 32767), 2 * i));
      const sourceIds = [...new Set(layers.map(([key]) => sources.get(key).id))];
      if (surface === 'wood') sourceIds.push('project');

      for (const [extension, encoder, mediaType] of [['ogg', 'libvorbis', 'audio/ogg'], ['mp3', 'libmp3lame', 'audio/mpeg']]) {
        const file = `${folder}/${name}.${extension}`;
        execFileSync(ffmpeg, [
          '-v', 'error', '-y', '-f', 'wav', '-i', 'pipe:0', '-map_metadata', '-1',
          '-bitexact', '-c:a', encoder, '-q:a', '4', path.join(publicRoot, file),
        ], { input: Buffer.concat([header, pcm]) });
        records.push({
          path: file, kind: 'audio', mediaType, sourceIds, logicalName: name,
          transformation: `Contact-aligned mix of ${layers.map(([key]) => key).join(' + ')}`
            + (surface === 'wood' ? ' with synthesized board resonance' : '')
            + ' (scripts/lib/footstep-mixes.mjs)',
        });
      }
    }
  }
  return records;
}
