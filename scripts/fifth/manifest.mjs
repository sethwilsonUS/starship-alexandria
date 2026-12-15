import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import sharp from 'sharp';

const root = 'public/fifth/';
const path = root + 'manifest.json';
const sources = {
  bench: 'scripts/fifth-bench/README.md',
  choir: 'scripts/fifth-choir/README.md',
  reader: 'scripts/fifth-reader/README.md',
  film: 'scripts/fifth-film/README.md',
  'harbour.webp': 'scripts/fifth-quay/inlet.py + scripts/fifth-quay/exposure.mjs',
  'waterline.webp': 'scripts/fifth-quay/inlet.py + scripts/fifth-quay/waterline.mjs',
  'island.webp': 'scripts/fifth/school.mjs',
  'plate.webp': 'scripts/fifth/plate.mjs + NASA/GSFC/Arizona State University, LRO LOLA elevation',
  'transit.webp': 'scripts/fifth-film/transit.cpp + scripts/fifth/plate.mjs',
  'score.webp': 'scripts/fifth/wings.mjs',
  'supper.webp': 'scripts/fifth/wings.mjs',
};
const files = [];
for (const file of readdirSync(root, { recursive: true, withFileTypes: false }).sort()) {
  if (file === 'manifest.json' || !file.includes('.')) continue;
  const source = sources[file.split('/')[0]];
  assert(source, 'Missing source for ' + file);
  const bytes = readFileSync(root + file);
  const hash = createHash('sha256').update(bytes).digest('hex');
  const entry = { file, source, bytes: bytes.length, sha256: hash };
  if (/\.(webp|svg)$/.test(file)) {
    const { width, height } = await sharp(bytes).metadata();
    assert(width && height);
    Object.assign(entry, { width, height });
  }
  files.push(entry);
}
const manifest = {
  license: 'Original Starship Alexandria art and sound under the project MIT license. See ASSET_CREDITS.md for the lunar elevation source.',
  files,
};
if (process.argv.includes('--write')) writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n');
assert.deepEqual(manifest, JSON.parse(readFileSync(path, 'utf8')));
console.log('The Fifth Light verified ' + files.length + ' local files, ' +
  files.reduce((sum, f) => sum + f.bytes, 0) + ' bytes.');
