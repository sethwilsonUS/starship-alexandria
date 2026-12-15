import { Map as RotMap } from 'rot-js';
import { MAP_HEIGHT, MAP_WIDTH } from '@/config/gameConfig';
import type {
  Bounds,
  ExpeditionTheme,
  FootstepSurface,
  Point,
  RenderRole,
  SemanticCell,
  TerrainKind,
  ThemeId,
  Zone,
  ZoneKind,
} from './types';
import { SeededRandom, withRotSeed } from './rng';

export interface LayoutCandidate {
  cells: SemanticCell[][];
  zones: Zone[];
  spawn: Point;
  extraction: Point;
}

interface FloorStyle {
  terrain: TerrainKind;
  surface: FootstepSurface;
  renderRole: RenderRole;
}

const STONE_FLOOR: FloorStyle = {
  terrain: 'stone-floor',
  surface: 'stone',
  renderRole: 'floor',
};

const WOOD_FLOOR: FloorStyle = {
  terrain: 'wood-floor',
  surface: 'wood',
  renderRole: 'floor',
};

const DIRT_PATH: FloorStyle = {
  terrain: 'path',
  surface: 'dirt',
  renderRole: 'path',
};

const GRASS_FLOOR: FloorStyle = {
  terrain: 'grass',
  surface: 'grass',
  renderRole: 'floor-variant',
};

function wallCell(): SemanticCell {
  return {
    terrain: 'wall',
    walkable: false,
    opaque: true,
    surface: 'stone',
    renderRole: 'wall',
    zoneId: null,
  };
}

function floorCell(style: FloorStyle, zoneId: string | null): SemanticCell {
  return {
    ...style,
    walkable: true,
    opaque: false,
    zoneId,
  };
}

function createBaseLayout(): LayoutCandidate {
  return {
    cells: Array.from({ length: MAP_HEIGHT }, () => Array.from({ length: MAP_WIDTH }, wallCell)),
    zones: [],
    spawn: { x: 1, y: 1 },
    extraction: { x: 1, y: 1 },
  };
}

function inBounds(x: number, y: number): boolean {
  return x > 0 && x < MAP_WIDTH - 1 && y > 0 && y < MAP_HEIGHT - 1;
}

function carveCell(
  layout: LayoutCandidate,
  x: number,
  y: number,
  style: FloorStyle,
  zoneId: string | null,
  preserveZone = false,
): void {
  if (!inBounds(x, y)) return;
  const existingZoneId = preserveZone ? layout.cells[y][x].zoneId : null;
  layout.cells[y][x] = floorCell(style, existingZoneId ?? zoneId);
}

function normalizeBounds(bounds: Bounds): Bounds {
  return {
    x1: Math.max(1, Math.min(bounds.x1, bounds.x2)),
    y1: Math.max(1, Math.min(bounds.y1, bounds.y2)),
    x2: Math.min(MAP_WIDTH - 2, Math.max(bounds.x1, bounds.x2)),
    y2: Math.min(MAP_HEIGHT - 2, Math.max(bounds.y1, bounds.y2)),
  };
}

function boundsCenter(bounds: Bounds): Point {
  return {
    x: Math.floor((bounds.x1 + bounds.x2) / 2),
    y: Math.floor((bounds.y1 + bounds.y2) / 2),
  };
}

function zoneId(themeId: ThemeId, kind: ZoneKind, index: number): string {
  return `${themeId}-${kind}-${index}`;
}

function addRectZone(
  layout: LayoutCandidate,
  themeId: ThemeId,
  name: string,
  kind: ZoneKind,
  boundsInput: Bounds,
  style: FloorStyle,
): Zone {
  const bounds = normalizeBounds(boundsInput);
  const zone: Zone = {
    id: zoneId(themeId, kind, layout.zones.length),
    name,
    kind,
    bounds,
    center: boundsCenter(bounds),
  };
  layout.zones.push(zone);
  for (let y = bounds.y1; y <= bounds.y2; y += 1) {
    for (let x = bounds.x1; x <= bounds.x2; x += 1) {
      carveCell(layout, x, y, style, zone.id);
    }
  }
  return zone;
}

function addRingZone(
  layout: LayoutCandidate,
  themeId: ThemeId,
  name: string,
  kind: ZoneKind,
  boundsInput: Bounds,
  thickness: number,
  style: FloorStyle,
): Zone {
  const bounds = normalizeBounds(boundsInput);
  const zone: Zone = {
    id: zoneId(themeId, kind, layout.zones.length),
    name,
    kind,
    bounds,
    center: { x: bounds.x1 + thickness - 1, y: boundsCenter(bounds).y },
  };
  layout.zones.push(zone);
  for (let y = bounds.y1; y <= bounds.y2; y += 1) {
    for (let x = bounds.x1; x <= bounds.x2; x += 1) {
      const onRing =
        x < bounds.x1 + thickness ||
        x > bounds.x2 - thickness ||
        y < bounds.y1 + thickness ||
        y > bounds.y2 - thickness;
      if (onRing) carveCell(layout, x, y, style, zone.id);
    }
  }
  return zone;
}

