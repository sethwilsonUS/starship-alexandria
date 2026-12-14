// One Colab volume bake, two small looping sprite sheets. Keep the frame
// padding transparent, even where WebP's lossy blocks touch an empty pixel.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { readFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const root = process.argv[2];
if (!root) throw Error('Pass the directory returned by orbit-render.py.');
const output = process.argv[3] ?? fileURLToPath(new URL('../../public/lamplight/ship/', import.meta.url));
const render = JSON.parse(await readFile(join(root, 'orbit-render.json'), 'utf8'));
const kernel = await readFile(new URL('./orbit-volume.cu', import.meta.url));
assert.equal(render.source_sha256, createHash('sha256').update(kernel).digest('hex'), 'Outdated orbital bake');
await mkdir(output, { recursive: true });

async function atlas(name, height, frames) {
  const width = 832;
  const meta = render.passes[name];
  assert.deepEqual([meta.width, meta.height, meta.frames], [width, height, frames]);
  const pixels = Buffer.alloc(width * height * frames * 4);
  for (let i = 0; i < frames; i++) {
    assert.ok(i in meta.times, 'Missing ' + name + ' frame ' + i);
    const raw = await readFile(join(root, name, String(i).padStart(2, '0') + '.rgb'));
    assert.equal(raw.length, width * height * 3);
    const row = Math.floor(i / 2) * 2 * height + (i % 2);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = (y * width + x) * 3;
        const q = ((row + 2 * y) * width + x) * 4;
        pixels[q] = raw[p];
        pixels[q + 1] = raw[p + 1];
        pixels[q + 2] = raw[p + 2];
        pixels[q + 3] = raw[p] || raw[p + 1] || raw[p + 2] ? 255 : 0;
      }
    }
  }
  await sharp(pixels, { raw: { width: width * 2, height: height * frames / 2, channels: 4 } })
    .webp({ quality: 93, effort: 6, smartSubsample: true })
    .toFile(join(output, 'orbit-' + name + '.webp'));
}

await atlas('storm', 160, 16);
await atlas('aurora', 164, 24);

// At a quarter of this size, the solar wings and small gold lens hood
// are the two shapes that identify the passing observatory.
const telescope = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="64">
  <defs>
    <linearGradient id="cell" x2=".6" y2="1">
      <stop stop-color="#c7e6fa"/><stop offset=".32" stop-color="#4579ae"/>
      <stop offset=".93" stop-color="#193752"/><stop offset="1" stop-color="#121e36"/>
    </linearGradient>
    <linearGradient id="brass" x2="1" y2=".3">
      <stop stop-color="#af7942"/><stop offset=".18" stop-color="#fff4c2"/>
      <stop offset=".55" stop-color="#e2a359"/><stop offset=".73" stop-color="#602f27"/><stop offset="1" stop-color="#3b2431"/>
    </linearGradient>
    <g id="wing">
      <path fill="url(#cell)" stroke="#0c1a34" stroke-width="3" d="M5 25H46V42H5Z"/>
      <path stroke="#899dac" stroke-width="1.3" d="M16 25V42M26 25V42M36 25V42M5 33H46"/>
      <path fill="none" stroke="#ffe7ac" stroke-width="2.5" d="M5 40V25H47"/>
    </g>
  </defs>
  <path stroke="#be9567" stroke-width="5" d="M40 33H90"/>
  <use href="#wing"/><use href="#wing" x="77"/>
  <g transform="rotate(22 64 31)" stroke="#1c2234" stroke-width="2.5">
    <path fill="url(#brass)" d="M54 9H74V41L70 46H58L54 41Z"/>
    <ellipse cx="64" cy="10" rx="10" ry="4.5" fill="#19304c" stroke="#fff4bd"/>
    <path fill="#c9dbe7" d="M54 28Q63 33 74 28V38Q62 43 54 38Z"/>
    <path stroke="#fff" stroke-width="2" d="M57 11V28"/>
    <path fill="url(#brass)" d="M58 45H70V55H58Z"/>
    <path stroke="#d3e1e9" d="M64 52V62"/>
  </g>
</svg>`);
await sharp(telescope).webp({ lossless: true }).toFile(join(output, 'orbit-watch.webp'));
