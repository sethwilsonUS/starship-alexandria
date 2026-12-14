// The duplicate closing frame checks the pinned pose. Only the first
// 96 are packed. Each frame gets a clear border for linear filtering.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const src = process.argv[2];
const out = fileURLToPath(new URL('../../public/lamplight/ship/wren.webp', import.meta.url));
const meta = JSON.parse(fs.readFileSync(path.join(src, 'wren.json')));
const file = (i) => path.join(src, 'wren-' + String(i).padStart(3, '0') + '.png');
assert.equal(meta.frames, 97);
const size = 168;
const tiles = [];
for (let i = 0; i < 96; i++) {
  const image = sharp(file(i));
  const info = await image.metadata();
  assert.equal(info.width, meta.size);
  assert.equal(info.height, meta.size);
  const alpha = await image.clone().extractChannel('alpha').raw().toBuffer();
  for (let j = 0; j < info.width; j++) {
    for (const index of [j, alpha.length - j - 1, j * info.width, (j + 1) * info.width - 1]) {
      assert.equal(alpha[index], 0, 'watchmaker clipped a feather at frame ' + i);
    }
  }
  tiles.push({
    input: await image.resize(size, size).png().toBuffer(),
    left: (i % 12) * size,
    top: Math.floor(i / 12) * size,
  });
}
const pixels = async (i) => sharp(file(i)).resize(96, 96).raw().toBuffer();
const a = await pixels(0),
  b = await pixels(96);
const error = a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;
assert(error < 0.1, 'Closing pose failed by ' + error);
const { size: bytes } = await sharp({
  create: { width: size * 12, height: size * 8, channels: 4, background: '#0000' },
})
  .composite(tiles)
  .webp({ quality: 93, alphaQuality: 92, effort: 6, smartSubsample: true })
  .toFile(out);
console.log('Clockwork wren, 96 poses. Mean endpoint difference', error, '/255. Bytes', bytes);