function addEllipseZone(
  layout: LayoutCandidate,
  themeId: ThemeId,
  name: string,
  center: Point,
  radiusX: number,
  radiusY: number,
  style: FloorStyle,
  kind: ZoneKind = 'clearing',
): Zone {
  const bounds = normalizeBounds({
    x1: center.x - radiusX,
    y1: center.y - radiusY,
    x2: center.x + radiusX,
    y2: center.y + radiusY,
  });
  const zone: Zone = {
    id: zoneId(themeId, kind, layout.zones.length),
    name,
    kind,
    bounds,
    center: { ...center },
  };
  layout.zones.push(zone);
  for (let y = bounds.y1; y <= bounds.y2; y += 1) {
    for (let x = bounds.x1; x <= bounds.x2; x += 1) {
      const dx = (x - center.x) / radiusX;
      const dy = (y - center.y) / radiusY;
      if (dx * dx + dy * dy <= 1) carveCell(layout, x, y, style, zone.id);
    }
  }
  return zone;
}

function carveRect(
  layout: LayoutCandidate,
  boundsInput: Bounds,
  style: FloorStyle,
  preserveZone = true,
): void {
  const bounds = normalizeBounds(boundsInput);
  for (let y = bounds.y1; y <= bounds.y2; y += 1) {
    for (let x = bounds.x1; x <= bounds.x2; x += 1) {
      carveCell(layout, x, y, style, null, preserveZone);
    }
  }
}

function carvePath(
  layout: LayoutCandidate,
  from: Point,
  to: Point,
  width: number,
  style: FloorStyle,
  horizontalFirst: boolean,
): void {
  const half = Math.floor(width / 2);
  const carveHorizontal = (x1: number, x2: number, y: number) =>
    carveRect(layout, { x1, y1: y - half, x2, y2: y + half }, style);
  const carveVertical = (y1: number, y2: number, x: number) =>
    carveRect(layout, { x1: x - half, y1, x2: x + half, y2 }, style);

  if (horizontalFirst) {
    carveHorizontal(from.x, to.x, from.y);
    carveVertical(from.y, to.y, to.x);
  } else {
    carveVertical(from.y, to.y, from.x);
    carveHorizontal(from.x, to.x, to.y);
  }
}

const SAND_PATH: FloorStyle = { terrain: 'path', surface: 'sand', renderRole: 'path' };
const SHALLOWS: FloorStyle = { terrain: 'water', surface: 'water', renderRole: 'water' };

// Each landing leaves a clear skyline three tiles north of the pad. Keep the
// return trip on the same tile even when a side gallery or bridge moves.
function land(layout: LayoutCandidate, at: Point): LayoutCandidate {
  layout.spawn = { ...at };
  layout.extraction = { ...at };
  return layout;
}

function buildPiers(theme: ExpeditionTheme, random: SeededRandom): LayoutCandidate {
  const l = createBaseLayout();
  const mid = random.int(22, 27);
  const jetty = random.int(21, 26);
  const west = random.int(6, 10);
  const east = random.int(38, 42);
  const dock = (i: number, x: number, y: number, kind: ZoneKind, style: FloorStyle, span = 4) =>
    addRectZone(
      l,
      theme.id,
      theme.roomNames[i],
      kind,
      { x1: x - span, x2: x + span, y1: y - 3, y2: y + 3 },
      style,
    );
  // Long central breakwater, a cross pier and two offset fingers.
  const landing = dock(0, mid, 11, 'dock', WOOD_FLOOR, 5);
  dock(1, west, random.int(9, 13), 'warehouse', WOOD_FLOOR);
  dock(2, east, jetty, 'dock', STONE_FLOOR);
  dock(3, west, jetty + random.int(6, 10), 'dock', WOOD_FLOOR);
  dock(4, mid, jetty + 10, 'warehouse', STONE_FLOOR);
  const light = addEllipseZone(
    l,
    theme.id,
    theme.roomNames[5],
    { x: east, y: 41 },
    5,
    5,
    STONE_FLOOR,
    'lighthouse',
  );
  carveRect(l, { x1: west - 1, x2: west + 1, y1: 12, y2: jetty + 8 }, WOOD_FLOOR);
  carveRect(l, { x1: mid - 1, x2: mid + 1, y1: 14, y2: jetty + 7 }, STONE_FLOOR);
  carveRect(l, { x1: west, x2: east - 4, y1: jetty - 1, y2: jetty + 1 }, WOOD_FLOOR);
  carveRect(l, { x1: east - 1, x2: east + 1, y1: jetty + 3, y2: light.center.y - 4 }, STONE_FLOOR);
  // A flooded crossing completes a loop. The deep water outside it blocks movement.
  const y = jetty + random.int(9, 11);
  carveRect(l, { x1: mid + 4, x2: east - 1, y1: y, y2: y + 1 }, SHALLOWS);
  return land(l, { x: mid, y: landing.center.y - 1 });
}

