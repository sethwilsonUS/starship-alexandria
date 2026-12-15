import { describe, expect, it } from 'vitest';
import { generateExpedition } from '../../expeditions';
import { beaconSweep, lampPosition, procession, windows } from '../fifthLight';
import { schoolPosition } from '../island';
import { buildScenery } from '../ruins';
import { STEP } from '../scenery';

describe('The Drowned Quay', () => {
  it('holds the fifth window, descends the stairs, disappears and hurries back', () => {
    expect(windows).toHaveLength(5);
    const lamp = (time: number) => lampPosition(procession(time));
    expect(lamp(10)).toEqual({ x: windows[4], y: 246, visible: 1 });
    expect(lamp(14).y).toBeGreaterThan(lamp(10).y);
    expect(lamp(15).visible).toBe(0);
    expect(lamp(23).visible).toBe(0);
    expect(lamp(24).visible).toBe(1);
    expect(lamp(26)).toEqual(lamp(10));
    expect(lamp(32)).toEqual(lamp(0));
  });

  it('sweeps above the windows, dies away and holds still under reduced motion', () => {
    const samples = Array.from({ length: 201 }, (_, i) => beaconSweep(i / 10, false));
    expect(Math.min(...samples.map(s => s.brightness))).toBe(0);
    expect(Math.max(...samples.map(s => s.brightness))).toBeGreaterThan(0.5);
    for (const { tilt } of samples) {
      expect(Math.abs(tilt)).toBeLessThan(0.12);
      // The farthest window is the one closest to the beam's lower edge.
      const distance = 1044 - (560 + windows[0] * 0.45);
      const bottom = 124 + distance * (0.5 * 91 / 765 - Math.tan(tilt));
      expect(bottom).toBeLessThan(59 + 220 * 0.45);
    }
    expect(beaconSweep(12, true)).toEqual(beaconSweep(0, true));
  });

  it('clears the entire approach and keeps the old beacon as a fallback', () => {
    for (const seed of ['theme-harbor', 'light-2', 'light-3', 'silk-3']) {
      const world = generateExpedition({ seed, themeId: 'harbor', collectedFragmentIds: [] });
      const { x, y } = schoolPosition(world)!;
      expect(y + 400).toEqual((world.spawn.y - 2) * STEP);
      expect(world.entities.some(({ position: p }) =>
        Math.abs((p.x + 0.5) * STEP - x) < 600 && p.y * STEP >= y && p.y * STEP < y + 400)).toBe(false);
      expect(buildScenery(world).walls.some(s => s.name === 'beacon')).toBe(true);
      expect(buildScenery(world, false, true).walls.some(s => s.name === 'beacon')).toBe(false);
      world.cells[world.spawn.y - 7][world.spawn.x - 7].walkable = true;
      expect(schoolPosition(world)).toBeUndefined();
    }
  });
});
