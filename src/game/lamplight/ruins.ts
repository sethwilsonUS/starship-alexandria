import type Phaser from 'phaser';
import { SeededRandom } from '@/game/expeditions/rng';
import type { GeneratedExpedition, SemanticCell, Zone } from '@/game/expeditions/types';

export interface RuinLight {
  x: number;
  y: number;
  radius: number;
  intensity: number;
  color: number;
}

export interface RuinLayer {
  images: Phaser.GameObjects.Image[];
  lights: RuinLight[];
  destroy(): void;
}

const ATLAS = 'lamplight-ruins';
const RECTANGLES = 'lamplight-ruin-rectangles';

export function preloadRuins(scene: Phaser.Scene): void {
  if (scene.textures.exists(ATLAS)) return;
  scene.load.image(ATLAS, ['/lamplight/ruins/archive.png', '/lamplight/ruins/archive-normal.png']);
  scene.load.json(RECTANGLES, '/lamplight/ruins/frames.json');
}

type Frame = { left: number; top: number; w: number; h: number; ox: number; oy: number };
type Rectangles = Record<string, Frame>;
type Stamp = { name: string; x: number; y: number; scale: number; alpha: number };
type Wash = { name: string; x: number; y: number; w: number; h: number; alpha: number; tint: number };
const STEP = 80;
const WASHES = 'lamplight-ruin-washes';
const BRASS = 0xff983f;
const ICE = 0x88d8ff;
const PINK = 0xff7cda;

const furniture: Record<string, string> = {
  bookshelf: 'books0',
  'writing-desk': 'desk',
  'paper-debris': 'folio0',
  'broken-pew': 'pew',
  'fallen-column': 'fallen1',
  'votive-stand': 'stand',
  'lecture-desk': 'desk',
  'laboratory-console': 'lab',
  'fallen-locker': 'crate',
  planter: 'urn',
  'broken-statue': 'owl',
  'seed-crate': 'crate',
};

/** Soft contact shadows and the washes of light that survive on a Canvas renderer.
 * They share a small texture across trips. The two tracery masks are oblique
 * projections of the stained-glass wheel and paired windows in bake.py. */
function createWashes(scene: Phaser.Scene): void {
  if (scene.textures.exists(WASHES)) return;
  const texture = scene.textures.createCanvas(WASHES, 4 * 224, 224)!;
  const ctx = texture.getContext();
  const masks = ['shade', 'glow', 'rosette', 'panes'];
  masks.forEach((name, i) => {
    texture.add(name, 0, i * 224, 0, 224, 224);
    ctx.save();
    ctx.beginPath();
    ctx.rect(i * 224, 0, 224, 224);
    ctx.clip();
    ctx.translate(i * 224 + 112, 112);
    if (i < 2) {
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 111);
      const rgb = i === 0 ? '5,7,16' : '255,255,255';
      const values = i === 0 ? [1, 0.88, 0.61, 0.23, 0] : [1, 0.55, 0.21, 0.055, 0];
      values.forEach((n, index) => gradient.addColorStop(index / 4, 'rgba(' + rgb + ',' + n + ')'));
      ctx.fillStyle = gradient;
      ctx.fillRect(-112, -112, 224, 224);
    } else if (name === 'rosette') {
      ctx.filter = 'blur(3.5px)';
      for (let k = 0; k < 24; k++) {
        ctx.rotate(Math.PI / 12);
        ctx.fillStyle = ['#ff81a4', '#f2b673', '#76c3ff', '#a28dff'][k % 4];
        ctx.beginPath();
        ctx.moveTo(21, -2.3);
        ctx.bezierCurveTo(73, -6, 73, -11, 81, 0);
        ctx.bezierCurveTo(73, 11, 73, 6, 21, 2.3);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(93, 0, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.filter = 'blur(2.5px)';
      ctx.transform(1, 0, -0.28, 1, 0, 0);
      const fade = ctx.createLinearGradient(0, -110, 0, 110);
      fade.addColorStop(0, '#d7e9ff34');
      fade.addColorStop(0.22, '#baddffed');
      fade.addColorStop(1, '#97cfff00');
      ctx.fillStyle = fade;
      for (const side of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          for (let k = 0; k < 4; k++) ctx.fillRect(side * (10 + j * 23), k * 52 - 104, side * 19, 49);
        }
      }
    }
    ctx.restore();
  });
  texture.refresh();
}

function center(index: number): number {
  return STEP * (index + 0.5);
}

