import { describe, expect, it } from 'vitest';
import { DENSITY, desktopViewport, renderDensity, setRenderDensity } from '../viewport';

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

describe('experimental drawing buffers', () => {
  it.each([
    ['enhanced', 1920, 1080],
    ['ultra', 2560, 1440],
  ] as const)('%s at 16:9 is independent of CSS size', (mode, width, height) => {
    for (const [w, h] of [[640, 360], [1920, 1080], [3840, 2160]]) {
      expect(desktopViewport(w, h, DENSITY[mode])).toEqual({ width, height });
    }
  });

  it.each([DENSITY.enhanced, DENSITY.ultra])('retains framing at density %f', (density) => {
    for (const [w, h] of [[0, 0], [512, 384], [997, 561], [3840, 1080], [375, 900], [7680, 1]]) {
      const base = desktopViewport(w, h);
      const frame = desktopViewport(w, h, density);
      expect(Math.abs(frame.width / density - base.width)).toBeLessThan(1);
      expect(Math.abs(frame.height / density - base.height)).toBeLessThan(1);
      expect(frame.width).toBeLessThanOrEqual(3840);
      expect(frame.height).toBeLessThanOrEqual(2160);
    }
  });

  it('does not pass a launch choice to a new game instance', () => {
    const first = {} as Phaser.Game;
    setRenderDensity(first, DENSITY.ultra);
    expect(renderDensity(first)).toBe(DENSITY.ultra);
    expect(renderDensity({} as Phaser.Game)).toBe(1);
  });
});
