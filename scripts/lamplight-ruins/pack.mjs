// Pack the Colab masters. Keep normals in raw, linear RGB with their native
// alpha and resolution. Only the two radiance images need reduction.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const root = process.argv[2] ?? '.asset-cache/deluge';
const runtime = new URL('../../public/lamplight/ruins/', import.meta.url);
const atlas = (name) => join(root, 'atlas', name);
const final = (name) => join(root, 'final', name);

async function master(path, width, height) {
  const file = sharp(path);
  const meta = await file.metadata();
  assert.deepEqual([meta.width, meta.height, meta.hasAlpha], [width, height, true], path);
  return file;
}

for (const [path, samples] of [
  [atlas('cycles.json'), 128],
  [final('orangery.json'), 256],
]) {
  const info = JSON.parse(await readFile(path, 'utf8'));
  assert(info.gpu_active && info.samples === samples, 'Expected the production Cycles pass at ' + path);
}
const beauty = await master(atlas('aftermath.png'), 4096, 1920);
const normals = await master(atlas('aftermath-normal.png'), 2048, 960);
const lantern = await master(final('orangery.png'), 4480, 2520);
const png = { compressionLevel: 9, adaptiveFiltering: true };
const files = {
  'aftermath.png': await beauty.resize(2048, 960).png(png).toBuffer(),
  'aftermath-normal.png': await normals.png(png).toBuffer(),
  'aftermath.json': await readFile(atlas('aftermath.json')),
  'orangery.webp': await lantern
    .resize(672, 378)
    .webp({ quality: 94, effort: 6, alphaQuality: 100 })
    .toBuffer(),
};
for (const [name, data] of Object.entries(files)) {
  await writeFile(new URL(name, runtime), data);
  console.log(name, data.length, 'bytes');
}