function buildTheatre(theme: ExpeditionTheme, random: SeededRandom): LayoutCandidate {
  const l = createBaseLayout();
  const mid = random.int(23, 26);
  const reach = random.int(12, 14);
  const balcony = random.int(30, 33);
  const stage = addRectZone(
    l,
    theme.id,
    theme.roomNames[0],
    'stage',
    { x1: mid - 8, x2: mid + 8, y1: 7, y2: 13 },
    WOOD_FLOOR,
  );
  addRectZone(
    l,
    theme.id,
    theme.roomNames[1],
    'seats',
    { x1: mid - 9, x2: mid + 9, y1: 15, y2: 18 },
    STONE_FLOOR,
  );
  const seats = addEllipseZone(
    l,
    theme.id,
    theme.roomNames[2],
    { x: mid, y: balcony - 5 },
    reach,
    10,
    WOOD_FLOOR,
    'seats',
  );
  for (const side of [-1, 1]) {
    const x = mid + 16 * side;
    addRectZone(
      l,
      theme.id,
      theme.roomNames[side < 0 ? 3 : 4],
      'backstage',
      { x1: x - 4, x2: x + 4, y1: random.int(4, 6), y2: 16 },
      WOOD_FLOOR,
    );
    carveRect(l, { x1: x, x2: mid + side * 8, y1: 10, y2: 12 }, WOOD_FLOOR);
    // Outer horseshoe aisles curve back around the seats to the booth.
    for (let y = 16; y <= balcony + 10; y++) {
      const u = Math.max(0, y - balcony) / 10;
      const edge = mid + side * Math.round(16 * Math.cos((u * Math.PI) / 2));
      carveRect(l, { x1: edge - 1, x2: edge + 1, y1: y - 1, y2: y + 1 }, STONE_FLOOR);
    }
    carveRect(l, { x1: mid + side * 6, x2: mid + side * 8, y1: 13, y2: 21 }, WOOD_FLOOR);
    carveRect(l, { x1: x, x2: mid + side * 9, y1: balcony - 5, y2: balcony - 3 }, STONE_FLOOR);
    for (let row = 0; row < 4; row++) {
      const y = seats.center.y - 4 + row * 3;
      for (let offset = 2; offset <= reach - 4; offset++) {
        const col = mid + side * offset;
        l.cells[y - Math.floor(offset / 6)][col] = wallCell();
      }
    }
  }
  carveRect(l, { x1: mid - 1, x2: mid + 1, y1: 17, y2: balcony + 8 }, WOOD_FLOOR);
  addRectZone(
    l,
    theme.id,
    theme.roomNames[5],
    'backstage',
    { x1: mid - 4, x2: mid + 4, y1: balcony + 7, y2: balcony + 13 },
    WOOD_FLOOR,
  );
  return land(l, { x: mid, y: stage.bounds.y1 + 2 });
}

function buildSummit(theme: ExpeditionTheme, random: SeededRandom): LayoutCandidate {
  const l = createBaseLayout();
  const dome = (i: number, x: number, y: number, r: number, kind: ZoneKind = 'dome') =>
    addEllipseZone(l, theme.id, theme.roomNames[i], { x, y }, r, r - 1, STONE_FLOOR, kind);
  const main = dome(0, random.int(22, 27), 11, 7);
  // A flat northern lip reveals the split dome across the full width of the observation deck.
  for (let dx = -2; dx <= 2; dx++) carveCell(l, main.center.x + dx, main.bounds.y1, STONE_FLOOR, main.id);
  const transit = dome(1, random.int(7, 10), random.int(15, 19), 6);
  const ridge = addRectZone(
    l,
    theme.id,
    theme.roomNames[2],
    'bridge',
    { x1: 17, x2: 32, y1: 24, y2: 27 },
    SAND_PATH,
  );
  const bunk = dome(3, random.int(9, 13), random.int(35, 39), 6, 'lodge');
  const workshop = dome(4, random.int(38, 41), random.int(18, 24), 6, 'workshop');
  const plates = dome(5, random.int(32, 39), random.int(38, 42), 6, 'archives');
  // Stepped ridge paths between the domes stay three cells wide. Only the
  // exposed parts of the trail get the crunchy snow footstep.
  function bridge(a: Zone, b: Zone) {
    const dx = b.center.x - a.center.x,
      dy = b.center.y - a.center.y;
    const n = Math.max(Math.abs(dx), Math.abs(dy));
    for (let k = 0; k <= n; k++) {
      const x = Math.round(a.center.x + (dx * k) / n),
        y = Math.round(a.center.y + (dy * k) / n);
      for (let j = y - 1; j <= y + 1; j++)
        for (let i = x - 1; i <= x + 1; i++) {
          if (!l.cells[j][i].zoneId) carveCell(l, i, j, SAND_PATH, null);
        }
    }
  }
  bridge(main, transit);
  bridge(main, workshop);
  bridge(transit, bunk);
  bridge(bunk, ridge);
  bridge(ridge, workshop);
  bridge(workshop, plates);
  bridge(ridge, plates);
  return land(l, { x: main.center.x, y: main.bounds.y1 + 2 });
}

