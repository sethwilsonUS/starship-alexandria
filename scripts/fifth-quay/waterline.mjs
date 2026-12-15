// Project the Blender foreground pass into the bottom half of the landing.
// Red = exposed water. Green = distance below the hull or stonework.
// Blue = distance above the lower pier. Each texel is two painting pixels.
import sharp from 'sharp';

const width = 600, height = 100;
const file = '.asset-cache/fifth/harbour/master/foreground.png';
const foreground = await sharp(file).resize(800, 200).extract({ left: 100, top: 100, width, height })
  .greyscale().raw().toBuffer();
const data = Buffer.alloc(width * height * 3);
const wet = (x, y) => foreground[y * width + x] < 30;
const fade = n => Math.min(1, Math.max(0, n));
for (let x = 1; x < width - 1; x++) {
  let shore = -255;
  let solid = 0;
  for (let y = 0; y < height; y++) {
    if (!wet(x, y)) {
      solid++;
      continue;
    }
    // Mooring lines occlude the surface but never break a wave.
    if (solid >= 6 && y >= 56 && y < 90) shore = y;
    solid = 0;
    const i = (y * width + x) * 3;
    const plane = Math.min(fade(x / 66), fade((width - x) / 66), fade((height - y) / 7));
    const far = x > 182 && x < 387 ? 5 : 0;
    const clear = wet(x, y - 1) && wet(x, y + 1) && wet(x - 1, y) && wet(x + 1, y);
    data[i] = Math.round(plane * fade((y - far) / 8) * (clear ? 255 : 48));
    data[i + 1] = Math.min(255, y - shore);
    data[i + 2] = x > 78 && x < 519 && y <= 91 ? 91 - y : 255;
  }
}
await sharp(data, {raw: {width, height, channels: 3}})
  .webp({lossless: true, effort: 6}).toFile('public/fifth/waterline.webp');
