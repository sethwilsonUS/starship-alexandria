import { describe, expect, it } from 'vitest';
import { generateExpedition } from '../../expeditions';
import { stageLeak } from '../journeys';
import { buildScenery } from '../ruins';
import { STEP } from '../scenery';

describe('theatre runoff', () => {
  it('lands below the torn curtain without stacking another remnant over the pool', () => {
    let pools = 0;
    for (const seed of ['winter', 'meridian', 'high tide', 'theme-theatre', 'last night']) {
      const world = generateExpedition({ seed, themeId: 'theatre', collectedFragmentIds: [] });
      const leak = stageLeak(world);
      if (!leak) continue;
      const art = buildScenery(world);
      const box = art.walls.find(
        (stamp) =>
          stamp.name === 'boxSeat1' &&
          leak.x > stamp.x &&
          leak.x - stamp.x < STEP &&
          leak.y > stamp.y &&
          leak.y - stamp.y <= STEP,
      );
      expect(box, seed).toBeDefined();
      const deposits = [...art.inlay, ...art.details].filter(
        ({ x, y }) => Math.floor(x / STEP) === leak.col && Math.floor(y / STEP) === leak.row,
      );
      expect(deposits, seed).toMatchObject([{ name: 'tidemark1', x: leak.x, y: leak.y }]);
      pools++;
    }
    expect(pools).toBeGreaterThan(0);
  });

  it('defers to an interactable on that tile', () => {
    const world = generateExpedition({ seed: 'winter', themeId: 'theatre', collectedFragmentIds: [] });
    const position = { x: world.spawn.x + 4, y: world.spawn.y - 2 };
    world.entities.push({
      id: 'map',
      kind: 'map',
      zoneId: world.zones[0].id,
      position,
      blocksMovement: false,
    });
    expect(stageLeak(world)).toBeNull();
  });
});