function buildBazaar(theme: ExpeditionTheme, random: SeededRandom): LayoutCandidate {
  const l = createBaseLayout();
  const mid = random.int(23, 26);
  const court = addRectZone(
    l,
    theme.id,
    theme.roomNames[0],
    'fountain',
    { x1: mid - 6, x2: mid + 6, y1: 7, y2: 16 },
    STONE_FLOOR,
  );
  const west = random.int(8, 11),
    east = random.int(38, 41),
    avenue = random.int(25, 29);
  const arcade = (i: number, x: number, y: number, kind: ZoneKind, style: FloorStyle) =>
    addRectZone(l, theme.id, theme.roomNames[i], kind, { x1: x - 5, x2: x + 5, y1: y - 5, y2: y + 5 }, style);
  arcade(1, west, 12, 'workshop', STONE_FLOOR);
  arcade(2, east, 12, 'market', SAND_PATH);
  arcade(3, west, 39, 'caravanserai', STONE_FLOOR);
  arcade(4, mid, avenue, 'market', SAND_PATH);
  arcade(5, east, 39, 'caravanserai', STONE_FLOOR);
  // Crossed trade routes with alternating stall blocks and dog-leg alleys.
  for (const x of [west, mid, east]) {
    const shift = random.int(2, 4) * (random.chance(0.5) ? 1 : -1);
    carveRect(l, { x1: x - 1, x2: x + 1, y1: 14, y2: avenue }, SAND_PATH);
    carveRect(l, { x1: x + shift - 1, x2: x + shift + 1, y1: avenue, y2: 39 }, SAND_PATH);
  }
  for (const y of [12, avenue, 39]) carveRect(l, { x1: west, x2: east, y1: y - 1, y2: y + 1 }, SAND_PATH);
  for (const x of [west, mid, east]) {
    const y = random.int(19, 21);
    carveRect(l, { x1: x - 5, x2: x + 5, y1: y - 1, y2: y + 1 }, SAND_PATH);
    for (const side of [-1, 1])
      carveRect(l, { x1: x + side * 4, x2: x + side * 5, y1: y, y2: avenue }, SAND_PATH);
  }
  return land(l, { x: mid, y: court.bounds.y1 + 2 });
}

// Room order also indexes the spoken room names in sites.yaml. Keep three
// solid rows above the landing for the arrival scenery and its cast shadow.
function floorPlan(theme: ExpeditionTheme) {
  const layout = createBaseLayout();
  function room(kind: ZoneKind, x1: number, y1: number, x2: number, y2: number, style = STONE_FLOOR) {
    return addRectZone(layout, theme.id, theme.roomNames[layout.zones.length], kind, { x1, y1, x2, y2 }, style);
  }
  function aisle(x1: number, y1: number, x2: number, y2: number, style = STONE_FLOOR) {
    carveRect(layout, { x1, y1, x2, y2 }, style);
  }
  return { layout, room, aisle };
}

function buildSchool(theme: ExpeditionTheme, random: SeededRandom): LayoutCandidate {
  const { layout, room, aisle } = floorPlan(theme);
  const mid = random.int(22, 27);
  const split = random.int(18, 22);
  room('hall', mid - 5, 6, mid + 5, 33);
  room('classroom', 5, 7, mid - 8, split - 3, WOOD_FLOOR);
  room('laboratory', mid + 8, 7, 44, split - 3);
  room('refectory', 5, split + 2, mid - 8, 33);
  room('band', mid + 8, split + 2, 44, 33, WOOD_FLOOR);
  room('stage', mid - 10, 37, mid + 10, 44, WOOD_FLOOR);
  // Both end doors open into the hall. A second set of doors connects the
  // classrooms to the cafeteria and band room without retracing the hall.
  for (const side of [-1, 1]) {
    for (const y of [random.int(10, split - 5), random.int(split + 4, 30)]) {
      aisle(mid + 6 * side, y - 1, mid + 7 * side, y + 1);
    }
    const x = mid + side * random.int(10, 14);
    aisle(x - 1, split - 2, x + 1, split + 1);
    aisle(mid + side * 3 - 1, 34, mid + side * 3 + 1, 36);
  }
  return land(layout, { x: mid, y: 8 });
}

function buildLibrary(theme: ExpeditionTheme, random: SeededRandom): LayoutCandidate {
  const { layout, room, aisle } = floorPlan(theme);
  const mid = random.int(23, 26);
  const end = random.int(28, 31);
  room('circulation', mid - 8, 5, mid + 8, 11, WOOD_FLOOR);
  room('stacks', mid - 7, 15, mid - 2, end, WOOD_FLOOR);
  room('stacks', mid + 2, 15, mid + 7, end, WOOD_FLOOR);
  room('computers', 3, 16, mid - 11, end - 1);
  room('reading-room', mid + 11, 16, 46, end - 1, WOOD_FLOOR);
  addEllipseZone(layout, theme.id, theme.roomNames[5], { x: mid, y: 39 }, 8, 6, WOOD_FLOOR, 'story');
  for (const side of [-1, 1]) {
    const x = mid + 4 * side;
    aisle(x - 1, 12, x + 1, 14);
    aisle(x - 1, end + 1, x + 1, 35, WOOD_FLOOR);
  }
  // Cross aisles connect all four bays. Keep their intervening shelves opaque.
  for (const y of [random.int(17, 19), end - 3]) {
    aisle(mid - 10, y, mid + 10, y + 1, WOOD_FLOOR);
  }
  return land(layout, { x: mid, y: 7 });
}

