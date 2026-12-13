import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generateExpedition } from '../../expeditions/generateExpedition';
import { JourneyScenery } from '../journeys';
import { center } from '../scenery';

const frames = new Set(
  ['frames', 'journeys', 'aftermath'].flatMap((name) =>
    Object.keys(JSON.parse(readFileSync('public/lamplight/ruins/' + name + '.json', 'utf8'))),
  ),
);

describe('expedition scenery', () => {
  for (const [themeId, landmark] of [
    ['harbor', 'beacon'],
    ['theatre', 'stage'],
    ['observatory', 'dome'],
    ['caravan', 'cistern'],
  ] as const) {
    it(`uses valid atlas frames and covers every walkable ${themeId} cell`, () => {
      for (const seed of ['winter', 'meridian', 'high tide']) {
        const world = generateExpedition({ seed, themeId, collectedFragmentIds: [] });
        const before = JSON.stringify(world);
        const art = new JourneyScenery(world, themeId);
        expect(JSON.stringify(world)).toEqual(before);
        expect(art.walls.filter((s) => s.name === landmark)).toHaveLength(1);
        const stamps = [...art.floors, ...art.inlay, ...art.details, ...art.walls];
        expect(stamps.filter(({ name }) => !frames.has(name))).toEqual([]);
        const tiled = new Set(art.floors.map(({ x, y }) => `${x},${y}`));
        const gaps = world.cells.flatMap((row, y) =>
          row.filter((cell, x) => cell.walkable && !tiled.has(`${center(x)},${center(y)}`)),
        );
        expect(gaps).toEqual([]);
      }
    });
  }
});
