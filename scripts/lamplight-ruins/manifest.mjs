import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

const root = new URL('../../', import.meta.url);
const directory = 'public/lamplight/ruins/';
const manifest = new URL(directory + 'manifest.json', root);
const write = process.argv.includes('--write');
const read = (file) => readFileSync(new URL(file, root));
const hash = (file) => ({ file, sha256: createHash('sha256').update(read(file)).digest('hex') });
const keys = new Set();

function atlas(name, metadata, expectedHeight) {
  const file = directory + metadata + '.json';
  const frames = JSON.parse(read(file));
  for (const [key, { left, top, w, h, ox, oy, density = 1 }] of Object.entries(frames)) {
    assert(!keys.has(key), 'Duplicate frame ' + key);
    keys.add(key);
    assert([left, top, w, h, ox, oy].every(Number.isInteger));
    assert([1, 2, 3].includes(density), key);
    assert(w > 0 && h > 0 && left >= 0 && top >= 0 && left + w * density <= 2048 && top + h * density <= expectedHeight);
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

// The aftermath atlas has no tileable floor crops. Its two-pixel gutters should be
// clear on every side. A missing rib or the tip of a broken spar is easy to
// overlook in a 53-piece contact sheet.
const aftermath = atlas('aftermath', 'aftermath', 848);
const neighborhoods = atlas('neighborhoods', 'neighborhoods', 896);
for (const files of [aftermath, neighborhoods]) {
  const pieces = JSON.parse(read(files[2].file));
  const bounds = Object.entries(pieces).map(([name, { left, top, w, h, density = 1 }]) => ({
    name, left, top, w: w * density, h: h * density,
  }));
  for (const a of bounds) {
    for (const b of bounds) {
      if (a === b) continue;
      assert(a.left + a.w + 8 <= b.left || b.left + b.w + 8 <= a.left ||
        a.top + a.h + 8 <= b.top || b.top + b.h + 8 <= a.top, 'Gutter ' + a.name + '/' + b.name);
    }
  }
  for (const { file } of files.slice(0, 2)) {
    const alpha = await sharp(read(file)).extractChannel('alpha').raw().toBuffer();
    for (const { name, left, top, w, h } of bounds) {
      // A repeating tile deliberately fills the crop all the way out.
      if (name.startsWith('tile')) {
        assert.deepEqual([w, h], [80, 80], name);
        continue;
      }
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
}
// The closely packed reliefs have a true transparent gutter in both passes.
// Test every edge at runtime resolution, after WebP and PNG encoding.
const traces = JSON.parse(read(directory + 'traces.json'));
const additions = [];
for (const [name, w, h] of [
  ['traces.webp', 1664, 480],
  ['traces-normal.png', 1664, 480],
  ['rainpool.webp', 1600, 800],
  ['dapple.webp', 1120, 1120],
  ['quay.webp', 1024, 576],
  ['summit.webp', 1024, 576],
]) {
  const path = directory + name;
  const frame = sharp(read(path));
  const meta = await frame.metadata();
  assert.deepEqual([meta.width, meta.height], [w, h], name);
  additions.push({ ...hash(path), width: w, height: h });
  if (!name.startsWith('traces')) continue;
  assert(meta.hasAlpha, name);
  const alpha = await frame.extractChannel('alpha').raw().toBuffer();
  for (const [key, rect] of Object.entries(traces)) {
    const { left, top, ox, oy } = rect;
    if (name === 'traces.webp') {
      assert(!keys.has(key), 'Duplicate frame ' + key);
      keys.add(key);
    }
    assert([left, top, rect.w, rect.h, ox, oy].every(Number.isInteger));
    assert(
      left >= 0 && top >= 0 && rect.w > 0 && rect.h > 0 && left + rect.w <= w && top + rect.h <= h,
      key,
    );
    const clear = (x, y) =>
      assert(alpha[(top + y) * w + left + x] < 32, 'Clipped ' + key + ' in ' + name);
    for (let x = 0; x < rect.w; x++) {
      clear(x, 0);
      clear(x, rect.h - 1);
    }
    for (let y = 0; y < rect.h; y++) {
      clear(0, y);
      clear(rect.w - 1, y);
    }
  }
}
additions.push({ ...hash(directory + 'traces.json'), frames: Object.keys(traces).length });

// Keep the PNGs as the source of truth. Normal maps encode directions in
// RGB, and even the colors under transparent pixels must survive packing.
const startup = [];
for (const name of [
  'archive', 'archive-normal', 'aftermath', 'aftermath-normal',
  'neighborhoods', 'neighborhoods-normal', 'traces-normal',
]) {
  const source = directory + name + '.png';
  const file = directory + name + '.webp';
  const png = read(source);
  const webp = write
    ? execFileSync('cwebp', [
        '-quiet', '-lossless', '-exact', '-m', '6', fileURLToPath(new URL(source, root)), '-o', '-',
      ], { maxBuffer: 16 * 1024 * 1024 })
    : read(file);
  assert.equal(webp.toString('ascii', 8, 16), 'WEBPVP8L', file + ' must use lossless WebP');
  assert(webp.length < png.length, file + ' must be smaller than ' + source);
  const decode = (bytes) => sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const original = await decode(png);
  const packed = await decode(webp);
  const { width, height } = original.info;
  assert.deepEqual([packed.info.width, packed.info.height], [width, height], file);
  assert(packed.data.equals(original.data), file + ' differs from ' + source + '. Rebuild with manifest.mjs --write.');
  if (write) writeFileSync(new URL(file, root), webp);
  startup.push({ ...hash(file), width, height });
}

const image = directory + 'orangery.webp';
const { width, height, hasAlpha } = await sharp(read(image)).metadata();
assert.deepEqual([width, height, hasAlpha], [672, 378, true]);
const sources = [
  'bake.py',
  'journeys.py',
  'aftermath.py',
  'neighborhoods.py',
  'neighborhoods.mjs',
  'detail.mjs',
  'conservatory.py',
  'orangery.py',
  'pack.mjs',
  'traces.py',
  'rainpool.py',
  'further.py',
  'dapple.py',
  'weathering.py',
  'nocturne.mjs',
].map((name) => 'scripts/lamplight-ruins/' + name);
const record = {
  copyright: 'Copyright (c) 2025-2026 Seth Wilson',
  license: 'MIT (see LICENSE in the repository root)',
  origin: 'Original procedural models adapted from the Starship Alexandria Scriptorium bake-off',
  renderer:
    'Blender 5.3.0 Cycles, 32 samples for base materials, 128 for aftermath and neighborhoods at 2x and for their close-ups at 4x, 7x, 8x and 16x, 256 for the orangery at 10x and 8 for raw world normals. Nocturne uses up to 160 samples at 3x for debris, 96 at 2x for weathering, 144 at 4K for horizons, 48 for water and 64 for canopy light.',
  recipe:
    'Follow scripts/lamplight-ruins/README.md and NOCTURNE.md to render the base and Colab layers and pack the masters',
  sources: sources.map(hash),
  assets: [
    ...atlas('archive', 'frames', 1600),
    ...atlas('journeys', 'journeys', 1408),
    ...aftermath,
    ...neighborhoods,
    { ...hash(image), width, height },
    ...additions,
    ...startup,
  ],
};
if (write) writeFileSync(manifest, JSON.stringify(record, null, 2) + '\n');
else assert.deepEqual(record, JSON.parse(readFileSync(manifest)));
console.log('Verified', keys.size, 'ruins frames and source hashes.');
