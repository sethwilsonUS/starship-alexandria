import { SeededRandom } from '@/game/expeditions/rng';
import type { GeneratedExpedition, SemanticCell, ThemeId, Zone } from '@/game/expeditions/types';
import { BRASS, STEP, Scenery, center } from './scenery';

// The lantern glass sits 116 source pixels above the beacon origin.
// Share its position between the stationary fire and the rotating beam.
const beacon = { rise: 241, scale: 0.56 };
export const BEACON_LIGHT = beacon.rise + 116 * beacon.scale;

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

/** The torn right curtain drains through the broken rail of the east box.
 * Keep this patch of floor dry if a generated prop or a pickup needs it. */
export function stageLeak(world: GeneratedExpedition) {
  if (world.themeId !== 'theatre') return null;
  const col = world.spawn.x + 4;
  const row = world.spawn.y - 2;
  const occupied = [...world.entities, world.vault].some(
    ({ position }) => position.x === col && position.y === row,
  );
  if (occupied || !world.cells[row]?.[col]?.walkable) return null;
  return { col, row, x: center(col) - 10, y: center(row) - 3 };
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
    private readonly harbour = false,
  ) {
    super(world);
    const leak = stageLeak(world);
    if (leak) this.occupied.add(leak.col + ',' + leak.row);
    for (let y = 0; y < world.height; y++) {
      for (let x = 0; x < world.width; x++) {
        const cell = world.cells[y][x];
        if (cell.walkable) this.ground(x, y, cell);
        else this.outside(x, y);
      }
    }
    this.perimeter();
    for (const zone of world.zones) this.interior(zone);
    if (leak) this.place(this.inlay, 'tidemark1', leak.x, leak.y, 0.78, 0.74);
    this.landing();
    if (this.theme === 'observatory') this.snowdrifts();
    for (const entity of world.entities) {
      if (entity.kind !== 'prop') continue;
      const { x, y } = entity.position;
      const name = props[entity.propId] ?? entity.propId;
      const u = center(x),
        v = center(y);
      if (entity.rug) this.place(this.inlay, entity.rug, u, v, 0.71);
      const scale = entity.scale ?? (name === 'telescope' ? 0.36 : 0.69);
      this.fitting(name, u, v, scale, entity.blocksMovement);
      if (
        entity.scale &&
        ['desk', 'score', 'harp', 'bookBox', 'stove', 'telescope', 'sphere', 'glassRack'].includes(name)
      ) {
        const side = x < (this.byId.get(entity.zoneId)?.center.x ?? x) ? -1 : 1;
        this.place(this.details, this.variant('vellum', 2), u - side * 33, v + 23, 0.59);
      }
    }
    this.sortByDepth();
  }

  private fitting(name: string, x: number, y: number, scale = 1, solid = false) {
    this.feature(name, x, y, scale, solid);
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
        else {
          // The old copper insets formed a diagonal grid that read as
          // collectible tokens. Keep a single compass south of the dome.
          const tile = (x + y) % 3 === 0 ? 'tileStar' + ((x + y) % 2) : this.variant('tileStar', 2);
          name =
            x === spawn.x && y === spawn.y + 3 && !this.occupied.has(x + ',' + y) ? 'tileStar3' : tile;
        }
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
        // Keep every coil on the planks. The rope extends up to 61 px
        // from the anchor at full scale.
        const coil = this.variant('flotsam', 2);
        const scale = 0.5 + this.rng.next() * 0.1;
        if (!this.nearby(this.details, 'flotsam', u, v, 3)) this.place(this.details, coil, u, v, scale);
      } else if (this.theme === 'theatre' && this.rng.chance(0.17)) {
        this.place(this.details, 'petals', ex, ey, 0.69);
      } else if (this.rng.chance(0.24)) {
        const family = this.rng.pick(
          this.theme === 'caravan' ? ['leaves', 'shards', 'folio'] : ['folio', 'shards'],
        )!;
        // Loose pages reach 44 px above or beside the anchor. Leave space
        // for the fog's 4 px boundary line on this side of the wall.
        const variant = this.variant(family);
        if (family !== 'folio' || dx > 1 || y !== spawn.y - 2)
          this.place(
            this.details,
            variant,
            u + edgeX * 6,
            v + edgeY * (family === 'shards' ? 16 : 6),
            0.7,
          );
      }
      if (this.theme === 'observatory' && cell.surface !== 'sand' && this.rng.chance(0.28))
        this.place(this.inlay, 'berg0', ex + 17 * edgeX, ey + 16 * edgeY, 0.68);
    } else if (this.rng.chance(0.058)) {
      this.place(
        this.details,
        this.variant(this.theme === 'caravan' ? 'leaves' : 'folio'),
        u + (this.open(x + 1, y) ? 24 : 8),
        v - (this.open(x, y - 1) ? 27 : 8),
        0.59,
        0.81,
      );
    }
  }

  /** Only the exposed rim plus two extra rows behind north walls can be
   * revealed by FogRenderer. Avoid thousands of images under permanent fog. */
  private snowdrifts() {
    const { spawn } = this.world;
    const weather = new SeededRandom(this.world.seed + '|scree');
    for (const { x, y, name } of this.floors) {
      if (name !== 'tileStar0' && name !== 'tileStar1') continue;
      const i = Math.floor(x / STEP),
        j = Math.floor(y / STEP);
      if (Math.hypot(i - spawn.x, j - spawn.y) < 2.25 || this.occupied.has(i + ',' + j)) continue;
      const edge = !this.open(i - 2, j) || !this.open(i + 2, j) || !this.open(i, j - 2);
      const bank = (i + j * 3) % 8 === 1;
      if (!weather.chance(edge ? 0.34 : bank ? 0.4 : 0.05)) continue;
      const size = weather.next() * 0.52 + 0.71;
      this.place(
        this.inlay,
        'powder' + weather.int(0, 2),
        x + weather.int(-16, 16),
        y + weather.int(-18, 17),
        size,
        edge ? 0.5 : 0.32,
      );
    }
  }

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
          if (this.harbour) {
            x += 2;
            continue;
          }
          const west = x < spawn.x;
          this.shade(u + STEP, v + 24, 251, 109, 0.78);
          this.place(this.walls, west ? 'barge' : 'wreck1', u + STEP, v, west ? 0.85 : 1.25);
          if (west) this.fire(u + STEP + 53, v - 38, FOOTLIGHT, 165);
          else this.fire(u + STEP - 61, v - 34, FOOTLIGHT, 140);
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
            const wreck =
              !sail && this.rng.chance(0.6) && !this.nearby(this.walls, 'wreck', u + 40, v + 6, 5);
            this.place(this.walls, sail ? 'cutter1' : wreck ? 'wreck0' : 'cutter0', u + 40, v + 6, 0.94);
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
            if (this.harbour) {
            x += 2;
            continue;
          }
          const west = x < spawn.x;
            this.place(this.walls, west ? 'organ' : 'boxSeat1', u + 40, v + 1, 0.96);
            this.fire(west ? u + 37 : u - 9, west ? v - 9 : v - 35, FOOTLIGHT, 148, 0.48);
            x++;
          } else if (pair && this.rng.chance(0.23)) {
            const name = this.damagedBay('boxSeat', u + 40, v + 5);
            this.place(this.walls, name, u + 40, v + 5, 0.95);
            this.fire(name === 'boxSeat0' ? u + 45 : u - 9, v - 30, FOOTLIGHT, 138, 0.57);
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
            const broken = y === spawn.y - 2 ? x < spawn.x : this.rng.chance(0.46);
            const name = broken ? this.variant('buried', 2) : 'lodge';
            this.place(this.walls, name, u + 40, v + 12, broken ? 0.82 : 0.91);
            if (name === 'buried0') this.fire(u, v - 20, BRASS, 133, 0.7);
            if (!broken) this.fire(u + 90, v + 4, BRASS, 172);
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
            const stall =
              papers && this.rng.chance(0.54) ? 0 : Math.abs(Math.floor((x - spawn.x) / 2)) % 3;
            // Even a pillar between two torn canopies is too little separation
            // for such a distinctive silhouette.
            const adjacent = this.nearby(this.walls, 'awning', u + 40, v + 5, 5);
            if (!adjacent && ((y === spawn.y - 3 && x > spawn.x) || this.rng.chance(0.31))) {
              this.place(this.walls, this.variant('awning', 2), u + 40, v + 5, 0.9);
              this.fire(u - 8, v - 16, DAY, 136, 0.68);
              x++;
              continue;
            }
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

  private interior(zone: Zone) {
    const { y1, y2 } = zone.bounds;
    const { x, y } = zone.center;
    const px = center(x),
      py = center(y);
    switch (this.theme) {
      case 'harbor':
        if (zone.kind === 'warehouse') {
          this.place(this.inlay, 'flotsam0', px + 143, py + 99, 0.81);
        } else if (zone.kind === 'lighthouse') {
          this.place(this.inlay, 'sky', px, py, 0.72);
          this.halo(px, py, 434, 354, 0x57bbff, 0.21);
        } else {
          this.place(this.inlay, 'flotsam1', px - 162, py + 93, 0.91);
          this.place(this.inlay, 'flotsam0', px + 152, py - 65, 0.76);
        }
        break;
      case 'theatre':
        if (zone.kind === 'backstage') {
          this.place(this.inlay, 'petals', px - 78, py + 103, 1.1);
          this.place(this.inlay, 'vellum0', px + 75, py - 104, 0.95);
        } else if (zone.kind === 'stage') {
          for (const side of [-1, 1]) {
            this.place(this.inlay, 'petals', px + side * 183, py - 142, 0.8);
            this.place(this.inlay, 'petals', px + side * 380, py + 69, 1.03);
            this.shade(px + side * 427, py + 113, 510, 410, 0.38);
          }
          this.place(this.inlay, 'vellum1', px + 183, py + 131, 0.8);
        } else if (y2 - y1 < 5) {
          this.place(this.inlay, 'petals', px - 77, py - 33, 0.91);
        } else {
          for (let row = y1 + 1; row < y2 - 1; row += 3) {
            for (const side of [-1, 1]) {
              const col = x + side * 9;
              if (
                this.open(col, row) &&
                !this.occupied.has(col + ',' + row) &&
                this.world.cells[row][col].zoneId === zone.id
              ) {
                if (this.rng.chance(0.5)) this.floorLight('lamp', center(col), center(row), 0.85);
                else this.fitting('books2', center(col), center(row), 0.85);
              }
            }
            this.place(this.inlay, 'petals', px + (row % 2 ? 1 : -1) * 81, center(row), 0.71);
          }
        }
        break;
      case 'observatory':
        if (zone.kind === 'bridge') {
          for (const side of [-1, 1]) {
            this.place(this.inlay, this.variant('powder'), px + side * 110, center(y1) - 22, 1.11);
            this.place(this.inlay, this.variant('powder'), px + side * 245, center(y2) + 27, 0.97);
          }
          this.halo(px, py, 815, 173, AURORA, 0.12);
          break;
        }
        if (zone.id !== this.world.zones[0].id) {
          this.place(this.inlay, zone.kind === 'dome' ? 'sky' : 'rug1', px, py, 0.77);
        }
        if (zone.kind !== 'dome') {
          this.place(this.inlay, 'vellum1', px + 73, py - 166, 0.87);
        }
        break;
      case 'caravan':
        if (zone.kind === 'workshop') break;
        if (zone.kind === 'market') {
          this.place(this.inlay, 'rug2', px, py, 0.9);
        } else {
          if (zone.kind === 'fountain') {
            this.place(this.inlay, 'rug2', px + 184, py + 164, 0.68);
            this.place(this.inlay, 'rug0', px - 305, py + 145, 0.78);
          } else {
            this.place(this.inlay, 'rug2', px - 89, py - 52, 0.75);
          }
        }
    }
  }

  // The first playable row begins 200 px north of the pad. Anchor the
  // lowest stair of each facing just beyond the four-pixel navigation line.
  private landing() {
    const { x, y } = this.world.spawn;
    const u = center(x),
      v = center(y);
    this.place(this.inlay, 'return', u, v, 1.03, 0.96);
    this.shade(u, v - 199, 438, 144, 0.8);
    this.shade(u + 7, v + 3, 299, 272, 0.22);
    switch (this.theme) {
      case 'harbor':
        if (this.harbour) break;
        this.place(this.walls, 'beacon', u, v - beacon.rise, beacon.scale);
        this.fire(u, v - BEACON_LIGHT, 0xffb040, 250, 1.22);
        this.halo(u, v - 216, 246, 154, 0x8ccfff, 0.21);
        for (const side of [-1, 1]) {
          this.place(this.walls, 'ropes0', u + side * 155, v - 212);
          this.place(this.walls, 'flags0', u + side * 155, v - 234, 0.88);
          this.fire(u + side * 155 - 29, v - 246, FOOTLIGHT, 148, 0.72);
        }
        break;
      case 'theatre':
        this.place(this.walls, 'stage', u, v - 239, 0.93);
        for (const side of [-1, 1]) {
          this.fire(u + side * 103, v - 228, FOOTLIGHT, 197, 0.68);
          this.halo(u + side * 105, v - 151, 271, 231, 0xff8642, 0.14);
        }
        this.halo(u, v - 97, 363, 228, DAY, 0.14);
        this.fire(u, v - 117, DAY, 246, 0.35);
        break;
      case 'observatory':
        this.place(this.walls, 'dome', u - 25, v - 267, 0.47);
        this.fire(u - 20, v - 225, AURORA, 221, 0.81);
        for (const side of [-1, 1]) {
          this.place(this.walls, 'fir1', u + side * 155, v - 267, 1);
          this.place(this.walls, 'iceRail1', u + side * 152, v - 208, 0.96);
          this.fire(u + side * 152 - 27, v - 238, AURORA, 181, 0.58);
        }
        this.halo(u, v - 311, 618, 203, AURORA, 0.24);
        break;
      case 'caravan':
        this.place(this.walls, 'cistern', u, v - 264, 0.45);
        for (const side of [-1, 1]) {
          this.place(this.walls, side < 0 ? 'palm0' : 'palm1', u + side * 151, v - 214, 1.06);
          this.fire(u + side * 59, v - 277, DAY, 159, 0.64);
          this.place(this.walls, 'flags1', u + side * 211, v - 269, 1.15);
        }
        this.halo(u, v - 236, 136, 103, 0x69f5ea, 0.24);
        this.halo(u - 165, v - 74, 696, 794, DAY, 0.13);
    }
  }
}