function buildRecCenter(theme: ExpeditionTheme, random: SeededRandom): LayoutCandidate {
  const { layout, room, aisle } = floorPlan(theme);
  const mid = random.int(23, 26);
  const top = random.int(15, 17);
  room('gym', mid - 8, 5, mid + 8, 12, WOOD_FLOOR);
  addRingZone(layout, theme.id, theme.roomNames[1], 'track',
    { x1: mid - 10, y1: top, x2: mid + 10, y2: 36 }, 3, WOOD_FLOOR);
  room('pool', mid - 5, top + 5, mid + 5, 31);
  room('studio', 2, top + 1, mid - 13, 34);
  room('games', mid + 13, top + 1, 47, 34, WOOD_FLOOR);
  room('changing', mid - 7, 39, mid + 7, 45);
  aisle(mid - 2, 13, mid + 2, top - 1);
  aisle(mid - 1, 37, mid + 1, 38);
  for (const side of [-1, 1]) {
    const y = random.int(top + 7, 29);
    aisle(mid + side * 12, y - 1, mid + side * 6, y + 1);
  }
  // An ankle-deep strip through the pool leaves dry borders for furniture.
  aisle(mid - 3, top + 7, mid + 3, 29, SHALLOWS);
  return land(layout, { x: mid, y: 7 });
}

function buildTerminal(theme: ExpeditionTheme, random: SeededRandom): LayoutCandidate {
  const { layout, room, aisle } = floorPlan(theme);
  const mid = random.int(23, 26);
  const depth = random.int(19, 23);
  room('waiting', mid - 7, 6, mid + 7, 14);
  room('tickets', 4, 6, mid - 10, 14, WOOD_FLOOR);
  room('newsstand', mid + 10, 6, 45, 14, WOOD_FLOOR);
  room('concourse', 4, depth, 45, depth + 5);
  for (const side of [-1, 1]) {
    const x = mid + side * random.int(10, 14);
    room('platform', x - 3, depth + 6, x + 3, random.int(41, 46));
    aisle(mid + side * 8, 10, mid + side * 9, 12);
    aisle(mid + side * 14 - 1, 15, mid + side * 14 + 1, depth - 1);
  }
  aisle(mid - 2, 15, mid + 2, depth - 1);
  return land(layout, { x: mid, y: 8 });
}

export function buildLayout(theme: ExpeditionTheme, random: SeededRandom): LayoutCandidate {
  switch (theme.id) {
    case 'school':
      return buildSchool(theme, random);
    case 'library':
      return buildLibrary(theme, random);
    case 'rec':
      return buildRecCenter(theme, random);
    case 'depot':
      return buildTerminal(theme, random);
    case 'harbor':
      return buildPiers(theme, random);
    case 'theatre':
      return buildTheatre(theme, random);
    case 'observatory':
      return buildSummit(theme, random);
    case 'caravan':
      return buildBazaar(theme, random);
    case 'scriptorium':
      return buildScriptorium(theme, random);
    case 'cathedral':
      return buildCathedral(theme, random);
    case 'university':
      return buildUniversity(theme, random);
    case 'gardens':
      return buildGardens(theme, random, true);
  }
}

function buildScriptorium(theme: ExpeditionTheme, random: SeededRandom): LayoutCandidate {
  const layout = createBaseLayout();
  const generated = withRotSeed(random.uint32(), () => {
    const raw = Array.from({ length: MAP_HEIGHT }, () => Array.from({ length: MAP_WIDTH }, () => 1));
    const digger = new RotMap.Digger(MAP_WIDTH, MAP_HEIGHT, {
      roomWidth: [5, 12],
      roomHeight: [4, 8],
      corridorLength: [2, 8],
      dugPercentage: 0.29,
      timeLimit: 1200,
    });
    digger.create((x, y, value) => {
      if (x >= 0 && x < MAP_WIDTH && y >= 0 && y < MAP_HEIGHT) raw[y][x] = value;
    });
    const rooms = digger.getRooms().map((room) => ({
      x1: room.getLeft(),
      y1: room.getTop(),
      x2: room.getRight(),
      y2: room.getBottom(),
    }));
    return { raw, rooms };
  });

  for (let y = 1; y < MAP_HEIGHT - 1; y += 1) {
    for (let x = 1; x < MAP_WIDTH - 1; x += 1) {
      if (generated.raw[y][x] === 0 || generated.raw[y][x] === 2) {
        carveCell(layout, x, y, STONE_FLOOR, null);
      }
    }
  }

  const kinds: readonly ZoneKind[] = [
    'scriptorium',
    'stacks',
    'reading-room',
    'refectory',
    'workshop',
    'archives',
    'stacks',
    'archives',
    'reading-room',
  ];
  generated.rooms.forEach((bounds, index) => {
    addRectZone(
      layout,
      theme.id,
      theme.roomNames[index % theme.roomNames.length],
      kinds[index % kinds.length],
      bounds,
      index % 3 === 0 ? WOOD_FLOOR : STONE_FLOOR,
    );
  });

  const spawnZone = layout.zones[0];
  layout.spawn = spawnZone ? { ...spawnZone.center } : { x: 25, y: 25 };
  layout.extraction = { ...layout.spawn };
  return layout;
}

