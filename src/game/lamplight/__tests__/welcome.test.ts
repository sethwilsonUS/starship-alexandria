import { describe, expect, it } from 'vitest';
import { SAUCER_MS, kitFrame, npcFrame, npcPortrait, welcomeFrame } from '../cast';

describe('the crew on the return journey', () => {
  it('lowers the cup through the same grip and taps the saucer after the book lands', () => {
    const kit = (ms: number) => welcomeFrame('kit', ms, false);
    const frames = Array.from({ length: 261 }, (_, i) => kit(i * 10));
    const lift = Array.from({ length: 18 }, (_, i) => i + 24);
    expect(frames.filter((frame, i) => frame !== frames[i - 1])).toEqual([...lift, ...lift.slice(0, -1).reverse()]);
    expect(kit(1810)).toBeGreaterThan(33);
    expect(kit(SAUCER_MS - 1)).toBe(34);
    expect(kit(SAUCER_MS)).toBe(33);
    expect(kit(2610)).toBeLessThan(24);
  });

  it('keeps the returned thimble in the portrait, the still poses and every step of the welcome', () => {
    expect(npcPortrait('kit')).toBe('/lamplight/cast/kit.png');
    expect(npcPortrait('kit', true)).toBe('/lamplight/cast/kit-thimble.png');
    expect(npcPortrait('felix', true)).toBe(npcPortrait('felix'));
    expect(kitFrame(npcFrame('kit', 1700, true), true)).toBe(42);
    expect(kitFrame(welcomeFrame('kit', 1700, true), true)).toBe(83);
    for (let ms = 0; ms < 6200; ms += 30) {
      const frame = welcomeFrame('kit', ms, false);
      expect(kitFrame(frame, false)).toBe(frame);
      expect(kitFrame(frame, true)).toBe(frame + 42);
    }
  });

  it('keeps Felix listening through the return scan, then brings his cards back out', () => {
    expect(welcomeFrame('felix', 1060, false)).toBe(24);
    expect(welcomeFrame('felix', SAUCER_MS, false)).toBe(34);
    expect(welcomeFrame('felix', 2610, false)).toBeLessThan(24);
  });

  it('holds the offered cup and the released earpiece indefinitely in reduced motion', () => {
    for (const elapsed of [0, 300, 1100, SAUCER_MS, 300_000]) {
      expect(welcomeFrame('kit', elapsed, true)).toBe(41);
      expect(welcomeFrame('felix', elapsed, true)).toBe(34);
    }
  });
});
