import { describe, expect, it } from 'vitest';
import { stops } from '../../../../public/content/ship-directory.json';
import { SHIP_PAD, SHIP_WALK, SHIP_CENTER } from '../ship';
import {
  ARCHIVE_STOPS, clickedShipStop, inReach, guideToShipStop, resolveShipAction, shipHere, shipStop, shipStopAt, shipWalkResult,
} from '../shipStops';

it('every place recognized by save migration resolves to a station with the same ID', () => {
  for (const id of Object.keys(stops) as (keyof typeof stops)[]) expect(shipStop(id)?.id).toBe(id);
});

describe('named stops in the archive dome', () => {
  it('describes the way from the starting position and updates it at the pad', () => {
    const start = shipHere(SHIP_CENTER);
    expect(start.room).toBe('Archive dome');
    expect(start.stops.map(({ name, direction }) => [name, direction])).toEqual([
      ['Glass passage door', 'down-left'],
      ['Reading desk', 'left'],
      ['Kit’s bench', 'left'],
      ['Central shelves', 'up'],
      ['Felix’s desk', 'right'],
      ['Transporter', 'right'],
    ]);
    expect(shipHere(SHIP_PAD).stops.map(({ direction }) => direction)).toEqual([
      'down-left', 'left', 'left', 'left', 'left', 'here',
    ]);
  });

  it.each([
    [134, 600, 'passage-door', 'enterPassage'],
    [360, 404, 'desk', 'openArchive'],
    [550, 460, 'kit', 'talkKit'],
    [720, 320, 'shelves', 'openArchive'],
    [890, 460, 'felix', 'talkFelix'],
    [1200, 610, 'pad', 'openPicker'],
  ] as const)('a click at %i, %i leads to the same %s stop and action as a walk', (x, y, id, action) => {
    const stop = shipStop(id);
    expect(clickedShipStop({ x, y })).toBe(stop);
    expect(shipStopAt(stop.approach)).toBe(id);
    const nearby = shipHere(stop.approach).stops.filter(({ direction }) => direction === 'here');
    expect(nearby).toEqual([{ id, name: stop.name, direction: 'here', actions: stop.actions }]);
    expect(resolveShipAction(stop.actions)).toBe(action);
  });

  it('keeps the crew clickable in front of furniture and leaves bare floor clear', () => {
    expect(clickedShipStop({ x: 510, y: 500 })?.id).toBe('kit');
    expect(clickedShipStop({ x: 890, y: 510 })?.id).toBe('felix');
    expect(clickedShipStop(SHIP_CENTER)).toBeUndefined();
  });

  it('separates every pair of approach areas and leaves the foreground clear for the passage', () => {
    expect(shipStopAt(SHIP_CENTER)).toBeNull();
    for (const a of ARCHIVE_STOPS) {
      for (const b of ARCHIVE_STOPS) {
        if (a === b) continue;
        const distance = Math.hypot(a.reach.x - b.reach.x, 1.5 * (a.reach.y - b.reach.y));
        expect(distance).toBeGreaterThan(a.reach.radius + b.reach.radius);
      }
      expect(inReach({ x: a.reach.x, y: 775 }, a)).toBe(a.id === 'passage-door');
    }
    const area = (SHIP_WALK.bottom - SHIP_WALK.top) * (SHIP_WALK.right - SHIP_WALK.left);
    expect(area).toBeGreaterThan(1.9 * 162 * 867);
  });

  it('offers a single-axis bearing only when walking that axis reaches the intended stop', () => {
    const { left, right, top, bottom } = SHIP_WALK;
    const bearings = new Set<string>();
    for (let x = left; x <= right; x += 29) {
      for (let y = top; y <= bottom; y += 18) {
        for (const { id, direction } of shipHere({ x, y }).stops) {
          const target = shipStop(id).approach;
          bearings.add(direction);
          const alongX = direction.includes('left') || direction.includes('right');
          const alongY = direction.includes('up') || direction.includes('down');
          expect(shipStopAt({ x: alongX ? target.x : x, y: alongY ? target.y : y })).toBe(id);
          if (alongX) expect(direction.includes('left')).toBe(target.x < x);
          if (alongY) expect(direction.includes('up')).toBe(target.y < y);
        }
      }
    }
    expect(bearings).toContain('up-left');
    expect(bearings).toContain('up-right');
  });

  it('places every approach on the walkable floor', () => {
    for (const { approach: { x, y } } of ARCHIVE_STOPS) {
      expect(x).toBeGreaterThanOrEqual(SHIP_WALK.left);
      expect(x).toBeLessThanOrEqual(SHIP_WALK.right);
      expect(y).toBeGreaterThanOrEqual(SHIP_WALK.top);
      expect(y).toBeLessThanOrEqual(SHIP_WALK.bottom);
    }
  });
});

