import type { GeneratedExpedition, PlacedPropEntity, Point, ThemeId, Zone } from './types';

// Small piles, loose paper and low lights stay underfoot. Everything else
// takes a tile at its base, regardless of the height of the painted sprite.
const loose = new Set(['paper-debris', 'books0', 'books1', 'books2', 'petals', 'lamp']);
const key = ({ x, y }: Point) => x + ',' + y;
const neighbors = ({ x, y }: Point) => [
  { x, y: y - 1 },
  { x: x + 1, y },
  { x, y: y + 1 },
  { x: x - 1, y },
];

/** A candidate is safe if every approach can still reach every other
 * approach around its base. Only search the eight surrounding squares.
 * Skipping a tight spot keeps doors and passages open without rerolling
 * the map or changing the seed's NPC and fragment placements. */
function canWalkAround(point: Point, open: (p: Point) => boolean): boolean {
  const approaches = neighbors(point).filter(open);
  if (approaches.length < 2) return false;
  const queue = [approaches[0]];
  const seen = new Set([key(point), key(approaches[0])]);
  for (const current of queue) {
    for (const next of neighbors(current)) {
      if (Math.abs(next.x - point.x) > 1 || Math.abs(next.y - point.y) > 1) continue;
      if (!seen.has(key(next)) && open(next)) {
        seen.add(key(next));
        queue.push(next);
      }
    }
  }
  return approaches.every((approach) => seen.has(key(approach)));
}

// One abandoned object for each arrival room. Size the projection to a single
// furniture base so the lantern stays visible from the tile immediately north.
const mementos: Record<ThemeId, [name: string, scale: number, side: number]> = {
  scriptorium: ['press', 0.67, 1],
  cathedral: ['bell', 0.8, -1],
  university: ['planetarium', 0.68, 1],
  gardens: ['wheelbarrow', 0.86, -1],
  harbor: ['school', 0.86, 1],
  theatre: ['piano', 0.66, -1],
  observatory: ['chronometer', 0.7, -1],
  caravan: ['spices', 0.75, 1],
};

type Furnish = (x: number, y: number, propId: string, scale?: number, rug?: string) => void;

/** Commit the actual room fixtures alongside the seeded remnants. The
 * renderer, movement, chart and keyboard routes all read the same props. */
