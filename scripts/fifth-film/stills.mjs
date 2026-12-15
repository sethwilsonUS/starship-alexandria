import { execFileSync } from 'node:child_process';
import sharp from 'sharp';

for (const [slug, index] of Object.entries({ binding: 32, blind: 137, crossing: 271, answer: 376 })) {
  const data = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-ss',
      (index / 30).toFixed(6),
      '-i',
      '.asset-cache/fifth/film/picture.mp4',
      '-frames:v',
      '1',
      '-f',
      'image2pipe',
      '-vcodec',
      'png',
      '-',
    ],
    { maxBuffer: 16 << 20 },
  );
  await sharp(data)
    .resize(1280)
    .webp({ quality: 90 })
    .toFile('public/fifth/film/' + slug + '.webp');
}
