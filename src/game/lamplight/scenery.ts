import archive from '../../../public/lamplight/ruins/frames.json';
import { SeededRandom } from '@/game/expeditions/rng';
import type { GeneratedExpedition, Zone } from '@/game/expeditions/types';

export interface RuinLight {
  x: number;
  y: number;
  radius: number;
  intensity: number;
  color: number;
}

export type Stamp = {
  name: string;
  x: number;
  y: number;
  scale: number;
  alpha: number;
  solid?: boolean;
  contact?: Wash;
};
export type Wash = {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  alpha: number;
  tint: number;
};
export const STEP = 80;
export const BRASS = 0xff983f;

// Solid furniture occupies one tile. Fit the taller paintings so a character
// just behind them can keep both hands clear of the canopy or desk. Large
// decorative versions against walls retain their full scale.
const fittings: Record<string, [maxScale: number, originY: number]> = {
  desk: [0.54, 119],
  lab: [0.62, 116],
  telescope: [0.6, 123],
  sphere: [0.52, 131],
  orchard: [0.67, 104],
  stand: [0.66, 106],
  owl: [0.69, 90],
  seedbank: [0.64, 88],
  wardrobe: [0.58, 111],
  harp: [0.95, 77],
  chandelier: [0.51, 79],
  lodge: [0.6, 112],
  stall0: [0.58, 118],
  stall1: [0.58, 118],
  stall2: [0.58, 118],
};

// Damage radiates from the object that caused it. These are floor-level
// marks, never a second obstacle. Keep the end of the spill short of the
// next tile's center, where a journal or a person could be standing.
const damage: Record<string, string> = {
  press: 'inkspill',
  bell: 'impact',
  planetarium: 'astrolabe',
  wheelbarrow: 'seedtrail',
  school: 'washout',
  piano: 'velvetspill',
  chronometer: 'frost',
  spices: 'kelim',
};

/** Floor space already spoken for, including the vault where present. */
export function sceneryOccupants(world: GeneratedExpedition) {
  return world.vault ? [...world.entities, world.vault] : world.entities;
}

export function center(index: number): number {
  return STEP * (index + 0.5);
}

// The 50-row world fits between the floor (0) and the walls (0.08).
// Loose props and solid furniture must sort together by their bases,
// including when a raised desk returns to its original position.
export function detailDepth(y: number, tileSize: number): number {
  return 0.01 + y / tileSize * 0.001;
}

export function furnitureDepth(
  item: { x: number; y: number; displayOriginY: number; scaleY: number },
  x: number,
  y: number,
  tileSize: number,
): number {
  // The projected origin can sit well below the middle of a tile. Use
  // the tile row to decide who's in front and the painted top for contact.
  const behind =
    y < Math.floor(item.y / tileSize) * tileSize &&
    Math.abs(x - item.x) < tileSize &&
    y + tileSize * 0.6 > item.y - item.displayOriginY * item.scaleY;
  // Walking feet sit at 10, the raised glove at 10.75.
  return behind ? 10.25 + item.y / tileSize * 0.001 : detailDepth(item.y, tileSize);
}

/** Common origin for the stain, falling drops and ripples. At the theatre
 * water falls through the torn east box. In Room Twelve it falls in the
 * first available space between desks near the center of the room. */
export function roofLeak(world: GeneratedExpedition) {
  if (world.themeId !== 'theatre' && world.themeId !== 'school') return null;
  const occupants = sceneryOccupants(world);
  const classroom = world.zones.find((zone) => zone.kind === 'classroom');
  if (world.themeId === 'school' && !classroom) return null;
  const centerCol = classroom?.center.x ?? world.spawn.x + 4;
  const centerRow = classroom?.center.y ?? world.spawn.y - 2;
  const offsets = classroom ? [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]] : [[0, 0]];
  for (const [dx, dy] of offsets) {
    const col = centerCol + dx;
    const row = centerRow + dy;
    if (!world.cells[row]?.[col]?.walkable) continue;
    if (occupants.some(({ position }) => position.x === col && position.y === row)) continue;
    const cramped = occupants.some(({ position }) => position.y === row && Math.abs(position.x - col) === 1);
    const scale = cramped ? 0.3 : 0.76;
    return { col, row, scale, x: center(col) - 10, y: center(row) - 3 };
  }
  return null;
}

