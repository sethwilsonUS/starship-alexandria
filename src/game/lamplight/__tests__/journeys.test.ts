import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generateExpedition } from '../../expeditions/generateExpedition';
import { buildScenery } from '../ruins';
import neighborhoods from '../../../../public/lamplight/ruins/neighborhoods.json';
import { center, STEP } from '../scenery';

const frames = new Set(
  ['frames', 'journeys', 'aftermath', 'neighborhoods'].flatMap((name) =>
    Object.keys(JSON.parse(readFileSync('public/lamplight/ruins/' + name + '.json', 'utf8'))),
  ),
);

describe('expedition scenery', () => {
  for (const [themeId, landmark] of [
    ['harbor', 'beacon'],
    ['theatre', 'stage'],
    ['observatory', 'dome'],
    ['caravan', 'cistern'],
    ['school', 'chalkMap'],
    ['library', 'branchWindow'],
    ['rec', 'scoreboard'],
    ['depot', 'locomotive'],
  ] as const) {
    it(`uses valid atlas frames and covers every walkable ${themeId} cell`, () => {
      for (const seed of ['winter', 'meridian', 'high tide']) {
        const world = generateExpedition({ seed, themeId, collectedFragmentIds: [] });
        const before = JSON.stringify(world);
        const art = buildScenery(world);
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

  it.each([
    ['school', 'chalkMap'],
    ['library', 'branchWindow'],
    ['rec', 'scoreboard'],
    ['depot', 'locomotive'],
    ['depot', 'bookedSolid'],
  ] as const)('keeps the %s %s facade behind the navigation boundary', (themeId, landmark) => {
    for (const seed of ['theme-' + themeId, 'paperback-76', 'winter']) {
      const world = generateExpedition({ seed, themeId, collectedFragmentIds: [] });
      const { walls, lights, details } = buildScenery(world);
      const faces = walls.filter(({ name }) => name === landmark);
      expect(faces).toHaveLength(1);
      const [{ x, y, scale }] = faces;
      const { h, oy } = neighborhoods[landmark];
      const shop = world.zones.find(({ kind }) => kind === 'newsstand');
      const column = landmark === 'bookedSolid' ? shop!.center.x : world.spawn.x;
      const firstRow = landmark === 'bookedSolid' ? shop!.bounds.y1 : world.spawn.y - 2;
      expect(x).toBe(center(column));
      expect(y + (h - oy - 2) * scale).toBeCloseTo(STEP * firstRow - 4);
      expect(lights.some((p) => Math.hypot(p.x - x, p.y - y) < 215)).toBe(true);
      for (let offset = -2; offset <= 2; offset++) {
        for (let row = firstRow - 1; row >= Math.floor((y - oy * scale) / STEP); row--) {
          expect(world.cells[row][column + offset].walkable).toBe(false);
        }
      }
      if (landmark === 'bookedSolid') {
        const counter = details.find(({ name }) => name === 'cashbox');
        expect(counter).toMatchObject({ x, y: center(firstRow + 1), solid: true });
      }
    }
  });

  it.each(['school', 'library', 'rec', 'depot'] as const)(
    'breaks up adjacent copies of the same wall bay at the %s entrance',
    (themeId) => {
      const seen = new Set<string>();
      for (let i = 0; i < 12; i++) {
        const world = generateExpedition({
          seed: 'wall-' + i,
          themeId,
          collectedFragmentIds: [],
        });
        const { walls } = buildScenery(world);
        const { x1, x2 } = world.zones[0].bounds;
        const sill = center(world.spawn.y) - 2.5 * STEP;
        const bays = walls.filter(
          ({ x, y, name }) =>
            x >= center(x1) &&
            x <= center(x2) &&
            Math.abs(y - sill) < STEP / 2 &&
            /^((lockers|stands|stacks)[01]|carriage|ticketWindow)$/.test(name),
        );
        for (const bay of bays) {
          seen.add(bay.name);
          expect(
            bays.some(
              (other) =>
                other !== bay && other.name === bay.name && Math.abs(other.x - bay.x) < STEP * 3,
            ),
          ).toBe(false);
        }
      }
      expect(seen.size).toBeGreaterThanOrEqual(2);
    },
  );
});
