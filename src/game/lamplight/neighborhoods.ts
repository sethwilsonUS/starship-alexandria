import type { GeneratedExpedition, SemanticCell, ThemeId, ZoneKind } from '../expeditions/types';
import frames from '../../../public/lamplight/ruins/neighborhoods.json';
import { Scenery, STEP, center, roofLeak } from './scenery';

const sites = {
  school: { facade: 'chalkMap', trim: 0, window: 0xffca77 },
  library: { facade: 'branchWindow', trim: 1, window: 0xffdb95 },
  rec: { facade: 'scoreboard', trim: 2, window: 0x7cfbff },
  depot: { facade: 'locomotive', trim: 3, window: 0x86c9ff },
} as const;

export type Neighborhood = keyof typeof sites;

export function isNeighborhood(theme: ThemeId): theme is Neighborhood {
  return theme in sites;
}

// Keep the lip four pixels behind the line painted by the navigation
// renderer. The backs of the lockers and the train wheels have different
// amounts of overhang below the Blender origin.
function facing(name: keyof typeof frames, scale: number) {
  const { h, oy } = frames[name];
  return 4 + (h - oy - 2) * scale;
}

// Distance to the front casters from each cart's projected Blender origin.
// Their small contact patches sit outside the broad shadow under the frame.
const axles: Record<string, [x: number, y: number]> = {
  returnCart: [36, 15], bookTruck: [31, 11], ballCart: [36, 18.5], baggageCart: [40.5, 17.5],
};

const landmarkScale = 0.92;
const setback = STEP * 2.5 + facing('locomotive', landmarkScale);
export const headlamp = {
  x: 158 * landmarkScale,
  y: -setback - 79 * landmarkScale,
};

export class NeighborhoodScenery extends Scenery {
  constructor(
    world: GeneratedExpedition,
    private readonly theme: Neighborhood,
  ) {
    super(world);
    const leak = roofLeak(world);
    if (leak) {
      this.occupied.add(leak.col + ',' + leak.row);
      this.place(this.inlay, 'tidemark1', leak.x, leak.y, leak.scale, 0.81);
      this.place(this.details, 'dampPapers', leak.x + 16, leak.y + 16, 0.72, 0.8);
    }
    for (let y = 0; y < world.height; y++) {
      for (let x = 0; x < world.width; x++) {
        const cell = world.cells[y][x];
        if (cell.walkable) this.floor(x, y, cell);
      }
    }
    this.wallsAndWindows();
    this.arrival();
    // The catalog computers share a model. Only the checkout desk has
    // the printer where Walter says Haven takes his naps.
    const checkout = world.entities.filter((item) => item.kind === 'prop' && item.propId === 'terminal'
      && this.byId.get(item.zoneId)?.kind === 'circulation')
      .sort((a, b) => b.position.x - a.position.x)[0];
    for (const entity of world.entities) {
      if (entity.kind !== 'prop') continue;
      const x = center(entity.position.x);
      const y = center(entity.position.y);
      const scale = entity.scale ?? 0.85;
      if (entity.propId === 'havenMouse' || entity.propId === 'havenBall') {
        // A small contact shadow under the stuffing, leaving the tail on the floor.
        this.shade(x - 2, y + 1, 39 * scale, 26 * scale, 0.83);
        this.place(this.details, entity.propId, x, y, scale);
        continue;
      }
      if (entity.rug) this.place(this.inlay, entity.rug, x, y, 0.67);
      this.feature(entity === checkout ? 'checkoutTerminal' : entity.propId, x, y, scale, entity.blocksMovement);
      const axle = axles[entity.propId];
      if (axle) {
        const [dx, dy] = axle;
        for (const side of [-1, 1]) {
          this.shade(x + dx * side * scale, y + (dy + 1.5) * scale, 22 * scale, 9 * scale, 0.77);
        }
      }
      if (entity.propId === 'cashbox') this.fire(x, y - 34, 0xffce7c, 161, 0.64);
      if (entity.propId === 'terminal') {
        this.fire(x + (entity === checkout ? 21 * scale : 0), y - 22 * scale, 0x70ffc5, 119, 0.48);
      }
    }
    this.sortByDepth();
  }

