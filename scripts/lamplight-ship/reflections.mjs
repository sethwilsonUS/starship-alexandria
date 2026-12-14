// A moving reflection on the port floor. The brown boards, inlays and
// occlusion are already present in the Cycles light pass. Keep those colours.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const source = process.argv[2];
const dest = fileURLToPath(new URL('../../public/lamplight/ship/', import.meta.url));
const clamp = (u) => Math.max(0, Math.min(1, u));
const ease = (u) => clamp(u) ** 2 * (3 - 2 * clamp(u));
const black = '#000000';

async function pack(name, w, h, columns, frames) {
  const canvas = sharp({
    create: { width: w * columns, height: (h * frames.length) / columns, channels: 3, background: black },
  });
  const { size } = await canvas
    .composite(
      frames.map((input, i) => ({ input, left: (i % columns) * w, top: Math.floor(i / columns) * h })),
    )
    .webp({ quality: 91, smartSubsample: true, effort: 6 })
    .toFile(dest + name + '.webp');
  console.log(name, frames.length, 'frames', size, 'bytes');
}

async function reflection() {
  const w = 208,
    h = 168;
  const { passes, scale } = JSON.parse(fs.readFileSync(path.join(source, 'gleam.json')));
  const frames = [];
  let initial;
  for (let i = 0; i <= 24; i++) {
    const name = 'rim-' + String(i).padStart(2, '0');
    assert.deepEqual(passes[name].rect, [112, 508, 416, 336]);
    const raw = { width: w, height: h, channels: 3 };
    const plate = sharp(path.join(source, name + '.png'));
    const meta = await plate.metadata();
    assert.equal(meta.width, (w * 2 * scale) / 100);
    assert.equal(meta.height, (h * 2 * scale) / 100);
    const rgb = await plate.flatten({ background: black }).resize(w, h).raw().toBuffer();
    // Fade to black before the edges, even at maximum deflection.
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const mask = ease(Math.min(x, w - 1 - x) / 26) * ease(Math.min(y, h - 1 - y) / 37);
        const p = (y * w + x) * 3;
        for (let k = 0; k < 3; k++) rgb[p + k] = Math.round(rgb[p + k] * mask);
      }
    if (i === 0) initial = rgb;
    if (i === 24) {
      const error = rgb.reduce((sum, v, j) => sum + Math.abs(v - initial[j]), 0) / rgb.length;
      assert(error < 0.25, 'Reflected light changed at the seam');
      console.log('Closing error', error, '/255');
    } else frames.push(await sharp(rgb, { raw }).png().toBuffer());
  }
  await pack('earthshine', w, h, 6, frames);
}

async function tea() {
  // Two buoyant plumes with different time delays. Wind advects their
  // centres sideways. The bell profile diffuses and dissipates as it rises.
  const w = 48,
    h = 72;
  const frames = [];
  const { sin, cos, exp, PI } = Math;
  for (let i = 0; i < 48; i++) {
    const t = (2 * PI * i) / 48;
    const bytes = Buffer.alloc(3 * w * h);
    for (let y = 0; y < h; y++) {
      const z = 1 - y / (h - 1);
      for (let x = 0; x < w; x++) {
        let density = 0;
        for (let k = 0; k < 2; k++) {
          const a = (1 + k) * t - (10 + 3 * k) * z + 1.5 * k;
          const path = 21 - 6 * z + (k - 0.5) * 6 + z * (5 * sin(a) + 8 * cos(t - 5 * z));
          const width = 1.4 + (1.6 + 0.92 * sin(a + 2)) * z * 3;
          const dx = (x - path) / width;
          density += exp(-0.5 * dx * dx) * (0.71 + 0.29 * cos(a - 0.4)) * (1 - 0.35 * k);
        }
        const opacity =
          clamp(density) * ease(z * 6) * ease((1 - z) * 1.36) * ease(Math.min(x, w - 1 - x) / 8);
        const p = (y * w + x) * 3;
        bytes[p] = Math.round(252 * opacity);
        bytes[p + 1] = Math.round(226 * opacity);
        bytes[p + 2] = Math.round(181 * opacity);
      }
    }
    frames.push(
      await sharp(bytes, { raw: { width: w, height: h, channels: 3 } })
        .png()
        .toBuffer(),
    );
  }
  await pack('steam', w, h, 8, frames);
}

await reflection();
await tea();