function buildCathedral(theme: ExpeditionTheme, random: SeededRandom): LayoutCandidate {
  const layout = createBaseLayout();
  const centerX = 25 + random.int(-2, 2);
  const crossingY = 24 + random.int(-2, 2);
  const halfWidth = random.int(2, 3);

  addRectZone(
    layout,
    theme.id,
    theme.roomNames[2],
    'choir',
    {
      x1: centerX - 5,
      y1: 4,
      x2: centerX + 5,
      y2: crossingY - 7,
    },
    STONE_FLOOR,
  );
  addRectZone(
    layout,
    theme.id,
    theme.roomNames[0],
    'nave',
    {
      x1: centerX - halfWidth,
      y1: 10,
      x2: centerX + halfWidth,
      y2: 43,
    },
    STONE_FLOOR,
  );
  addRectZone(
    layout,
    theme.id,
    theme.roomNames[1],
    'transept',
    {
      x1: 7,
      y1: crossingY - halfWidth,
      x2: 42,
      y2: crossingY + halfWidth,
    },
    STONE_FLOOR,
  );
  addRectZone(
    layout,
    theme.id,
    theme.roomNames[3],
    'chapel',
    {
      x1: 11,
      y1: 10,
      x2: 18,
      y2: 17,
    },
    STONE_FLOOR,
  );
  addRectZone(
    layout,
    theme.id,
    theme.roomNames[4],
    'chapel',
    {
      x1: 32,
      y1: 10,
      x2: 39,
      y2: 17,
    },
    STONE_FLOOR,
  );
  addRingZone(
    layout,
    theme.id,
    theme.roomNames[5],
    'cloister',
    {
      x1: 33,
      y1: 30,
      x2: 45,
      y2: 44,
    },
    2,
    STONE_FLOOR,
  );
  addRectZone(
    layout,
    theme.id,
    theme.roomNames[6],
    'crypt',
    {
      x1: 5,
      y1: 33,
      x2: 15,
      y2: 43,
    },
    STONE_FLOOR,
  );
  const narthex = addRectZone(
    layout,
    theme.id,
    theme.roomNames[7],
    'narthex',
    {
      x1: centerX - 7,
      y1: 39,
      x2: centerX + 7,
      y2: 46,
    },
    STONE_FLOOR,
  );

  carvePath(layout, { x: 18, y: 14 }, { x: centerX, y: 14 }, 2, STONE_FLOOR, true);
  carvePath(layout, { x: 32, y: 14 }, { x: centerX, y: 14 }, 2, STONE_FLOOR, true);
  carvePath(layout, { x: 15, y: 38 }, { x: centerX, y: 38 }, 2, STONE_FLOOR, true);
  carvePath(layout, { x: 33, y: 37 }, { x: centerX, y: 37 }, 2, STONE_FLOOR, true);

  layout.spawn = { ...narthex.center };
  layout.extraction = { ...layout.spawn };
  return layout;
}