  private floor(x: number, y: number, cell: SemanticCell) {
    const u = center(x),
      v = center(y);
    const zone = this.byId.get(cell.zoneId ?? '');
    const side = !this.open(x - 1, y) ? -1 : !this.open(x + 1, y) ? 1 : 0;
    const end = !this.open(x, y - 1) ? -1 : !this.open(x, y + 1) ? 1 : 0;
    const edge = !!(side || end);
    let tile: string;
    switch (this.theme) {
      case 'school':
        tile =
          cell.surface === 'wood'
            ? this.variant('plank', 6)
            : edge
              ? 'tileSchool2'
              : 'tileSchool' + (Math.floor((x + y) / 3) % 2);
        break;
      case 'library':
        tile = cell.surface === 'wood' ? this.variant('tileParquet') : this.variant('tileSchool', 2);
        if (zone?.kind === 'stacks' && x === zone.center.x) {
          this.place(this.inlay, 'runner', u, v, 1, 0.8);
        }
        break;
      case 'rec':
        if (zone?.kind === 'studio') {
          // Dried slip from a pail in occasional patches on the quarry tiles.
          const ring = (17 * x + 3 * y + x * y) % 41;
          tile = 'tileClay' + (ring < 2 ? ring + 1 : 0);
        } else if (cell.surface === 'water') {
          tile = this.variant('tilePool', 2);
          if ((x + 2 * y) % 4 === 0) this.halo(u, v, 210, 168, 0x59f9fd, 0.21);
        } else tile = cell.surface === 'wood' ? this.variant('tileMaple') : 'tilePool2';
        break;
      case 'depot':
        tile =
          cell.surface === 'wood'
            ? this.variant('plank', 6)
            : edge
              ? 'tileStation2'
              : this.variant('tileStation', 2);
        if (zone?.kind === 'platform' && side) {
          this.place(this.inlay, 'platformEdge', u + side * 29, v);
        }
        break;
    }
    // Fractional close-ups can leave hairlines between adjacent floor
    // images. Extend the parquet half a pixel past each edge.
    this.place(this.floors, tile, u, v, tile.startsWith('tileParquet') ? (STEP + 1) / STEP : 1);
    if (edge) this.shade(u + side * 41, v + end * 40, side ? 66 : 164, end ? 75 : 141, 0.48);
    if (this.occupied.has(x + ',' + y) || cell.surface === 'water') return;
    if (edge && this.rng.chance(0.15)) {
      this.place(
        this.inlay,
        this.theme === 'school' ? 'mapleDrift' : this.variant('leaves'),
        u + side * 15,
        v + end * 19,
        0.56,
        0.83,
      );
    } else if (cell.renderRole === 'debris') {
      this.place(this.inlay, this.variant('folio'), u + 4, v + 9, 0.61, 0.82);
    }
  }

