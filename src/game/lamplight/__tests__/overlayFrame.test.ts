import { describe, expect, it } from 'vitest';
import { overlayFrame } from '../overlayFrame';

describe('weather and vignette framing', () => {
  it.each([1, 1.25, 5 / 3, 2.5])('fills the same view at density %f, including after resize', density => {
    for (const [w, h] of [[1536, 864], [2304, 648], [601, 1296]]) {
      const camera = { width: Math.round(w * density), height: Math.round(h * density) };
      const frame = overlayFrame(camera, density);
      expect(Math.abs(frame.width - w)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(frame.height - h)).toBeLessThanOrEqual(0.5);

      // Project the unscrolled top-left and bottom-right around the camera centre.
      const x = (u: number) => camera.width / 2 + (u - camera.width / 2) * density;
      const y = (v: number) => camera.height / 2 + (v - camera.height / 2) * density;
      expect(x(frame.left)).toBeCloseTo(0);
      expect(y(frame.top)).toBeCloseTo(0);
      expect(x(frame.left + frame.width)).toBeCloseTo(camera.width);
      expect(y(frame.top + frame.height)).toBeCloseTo(camera.height);
    }
  });
});
