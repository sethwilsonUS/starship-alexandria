// Works from a clean checkout with Node's built-in type stripping. No renderer required.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { EXPEDITION_THEME_IDS } from '../../src/game/expeditions/types.ts';
import { EXPEDITION_THEMES } from '../../src/game/expeditions/contentIndex.ts';
import { objectKey, preloadObjects, siteArt } from '../../src/game/lamplight/objects.ts';

const root = new URL('../../', import.meta.url);
const dir = new URL('public/lamplight/objects/', root);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', dir), 'utf8'));
const sha = (data) => createHash('sha256').update(data).digest('hex');
const sourceNames = [
  'brush.mjs',
  'build.cjs',
  'haven.mjs',
  'landscape.mjs',
  'neighborhoods.mjs',
  'pickups.mjs',
  'sites.mjs',
  'vaults.mjs',
  'voyages.mjs',
].map((n) => 'scripts/lamplight-objects/' + n);
assert.deepEqual(manifest.sources.map((s) => s.file).sort(), sourceNames);
for (const { file, sha256 } of manifest.sources) {
  assert.equal(
    sha(readFileSync(new URL(file, root), 'utf8').replaceAll('\r\n', '\n')),
    sha256,
    file + ' changed',
  );
}

const keys = new Map();
const scene = {
  textures: { exists: (key) => keys.has(key) },
  load: {
    image(key, url) {
      assert(!keys.has(key), 'Duplicate preload for ' + key);
      keys.set(key, url);
    },
  },
};
preloadObjects(scene);
const expected = 4 + 3 * Object.values(EXPEDITION_THEMES).filter((site) => site.vault).length;
assert.equal(keys.size, expected);
assert.equal(new Set(keys.values()).size, expected);
preloadObjects(scene);
assert.equal(keys.size, expected);

const prefix = '/lamplight/objects/';
const files = new Set(['haven.png']);
for (const theme of EXPEDITION_THEME_IDS) {
  const site = 'site-' + theme + '.png';
  assert.equal(siteArt(theme), prefix + site);
  files.add(site);
  function check(kind, name, open = false) {
    const file = name + '.png';
    assert.equal(keys.get(objectKey(kind, theme, open)), prefix + file);
    files.add(file);
  }
  for (const kind of ['book', 'journal', 'transporter', 'map']) check(kind, kind);
  check('fragment', 'book');
  if (!EXPEDITION_THEMES[theme].vault) continue;
  check('clue', 'clue-' + theme);
  check('vault', 'vault-' + theme);
  check('vault', 'vault-' + theme + '-open', true);
}
const diskFiles = readdirSync(dir)
  .filter((f) => f.endsWith('.png'))
  .sort();
assert.deepEqual([...files].sort(), diskFiles);
assert.deepEqual(manifest.assets.map((a) => a.file).sort(), diskFiles);
assert.equal(
  new Set(manifest.assets.map((a) => a.sha256)).size,
  diskFiles.length,
  'Multiple sprites share a file',
);
for (const { file, source, sha256, width, height } of manifest.assets) {
  const bytes = readFileSync(new URL(file, dir));
  assert(sourceNames.includes(source), file + ' has no source');
  assert.equal(sha(bytes), sha256, file + ' changed');
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', file + ' is not a PNG');
  const dimensions = file.startsWith('site-') ? [800, 350] : file === 'haven.png' ? [1024, 1024] : [256, 256];
  assert.deepEqual([width, height], dimensions);
  assert.deepEqual(
    [bytes.readUInt32BE(16), bytes.readUInt32BE(20)],
    dimensions,
    file + ' has unexpected dimensions',
  );
}
console.log(
  'Verified ' +
    keys.size +
    ' world sprites, Haven’s animation sheet, ' +
    EXPEDITION_THEME_IDS.length +
    ' destination paintings, and all drawing sources.',
);
