import { describe, expect, it } from 'vitest';
import { TILE } from '@/data/tilesets';
import { EXPEDITION_THEME_IDS, expeditionToTilemap, generateExpedition } from '../../expeditions';
import { resolveDirectionalMove } from '../../player/playerContract';
import { coord, neighbors, routesFrom } from '../../player/routes';
import { buildScenery } from '../ruins';
import { STEP } from '../scenery';

describe('surface furniture', () => {
  it.each(EXPEDITION_THEME_IDS)('keeps the painted bases and routes aligned in %s', (themeId) => {
    const world = generateExpedition({ themeId, seed: 'lamplight-823', collectedFragmentIds: [] });
    const art = buildScenery(world);
    const { navigation, walls } = expeditionToTilemap(world);
    const props = world.entities.filter((e) => e.kind === 'prop' && e.blocksMovement);
    const bases = new Set(props.map((e) => coord(e.position)));
    const routes = routesFrom(world.spawn, navigation, []);
    expect(bases.size).toBeGreaterThan(0);

    // Look at actual stamps too, so a new desk painted outside the entity
    // pass cannot silently turn into a walkable part of the floor.
    const solidFrames = new Set([
      'desk',
      'cabinet',
      'lab',
      'telescope',
      'sphere',
      'pew',
      'stand',
      'seedbank',
      'owl',
      'crate',
      'bookBox',
      'seat',
      'wardrobe',
      'harp',
      'dyeVat',
      'waterJar',
      'stove',
    ]);
    const drawn = new Set(
      art.details
        .filter((stamp) => stamp.solid)
        .map(({ x, y }) => coord({ x: Math.floor(x / STEP), y: Math.floor(y / STEP) })),
    );
    expect(drawn).toEqual(bases);
    const stamps = art.details.filter(({ name }) => solidFrames.has(name));
    expect(stamps.length).toBeGreaterThan(0);
    for (const stamp of stamps) {
      const base = { x: Math.floor(stamp.x / STEP), y: Math.floor(stamp.y / STEP) };
      expect(bases.has(coord(base)), stamp.name).toBe(true);
    }
    for (const { position } of props) {
      expect(walls[position.y][position.x]).toBe(TILE.EMPTY);
      expect(routes.to(position)).toBeNull();
    }
    const anchors = [world.vault, ...world.entities.filter((e) => e.kind === 'npc')];
    for (const anchor of anchors) {
      expect(neighbors(anchor.position).some((p) => bases.has(coord(p)))).toBe(false);
    }
  });

  it('stops a keyboard step at both sizes of desk and lets the archivist cross loose paper', () => {
    const world = generateExpedition({
      themeId: 'scriptorium',
      seed: 'lamplight-823',
      collectedFragmentIds: [],
    });
    const props = world.entities.filter((e) => e.kind === 'prop');
    for (const propId of ['writing-desk', 'desk', 'paper-debris']) {
      const target = props.find((e) => e.propId === propId);
      if (!target) throw new Error('Expected ' + propId + ' on this seed');
      const from = neighbors(target.position);
      const index = from.findIndex(
        (p) =>
          world.cells[p.y]?.[p.x]?.walkable &&
          coord(world.vault.position) !== coord(p) &&
          !world.entities.some((e) => e.blocksMovement && coord(e.position) === coord(p)),
      );
      expect(index).toBeGreaterThanOrEqual(0);
      const direction = (['down', 'left', 'up', 'right'] as const)[index];
      const result = resolveDirectionalMove(
        { position: from[index], direction },
        {
          width: world.width,
          height: world.height,
          cellAt: ({ x, y }) => world.cells[y]?.[x],
          blockedEntityIdsAt: (p) =>
            props.filter((e) => e.blocksMovement && coord(e.position) === coord(p)).map((e) => e.id),
        },
      );
      if (propId === 'paper-debris')
        expect(result).toMatchObject({ type: 'movement.succeeded', to: target.position });
      else
        expect(result).toMatchObject({ type: 'movement.blocked', reason: 'entity', entityIds: [target.id] });
    }
  });
});
