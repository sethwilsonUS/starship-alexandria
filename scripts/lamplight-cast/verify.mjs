// Use the game's own runtime selectors and source paths. Requires Node 22.13+
// with --experimental-strip-types, plus the ordinary root npm dependencies.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { parse } from 'yaml';
import { sheet } from './archivist.mjs';
import { survivorIds } from './survivors.mjs';
import {
  ARCHIVIST_KEY,
  SURVIVORS,
  npcFrame,
  npcPortrait,
  npcKey,
  preloadCast,
  archivistFrame,
  lanternOffsets,
} from '../../src/game/lamplight/cast.ts';

const repo = new URL('../../', import.meta.url);
const read = (file) => fs.readFileSync(new URL(file, repo));
const base = 'public/lamplight/cast/';
const catalog = parse(read('public/content/npcs.yaml').toString()).npcs.map(({ id }) => id);
const manifest = JSON.parse(read(base + 'manifest.json').toString());
const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
assert.deepEqual(SURVIVORS, catalog);
assert.deepEqual(survivorIds, catalog);
for (const source of manifest.sources)
  assert.equal(sha256(read(source.file).toString().replaceAll('\r\n', '\n')), source.sha256, source.file);
const assets = new Map();
for (const asset of manifest.assets) {
  const bytes = read(base + asset.file);
  assert.equal(sha256(bytes), asset.sha256, asset.file);
  assert.equal(bytes.toString('ascii', 1, 4), 'PNG');
  assert.equal(bytes.readUInt32BE(16), asset.width);
  assert.equal(bytes.readUInt32BE(20), asset.height);
  assets.set('/lamplight/cast/' + asset.file, asset);
}
assert.equal(assets.size, (1 + catalog.length) * 2);
const queued = new Map();
const scene = {
  textures: { exists: (key) => queued.has(key) },
  load: {
    spritesheet: (key, url, frame) => {
      assert(!queued.has(key), 'Duplicate texture ' + key);
      assert.deepEqual(frame, { frameWidth: 192, frameHeight: 192 });
      queued.set(key, assets.get(url));
    },
  },
};
preloadCast(scene);
preloadCast(scene);
assert.equal(queued.size, 1 + catalog.length);
for (const id of ['archivist', ...catalog]) {
  const atlas = queued.get(id === 'archivist' ? ARCHIVIST_KEY : npcKey(id));
  assert(atlas, 'Missing ' + id);
  assert.equal(atlas.width, id === 'archivist' ? 3072 : 1152);
  assert.equal(atlas.height, id === 'archivist' ? 1536 : 768);
  assert.equal(atlas.frames, (atlas.width * atlas.height) / (192 * 192));
  const face = assets.get(npcPortrait(id));
  assert.equal(face.width, 480);
  assert.equal(face.height, 480);
  if (id === 'archivist') continue;
  const active = new Set();
  for (let ms = 0; ms < 4000; ms += 10) {
    assert.equal(npcFrame(id, ms, true), 0);
    const frame = npcFrame(id, ms);
    assert(Number.isInteger(frame) && frame >= 0 && frame < 24);
    active.add(frame);
  }
  assert.equal(active.size, 24);
}
assert.deepEqual(sheet('lamplight').offsets, lanternOffsets);
for (const [row, direction] of ['down', 'left', 'right', 'up'].entries()) {
  const baseFrame = row * 16;
  for (let i = 0; i < 32; i++) {
    assert.equal(archivistFrame(direction, null, i * 225), baseFrame + 64 + (i % 16));
    assert.equal(archivistFrame(direction, (i + 0.1) / 6, 0), baseFrame + 1 + (i % 12));
    assert.equal(archivistFrame(direction, (i + 0.1) / 6, 650, true), baseFrame);
    assert.equal(archivistFrame(direction, null, i * 225, true), baseFrame);
  }
}
console.log(
  `Lamplight • ${catalog.length + 1} portraits, ${catalog.length + 1} sheets, 128 hand offsets, 4 walk / idle cycles and ${catalog.length} survivor loops verified.`
);