  // Alternate intact and damaged profiles to keep half-open doors, tilted
  // books and loose balls several bays apart.
  private bay(kind: ZoneKind | undefined, u: number, bottom: number): keyof typeof frames {
    const alternate = (family: 'lockers' | 'stands' | 'stacks' | 'shopBay') => {
      const previous = this.walls.findLast(
        (piece) => piece.name.startsWith(family) && Math.abs(piece.y - bottom) < 36,
      );
      const first = previous ? previous.name.endsWith('1') : this.rng.chance(0.5);
      return first ? (`${family}0` as const) : (`${family}1` as const);
    };
    switch (this.theme) {
      case 'school':
        if (
          (kind === 'band' || kind === 'stage') &&
          !this.nearby(this.walls, 'bandScores', u, bottom, 7)
        ) {
          return 'bandScores';
        }
        return alternate('lockers');
      case 'library':
        return alternate('stacks');
      case 'rec':
        if (kind === 'studio' && !this.nearby(this.walls, 'dryingShelf', u, bottom, 5))
          return 'dryingShelf';
        if (kind === 'studio' || kind === 'changing') return alternate('lockers');
        return alternate('stands');
      case 'depot': {
        if (kind === 'newsstand') return alternate('shopBay');
        const distance = Math.abs(u - center(this.world.spawn.x)) / STEP;
        if (kind === 'waiting') return distance < 5 ? 'carriage' : 'ticketWindow';
        // Leave space around the one freestanding clock at the main passage.
        if (kind === 'concourse' && distance < 9.5) return distance < 6 ? 'carriage' : 'ticketWindow';
        return this.nearby(this.walls, 'ticketWindow', u, bottom, 5) ? 'carriage' : 'ticketWindow';
      }
    }
  }

  private window(u: number, bottom: number) {
    const site = sites[this.theme];
    const sash = 'sash' + site.trim;
    if (this.nearby(this.walls, sash, u, bottom, 1.5)) {
      this.place(this.walls, 'ivyCurtain', u - 32, bottom + 1, 0.9);
    }
    this.place(this.walls, sash, u, bottom, 0.95);
    this.fire(u, bottom - 61, site.window, 205, 0.45);
    this.glow.push({
      name: 'panes',
      x: u - 32,
      y: bottom + 64,
      w: 112,
      h: 178,
      alpha: 0.2,
      tint: site.window,
    });
  }

  private wallsAndWindows() {
    const { spawn, width, height, cells } = this.world;
    const site = sites[this.theme];
    const shop = this.world.zones.find(({ kind }) => kind === 'newsstand');
    if (shop) {
      const x = center(shop.center.x),
        y = shop.bounds.y1 * STEP;
      this.place(this.walls, 'bookedSolid', x, y - facing('bookedSolid', 0.94), 0.94);
      this.shade(x, y, 447, 147, 0.83);
      this.fire(x - 87, y - 107, 0xffad64, 204, 0.66);
      this.fire(x + 92, y - 107, 0x7deffa, 213, 0.57);
    }
    // The clock stands on the concourse wall, immediately west of the
    // central passage. A clock post on the tracks would foul the platforms.
    const concourse = this.world.zones.find(({ kind }) => kind === 'concourse');
    const clock = (x: number, y: number) =>
      concourse && y === concourse.bounds.y1 - 1 && x === spawn.x - 3;
    const reserved = (x: number, y: number) =>
      clock(x, y) ||
      (y === spawn.y - 3 && Math.abs(x - spawn.x) <= 2) ||
      (shop && y === shop.bounds.y1 - 1 && Math.abs(x - shop.center.x) <= 2);
    const deep = (x: number, y: number) =>
      this.open(x, y + 1) && this.headroom(x, y) >= 2 && !reserved(x, y);

    for (let y = 0; y < height; y++) {
      let afterBay = -1;
      for (let x = 0; x < width; x++) {
        if (this.open(x, y)) continue;
        const u = center(x),
          v = center(y);
        const side = this.open(x - 1, y) ? -1 : this.open(x + 1, y) ? 1 : 0;
        if (!this.open(x, y + 1) && !this.open(x, y - 1) && !side) continue;
        const bottom = v + STEP / 2;
        this.shade(u, v + 14, 134, 95, 0.76);
        // Continue the dark masonry behind the signs and low sills. Joint
        // gaps admit slivers of light instead of showing the void.
        const underlay = (col: number) => {
          this.place(this.floors, 'tileStation2', center(col), v, 1, 0.63);
          if (this.open(col, y + 1) && this.headroom(col, y) >= 2) {
            this.place(this.floors, 'tileStation2', center(col), v - STEP, 1, 0.36);
          }
        };
        underlay(x);
        if (clock(x, y)) {
          this.place(this.walls, 'stationClock', u, bottom - 12);
          this.fire(u, bottom - 67, 0xffdb8c, 134, 0.55);
        }
        if (reserved(x, y)) continue;
        if (deep(x, y)) {
          const zone = this.byId.get(cells[y + 1][x].zoneId ?? '');
          // Break long banks with a window, leaving enough space to pair
          // the last two cells. Vary which end of a three-cell run opens.
          const pair = deep(x + 1, y);
          const three = pair && deep(x + 2, y);
          const opening = three && (afterBay === x || (!deep(x + 3, y) && this.rng.chance(0.5)));
          if (pair && !opening) {
            underlay(x + 1);
            afterBay = x + 2;
            const mid = u + STEP / 2;
            const name = this.bay(zone?.kind, mid, bottom);
            const scale = 0.9;
            const anchor = bottom - facing(name, scale);
            this.place(this.walls, name, mid, anchor, scale);
            this.shade(mid, bottom, 173, 79, 0.69);
            if (name === 'carriage' || name === 'ticketWindow') {
              this.fire(mid, bottom - 53, 0xffb659, 156, 0.56);
            } else if (this.rng.chance(0.37) && !name.startsWith('shopBay')) {
              this.place(this.walls, 'ivyCurtain', mid, anchor + 1, 0.99);
            }
            if (this.theme === 'school' && this.rng.chance(0.6)) {
              this.place(this.walls, 'swapCrate', mid + 36, bottom - 22, 0.74);
            }
            x++;
          } else {
            this.window(u, bottom);
          }
          continue;
        }

        const adjacent = this.byId.get(cells[y][x + side]?.zoneId ?? '');
        if (side && adjacent?.kind === 'platform') {
          this.place(this.floors, 'tileTrack', u, v);
        } else {
          const worn = (x + y) % 5 === 0;
          this.place(this.walls, worn ? this.variant('edge') : 'rim' + site.trim, u, bottom - 4, 0.94);
          if (worn) this.place(this.walls, this.variant('vines'), u - 6, v + 12, 0.82);
          if (this.rng.chance(0.25)) this.place(this.walls, this.variant('vines'), u, v + 18, 0.61);
          if (this.theme === 'school' && side && y % 5 === 0) {
            this.place(this.walls, 'swapCrate', u, bottom - 22, 0.74);
          }
        }
      }
    }
  }