/** Draw from the semantic map, never from collision tile numbers. This seeded
 * scenery stream does not consume or change any of the generator's streams. */
export abstract class Scenery {
  readonly floors: Stamp[] = [];
  readonly inlay: Stamp[] = [];
  readonly shadow: Wash[] = [];
  readonly details: Stamp[] = [];
  readonly walls: Stamp[] = [];
  readonly glow: Wash[] = [];
  readonly lights: RuinLight[] = [];
  protected readonly rng: SeededRandom;
  protected readonly occupied = new Set<string>();
  private readonly solidBases = new Set<string>();
  private readonly floorLightTiles = new Set<string>();
  protected readonly byId = new Map<string, Zone>();

  constructor(protected readonly world: GeneratedExpedition) {
    this.rng = new SeededRandom(world.seed + '|' + world.themeId + '|lamplight');
    for (const z of world.zones) this.byId.set(z.id, z);
    for (const item of sceneryOccupants(world)) {
      const key = item.position.x + ',' + item.position.y;
      this.occupied.add(key);
      if ('propId' in item && item.blocksMovement) this.solidBases.add(key);
    }
  }

  protected sortByDepth() {
    this.details.sort((a, b) => a.y - b.y);
    this.walls.sort((a, b) => a.y - b.y);
  }

  protected open(x: number, y: number): boolean {
    return this.world.cells[y]?.[x]?.walkable ?? false;
  }

  protected variant(name: string, n = 3): string {
    return name + this.rng.int(0, n - 1);
  }

  // Each broken bay has two distinct profiles. Along one continuous wall
  // avoid echoing the last torn curtain or fallen beam, even past a pillar.
  protected damagedBay(family: string, x: number, y: number): string {
    const choice = this.variant(family, 2);
    const other = this.walls.findLast(
      (stamp) =>
        stamp.name.startsWith(family) && Math.abs(stamp.y - y) < 8 && Math.abs(stamp.x - x) < 5 * STEP,
    );
    return choice === other?.name ? family + (choice.endsWith('0') ? 1 : 0) : choice;
  }

  protected nearby(list: Stamp[], prefix: string, x: number, y: number, tiles: number): boolean {
    return list.some(
      (stamp) => stamp.name.startsWith(prefix) && Math.hypot(stamp.x - x, stamp.y - y) < STEP * tiles,
    );
  }

  protected place(list: Stamp[], name: string, x: number, y: number, scale = 1, alpha = 1): void {
    list.push({ name, x, y, scale, alpha });
  }

  protected shade(x: number, y: number, w: number, h: number, alpha: number): void {
    this.shadow.push({ name: 'shade', x, y, w, h, alpha, tint: 0xffffff });
  }

  protected halo(x: number, y: number, w: number, h: number, tint: number, alpha: number): void {
    this.glow.push({ name: 'glow', x, y, w, h, tint, alpha });
  }

  protected fire(x: number, y: number, color = BRASS, radius = 166, intensity = 0.67): void {
    this.halo(x, y, radius * 1.65, radius * 1.52, color, 0.23);
    this.halo(x, y, radius * 0.45, radius * 0.43, color, 0.32);
    if (!this.lights.some((light) => Math.hypot(x - light.x, y - light.y) < 71)) {
      this.lights.push({ x, y, color, radius, intensity });
    }
  }

