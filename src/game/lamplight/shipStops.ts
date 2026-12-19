import type { Position } from '@/types/game';
import directory from '../../../public/content/ship-directory.json';
import { BOOKBINDER_ID, FELIX_ID } from './cast';
import { SHIP_PAD, SHIP_TERMINAL, SHIP_WALK } from './ship';

export type ShipAction = {
  id: keyof typeof directory.actions;
  label: string;
};

export type ShipStopId = keyof typeof directory.stops;
export type ShipRoomId = keyof typeof directory.rooms;
export type ShipBearing = keyof typeof directory.directions;

function action(id: ShipAction['id']): ShipAction {
  return { id, label: directory.actions[id] };
}

const openArchive = action('openArchive');
const shelves = { x: 720, y: SHIP_WALK.top };

function crewStop(
  id: typeof BOOKBINDER_ID | typeof FELIX_ID,
  talk: ShipAction,
  person: Position,
  approachX: number,
) {
  const actions = [talk];
  // Exercise the real chooser before Kit has a second story action. This
  // fixture exists only in an E2E build and never changes a saved game.
  if (process.env.NEXT_PUBLIC_E2E === '1' && id === BOOKBINDER_ID && typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('fixture') === 'kit-choice') {
    actions.push(openArchive);
  }
  return {
    id, name: directory.stops[id], person, prompt: actions.length > 1 ? directory.stops[id] : talk.label, actions,
    approach: { x: approachX, y: 644 },
    reach: { x: approachX, y: 602, radius: 86 },
    hit: ({ x, y }: Position) =>
      Math.abs(x - person.x) <= 56 && y >= person.y - 118 && y <= person.y + 9,
  };
}

function landmark(
  id: ShipStopId, use: ShipAction['id'], approach: Position, radius: number,
  hit: (point: Position) => boolean,
) {
  const name = directory.stops[id];
  return { id, name, prompt: name, actions: [action(use)], approach, reach: { ...approach, radius }, hit };
}

/**
 * Left to right in the directory. The painted hit area is in world pixels.
 * Approach and reach use deck coordinates before the projection at the crew.
 */
export const ARCHIVE_STOPS = [
  landmark('passage-door', 'enterPassage', { x: Math.max(SHIP_WALK.left, 240), y: Math.min(SHIP_WALK.bottom, 775) },
    103, ({ x, y }) => x >= 0 && x <= 211 && y >= 530 && y <= 850),
  {
    id: 'desk', name: directory.stops.desk, prompt: directory.stops.desk, actions: [openArchive],
    approach: SHIP_TERMINAL, reach: { ...SHIP_TERMINAL, radius: 143 },
    hit: ({ x, y }: Position) => x > 216 && x < 514 && y > 345 && y < 676,
  },
  crewStop(BOOKBINDER_ID, action('talkKit'), { x: 563, y: 518 }, 571),
  {
    id: 'shelves', name: directory.stops.shelves, prompt: directory.stops.shelves, actions: [openArchive],
    approach: shelves, reach: { ...shelves, radius: 93 },
    hit: ({ x, y }: Position) => x > 453 && x < 987 && y > 83 && y < 516,
  },
  crewStop(FELIX_ID, action('talkFelix'), { x: 944, y: 518 }, 898),
  {
    id: 'pad', name: directory.stops.pad, prompt: directory.stops.pad, actions: [action('openPicker')],
    approach: SHIP_PAD, reach: { ...SHIP_PAD, radius: 138 },
    hit: ({ x, y }: Position) => x > 931 && x < 1290 && y > 506 && y < 738,
  },
] as const;

const PASSAGE_STOPS = [
  landmark('lending-door', 'readSign', { x: 240, y: 652 }, 116,
    ({ x, y }) => x >= -10 && x <= 285 && y >= 275 && y <= 670),
  landmark('passage-window', 'lookOutside', { x: 720, y: 554 }, 140,
    ({ x, y }) => x > 285 && x < 1155 && y >= 50 && y <= 524),
  landmark('archive-door', 'enterArchive', { x: 1200, y: 652 }, 116,
    ({ x, y }) => x >= 1155 && x <= 1450 && y >= 275 && y <= 670),
] as const;

type ShipStop = (typeof ARCHIVE_STOPS | typeof PASSAGE_STOPS)[number];
type Floor = { left: number; right: number; top: number; bottom: number };

