import { describe, expect, it } from 'vitest';
import { celTints, characterLight } from '../characterLight';

const at = { x: 600, y: 400 };
const candle = { ...at, x: at.x + 64, color: 0xff9e38, intensity: 1, radius: 208 };

describe('character lighting', () => {
  it('faces the light toward the sunlit observation window', () => {
    const morning = characterLight('sunrise', 'wood', at, []);
    const evening = characterLight('sunset', 'wood', at, []);
    expect(morning.dx).toBeLessThan(0);
    expect(evening.dx).toBeGreaterThan(0);
    expect(morning.dy).toBeLessThan(0);
    expect(evening.dy).toEqual(morning.dy);
    expect(morning.tint).not.toEqual(evening.tint);
  });

  it('uses both local fixtures and the approaching archivist’s lantern', () => {
    const base = characterLight('gardens', 'stone', at, []);
    const lit = characterLight('gardens', 'stone', at, [candle]);
    const held = characterLight('gardens', 'stone', at, [], candle);
    expect(base.dx).toBeLessThan(0);
    expect(lit.dx).toBeGreaterThan(0);
    expect(held.dx).toBeGreaterThan(0);
    expect(lit.tint).not.toEqual(base.tint);
    const far = { ...candle, x: at.x + 240 };
    expect(characterLight('gardens', 'stone', at, [far], far)).toEqual(base);
  });

  it('shortens the shadow when standing directly over a light', () => {
    const glow = characterLight('day', 'transporter', at, [{ ...candle, ...at }]);
    const unlit = characterLight('day', 'transporter', at, []);
    expect(Math.hypot(glow.dx, glow.dy)).toBeLessThan(Math.hypot(unlit.dx, unlit.dy));
  });

  it('lights the sleeve nearest a lamp while retaining legible eyes and ink on the far side', () => {
    const base = characterLight('night', 'wood', at, []);
    const near = characterLight('night', 'wood', at, [candle]);
    const [tl, tr, bl, br] = celTints(near);
    expect(near.exposure).toBeGreaterThan(base.exposure);
    expect(tr >> 16).toBeGreaterThan(tl >> 16);
    expect(celTints(near, true)).toEqual([tr, tl, br, bl]);
    for (const sample of [base, near, characterLight('theatre', 'stone', at, [candle])]) {
      for (const tint of celTints(sample)) {
        for (const channel of [16, 8, 0]) expect((tint >> channel) & 255).toBeGreaterThanOrEqual(192);
      }
    }
  });

  it('changes gradually while crossing a beam, including at its radius', () => {
    let last = celTints(characterLight('observatory', 'stone', at, []));
    for (let x = candle.x - candle.radius; x <= candle.x + candle.radius; x += 4) {
      const next = celTints(characterLight('observatory', 'stone', { ...at, x }, [candle]));
      for (let i = 0; i < 4; i++) {
        for (const shift of [0, 8, 16]) {
          const delta = ((last[i] >> shift) & 255) - ((next[i] >> shift) & 255);
          expect(Math.abs(delta)).toBeLessThan(9);
        }
      }
      last = next;
    }
  });

  it('reflects the ground on the lower hem independently of the key light', () => {
    const stone = characterLight('harbor', 'stone', at, [candle]);
    const water = characterLight('harbor', 'water', at, [candle]);
    expect(stone.bounce).not.toEqual(water.bounce);
    expect({ ...stone, bounce: water.bounce }).toEqual(water);
  });
});