/** Draw from the semantic map, never from collision tile numbers. This seeded
 * scenery stream does not consume or change any of the generator's streams. */
class SetDressing {
  readonly floors: Stamp[] = [];
  readonly inlay: Stamp[] = [];
  readonly shadow: Wash[] = [];
  readonly details: Stamp[] = [];
  readonly walls: Stamp[] = [];
  readonly glow: Wash[] = [];
  readonly lights: RuinLight[] = [];
  private readonly rng: SeededRandom;
  private readonly occupied = new Set<string>();
  private readonly byId = new Map<string, Zone>();

  constructor(private readonly world: GeneratedExpedition) {
    this.rng = new SeededRandom(world.seed + '|' + world.themeId + '|lamplight');
    for (const z of world.zones) this.byId.set(z.id, z);
    for (const {
      position: { x, y },
    } of [...world.entities, world.vault])
      this.occupied.add(x + ',' + y);
    for (let y = 0; y < world.height; y++) {
      for (let x = 0; x < world.width; x++) {
        const cell = world.cells[y][x];
        if (cell.walkable) this.ground(x, y, cell);
      }
    }
    this.rooms();
    this.frameRooms();
    this.props();
    this.details.sort((a, b) => a.y - b.y);
    this.walls.sort((a, b) => a.y - b.y);
  }

  private open(x: number, y: number): boolean {
    return this.world.cells[y]?.[x]?.walkable ?? false;
  }

  private variant(name: string, n = 3): string {
    return name + this.rng.int(0, n - 1);
  }

  private place(list: Stamp[], name: string, x: number, y: number, scale = 1, alpha = 1): void {
    list.push({ name, x, y, scale, alpha });
  }

  private shade(x: number, y: number, w: number, h: number, alpha: number): void {
    this.shadow.push({ name: 'shade', x, y, w, h, alpha, tint: 0xffffff });
  }

  private halo(x: number, y: number, w: number, h: number, tint: number, alpha: number): void {
    this.glow.push({ name: 'glow', x, y, w, h, tint, alpha });
  }

  private fire(x: number, y: number, color = BRASS, radius = 166, intensity = 0.67): void {
    this.halo(x, y, radius * 1.65, radius * 1.52, color, 0.23);
    this.halo(x, y, radius * 0.45, radius * 0.43, color, 0.32);
    if (!this.lights.some((light) => Math.hypot(x - light.x, y - light.y) < 71)) {
      this.lights.push({ x, y, color, radius, intensity });
    }
  }

