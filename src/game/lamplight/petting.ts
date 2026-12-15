import { TILE_SIZE } from '@/config/gameConfig';
import type { Position } from '@/types/game';
import { petFrame } from './cast';
import { petDrawing } from './petDrawing.mjs';

// Screen-space blocking for two actors. The grid and the camera's follow
// target never move. On the floor both take a small step towards each other.
// On a perch the paws stay planted and the archivist takes the whole step.
export function petGesture(
  origin: Position,
  tile: Position,
  target: Position,
  height: number,
  verticalSide: -1 | 1,
  feet: number,
  size: number,
) {
  const dx = target.x - tile.x, dy = target.y - tile.y;
  const side: -1 | 1 = dx ? (dx > 0 ? 1 : -1) : dy ? verticalSide : 1;
  const scale = size / 96;
  const raised = height > 0;
  const contact = petDrawing(6, raised);
  // Scratch just behind the near ear. Leave the middle of his forehead,
  // eyes and whiskers clear of the cuff when he leans into the hand.
  const crownX = side * ((contact.x - 48) * scale + 12);
  const crownY = feet + (contact.y - 86) * scale + 44;
  const distanceX = dx * TILE_SIZE + (!dx && !dy ? 33 : 0) - crownX;
  const distanceY = dy * TILE_SIZE + 17 - height - crownY;
  const approach = (distance: number, limit = 24) =>
    raised ? distance : distance - Math.max(-limit, Math.min(limit, distance / 2));
  // In a north/south approach the archivist steps into the clear aisle.
  // Leave 30px for Haven's curled tail on the potentially blocked side.
  const stepX = approach(distanceX, !dx && dy ? TILE_SIZE / 2 - 30 : 24);
  const stepY = approach(distanceY);
  const paws = { x: origin.x + stepX + crownX, y: origin.y + stepY + crownY };
  return (elapsed: number, reduced: boolean) => {
    const { frame, reach, glove } = petFrame(side, raised, elapsed, reduced);
    const x = stepX * reach, y = stepY * reach;
    const hand = {
      x: origin.x + x + side * (glove.x - 48) * scale,
      y: origin.y + y + feet + (glove.y - 86) * scale,
    };
    return { elapsed, side, reach, paws, hand, frame, x, y };
  };
}
