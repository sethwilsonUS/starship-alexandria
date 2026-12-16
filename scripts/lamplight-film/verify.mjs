// Offline validation for the files actually requested by the launch panel.
// uhd/web.py also decodes each finished export and checks duration and cadence.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root));
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const film = 'public/lamplight/film/';
const manifest = new URL(film + 'manifest.json', root);
const frames = 726;
function millis(stamp) {
  assert.match(stamp, /^00:[0-5]\d:[0-5]\d\.\d\d\d$/);
  return Number(stamp.slice(3, 5)) * 60_000 + Math.round(Number(stamp.slice(6)) * 1000);
}
function captions(name, count, duration) {
  const [header, ...blocks] = read(film + name).toString().trim().replaceAll('\r\n', '\n').split('\n\n');
  assert.equal(header, 'WEBVTT');
  assert.equal(blocks.length, count);
  let end = 0;
  const cues = blocks.map((block) => {
    const [timing, ...lines] = block.split('\n');
    const [start, stop] = timing.split(' --> ').map(millis);
    const text = lines.join(' ').trim();
    assert(start >= end && stop > start && text, 'Invalid caption at ' + timing);
    end = stop;
    return { start, stop, text };
  });
  assert.equal(end, duration);
  return cues;
}
const cues = captions('opening.vtt', 10, 23840);
const full = captions('trailer.vtt', 50, 124000);
assert.deepEqual(full.slice(0, cues.length), cues, 'The two cuts must open with the same call');
const trailerText = JSON.parse(read('src/content/trailerTranscript.json'));
assert.equal(trailerText.join(' '), full.map(cue => cue.text).join(' ').replaceAll('[AD]', '[Audio description]'));
const descriptions = [];
const lines = cues.map(({ start, stop, text }) => {
  const words = text.replace(/\[[^\]]*\]/g, '').trim();
  if (text.includes('[AD]')) {
    descriptions.push({ start, stop, words });
    return '';
  }
  return words;
});
const { prologue } = parse(read('public/content/gameloop.yaml').toString());
// The launch bundle must retain the entire spoken opening even when the
// catalog and timed captions are both unavailable.
const { visuals, descent, arrival, ...dialogue } = JSON.parse(read('src/content/openingTranscript.json'));
assert.deepEqual(dialogue, prologue);
assert(visuals.trim(), 'Missing visual description');
assert.deepEqual(descriptions, [
  { start: 17133, stop: 19230, words: descent },
  { start: 20550, stop: 23840, words: arrival },
]);
const transcript = read('scripts/lamplight-film/Transcript.md').toString();
for (const { words } of descriptions) {
  assert(words && transcript.includes(`**Audio description** “${words}”`), 'Audio description differs');
}
const call = [prologue.narrator, prologue.readingRoom, prologue.alexandria].join(' ');
assert.equal(lines.filter(Boolean).join(' '), call.replace(/[“”]/g, ''), 'Opening call and captions differ');

function asset(file) {
  const raw = read(film + file);
  const bytes = file.endsWith('.vtt') ? Buffer.from(raw.toString().replaceAll('\r\n', '\n')) : raw;
  if (file.endsWith('.mp4')) {
    assert.equal(bytes.toString('ascii', 4, 8), 'ftyp');
    assert(
      bytes.indexOf('moov') > 0 && bytes.indexOf('moov') < bytes.indexOf('mdat'),
      'MP4 needs fast start',
    );
    assert(bytes.includes('avc1') && bytes.includes('mp4a'), 'Missing H.264 or AAC');
  } else if (file.endsWith('.webm')) {
    assert.equal(bytes.readUInt32BE(0), 0x1a45dfa3);
    assert(bytes.includes('V_VP9') && bytes.includes('A_OPUS'), 'Missing VP9 or Opus');
  }
  return { file, bytes: bytes.length, sha256: digest(bytes) };
}
const sources = [
  'src/content/openingTranscript.json',
  'scripts/lamplight-film/Transcript.md',
  'scripts/lamplight-film/reel.py',
  'scripts/lamplight-film/nocturne.py',
  'scripts/lamplight-film/stage.sh',
  'scripts/lamplight-film/transfer.mm',
  'scripts/lamplight-film/capture.mjs',
  'scripts/lamplight-film/hope.mjs',
  'scripts/lamplight-film/edit.py',
  'scripts/lamplight-film/interlude.py',
  'scripts/lamplight-film/radio.py',
  'scripts/lamplight-film/uhd/archive.mjs',
  'scripts/lamplight-film/uhd/blender.py',
  'scripts/lamplight-film/uhd/camera.mjs',
  'scripts/lamplight-film/uhd/cast.mjs',
  'scripts/lamplight-film/uhd/chest.mjs',
  'scripts/lamplight-film/uhd/haven.mjs',
  'scripts/lamplight-film/uhd/library.mjs',
  'scripts/lamplight-film/uhd/master.py',
  'scripts/lamplight-film/uhd/reader.mjs',
  'scripts/lamplight-film/uhd/recovery.mjs',
  'scripts/lamplight-film/uhd/web.py',
  'scripts/lamplight-film/uhd/welcome.mjs',
  'scripts/lamplight-orbit/ship.h',
  'scripts/lamplight-orbit/cinema.mm',
  'scripts/lamplight-orbit/vault.metal',
].map((file) => ({ file, sha256: digest(read(file).toString().replaceAll('\r\n', '\n')) }));
const record = {
  title: 'Keep That Light On',
  recipe: 'scripts/lamplight-film/README.md',
  voices: 'ElevenLabs synthetic voices · George, Laura, Chris and Daniel',
  durationSeconds: frames / 30,
  frames,
  sources,
  assets: ['opening.vtt', 'opening.mp4', 'opening.webm'].map(asset),
  trailer: {
    durationSeconds: 124,
    frames: 3720,
    assets: ['trailer.vtt', 'trailer.mp4', 'trailer.webm', 'trailer-1080.webm'].map(asset),
  },
};
if (process.argv.includes('--write')) writeFileSync(manifest, JSON.stringify(record, null, 2) + '\n');
else assert.deepEqual(record, JSON.parse(readFileSync(manifest)));
console.log('Opening and full trailer verified in H.264 and VP9 with', cues.length, 'and', full.length, 'English caption cues.');
