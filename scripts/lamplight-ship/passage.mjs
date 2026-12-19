// Pack a single fleet atlas and four transparent time-of-day views of the
// glass passage. All bearings share the archive's camera, including in HD.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SHIP_ART, SHIP_PHASES } from '../../src/game/lamplight/ship.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const runtime = 'public/lamplight/passage';
const optional = 'public/graphics/passage';
const manifest = path.join(root, runtime, 'manifest.json');
const { left, top, width, height } = SHIP_ART;
const detailScale = 27 / 16;
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function pack(source, name) {
  const folder = path.join(source, name);
  const report = JSON.parse(readFileSync(path.join(folder, 'passage.json')));
  const fleet = name === 'fleet';
  const bounds = fleet ? [48, 336, 1344, 192] : [left, top, width, height];
  assert.deepEqual(report.passes[name].rect, bounds, name);
  assert.equal(report.passes[name].phase, fleet ? null : name);
  assert.equal(report.scale, fleet ? 300 : 200);
  assert.equal(report.samples, fleet ? 192 : 96);
  const image = sharp(path.join(folder, name + '.png'));
  const info = await image.metadata();
  assert.equal(info.width, (bounds[2] * report.scale) / 100);
  assert.equal(info.height, (bounds[3] * report.scale) / 100);
  assert(info.hasAlpha);
  for (const target of fleet ? [runtime] : [runtime, optional]) {
    const scale = target === optional ? detailScale : 1;
    mkdirSync(path.join(root, target), { recursive: true });
    await image.clone()
      .resize(bounds[2] * scale, bounds[3] * scale, { kernel: sharp.kernel.lanczos3 })
      .webp({ quality: target === optional ? 85 : 94, alphaQuality: 95, effort: 6, smartSubsample: true })
      .toFile(path.join(root, target, name + '.webp'));
  }
}

function checkWindow(pixels, phase) {
  const offset = (x, y) => ((y - top) * width + x - left) * 4;
  // Even the last columns on an ultrawide window must have floor beneath
  // the sky layer. No transparent seams under the moving archivist.
  for (let y = 554; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      if (pixels[offset(x, y) + 3] !== 255) assert.fail(`${phase} has an open seam at ${x}, ${y}`);
    }
  }
  for (const [x, y] of [[516, 221], [771, 273], [974, 293]]) {
    let sum = 0;
    for (let j = y - 16; j < y + 16; j++)
      for (let i = x - 16; i < x + 16; i++) sum += pixels[offset(i, j) + 3];
    assert(sum / 1024 < 90, phase + ' hides the fleet');
  }
  // Preserve the unlit enamel against which a small bright find can turn.
  let brightness = 0;
  for (let y = 451; y < 489; y++)
    for (let x = 799; x < 837; x++) {
      const i = offset(x, y);
      assert.equal(pixels[i + 3], 255, phase + ' exposes the sky through the sill');
      brightness += pixels[i] + pixels[i + 1] + pixels[i + 2];
    }
  assert(brightness / (38 * 38 * 3) < 70, phase + ' washes out the sill');
}

function checkFleet(pixels) {
  const frames = new Set();
  for (let frame = 0; frame < 3; frame++) {
    const alpha = Buffer.alloc(448 * 192);
    let area = 0;
    for (let y = 0; y < 192; y++)
      for (let x = 0; x < 448; x++) {
        const a = pixels[(y * 1344 + frame * 448 + x) * 4 + 3];
        if (x < 3 || y < 3 || x >= 445 || y >= 189) assert(a < 4, 'Clipped hull in frame ' + frame);
        alpha[y * 448 + x] = a;
        area += a;
      }
    assert(area / 255 > 12000, 'Empty vessel in frame ' + frame);
    frames.add(sha256(alpha));
  }
  assert.equal(frames.size, 3);
}

async function inventory() {
  const sources = ['deck.py', 'passage.py', 'passage.mjs'].map((name) => {
    const file = 'scripts/lamplight-ship/' + name;
    return { file, sha256: sha256(readFileSync(path.join(root, file), 'utf8').replaceAll('\r\n', '\n')) };
  });
  const assets = [];
  for (const name of [...SHIP_PHASES, 'fleet']) {
    const fleet = name === 'fleet';
    let standard;
    for (const target of fleet ? [runtime] : [runtime, optional]) {
      const scale = target === optional ? detailScale : 1;
      const file = target + '/' + name + '.webp';
      const bytes = readFileSync(path.join(root, file));
      const image = sharp(bytes);
      const info = await image.metadata();
      assert.equal(info.format, 'webp');
      assert.equal(info.width, fleet ? 1344 : width * scale);
      assert.equal(info.height, fleet ? 192 : height * scale);
      assert(info.hasAlpha);
      assets.push({ file, width: info.width, height: info.height, sha256: sha256(bytes) });
      if (fleet) {
        checkFleet(await image.raw().toBuffer());
      } else if (target === runtime) {
        checkWindow(await image.clone().raw().toBuffer(), name);
        standard = await image.resize(width / 2, height / 2).raw().toBuffer();
      } else {
        const detail = await image.resize(width / 2, height / 2).raw().toBuffer();
        // WebP can assign very different RGB to almost transparent glass.
        // Check the silhouette separately and compare visible light per channel.
        let alphaError = 0, colorError = 0, visible = 0;
        for (let i = 0; i < detail.length; i += 4) {
          alphaError += Math.abs(standard[i + 3] - detail[i + 3]);
          const weight = Math.min(standard[i + 3], detail[i + 3]) / 255;
          visible += weight;
          for (let k = 0; k < 3; k++) colorError += weight * Math.abs(standard[i + k] - detail[i + k]);
        }
        assert(alphaError / (detail.length / 4) < 1, 'Misaligned glazing for ' + name);
        assert(colorError / (visible * 3) < 3, 'Misaligned detail view for ' + name);
      }
    }
  }
  assert.equal(new Set(assets.map((a) => a.sha256)).size, assets.length);
  return {
    copyright: 'Copyright (c) 2025-2026 Seth Wilson',
    license: 'MIT (see LICENSE in the repository root)',
    origin: 'Original glass passage and colony fleet for Starship Alexandria',
    renderer: 'Blender 5.3.0 Cycles and sharp 0.35.6',
    fleet: { frameWidth: 448, frameHeight: 192, frames: ['school ship', 'parcel carrier', 'tug'] },
    sources,
    assets,
  };
}

export async function verifyPassage() {
  assert.deepEqual(await inventory(), JSON.parse(readFileSync(manifest)));
  console.log('Lamplight • Four glass passage views, four detail views and three fleet silhouettes verified.');
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const source = process.argv[2];
  assert(source, 'Supply the passage render directory or --check');
  if (source !== '--check') {
    for (const name of [...SHIP_PHASES, 'fleet']) await pack(source, name);
    writeFileSync(manifest, JSON.stringify(await inventory(), null, 2) + '\n');
  }
  await verifyPassage();
}
