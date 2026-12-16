// Keep the 21 projected sockets, the two windows and the walking plane registered
// with the standard deck. Both dimensions divide by 16, so 27/16 fits exactly
// under a 4096 texture limit with a little room above the 1440p camera scale.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SHIP_ART, SHIP_PHASES, SHIP_ROOMS, SHIP_SOCKETS, roomName } from '../../src/game/lamplight/ship.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const [source, mode] = process.argv.slice(2);
const trailer = mode === '--trailer';
const check = source === '--check';
assert(source && (!mode || (trailer && !check)), 'Expected --check or a Rooms directory or studio ZIP [--trailer]');
const { left, top, width, height } = SHIP_ART;
const scale = trailer ? 2.5 : 27 / 16;
const output = path.join(root, trailer ? '.scratch/deck' : 'public/graphics/deck');
if (!check) mkdirSync(output, { recursive: true });
if (check) {
  const expected = SHIP_ROOMS.flatMap(room => SHIP_PHASES.map(phase => 'deck-' + roomName(room, phase) + '.webp'));
  assert.deepEqual(readdirSync(output).filter(name => !name.startsWith('.')).sort(), expected.sort(),
    'Only the runtime deck paintings belong in public/graphics/deck');
}

function master(room, file) {
  // Read one pass at a time. The complete studio archive also contains the
  // much larger scene files and studies, which are unnecessary for this pack.
  if (source.endsWith('.zip')) {
    return execFileSync('unzip', ['-p', path.resolve(source), `Rooms/${room}/${file}`], { maxBuffer: 128 << 20 });
  }
  return readFileSync(path.join(source, room, file));
}

async function encode(room, phase) {
  const recipe = JSON.parse(master(room, 'meridian.json'));
  assert.equal(recipe.plan, room);
  assert.deepEqual(recipe.anchors, SHIP_SOCKETS);
  assert.deepEqual(recipe.passes[phase].rect, [left, top, width, height]);
  assert(recipe.scale >= 100 * scale, 'Refusing to upscale a small render');
  const image = sharp(master(room, phase + '.png'));
  const info = await image.metadata();
  assert.equal(info.width, width * recipe.scale / 100);
  assert.equal(info.height, height * recipe.scale / 100);
  assert(info.hasAlpha);
  return image
    .resize(width * scale, height * scale, { kernel: sharp.kernel.lanczos3 })
    .webp({ quality: trailer ? 95 : 83, alphaQuality: 93, effort: 6, smartSubsample: true })
    .toBuffer();
}

async function verify(bytes, name) {
  const image = sharp(bytes);
  const info = await image.metadata();
  assert.equal(info.format, 'webp');
  assert.equal(info.width, width * scale);
  assert.equal(info.height, height * scale);
  assert(info.hasAlpha);
  // Compare alpha and visible RGB in the same projection. A swapped exposure
  // or a displaced room can have the right dimensions. Transparent window
  // pixels may have arbitrary RGB after WebP compression.
  const reference = sharp(path.join(root, 'public/lamplight/ship', name));
  const sample = (frame) => frame.resize(width / 2, height / 2).raw().toBuffer();
  const a = await sample(reference);
  const b = await sample(image);
  assert.equal(a.length, b.length);
  let error = 0, alphaError = 0;
  for (let i = 0; i < a.length; i += 4) {
    const opacity = Math.min(a[i + 3], b[i + 3]) / 255;
    alphaError += Math.abs(a[i + 3] - b[i + 3]);
    for (let j = i; j < i + 3; j++) error += Math.abs(a[j] - b[j]) * opacity;
  }
  const pixels = a.length / 4;
  assert(alphaError / pixels < 1, `${name} alpha differs from the original plate`);
  assert(error / (pixels * 3) < 3, `${name} differs from the original plate`);
}

for (const room of trailer ? ['hearth'] : SHIP_ROOMS) {
  for (const phase of trailer ? ['sunrise'] : SHIP_PHASES) {
    const name = 'deck-' + roomName(room, phase) + '.webp';
    const file = path.join(output, trailer ? '4k.webp' : name);
    const bytes = check ? readFileSync(file) : await encode(room, phase);
    await verify(bytes, name);
    if (!check) writeFileSync(file, bytes);
    console.log(path.relative(root, file), bytes.length);
  }
}
