import { describe, expect, it } from 'vitest';
import neighborhood from '../../../../public/lamplight/ruins/neighborhoods.json';
import salvage from '../../../../public/lamplight/ruins/aftermath.json';
import { generateExpedition } from '../../expeditions';
import { buildScenery } from '../ruins';

const pieces = { ...neighborhood, ...salvage };

describe('close-up scenery', () => {
  it('keeps the original perch geometry and places extra texels inside each frame', () => {
    expect(neighborhood.returnCart).toMatchObject({ w: 88, h: 79, ox: 44, oy: 59, density: 3 });
    expect(neighborhood.armchair).toMatchObject({ w: 64, h: 87, ox: 32, oy: 61, density: 2 });
    expect(neighborhood.terminal).toMatchObject({ w: 84, h: 80, ox: 42, oy: 60, density: 2 });
    expect(neighborhood.checkoutTerminal).toMatchObject({ w: 96, h: 84, ox: 48, oy: 60, density: 2 });
    // The shared close-up art is restricted to foreground pieces.
    for (const [name, frame] of Object.entries(pieces)) {
      if (name.startsWith('tile')) expect(frame).not.toHaveProperty('density');
    }
  });

  it('carries detailed arrival pieces for every site', () => {
    for (const name of [
      'press', 'bell', 'planetarium', 'wheelbarrow', 'school', 'piano', 'chronometer', 'spices',
      'scienceFair', 'returnCart', 'ballCart', 'baggageCart',
    ] as const) {
      expect(pieces[name].density, name).toBeGreaterThanOrEqual(2);
    }
  });

  it.each([
    ['library', 'returnCart', 36, 15],
    ['library', 'bookTruck', 31, 11],
    ['rec', 'ballCart', 36, 18.5],
    ['depot', 'baggageCart', 40.5, 17.5],
  ] as const)('plants both %s %s wheels in the same places as the model', (themeId, model, dx, dy) => {
    for (const seed of ['theme-' + themeId, 'winter', 'steady-lantern']) {
      const world = generateExpedition({ themeId, seed, collectedFragmentIds: [] });
      const { shadow, details } = buildScenery(world);
      const carts = details.filter((item) => item.name === model);
      expect(carts.length, seed).toBeGreaterThan(0);
      for (const { x, y, scale } of carts) {
        for (const side of [-1, 1]) {
          const tire = { x: x + side * dx * scale, y: y + dy * scale };
          const contact = shadow.find((image) => image.x === tire.x &&
            Math.abs(image.y - tire.y) <= 2 * scale && image.w <= 24 * scale);
          expect(contact, seed).toBeDefined();
        }
      }
    }
  });
});
