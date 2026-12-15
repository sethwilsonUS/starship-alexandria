// Rebuild the individual world sprites and the independent destination paintings.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { Resvg } = require('@resvg/resvg-js');
const version = require('@resvg/resvg-js/package.json').version;
const { objectArt } = require('./pickups.mjs');
const { havenSheet } = require('./haven.mjs');
const { neighborhoods } = require('./neighborhoods.mjs');
const { siteArt, vistas } = require('./sites.mjs');

assert.equal(version, '2.6.2');
const check = process.argv.includes('--check');
const out = path.resolve(__dirname, '../../public/lamplight/objects');
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const source = (file) => 'scripts/lamplight-objects/' + file;
const sources = [
  'brush.mjs',
  'haven.mjs',
  'pickups.mjs',
  'vaults.mjs',
  'sites.mjs',
  'landscape.mjs',
  'neighborhoods.mjs',
  'voyages.mjs',
  'build.cjs',
];
const manifest = {
  copyright: 'Copyright (c) 2025-2026 Seth Wilson',
  license: 'MIT (see LICENSE in the repository root)',
  origin: 'Original vector objects and expedition illustrations for Starship Alexandria',
  renderer: '@resvg/resvg-js@' + version,
  recipe: 'node scripts/lamplight-objects/build.cjs',
  sources: sources.map((file) => ({
    file: source(file),
    sha256: hash(fs.readFileSync(path.join(__dirname, file), 'utf8').replaceAll('\r\n', '\n')),
  })),
  assets: [],
};

if (!check) fs.mkdirSync(out, { recursive: true });
function save(name, bytes) {
  const file = path.join(out, name);
  if (check) {
    const existing = name.endsWith('.json')
      ? fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
      : fs.readFileSync(file);
    assert.equal(hash(bytes), hash(existing), name + ' is out of date');
  } else fs.writeFileSync(file, bytes);
}

function render(id, svg, script) {
  const painting = id.startsWith('site-');
  const sheet = id === 'haven';
  const file = id + '.png';
  const image = new Resvg(svg, { font: { loadSystemFonts: false } }).render();
  const { width, height, pixels } = image;
  assert.deepEqual([width, height], painting ? [800, 350] : sheet ? [1024, 1024] : [256, 256]);
  // At small scales, a clipped outer stroke or partially transparent backdrop is very visible.
  let opaque = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = pixels[(y * width + x) * 4 + 3];
      if (alpha === 255) opaque++;
      if (sheet && (x % 128 === 0 || y % 128 === 0 || x % 128 === 127 || y % 128 === 127))
        assert.equal(alpha, 0, file + ' has a clipped frame at ' + x + ',' + y);
      if (!painting && !sheet && (x < 3 || y < 3 || x >= width - 3 || y >= height - 3))
        assert.equal(alpha, 0, file + ' has a clipped edge');
    }
  }
  if (painting) assert.equal(opaque, width * height, file + ' has gaps');
  else assert(opaque > width * height * 0.2, file + ' is too small');
  const png = image.asPng();
  manifest.assets.push({
    file,
    source: source(script),
    width,
    height,
    frames: sheet ? 64 : 1,
    transform: sheet ? '8 by 8 frames, 128px each' : painting
      ? '800x350 full-bleed landscape'
      : '96-unit drawing padded to 256x256 RGBA, pivot at (128,128)',
    sha256: hash(png),
  });
  save(file, png);
}

render('haven', havenSheet(), 'haven.mjs');
for (const id of ['book', 'journal', 'map', 'transporter']) render(id, objectArt(id), 'pickups.mjs');
for (const theme of Object.keys(vistas)) {
  if (Object.hasOwn(neighborhoods, theme)) {
    render('site-' + theme, siteArt(theme), 'neighborhoods.mjs');
    continue;
  }
  const clue = 'clue-' + theme,
    vault = 'vault-' + theme;
  render(clue, objectArt(clue), 'pickups.mjs');
  for (const state of [vault, vault + '-open']) render(state, objectArt(state), 'vaults.mjs');
  render(
    'site-' + theme,
    siteArt(theme),
    ['harbor', 'theatre', 'observatory', 'caravan'].includes(theme) ? 'voyages.mjs' : 'sites.mjs',
  );
}
save('manifest.json', JSON.stringify(manifest, null, 2) + '\n');
console.log((check ? 'Verified ' : 'Wrote ') + manifest.assets.length + ' object and destination images.');