export function furnishExpedition(world: GeneratedExpedition): GeneratedExpedition {
  const { cells, zones, spawn, themeId } = world;
  const entities = world.entities.filter((entity) => entity.kind !== 'prop');
  const occupied = new Set([key(spawn), key(world.extraction), key(world.vault.position)]);
  const blocked = new Set([key(world.vault.position)]);
  const keepClear = new Set(zones.map((z) => key(z.center)));
  const protect = (point: Point) => {
    for (const p of neighbors(point)) keepClear.add(key(p));
  };
  protect(world.vault.position);
  for (const entity of entities) {
    occupied.add(key(entity.position));
    if (entity.blocksMovement) {
      blocked.add(key(entity.position));
      protect(entity.position);
    }
  }
  const open = (p: Point) => cells[p.y]?.[p.x]?.walkable && !blocked.has(key(p));
  const props: PlacedPropEntity[] = [];
  const place = (prop: PlacedPropEntity) => {
    const { position, propId } = prop;
    const tile = key(position);
    if (occupied.has(tile) || keepClear.has(tile) || !open(position)) return;
    if (propId === 'lamp' && cells[position.y][position.x].surface === 'water') return;
    const blocksMovement = !loose.has(propId);
    if (blocksMovement) {
      if (!canWalkAround(position, open)) return;
      blocked.add(tile);
    }
    occupied.add(tile);
    props.push({ ...prop, blocksMovement });
  };
  for (const entity of world.entities) {
    if (entity.kind === 'prop') place(entity);
  }
  const fit: Furnish = (x, y, propId, scale = 0.84, rug) => {
    const zoneId = cells[y]?.[x]?.zoneId;
    if (!zoneId || Math.hypot(x - spawn.x, y - spawn.y) < 2) return;
    place({
      id: 'fitting-' + x + '-' + y,
      kind: 'prop',
      propId,
      position: { x, y },
      zoneId,
      scale,
      rug,
      blocksMovement: false,
    });
  };

  if (themeId === 'university') {
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const x = spawn.x + sx * 3,
          y = spawn.y + sy * 3;
        fit(x, y, sx < 0 ? (sy > 0 ? 'lab' : 'sphere') : sy > 0 ? 'telescope' : 'desk', 0.76);
        fit(x + sx, y + sy, 'orchard', 0.77);
      }
    }
  } else if (themeId === 'cathedral') {
    const nave = zones.find((z) => z.kind === 'nave');
    for (const side of [-1, 1]) {
      fit(spawn.x + side * 2, spawn.y + 1, 'stand', 0.78);
      for (const n of [-3, 3]) fit(spawn.x + side * 4, spawn.y + n, 'broken', 0.85);
      fit(spawn.x + side * 5, spawn.y, 'pew', 0.8);
      if (!nave) continue;
      const start = zones.find((z) => z.kind === 'choir')?.bounds.y1 ?? nave.bounds.y1;
      for (let y = start; y <= spawn.y - 2; y++) {
        const x = nave.center.x + side * 2;
        if ((spawn.y - y) % 6 === 0) fit(x, y, 'pew', 0.71);
        if ((spawn.y - y) % 5 === 3) fit(x, y, 'stand', 0.72);
      }
    }
  } else if (themeId === 'gardens') {
    fit(spawn.x - 3, spawn.y - 2, 'owl', 0.8);
    fit(spawn.x + 3, spawn.y - 2, 'seedbank', 0.8);
    zones.forEach(({ center, kind }, index) => {
      if (kind !== 'clearing' || key(center) === key(spawn)) return;
      for (const side of [-1, 1]) {
        fit(center.x + side * 3, center.y, index === 1 ? 'owl' : index === 3 ? 'crate' : 'urn', 0.74);
      }
    });
  }

  for (const zone of zones) {
    const { x1, y1, x2, y2 } = zone.bounds;
    if (['harbor', 'theatre', 'observatory', 'caravan'].includes(themeId)) {
      furnishWorkplace(world, zone, (x, y, ...rest) => {
        if (cells[y]?.[x]?.zoneId === zone.id) fit(x, y, ...rest);
      });
    } else if (
      [
        'scriptorium',
        'reading-room',
        'workshop',
        'lecture-hall',
        'laboratory',
        'observatory',
        'refectory',
        'special-collections',
        'transept',
        'chapel',
        'choir',
      ].includes(zone.kind)
    ) {
      const instrument = zone.kind === 'laboratory' || zone.kind === 'observatory';
      const primary =
        themeId === 'cathedral'
          ? 'pew'
          : zone.kind === 'laboratory'
            ? 'lab'
            : zone.kind === 'observatory'
              ? 'sphere'
              : 'desk';
      const rug = themeId === 'cathedral' ? 'rug2' : themeId === 'university' ? 'rug1' : 'rug0';
      fit(x1 + 1, y1 + 1, primary, 0.64, rug);
      if (themeId === 'university') fit(x2 - 1, y2 - 1, instrument ? 'telescope' : 'sphere', 0.78);
      if (themeId === 'scriptorium') fit(x2 - 1, y2 - 1, 'books1', 0.98);
    }
  }
  // Use only the space left after the regular furniture and mission pieces.
  // Keep a full aisle down each axis of the transporter.
  const [name, scale, side] = mementos[themeId];
  const arrival = cells[spawn.y][spawn.x].zoneId;
  const count = props.length;
  const candidates = [
    [3, 1],
    [3, -1],
    [-3, 1],
    [-3, -1],
    [4, 2],
    [-4, 2],
    [2, -2],
    [2, 2],
    [-2, 2],
    [-2, -2],
  ]
    .map(([dx, dy]) => ({ x: spawn.x + dx * side, y: spawn.y + dy }))
    .filter(({ x, y }) => cells[y]?.[x]?.zoneId === arrival && cells[y][x].surface !== 'water');
  // Leave visual breathing room around larger instruments where possible.
  // A small Scriptorium may only have a single free spot against the wall.
  const space = (point: Point) =>
    neighbors(point).filter((p) => open(p) && !occupied.has(key(p))).length;
  candidates.sort((a, b) => space(b) - space(a));
  for (const { x, y } of candidates) {
    fit(x, y, name, scale);
    if (props.length !== count) break;
  }
  return { ...world, entities: [...entities, ...props] };
}

