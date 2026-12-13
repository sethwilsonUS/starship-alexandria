import { describe, expect, it } from 'vitest';
import { describeShip, shipBayCount, shipBayFill, shipView } from '../ship';

describe('The growing orbital library', () => {
  it('changes light with recovery, without a timer or save migration', () => {
    expect([0, 2, 3, 6, 9, 12, 155].map((n) => shipView(n).phase)).toEqual([
      'sunrise',
      'sunrise',
      'day',
      'sunset',
      'night',
      'sunrise',
      'night',
    ]);
    expect(describeShip(0)).toContain('Sunrise');
    expect(describeShip(9)).toContain('aurora');
    expect(shipView(-42)).toEqual(shipView(0));
    expect(shipView(NaN)).toEqual(shipView(0));
  });

  it.each([
    [7, 'manuscript', 'restored manuscript'],
    [21, 'port', 'left window'],
    [42, 'starboard', 'Two domed galleries'],
    [84, 'bridge', 'vaulted bridge'],
    [147, 'dome', 'Dome of the Index'],
  ] as const)('shows and describes the change at %i fragments', (at, stage, feature) => {
    expect(shipView(at - 1)[stage]).toBe(false);
    expect(describeShip(at - 1)).not.toContain(feature);
    expect(shipView(at)[stage]).toBe(true);
    expect(describeShip(at)).toContain(feature);
    expect(shipView(1000)[stage]).toBe(true);
  });

  it('keeps filling browsable bays after all gallery lamps have come on', () => {
    expect(shipView(167).lamps).toBe(0);
    expect(describeShip(168)).toContain('1 reading lamp is lit');
    expect(describeShip(210)).toContain('2 reading lamps are lit');
    expect(shipView(1000).lamps).toBe(20);
    expect(shipView(10000).lamps).toBe(20);
    expect(shipBayCount(10000)).toBe(477);
    expect(shipBayFill(10000, 476)).toBe(4);
  });
});
