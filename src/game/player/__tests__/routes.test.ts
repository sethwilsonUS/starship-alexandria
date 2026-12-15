import { generateExpedition, expeditionToTilemap } from '@/game/expeditions';
import { describe, it, expect } from 'vitest';
import { routesFrom } from '../routes';
import type { Interactive } from '@/types/game';
import { TILE } from '@/data/tilesets';
const f = TILE.EMPTY,
  w = TILE.WALL;
const npc: Interactive = { id: 'eli', type: 'npc', gridX: 2, gridY: 0, interactionRange: 'adjacent' };
const origin = { x: 0, y: 0 };
describe('recovered field chart', () => {
  it('finishes on a tile owned by the selected zone at the cathedral crossing', () => {
    const map = generateExpedition({ themeId: 'cathedral', seed: 'crossing', collectedFragmentIds: [] });
    const { rooms, walls } = expeditionToTilemap(map);
    const index = routesFrom(map.spawn, walls, []);
    for (const room of rooms) {
      const path = index.room(room);
      expect(path, room.id).not.toBeNull();
      const end = path?.at(-1) ?? map.spawn;
      expect(map.cells[end.y][end.x].zoneId).toBe(room.id);
    }
  });
  it('counts corners and safely distinguishes already here from unreachable', () => {
    const r = routesFrom(
      origin,
      [
        [f, w, f, w, f],
        [f, f, f, w, f],
      ],
      [],
    );
    expect(r.to({ x: 2, y: 0 })).toEqual([
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 2, y: 0 },
    ]);
    expect(r.to(origin)).toEqual([]);
    expect(r.to({ x: 4, y: 0 })).toBeNull();
    expect(r.to({ x: -1, y: 0 })).toBeNull();
  });
  it('approaches a chest where the keeper cannot intercept the interaction', () => {
    const vault: Interactive = {
      id: 'tide-chest',
      type: 'vault',
      gridX: 1,
      gridY: 1,
      interactionRange: 'adjacent',
    };
    const index = routesFrom(
      origin,
      [
        [f, f, f],
        [f, f, f],
        [f, f, f],
      ],
      [npc, vault],
    );
    expect(index.landmark(vault)?.at(-1)).toEqual({ x: 0, y: 1 });
    expect(index.landmark(npc)?.at(-1)).toEqual({ x: 1, y: 0 });
  });
  it('routes around survivors and avoids stopping on a pickup to speak', () => {
    const r = routesFrom(
      origin,
      [
        [f, f, f, f],
        [f, f, f, f],
      ],
      [npc, { id: 'folio', type: 'book', gridX: 1, gridY: 0 }],
    );
    expect(r.to({ x: 3, y: 0 })).toHaveLength(5);
    expect(r.landmark(npc)?.at(-1)).toEqual({ x: 2, y: 1 });
    expect(
      r.room({
        tiles: [
          { x: 1, y: 0 },
          { x: 2, y: 0 },
        ],
        name: 'Hall',
        id: 'hall',
        centerX: 2,
        centerY: 0,
        x1: 1,
        x2: 3,
        y1: 0,
        y2: 1,
      }),
    ).toEqual([{ x: 1, y: 0 }]);
  });
});
