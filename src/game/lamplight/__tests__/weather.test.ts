import { describe, expect, it } from 'vitest';
import { generateExpedition } from '../../expeditions';
import { buildScenery } from '../ruins';
import { STEP, roofLeak } from '../scenery';

describe('theatre runoff', () => {
  it('lands below the torn curtain without stacking another remnant over the pool', () => {
    let pools = 0;
    for (const seed of ['winter', 'meridian', 'high tide', 'theme-theatre', 'last night']) {
      const world = generateExpedition({ seed, themeId: 'theatre', collectedFragmentIds: [] });
      const leak = roofLeak(world);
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
    expect(roofLeak(world)).toBeNull();
  });
});

it('leaves a wet patch and loose papers between the upturned desks in Room Twelve', () => {
  for (const seed of ['continuity-school', 'theme-school', 'winter', 'paperback-76']) {
    const world = generateExpedition({ seed, themeId: 'school', collectedFragmentIds: [] });
    const room = world.zones.find(({ kind }) => kind === 'classroom')!;
    const desks = world.entities.flatMap((e) =>
      e.kind === 'prop' && e.zoneId === room.id && e.blocksMovement ? [e.propId] : [],
    );
    expect(desks).toContain('overturnedDesk');
    expect(desks).toContain('crookedDesk');
    const leak = roofLeak(world)!;
    expect(world.cells[leak.row][leak.col].zoneId).toBe(room.id);
    expect(world.entities.some(({ position }) =>
      position.x === leak.col && position.y === leak.row,
    )).toBe(false);
    const art = buildScenery(world);
    expect(art.inlay).toContainEqual(expect.objectContaining({ name: 'tidemark1', x: leak.x, y: leak.y }));
    expect(art.details.some((piece) => piece.name === 'dampPapers' && !piece.solid)).toBe(true);
  }
});