function buildUniversity(theme: ExpeditionTheme, random: SeededRandom): LayoutCandidate {
  const layout = createBaseLayout();
  const auxiliaryCampus = withRotSeed(random.uint32(), () => {
    const raw = Array.from({ length: MAP_HEIGHT }, () => Array.from({ length: MAP_WIDTH }, () => 1));
    const uniform = new RotMap.Uniform(MAP_WIDTH, MAP_HEIGHT, {
      roomWidth: [4, 9],
      roomHeight: [4, 7],
      roomDugPercentage: 0.16,
      timeLimit: 900,
    });
    const result = uniform.create((x, y, value) => {
      if (x >= 0 && x < MAP_WIDTH && y >= 0 && y < MAP_HEIGHT) raw[y][x] = value;
    });
    return {
      raw,
      centers: result
        ? uniform.getRooms().map((room) => {
            const [x, y] = room.getCenter();
            return { x, y };
          })
        : [],
    };
  });

  for (let y = 1; y < MAP_HEIGHT - 1; y += 1) {
    for (let x = 1; x < MAP_WIDTH - 1; x += 1) {
      if (auxiliaryCampus.raw[y][x] === 0) carveCell(layout, x, y, STONE_FLOOR, null);
    }
  }

  const courtyardCenter = { x: 25 + random.int(-1, 1), y: 25 + random.int(-1, 1) };
  const courtyardHalf = random.int(5, 6);
  const courtyard = addRectZone(
    layout,
    theme.id,
    theme.roomNames[7],
    'courtyard',
    {
      x1: courtyardCenter.x - courtyardHalf,
      y1: courtyardCenter.y - courtyardHalf,
      x2: courtyardCenter.x + courtyardHalf,
      y2: courtyardCenter.y + courtyardHalf,
    },
    GRASS_FLOOR,
  );

  const arcade = {
    x1: courtyard.bounds.x1 - 3,
    y1: courtyard.bounds.y1 - 3,
    x2: courtyard.bounds.x2 + 3,
    y2: courtyard.bounds.y2 + 3,
  };
  carveRect(layout, { x1: arcade.x1, y1: arcade.y1, x2: arcade.x2, y2: arcade.y1 + 2 }, STONE_FLOOR);
  carveRect(layout, { x1: arcade.x1, y1: arcade.y2 - 2, x2: arcade.x2, y2: arcade.y2 }, STONE_FLOOR);
  carveRect(layout, { x1: arcade.x1, y1: arcade.y1, x2: arcade.x1 + 2, y2: arcade.y2 }, STONE_FLOOR);
  carveRect(layout, { x1: arcade.x2 - 2, y1: arcade.y1, x2: arcade.x2, y2: arcade.y2 }, STONE_FLOOR);

  const rooms = [
    addRectZone(
      layout,
      theme.id,
      theme.roomNames[0],
      'lecture-hall',
      { x1: 4, y1: 4, x2: 15 + random.int(-1, 1), y2: 13 },
      WOOD_FLOOR,
    ),
    addRectZone(
      layout,
      theme.id,
      theme.roomNames[1],
      'laboratory',
      { x1: 34 + random.int(-1, 1), y1: 4, x2: 45, y2: 13 },
      STONE_FLOOR,
    ),
    addRectZone(
      layout,
      theme.id,
      theme.roomNames[2],
      'registrar',
      { x1: 4, y1: 18, x2: 13, y2: 30 },
      WOOD_FLOOR,
    ),
    addRectZone(
      layout,
      theme.id,
      theme.roomNames[3],
      'special-collections',
      { x1: 36, y1: 18, x2: 45, y2: 30 },
      WOOD_FLOOR,
    ),
    addRectZone(
      layout,
      theme.id,
      theme.roomNames[4],
      'dormitory',
      { x1: 4, y1: 36, x2: 15, y2: 45 },
      WOOD_FLOOR,
    ),
    addRectZone(
      layout,
      theme.id,
      theme.roomNames[5],
      'commons',
      { x1: 34, y1: 36, x2: 45, y2: 45 },
      STONE_FLOOR,
    ),
    addRectZone(
      layout,
      theme.id,
      theme.roomNames[6],
      'observatory',
      { x1: 20, y1: 5, x2: 29, y2: 12 },
      STONE_FLOOR,
    ),
  ];

  for (const [index, room] of rooms.entries()) {
    const target = {
      x: Math.max(arcade.x1, Math.min(arcade.x2, room.center.x)),
      y: Math.max(arcade.y1, Math.min(arcade.y2, room.center.y)),
    };
    carvePath(layout, room.center, target, 2, STONE_FLOOR, index % 2 === 0);
  }

  for (const [index, center] of auxiliaryCampus.centers.entries()) {
    const target = {
      x: Math.max(arcade.x1, Math.min(arcade.x2, center.x)),
      y: Math.max(arcade.y1, Math.min(arcade.y2, center.y)),
    };
    carvePath(layout, center, target, 1, STONE_FLOOR, index % 2 === 0);
  }

  layout.spawn = { ...courtyard.center };
  layout.extraction = { ...layout.spawn };
  return layout;
}

