import { describe, expect, it } from 'vitest';
import { generateExpedition } from '../../expeditions';
import { pierWave, quayWater } from '../outerWater';
import { QuayTide } from '../tide';
import { buildScenery } from '../ruins';
import { STEP } from '../scenery';

describe('Drowned Quay waterline', () => {
  it('carries the crest smoothly around the pier after the first side makes contact', () => {
    const tide = new QuayTide('crossing');
    for (let time = 0; time <= 2200; time += 100) tide.advance(time);
    tide.advance(2299);
    const before = pierWave(tide, 0.4);
    expect(tide.advance(2301)).toBe(true);
    const after = pierWave(tide, 0.4);
    expect(after.width).toBeGreaterThan(0.6);
    expect(after.width).toBeCloseTo(before.width, 2);
    expect(after.retreat).toBeCloseTo(before.retreat, 1);
    for (let time = 2400; time <= 2600; time += 100) tide.advance(time);
    expect(pierWave(tide, 0.4).retreat).toBeLessThan(1);
    expect(pierWave(tide, 0.4).width).toBeGreaterThan(after.width);
  });

  it('tracks sea floors and leaves the submerged crossing legible as the piers move', () => {
    for (const seed of ['theme-harbor', 'south', 'north', 'crossing', 'winter']) {
      const world = generateExpedition({ themeId: 'harbor', seed, collectedFragmentIds: [] });
      const { water, edges } = quayWater(world);
      const sea = buildScenery(world, false, true).floors
        .filter(({ name }) => name.startsWith('tileSea'))
        .map(({ x, y }) => [Math.floor(x / STEP), Math.floor(y / STEP)]);
      expect(water.map(({ x, y }) => [x, y])).toEqual(sea);
      expect(water.some(({ shallow }) => shallow)).toBe(true);

      // Normals point from the centre of each dry face into its wet neighbour.
      const cell = (x: number, y: number) => world.cells[Math.floor(y / STEP)][Math.floor(x / STEP)];
      expect(edges.length).toBeGreaterThan(0);
      expect(edges.every(({ x, y, dx, dy }) => {
        const land = cell(x - dx, y - dy);
        const sea = cell(x + dx, y + dy);
        return land.walkable && land.surface !== 'water' && (!sea.walkable || sea.surface === 'water');
      })).toBe(true);
    }
  });
});