  private feature(name: string, x: number, y: number, scale = 1): void {
    const wide = ['desk', 'lab', 'pew', 'seedbank', 'sphere', 'telescope'].includes(name);
    this.shade(x + 3, y + 8, (wide ? 210 : 108) * scale, (wide ? 110 : 67) * scale, 0.81);
    this.place(this.details, name, x, y, scale);
    switch (name) {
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

  private ground(x: number, y: number, cell: SemanticCell): void {
    const u = center(x),
      v = center(y);
    const theme = this.world.themeId;
    const garden = theme === 'gardens';
    const court = this.byId.get(cell.zoneId ?? '')?.kind === 'courtyard';
    const dx = Math.abs(x - this.world.spawn.x),
      dy = Math.abs(y - this.world.spawn.y);
    let name: string;
    if (garden && dx <= 1 && dy <= 1) name = this.variant('moss', 4);
    else if (cell.surface === 'water') {
      const underWater = [
        [0, -1],
        [0, 1],
        [1, 0],
        [-1, 0],
      ].every(([i, j]) => this.world.cells[y + j]?.[x + i]?.surface === 'water');
      name = underWater ? this.variant('pool', 4) : this.variant('lawn', 4);
    } else if (cell.surface === 'grass') {
      // The court is bounded by limestone paths leading to a brass sundial.
      if (court && (dx <= 1 || dy <= 1 || dx >= 5 || dy >= 5)) name = this.variant('flag', 6);
      else name = this.variant('lawn', 4);
    } else if (cell.surface === 'dirt') {
      const inside = [
        [0, -1],
        [0, 1],
        [1, 0],
        [-1, 0],
      ].every(([i, j]) => this.world.cells[y + j]?.[x + i]?.surface === 'dirt');
      name = inside && this.rng.chance(0.8) ? 'dirt' + this.rng.int(2, 3) : this.variant('dirt', 2);
    } else if (cell.surface === 'wood') name = this.variant('plank', 6);
    else if (theme === 'cathedral') name = this.variant((x + y) % 2 === 0 ? 'lapis' : 'pearl', 4);
    else if (garden) name = this.variant('moss', 4);
    else name = this.variant('flag', 6);
    this.place(this.floors, name, u, v);
    // Natural margins bridge the joins between unlike ground materials.
    if (cell.surface === 'grass' && !court) {
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const next = this.world.cells[y + j]?.[x + i];
        if (!next?.walkable || next.surface === 'water' || next.surface === 'grass') continue;
        this.place(
          this.inlay,
          this.variant(i === 0 ? 'fringe' : 'bank', 2),
          u + i * 40,
          v + j * 40,
          1,
          0.91,
        );
      }
    }
    if (cell.surface === 'grass' && !court && this.rng.chance(0.22)) {
      this.place(
        this.details,
        this.variant('flowers'),
        u + this.rng.int(-28, 28),
        v + this.rng.int(-23, 23),
        0.48,
        0.84,
      );
    }
    if (court && Math.max(dx, dy) <= 5) {
      if (dx >= 2 && dx <= 4 && dy === 4)
        this.place(this.inlay, 'fringe0', u, v + Math.sign(y - this.world.spawn.y) * 40);
      if (dy >= 2 && dy <= 4 && dx === 4)
        this.place(this.inlay, 'bank0', u + Math.sign(x - this.world.spawn.x) * 40, v);
      if (dx === 2 && dy > 1 && dy < 5)
        this.place(this.inlay, 'vertical', u + Math.sign(this.world.spawn.x - x) * 38, v);
      if (dy === 2 && dx > 1 && dx < 5)
        this.place(this.inlay, 'border', u, v + Math.sign(this.world.spawn.y - y) * 38);
    }
    const north = !this.open(x, y - 1),
      west = !this.open(x - 1, y),
      east = !this.open(x + 1, y),
      south = !this.open(x, y + 1);
    if (north) this.shade(u + 7, v - 37, 224, 136, 0.63);
    if (south) this.shade(u, v + 43, 191, 76, 0.49);
    if (west) this.shade(u - 38, v, 92, 181, 0.54);
    if (east) this.shade(u + 42, v, 101, 187, 0.53);
    if (cell.surface === 'water') {
      if (!name.startsWith('pool')) this.place(this.inlay, this.variant('water', 4), u, v, 1.09);
      this.halo(u, v, 113, 86, 0x83fffa, 0.13);
      if (this.rng.chance(0.5)) this.place(this.details, 'ferns', u + 29, v + 27, 0.54);
    }
    if (this.occupied.has(x + ',' + y) || (dx <= 1 && dy <= 1)) return;
    const edge = north || south || west || east;
    if (garden && cell.surface === 'dirt') {
      // Sedum and loose flagstone along the earth/stone seam.
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const next = this.world.cells[y + j]?.[x + i];
        if (next?.surface === 'stone' || !next?.walkable) {
          this.place(this.inlay, i === 0 ? 'fringe0' : 'bank0', u + i * 40, v + j * 40, 1, 0.76);
        }
      }
      if (this.rng.chance(0.19)) this.place(this.details, this.variant('leaves'), u, v, 0.96);
    }
    const edgeX = u + (west ? -32 : east ? 32 : this.rng.int(-24, 24));
    const edgeY = v + (north ? -14 : south ? 26 : this.rng.int(-21, 22));
    if (
      cell.renderRole === 'debris' ||
      cell.renderRole === 'vegetation' ||
      (edge && this.rng.chance(0.71))
    ) {
      const family =
        garden || cell.surface === 'grass'
          ? this.rng.chance(0.6)
            ? 'flowers'
            : 'vines'
          : this.rng.pick(
              theme === 'cathedral'
                ? ['shards', 'vines', 'leaves']
                : ['shards', 'folio', 'leaves', 'vines'],
            )!;
      this.place(this.details, this.variant(family), edgeX, edgeY, this.rng.int(52, 96) * 0.01);
    } else if (this.rng.chance(0.115)) {
      this.place(this.details, this.variant('leaves'), u, v, 0.7, 0.8);
    }
    if (!north && edge && this.rng.chance(0.066) && this.open(x - 1, y) && this.open(x + 1, y)) {
      this.feature(theme === 'cathedral' ? 'candles0' : 'lamp', edgeX, edgeY, 0.8);
    }
  }

