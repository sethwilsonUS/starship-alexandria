import type { GeneratedExpedition, SemanticCell, ThemeId, Zone } from '@/game/expeditions/types';
import { BRASS, STEP, Scenery, center } from './scenery';

const AURORA = 0x57efe3;
const DAY = 0xffce7b;
const FOOTLIGHT = 0xffb55a;
const props: Record<string, string> = {
  'net-basket': 'net',
  'mooring-post': 'mooring',
  'cargo-crate': 'bookBox',
  'music-stand': 'score',
  'costume-trunk': 'crate',
  'stage-chair': 'seat',
  'lens-stand': 'telescope',
  'plate-rack': 'glassRack',
  stove: 'stove',
  'dye-vat': 'dyeVat',
  'carpet-roll': 'kelims',
  'water-jar': 'waterJar',
};

export type Journey = 'harbor' | 'theatre' | 'observatory' | 'caravan';

export function isJourney(theme: ThemeId): theme is Journey {
  return theme === 'harbor' || theme === 'theatre' || theme === 'observatory' || theme === 'caravan';
}

/**
 * Keep the landing skyline, side bays and scattered objects on separate
 * passes. No scenery requests or modifies collision tiles. The four landmarks
 * fit in the tall shadowcasting lip behind each landing.
 */
export class JourneyScenery extends Scenery {
  constructor(
    world: GeneratedExpedition,
    private readonly theme: Journey,
  ) {
    super(world);
    for (let y = 0; y < world.height; y++) {
      for (let x = 0; x < world.width; x++) {
        const cell = world.cells[y][x];
        if (cell.walkable) this.ground(x, y, cell);
        else this.outside(x, y);
      }
    }
    this.perimeter();
    for (const zone of world.zones) this.interior(zone);
    this.landing();
    for (const entity of world.entities) {
      if (entity.kind !== 'prop') continue;
      const { x, y } = entity.position;
      const name = props[entity.propId] ?? 'folio0';
      this.fitting(name, center(x) - 14, center(y) - 12, name === 'telescope' ? 0.36 : 0.69);
    }
    this.sortByDepth();
  }

  private fitting(name: string, x: number, y: number, scale = 1) {
    this.feature(name, x, y, scale);
    switch (name) {
      case 'mooring':
        this.fire(x, y - 34 * scale, FOOTLIGHT, 147, 0.64);
        break;
      case 'stove':
        this.fire(x, y + 5 * scale, 0xff8737, 165, 0.93);
        break;
    }
  }

