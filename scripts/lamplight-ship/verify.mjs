// Verify the shipped assets and the capacity of the exact live shelf functions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { verifyPassage } from './passage.mjs';
import { verifyInterior } from './interiors.mjs';
import {
  SHIP_ART,
  SHIP_BAY_SIZE,
  SHIP_BINDINGS,
  SHIP_PAD,
  SHIP_PHASES,
  SHIP_ROOMS,
  roomName,
  SHIP_TERMINAL,
  SHIP_WALK,
  shipBayCount,
  shipBayFill,
  shipFolio,
  preloadShip,
} from '../../src/game/lamplight/ship.ts';

const root = new URL('../../', import.meta.url);
const runtime = 'public/lamplight/ship/';
const hash = (data) => crypto.createHash('sha256').update(data).digest('hex');
const read = (file) => fs.readFileSync(new URL(file, root));

const inventory = {
  copyright: 'Copyright (c) 2025-2026 Seth Wilson',
  license: 'MIT (see LICENSE in the repository root)',
  origin: 'Original 3D deck, orbital phases, galleries and illuminated bindings for Starship Alexandria',
  renderer: 'Blender 5.3.0 Cycles and sharp 0.35.3',
  recipe: 'sh scripts/lamplight-ship/build.sh',
  sources: [
    'deck.py',
    'gleam.py',
    'wren.py',
    'wren.mjs',
    'reflections.mjs',
    'orbit.mjs',
    'orbit-volume.cu',
    'orbit-render.py',
    'orbit-weather.mjs',
    'folios.mjs',
    'binding.mjs',
    'build.sh',
  ].map((name) => {
    const file = 'scripts/lamplight-ship/' + name;
    return { file, sha256: hash(read(file).toString().replaceAll('\r\n', '\n')) };
  }),
  anchorsSha256: hash(JSON.stringify(SHIP_BINDINGS)),
  assets: [],
};
const inputs = [
  ...SHIP_ROOMS.flatMap((room) =>
    SHIP_PHASES.map((phase) => [
      'deck-' + roomName(room, phase) + '.webp',
      2336,
      1312,
      room +
        ' at ' +
        phase +
        (room === 'rose'
          ? ', 8176 by 4592 Cycles render, up to 384 samples'
          : ', 6424 by 3608 Cycles render, up to 320 samples'),
    ]),
  ),
  ['wren.webp', 2016, 1344, 'Clockwork wren, 96 articulated poses'],
  ['steam.webp', 384, 432, 'Two plumes above a warm cup of tea'],
  ['earthshine.webp', 1248, 672, '24 Cycles light passes over the port floorboards'],
  ['orbit-aurora.webp', 1664, 1968, 'Aurora curtain in 24 exposures'],
  ['orbit-storm.webp', 1664, 1280, '16 cloud volumes above the ocean'],
  ['orbit-watch.webp', 128, 64, 'Passing telescope'],
  ...SHIP_PHASES.map((phase) => [
    'orbit-' + phase + '.webp',
    2496,
    840,
    'Procedural atmosphere, ocean and clouds at ' + phase + ' with parallax margins',
  ]),
  ['case.webp', 176, 144, 'Illuminated manuscript behind glass'],
  ['wings.webp', 2336, 420, 'Port and starboard galleries, revealed separately'],
  ['bridge.webp', 1088, 180, 'Vaulted bridge between the two wings'],
  ['crown.webp', 160, 196, 'Dome of the Index'],
  ['binding.png', 588, 126, 'Six gilded transit covers matching the six leathers in the shelf render'],
  ['folios.png', 112, 144, 'Twenty-one projected 16 by 48 book spines in seven columns and three rows'],
];
const sheets = {
  'wren.webp': [168, 168],
  'steam.webp': [48, 72],
  'earthshine.webp': [208, 168],
  'orbit-aurora.webp': [832, 164],
  'orbit-storm.webp': [832, 160],
  'binding.png': [98, 126],
  'folios.png': [16, 48],
};
const queued = new Map();
const loader = {
  textures: { exists: (key) => queued.has(key) },
  load: {
    image: (key, url) => queued.set(key, url),
    spritesheet: (key, url, config) => {
      const [frameWidth, frameHeight] = sheets[url.split('/').at(-1)];
      assert.deepEqual(config, { frameWidth, frameHeight });
      queued.set(key, url);
    },
  },
};
preloadShip(loader);
assert.equal([...queued.keys()].filter((k) => k.startsWith('meridian-deck-')).length, 1);
assert.equal([...queued.keys()].filter((k) => k.startsWith('meridian-orbit-')).length, 1);
for (let n = 0; n <= 116; n++) preloadShip(loader, n);
assert.equal(queued.size, inputs.length);
for (const [file, width, height, description] of inputs) {
  const bytes = read(runtime + file);
  const meta = await sharp(bytes).metadata();
  assert.equal(meta.width, width);
  assert.equal(meta.height, height);
  assert.equal(meta.format, file.split('.').at(-1));
  assert([...queued.values()].includes('/lamplight/ship/' + file), file);
  inventory.assets.push({ file, width, height, sha256: hash(bytes), description });
}
assert.equal(new Set(inventory.assets.map(({ sha256 }) => sha256)).size, inputs.length);
for (const room of SHIP_ROOMS)
  for (const phase of SHIP_PHASES) {
    const pixels = await sharp(read(runtime + 'deck-' + roomName(room, phase) + '.webp'))
      .ensureAlpha()
      .raw()
      .toBuffer();
    const offset = (x, y) => (SHIP_ART.width * (y - SHIP_ART.top) + x - SHIP_ART.left) * 4;
    const opacity = (x, y) => pixels[offset(x, y) + 3];
    // Allow the physical glass and scattering in the room. Average a clear
    // patch of window so an individual stochastic path cannot fail the test.
    for (const start of [292, 1116]) {
      let sum = 0;
      for (let y = 161; y < 193; y++) {
        for (let x = start; x < start + 32; x++) sum += opacity(x, y);
      }
      assert(sum / 1024 < 80, phase + ' should leave Earth visible through both windows');
    }
    for (const x of [-430, 1870]) assert.equal(opacity(x, 818), 255, 'exposed floor at ' + x);
    const { left, right, top, bottom } = SHIP_WALK;
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        if (opacity(x, y) !== 255) assert.fail(`${room} ${phase} exposes the sky at (${x}, ${y})`);
      }
    }
    // The brightest parts of the star, open folio and perch have to line up
    // in all sixteen paintings. Average small patches to tolerate encoding noise.
    function average(channel, x, y, radius) {
      let sum = 0;
      for (let row = y - radius; row <= y + radius; row++) {
        for (let col = x - radius; col <= x + radius; col++) {
          assert.equal(opacity(col, row), 255, `${label} shows the sky at (${col}, ${row})`);
          sum += pixels[offset(col, row) + channel];
        }
      }
      return sum / (radius * 2 + 1) ** 2;
    }
    const label = room + ' at ' + phase;
    assert(average(1, SHIP_PAD.x, SHIP_PAD.y, 5) > 220, label + ' misses the transporter star');
    assert(average(0, SHIP_TERMINAL.x - 14, SHIP_TERMINAL.y - 179, 11) > 190, label + ' misses the folio');
    assert(average(0, 720, 177, 1) > 135, label + ' misses the wren’s pin');
  }
