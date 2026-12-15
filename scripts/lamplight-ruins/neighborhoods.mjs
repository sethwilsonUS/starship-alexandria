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
const frames = JSON.parse(coordinates);
assert.equal(Object.keys(frames).length, 80);

// With the camera between zoom stops, bilinear sampling can reach into
// the dark backing outside the parquet. Extend the paint and normals
// by one texel into the empty gutter, leaving the frame itself unchanged.
function padParquet(pixels, width) {
  for (const [name, { left, top, w, h }] of Object.entries(frames)) {
    if (!name.startsWith('tileParquet')) continue;
    const at = (x, y) => 4 * ((top + y) * width + left + x);
    for (let y = 0; y < h; y++) {
      pixels.copy(pixels, at(-1, y), at(0, y), at(1, y));
      pixels.copy(pixels, at(w, y), at(w - 1, y), at(w, y));
    }
    for (const y of [-1, h]) {
      const edge = y === -1 ? 0 : h - 1;
      pixels.copy(pixels, at(-1, y), at(-1, edge), at(w + 1, edge));
    }
  }
}

for (const scale of [1, 2]) {
  const file = scale === 1 ? 'neighborhoods-normal.png' : 'neighborhoods.png';
  const image = sharp(join(root, file));
  const { width, height, hasAlpha } = await image.metadata();
  assert.deepEqual([width, height, hasAlpha], [2048 * scale, 1216 * scale, true]);
  if (scale === 2) image.resize(2048, 1216);
  const { data, info: raw } = await image.raw().toBuffer({ resolveWithObject: true });
  assert.equal(raw.channels, 4);
  padParquet(data, raw.width);
  const packed = await sharp(data, { raw }).png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
  await writeFile(new URL(file, runtime), packed);
  console.log(file, packed.length, 'bytes');
}
await writeFile(new URL('neighborhoods.json', runtime), coordinates);
