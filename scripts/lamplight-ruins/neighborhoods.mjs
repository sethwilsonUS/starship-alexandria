// Bake the new neighborhoods as a single pair of color and normal sheets.
// Retain the linear normal bytes, reduce only the supersampled material pass.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const root = process.argv[2] ?? '.asset-cache/miniatures/approved';
const runtime = new URL('../../public/lamplight/ruins/', import.meta.url);
const info = JSON.parse(await readFile(join(root, 'cycles.json'), 'utf8'));
assert(info.gpu_active && info.samples === 128, 'Expected production Cycles pass');
const coordinates = await readFile(join(root, 'neighborhoods.json'));
assert.equal(Object.keys(JSON.parse(coordinates)).length, 79);

for (const scale of [1, 2]) {
  const file = scale === 1 ? 'neighborhoods-normal.png' : 'neighborhoods.png';
  const image = sharp(join(root, file));
  const { width, height, hasAlpha } = await image.metadata();
  assert.deepEqual([width, height, hasAlpha], [2048 * scale, 1216 * scale, true]);
  if (scale === 2) image.resize(2048, 1216);
  const packed = await image.png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
  await writeFile(new URL(file, runtime), packed);
  console.log(file, packed.length, 'bytes');
}
await writeFile(new URL('neighborhoods.json', runtime), coordinates);
