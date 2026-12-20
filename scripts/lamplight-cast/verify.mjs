// Use the game's own runtime selectors and source paths. Requires Node 22.13+
// with --experimental-strip-types, plus the ordinary root npm dependencies.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { parse } from 'yaml';
import { sheet } from './archivist.mjs';
import { rgbaHash } from './pixels.mjs';
import { survivorIds } from './survivors.mjs';
import {
  ARCHIVIST_KEY,
  DECK_ARCHIVIST_KEY,
  BOOKBINDER_ID,
  FELIX_ID,
  ROOM_CREW,
  castSheet,
  SURVIVORS,
  npcFrame,
  kitFrame,
  welcomeFrame,
  npcPortrait,
  npcKey,
  preloadDeckCast,
  archivistFrame,
  victoryFrame,
  petFrame,
  PET_DURATION_MS,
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
const welcome = [BOOKBINDER_ID, FELIX_ID];
const crew = [...welcome, ...ROOM_CREW];
for (const id of crew) assert(!catalog.includes(id));
const characters = ['archivist', ...catalog, ...crew];
for (const source of manifest.sources)
  assert.equal(sha256(read(source.file).toString().replaceAll('\r\n', '\n')), source.sha256, source.file);
const images = fs.readdirSync(new URL(base, repo)).filter((file) => /\.(png|webp)$/i.test(file));
assert.deepEqual(images.sort(), manifest.assets.map(({ file }) => file).sort(), 'Missing or stale cast art');
const assets = new Map();
for (const asset of manifest.assets) {
  const bytes = read(base + asset.file);
  assert.equal(sha256(bytes), asset.sha256, asset.file);
  const info = await sharp(bytes).metadata();
  assert.equal(info.width, asset.width);
  assert.equal(info.height, asset.height);
  assert.equal(info.hasAlpha, true);
  if (asset.frames === 1) {
    assert.equal(info.format, 'png');
  } else {
    assert.equal(info.format, 'webp');
    assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8L', asset.file + ' must use lossless WebP');
    assert.equal(await rgbaHash(bytes), asset.rgbaSha256, asset.file + ' changed visible pixels');
  }
  assets.set('/lamplight/cast/' + asset.file, asset);
}
assert.equal(assets.size, characters.length * 2 + 2);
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
preloadDeckCast(scene);
preloadDeckCast(scene);
assert.equal(queued.size, welcome.length + 1);
for (const id of ['archivist', ...catalog, ...ROOM_CREW]) {
  const { key, url, frame } = castSheet(id);
  assert(!queued.has(key), 'A deferred sheet delayed launch: ' + id);
  scene.load.spritesheet(key, url, frame);
}
const deck = queued.get(DECK_ARCHIVIST_KEY);
assert.equal(deck?.file, 'deck-archivist.webp');
assert.equal(deck.width, 3072);
assert.equal(deck.height, 1536);
assert.equal(deck.frames, 128);
for (const id of characters) {
  const atlas = queued.get(id === 'archivist' ? ARCHIVIST_KEY : npcKey(id));
  assert(atlas, 'Missing ' + id);
  assert.equal(atlas.file, id + '-sheet.webp');
  if (id === BOOKBINDER_ID) {
    assert.equal(atlas.width, 1728);
    assert.equal(atlas.height, 1920);
    assert.equal(atlas.frames, 84);
    const returned = assets.get(npcPortrait(id, true));
    assert.equal(returned.file, 'kit-thimble.png');
    assert.equal(returned.width, 480);
    assert.equal(returned.height, 480);
  } else {
    assert.equal(atlas.width, id === 'archivist' ? 3072 : 1152);
    assert.equal(atlas.height, id === 'archivist' ? 3456 : welcome.includes(id) ? 1344 : 768);
    assert.equal(atlas.frames, (atlas.width * atlas.height) / (192 * 192));
    assert.equal(npcPortrait(id, true), npcPortrait(id));
  }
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
  if (welcome.includes(id)) {
    for (let ms = 0; ms < 7000; ms += 10) {
      assert.equal(welcomeFrame(id, ms, true), id === BOOKBINDER_ID ? 41 : 34);
      const frame = welcomeFrame(id, ms, false);
      assert(Number.isInteger(frame) && frame >= 0 && frame < atlas.frames);
      active.add(frame);
    }
    if (id === BOOKBINDER_ID) {
      assert.equal(active.size, 42);
      for (const frame of [...active]) {
        assert.equal(kitFrame(frame, false), frame);
        assert.equal(kitFrame(frame, true), frame + 42);
        active.add(kitFrame(frame, true));
      }
    }
    assert.equal(active.size, atlas.frames);
  }
}
assert.deepEqual(sheet('lamplight').offsets, lanternOffsets);
assert.equal(lanternOffsets.length, queued.get(ARCHIVIST_KEY).frames);
const shipArt = sheet('deck');
assert.deepEqual(shipArt.offsets, []);
assert(!shipArt.svg.includes('url(#glow)'), 'Unexpected lamp on deck');
for (const [row, direction] of ['down', 'left', 'right', 'up'].entries()) {
  const baseFrame = row * 16;
  for (let i = 0; i < 32; i++) {
    assert.equal(archivistFrame(direction, null, i * 225), baseFrame + 64 + (i % 16));
    assert.equal(archivistFrame(direction, (i + 0.1) / 6, 0), baseFrame + 1 + (i % 12));
    assert.equal(archivistFrame(direction, (i + 0.1) / 6, 650, true), baseFrame);
    assert.equal(archivistFrame(direction, null, i * 225, true), baseFrame);
  }
  for (const [index, name] of ['fragment', 'vault', 'complete'].entries()) {
    const first = 128 + index * 32 + row * 8;
    const selected = new Set();
    for (let ms = 0; ms < 2000; ms += 10) {
      const frame = victoryFrame(name, direction, ms, false);
      assert.equal(victoryFrame(name, direction, ms, true), frame === null ? null : first + 7);
      if (frame !== null) selected.add(frame);
    }
    assert.deepEqual(
      [...selected],
      Array.from({ length: 8 }, (_, i) => first + i)
    );
    assert.equal(victoryFrame(name, direction, 2000, false), null);
  }
}
for (let row = 0; row < 4; row++) {
  const side = row % 2 ? -1 : 1;
  const start = 224 + row * 16;
  const selected = new Set();
  for (let ms = 0; ms < PET_DURATION_MS; ms += 10) {
    selected.add(petFrame(side, row >= 2, ms, false).frame);
    assert.equal(petFrame(side, row >= 2, ms, true).frame, start + 11);
  }
  assert.deepEqual([...selected], Array.from({ length: 16 }, (_, i) => start + i));
}
console.log(
  `Lamplight • ${characters.length + 1} portraits, ${characters.length + 1} sheets, ${lanternOffsets.length} Earth lamp offsets, 4 ship and Earth walk / idle cycles, 12 victory gestures, 4 petting gestures, ${catalog.length} survivor loops and ${crew.length} crew loops verified.`
);
