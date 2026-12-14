import { describe, expect, it } from 'vitest';
import { desktopViewport } from '../viewport';

describe('desktop game viewport', () => {
  it.each([
    [1440, 864, 1440, 864],
    [1440, 900, 1440, 900],
    [1536, 864, 1536, 864],
    [1920, 1080, 1536, 864],
    [3840, 2160, 1536, 864],
    [1024, 768, 1440, 1080],
    [512, 384, 1440, 1080],
    [3440, 1440, 2064, 864],
  ])('frames %i × %i at %i × %i game pixels', (width, height, logicalWidth, logicalHeight) => {
    expect(desktopViewport(width, height)).toEqual({ width: logicalWidth, height: logicalHeight });
  });

  it.each([
    [3840, 1080],
    [320, 560],
    [1123.5, 891.25],
    [1, 1],
    [1, 4320],
    [7680, 1],
  ])('keeps %i × %i bounded and proportional within rounding error', (width, height) => {
    const frame = desktopViewport(width, height);
    expect(frame.width).toBeGreaterThanOrEqual(1);
    expect(frame.height).toBeGreaterThanOrEqual(1);
    expect(frame.width).toBeLessThanOrEqual(2304);
    expect(frame.height).toBeLessThanOrEqual(1296);
    expect(Math.abs(frame.width * height - frame.height * width)).toBeLessThan(Math.max(width, height));
  });

  it('keeps a valid frame if the parent is briefly hidden', () => {
    expect(desktopViewport(0, 0)).toEqual({ width: 1440, height: 864 });
  });
});