  /** Check the actual base after any offsets from a wall or table. Reject the
   * entire fitting, including its glow, before drawing anything. Don't reserve
   * new gameplay cells or consume random numbers when a spot is unsuitable. */
  protected floorLight(name: 'lamp' | 'candles0', x: number, y: number, scale: number): void {
    const col = Math.floor(x / STEP);
    const row = Math.floor(y / STEP);
    const cell = this.world.cells[row]?.[col];
    const tile = col + ',' + row;
    if (!cell?.walkable || cell.surface === 'water' || this.occupied.has(tile) || this.floorLightTiles.has(tile))
      return;
    if (this.details.some((p) => Math.abs(p.x - x) < 26 && Math.abs(p.y - y) < 24)) return;
    this.floorLightTiles.add(tile);
    this.feature(name, x, y, scale);
  }

  protected feature(name: string, x: number, y: number, scale = 1, solid = false): void {
    // A full writing table projects wider than its base. Keep the generous
    // silhouette when freestanding, but leave room for the next fixture in
    // a packed row. Scale the lamp and contact shadow along with the fixture.
    if (solid && name in archive) {
      const col = Math.floor(x / STEP), row = Math.floor(y / STEP);
      const frame = archive[name as keyof typeof archive];
      if (this.solidBases.has((col - 1) + ',' + row)) scale = Math.min(scale, (STEP / 2 - 2) / frame.ox);
      if (this.solidBases.has((col + 1) + ',' + row)) scale = Math.min(scale, (STEP / 2 - 2) / (frame.w - frame.ox));
    }
    if (solid && fittings[name]) {
      const [limit, originY] = fittings[name];
      scale = Math.min(scale, limit);
      y += Math.max(0, originY * scale - 0.7 * STEP);
    }
    if (damage[name]) {
      this.place(this.inlay, damage[name], x, y, 0.69, 0.94);
    }
    const wide = ['desk', 'lab', 'pew', 'seedbank', 'sphere', 'telescope'].includes(name);
    // Filter the contact with its parent. Leaving it behind when stray
    // books or pages are culled reads as an unexplained dark hole.
    const contact = {
      name: 'shade', x: x + 3, y: y + 8, w: (wide ? 210 : 108) * scale,
      h: (wide ? 110 : 67) * scale, alpha: 0.81, tint: 0xffffff,
    };
    this.details.push({ name, x, y, scale, alpha: 1, solid, contact });
    switch (name) {
      // The offsets here are the projected wick positions in aftermath.py.
      case 'press':
        this.fire(x + 32 * scale, y - 5 * scale, BRASS, 132, 0.61);
        break;
      case 'bell':
        this.fire(x - 43 * scale, y + 3 * scale, BRASS, 117, 0.56);
        break;
      case 'school':
        this.fire(x - 28 * scale, y - 40 * scale, BRASS, 126, 0.61);
        break;
      case 'piano':
        this.fire(x + 37 * scale, y - 67 * scale, BRASS, 125, 0.57);
        break;
      case 'broken':
        this.fire(x + 21 * scale, y - 28 * scale, BRASS, 112, 0.53);
        break;
      case 'seedbank':
        this.fire(x + 6 * scale, y - 69 * scale, 0x6ae7c0, 174, 0.58);
        break;
      case 'stand':
        this.fire(x, y - 78 * scale, BRASS, 184);
        break;
      case 'lamp':
        this.fire(x, y - 16 * scale, BRASS, 167);
        break;
      case 'candles0':
        this.fire(x + 4 * scale, y - 28 * scale, BRASS, 145);
        break;
      case 'lab':
        this.fire(x - 40 * scale, y - 68 * scale, 0x73fae5, 155);
        break;
      case 'desk':
        this.fire(x - 70 * scale, y - 91 * scale, BRASS, 175);
        break;
      case 'sphere':
        this.fire(x, y - 89 * scale, 0xffb15b, 158, 0.42);
        break;
    }
  }

  /** Depth available for a north wall before it would overpaint another passage. */
  protected headroom(x: number, y: number): number {
    let count = 0;
    while (count < 5 && !this.open(x, y - count)) count++;
    return count;
  }
}
