import { describe, expect, it } from 'vitest';
import { QuayTide } from '../tide';
import { surface } from '../channel';

describe('a swell reaching the Quay', () => {
  it('uses the arriving crest for contact and sound, then makes a fresh approach', () => {
    const tide = new QuayTide('landing');
    const strikes: number[] = [];
    for (let ms = 0; ms < 60000; ms += 33) {
      const pan = tide.approachingPan;
      const height = tide.approachingStrength;
      if (!tide.advance(ms)) continue;
      expect(tide.age).toBeLessThan(0.0331);
      expect(tide.pan).toBe(pan);
      expect(tide.strength).toBe(height);
      expect(tide.until).toBeGreaterThan(3);
      expect(tide.until).toBeLessThan(5);
      strikes.push(ms);
    }
    expect(strikes[0]).toBe(2310);
    expect(strikes.length).toBeGreaterThan(11);
    expect(new Set(strikes.slice(1).map((at, i) => at - strikes[i])).size).toBeGreaterThan(3);
  });

  it('does not replay missed contacts after a stall or background tab', () => {
    const tide = new QuayTide('two');
    expect(tide.advance(18000)).toBe(false);
    expect(tide.advance(180000)).toBe(false);
    expect(tide.seconds).toBeCloseTo(0.1);
    expect(tide.advance(180000)).toBe(false);
    expect(tide.advance(179999)).toBe(false);
    expect(tide.seconds).toBeCloseTo(0.1);
  });

  it('keeps dry masonry out of the water when sampling a neighbouring row', () => {
    const tide = new QuayTide('seawall');
    const base = new Uint8ClampedArray(4 * 600 * 100);
    const mask = new Uint8ClampedArray(base.length);
    const out = new Uint8ClampedArray(base.length);
    const p = (600 * 40 + 192) * 4;
    base.fill(255);
    base.fill(0, p, p + 4);
    mask.fill(255, p, p + 4);
    const light = new Set<number>();
    for (let time = 0; time < 2400; time += 40) {
      tide.advance(time);
      surface(base, mask, out, tide);
      expect(out[p + 3]).toBeGreaterThan(0);
      expect(out[p + 600 * 4 + 3]).toBe(0);
      expect(out[p + 1]).toBeLessThan(100);
      light.add(out[p + 1]);
    }
    expect(light.size).toBeGreaterThan(5);
  });
});
