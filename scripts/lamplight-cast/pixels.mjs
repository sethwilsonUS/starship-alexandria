import { createHash } from 'node:crypto';
import sharp from 'sharp';

/** WebP may discard hidden RGB where alpha is zero. Keep every other
 * channel, including partially transparent ink and the lantern halo. */
export async function rgbaHash(bytes) {
  const pixels = await sharp(bytes).ensureAlpha().raw().toBuffer();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
  }
  return createHash('sha256').update(pixels).digest('hex');
}