  private ground(x: number, y: number, cell: SemanticCell) {
    const u = center(x),
      v = center(y);
    const { spawn } = this.world;
    const zone = this.byId.get(cell.zoneId ?? '');
    const dx = Math.abs(x - spawn.x),
      dy = Math.abs(y - spawn.y);
    const edgeX = Number(!this.open(x + 1, y)) - Number(!this.open(x - 1, y));
    const edgeY = Number(!this.open(x, y + 1)) - Number(!this.open(x, y - 1));
    let name: string;
    switch (this.theme) {
      case 'harbor':
        name =
          cell.surface === 'wood'
            ? this.variant('tileDock', 4)
            : cell.surface === 'water'
              ? this.variant('tileSea', 4)
              : this.variant('flag', 6);
        break;
      case 'theatre':
        if (
          (dx <= 1 && y > spawn.y + 4) ||
          (dx === 6 && zone?.kind === 'stage') ||
          (zone?.kind === 'backstage' && Math.abs(x - zone.center.x) === 2) ||
          (cell.surface === 'stone' && (zone?.kind !== 'seats' || edgeX))
        )
          name = dx === 0 || edgeX ? 'tileAisle1' : 'tileAisle0';
        else name = this.variant('tileStage');
        break;
      case 'observatory':
        if (cell.surface === 'sand')
          name = zone?.kind === 'bridge' ? this.variant('tileIce') : this.variant('tileSnow', 4);
        else if (edgeX || edgeY) name = this.variant('tileIce');
        else if (zone?.kind === 'lodge') name = this.variant('plank', 6);
        else
          name =
            (x + y) % 6 === 0 && (dx > 1 || dy > 1)
              ? 'tileStar3'
              : (x + y) % 3 === 0
                ? 'tileStar2'
                : this.variant('tileStar', 2);
        break;
      case 'caravan':
        if (cell.surface === 'sand') name = this.variant('tileSand', 4);
        else {
          const court = zone?.kind === 'fountain';
          const band = court ? dx === 3 || dy === 3 : edgeX || edgeY;
          name = band ? 'tileCourt' + (2 + ((x + y) % 2)) : this.variant('tileCourt', 2);
        }
    }
    this.place(this.floors, name, u, v);
    // A submerged boardwalk remains visible in the walkable shallows, so
    // the crossing is legible even without color or the animated weather.
    if (this.theme === 'harbor' && cell.surface === 'water') {
      this.place(this.inlay, 'tileDock' + ((x + y) % 4), u, v, 1, 0.46);
      this.halo(u, v, 164, 157, 0x86f8df, 0.28);
    }
    if (cell.surface === 'sand' && (this.theme === 'caravan' || this.theme === 'observatory')) {
      const family = this.theme === 'caravan' ? 'dune' : 'powder';
      for (const [sx, sy] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ]) {
        const other = this.world.cells[y + sy]?.[x + sx];
        if (other?.walkable && other.surface !== 'sand' && (sy !== 0 || this.rng.chance(0.67))) {
          this.place(
            this.inlay,
            this.variant(family),
            u + sx * 39,
            v + sy * 39,
            0.65 + this.rng.next() * 0.55,
            0.84,
          );
        }
      }
    }
    if (this.theme === 'observatory' && (edgeX || edgeY) && this.rng.chance(0.52)) {
      this.place(
        this.inlay,
        this.variant('powder'),
        u + edgeX * 38,
        v + edgeY * 38,
        0.55 + this.rng.next() * 0.48,
        0.88,
      );
    }
    // Keep the center of each walkable tile clear of fixed details.
    if ((dx < 2 && dy < 2) || this.occupied.has(x + ',' + y)) return;
    if (edgeX || edgeY) {
      const ex = u + edgeX * 24,
        ey = v + edgeY * 23;
      this.shade(ex + edgeX * 23, ey + edgeY * 21, edgeX ? 72 : 138, edgeY ? 67 : 115, 0.43);
      if (this.theme === 'harbor' && this.rng.chance(0.22)) {
        this.place(this.details, this.variant('flotsam', 2), ex, ey, 0.7 + this.rng.next() * 0.32);
      } else if (this.theme === 'theatre' && this.rng.chance(0.17)) {
        this.place(this.details, 'petals', ex, ey, 0.69);
      } else if (this.rng.chance(0.24)) {
        const family = this.rng.pick(
          this.theme === 'caravan' ? ['leaves', 'shards', 'folio'] : ['folio', 'shards'],
        )!;
        this.place(this.details, this.variant(family), ex, ey, 0.73);
      }
      if (this.theme === 'observatory' && cell.surface !== 'sand' && this.rng.chance(0.28))
        this.place(this.inlay, 'berg0', ex + 17 * edgeX, ey + 16 * edgeY, 0.68);
    } else if (this.rng.chance(0.058)) {
      this.place(
        this.details,
        this.variant(this.theme === 'caravan' ? 'leaves' : 'folio'),
        u + 24,
        v - 27,
        0.59,
        0.81,
      );
    }
  }

  /** Only the exposed rim plus two extra rows behind north walls can be
   * revealed by FogRenderer. Avoid thousands of images under permanent fog. */
  private outside(x: number, y: number) {
    if (!(
      this.open(x - 1, y) ||
      this.open(x + 1, y) ||
      this.open(x, y - 1) ||
      this.open(x, y + 1) ||
      this.open(x, y + 2) ||
      this.open(x, y + 3) ||
      this.open(x + 1, y + 1) ||
      this.open(x - 1, y + 1) ||
      this.open(x + 1, y - 1) ||
      this.open(x - 1, y - 1)
    ))
      return;
    const u = center(x),
      v = center(y);
    if (this.theme === 'harbor') {
      this.place(this.floors, this.variant('tileSea', 4), u, v);
      if (this.open(x, y - 1)) this.shade(u, v - 37, 135, 62, 0.67);
    } else if (this.theme === 'observatory') {
      this.place(this.floors, this.variant('tileSnow', 4), u, v, 1, 0.6);
    } else if (this.theme === 'caravan') {
      this.place(this.floors, this.variant('tileSand', 4), u, v, 1, 0.66);
    } else {
      this.place(this.floors, 'tileAisle0', u, v, 1, 0.32);
    }
  }

  /** Place paired bays only where both cells have clearance. Wide boats,
   * stalls and bookcases never intrude into a passage behind them. */
  private perimeter() {
    const { width, height, spawn } = this.world;
    const reserved = (x: number, y: number) => y === spawn.y - 3 && Math.abs(x - spawn.x) <= 2;
    const north = (x: number, y: number) => !this.open(x, y) && this.open(x, y + 1) && !reserved(x, y);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (this.open(x, y) || reserved(x, y)) continue;
        const u = center(x),
          v = center(y);
        const above = this.open(x, y - 1);
        const side = this.open(x - 1, y) || this.open(x + 1, y);
        const below = north(x, y);
        if (!below && !above && !side) continue;
        const deep = below && this.headroom(x, y) >= 2;
        const pair = deep && north(x + 1, y) && this.headroom(x + 1, y) >= 2;
        // The front of the ferry landing has two three-bay moorings.
        if (
          this.theme === 'harbor' &&
          y === spawn.y - 3 &&
          (x === spawn.x - 5 || x === spawn.x + 3) &&
          pair &&
          north(x + 2, y) &&
          this.headroom(x + 2, y) >= 2
        ) {
          const west = x < spawn.x;
          this.shade(u + STEP, v + 24, 251, 109, 0.78);
          this.place(this.walls, west ? 'barge' : 'cutter1', u + STEP, v, west ? 0.85 : 1.24);
          if (west) this.fire(u + STEP + 53, v - 38, FOOTLIGHT, 165);
          else this.fire(u + STEP + 61, v - 21, FOOTLIGHT, 140);
          x += 2;
          continue;
        }
        if (below) this.shade(u, v + 35, 140, 80, 0.69);
        if (this.theme === 'harbor') {
          const zone = this.byId.get(this.world.cells[y + 1]?.[x]?.zoneId ?? '');
          if (pair && zone && this.rng.chance(zone.kind === 'warehouse' ? 0.68 : 0.23)) {
            this.place(this.walls, 'loft', u + 40, v + 5, 0.95);
            this.fire(u - 10, v - 17, FOOTLIGHT, 155);
            x++;
          } else if (pair && this.rng.chance(0.35)) {
            const sail = this.rng.chance(0.46);
            this.shade(u + 40, v + 7, 184, 78, 0.68);
            this.place(this.walls, sail ? 'cutter1' : 'cutter0', u + 40, v + 6, 0.94);
            if (sail) this.fire(u + 86, v - 11, FOOTLIGHT, 119, 0.5);
            x++;
          } else if (below || above) {
            if (this.rng.chance(0.69)) {
              const py = v + (below ? 34 : -16);
              const lit = (x + 2 * y) % 4 === 1;
              this.place(this.walls, lit ? 'ropes0' : 'ropes1', u, py, 0.96);
              if (lit) this.fire(u - 28, py - 31, FOOTLIGHT, 150, 0.6);
            } else if (this.rng.chance(0.37)) this.place(this.walls, 'reef', u, v, 0.93);
          } else if (side && y % 2 === 0) {
            const px = u + (this.open(x - 1, y) ? -28 : 28);
            this.fitting('mooring', px, v + 3, 0.92);
          }
        } else if (this.theme === 'theatre') {
          if (pair && y === spawn.y - 3 && (x === spawn.x - 5 || x === spawn.x + 3)) {
            this.place(this.walls, 'organ', u + 40, v + 1, 0.96);
            this.fire(u + 37, v - 9, FOOTLIGHT, 148, 0.48);
            x++;
          } else if (pair && Math.abs(x - spawn.x) > 9 && this.rng.chance(0.38)) {
            this.place(this.walls, 'wardrobe', u + 40, v + 9, 0.91);
            this.fire(u + 90, v + 2, BRASS, 167);
            x++;
          } else if (deep) {
            const lit = (x + y) % 3 === 1;
            this.place(
              this.walls,
              lit ? 'gallery1' : this.rng.chance(0.43) ? 'shattered' : 'gallery0',
              u,
              v + 23,
              0.96,
            );
            if (lit) this.fire(u, v - 1, FOOTLIGHT, 157, 0.7);
          } else if (below || above) {
            this.shade(u, v, 125, 88, 0.72);
            if (y === spawn.y + 5) {
              this.place(this.walls, 'footlights', u, v, 1);
              if (x % 3 === 0) this.fire(u, v - 8, FOOTLIGHT, 150, 0.74);
            } else this.place(this.walls, this.variant('stalls'), u, v + 17, 0.98);
          } else {
            this.place(this.walls, this.open(x - 1, y) ? 'wings0' : 'wings1', u, v + 29, 0.91);
          }
        } else if (this.theme === 'observatory') {
          const next = this.world.cells[y + 1]?.[x];
          const zone = this.byId.get(next?.zoneId ?? '');
          if (pair && zone && zone.kind !== 'bridge' && this.rng.chance(0.63)) {
            this.place(this.walls, 'lodge', u + 40, v + 12, 0.91);
            this.fire(u + 90, v + 4, BRASS, 172);
            x++;
          } else if (deep && this.rng.chance(0.55)) {
            this.place(this.walls, this.variant('fir', 2), u, v + 3, 0.92);
          } else if ((below || above) && this.rng.chance(0.38)) {
            const lit = (x + y) % 3 === 1;
            this.place(this.walls, lit ? 'iceRail1' : 'iceRail0', u, v + 15, 0.98);
            if (lit) this.fire(u - 29, v - 16, AURORA, 157, 0.68);
          } else this.place(this.walls, this.variant('berg'), u, v + 9);
        } else {
          if (pair && this.rng.chance(0.71)) {
            const papers = this.byId.get(this.world.cells[y + 1][x].zoneId ?? '')?.kind === 'market';
            const stall = papers && this.rng.chance(0.54) ? 0 : Math.abs(Math.floor((x - spawn.x) / 2)) % 3;
            this.place(this.walls, 'stall' + stall, u + 40, v + 5, 0.96);
            if (this.rng.chance(0.36)) this.place(this.walls, 'flags1', u + 40, v + 8, 0.93);
            if (this.rng.chance(0.62)) this.fire(u + 103, v + 2, DAY, 147, 0.61);
            x++;
          } else if (deep && this.rng.chance(0.36)) {
            this.place(this.walls, this.variant('palm', 2), u, v + 18, 0.91);
          } else this.place(this.walls, this.rng.chance(0.77) ? 'adobe0' : 'adobe1', u, v + 14, 0.97);
        }
      }
    }
  }

  /** Cluster the scattered items into workplaces. Tall fittings sit against
   * the boundary and the table sets keep clear of the interactive anchors. */
  private interior(zone: Zone) {
    const { x1, x2, y1, y2 } = zone.bounds;
    const { x, y } = zone.center;
    const used = new Set<string>();
    const clear = (col: number, row: number) => {
      const key = col + ',' + row;
      return (
        this.open(col, row) &&
        !this.occupied.has(key) &&
        !used.has(key) &&
        Math.hypot(this.world.spawn.x - col, this.world.spawn.y - row) > 1.75 &&
        this.world.cells[row][col].zoneId === zone.id
      );
    };
    const furnish = (col: number, row: number, name: string, scale = 0.84, rug?: string) => {
      if (!clear(col, row)) return;
      const side = col < x ? -1 : 1;
      const u = center(col) + side * this.rng.int(8, 21),
        v = center(row) + this.rng.int(-18, 4);
      if (rug) this.place(this.inlay, rug, u, v, 0.71);
      this.fitting(name, u, v, scale);
      used.add(col + ',' + row);
      if (['desk', 'score', 'harp', 'bookBox', 'stove', 'telescope', 'sphere', 'glassRack'].includes(name)) {
        this.place(this.details, this.variant('vellum', 2), u - side * 33, v + 23, 0.59);
      }
    };
    const l = x1 + 1,
      r = x2 - 1,
      t = y1 + 1,
      b = y2 - 1;
    const px = center(x),
      py = center(y);
    switch (this.theme) {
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
          this.place(this.inlay, 'flotsam0', px + 143, py + 99, 0.81);
        } else if (zone.kind === 'lighthouse') {
          this.place(this.inlay, 'sky', px, py, 0.72);
          furnish(x - 3, y, 'telescope', 0.78);
          furnish(x + 3, y, 'lamp');
          furnish(x + 1, y - 3, 'desk', 0.67, 'rug0');
          furnish(x + 2, y + 3, 'sphere', 0.68);
          furnish(x - 2, y + 3, 'glassRack');
          furnish(x, y2, 'books2');
          this.halo(px, py, 434, 354, 0x57bbff, 0.21);
        } else {
          furnish(l, t, 'net');
          furnish(r, t, 'bookBox');
          furnish(r, b, 'crate');
          furnish(l, b, 'bookBox');
          furnish(x - 2, b, 'net', 0.88);
          furnish(x2, y + 1, 'lamp');
          this.place(this.inlay, 'flotsam1', px - 162, py + 93, 0.91);
          this.place(this.inlay, 'flotsam0', px + 152, py - 65, 0.76);
          if (zone.id !== this.world.zones[0].id) {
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
          this.place(this.inlay, 'petals', px - 78, py + 103, 1.1);
          this.place(this.inlay, 'vellum0', px + 75, py - 104, 0.95);
        } else if (zone.kind === 'stage') {
          for (const side of [-1, 1]) {
            furnish(x + side * 4, t, side < 0 ? 'harp' : 'score', 1.02, 'rug2');
            furnish(x + side * 5, b, side < 0 ? 'chandelier' : 'seat', 0.83);
            furnish(x + side * 5, t, side < 0 ? 'seat' : 'books1', 0.8);
            furnish(x + side * 4, b, side < 0 ? 'petals' : 'score');
            furnish(x + side * 7, y, 'wardrobe', 0.68);
            furnish(x + side * 7, y - 1, 'seat', 1);
            this.place(this.inlay, 'petals', px + side * 183, py - 142, 0.8);
            this.place(this.inlay, 'petals', px + side * 380, py + 69, 1.03);
            this.shade(px + side * 427, py + 113, 510, 410, 0.38);
          }
          this.place(this.inlay, 'vellum1', px + 183, py + 131, 0.8);
        } else if (y2 - y1 < 5) {
          for (const side of [-1, 1]) {
            furnish(x + side * 3, y1, 'score');
            furnish(x + side * 4, y1, 'seat');
            furnish(x + side * 2, y2, 'books1');
            furnish(x + side * 6, y2, 'harp', 0.87);
          }
          this.place(this.inlay, 'petals', px - 77, py - 33, 0.91);
        } else {
          for (let row = t; row < b; row += 3) {
            for (const side of [-1, 1])
              furnish(x + side * 9, row, this.rng.chance(0.5) ? 'lamp' : 'books2', 0.85);
            this.place(this.inlay, 'petals', px + (row % 2 ? 1 : -1) * 81, center(row), 0.71);
          }
          furnish(x - 3, b, 'chandelier', 0.81);
        }
        break;
      case 'observatory':
        if (zone.kind === 'bridge') {
          for (const side of [-1, 1]) {
            furnish(x + side * 4, y1, 'glassRack', 0.68);
            furnish(x + side * 6, y2, 'lamp', 0.84);
            this.place(this.inlay, this.variant('powder'), px + side * 110, center(y1) - 22, 1.11);
            this.place(this.inlay, this.variant('powder'), px + side * 245, center(y2) + 27, 0.97);
          }
          this.halo(px, py, 815, 173, AURORA, 0.12);
          break;
        }
        if (zone.id !== this.world.zones[0].id) {
          this.place(this.inlay, zone.kind === 'dome' ? 'sky' : 'rug1', px, py, 0.77);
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
          this.place(this.inlay, 'vellum1', px + 73, py - 166, 0.87);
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
          this.place(this.inlay, 'rug2', px, py, 0.9);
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
            this.place(this.inlay, 'rug2', px + 184, py + 164, 0.68);
            this.place(this.inlay, 'rug0', px - 305, py + 145, 0.78);
          } else {
            furnish(x + 2, t, 'bookBox');
            furnish(x - 2, t, 'sundial');
            furnish(x2, y, 'stall0', 0.67);
            furnish(x1, y, 'stall1', 0.66);
            furnish(x1, y + 1, 'waterJar');
            this.place(this.inlay, 'rug2', px - 89, py - 52, 0.75);
          }
        }
    }
  }

  private landing() {
    const { x, y } = this.world.spawn;
    const u = center(x),
      v = center(y);
    this.place(this.inlay, 'return', u, v, 1.03, 0.96);
    this.shade(u, v - 199, 438, 144, 0.8);
    this.shade(u + 7, v + 3, 299, 272, 0.22);
    switch (this.theme) {
      case 'harbor':
        this.place(this.walls, 'beacon', u, v - 209, 0.81);
        this.fire(u, v - 312, 0xffb040, 250, 1.22);
        this.halo(u, v - 164, 285, 182, 0x8ccfff, 0.21);
        for (const side of [-1, 1]) {
          this.place(this.walls, 'ropes0', u + side * 155, v - 198);
          this.place(this.walls, 'flags0', u + side * 155, v - 220, 0.88);
          this.fire(u + side * 155 - 29, v - 232, FOOTLIGHT, 148, 0.72);
        }
        break;
      case 'theatre':
        this.place(this.walls, 'stage', u, v - 225, 1);
        for (const side of [-1, 1]) {
          this.fire(u + side * 111, v - 213, FOOTLIGHT, 197, 0.68);
          this.halo(u + side * 105, v - 151, 271, 231, 0xff8642, 0.14);
        }
        this.halo(u, v - 97, 363, 228, DAY, 0.14);
        this.fire(u, v - 117, DAY, 246, 0.35);
        break;
      case 'observatory':
        this.place(this.walls, 'dome', u - 25, v - 250, 0.64);
        this.fire(u - 20, v - 190, AURORA, 221, 0.81);
        for (const side of [-1, 1]) {
          this.place(this.walls, 'fir1', u + side * 155, v - 267, 1);
          this.place(this.walls, 'iceRail1', u + side * 152, v - 208, 0.96);
          this.fire(u + side * 152 - 27, v - 238, AURORA, 181, 0.58);
        }
        this.halo(u, v - 311, 618, 203, AURORA, 0.24);
        break;
      case 'caravan':
        this.place(this.walls, 'cistern', u, v - 262, 0.62);
        for (const side of [-1, 1]) {
          this.place(this.walls, side < 0 ? 'palm0' : 'palm1', u + side * 151, v - 214, 1.06);
          this.fire(u + side * 82, v - 281, DAY, 159, 0.64);
          this.place(this.walls, 'flags1', u + side * 211, v - 269, 1.15);
        }
        this.halo(u, v - 191, 155, 117, 0x69f5ea, 0.24);
        this.halo(u - 165, v - 74, 696, 794, DAY, 0.13);
    }
  }
}
