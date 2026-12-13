import { asPlayerInteractive, resolveInteractionTarget } from './playerContract';
import type { Interactive, Position } from '@/types/game';
import type { MapRoom } from '@/types/store';
import { TILE } from '@/data/tilesets';

export const coord = ({ x, y }: Position) => x + ',' + y;
export const neighbors = ({ x, y }: Position) => [
  { x, y: y - 1 },
  { x: x + 1, y },
  { x, y: y + 1 },
  { x: x - 1, y },
];
const distance = (a: Position, b: Position) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** One flood from the archivist supplies all walking distances and route previews.
 * A path excludes its origin. An empty path means we are already there.
 */
export function routesFrom(origin: Position, walls: number[][], landmarks: Interactive[]) {
  const interactions = landmarks.map(asPlayerInteractive);
  const solid = new Set(
    landmarks.filter((i) => i.interactionRange === 'adjacent').map((i) => coord({ x: i.gridX, y: i.gridY })),
  );
  const queue: Position[] = [origin];
  const parents = new Map<string, Position | null>([[coord(origin), null]]);
  for (let n = 0; n < queue.length; n++) {
    const here = queue[n];
    for (const p of neighbors(here)) {
      const key = coord(p);
      if (parents.has(key) || solid.has(key) || walls[p.y]?.[p.x] !== TILE.EMPTY) continue;
      parents.set(key, here);
      queue.push(p);
    }
  }
  const route = (point: Position | undefined) => {
    if (!point || !parents.has(coord(point))) return null;
    const path: Position[] = [];
    let pos: Position | null = point;
    while (pos && coord(pos) !== coord(origin)) {
      path.push(pos);
      pos = parents.get(coord(pos)) ?? null;
    }
    return path.reverse();
  };
  return {
    to: route,
    room(room: MapRoom) {
      const center = { x: room.centerX, y: room.centerY };
      // A zone center can fall on a wall, a vault or a survivor.
      let best: Position | undefined;
      // Overlapping bounds (notably nave and transept) are not ownership.
      const tiles = new Set(room.tiles.map(coord));
      for (const p of queue) {
        if (!tiles.has(coord(p))) continue;
        if (!best || distance(p, center) < distance(best, center)) best = p;
        if (distance(p, center) === 0) break;
      }
      return route(best);
    },
    landmark(item: Interactive) {
      const target = { x: item.gridX, y: item.gridY };
      if (item.interactionRange !== 'adjacent') return route(target);
      // A keeper can share the vault room. Resolve the E prompt in gameplay
      // order, including on-tile pickups and other neighboring interactives.
      const options = queue.filter((p) => distance(p, target) === 1);
      const open = options.find((p) => {
        const result = resolveInteractionTarget(p, interactions);
        return result.type === 'interaction.available' && result.target.id === item.id;
      });
      return route(open ?? options[0]);
    },
  };
}
