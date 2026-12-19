// Public originals, no fetch. Rebuild at the recorded renderer version.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { rgbaHash } = require('./pixels.mjs');
const { Resvg } = require('@resvg/resvg-js');
const resvgVersion = require('@resvg/resvg-js/package.json').version;
assert.equal(resvgVersion, '2.6.2');
const { portrait, sheet } = require('./archivist.mjs');
const { travelers } = require('./travelers.mjs');
const { neighbors } = require('./neighbors.mjs');
const { bookbinder } = require('./bookbinder.mjs');
const { keeper } = require('./keeper.mjs');
const { nessa, otis, red, venn } = require('./crew.mjs');
const { survivor, survivorIds } = require('./survivors.mjs');
const root = path.join(__dirname, '../..'),
  out = path.join(root, 'public/lamplight/cast');
const hash = (data) => crypto.createHash('sha256').update(data).digest('hex');
const verify = process.argv.includes('--check');
const { parse } = require('yaml');
const source = (file) => fs.readFileSync(path.join(root, file), 'utf8').replaceAll('\r\n', '\n');
// An offline-only exhaustive search cuts the largest atlas almost in half
// compared with lossless WebP at the default quality and effort 5.
const encoding = { lossless: true, effort: 6, quality: 100 };
const sourceFiles = {
  archivist: 'scripts/lamplight-cast/archivist.mjs',
  petDrawing: 'src/game/lamplight/petDrawing.mjs',
  survivors: 'scripts/lamplight-cast/survivors.mjs',
  travelers: 'scripts/lamplight-cast/travelers.mjs',
  neighbors: 'scripts/lamplight-cast/neighbors.mjs',
  bookbinder: 'scripts/lamplight-cast/bookbinder.mjs',
  keeper: 'scripts/lamplight-cast/keeper.mjs',
  crew: 'scripts/lamplight-cast/crew.mjs',
  brush: 'scripts/lamplight-cast/brush.mjs',
  pixels: 'scripts/lamplight-cast/pixels.mjs',
  build: 'scripts/lamplight-cast/build.cjs',
};
// Ship crew have their own drawings and are never added to the site catalog.
const crew = new Map([
  ['kit', { draw: bookbinder, source: sourceFiles.bookbinder, welcome: true }],
  ['felix', { draw: keeper, source: sourceFiles.keeper, welcome: true }],
  ['nessa', { draw: nessa, source: sourceFiles.crew }],
  ['otis', { draw: otis, source: sourceFiles.crew }],
  ['red', { draw: red, source: sourceFiles.crew }],
  ['venn', { draw: venn, source: sourceFiles.crew }],
]);
// Kit keeps 24 idle and 18 welcome frames with and without the thimble.
// Nine columns keep both sets on one sheet below 2048px in either direction.
const kitPoses = 42;
const manifest = {
  copyright: 'Copyright (c) 2025-2026 Seth Wilson',
  license: 'MIT (see LICENSE in the repository root)',
  origin: 'Original Lamplight vector characters for Starship Alexandria',
  renderer: '@resvg/resvg-js@' + resvgVersion,
  sheetEncoder: { sharp: sharp.versions.sharp, libwebp: sharp.versions.webp, ...encoding },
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
async function writeImage(name, image, frames, sourceFile) {
  const png = image.asPng();
  let bytes = png;
  let rgbaSha256;
  if (frames > 1) {
    rgbaSha256 = await rgbaHash(png);
    bytes = await sharp(png).webp(encoding).toBuffer();
    assert.equal(await rgbaHash(bytes), rgbaSha256, name + ' changed visible pixels');
  }
  manifest.assets.push({
    file: name,
    source: sourceFile,
    width: image.width,
    height: image.height,
    frames,
    transform: frames === 1 ? 'Neutral pose rasterized at 5x' : '192px cells, 2x, pivot at (96,172)',
    sha256: hash(bytes),
    rgbaSha256,
  });
  save(name, bytes);
}
// Verify a full clear gutter around each sprite for linear filtering.
// Frames must differ and feet cannot drift far off the ground.
function inspectFrames(id, image, earthPixels) {
  const pixels = image.pixels,
    n = 192,
    columns = image.width / n,
    frames = columns * (image.height / n);
  const signatures = new Set();
  const hero = id === 'archivist';
  for (let i = 0; i < frames; i++) {
    const x0 = (i % columns) * n,
      y0 = Math.floor(i / columns) * n,
      digest = crypto.createHash('sha256');
    let top = n,
      left = n,
      right = 0,
      bottom = 0;
    for (let y = 0; y < n; y++) {
      const row = (x0 + (y0 + y) * image.width) * 4;
      const strip = pixels.subarray(row, row + n * 4);
      digest.update(strip);
      // Both archivists must land on exactly the same foot in every pose.
      if (earthPixels && y >= 150)
        assert(strip.equals(earthPixels.subarray(row, row + n * 4)), 'Deck foot drift at frame ' + i);
      // Match the soles in each victory pose to the corresponding idle facing.
      // The hem can fall below the tops of the boots during the initial dip.
      if (hero && i >= 128 && i < 224 && y >= 167) {
        const facing = Math.floor((i % 32) / 8);
        const rest = (facing * n + y) * image.width * 4;
        assert(strip.equals(pixels.subarray(rest, rest + n * 4)), 'Sole drift at frame ' + i);
      }
      for (let x = 0; x < n; x++)
        if (pixels[row + x * 4 + 3] > 1) {
          top = Math.min(y, top);
          left = Math.min(x, left);
          right = Math.max(right, x);
          bottom = Math.max(y, bottom);
        }
    }
    if (id === 'kit' && i >= 2 * kitPoses) {
      assert.equal(top, n, 'Ink in spare Kit cell ' + i);
      continue;
    }
    signatures.add(digest.digest('hex'));
    assert(
      left > 1 &&
        top > 1 &&
        right < n - 2 &&
        bottom >= 170 &&
        bottom <= (hero || earthPixels ? 184 : 183),
      id + ' frame ' + i + ' bounds ' + JSON.stringify({ left, top, right, bottom })
    );
  }
  assert.equal(signatures.size, id === 'kit' ? 2 * kitPoses : frames, id + ' repeated frames');
}
async function paintDeck(earth, lanternOffsets) {
  const { svg, offsets } = sheet('deck');
  assert.equal(offsets.length, 0);
  assert(!svg.includes('url(#glow)'), 'Unexpected lamp on deck');
  const image = raster(svg);
  assert.equal(image.width, earth.width);
  assert.equal(image.height, 8 * 192);
  inspectFrames('deck-archivist', image, earth.pixels);
  // The brass handle sits 16 logical pixels above the light. On deck this
  // spot should be clear, even in frames where the glove swings forward.
  const pixels = image.pixels;
  for (const [i, [dx, dy]] of lanternOffsets.slice(0, 128).entries()) {
    const x = Math.round(((i % 16) * 96 + 48 + dx) * 2);
    const y = Math.round((Math.floor(i / 16) * 96 + 86 + dy - 16) * 2);
    assert.equal(pixels[(y * image.width + x) * 4 + 3], 0, 'Deck handle at frame ' + i);
  }
  await writeImage('deck-archivist.webp', image, 128, sourceFiles.archivist);
  console.log('deck-archivist', image.width, image.height);
}
async function paint(id) {
  const hero = id === 'archivist';
  let face, returned, atlas, offsets;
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
    const welcome = crew.get(id)?.welcome ?? false;
    const pose = crew.get(id)?.draw ?? ((frame) => survivor(id, frame));
    face = canvas(96, 96, 5, pose(0));
    if (id === 'kit') returned = canvas(96, 96, 5, pose(0, false, true));
    const columns = id === 'kit' ? 9 : 6;
    const count = id === 'kit' ? 2 * kitPoses : welcome ? 42 : 24;
    let poses = '';
    for (let i = 0; i < count; i++)
      poses +=
        '<g transform="translate(' +
        (i % columns) * 96 +
        ' ' +
        Math.floor(i / columns) * 96 +
        ')">' +
        (id === 'kit' ? pose(i % kitPoses, true, i >= kitPoses) : pose(i, welcome)) +
        '</g>';
    atlas = canvas(columns * 96, Math.ceil(count / columns) * 96, 2, poses);
  }
  const img = raster(atlas);
  inspectFrames(id, img);
  if (hero) {
    const pixels = img.pixels;
    assert.equal(offsets.length, 288);
    for (const [i, [dx, dy]] of offsets.entries()) {
      const x = Math.round(((i % 16) * 96 + 48 + dx) * 2),
        y = Math.round((Math.floor(i / 16) * 96 + 86 + dy) * 2);
      const pos = 4 * (y * img.width + x);
      assert(pixels[pos + 3] === 255 && pixels[pos] > 200, 'Missed lantern at ' + i);
    }
  }
  const siteSource = Object.hasOwn(neighbors, id) ? sourceFiles.neighbors :
    Object.hasOwn(travelers, id) ? sourceFiles.travelers : sourceFiles.survivors;
  const sourceFile = hero ? sourceFiles.archivist : crew.get(id)?.source ?? siteSource;
  await writeImage(id + '.png', raster(face, 480), 1, sourceFile);
  if (returned) await writeImage('kit-thimble.png', raster(returned, 480), 1, sourceFile);
  const frames = id === 'kit' ? 2 * kitPoses : (img.width * img.height) / 192 ** 2;
  await writeImage(id + '-sheet.webp', img, frames, sourceFile);
  console.log(id, img.width, img.height);
  if (hero) await paintDeck(img, offsets);
}

async function main() {
  const catalog = parse(source('public/content/npcs.yaml')).npcs.map((n) => n.id);
  assert.deepEqual(survivorIds, catalog, 'Check for missing survivors');
  for (const id of ['archivist', ...catalog, ...crew.keys()]) await paint(id);
  save('manifest.json', JSON.stringify(manifest, null, 2) + '\n');
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
