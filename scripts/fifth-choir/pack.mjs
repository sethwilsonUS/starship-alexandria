// The blue ID channel identifies solid masonry. Flood the outside from the
// edges so that the roofs in the lancets and both handles stay visible.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const [, , source, destination = 'public/fifth/choir', profile] = process.argv;
await fs.mkdir(destination, { recursive: true });
const { data: image, info: { width, height } } =
  await sharp(path.join(source, 'screen.png')).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const mask = await sharp(path.join(source, 'masks.png')).removeAlpha().raw().toBuffer();
const count = width * height;
const outside = new Uint8Array(count);
const queue = new Uint32Array(count);
let end = 0;
function visit(i) {
  if (!outside[i] && mask[3 * i + 2] < 127) {
    outside[i] = 1;
    queue[end++] = i;
  }
}
for (let i = 0; i < width; i++) visit(i);
for (let i = 0; i < end; i++) {
  const j = queue[i];
  if (j >= width) visit(j - width);
  if (j < count - width) visit(j + width);
  if (j % width > 0) visit(j - 1);
  if (j % width !== width - 1) visit(j + 1);
}

const plate = Buffer.alloc(count * 4);
const ink = [6, 13, 27];
const unit = (n) => Math.min(1, Math.max(0, n));
const ramp = (n) => unit(n) ** 2 * (3 - 2 * unit(n));
const clamp = (v) => Math.round(255 * unit(v / 255));
const size = width / 880;
const shine = await sharp(image, { raw: { width, height, channels: 3 } })
  .linear(1.9, -220).blur(12 * size).raw().toBuffer();
for (let i = 0; i < count; i++) {
  const x = (i % width) / size;
  const y = Math.floor(i / width) / size;
  const facade = mask[3 * i + 2] / 255;
  const edge = ramp(Math.min(x, 880 - x) / 39) * ramp(y / 33);
  const sky = profile === 'sill' && x > 127 && x < 753 && outside[i]
    ? 1 - ramp((y - 14 - ((x - 440) / 290) ** 2 * 100) / 78)
    : outside[i];
  for (let c = 0; c < 3; c++) {
    const color = image[i * 3 + c];
    const glint = shine[i * 3 + c] * 0.35;
    const lit = (color + glint - 55) * (1.07 + facade * 0.05) + 55;
    plate[i * 4 + c] = clamp(ink[c] + (lit - ink[c]) * edge * (1 - sky));
  }
  plate[i * 4 + 3] = 255;
}
await sharp(plate, { raw: { width, height, channels: 4 } })
  .resize(Math.min(width, 1320)).removeAlpha().webp({ quality: 93, smartSubsample: true, effort: 6 })
  .toFile(path.join(destination, 'screen.webp'));

// Light from five staggered columns of lozenges. The cloud's moving edge
// is sampled independently for the missing panes and the intact window.
const colors = ['#a286f1', '#f26497', '#398de8', '#ffc572', '#3653aa'];
for (const side of ['west', 'east']) {
  const glass = [];
  for (let i = -2; i <= 2; i++) {
    for (let j = 0; j < 7; j++) {
      const v = 0.79 + 0.435 * j + 0.217 * Math.abs(i % 2);
      if (v > 3.49 - Math.abs(i) * 0.32 || (side === 'west' && j > 3 && i < 1)) continue;
      const x = 50 + 21 * i + 18 * v;
      const y = 52 * v - 11;
      const color = colors[(10 + 2 * i + j + Math.floor(j / 2)) % 5];
      glass.push(`<path d="M${x},${y}l7,-10l8,10l-7,10z" fill="${color}"/>`);
    }
  }
  const svg = `<svg width="160" height="192" xmlns="http://www.w3.org/2000/svg">${glass.join('')}</svg>`;
  await sharp(Buffer.from(svg)).blur(2.5).webp({ quality: 92, effort: 6 })
    .toFile(path.join(destination, side + '.webp'));
}
