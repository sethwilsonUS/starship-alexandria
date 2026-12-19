import { describe, expect, it } from 'vitest';
import directory from '../../../../public/content/ship-directory.json';
import { fleetPositions } from '../passage';
import {
  SHIP_INTERIORS, clickedShipStop, guideToShipStop, roomOf, shipHere,
  shipStop, shipStopAt, shipWalkResult,
} from '../shipStops';

describe('ship interiors', () => {
  it('gives each named place one room, one approach and one permanent identity', () => {
    const rooms = Object.values(SHIP_INTERIORS);
    expect(rooms.flatMap(({ stops }) => stops.map(({ id }) => id)).sort()).toEqual(Object.keys(directory.stops).sort());
    for (const { roomId, stops, floor, entrance } of rooms) {
      expect(roomOf(entrance)).toBe(roomId);
      for (const stop of stops) {
        expect(shipStop(stop.id)).toBe(stop);
        expect(roomOf(stop.id)).toBe(roomId);
        const { x, y } = stop.approach;
        expect(x >= floor.left && x <= floor.right && y >= floor.top && y <= floor.bottom).toBe(true);
        expect(shipStopAt(stop.approach, roomId)).toBe(stop.id);
      }
    }
  });

  it('keeps Here, clicks, reach and guided walks in the current room', () => {
    const entrance = shipStop('archive-door').approach;
    const here = shipHere(entrance, 'passage');
    expect(here.room).toBe('Glass passage');
    expect(here.stops.map((s) => [s.name, s.direction])).toEqual([
      ['Lending dome door', 'left'], ['Passage window', 'up-left'], ['Archive dome door', 'here'],
    ]);
    expect(guideToShipStop(entrance, 'kit', 'passage')).toBeNull();
    expect(guideToShipStop(entrance, 'archive-door', 'archive')).toBeNull();
    const window = { x: 720, y: 280 };
    expect(clickedShipStop(window, 'passage')?.id).toBe('passage-window');
    expect(clickedShipStop(window, 'archive')?.id).toBe('shelves');
    expect(clickedShipStop({ x: 107, y: 445 }, 'passage')?.id).toBe('lending-door');
    expect(clickedShipStop({ x: 1340, y: 521 }, 'passage')?.id).toBe('archive-door');
    expect(clickedShipStop({ x: 720, y: 610 }, 'passage')).toBeUndefined();
    for (const { id } of here.stops) {
      const guide = guideToShipStop(entrance, id, 'passage')!;
      expect(shipWalkResult(guide, 5, guide, (p) => shipStopAt(p, 'passage'))).toBe('announce');
    }
  });
});

describe('passing hulls', () => {
  it('keeps the whole fleet in a static composition and all three hulls between the lamps with motion off', () => {
    const initial = fleetPositions(0, true);
    expect(fleetPositions(92781, true)).toEqual(initial);
    expect(initial.filter(({ x }) => x > 365 && x < 1075)).toHaveLength(3);
    expect(initial.every(({ y }) => y > 50 && y < 400)).toBe(true);
  });

  it('keeps the passage alive with a passing tug and wraps off camera', () => {
    const [, parcel, tug] = fleetPositions(0, false);
    const [, laterParcel, laterTug] = fleetPositions(9000, false);
    expect(parcel.x).toBeLessThan(tug.x);
    expect(laterParcel.x).toBeGreaterThan(laterTug.x);
    const atWrap = fleetPositions(57000, false);
    expect(atWrap[2].x).toBeGreaterThan(1888);
  });
});
