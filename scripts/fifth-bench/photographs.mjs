// The drawings already live in the catalogue. Keep the couple and the ship exactly as drawn.
import sharp from 'sharp';
import fs from 'node:fs';

const target = '.asset-cache/fifth/bench/inserts';
fs.mkdirSync(target, { recursive: true });
const source = (id) => fs.readFileSync('public/lamplight/keepsakes/artifact-' + id + '.svg', 'utf8');
const locket = source('locket').replace('rotate(-5 120 130)', 'rotate(0)');
for (const [side, x] of [
  ['left', 68],
  ['right', 172],
]) {
  const plate = locket.replace(
    'viewBox="0 0 240 240" width="240" height="240"',
    'viewBox="' + (x - 40) + ' 82 80 102" width="640" height="816"',
  );
  await sharp(Buffer.from(plate))
    .modulate({ saturation: 0.62 })
    .png()
    .toFile(target + '/' + side + '.png');
}
const sheet =
  source('drawing')
    .replace('rotate(-7 120 120)', 'rotate(0)')
    .split('<g transform="rotate(21 56 156)">')[0]
    .trimEnd() + '</svg>';
const art = sheet.replace(
  'viewBox="0 0 240 240" width="240" height="240"',
  'viewBox="36 28 166 176" width="996" height="1056"',
);
await sharp(Buffer.from(art))
  .png()
  .toFile(target + '/ship.png');
