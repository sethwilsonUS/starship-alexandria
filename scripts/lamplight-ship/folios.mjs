// Downsample linear geometry at one shared projection, then pack 21 bindings.
import sharp from 'sharp';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  SHIP_SOCKETS as positions,
  SHIP_PHASES,
  SHIP_ROOMS,
  roomName,
} from '../../src/game/lamplight/ship.ts';

const out = fileURLToPath(new URL('../../public/lamplight/ship/', import.meta.url));
const root = process.argv[2];
const common = ['case', 'wings', 'bridge', 'crown'];
async function plate(room, name) {
  const plates = path.join(root, room);
  const { anchors, passes, scale, plan } = JSON.parse(readFileSync(path.join(plates, 'meridian.json')));
  assert.equal(plan, room);
  assert.deepEqual(anchors, positions, 'The projected books no longer line up with their slots');
  const source = sharp(path.join(plates, name + '.png'));
  const [left, top, width, height] = passes[name].rect;
  const meta = await source.metadata();
  assert.equal(meta.width, (width * scale) / 100, name);
  assert.equal(meta.height, (height * scale) / 100, name);
  return { left, top, image: source.resize(width, height, { kernel: sharp.kernel.lanczos3 }) };
}

for (const room of SHIP_ROOMS) {
  for (const name of room === 'hearth' ? [...SHIP_PHASES, ...common] : SHIP_PHASES) {
    const file = SHIP_PHASES.includes(name) ? 'deck-' + roomName(room, name) : name;
    const { image } = await plate(room, name);
    const { size } = await image
      .webp({ quality: 94, alphaQuality: 93, effort: 6, smartSubsample: true })
      .toFile(out + file + '.webp');
    console.log(file, size);
  }
}
const sheet = sharp({ create: { width: 112, height: 144, channels: 4, background: '#00000000' } });
const { left, top, image: full } = await plate('hearth', 'full');
const src = sharp(await full.png().toBuffer());
const tiles = await Promise.all(
  positions.map(async ([x, y], i) => ({
    input: await src
      .clone()
      .extract({ left: x - left - 8, top: y - top - 24, width: 16, height: 48 })
      .png()
      .toBuffer(),
    left: 16 * (i % 7),
    top: 48 * Math.floor(i / 7),
  })),
);
await sheet
  .composite(tiles)
  .png()
  .toFile(out + 'folios.png');
