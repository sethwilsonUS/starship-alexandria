// Verify the shipped assets and the capacity of the exact live shelf functions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import sharp from 'sharp';
import {
  SHIP_BAY_SIZE,
  SHIP_BINDINGS,
  SHIP_PAD,
  SHIP_TERMINAL,
  SHIP_WALK,
  shipBayCount,
  shipBayFill,
  preloadShip,
} from '../../src/game/lamplight/ship.ts';

const root = new URL('../../', import.meta.url);
const runtime = 'public/lamplight/ship/';
const hash = (data) => crypto.createHash('sha256').update(data).digest('hex');
const read = (file) => fs.readFileSync(new URL(file, root));

const inventory = {
  copyright: 'Copyright (c) 2025-2026 Seth Wilson',
  license: 'MIT (see LICENSE in the repository root)',
  origin: 'Original 3D geometry, orbital panorama and illuminated transit binding for Starship Alexandria',
  renderer: 'Blender 5.3.0 Cycles and sharp 0.35.3',
  recipe: 'sh scripts/lamplight-ship/build.sh',
  sources: ['deck.py', 'orbit.mjs', 'folios.mjs', 'binding.mjs', 'build.sh'].map((name) => {
    const file = 'scripts/lamplight-ship/' + name;
    return { file, sha256: hash(read(file).toString().replaceAll('\r\n', '\n')) };
  }),
  anchorsSha256: hash(JSON.stringify(SHIP_BINDINGS)),
  assets: [],
};
const inputs = [
  ['deck.png', 1440, 864, 'Perspective deck, 32 samples, transparent fanlights'],
  ['orbit.png', 1680, 466, 'Procedurally shaded planet limb in a star field with parallax margins'],
  ['binding.png', 98, 126, 'Four-point transit emblem on a gilded teal binding'],
  ['folios.png', 196, 108, 'Twenty-one projected 28 by 36 book spines in seven columns and three rows'],
];
const queued = new Map();
const loader = {
  textures: { exists: (key) => queued.has(key) },
  load: {
    image: (key, url) => queued.set(key, url),
    spritesheet: (key, url, config) => {
      assert.deepEqual(config, { frameWidth: 28, frameHeight: 36 });
      queued.set(key, url);
    },
  },
};
preloadShip(loader);
preloadShip(loader);
assert.equal(queued.size, inputs.length);
for (const [file, width, height, description] of inputs) {
  const bytes = read(runtime + file);
  const meta = await sharp(bytes).metadata();
  assert.equal(meta.width, width);
  assert.equal(meta.height, height);
  assert.equal(meta.format, 'png');
  assert([...queued.values()].includes('/lamplight/ship/' + file), file);
  inventory.assets.push({ file, width, height, sha256: hash(bytes), description });
}
const t = await sharp(read(runtime + 'deck.png'))
  .ensureAlpha()
  .raw()
  .toBuffer();
const opacity = ({ x, y }) => t[(1440 * y + x) * 4 + 3];
assert.equal(opacity({ x: 720, y: 177 }), 0, 'View through central bay must be transparent');
for (const point of [SHIP_TERMINAL, SHIP_PAD]) {
  assert.equal(opacity(point), 255);
  assert(
    point.x >= SHIP_WALK.left &&
      point.x <= SHIP_WALK.right &&
      point.y >= SHIP_WALK.top &&
      point.y <= SHIP_WALK.bottom,
  );
}
assert.equal(SHIP_BAY_SIZE, 21);
const signatures = new Set();
const sheet = sharp(read(runtime + 'folios.png'));
for (let i = 0; i < SHIP_BAY_SIZE; i++) {
  const a = await sheet
    .clone()
    .extract({ left: 28 * (i % 7), top: 36 * Math.floor(i / 7), width: 28, height: 36 })
    .raw()
    .toBuffer();
  signatures.add(hash(a));
}
assert.equal(signatures.size, SHIP_BAY_SIZE);
for (let collected = 0; collected <= 1000; collected++) {
  const count = shipBayCount(collected);
  assert.equal(count, Math.max(1, Math.ceil(collected / 21)));
  let sum = 0;
  for (let i = 0; i < count; ++i) {
    const filled = shipBayFill(collected, i);
    assert.equal(filled, Math.min(21, collected - i * 21));
    sum += filled;
  }
  assert.equal(sum, collected);
  assert.equal(shipBayFill(collected, count), 0);
}
const manifest = runtime + 'manifest.json';
if (process.argv.includes('--write'))
  fs.writeFileSync(new URL(manifest, root), JSON.stringify(inventory, null, 2) + '\n');
assert.deepEqual(inventory, JSON.parse(read(manifest)));
console.log(
  'Lamplight • 4 ship textures, 21 distinct spines, both stations and 0–1,000 fragment shelf layouts verified.',
);
