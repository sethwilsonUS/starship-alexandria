import { describe, expect, it } from 'vitest';
import type { Position } from '@/types/game';
import {
  SHIP_INTERIORS, clickedShipStop, guideToShipStop, otherSide, resolveShipAction, roomOf,
  shipHere, shipStop, shipStopAt, shipWalkResult, type ShipStopId,
} from '../shipStops';
import { aroundTable, insideTable, skirtTable, tableAisle } from '../tableRoute';

const rooms = Object.values(SHIP_INTERIORS);
const { lending } = SHIP_INTERIORS;

// Sample each leg at intervals of one logical pixel or less. This check is
// independent of how the route planner finds its turns.
function clearLeg(from: Position, to: Position) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
  for (let i = 0; i <= count; i++) {
    if (insideTable({ x: from.x + dx * i / count, y: from.y + dy * i / count })) return false;
  }
  return true;
}

describe('walking round the folding table', () => {
  it('leaves four connected aisles and the largest usable floor aboard', () => {
    const { left, top, right, bottom } = lending.floor;
    const circuit = [
      { x: 480, y: 466 }, { x: 960, y: 466 }, { x: 960, y: 744 }, { x: 480, y: 744 },
    ];
    expect(insideTable({ x: 720, y: 610 })).toBe(true);
    for (const [i, from] of circuit.entries()) {
      const to = circuit[(i + 1) % circuit.length];
      expect(from.x > left && from.x < right && from.y > top && from.y < bottom).toBe(true);
      expect(clearLeg(from, to)).toBe(true);
      expect(aroundTable(from, to)).toEqual([]);
      expect(aroundTable(to, from)).toEqual([]);
    }
    // Even discounting the entire rectangle inside that circuit, including
    // the table and the gap around it, this is the largest room.
    const usable = (right - left) * (bottom - top) - (960 - 480) * (744 - 466);
    for (const { roomId, floor } of rooms) {
      if (roomId === 'lending') continue;
      expect(floor.bottom - floor.top, roomId).toBeGreaterThan(162);
      expect((floor.bottom - floor.top) * (floor.right - floor.left), roomId).toBeLessThan(usable);
    }
  });

  it.each([
    [532, 590, 544, 598, 536, 598], [910, 590, 898, 582, 904, 582],
    [721, 507, 709, 515, 709, 510], [721, 705, 733, 697, 733, 700],
  ])('slides a diagonal step from (%i, %i) along the edge and lets the player back away',
    (x, y, toX, toY, edgeX, edgeY) => {
      const from = { x, y };
      const clipped = skirtTable(from, { x: toX, y: toY });
      expect(clipped).toEqual({ x: edgeX, y: edgeY });
      expect(insideTable(clipped)).toBe(false);
      expect(skirtTable(clipped, from)).toEqual(from);
    });

  it('clips diagonal taps across a corner even when both endpoints are outside', () => {
    const step = 12 / Math.SQRT2;
    for (const [x, sx] of [[534, 1], [906, -1]]) {
      for (const [y, sy] of [[514, -1], [696, 1]]) {
        const from = { x, y };
        const to = { x: x + sx * step, y: y + sy * step * 0.72 };
        expect(insideTable(to)).toBe(false);
        expect(clearLeg(from, to)).toBe(false);
        const clipped = skirtTable(from, to);
        expect(clearLeg(from, clipped)).toBe(true);
        expect(clipped).not.toEqual(from);
      }
    }
  });

  it('uses the near aisle for each of the four rear doors and leaves the way to the passage clear', () => {
    const from = shipStop('folding-table').approach;
    const turns = (id: ShipStopId) => aroundTable(from, shipStop(id).approach);
    expect(turns('passage-return')).toEqual([]);
    for (const id of ['pantry-door', 'armory-door'] as const) {
      expect(turns(id).at(0)?.x).toBeLessThan(from.x);
    }
    for (const id of ['workshop-door', 'bridge-lift'] as const) {
      expect(turns(id).at(0)?.x).toBeGreaterThan(from.x);
    }
  });

  it('gives directions around the table even when the destination lies straight ahead', () => {
    const from = { x: 720, y: 434 };
    const table = shipStop('folding-table').approach;
    const side = tableAisle(from, table);
    expect(['left', 'right']).toContain(side);
    const turns = guideToShipStop(from, 'folding-table', 'lending')!.turns!;
    expect(turns.every(point => side === 'left' ? point.x < from.x : point.x > from.x)).toBe(true);
    const stop = shipHere(from, 'lending').stops.find(s => s.id === 'folding-table');
    expect(stop).toMatchObject({ direction: 'down', via: side });
    expect(tableAisle({ x: 645, y: 448 }, table)).toBe('left');
    expect(tableAisle({ x: 795, y: 448 }, table)).toBe('right');
  });

  it('names the front and back aisles when crossing the dome and omits detours on clear legs', () => {
    const from = { x: 420, y: 680 };
    const passage = shipStop('passage-return').approach;
    expect(tableAisle(from, passage)).toBe('down');
    expect(shipHere(from, 'lending').stops.find(s => s.id === 'passage-return')?.via).toBe('down');
    expect(tableAisle({ x: 420, y: 530 }, shipStop('bridge-lift').approach)).toBe('up');
    expect(tableAisle(shipStop('folding-table').approach, passage)).toBeUndefined();
    expect(shipHere(passage, 'lending').stops.find(s => s.id === 'passage-return')?.via).toBeUndefined();
  });

  it('avoids a misleading straight bearing when only the diagonal approach clears a corner', () => {
    for (const [x, y, id, direction] of [
      [420, 517, 'workshop-door', 'up-right'], [138, 690, 'passage-return', 'down-right'],
    ] as const) {
      const target = shipStop(id).approach;
      expect(clearLeg({ x, y }, target)).toBe(true);
      expect(clearLeg({ x, y }, { x: target.x, y })).toBe(false);
      const listing = shipHere({ x, y }, 'lending').stops.find(s => s.id === id);
      expect(listing?.direction).toBe(direction);
    }
  });

  it('gets to every local stop from every approach, the aisles, and the exact edges of the table', () => {
    const starts = lending.stops.map(({ approach }) => approach);
    // Include both sides of each corner, all four edges and the free floor.
    for (const x of [138, 535, 536, 536.000001, 720, 903.999999, 904, 905, 1302]) {
      for (const y of [434, 509.999999, 510, 511, 605, 699, 700, 700.000001, 824]) {
        if (!insideTable({ x, y })) starts.push({ x, y });
      }
    }
    for (const start of starts) {
      for (const { id } of lending.stops) {
        const target = guideToShipStop(start, id, 'lending')!;
        const route = [start, ...(target.turns ?? []), target];
        const context = JSON.stringify({ start, id, route });
        expect(route.length, context).toBeLessThanOrEqual(4);
        expect(route.slice(1).every((point, i) => clearLeg(route[i], point)), context).toBe(true);
        expect(shipStopAt(target, 'lending'), context).toBe(id);
        expect(shipWalkResult(target, 1, target, p => shipStopAt(p, 'lending')), context).toBe('announce');
      }
    }
  });
});