describe('station actions', () => {
  it('offers a choice when more than one action fits, and ignores stale selections', () => {
    const talk = shipStop('kit').actions;
    const choices = [...talk, ...shipStop('desk').actions];
    expect(resolveShipAction(choices)).toBe('choose');
    expect(resolveShipAction(choices, 'openArchive')).toBe('openArchive');
    expect(resolveShipAction(choices, 'talkKit')).toBe('talkKit');
    expect(resolveShipAction(choices, 'openPicker')).toBeUndefined();
    expect(resolveShipAction(talk, 'openArchive')).toBeUndefined();
    expect(resolveShipAction(talk)).toBe('talkKit');
    expect(resolveShipAction([])).toBeUndefined();
  });
});

describe('guided walks aboard', () => {
  it.each(ARCHIVE_STOPS)('takes the approach to $name and waits without interacting', (stop) => {
    const from = SHIP_CENTER;
    const target = guideToShipStop(from, stop.id)!;
    expect(target).toMatchObject({ station: stop.id, ...stop.approach });
    const midway = { x: (from.x + target.x) / 2, y: (from.y + target.y) / 2 };
    const distance = Math.hypot(target.x - from.x, target.y - from.y);
    expect(shipWalkResult(target, distance, midway)).toBe('walking');
    expect(shipWalkResult(target, distance / 2, stop.approach)).toBe('announce');
    expect(shipWalkResult({ ...target, guided: false }, distance / 2, stop.approach)).toBe('interact');
  });

  it('can repeat the arrival at an in-range stop without moving', () => {
    const from = { x: SHIP_PAD.x - 15, y: SHIP_PAD.y + 10 };
    const walk = guideToShipStop(from, 'pad')!;
    expect(walk).toMatchObject(from);
    expect(shipWalkResult(walk, 0, from)).toBe('announce');
  });

  it('stops at a door and leaves crossing the threshold to a separate action', () => {
    const door = { station: 'pantry-door', x: 80, y: 20, guided: true };
    const exitAt = ({ x, y }: { x: number; y: number }) => x >= 70 && y === 20 ? door.station : null;
    expect(shipWalkResult(door, 15, { x: 75, y: 20 }, exitAt)).toBe('walking');
    expect(shipWalkResult(door, 5, { x: 80, y: 20 }, exitAt)).toBe('announce');
  });

  it('stops a blocked walk without announcing the wrong destination or auto-using a nearby stop', () => {
    const pad = guideToShipStop(shipStop('desk').approach, 'pad')!;
    // The path is blocked at Felix's desk. Trying to step leaves us exactly where we were.
    const obstacle = shipStop('felix').approach;
    const distance = Math.hypot(pad.x - obstacle.x, pad.y - obstacle.y);
    expect(shipWalkResult(pad, distance, obstacle)).toBe('stop');
    expect(shipStopAt(obstacle)).toBe('felix');
    expect(shipWalkResult(pad, 5, SHIP_PAD, () => 'felix')).toBe('stop');
  });
});