  private rooms(): void {
    const { themeId, spawn, zones } = this.world;
    const u = center(spawn.x),
      v = center(spawn.y);
    this.place(this.inlay, 'return', u, v, 1.03, 0.93);
    if (themeId === 'scriptorium') {
      for (const zone of zones) {
        const { x1, x2, y1, y2 } = zone.bounds;
        // The worn, fitted brass band stays inside the floor, even at one-cell doors.
        if (zone.kind !== 'scriptorium' && zone.kind !== 'archives' && zone.kind !== 'stacks') continue;
        for (let row = y1; row <= y2; row++)
          for (const side of [-1, 1]) {
            const col = side < 0 ? x1 : x2;
            this.place(this.inlay, 'vertical', center(col) + side * 27, center(row), 1, 0.78);
          }
        for (let col = x1; col <= x2; col++)
          for (const side of [-1, 1]) {
            const row = side < 0 ? y1 : y2;
            this.place(this.inlay, 'border', center(col), center(row) + side * 27, 1, 0.78);
          }
        if (x2 - x1 >= 6) {
          for (const side of [-1, 1]) {
            const col = side < 0 ? x1 : x2;
            if (!this.occupied.has(col + ',' + y2) && !this.open(col, y2 + 1)) {
              this.feature('candles0', center(col) - side * 9, center(y2) + 16, 0.91);
              this.place(
                this.details,
                this.variant('books'),
                center(col) - side * 39,
                center(y2) - 17,
                0.81,
              );
              this.place(
                this.details,
                this.variant('folio'),
                center(col) - side * 73,
                center(y2) + 6,
                0.81,
              );
            }
          }
        }
      }
    }
    if (themeId === 'university') {
      this.place(this.inlay, 'sky', u, v);
      for (const sx of [-1, 1])
        for (const sy of [-1, 1]) {
          const x = spawn.x + sx * 3,
            y = spawn.y + sy * 3;
          const px = center(x),
            py = center(y);
          const prop = sx === -1 ? (sy === 1 ? 'lab' : 'sphere') : sy === 1 ? 'telescope' : 'desk';
          if (sy === 1) this.place(this.inlay, 'rug1', px, py, 0.77);
          else this.place(this.inlay, 'sky', px, py, 0.53);
          this.feature('orchard', px + sx * 90, py + sy * 77, 0.77);
          this.place(this.details, this.variant('flowers'), px + sx * 17, py + sy * 83, 0.72);
          if (!this.occupied.has(x + ',' + y)) this.feature(prop, px, py, 0.76);
          if (prop !== 'desk') this.feature('lamp', px + sx * 82, py + 24, 0.91);
          this.place(this.details, this.variant('folio'), px + sx * 36, py + 62, 0.67);
        }
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          this.place(this.details, 'ferns', u + sx * 164, v + sy * 166, 0.8);
          this.place(this.details, this.variant('flowers'), u + sx * 222, v + sy * 157, 0.67);
        }
      }
    }
    if (themeId === 'cathedral') {
      for (const side of [-1, 1]) {
        for (let k = -3; k <= 3; k++) this.place(this.inlay, 'vertical', u + 288 * side, v + k * 80);
        for (const n of [-3, 3]) {
          const x = spawn.x + 4 * side,
            y = spawn.y + n;
          if (!this.occupied.has(x + ',' + y) && this.open(x, y)) {
            this.feature('broken', center(x), center(y), 0.85);
            this.place(this.details, this.variant('shards'), center(x) - side * 67, center(y) + 28, 0.91);
          }
        }
        for (let k = 0; k <= 3; k++) this.place(this.inlay, 'border', u + side * (328 + k * 80), v + 239);
        const x = spawn.x + side * 5;
        if (!this.occupied.has(x + ',' + spawn.y)) this.feature('pew', center(x), v, 0.8);
      }
      const nave = zones.find((z) => z.kind === 'nave');
      if (nave) {
        const { x } = nave.center;
        for (
          let y = zones.find((z) => z.kind === 'choir')?.bounds.y1 ?? nave.bounds.y1;
          y <= spawn.y - 2;
          y++
        ) {
          if (this.open(x, y)) this.place(this.inlay, 'runner', center(x), center(y));
          if ((spawn.y - y) % 6 === 0)
            for (const side of [-1, 1]) {
              const col = x + side * 2;
              if (this.open(col, y) && !this.occupied.has(col + ',' + y))
                this.feature('pew', center(col), center(y), 0.71);
            }
          if ((spawn.y - y) % 5 === 3)
            for (const side of [-1, 1]) {
              const col = x + side * 2;
              if (this.open(col, y) && !this.occupied.has(col + ',' + y))
                this.feature('stand', center(col) + side * 21, center(y), 0.72);
            }
        }
      }
    }
    for (const zone of zones) {
      const {
        center: { x, y },
        kind,
      } = zone;
      const px = center(x),
        py = center(y);
      if (x === spawn.x && y === spawn.y) continue;
      if (
        [
          'reading-room',
          'refectory',
          'workshop',
          'lecture-hall',
          'registrar',
          'commons',
          'chapel',
          'crypt',
          'choir',
        ].includes(kind)
      ) {
        this.place(
          this.inlay,
          themeId === 'cathedral' ? 'rug2' : themeId === 'university' ? 'rug1' : 'rug0',
          px,
          py,
          0.95,
        );
      }
      if (kind === 'observatory' || kind === 'archives') this.place(this.inlay, 'sky', px, py, 0.66);
      if (kind === 'clearing' && this.open(x, y)) {
        const i = zones.indexOf(zone);
        if (i === 1 || i === 4) this.place(this.inlay, 'sky', px, py, 0.74);
        for (const s of [-1, 1]) {
          const offset = x + s * 3;
          if (this.open(offset, y) && !this.occupied.has(offset + ',' + y))
            this.feature(i === 1 ? 'owl' : i === 3 ? 'crate' : 'urn', center(offset), py, 0.74);
        }
      }
    }
  }

  /** Depth available for a north wall before it would overpaint another passage. */
  private headroom(x: number, y: number): number {
    let count = 0;
    while (count < 5 && !this.open(x, y - count)) count++;
    return count;
  }

  private frameRooms(): void {
    const garden = this.world.themeId === 'gardens';
    // Render the north edge of a room as runs of contiguous structural bays.
    // Every remaining exposed wall is cut low enough to see the floor behind it.
    for (let y = 0; y < this.world.height; y++) {
      for (let x = 0; x < this.world.width; x++) {
        if (this.open(x, y)) continue;
        if (this.open(x, y + 1)) {
          const start = x;
          while (x + 1 < this.world.width && !this.open(x + 1, y) && this.open(x + 1, y + 1)) x++;
          this.northWall(start, x, y);
          continue;
        }
        const horizontal = this.open(x - 1, y) || this.open(x + 1, y);
        const adjacent = horizontal || this.open(x, y - 1);
        const diagonal =
          this.open(x - 1, y - 1) ||
          this.open(x + 1, y - 1) ||
          this.open(x - 1, y + 1) ||
          this.open(x + 1, y + 1);
        if (!adjacent && !diagonal) continue;
        const px = center(x),
          py = (y + 1) * STEP;
        const tall = horizontal && this.headroom(x, y) > 1;
        if (garden) {
          this.place(this.walls, this.variant('garden'), px, py, tall ? 1 : 0.85);
          if (tall && this.rng.chance(0.48)) {
            this.place(this.walls, 'canopy' + (this.rng.chance(0.74) ? 0 : 1), px, py - 29, 0.93);
            this.shade(px, py - 45, 224, 210, 0.79);
          } else if (this.rng.chance(0.32)) this.place(this.walls, this.variant('flowers'), px, py - 16);
        } else {
          const index =
            this.world.themeId === 'cathedral' ? 1 : this.world.themeId === 'university' ? 2 : 0;
          const banner = tall && this.headroom(x, y) >= 3 && (x + y) % 4 === 0;
          const rail =
            this.open(x, y - 1) &&
            !horizontal &&
            (this.world.themeId !== 'scriptorium' || this.rng.chance(0.68));
          const wall = banner ? 'column' + index : rail ? 'rail' : this.variant(tall ? 'pier' : 'edge');
          this.place(this.walls, wall, px, py);
          if (tall && !banner && this.rng.chance(0.34))
            this.place(this.walls, 'creeper', px, py + 2, 0.68);
          if (rail && this.rng.chance(0.5)) this.place(this.walls, 'creeper', px, py + 2, 0.8);
          if (!tall && this.rng.chance(0.52))
            this.place(this.walls, this.variant('fallen'), px, py - 28, 0.83);
          else if (this.rng.chance(0.34)) this.place(this.walls, this.variant('vines'), px, py - 18);
        }
      }
    }
  }

  private northWall(start: number, end: number, y: number): void {
    const theme = this.world.themeId;
    const garden = theme === 'gardens';
    const collegiate = theme === 'university';
    const chapel = theme === 'cathedral';
    const bottom = (y + 1) * STEP;
    const count = end - start + 1;
    const zone = this.byId.get(this.world.cells[y + 1][Math.floor((start + end) / 2)].zoneId ?? '');
    const occupied = new Set<number>();
    const available = (x: number, n: number, depth: number) => {
      for (let i = x; i < x + n; i++) {
        if (i > end || i < start || occupied.has(i) || this.headroom(i, y) < depth) return false;
      }
      return true;
    };
    const availableBefore = (x: number, n: number) =>
      Math.min(...Array.from({ length: n }, (_, i) => this.headroom(x + i, y)));
    const arrange = (x: number, n: number, name: string, k: number) => {
      for (let i = x; i < x + n; i++) occupied.add(i);
      const px = STEP * (x + n / 2);
      if (['cabinet', 'votives', 'lab', 'stack0', 'stack1'].includes(name)) {
        const back = name === 'lab' ? 'college' : name === 'votives' ? 'rose' : 'portal';
        const room = availableBefore(x, n);
        if (room >= 3 && name !== 'lab') this.place(this.walls, back, px, bottom - 44, 0.74);
        for (let strike = 0; strike < n; strike++)
          this.place(this.walls, this.variant('bay'), center(x + strike), bottom - 6, 0.94);
      }
      this.place(this.walls, name, px, bottom, k);
      if (['stack0', 'stack1', 'cabinet'].includes(name)) {
        this.place(this.walls, 'creeper', px + this.rng.int(-42, 42), bottom + 1, 0.7);
      }
      if (name === 'glasshouse') {
        for (const dir of [-1, 1]) this.fire(px + dir * 78, bottom - 15, BRASS, 153);
        this.halo(px, bottom - 117, 362, 260, 0x65d8b4, 0.17);
      } else if (name === 'wheel') {
        this.fire(px, bottom - 110 * k, PINK, 295, 0.67);
        this.glow.push({
          name: 'rosette',
          x: px + 52,
          y: bottom + 95,
          w: 316,
          h: 165,
          alpha: 0.235,
          tint: 0xffffff,
        });
        this.halo(px + 31, bottom + 58, 337, 215, 0xa080ff, 0.26);
        this.fire(px - 46, bottom - 17, BRASS, 146, 0.41);
      } else if (name === 'votives') {
        this.fire(px, bottom - 57, BRASS, 190, 0.53);
      } else if (name === 'lab') {
        this.fire(px - 41, bottom - 71, 0x54eddb, 175);
      } else if (name === 'stack1') {
        this.fire(px - 45, bottom - 155, BRASS, 198);
      } else if (name === 'college' || name === 'rose' || name === 'abbey' || name === 'ruin') {
        const color = name === 'rose' ? 0x997bff : ICE;
        this.halo(px, bottom - 78, 229, 182, color, 0.22);
        this.glow.push({
          name: 'panes',
          x: px - 32,
          y: bottom + 86,
          w: 158,
          h: 184,
          alpha: 0.18,
          tint: color,
        });
        this.halo(px - 32, bottom + 63, 198, 245, ICE, 0.09);
        this.fire(px, bottom - 75, color, 248, 0.29);
      }
    };
    // The monumental pieces take the largest available bay, preferably
    // centered. Their spans and heights are restricted to actual solid cells.
    if (count >= 3 && (garden || chapel)) {
      const candidates = Array.from({ length: count - 2 }, (_, i) => i + start);
      candidates.sort(
        (a, b) => Math.abs(a + 1 - (start + end) / 2) - Math.abs(b + 1 - (start + end) / 2),
      );
      const depth = chapel ? 4 : 3;
      const spot = candidates.find((x) => available(x, 3, depth));
      if (spot !== undefined) {
        if (garden) arrange(spot, 3, 'glasshouse', 0.95);
        else if (count >= 4) arrange(spot, 3, 'wheel', 0.93);
      }
    }
    let bay = 0;
    for (let x = start; x <= end; x++) {
      if (occupied.has(x)) continue;
      const px = center(x);
      if (this.headroom(x, y) < 2) {
        this.place(this.walls, this.variant(garden ? 'garden' : 'edge'), px, bottom, garden ? 0.85 : 1);
        if (this.rng.chance(0.5))
          this.place(this.walls, this.variant(garden ? 'flowers' : 'fallen'), px, bottom - 25, 0.61);
        continue;
      }
      if (garden) {
        const high = this.headroom(x, y) >= 3;
        this.place(this.walls, this.variant('garden'), px, bottom);
        if (high && this.rng.chance(0.56))
          this.place(this.walls, this.variant('canopy', 2), px, bottom - 31, 0.94);
        else this.place(this.walls, this.variant('flowers'), px, bottom - 7, 0.9);
        if (this.open(x, y + 1) && this.rng.chance(0.31)) this.feature('urn', px, bottom + 29, 0.62);
        continue;
      }
      const pair = available(x, 2, 2) && !(x === start && count >= 5 && count % 2 !== 0);
      if (pair) {
        const tall = available(x, 2, 3);
        let name: string;
        if (chapel) name = bay % 2 === 0 ? 'rose' : this.rng.chance(0.64) ? 'votives' : 'ruin';
        else if (collegiate) {
          if (zone?.kind === 'laboratory' && bay % 2 === 0) name = 'lab';
          else if (zone?.kind === 'special-collections' && tall) name = 'stack1';
          else name = bay % 3 === 2 ? 'cabinet' : tall ? 'college' : 'abbey';
        } else if (tall && (bay % 2 === 0 || zone?.kind === 'stacks')) {
          name =
            bay === 0 && zone?.kind === 'scriptorium'
              ? 'stack1'
              : this.rng.pick(['stack0', 'stack1', 'cabinet'])!;
        } else
          name = bay % 2 === 1 || this.rng.chance(0.64) ? this.rng.pick(['ruin', 'abbey'])! : 'cabinet';
        // A breached bay carries the fracture down onto its own patch of paving.
        if (bay > 0 && name !== 'lab' && this.rng.chance(.28)) name = 'ruin';
        if(name==='ruin'){
          this.place(this.walls,'creeper',px+38,bottom+3,.9);
          this.place(this.details,this.variant('fallen'),px+77,bottom+8,.74);
          this.place(this.details,this.variant('shards'),px+28,bottom+48,.93);
        }
        arrange(x, 2, name, name === 'college' ? 0.91 : 0.965);
        if (name === 'lab') this.place(this.walls, 'college', px + 40, bottom - 51, 0.86);
        if (name.startsWith('stack') || name === 'cabinet') {
          this.feature(this.variant('books'), px + this.rng.int(-8, 46), bottom + 22, 0.69);
          if (this.rng.chance(0.59))
            this.place(this.details, this.variant('folio'), px + 92, bottom + 45, 0.59);
        }
        bay++;
      } else {
        const pillar = (x === start || x === end || this.rng.chance(0.56)) && this.headroom(x, y) >= 3;
        this.place(
          this.walls,
          pillar ? 'column' + (chapel ? 1 : collegiate ? 2 : 0) : this.variant('bay'),
          px,
          bottom,
        );
        if (this.rng.chance(0.32)) this.feature('candles0', px + 5, bottom + 38, 0.76);
      }
    }
  }

  private props(): void {
    const { themeId, spawn } = this.world;
    // The generator defines six walk-through remnants. Their scale and offset
    // keep the tile centers walkable. The full-size counterparts sit in walls.
    for (const entity of this.world.entities) {
      if (entity.kind !== 'prop') continue;
      const { x, y } = entity.position;
      const name = furniture[entity.propId] ?? 'shards0';
      const width = ['desk', 'lab'].includes(name) ? 0.37 : 0.62;
      this.feature(name, center(x) - 15, center(y) - 14, width);
    }
    const px = center(spawn.x),
      py = center(spawn.y);
    for (const dir of [-1, 1]) {
      const x = spawn.x + dir * 2;
      if (
        themeId !== 'university' &&
        this.open(x, spawn.y + 1) &&
        !this.occupied.has(x + ',' + (spawn.y + 1))
      ) {
        this.feature(
          themeId === 'cathedral' ? 'stand' : 'lamp',
          px + dir * 178,
          py + 97,
          themeId === 'cathedral' ? 0.78 : 1.03,
        );
      }
    }
    if (themeId === 'gardens') {
      // A freestanding conservatory can survive even where the cellular field
      // opens into a continuous meadow. Keep a three-tile central avenue.
      for (const dir of [-1, 1]) {
        const x = spawn.x + dir * 3,
          y = spawn.y - 2;
        if (this.open(x, y) && !this.occupied.has(x + ',' + y)) {
          this.feature(dir < 0 ? 'owl' : 'seedbank', center(x), center(y), 0.8);
          this.place(this.details, this.variant('flowers'), center(x) + 41, center(y) + 29, 0.97);
          this.place(this.details, 'ferns', center(x) - 31, center(y) + 40, 0.83);
          if (dir < 0) this.feature('lamp', center(x) - 62, center(y) + 36, 0.82);
        }
      }
    }
    for (const z of this.world.zones) {
      if (
        ![
          'scriptorium',
          'reading-room',
          'workshop',
          'lecture-hall',
          'laboratory',
          'observatory',
          'refectory',
          'special-collections',
          'narthex',
          'transept',
          'chapel',
          'choir',
        ].includes(z.kind)
      )
        continue;
      const x = z.bounds.x1 + 1,
        y = z.bounds.y1 + 1;
      const cx = center(x),
        cy = center(y);
      if (!this.open(x, y) || this.occupied.has(x + ',' + y) || Math.hypot(cx - px, cy - py) < 159)
        continue;
      if (z.kind === 'narthex') continue;
      const key =
        themeId === 'cathedral'
          ? 'pew'
          : z.kind === 'laboratory'
            ? 'lab'
            : z.kind === 'observatory'
              ? 'sphere'
              : 'desk';
      this.place(
        this.inlay,
        themeId === 'cathedral' ? 'rug2' : themeId === 'university' ? 'rug1' : 'rug0',
        cx,
        cy,
        0.78,
      );
      this.feature(key, cx, cy - 8, 0.64);
      this.place(this.details, this.variant('folio'), cx + 45, cy + 34, 0.63);
      if (themeId === 'university' || themeId === 'scriptorium') {
        const xx = z.bounds.x2 - 1,
          yy = z.bounds.y2 - 1;
        if (
          this.open(xx, yy) &&
          Math.hypot(center(xx) - px, center(yy) - py) > 214 &&
          !this.occupied.has(xx + ',' + yy)
        ) {
          if (z.kind === 'laboratory' || z.kind === 'observatory')
            this.feature('telescope', center(xx), center(yy), 0.8);
          else if (themeId === 'university') this.feature('sphere', center(xx), center(yy), 0.78);
          else this.feature(this.variant('books'), center(xx), center(yy), 0.98);
          this.feature('candles0', center(xx) + 57, center(yy) - 14, 0.89);
          this.place(this.details, this.variant('folio'), center(xx) - 54, center(yy) + 16, 0.82);
        }
      }
    }
  }
}