describe('the lending dome and its neighbors', () => {
  it('connects every room to the archive on foot and pairs each door with its return trip', () => {
    const reached = new Set([SHIP_INTERIORS.archive.roomId]);
    for (const room of reached) {
      for (const { id, actions } of SHIP_INTERIORS[room].stops) {
        const exit = otherSide[id];
        if (!exit) continue;
        expect(roomOf(exit)).not.toBe(room);
        expect(otherSide[exit]).toBe(id);
        expect(actions).toHaveLength(1);
        expect(resolveShipAction(actions)).toBe(actions[0].id);
        expect(guideToShipStop(shipStop(id).approach, exit, room)).toBeNull();
        reached.add(roomOf(exit));
      }
    }
    expect([...reached].sort()).toEqual(['archive', 'armory', 'bridge', 'lending', 'pantry', 'passage', 'workshop']);
  });

  it('keeps the station and exit prompts apart, including Venn and the lift', () => {
    for (const { stops } of rooms) {
      for (const [i, a] of stops.entries()) {
        for (const b of stops.slice(i + 1)) {
          const separation = Math.hypot(a.reach.x - b.reach.x, (a.reach.y - b.reach.y) * 1.5);
          expect(separation, a.name + ' and ' + b.name).toBeGreaterThan(a.reach.radius + b.reach.radius);
        }
      }
    }
  });

  it.each([
    ['pantry-door', 170, 340], ['armory-door', 395, 340], ['workshop-door', 1045, 340],
    ['bridge-lift', 1270, 340], ['folding-table', 720, 610], ['passage-return', 1252, 683],
    ['counter', 500, 450], ['pantry-exit', 1100, 580], ['fitting-bench', 920, 450], ['armory-exit', 340, 580],
    ['counter', 291, 364], ['counter', 742, 360], ['pantry-exit', 1354, 628],
    ['fitting-bench', 699, 323], ['armory-exit', 91, 610],
    ['red', 440, 482], ['cart', 950, 500], ['workshop-exit', 1110, 671],
    ['lending-lift', 110, 485], ['venn', 313, 308], ['workshop-exit', 1260, 517],
    ['venn', 440, 450], ['fleet', 875, 225], ['lending-lift', 330, 670],
  ] as const)('matches the painted %s target to the same local walk and station prompt', (id, x, y) => {
    const room = roomOf(id);
    const stop = shipStop(id);
    expect(clickedShipStop({ x, y }, room)).toBe(stop);
    const start = shipStop(SHIP_INTERIORS[room].entrance).approach;
    const target = guideToShipStop(start, id, room)!;
    expect(target).toMatchObject({ ...stop.approach, station: id, guided: true });
    const here = shipHere(target, room).stops.filter(s => s.direction === 'here');
    expect(here).toMatchObject([{ id, name: stop.name, actions: stop.actions }]);
  });
});
