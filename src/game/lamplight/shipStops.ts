import type { Inventory } from '../inventory';
import { aroundTable, tableAisle } from './tableRoute';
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
) {
  return {
    id, name: directory.stops[id], person, prompt: talk.label, actions: [talk],
    approach: { x: person.x, y: 652 },
    reach: { x: person.x, y: 612, radius: 90 },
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
  landmark('passage-door', 'enterPassage', { x: 240, y: 775 },
    103, ({ x, y }) => x >= 0 && x <= 211 && y >= 530 && y <= 850),
  {
    id: 'desk', name: directory.stops.desk, prompt: directory.stops.desk, actions: [openArchive],
    approach: SHIP_TERMINAL, reach: { ...SHIP_TERMINAL, radius: 128 },
    hit: ({ x, y }: Position) => x >= 55 && x <= 360 && y >= 340 && y <= 553,
  },
  crewStop(BOOKBINDER_ID, action('talkKit'), { x: 550, y: 518 }),
  {
    id: 'shelves', name: directory.stops.shelves, prompt: directory.stops.shelves, actions: [openArchive],
    approach: shelves, reach: { ...shelves, radius: 93 },
    hit: ({ x, y }: Position) => x > 450 && x < 990 && y > 83 && y < 492,
  },
  crewStop(FELIX_ID, action('talkFelix'), { x: 890, y: 518 }),
  {
    id: 'pad', name: directory.stops.pad, prompt: directory.stops.pad, actions: [action('openPicker')],
    approach: SHIP_PAD, reach: { ...SHIP_PAD, radius: 138 },
    hit: ({ x, y }: Position) => x >= 1012 && x <= 1380 && y >= 530 && y <= 733,
  },
] as const;

const PASSAGE_STOPS = [
  landmark('lending-door', 'enterLending', { x: 240, y: 652 }, 116,
    ({ x, y }) => x >= -10 && x <= 285 && y >= 275 && y <= 670),
  landmark('passage-window', 'lookOutside', { x: 720, y: 554 }, 140,
    ({ x, y }) => x > 285 && x < 1155 && y >= 50 && y <= 524),
  landmark('archive-door', 'enterArchive', { x: 1200, y: 652 }, 116,
    ({ x, y }) => x >= 1155 && x <= 1450 && y >= 275 && y <= 670),
] as const;

function station(id: ShipStopId, approach: Position, actions: ShipAction['id'][],
  hit: (point: Position) => boolean, radius = 132) {
  return { ...landmark(id, actions[0], approach, radius, hit), actions: actions.map(action) };
}

const rear = (center: number) => ({ x, y }: Position) =>
  Math.abs(x - center) <= 106 && y >= 128 && y <= 496;
// The counter and the outer doorway can extend beyond the floor approach.
const side = (center: number, feet = 630, extra?: (p: Position) => boolean) => (p: Position) =>
  (Math.abs(p.x - center) <= 176 && p.y >= 306 && p.y <= feet) || Boolean(extra?.(p));
const LENDING_STOPS = [
  landmark('pantry-door', 'enterPantry', { x: 170, y: 466 }, 108, rear(170)),
  landmark('armory-door', 'enterArmory', { x: 395, y: 466 }, 108, rear(395)),
  station('folding-table', { x: 720, y: 744 }, ['inspectTable', 'previewBoard'],
    ({ x, y }) => x >= 536 && x <= 904 && y >= 510 && y <= 700, 165),
  landmark('workshop-door', 'enterWorkshop', { x: 1045, y: 466 }, 108, rear(1045)),
  landmark('bridge-lift', 'rideUp', { x: 1270, y: 466 }, 108, rear(1270)),
  landmark('passage-return', 'enterPassage', { x: 1252, y: 742 }, 130, ({ x, y }) => x > 1170 && y > 546),
];
const PANTRY_STOPS = [
  station('counter', { x: 500, y: 630 }, ['talkNessa', 'inspectCounter', 'packMeal'],
    side(500, 630, (p) => p.x >= 250 && p.x <= 810 && p.y >= 290 && p.y <= 505)),
  landmark('pantry-exit', 'backToDome', { x: 1100, y: 680 }, 138,
    side(1100, 740, (p) => p.x >= 1135 && p.y >= 438 && p.y <= 785)),
];
const ARMORY_STOPS = [
  landmark('armory-exit', 'backToDome', { x: 340, y: 680 }, 138,
    side(340, 740, (p) => p.x <= 305 && p.y >= 438 && p.y <= 785)),
  station('fitting-bench', { x: 920, y: 630 }, ['talkOtis', 'inspectBench', 'equipCharm'],
    side(920, 630, (p) => p.x >= 580 && p.x <= 1120 && p.y >= 300 && p.y <= 491)),
];
const WORKSHOP_STOPS = [
  station('red', { x: 440, y: 630 }, ['talkRed'], side(440)),
  landmark('cart', 'inspectCart', { x: 950, y: 615 }, 117, side(950, 587)),
  landmark('workshop-exit', 'backToDome', { x: 1110, y: 740 }, 124,
    ({ x, y }) => (x >= 1010 && y > 587 && y < 840) || (x > 1150 && y >= 449 && y <= 820)),
];
const BRIDGE_STOPS = [
  station('venn', { x: 440, y: 630 }, ['talkVenn', 'briefing'], ({ x, y }) => x >= 270 && x < 525 && y > 238 && y <= 554, 96),
  landmark('fleet', 'fleetView', { x: 875, y: 540 }, 176,
    ({ x, y }) => x >= 525 && x <= 1225 && y >= 48 && y < 475),
  landmark('lending-lift', 'rideDown', { x: 330, y: 740 }, 96, ({ x, y }) => x <= 453 && y > (x < 270 ? 430 : 554)),
];

type ShipStop = (typeof ARCHIVE_STOPS | typeof PASSAGE_STOPS)[number] | ReturnType<typeof landmark>;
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

const sideFloor = { left: 280, right: 1160, top: 520, bottom: 808 };

export const SHIP_INTERIORS = {
  archive: interior('archive', SHIP_WALK, ARCHIVE_STOPS, 'passage-door'),
  passage: interior('passage', { left: 218, right: 1222, top: 554, bottom: 806 }, PASSAGE_STOPS, 'archive-door'),
  lending: interior('lending', { left: 138, right: 1302, top: 434, bottom: 824 }, LENDING_STOPS, 'passage-return'),
  pantry: interior('pantry', sideFloor, PANTRY_STOPS, 'pantry-exit'),
  armory: interior('armory', sideFloor, ARMORY_STOPS, 'armory-exit'),
  workshop: interior('workshop', sideFloor, WORKSHOP_STOPS, 'workshop-exit'),
  bridge: interior('bridge', sideFloor, BRIDGE_STOPS, 'lending-lift'),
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

export const otherSide: Partial<Record<ShipStopId, ShipStopId>> = {
  'archive-door': 'passage-door', 'passage-door': 'archive-door',
  'lending-door': 'passage-return', 'passage-return': 'lending-door',
  'pantry-door': 'pantry-exit', 'pantry-exit': 'pantry-door',
  'armory-door': 'armory-exit', 'armory-exit': 'armory-door',
  'workshop-door': 'workshop-exit', 'workshop-exit': 'workshop-door',
  'bridge-lift': 'lending-lift', 'lending-lift': 'bridge-lift',
};

// The places never change. The story controls which actions are offered
// there, both in Here and when the scene rechecks an activation.
export function availableStop(id: ShipStopId, find: Inventory['thimble']) {
  const stop = shipStop(id);
  const actions = [...stop.actions];
  if (id === 'kit' && find === 'identified') actions.push(action('handoff'));
  if (id === 'passage-window' && find === 'unseen') actions.push(action('inspectFind'));
  if (id === 'red' && find === 'found') actions.push(action('identify'));
  if (id === 'red' && (find === 'identified' || find === 'returned')) actions.push(action('report'));
  return { ...stop, actions, prompt: actions.length > 1 ? stop.name : stop.prompt };
}

export type ShipHere = {
  find?: Inventory['thimble'];
  roomId: ShipRoomId;
  room: string;
  stops: {
    id: ShipStopId;
    name: string;
    direction: ShipBearing;
    via?: keyof typeof directory.routes;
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
  if (x === from.x) return vertical;
  if (y === from.y) return horizontal;
  const straight = (end: Position) => shipStopAt(end, roomId) === stop.id
    && (roomId !== 'lending' || !tableAisle(from, end));
  if (straight({ x, y: from.y })) return horizontal;
  if (straight({ x: from.x, y })) return vertical;
  return `${vertical}-${horizontal}`;
}

export function shipHere(point: Position, roomId: ShipRoomId = 'archive', find: Inventory['thimble'] = 'unseen'): ShipHere {
  const current = shipStopAt(point, roomId);
  return {
    roomId, room: directory.rooms[roomId], find,
    stops: SHIP_INTERIORS[roomId].stops.map((stop) => ({
      id: stop.id, name: stop.name, direction: bearing(roomId, point, stop, current),
      via: roomId === 'lending' && current !== stop.id ? tableAisle(point, stop.approach) : undefined,
      actions: availableStop(stop.id, find).actions,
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
  turns?: Position[];
  talk?: boolean;
};

/** Here offers only local stops. Never start a walk from a stale listing. */
export function guideToShipStop(from: Position, station: ShipStopId, roomId: ShipRoomId = 'archive'): ShipWalk | null {
  const stop = SHIP_INTERIORS[roomId].stops.find((entry) => entry.id === station);
  if (!stop) return null;
  const end = shipStopAt(from, roomId) === station ? from : stop.approach;
  const walk: ShipWalk = { ...end, station, guided: true };
  if (roomId === 'lending') walk.turns = aroundTable(from, end);
  return walk;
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