  private arrival() {
    const x = center(this.world.spawn.x),
      y = center(this.world.spawn.y);
    const { facade } = sites[this.theme];
    const base = y - 2.5 * STEP;
    this.shade(x, base, 465, 142, 0.87);
    this.place(this.walls, facade, x, base - facing(facade, landmarkScale), landmarkScale);
    this.place(this.inlay, 'return', x, y, 1.02, 0.96);
    switch (this.theme) {
      case 'school':
        this.fire(x - 126, base - 75, 0xffb055, 174, 0.59);
        this.fire(x + 116, base - 109, 0xffc48a, 209, 0.68);
        this.halo(x - 142, base + 68, 302, 248, 0xffb356, 0.23);
        break;
      case 'library':
        for (const side of [-1, 1]) this.fire(x + side * 68, base - 74, 0x77ffc0, 148, 0.59);
        this.halo(x, base - 118, 331, 218, 0xffca6b, 0.29);
        this.halo(x, base + 104, 399, 313, 0xffbd73, 0.23);
        break;
      case 'rec':
        this.inlay.unshift({ name: 'freeThrow', x, y: base + 8, scale: 1.71, alpha: 0.85 });
        for (const side of [-1, 1]) this.fire(x + side * 139, base - 118, 0x68eeff, 231, 0.71);
        this.halo(x, base - 100, 266, 169, 0xff8c44, 0.23);
        break;
      case 'depot':
        this.fire(x + headlamp.x, y + headlamp.y, 0xffdc74, 232, 0.77);
        this.fire(x - 115, base - 71, 0xffae63, 174, 0.66);
        break;
    }
  }
}
