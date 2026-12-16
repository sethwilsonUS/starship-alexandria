// Repack only the existing atlas pairs. W and H stay in game units for
// placement and occlusion. The film has its own oversampled, offline sheet.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const root = process.argv.slice(2).find((arg) => !arg.startsWith('--')) ?? '.scratch/detail';
const runtime = 'public/lamplight/ruins';
const read = async (file) => JSON.parse(await readFile(file, 'utf8'));

async function source(folder, density) {
  const path = join(root, folder);
  const { samples, gpu_active } = await read(join(path, 'cycles.json'));
  assert(samples === 128 && gpu_active, 'Expected a production Cycles pass in ' + path);
  const frames = await read(join(path, 'detail.json'));
  const entries = Object.entries(frames).map(([name, frame]) => [
    name, { ...frame, path: join(path, 'detail'), density },
  ]);
  return Object.fromEntries(entries);
}

const rooms = await source('neighborhoods', 8);
const inlay = await source('inlay', 7);
const library = { ...rooms, holdSlips: inlay.holdSlips, ...await source('returns', 16) };
const gutter = 4;

// Packing the projected rectangles after the bake lets the original models
// keep their wide shadow separations without storing the gaps on the GPU.
function layout(original, details, film) {
  const width = film ? 4096 : 2048;
  const entries = Object.entries(original).map(([name, frame]) => {
    const { w, h, ox, oy } = frame;
    const source = details[name];
    if (source) assert.deepEqual([w, h, ox, oy], [source.w, source.h, source.ox, source.oy], name);
    const density = film ? source.density : !source ? 1 : name === 'returnCart' ? 3 : 2;
    return { name, w, h, ox, oy, density };
  });
  entries.sort((a, b) => b.h * b.density - a.h * a.density);
  const rows = [];
  let used = 0;
  const frames = {};
  for (const { name, w, h, ox, oy, density } of entries) {
    const span = w * density + 2 * gutter;
    assert(span <= width);
    let row = rows.find((shelf) => shelf.x + span <= width);
    if (!row) {
      row = { x: 0, y: used };
      rows.push(row);
      used += h * density + 2 * gutter;
    }
    frames[name] = { left: row.x + gutter, top: row.y + gutter, w, h, ox, oy };
    if (density !== 1) frames[name].density = density;
    row.x += span;
  }
  const height = 16 * Math.ceil(used / 16);
  assert(height <= (film ? 4096 : 2048));
  return { frames, width, height };
}

async function pack(path, details, film = false) {
  const original = film ? details : await read(path + '.json');
  const { frames, width, height } = layout(original, details, film);
  const raw = { width, height, channels: 4 };
  for (const suffix of ['.png', '-normal.png']) {
    const pixels = Buffer.alloc(width * height * 4);
    // Read the base image once. Never unpremultiply unchanged pixels or
    // blend normals with the black backing of an adjacent crop.
    const base = film ? null : await sharp(path + suffix).raw().toBuffer();
    for (const [name, { left, top, w, h, density = 1 }] of Object.entries(frames)) {
      const frame = details[name] ?? original[name];
      const src = frame.density ?? 1;
      const sw = w * density, sh = h * density;
      const crop = { left: frame.left, top: frame.top, width: w * src, height: h * src };
      let data;
      if (details[name]) {
        data = await sharp(frame.path + suffix)
          .extract({ ...crop, left: crop.left * src, top: crop.top * src })
          .resize(sw, sh).raw().toBuffer();
      } else {
        assert.equal(src, 1, 'Missing high-resolution source for ' + name);
      }
      const at = (x, y) => 4 * ((top + y) * width + left + x);
      for (let y = 0; y < sh; y++) {
        const from = data ? 4 * sw * y : 4 * ((crop.top + y) * width + crop.left);
        (data ?? base).copy(pixels, at(0, y), from, from + sw * 4);
      }
      if (!name.startsWith('tile')) continue;
      for (let y = 0; y < sh; y++) {
        pixels.copy(pixels, at(-1, y), at(0, y), at(1, y));
        pixels.copy(pixels, at(sw, y), at(sw - 1, y), at(sw, y));
      }
      for (const y of [-1, sh]) {
        const edge = y === -1 ? 0 : sh - 1;
        pixels.copy(pixels, at(-1, y), at(-1, edge), at(sw + 1, edge));
      }
    }
    await sharp(pixels, { raw }).png({ compressionLevel: 9, adaptiveFiltering: true }).toFile(path + suffix);
  }
  await writeFile(path + '.json', JSON.stringify(frames) + '\n');
  console.log(path, width, height);
}

const select = (source, predicate) => Object.fromEntries(Object.entries(source).filter(([name]) => predicate(name)));
if (!process.argv.includes('--film-only')) {
  await pack(join(runtime, 'aftermath'), await source('aftermath', 4));
  await pack(join(runtime, 'neighborhoods'), select(library, (name) => !name.startsWith('tile')));
}
await pack(join(root, 'film'), select({ ...library, ...inlay },
  (name) => !['scienceFair', 'ballCart', 'baggageCart'].includes(name)), true);
