// Package the two small atlases as one texture pair. Keep the editable
// masters outside public/. Never deliver the duplicate closing frame.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const root = process.argv[2] ?? '.asset-cache/nocturne/earth';
const preview = process.argv.includes('--preview');
const dest =
  preview || process.argv.includes('--test')
    ? join(root, 'dev/public/lamplight/ruins')
    : 'public/lamplight/ruins';
const from = (folder, name) => join(root, preview ? 'local' : 'production', folder, name);
async function deliver(name, data) {
  console.log(name, data.length);
  await writeFile(join(dest, name), data);
}
async function verify(folder, samples) {
  const info = JSON.parse(await readFile(from(folder, 'cycles.json'), 'utf8'));
  assert(info.gpu_active && (preview || (info.samples === samples && info.backend === 'OPTIX')), folder);
}

// The original wide gutters separate shadows and bounce lighting. Once
// rendered, repack the two sets with four texels of empty space instead.
// Copy rows directly so the raw world-normal RGB never gets premultiplied.
const tiles = [];
for (const [folder, name, supersample, samples] of [
  ['marks', 'traces', 3, 160],
  ['wear', 'weathering', 2, 96],
]) {
  await verify(folder, samples);
  const atlas = sharp(from(folder, name + '.png'));
  const normal = sharp(from(folder, name + '-normal.png'));
  const n = await normal.metadata();
  const m = await atlas.metadata();
  const scale = preview ? 1 : supersample;
  assert.equal(n.width, 2048);
  assert.equal(m.width, n.width * scale);
  assert.equal(m.height, n.height * scale);
  const positions = JSON.parse(await readFile(from(folder, name + '.json'), 'utf8'));
  const diffuse = await atlas.resize(n.width, n.height).raw().toBuffer();
  const normals = await normal.raw().toBuffer();
  for (const [key, rect] of Object.entries(positions)) tiles.push({ key, rect, diffuse, normals });
}
const frames = {},
  rows = [];
const raw = { width: 1664, height: 480, channels: 4 };
const beauty = Buffer.alloc(raw.width * raw.height * 4);
const normals = Buffer.alloc(beauty.length);
let cursor = 4;
for (const tile of tiles.sort((a, b) => b.rect.h - a.rect.h)) {
  const { left, top, w, h, ox, oy } = tile.rect;
  let row = rows.find((r) => r.x + w + 4 <= raw.width);
  if (!row) {
    row = { x: 4, y: cursor };
    rows.push(row);
    cursor += h + 4;
  }
  assert(cursor <= raw.height && !frames[tile.key], tile.key);
  for (let i = 0; i < h; i++) {
    const src = ((top + i) * 2048 + left) * 4,
      dst = ((row.y + i) * raw.width + row.x) * 4;
    tile.diffuse.copy(beauty, dst, src, src + w * 4);
    tile.normals.copy(normals, dst, src, src + w * 4);
  }
  frames[tile.key] = { left: row.x, top: row.y, w, h, ox, oy };
  row.x += w + 4;
}
await deliver('traces.webp', await sharp(beauty, { raw }).webp({ quality: 95, effort: 6 }).toBuffer());
await deliver(
  'traces-normal.png',
  await sharp(normals, { raw }).png({ compressionLevel: 9 }).toBuffer(),
);
await deliver('traces.json', JSON.stringify(frames) + '\n');

for (const name of ['quay', 'summit']) {
  await verify(name, 144);
  const source = sharp(from(name, name + '.png'));
  const meta = await source.metadata();
  assert.equal(meta.width, preview ? 1024 : 4096);
  assert.equal(meta.height, preview ? 576 : 2304);
  await deliver(
    name + '.webp',
    await source.resize(1024, 576).webp({ quality: 92, effort: 5 }).toBuffer(),
  );
}

// The incoming light pass is additive on either renderer. Fade near its
// boundary and remove ray noise from the black outside the roof opening.
function feather(data, size) {
  for (let j = 0; j < size; j++)
    for (let k = 0; k < size; k++) {
      const r = (Math.hypot((k - size / 2) * 0.96, j - size / 2) * 160) / size;
      const a = Math.min(1, Math.max(0, (76 - r) / 32));
      for (let c = 0; c < 3; c++) {
        const index = (j * size + k) * 3 + c;
        data[index] = Math.round(Math.max(0, data[index] - 25) * a * a * (3 - 2 * a));
      }
    }
}

for (const [name, folder, samples, width, h, count, sourceWidth] of [
  ['rainpool', 'glass', 48, 160, 80, 96, preview ? 384 : 768],
  ['dapple', 'dapple', 64, 112, 112, 100, preview ? 160 : 480],
]) {
  await verify(folder, samples);
  const light = name === 'dapple';
  const channels = light ? 3 : 4;
  const cells = [];
  for (let i = 0; i <= count; i++) {
    const path = from(folder, name + '-' + String(i).padStart(light ? 3 : 2, '0') + '.png');
    const frame = sharp(path);
    const m = await frame.metadata();
    assert(
      m.width === sourceWidth && m.height === (h * sourceWidth) / width && m.hasAlpha === !light,
      path,
    );
    const resized = frame.resize(width, h);
    if (light) resized.blur(0.61);
    const input = await resized.raw().toBuffer();
    if (light) feather(input, width);
    if (i < count) {
      cells.push({
        input,
        raw: { width, height: h, channels },
        left: (i % 10) * width,
        top: Math.floor(i / 10) * h,
      });
    } else {
      const error = input.reduce((sum, x, j) => sum + Math.abs(x - cells[0].input[j]), 0) / input.length;
      assert(error < 0.01, name + ' closing frame jumped by ' + error);
      console.log(name, 'Loop closure mean error', error);
    }
  }
  const create = {
    width: width * 10,
    height: h * 10,
    channels,
    background: light ? '#000' : '#0000',
  };
  await deliver(
    name + '.webp',
    await sharp({ create })
      .composite(cells)
      .webp({ quality: light ? 85 : 89, effort: 5 })
      .toBuffer(),
  );
}
