// Downsample linear geometry at one shared projection, then pack 21 bindings.
import sharp from 'sharp';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { SHIP_BINDINGS as positions, SHIP_PHASES } from '../../src/game/lamplight/ship.ts';

const out = fileURLToPath(new URL('../../public/lamplight/ship/', import.meta.url));
const plates = process.argv[2];
const { anchors, passes, scale } = JSON.parse(readFileSync(path.join(plates, 'meridian.json')));
assert.deepEqual(anchors, positions, 'The projected books no longer line up with their slots');

async function plate(name) {
  const source = sharp(path.join(plates, name + '.png'));
  const [, , width, height] = passes[name].rect;
  const meta = await source.metadata();
  assert.equal(meta.width, (width * scale) / 100, name);
  assert.equal(meta.height, (height * scale) / 100, name);
  return source.resize(width, height, { kernel: sharp.kernel.lanczos3 });
}

for (const name of [...SHIP_PHASES, 'case', 'wings', 'bridge', 'crown']) {
  const file = SHIP_PHASES.includes(name) ? 'deck-' + name : name;
  const image = await plate(name);
  await image
    .webp({ quality: 95, alphaQuality: 93, effort: 6, smartSubsample: true })
    .toFile(out + file + '.webp');
}

const sheet = sharp({ create: { width: 196, height: 108, channels: 4, background: '#00000000' } });
const [left, top] = passes.full.rect;
const full = await plate('full');
const src = sharp(await full.png().toBuffer());
const tiles = await Promise.all(
  positions.map(async ([x, y], i) => ({
    input: await src
      .clone()
      .extract({ left: x - left - 14, top: y - top - 20, width: 28, height: 36 })
      .png()
      .toBuffer(),
    left: 28 * (i % 7),
    top: 36 * Math.floor(i / 7),
  })),
);
await sheet
  .composite(tiles)
  .png()
  .toFile(out + 'folios.png');
