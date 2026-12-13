import type { FootstepSurface } from '@/game/expeditions';
import type { Direction, Interactive, InteractiveType, Position } from '@/types/game';

export type MovementBlockReason = 'edge' | 'terrain' | 'entity';

/** Movement has eight directions. The archivist's sprite still has four facings. */
export type StepDirection = Direction | `${'up' | 'down'}-${'left' | 'right'}`;
export const STEP_DELTAS: Record<StepDirection, Position> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  'up-left': { x: -1, y: -1 },
  'up-right': { x: 1, y: -1 },
  'down-left': { x: -1, y: 1 },
  'down-right': { x: 1, y: 1 },
};

export interface PlayerGridCell {
  walkable: boolean;
  surface: FootstepSurface;
}

/** Minimal, Phaser-free world view required to decide a player step. */
export interface PlayerGrid {
  width: number;
  height: number;
  cellAt: (point: Position) => PlayerGridCell | null;
  blockedEntityIdsAt: (point: Position) => readonly string[];
}

export type DirectionalMoveResult =
  | {
      type: 'movement.succeeded';
      direction: StepDirection;
      from: Position;
      to: Position;
      surface: FootstepSurface;
    }
  | {
      type: 'movement.blocked';
      direction: StepDirection;
      from: Position;
      attempted: Position;
      reason: MovementBlockReason;
      entityIds?: readonly string[];
    };

export interface PlayerInteractive {
  id: string;
  type: InteractiveType;
  position: Position;
  range: 'on' | 'adjacent';
  label?: string;
}

export type InteractionTargetResult =
  | { type: 'interaction.available'; target: PlayerInteractive }
  | { type: 'interaction.unavailable' };

export function resolveDirectionalMove(
  command: { position: Position; direction: StepDirection },
  grid: PlayerGrid,
): DirectionalMoveResult {
  const { position: from, direction } = command;
  const delta = STEP_DELTAS[direction];
  const attempted = { x: from.x + delta.x, y: from.y + delta.y };
  const blocked = (reason: MovementBlockReason, entityIds?: readonly string[]): DirectionalMoveResult => ({
    type: 'movement.blocked',
    direction,
    from: { ...from },
    attempted,
    reason,
    ...(entityIds?.length ? { entityIds } : {}),
  });

  if (attempted.x < 0 || attempted.x >= grid.width || attempted.y < 0 || attempted.y >= grid.height) {
    return blocked('edge');
  }

  // Both adjoining tiles must be clear. Never clip a wall or pass through a
  // desk, keeper or vault, even when the landing tile itself is open.
  const inspect = (point: Position) => {
    const entityIds = grid.blockedEntityIdsAt(point);
    if (entityIds.length > 0) return blocked('entity', [...entityIds]);
    const cell = grid.cellAt(point);
    return cell?.walkable ? cell.surface : blocked('terrain');
  };
  if (delta.x && delta.y) {
    for (const side of [{ x: from.x, y: attempted.y }, { x: attempted.x, y: from.y }]) {
      const result = inspect(side);
      if (typeof result !== 'string') return result;
    }
  }
  const surface = inspect(attempted);
  if (typeof surface !== 'string') return surface;

  return {
    type: 'movement.succeeded',
    direction,
    from: { ...from },
    to: attempted,
    surface,
  };
}

export function asPlayerInteractive(interactive: Interactive): PlayerInteractive {
  return {
    id: interactive.id,
    type: interactive.type,
    label: interactive.label,
    position: { x: interactive.gridX, y: interactive.gridY },
    range: interactive.interactionRange ?? 'on',
  };
}

export function resolveInteractionTarget(
  position: Position,
  interactives: readonly PlayerInteractive[],
): InteractionTargetResult {
  const exact = interactives.find((interactive) =>
    interactive.range === 'on' && samePoint(position, interactive.position));
  if (exact) return { type: 'interaction.available', target: exact };

  const adjacent = interactives.find((interactive) =>
    interactive.range === 'adjacent' && manhattanDistance(position, interactive.position) === 1);
  return adjacent
    ? { type: 'interaction.available', target: adjacent }
    : { type: 'interaction.unavailable' };
}

function samePoint(a: Position, b: Position): boolean {
  return a.x === b.x && a.y === b.y;
}

function manhattanDistance(a: Position, b: Position): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}
