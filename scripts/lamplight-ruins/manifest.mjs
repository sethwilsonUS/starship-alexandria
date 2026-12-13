import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

import sharp from 'sharp';

const root = new URL('../../', import.meta.url);
const directory = 'public/lamplight/ruins/';
const manifest = new URL(directory + 'manifest.json', root);
const read = (file) => readFileSync(new URL(file, root));
const hash = (file) => ({ file, sha256: createHash('sha256').update(read(file)).digest('hex') });
const keys = new Set();

function atlas(name, metadata, expectedHeight) {
  const file = directory + metadata + '.json';
  const frames = JSON.parse(read(file));
  for (const [key, { left, top, w, h, ox, oy }] of Object.entries(frames)) {
    assert(!keys.has(key), 'Duplicate frame ' + key);
    keys.add(key);
    assert([left, top, w, h, ox, oy].every(Number.isInteger));
    assert(w > 0 && h > 0 && left >= 0 && top >= 0 && left + w <= 2048 && top + h <= expectedHeight);
  }
  const images = [name + '.png', name + '-normal.png'].map((image) => {
    const path = directory + image;
    const png = read(path);
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.deepEqual([width, height], [2048, expectedHeight]);
    return { ...hash(path), width, height };
  });
  return [...images, { ...hash(file), frames: Object.keys(frames).length }];
}

// The new atlas has no tileable floor crops. Its two-pixel gutters should be
// clear on every side. A missing rib or the tip of a broken spar is easy to
// overlook in a 53-piece contact sheet.
const aftermath = atlas('aftermath', 'aftermath', 960);
const pieces = JSON.parse(read(directory + 'aftermath.json'));
for (const { file } of aftermath.slice(0, 2)) {
  const alpha = await sharp(read(file)).extractChannel('alpha').raw().toBuffer();
  for (const [name, { left, top, w, h }] of Object.entries(pieces)) {
    const clear = (x, y) =>
      assert(alpha[(top + y) * 2048 + left + x] < 32, 'Clipped ' + name + ' in ' + file);
    for (let x = 0; x < w; x++) {
      clear(x, 0);
      clear(x, h - 1);
    }
    for (let y = 1; y < h - 1; y++) {
      clear(0, y);
      clear(w - 1, y);
    }
  }
}
const image = directory + 'orangery.webp';
const { width, height, hasAlpha } = await sharp(read(image)).metadata();
assert.deepEqual([width, height, hasAlpha], [672, 378, true]);
const sources = [
  'bake.py',
  'journeys.py',
  'aftermath.py',
  'conservatory.py',
  'orangery.py',
  'pack.mjs',
].map((name) => 'scripts/lamplight-ruins/' + name);
const record = {
  copyright: 'Copyright (c) 2025-2026 Seth Wilson',
  license: 'MIT (see LICENSE in the repository root)',
  origin: 'Original procedural models adapted from the Starship Alexandria Scriptorium bake-off',
  renderer:
    'Blender 5.3.0 Cycles, 32 samples for base materials, 128 for aftermath at 2x, 256 for the orangery at 10x and 8 for raw world normals',
  recipe:
    'Follow scripts/lamplight-ruins/README.md to render the base and Colab layers and pack the masters',
  sources: sources.map(hash),
  assets: [
    ...atlas('archive', 'frames', 1600),
    ...atlas('journeys', 'journeys', 1408),
    ...aftermath,
    { ...hash(image), width, height },
  ],
};
if (process.argv.includes('--write')) writeFileSync(manifest, JSON.stringify(record, null, 2) + '\n');
else assert.deepEqual(record, JSON.parse(readFileSync(manifest)));
console.log('Verified', keys.size, 'ruins frames and source hashes.');
