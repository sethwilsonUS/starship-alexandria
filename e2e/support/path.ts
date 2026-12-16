import type { E2ESnapshot, Point } from './game';

/** BFS keyboard route from the snapshot's player position to the target, honoring blockers. */
export function planPath(snapshot: E2ESnapshot, target: Point, range: 'on' | 'adjacent' = 'on'): PathStep[] {
  const blocked = new Set(
    snapshot.entities
      .filter((entity) => entity.blocksMovement)
      .map((entity) => pointKey(entity.position)),
  );
  if (snapshot.vault) blocked.add(pointKey(snapshot.vault.position));

  const goals = range === 'on'
    ? [target]
    : neighbors(target).filter((point) => isWalkable(snapshot, point) && !blocked.has(pointKey(point)));
  const path = bfs(snapshot, snapshot.player, goals, blocked);
  if (!path) throw new Error(`No keyboard path from ${pointKey(snapshot.player)} to ${range} ${pointKey(target)}`);
  return path;
}

export interface PathStep {
  key: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';
  to: Point;
}

function bfs(
  snapshot: E2ESnapshot,
  start: Point,
  goals: Point[],
  blocked: Set<string>,
): PathStep[] | null {
  const goalKeys = new Set(goals.map(pointKey));
  const startKey = pointKey(start);
  if (goalKeys.has(startKey)) return [];

  const queue: Point[] = [start];
  const visited = new Set([startKey]);
  const previous = new Map<string, { from: string; key: PathStep['key']; point: Point }>();

  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index];
    for (const { point, key } of keyedNeighbors(current)) {
      const nextKey = pointKey(point);
      if (visited.has(nextKey) || blocked.has(nextKey) || !isWalkable(snapshot, point)) continue;
      visited.add(nextKey);
      previous.set(nextKey, { from: pointKey(current), key, point });
      if (goalKeys.has(nextKey)) return rebuildPath(previous, startKey, nextKey);
      queue.push(point);
    }
  }
  return null;
}

function rebuildPath(
  previous: Map<string, { from: string; key: PathStep['key']; point: Point }>,
  startKey: string,
  goalKey: string,
): PathStep[] {
  const reversed: PathStep[] = [];
  let cursor = goalKey;
  while (cursor !== startKey) {
    const entry = previous.get(cursor);
    if (!entry) throw new Error(`Broken BFS predecessor chain at ${cursor}`);
    reversed.push({ key: entry.key, to: entry.point });
    cursor = entry.from;
  }
  return reversed.reverse();
}

function isWalkable(snapshot: E2ESnapshot, point: Point): boolean {
  return point.x >= 0
    && point.y >= 0
    && Boolean(snapshot.cells[point.y]?.[point.x]?.walkable);
}

function keyedNeighbors(point: Point): Array<{ point: Point; key: PathStep['key'] }> {
  return [
    { point: { x: point.x, y: point.y - 1 }, key: 'ArrowUp' },
    { point: { x: point.x, y: point.y + 1 }, key: 'ArrowDown' },
    { point: { x: point.x - 1, y: point.y }, key: 'ArrowLeft' },
    { point: { x: point.x + 1, y: point.y }, key: 'ArrowRight' },
  ];
}

function neighbors(point: Point): Point[] {
  return keyedNeighbors(point).map((entry) => entry.point);
}

function pointKey(point: Point): string {
  return `${point.x},${point.y}`;
}
