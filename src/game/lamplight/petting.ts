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
  const crownX = side * ((contact.x - 48) * scale + 16);
  const crownY = feet + (contact.y - 86) * scale + 44;
  const distanceX = dx * TILE_SIZE + (!dx && !dy ? 33 : 0) - crownX;
  const distanceY = dy * TILE_SIZE + 17 - height - crownY;
  const approach = (distance: number, limit = 24) =>
    raised ? distance : distance - Math.max(-limit, Math.min(limit, distance / 2));
  // In a north/south approach the archivist steps into the clear aisle.
  // Leave 30px for Haven's curled tail on the potentially blocked side.
  const stepX = approach(distanceX, !dx && dy ? TILE_SIZE / 2 - 30 : 24);
  const stepY = approach(distanceY);
  const sidestep = !dx && !!dy;
  const brace = -side * contact.brace * scale;
  const paws = { x: origin.x + stepX + crownX, y: origin.y + stepY + crownY };
  return (elapsed: number, reduced: boolean) => {
    const { frame, reach, glove } = petFrame(side, raised, elapsed, reduced);
    // Lead with a side step and round the corner of the furniture. A
    // diagonal tween from either end of the aisle cuts through the cart.
    // Anchor the drawing to the boots, so changes of cel never jog the ring.
    const across = sidestep ? 1 - (1 - reach) ** 4 : reach;
    const bootX = -side * glove.brace * scale;
    const x = (stepX + brace) * across - bootX;
    const y = stepY * (sidestep ? reach ** 3 : reach);
    const ringScale = 1 - (raised ? 0.5 : 0.45) * across;
    const behind = sidestep && dy > 0 && across < 0.97;
    const hand = {
      x: origin.x + x + side * (glove.x - 48) * scale,
      y: origin.y + y + feet + (glove.y - 86) * scale,
    };
    return { elapsed, side, reach, paws, hand, frame, x, y, bootX, ringScale, behind };
  };
}
