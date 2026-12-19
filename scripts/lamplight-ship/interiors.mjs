// Each room has one lamp-lit interior over the live orbit. Keep inserts
// separate so a preview never becomes part of the unbuilt room.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SHIP_ART } from '../../src/game/lamplight/ship.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const { left, top, width, height } = SHIP_ART;
const detailScale = 27 / 16;

function views(room) {
  const files = [
    ['interior', 'lamplight', [left, top, width, height], 1],
    ['interior', 'graphics', [left, top, width, height], detailScale],
  ];
  if (room === 'lending') {
    for (const name of ['board-oak', 'board-orbits']) files.push([name, 'lamplight', [528, 164, 384, 192], 2]);
  }
  return files.map(([name, target, bounds, scale]) => ({
    name, bounds, scale,
    file: `public/${target}/${room}/${name}.webp`,
    w: bounds[2] * scale,
    h: bounds[3] * scale,
  }));
}

function manifest(room) {
  assert.match(room, /^[a-z]+$/);
  return path.join(root, 'public/lamplight', room, 'manifest.json');
}

async function pack(folder) {
  const report = JSON.parse(readFileSync(path.join(folder, 'room.json')));
  const { room, scale, samples, passes } = report;
  assert.match(room, /^[a-z]+$/);
  assert.equal(scale, 200);
  assert.equal(samples, 96);
  for (const { file, name, bounds, w, h } of views(room)) {
    assert.deepEqual(passes[name].rect, bounds);
    assert.equal(passes[name].phase, null);
    const master = sharp(path.join(folder, name + '.png'));
    const info = await master.metadata();
    assert.equal(info.width, (bounds[2] * scale) / 100);
    assert.equal(info.height, (bounds[3] * scale) / 100);
    assert(info.hasAlpha);
    const target = path.join(root, file);
    mkdirSync(path.dirname(target), { recursive: true });
    await master.resize(w, h, { kernel: sharp.kernel.lanczos3 })
      .webp({ quality: w > width ? 85 : 94, alphaQuality: 95, effort: 6, smartSubsample: true })
      .toFile(target);
  }
  writeFileSync(manifest(room), JSON.stringify(await inventory(room), null, 2) + '\n');
  return room;
}

function checkFloor(pixels, room) {
  const start = room === 'lending' ? 434 : 520;
  for (let y = start; y < top + height; y++)
    for (let x = left; x < left + width; x++) {
      const alpha = pixels[((y - top) * width + x - left) * 4 + 3];
      if (alpha !== 255) assert.fail(`${room} shows sky on the floor at ${x}, ${y}`);
    }
}

function checkInsert(pixels, w, h, name) {
  let area = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const alpha = pixels[(y * w + x) * 4 + 3];
      if (x < 3 || x >= w - 3 || y < 3 || y >= h - 3) assert(alpha < 4, 'Clipped insert ' + name);
      area += alpha;
    }
  assert(area / (w * h * 255) > 0.5, 'Empty insert ' + name);
}

function compare(standard, detailed, room) {
  // Transparent glass has little visible colour. Compare silhouettes first
  // and measure the residual colour difference in the overlapping image.
  assert.equal(standard.length, detailed.length);
  let opacity = 0, color = 0, weight = 0;
  for (let i = 0; i < standard.length; i += 4) {
    const a = Math.min(standard[i + 3], detailed[i + 3]) / 255;
    weight += a;
    opacity += Math.abs(standard[i + 3] - detailed[i + 3]);
    for (let k = 0; k < 3; k++) color += a * Math.abs(standard[i + k] - detailed[i + k]);
  }
  assert(opacity / (standard.length / 4) < 1, 'Misaligned silhouette in ' + room);
  assert(color / (3 * weight) < 3, 'Misaligned artwork in ' + room);
}

async function inventory(room) {
  assert.match(room, /^[a-z]+$/);
  const sources = ['deck.py', 'passage.py', 'rooms.py', room + '.py', 'interiors.mjs'].map((name) => {
    const file = 'scripts/lamplight-ship/' + name;
    return { file, sha256: digest(readFileSync(path.join(root, file), 'utf8').replaceAll('\r\n', '\n')) };
  });
  const assets = [];
  let standard;
  for (const { file, name, w, h, scale } of views(room)) {
    const bytes = readFileSync(path.join(root, file));
    const image = sharp(bytes);
    const info = await image.metadata();
    assert.equal(info.format, 'webp');
    assert.equal(info.width, w);
    assert.equal(info.height, h);
    assert(info.hasAlpha);
    assets.push({ file, width: w, height: h, sha256: digest(bytes) });
    if (name !== 'interior') {
      checkInsert(await image.raw().toBuffer(), w, h, name);
    } else {
      const preview = await image.clone().resize(width / 2, height / 2).raw().toBuffer();
      if (scale === 1) {
        checkFloor(await image.raw().toBuffer(), room);
        standard = preview;
      } else compare(standard, preview, room);
    }
  }
  assert.equal(new Set(assets.map(({ sha256 }) => sha256)).size, assets.length);
  return {
    copyright: 'Copyright (c) 2025-2026 Seth Wilson',
    license: 'MIT (see LICENSE in the repository root)',
    room,
    origin: `Original ${room} interior for Starship Alexandria`,
    renderer: 'Blender 5.3.0 Cycles and sharp 0.35.6',
    sources,
    assets,
  };
}

export async function verifyInterior(room) {
  const expected = JSON.parse(readFileSync(manifest(room)));
  assert.deepEqual(await inventory(room), expected);
  console.log(`Lamplight • ${room} interior and ${expected.assets.length} textures verified.`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const source = process.argv[2];
  assert(source, 'Supply the render directory or --check followed by a room name');
  const room = source === '--check' ? process.argv[3] : await pack(source);
  await verifyInterior(room);
}