/** Reuse a single pair of GPU textures across all maps. A static world-sized
 * albedo + normal + upload buffer would cost >180 MiB at 50 × 50 tiles.
 * Sharing atlas frames instead lets Phaser cull and batch only visible art. */
export function createRuins(
  scene: Phaser.Scene,
  expedition: GeneratedExpedition,
  tileSize: number,
): RuinLayer {
  const images: Phaser.GameObjects.Image[] = [];
  const ratio = tileSize / STEP;
  const webgl = 'gl' in scene.game.renderer;
  const frames: Rectangles = scene.cache.json.get(RECTANGLES);
  const atlas = scene.textures.get(ATLAS);
  if (!atlas.has('return')) {
    for (const [name, frame] of Object.entries(frames)) {
      atlas.add(name, 0, frame.left, frame.top, frame.w, frame.h);
    }
  }
  createWashes(scene);
  const art = new SetDressing(expedition);
  const paint = (stamps: Stamp[]) => {
    for (const { name, x, y, scale, alpha } of stamps) {
      const frame = frames[name];
      const image = scene.add
        .image(x * ratio, y * ratio, ATLAS, name)
        .setOrigin(frame.ox / frame.w, frame.oy / frame.h)
        .setScale(scale * ratio)
        .setAlpha(alpha);
      if (webgl) image.setLighting(true);
      images.push(image);
    }
  };
  const washes = (patches: Wash[], additive: boolean) => {
    for (const { name, x, y, w, h, alpha, tint } of patches) {
      const image = scene.add
        .image(x * ratio, y * ratio, WASHES, name)
        .setDisplaySize(w * ratio, h * ratio)
        .setAlpha(alpha)
        .setTint(tint);
      if (additive) image.setBlendMode('ADD');
      images.push(image);
    }
  };
  paint(art.floors);
  paint(art.inlay);
  washes(art.shadow, false);
  paint(art.details);
  paint(art.walls);
  washes(art.glow, true);
  const lights = art.lights.map((light) => ({
    ...light,
    x: light.x * ratio,
    y: light.y * ratio,
    radius: light.radius * ratio,
  }));
  return {
    images,
    lights,
    destroy() {
      for (const image of images) if (image.scene) image.destroy();
      images.length = 0;
      lights.length = 0;
    },
  };
}
