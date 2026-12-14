// Offline validation for the files actually requested by the launch panel.
// edit.py also decodes each finished export and checks duration and cadence.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root));
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const film = 'public/lamplight/film/';
const manifest = new URL(film + 'manifest.json', root);
const captions = read(film + 'opening.vtt')
  .toString()
  .replaceAll('\r\n', '\n');
const [header, ...cues] = captions.trim().split('\n\n');
assert.equal(header, 'WEBVTT');
let end = 0;
function millis(stamp) {
  assert.match(stamp, /^00:00:\d\d\.\d\d\d$/);
  return Math.round(Number(stamp.slice(6)) * 1000);
}
const lines = cues.map((cue) => {
  const [timing, ...text] = cue.split('\n');
  const [start, stop] = timing.split(' --> ').map(millis);
  assert(start >= end && stop > start && text.length > 0, 'Invalid caption at ' + timing);
  end = stop;
  return text
    .join(' ')
    .replace(/\[[^\]]*\]/g, '')
    .trim();
});
assert.equal(end, 22000);
const { prologue } = parse(read('public/content/gameloop.yaml').toString());
// A tiny copy ships in the launch bundle so even a simultaneous failure
// of the archive and caption requests leaves the radio call available.
assert.deepEqual(JSON.parse(read('src/content/openingTranscript.json')), prologue);
const call = [prologue.narrator, prologue.readingRoom, prologue.alexandria].join(' ');
assert.equal(lines.filter(Boolean).join(' '), call.replace(/[“”]/g, ''), 'Opening call and captions differ');

const assets = ['opening.vtt', 'opening.mp4', 'opening.webm'].map((file) => {
  const bytes = file.endsWith('.vtt') ? Buffer.from(captions) : read(film + file);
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
});
const sources = [
  'scripts/lamplight-film/reel.py',
  'scripts/lamplight-film/nocturne.py',
  'scripts/lamplight-film/stage.sh',
  'scripts/lamplight-film/transfer.mm',
  'scripts/lamplight-film/capture.mjs',
  'scripts/lamplight-film/hope.mjs',
  'scripts/lamplight-film/edit.py',
  'scripts/lamplight-film/interlude.py',
  'scripts/lamplight-film/radio.py',
  'scripts/lamplight-orbit/ship.h',
  'scripts/lamplight-orbit/cinema.mm',
  'scripts/lamplight-orbit/vault.metal',
].map((file) => ({ file, sha256: digest(read(file).toString().replaceAll('\r\n', '\n')) }));
const record = {
  title: 'Keep That Light On',
  recipe: 'scripts/lamplight-film/README.md',
  voices: 'ElevenLabs synthetic voices · George, Laura and Chris',
  durationSeconds: 22,
  frames: 660,
  sources,
  assets,
};
if (process.argv.includes('--write')) writeFileSync(manifest, JSON.stringify(record, null, 2) + '\n');
else assert.deepEqual(record, JSON.parse(readFileSync(manifest)));
console.log('Opening film verified in H.264 and VP9 with', cues.length, 'English caption cues.');