function interior(roomId: ShipRoomId, floor: Floor, stops: readonly ShipStop[], entrance: ShipStopId) {
  // A click selects a person painted in front of a table. On the floor
  // an approach to a desk or pad wins where interaction areas overlap.
  const furnishings = stops.filter((stop) => !('person' in stop));
  const people = stops.filter((stop) => 'person' in stop);
  return {
    roomId, name: directory.rooms[roomId], floor, entrance, stops,
    walkOrder: [...furnishings, ...people],
    hitOrder: [...people, ...furnishings],
  };
}

export const SHIP_INTERIORS = {
  archive: interior('archive', SHIP_WALK, ARCHIVE_STOPS, 'passage-door'),
  passage: interior('passage', { left: 218, right: 1222, top: 554, bottom: 806 }, PASSAGE_STOPS, 'archive-door'),
} satisfies Record<ShipRoomId, ReturnType<typeof interior>>;

const positions = new Map(Object.values(SHIP_INTERIORS).flatMap(({ roomId, stops }) =>
  stops.map((stop) => [stop.id, { roomId, stop }] as const),
));

export function roomOf(id: ShipStopId): ShipRoomId {
  return positions.get(id)!.roomId;
}

export function shipStop(id: ShipStopId): ShipStop {
  return positions.get(id)!.stop;
}

export type ShipHere = {
  roomId: ShipRoomId;
  room: string;
  stops: {
    id: ShipStopId;
    name: string;
    direction: ShipBearing;
    actions: readonly ShipAction[];
  }[];
};

export const ARCHIVE_CREW = ARCHIVE_STOPS.flatMap((stop) =>
  'person' in stop ? [{ id: stop.id, ...stop.person }] : [],
);

export function clickedShipStop(point: Position, roomId: ShipRoomId = 'archive'): ShipStop | undefined {
  return SHIP_INTERIORS[roomId].hitOrder.find((stop) => stop.hit(point));
}

export function inReach(point: Position, { reach }: ShipStop) {
  return Math.hypot(point.x - reach.x, (point.y - reach.y) * 1.5) < reach.radius;
}

export function shipStopAt(point: Position, roomId: ShipRoomId = 'archive') {
  return SHIP_INTERIORS[roomId].walkOrder.find((stop) => inReach(point, stop))?.id ?? null;
}

// Prefer a single direction when the player can reach the stop on that axis.
// A diagonal gives the bearing of the approach, irrespective of facing.
function bearing(roomId: ShipRoomId, from: Position, stop: ShipStop, current: ShipStopId | null): ShipBearing {
  if (current === stop.id) return 'here';
  const { x, y } = stop.approach;
  const horizontal = x < from.x ? 'left' : 'right';
  const vertical = y < from.y ? 'up' : 'down';
  if (shipStopAt({ x, y: from.y }, roomId) === stop.id) return horizontal;
  if (shipStopAt({ x: from.x, y }, roomId) === stop.id) return vertical;
  return `${vertical}-${horizontal}`;
}

export function shipHere(point: Position, roomId: ShipRoomId = 'archive'): ShipHere {
  const current = shipStopAt(point, roomId);
  return {
    roomId, room: directory.rooms[roomId],
    stops: SHIP_INTERIORS[roomId].stops.map((stop) => ({
      id: stop.id, name: stop.name, direction: bearing(roomId, point, stop, current), actions: stop.actions,
    })),
  };
}

/** A previous selection is valid only if the action is still available. */
export function resolveShipAction(actions: readonly ShipAction[], selection?: ShipAction['id']) {
  if (selection !== undefined) return actions.find((action) => action.id === selection)?.id;
  return actions.length > 1 ? 'choose' : actions[0]?.id;
}

export type ShipWalk<Id extends string = ShipStopId> = Position & {
  station: Id | null;
  guided?: boolean;
};

/** Here offers only local stops. Never start a walk from a stale listing. */
export function guideToShipStop(from: Position, station: ShipStopId, roomId: ShipRoomId = 'archive'): ShipWalk | null {
  const stop = SHIP_INTERIORS[roomId].stops.find((entry) => entry.id === station);
  if (!stop) return null;
  const end = shipStopAt(from, roomId) === station ? from : stop.approach;
  return { ...end, station, guided: true };
}

/**
 * Evaluate the actual step after floor constraints. A blocked step or a
 * changed landmark must never count as arriving at a different station.
 */
export function shipWalkResult(
  target: ShipWalk<string>,
  previousDistance: number,
  position: Position,
  stopAt: (point: Position) => string | null = shipStopAt,
) {
  const left = Math.hypot(target.x - position.x, target.y - position.y);
  if (left > 0.01) return left < previousDistance ? 'walking' : 'stop';
  if (!target.station || stopAt(position) !== target.station) return 'stop';
  return target.guided ? 'announce' : 'interact';
}