function buildGardens(
  theme: ExpeditionTheme,
  random: SeededRandom,
  includeCellularField: boolean,
): LayoutCandidate {
  const layout = createBaseLayout();

  if (includeCellularField) {
    const raw = withRotSeed(random.uint32(), () => {
      const cells = Array.from({ length: MAP_HEIGHT }, () => Array.from({ length: MAP_WIDTH }, () => 1));
      const cellular = new RotMap.Cellular(MAP_WIDTH, MAP_HEIGHT, { topology: 8 });
      cellular.randomize(0.49);
      for (let iteration = 0; iteration < 4; iteration += 1) cellular.create();
      cellular.connect((x, y, value) => {
        cells[y][x] = value;
      }, 0);
      return cells;
    });

    for (let y = 1; y < MAP_HEIGHT - 1; y += 1) {
      for (let x = 1; x < MAP_WIDTH - 1; x += 1) {
        if (raw[y][x] === 0) carveCell(layout, x, y, GRASS_FLOOR, null);
      }
    }
  }

  const centers: Point[] = [
    { x: 10 + random.int(-1, 1), y: 10 + random.int(-1, 1) },
    { x: 39 + random.int(-1, 1), y: 10 + random.int(-1, 1) },
    { x: 11 + random.int(-1, 1), y: 37 + random.int(-1, 1) },
    { x: 38 + random.int(-1, 1), y: 37 + random.int(-1, 1) },
    { x: 25 + random.int(-1, 1), y: 16 + random.int(-1, 1) },
    { x: 25 + random.int(-1, 1), y: 39 + random.int(-1, 1) },
  ];
  const styles = [STONE_FLOOR, GRASS_FLOOR, GRASS_FLOOR, STONE_FLOOR, GRASS_FLOOR, GRASS_FLOOR];
  const zones = centers.map((center, index) =>
    addEllipseZone(
      layout,
      theme.id,
      theme.roomNames[index],
      center,
      index % 2 === 0 ? 5 : 4,
      index % 2 === 0 ? 4 : 5,
      styles[index],
    ),
  );

  for (let index = 1; index < centers.length; index += 1) {
    const previous = index === 4 ? centers[0] : index === 5 ? centers[2] : centers[index - 1];
    carvePath(layout, previous, centers[index], 2, DIRT_PATH, random.chance(0.5));
  }

  // The keeper's rotunda has a solid footprint. Lay a continuous garden
  // path around it so it cannot partition the cellular field or cut a route.
  const house = zones[0].center;
  for (let dx = -3; dx <= 3; dx++) {
    for (let dy = -5; dy <= -1; dy++) {
      const x = house.x + dx, y = house.y + dy;
      if (Math.abs(dx) < 3 && dy > -5 && dy < -1) layout.cells[y][x] = wallCell();
      else if (!layout.cells[y][x].walkable) carveCell(layout, x, y, GRASS_FLOOR, null);
    }
  }

  const floodedPavilion = zones[2];
  for (let y = floodedPavilion.bounds.y1; y <= floodedPavilion.bounds.y2; y += 1) {
    for (let x = floodedPavilion.bounds.x1; x <= floodedPavilion.bounds.x2; x += 1) {
      const cell = layout.cells[y][x];
      if (cell.zoneId === floodedPavilion.id && random.chance(0.28)) {
        layout.cells[y][x] = floorCell(
          {
            terrain: 'water',
            surface: 'water',
            renderRole: 'water',
          },
          floodedPavilion.id,
        );
      }
    }
  }

  layout.spawn = { ...zones[0].center };
  layout.extraction = { ...layout.spawn };
  return layout;
}

export function buildFallbackLayout(theme: ExpeditionTheme, random: SeededRandom): LayoutCandidate {
  if (theme.id === 'scriptorium') return buildFallbackScriptorium(theme);
  if (theme.id === 'gardens') return buildGardens(theme, random, false);
  if (theme.id === 'cathedral') return buildCathedral(theme, new SeededRandom('fallback-cathedral'));
  return buildLayout(theme, new SeededRandom('fallback-' + theme.id));
}

function buildFallbackScriptorium(theme: ExpeditionTheme): LayoutCandidate {
  const layout = createBaseLayout();
  const specs: Array<{ bounds: Bounds; kind: ZoneKind; name: string }> = [
    { bounds: { x1: 5, y1: 5, x2: 14, y2: 13 }, kind: 'scriptorium', name: theme.roomNames[0] },
    { bounds: { x1: 20, y1: 5, x2: 29, y2: 13 }, kind: 'stacks', name: theme.roomNames[1] },
    { bounds: { x1: 35, y1: 5, x2: 44, y2: 13 }, kind: 'reading-room', name: theme.roomNames[2] },
    { bounds: { x1: 5, y1: 34, x2: 14, y2: 43 }, kind: 'refectory', name: theme.roomNames[3] },
    { bounds: { x1: 20, y1: 34, x2: 29, y2: 43 }, kind: 'workshop', name: theme.roomNames[4] },
    { bounds: { x1: 35, y1: 34, x2: 44, y2: 43 }, kind: 'archives', name: theme.roomNames[5] },
  ];
  const zones = specs.map((spec, index) =>
    addRectZone(layout, theme.id, spec.name, spec.kind, spec.bounds, index % 2 ? STONE_FLOOR : WOOD_FLOOR),
  );
  carveRect(layout, { x1: 8, y1: 23, x2: 41, y2: 26 }, STONE_FLOOR);
  for (const zone of zones) {
    carvePath(layout, zone.center, { x: zone.center.x, y: 24 }, 2, STONE_FLOOR, false);
  }
  layout.spawn = { ...zones[0].center };
  layout.extraction = { ...layout.spawn };
  return layout;
}

export function decorateLayout(layout: LayoutCandidate, random: SeededRandom): LayoutCandidate {
  const cells = layout.cells.map((row) => row.map((cell) => ({ ...cell })));
  for (let y = 1; y < MAP_HEIGHT - 1; y += 1) {
    for (let x = 1; x < MAP_WIDTH - 1; x += 1) {
      const cell = cells[y][x];
      if (!cell.walkable || cell.renderRole === 'water') continue;
      if (random.chance(0.026)) {
        cell.renderRole = cell.surface === 'grass' ? 'vegetation' : 'debris';
      } else if (random.chance(0.035)) {
        cell.renderRole = 'floor-variant';
      }
    }
  }
  return {
    ...layout,
    cells,
    zones: layout.zones.map((zone) => ({
      ...zone,
      bounds: { ...zone.bounds },
      center: { ...zone.center },
    })),
    spawn: { ...layout.spawn },
    extraction: { ...layout.extraction },
  };
}
