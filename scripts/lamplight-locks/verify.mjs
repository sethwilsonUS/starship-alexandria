// Verify exactly the two local pairs requested by the running game. Offline, no audio driver.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { ASSET_KEYS, AUDIO_ASSETS } from '../../src/game/assets/assetManifest.ts';

const root = new URL('../../', import.meta.url);
const dir = 'public/lamplight/locks/';
const output = new URL(dir + 'manifest.json', root);
const read = (name) => readFileSync(new URL(name, root));
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const source = 'scripts/lamplight-locks/foley.py';
const manifest = {
  origin: 'Original synthesized vault Foley for Starship Alexandria',
  license: 'MIT (see LICENSE at the project root)',
  source,
  sourceSha256: sha(read(source).toString().replaceAll('\r\n', '\n')),
  recipe: 'python3 ' + source,
  reference: 'NumPy 2.5.5 and FFmpeg 9.0.2, libvorbis and libmp3lame, mono at 48000 Hz',
  clips: [],
};
const keys = { open: ASSET_KEYS.audio.cues.vaultOpen, locked: ASSET_KEYS.audio.cues.vaultLocked };
for (const [result, key] of Object.entries(keys)) {
  const clips = AUDIO_ASSETS.filter((asset) => asset.key === key);
  assert.equal(clips.length, 1, key);
  const files = ['ogg', 'mp3'].map((ext) => result + '.' + ext);
  assert.deepEqual(clips[0].paths, files.map((file) => '/lamplight/locks/' + file));
  for (const file of files) {
    const data = read(dir + file);
    assert(data.length > 4096 && data.length < 65536, file);
    if (file.endsWith('.ogg')) {
      assert.equal(data.toString('ascii', 0, 4), 'OggS');
      assert(data.subarray(0, 100).includes('vorbis'));
    } else {
      assert(data.toString('ascii', 0, 3) === 'ID3' || (data[0] === 255 && (data[1] & 224) === 224));
    }
    manifest.clips.push({ key, file, bytes: data.length, sha256: sha(data) });
  }
}
assert.equal(new Set(manifest.clips.map((item) => item.sha256)).size, 4);
if (process.argv.includes('--write')) writeFileSync(output, JSON.stringify(manifest, null, 2) + '\n');
assert.deepEqual(manifest, JSON.parse(readFileSync(output)));
console.log('Vault Foley verified for locked and opening states in Vorbis and MP3.');
