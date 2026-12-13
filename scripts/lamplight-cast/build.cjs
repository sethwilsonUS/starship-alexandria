// Public originals, no fetch. Rebuild at the recorded renderer version.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { Resvg } = require('@resvg/resvg-js');
const resvgVersion = require('@resvg/resvg-js/package.json').version;
assert.equal(resvgVersion, '2.6.2');
const { portrait, sheet } = require('./archivist.mjs');
const { travelers } = require('./travelers.mjs');
const { survivor, survivorIds } = require('./survivors.mjs');
const root = path.join(__dirname, '../..'),
  out = path.join(root, 'public/lamplight/cast');
const hash = (data) => crypto.createHash('sha256').update(data).digest('hex');
const verify = process.argv.includes('--check');
const { parse } = require('yaml');
const source = (file) => fs.readFileSync(path.join(root, file), 'utf8').replaceAll('\r\n', '\n');
const sourceFiles = {
  archivist: 'scripts/lamplight-cast/archivist.mjs',
  survivors: 'scripts/lamplight-cast/survivors.mjs',
  travelers: 'scripts/lamplight-cast/travelers.mjs',
  brush: 'scripts/lamplight-cast/brush.mjs',
  build: 'scripts/lamplight-cast/build.cjs',
};
const manifest = {
  copyright: 'Copyright (c) 2025-2026 Seth Wilson',
  license: 'MIT (see LICENSE in the repository root)',
  origin: 'Original Lamplight vector characters for Starship Alexandria',
  renderer: '@resvg/resvg-js@' + resvgVersion,
  recipe: 'node scripts/lamplight-cast/build.cjs',
  sources: Object.values(sourceFiles).map((file) => ({ file, sha256: hash(source(file)) })),
  assets: [],
};
fs.mkdirSync(out, { recursive: true });
function save(name, data) {
  const file = path.join(out, name);
  if (verify) assert.equal(hash(data), hash(fs.readFileSync(file)), name + ' is out of date');
  else fs.writeFileSync(file, data);
}
function raster(art, size) {
  const config = size ? { fitTo: { mode: 'width', value: size } } : {};
  return new Resvg(art, config).render();
}
function writeImage(name, image, frames, sourceFile) {
  const png = image.asPng();
  manifest.assets.push({
    file: name,
    source: sourceFile,
    width: image.width,
    height: image.height,
    frames,
    transform: frames === 1 ? 'Neutral pose rasterized at 5x' : '192px cells, 2x, pivot at (96,172)',
    sha256: hash(png),
  });
  save(name, png);
}
// Verify a full clear gutter around each sprite for linear filtering.
// Frames must differ and feet cannot drift far off the ground.
function inspectIdle(id, image) {
  const pixels = image.pixels,
    n = 192;
  const signatures = new Set();
  for (let i = 0; i < 24; i++) {
    const x0 = (i % 6) * n,
      y0 = Math.floor(i / 6) * n,
      digest = crypto.createHash('sha256');
    let top = n,
      left = n,
      right = 0,
      bottom = 0;
    for (let y = 0; y < n; y++) {
      const row = (x0 + (y0 + y) * image.width) * 4;
      digest.update(pixels.subarray(row, row + n * 4));
      for (let x = 0; x < n; x++)
        if (pixels[row + x * 4 + 3] > 1) {
          top = Math.min(y, top);
          left = Math.min(x, left);
          right = Math.max(right, x);
          bottom = Math.max(y, bottom);
        }
    }
    signatures.add(digest.digest('hex'));
    assert(
      left > 1 && top > 1 && right < n - 2 && bottom >= 170 && bottom <= 183,
      id + ' frame ' + i + ' bounds ' + JSON.stringify({ left, top, right, bottom })
    );
  }
  assert.equal(signatures.size, 24, id + ' repeated frames');
}
function paint(id) {
  const hero = id === 'archivist';
  let face, atlas, offsets;
  if (hero) {
    face = portrait('lamplight', 0);
    ({ svg: atlas, offsets } = sheet('lamplight'));
  } else {
    const canvas = (w, h, scale, art) =>
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      w * scale +
      '" height="' +
      h * scale +
      '" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '" stroke-linejoin="round" stroke-linecap="round">' +
      art +
      '</svg>';
    face = canvas(96, 96, 5, survivor(id));
    let poses = '';
    for (let i = 0; i < 24; i++)
      poses +=
        '<g transform="translate(' +
        (i % 6) * 96 +
        ' ' +
        Math.floor(i / 6) * 96 +
        ')">' +
        survivor(id, i) +
        '</g>';
    atlas = canvas(6 * 96, 4 * 96, 2, poses);
  }
  const img = raster(atlas);
  if (hero) {
    const pixels = img.pixels;
    for (let i = 0; i < 128; i++) {
      const [dx, dy] = offsets[i];
      const x = Math.round(((i % 16) * 96 + 48 + dx) * 2),
        y = Math.round((Math.floor(i / 16) * 96 + 86 + dy) * 2);
      const pos = 4 * (y * img.width + x);
      assert(pixels[pos + 3] === 255 && pixels[pos] > 200, 'Missed lantern at ' + i);
    }
  } else inspectIdle(id, img);
  const sourceFile = hero
    ? sourceFiles.archivist
    : Object.hasOwn(travelers, id)
      ? sourceFiles.travelers
      : sourceFiles.survivors;
  writeImage(id + '.png', raster(face, 480), 1, sourceFile);
  writeImage(id + '-sheet.png', img, hero ? 128 : 24, sourceFile);
  console.log(id, img.width, img.height);
}

const catalog = parse(source('public/content/npcs.yaml')).npcs.map((n) => n.id);
assert.deepEqual(survivorIds, catalog, 'Check for missing survivors');
for (const id of ['archivist', ...catalog]) paint(id);
save('manifest.json', JSON.stringify(manifest, null, 2) + '\n');