for (const point of [SHIP_TERMINAL, SHIP_PAD]) {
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
    .extract({ left: 16 * (i % 7), top: 48 * Math.floor(i / 7), width: 16, height: 48 })
    .raw()
    .toBuffer();
  signatures.add(hash(a));
}
assert.equal(signatures.size, SHIP_BAY_SIZE);
assert.deepEqual(shipFolio(0, 0), { spine: 1, cover: 1 });
for (let bay = 0; bay < shipBayCount(1000); bay++) {
  const folios = SHIP_BINDINGS.map((_, slot) => shipFolio(slot, bay));
  assert.equal(new Set(folios.map(({ spine }) => spine)).size, SHIP_BAY_SIZE);
  for (const { spine, cover } of folios) {
    assert(spine >= 0 && spine < SHIP_BAY_SIZE);
    assert.equal(cover, spine % 6);
  }
}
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
  'Lamplight • 16 room exposures, four exterior layers, six animated textures, 21 distinct spines, walkable floor, desk, pad, wren pin and 0–1,000 fragment shelf layouts verified.',
);
await verifyPassage();
await verifyInterior('lending');
await verifyInterior('pantry');
await verifyInterior('armory');
await verifyInterior('workshop');
await verifyInterior('bridge');
// The ships drift six pixels each way behind the glazing. The whole frame
// must stay clear of the arch at both resolutions, even when motion stops.
for (const folder of ['lamplight', 'graphics']) {
  const alpha = await sharp(read(`public/${folder}/bridge/interior.webp`))
    .resize(SHIP_ART.width, SHIP_ART.height)
    .extractChannel('alpha')
    .raw()
    .toBuffer();
  for (const [x, y, width] of [[715, 182, 217], [928, 271, 260], [1104, 179, 130]]) {
    const dx = Math.ceil(width / 2);
    const dy = Math.ceil((width * 96) / 448) + 6;
    for (let row = y - dy; row <= y + dy; row++) {
      for (let col = x - dx; col <= x + dx; col++) {
        const opacity = alpha[(row - SHIP_ART.top) * SHIP_ART.width + col - SHIP_ART.left];
        if (opacity > 90) assert.fail(`${folder} bridge hides the fleet at (${col}, ${row})`);
      }
    }
  }
}
