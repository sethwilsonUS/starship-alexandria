import type { Position } from '@/types/game';

// The projected tabletop fits inside the solid footprint. Every side has
// a clear aisle, so a shortest route can turn only at one of four corners.
const left = 536, right = 904, top = 510, bottom = 700;
const corners = [
  { x: left, y: top }, { x: right, y: top },
  { x: right, y: bottom }, { x: left, y: bottom },
];

export const insideTable = ({ x, y }: Position) => x > left && x < right && y > top && y < bottom;

/** A manual diagonal can slide along the edge, but never cross it. */
export function skirtTable(from: Position, to: Position): Position {
  if (!insideTable(to) && !crosses(from, to)) return to;
  if (from.x <= left) return { x: left, y: to.y };
  if (from.x >= right) return { x: right, y: to.y };
  return { x: to.x, y: from.y <= top ? top : bottom };
}

function crosses(a: Position, b: Position) {
  let start = 0, end = 1;
  for (const axis of ['x', 'y'] as const) {
    const near = axis === 'x' ? left : top;
    const far = axis === 'x' ? right : bottom;
    const delta = b[axis] - a[axis];
    if (!delta) {
      if (a[axis] <= near || a[axis] >= far) return false;
      continue;
    }
    const p = (near - a[axis]) / delta, q = (far - a[axis]) / delta;
    start = Math.max(start, Math.min(p, q));
    end = Math.min(end, Math.max(p, q));
  }
  return end - start > 1e-8;
}

const length = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);

/** Intermediate turns only. The original destination owns the final action. */
export function aroundTable(from: Position, to: Position): Position[] {
  if (!crosses(from, to)) return [];
  let best: Position[] = [];
  let distance = Infinity;
  for (const first of corners) {
    if (crosses(from, first)) continue;
    for (const last of corners) {
      if (crosses(first, last) || crosses(last, to)) continue;
      const d = length(from, first) + length(first, last) + length(last, to);
      if (d >= distance) continue;
      distance = d;
      best = first === last ? [first] : [first, last];
    }
  }
  return best;
}

/** Name the clear aisle on the way to the landmark, independent of facing. */
export function tableAisle(from: Position, to: Position) {
  const [first, next] = aroundTable(from, to);
  if (!first) return;
  const horizontal = next ? first.y === next.y
    : (from.x <= left || from.x >= right) && (from.y > top && from.y < bottom);
  if (horizontal) return first.y === top ? 'up' : 'down';
  return first.x === left ? 'left' : 'right';
}
