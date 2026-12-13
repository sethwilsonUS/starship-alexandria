// Build a 7×3 frame sheet of the recovered volumes from the full 3D bookcase.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
const out = fileURLToPath(new URL('../../public/lamplight/ship/folios.png', import.meta.url));
import { SHIP_BINDINGS as positions } from '../../src/game/lamplight/ship.ts';
const sheet = sharp({ create: { width: 196, height: 108, channels: 4, background: '#00000000' } });
const src = sharp(process.argv[2]);
const tiles = await Promise.all(
  positions.map(async ([x, y], i) => ({
    input: await src
      .clone()
      .extract({ left: x - 14, top: y - 20, width: 28, height: 36 })
      .png()
      .toBuffer(),
    left: 28 * (i % 7),
    top: 36 * Math.floor(i / 7),
  })),
);
await sheet.composite(tiles).png().toFile(out);