function furnishWorkplace(world: GeneratedExpedition, zone: Zone, furnish: Furnish) {
  const { x1, x2, y1, y2 } = zone.bounds;
  const { x, y } = zone.center;
  const l = x1 + 1,
    r = x2 - 1,
    t = y1 + 1,
    b = y2 - 1;
  switch (world.themeId) {
    case 'harbor':
      if (zone.kind === 'warehouse') {
        furnish(l, t, 'desk', 0.69, 'rug0');
        furnish(r, t, 'bookBox');
        furnish(l, b, 'crate');
        furnish(r, b, 'lamp');
        furnish(r - 1, b, 'net');
        furnish(x1, y, 'bookBox', 0.89);
        furnish(x1, y + 1, 'crate', 0.75);
        furnish(x2, y - 1, 'books1', 1.1);
      } else if (zone.kind === 'lighthouse') {
        furnish(x - 3, y, 'telescope', 0.78);
        furnish(x + 3, y, 'lamp');
        furnish(x + 1, y - 3, 'desk', 0.67, 'rug0');
        furnish(x + 2, y + 3, 'sphere', 0.68);
        furnish(x - 2, y + 3, 'glassRack');
        furnish(x, y2, 'books2');
      } else {
        furnish(l, t, 'net');
        furnish(r, t, 'bookBox');
        furnish(r, b, 'crate');
        furnish(l, b, 'bookBox');
        furnish(x - 2, b, 'net', 0.88);
        furnish(x2, y + 1, 'lamp');
        if (zone.id !== world.zones[0].id) {
          furnish(x - 1, y1, 'books1');
          furnish(x + 1, y1, 'bookBox');
          furnish(x1, y - 1, 'desk', 0.62, 'rug0');
        }
      }
      break;
    case 'theatre':
      if (zone.kind === 'backstage') {
        furnish(l, t, 'desk', 0.72, 'rug2');
        furnish(r, t, 'seat');
        furnish(l, b, 'books1');
        furnish(r, b, 'score');
        furnish(x1, y + 1, 'wardrobe', 0.61);
        furnish(x1, y + 2, 'bookBox', 0.79);
        furnish(x2, y, 'harp', 0.98, 'rug2');
        furnish(x2, y - 1, 'seat');
        furnish(x + 1, y2, 'lamp', 0.93);
      } else if (zone.kind === 'stage') {
        for (const side of [-1, 1]) {
          furnish(x + side * 4, t, side < 0 ? 'harp' : 'score', 1.02, 'rug2');
          furnish(x + side * 5, b, side < 0 ? 'chandelier' : 'seat', 0.83);
          furnish(x + side * 5, t, side < 0 ? 'seat' : 'books1', 0.8);
          furnish(x + side * 4, b, side < 0 ? 'petals' : 'score');
          furnish(x + side * 7, y, 'wardrobe', 0.68);
          furnish(x + side * 7, y - 1, 'seat', 1);
        }
      } else if (y2 - y1 < 5) {
        for (const side of [-1, 1]) {
          furnish(x + side * 3, y1, 'score');
          furnish(x + side * 4, y1, 'seat');
          furnish(x + side * 2, y2, 'books1');
          furnish(x + side * 6, y2, 'harp', 0.87);
        }
      } else {
        furnish(x - 3, b, 'chandelier', 0.81);
      }
      break;
    case 'observatory':
      if (zone.kind === 'bridge') {
        for (const side of [-1, 1]) {
          furnish(x + side * 4, y1, 'glassRack', 0.68);
          furnish(x + side * 6, y2, 'lamp', 0.84);
        }
        break;
      }
      if (zone.kind === 'dome') {
        furnish(x - 3, y - 1, 'telescope', 0.69);
        furnish(x + 3, y - 1, 'stove', 0.87);
        furnish(x + 3, y + 2, 'glassRack');
        furnish(x - 3, y + 2, 'books2');
        furnish(x - 1, y + 4, 'sphere', 0.64);
      } else {
        const lodge = zone.kind === 'lodge';
        const archive = zone.kind === 'archives';
        for (const side of [-1, 1]) {
          furnish(x + side * 3, y - 2, archive ? 'bookBox' : lodge ? 'stove' : 'glassRack', 0.82);
          furnish(x + side * 4, y + 1, archive ? 'books1' : lodge ? 'seat' : 'telescope', 0.7);
          furnish(x + side * 3, y + 2, side > 0 ? 'desk' : 'books0', 0.66, 'rug0');
        }
        furnish(x, y - 3, archive ? 'lodge' : lodge ? 'desk' : 'sphere', 0.63);
        furnish(x, y + 3, archive ? 'desk' : lodge ? 'bookBox' : 'glassRack', 0.68);
      }
      break;
    case 'caravan':
      if (zone.kind === 'workshop') {
        for (const side of [-1, 1]) {
          furnish(x + side * 3, t, 'dyeVat');
          furnish(x + side * 3, b, 'kelims');
          furnish(x + side * 2, t, 'waterJar');
          furnish(x + side * 2, b, 'dyeVat', 0.79, 'rug0');
        }
        furnish(x1, y - 1, 'stall2', 0.62);
        furnish(x1, y + 1, 'dyeVat');
        furnish(x2, y + 2, 'books0');
      } else if (zone.kind === 'market') {
        for (const side of [-1, 1]) {
          furnish(x + side * 3, t, side > 0 ? 'kelims' : 'bookBox');
          furnish(x + side * 4, t, 'waterJar');
          furnish(x + side * 4, b, 'dyeVat');
          furnish(x + side * 3, b, 'stall0', 0.69);
          furnish(x + side * 2, b, 'books1');
          furnish(x + side * 4, y + 1, 'lamp', 0.96);
          furnish(x + side * 4, y - 1, 'kelims', 0.89, 'rug0');
        }
      } else {
        furnish(l, t, 'waterJar');
        furnish(r, t, 'kelims');
        furnish(l, b, 'desk', 0.7, 'rug2');
        furnish(r, b, 'lamp');
        furnish(l + 1, b, 'books1');
        furnish(r - 1, b, 'bookBox');
        if (zone.kind === 'fountain') {
          furnish(x1, y, 'dyeVat', 0.89, 'rug0');
          furnish(x2, y, 'waterJar', 1.02);
          furnish(l + 1, t, 'bookBox');
        } else {
          furnish(x + 2, t, 'bookBox');
          furnish(x - 2, t, 'sundial');
          furnish(x2, y, 'stall0', 0.67);
          furnish(x1, y, 'stall1', 0.66);
          furnish(x1, y + 1, 'waterJar');
        }
      }
  }
}
