import { EventBridge } from '../EventBridge';
import { createChoir } from './choir';
import { playBasin } from '../audio/fifth';
import { createSchool } from './island';
import { createChannel } from './channel';
import { QuayTide } from './tide';
import { createLapping } from '../audio/lapping';
import { createOuterWater } from './outerWater';
import type Phaser from 'phaser';
import type { GeneratedExpedition, SemanticCell } from '@/game/expeditions/types';
import archiveData from '../../../public/lamplight/ruins/frames.json';
import neighborhoodData from '../../../public/lamplight/ruins/neighborhoods.json';
import { isNeighborhood, NeighborhoodScenery } from './neighborhoods';
import journeyData from '../../../public/lamplight/ruins/journeys.json';
import aftermathData from '../../../public/lamplight/ruins/aftermath.json';
import traceData from '../../../public/lamplight/ruins/traces.json';
import { BRASS, STEP, Scenery, center, detailDepth, type RuinLight, type Stamp, type Wash } from './scenery';
import { isJourney, JourneyScenery } from './journeys';
import { skylight } from './skylight';
import { scatterRemnants } from './afterRain';
import { addHorizon } from './ruinsHorizon';
import { JOURNEYS, ORANGERY, usesJourneyAtlas } from './destinationArt';
import { clearTraces, planTraces, poolReflections, traceFrames, WATER_FRAMES } from './ruinsTraces';
import { journeyWeather } from './journeyWeather';

export type { RuinLight } from './scenery';

export interface RuinLayer {
  images: Phaser.GameObjects.Image[];
  furniture: Phaser.GameObjects.Image[];
  lights: RuinLight[];
  castLights: RuinLight[];
  update?(time: number, reduced: boolean, counting?: boolean): void;
  destroy(): void;
}

const ATLAS = 'lamplight-ruins';
const AFTERMATH = 'lamplight-aftermath';
const NEIGHBORHOODS = 'lamplight-neighborhoods';
const sunlight: Partial<
  Record<GeneratedExpedition['themeId'], [alpha: number, angle: number, width: number]>
> = {
  scriptorium: [0.15, -0.34, 435],
  cathedral: [0.12, 0.34, 480],
  university: [0.19, -0.53, 682],
  gardens: [0.19, -0.35, 649],
  caravan: [0.17, -0.43, 730],
  school: [0.21, -0.49, 638],
  library: [0.16, 0.32, 624],
};

const TRACES = 'lamplight-traces';
const DAPPLE = 'lamplight-dapple';
const POOL = 'lamplight-rainpool';

export function preloadRuins(scene: Phaser.Scene): void {
  if (!scene.textures.exists(TRACES))
    scene.load.image(TRACES, ['/lamplight/ruins/traces.webp', '/lamplight/ruins/traces-normal.webp']);
  if (!scene.textures.exists(DAPPLE))
    scene.load.spritesheet(DAPPLE, '/lamplight/ruins/dapple.webp', {
      frameWidth: 112,
      frameHeight: 112,
      endFrame: 99,
    });
  if (!scene.textures.exists(POOL))
    scene.load.spritesheet(POOL, '/lamplight/ruins/rainpool.webp', {
      frameWidth: 160,
      frameHeight: 80,
      endFrame: 95,
    });
  for (const [key, texture] of [
    [ATLAS, 'archive'],
    [AFTERMATH, 'aftermath'],
    [NEIGHBORHOODS, 'neighborhoods'],
  ]) {
    if (scene.textures.exists(key)) continue;
    scene.load.image(key, [`/lamplight/ruins/${texture}.webp`, `/lamplight/ruins/${texture}-normal.webp`]);
  }
}

// Only the atlas coordinates use physical texels. Keep the projected
// size and anchor in the same units as clearances, shadows and footsteps.
type Frame = { left: number; top: number; w: number; h: number; ox: number; oy: number; density?: number };
type Rectangles = Record<string, Frame>;
const WASHES = 'lamplight-ruin-washes';
const ICE = 0x88d8ff;
const PINK = 0xff7cda;

const furniture: Record<string, string> = {
  bookshelf: 'cabinet',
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

// Canvas ignores sprite tints. Multiply each requested mask once, preserving
// the blue gradient of the windowpanes as well as the alpha of the lamp glow.
function canvasWash(scene: Phaser.Scene, name: string, tint: number): string {
  if (tint === 0xffffff) return WASHES;
  const key = WASHES + '-' + name + '-' + tint;
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, 224, 224)!;
  texture.add(name, 0, 0, 0, 224, 224);
  texture.drawFrame(WASHES, name);
  const { data } = texture.imageData;
  const red = (tint >> 16) / 255;
  const green = ((tint >> 8) & 255) / 255;
  const blue = (tint & 255) / 255;
  for (let i = 0; i < data.length; i += 4) {
    data[i] *= red;
    data[i + 1] *= green;
    data[i + 2] *= blue;
  }
  texture.getContext().putImageData(texture.imageData, 0, 0);
  return key;
}

class SetDressing extends Scenery {
  private readonly steppingStones = new Set<number>();

  constructor(world: GeneratedExpedition, private readonly useChoir = false) {
    super(world);
    for (let y = 0; y < world.height; y++) {
      for (let x = 0; x < world.width; x++) {
        const cell = world.cells[y][x];
        if (cell.walkable) this.ground(x, y, cell);
      }
    }
    this.rooms();
    this.frameRooms();
    this.props();
    this.sortByDepth();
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
      const index = y * this.world.width + x;
      const stones =
        inside &&
        this.rng.chance(0.52) &&
        !this.steppingStones.has(index - 1) &&
        !this.steppingStones.has(index - this.world.width);
      if (stones) this.steppingStones.add(index);
      name = stones ? 'dirt' + this.rng.int(2, 3) : this.variant('dirt', 2);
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
      const stamp = this.variant(family);
      const scale = this.rng.int(52, 96) * 0.01;
      if (family === 'folio' || family === 'shards') {
        if (!this.nearby(this.details, stamp, u, v, 2.5))
          this.place(this.details, stamp, u, v, Math.min(scale, 0.8));
      } else this.place(this.details, stamp, edgeX, edgeY, scale);
    } else if (this.rng.chance(0.115)) {
      this.place(this.details, this.variant('leaves'), u, v, 0.7, 0.8);
    }
    if (!north && edge && this.rng.chance(0.066) && this.open(x - 1, y) && this.open(x + 1, y)) {
      this.floorLight(theme === 'cathedral' ? 'candles0' : 'lamp', edgeX, edgeY, 0.8);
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
              this.floorLight('candles0', center(col) - side * 9, center(y2) + 16, 0.91);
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
          if (sy === 1) this.place(this.inlay, 'rug1', px, py, 0.77);
          else this.place(this.inlay, 'sky', px, py, 0.53);
          this.place(this.details, this.variant('flowers'), px + sx * 17, py + sy * 83, 0.72);
          if ((sx < 0 || sy > 0) && !this.occupied.has(x + sx + ',' + y))
            this.floorLight('lamp', px + sx * 82, py + 24, 0.91);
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
          if (this.open(x, y)) {
            this.place(
              this.details,
              this.variant('shards'),
              center(x) - side * 67,
              center(y) + 28,
              0.91,
            );
          }
        }
        for (let k = 0; k <= 3; k++)
          this.place(this.inlay, 'border', u + side * (328 + k * 80), v + 239);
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
      }
    }
  }

  private frameRooms(): void {
    const garden = this.world.themeId === 'gardens';
    const { spawn } = this.world;
    if (garden) {
      const u = center(spawn.x);
      const v = (spawn.y - 1) * STEP;
      this.shade(u, v, 474, 108, 0.86);
      this.fire(u, v - 47, BRASS, 170, 0.65);
      this.fire(u - 102, v - 47, BRASS, 128, 0.54);
      for (const side of [-1, 1]) {
        this.place(this.walls, 'garden0', u + side * 169, v, 0.79);
        this.place(this.walls, 'ferns', u + side * 160, v - 18, 0.85);
      }
      this.place(this.walls, 'orangery', u, v, 0.75);
    }
    // Render the north edge of a room as runs of contiguous structural bays.
    // Every remaining exposed wall is cut low enough to see the floor behind it.
    for (let y = 0; y < this.world.height; y++) {
      for (let x = 0; x < this.world.width; x++) {
        if (this.open(x, y)) continue;
        if (garden && y === spawn.y - 2 && Math.abs(x - spawn.x) <= 2) continue;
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
          // The low balustrade sits 44px inside its tile. Root the ivy
          // behind the stone sill so it hangs through the gaps in the posts.
          if (rail && this.rng.chance(0.5)) this.place(this.walls, 'creeper', px, py - 44, 0.8);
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
    if (this.useChoir && zone?.kind === 'choir' && y + 1 === zone.bounds.y1) return;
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
        if (garden && this.rng.chance(0.56)) arrange(spot, 2, this.variant('trellis', 2), 0.91);
        else if (garden) arrange(spot, 3, 'glasshouse', 0.95);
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
        if (this.open(x, y + 1) && this.rng.chance(0.31)) this.feature('urn', px, bottom - 12, 0.62);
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
        // The damage belongs to a wall bay with clearance behind it.
        if (name !== 'lab' && (name === 'ruin' || (bay % 3 === 1 && this.rng.chance(0.67)))) {
          const family = chapel ? 'lancet' : collegiate ? 'portico' : 'buckled';
          const bayCenter = px + STEP * 0.5;
          name = this.damagedBay(family, bayCenter, bottom);
          this.shade(bayCenter, bottom, 173, 69, 0.84);
          if (name === 'buckled0') this.fire(bayCenter - 60, bottom - 99, BRASS, 143, 0.55);
          if (chapel) this.fire(bayCenter + 6, bottom - 33, BRASS, 126, 0.47);
          arrange(x, 2, name, 0.94);
        } else arrange(x, 2, name, name === 'college' ? 0.91 : 0.965);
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
        if (this.rng.chance(0.32)) this.floorLight('candles0', px + 5, bottom + 38, 0.76);
      }
    }
  }

  private props(): void {
    const { themeId, spawn } = this.world;
    for (const entity of this.world.entities) {
      if (entity.kind !== 'prop') continue;
      const { x, y } = entity.position;
      const u = center(x),
        v = center(y);
      const collapsed =
        (entity.propId === 'broken' || entity.propId === 'fallen-column') &&
        entity.blocksMovement &&
        x < spawn.x === y < spawn.y;
      const name = collapsed
        ? 'drum' + (x < spawn.x ? 0 : 1)
        : (furniture[entity.propId] ?? entity.propId);
      const scale = collapsed
        ? 0.58
        : (entity.scale ?? (name === 'cabinet' ? 0.48 : ['desk', 'lab'].includes(name) ? 0.43 : 0.62));
      if (entity.rug) {
        this.place(this.inlay, entity.rug, u, v, 0.78);
        this.place(this.details, this.variant('folio'), u + 45, v + 34, 0.63);
      } else if (entity.scale && ['books1', 'telescope', 'sphere'].includes(name)) {
        this.floorLight('candles0', u + 57, v - 14, 0.89);
        this.place(this.details, this.variant('folio'), u - 54, v + 16, 0.82);
      }
      if (themeId === 'gardens' && entity.scale && y === spawn.y - 2 && Math.abs(x - spawn.x) === 3) {
        this.place(this.details, this.variant('flowers'), u + 41, v + 29, 0.97);
        this.place(this.details, 'ferns', u - 31, v + 40, 0.83);
        if (x < spawn.x) this.floorLight('lamp', u - 62, v + 36, 0.82);
      }
      this.feature(name, u, name === 'cabinet' ? v + 14 : v, scale, entity.blocksMovement);
    }
    if (themeId === 'gardens' || themeId === 'scriptorium') {
      for (const dir of [-1, 1]) {
        const x = spawn.x + dir * 2;
        if (this.open(x, spawn.y + 1) && !this.occupied.has(x + ',' + (spawn.y + 1)))
          this.floorLight('lamp', center(spawn.x) + dir * 178, center(spawn.y) + 97, 1.03);
      }
    }
  }
}

export function buildScenery(world: GeneratedExpedition, useChoir = false, harbour = false): Scenery {
  const theme = world.themeId;
  const art = isNeighborhood(theme)
    ? new NeighborhoodScenery(world, theme)
    : isJourney(theme)
      ? new JourneyScenery(world, theme, harbour)
      : new SetDressing(world, useChoir);
  scatterRemnants(world, art);
  return art;
}

// Frame names are part of the scene code. Bundle their small coordinate tables
// with that code so an empty or stale JSON response can't strand a departure.
function registerFrames(scene: Phaser.Scene, theme: GeneratedExpedition['themeId']) {
  const lookup: Record<string, Frame & { key: string }> = {};
  function register(key: string, frames: Rectangles) {
    const atlas = scene.textures.get(key);
    for (const [name, frame] of Object.entries(frames)) {
      const density = frame.density ?? 1;
      if (!atlas.has(name)) atlas.add(name, 0, frame.left, frame.top, frame.w * density, frame.h * density);
      lookup[name] = { ...frame, key };
    }
  }
  register(TRACES, traceData);
  register(AFTERMATH, aftermathData);
  register(ATLAS, archiveData);
  if (usesJourneyAtlas(theme)) register(JOURNEYS, journeyData);
  if (isNeighborhood(theme)) register(NEIGHBORHOODS, neighborhoodData);
  return lookup;
}

/** Reuse compact GPU texture pairs across all maps. A static world-sized
 * albedo + normal + upload buffer would cost >180 MiB at 50 × 50 tiles.
 * Sharing atlas frames instead lets Phaser cull and batch only visible art. */
export function createRuins(
  scene: Phaser.Scene,
  expedition: GeneratedExpedition,
  tileSize: number,
): RuinLayer {
  const images: Phaser.GameObjects.Image[] = [];
  const furniture: Phaser.GameObjects.Image[] = [];
  const ratio = tileSize / STEP;
  const webgl = 'gl' in scene.game.renderer;
  const theme = expedition.themeId;
  const frames = registerFrames(scene, theme);
  createWashes(scene);
  let stage: Phaser.GameObjects.Image | undefined;
  const workLight = () => {
    if (stage && scene.textures.exists('wings-supper')) {
      stage.setTexture('wings-supper');
    }
  };
  const choir = createChoir(scene, expedition, ratio);
  const school = createSchool(scene, expedition, ratio);
  const tide = theme === 'harbor' ? new QuayTide(expedition.seed) : undefined;
  const channel = school && createChannel(scene, school.position.x, school.position.y, ratio);
  const art = buildScenery(expedition, Boolean(choir), Boolean(school));
  const paint = (stamps: Stamp[], layer: 'floor' | 'detail' | 'wall' = 'floor') => {
    for (const { name, x, y, scale, alpha, solid } of stamps) {
      const depth = layer === 'detail' ? detailDepth(y * ratio, tileSize) : layer === 'wall' ? 0.08 : 0;
      // The rotunda already contains emissive glass, local mist and glossy
      // water. Sample the complete radiance pass on both renderers.
      if (name === 'stage' && scene.textures.exists('wings-score')) {
        stage = scene.add.image(x * ratio, (y + 36) * ratio, 'wings-score')
          .setOrigin(0.5, 1).setDisplaySize(376 * ratio, 141 * ratio).setDepth(depth);
        images.push(stage);
        EventBridge.on('supper', workLight);
        continue;
      }
      if (name === 'orangery') {
        images.push(
          scene.add
            .image(x * ratio, y * ratio, ORANGERY)
            .setOrigin(0.5, 1)
            .setDisplaySize(448 * scale * ratio, 252 * scale * ratio).setDepth(depth),
        );
        continue;
      }
      const frame = frames[name];
      if (!frame) throw new Error(`Unknown ruins frame ${name}`);
      const image = scene.add
        .image(x * ratio, y * ratio, frame.key, name)
        .setOrigin(frame.ox / frame.w, frame.oy / frame.h)
        .setScale((scale * ratio) / (frame.density ?? 1))
        .setAlpha(alpha);
      if (depth) image.setDepth(depth);
      if (webgl) image.setLighting(true);
      if (solid) furniture.push(image);
      images.push(image);
    }
  };
  const washes = (patches: Wash[], additive: boolean) => {
    for (const { name, x, y, w, h, alpha, tint } of patches) {
      const texture = webgl ? WASHES : canvasWash(scene, name, tint);
      const image = scene.add
        .image(x * ratio, y * ratio, texture, name)
        .setDisplaySize(w * ratio, h * ratio)
        .setAlpha(alpha)
        .setTint(tint);
      // Fixture glow must reach the painted wick or screen, below the sun flecks at 0.1.
      if (additive) image.setBlendMode('ADD').setDepth(0.09);
      images.push(image);
    }
  };
  const plan = planTraces(expedition, art, frames);
  paint(art.floors);
  const lapping = tide && createLapping(scene);
  const outer = tide && createOuterWater(scene, expedition, ratio);
  paint(plan.stains);
  paint(clearTraces(plan, art.inlay, frames));
  const pools = plan.pools.map(({ x, y, scale, alpha }) => ({
    image: scene.add
      .image(x * ratio, y * ratio, POOL, 0)
      .setScale(1.2 * scale * ratio)
      .setAlpha(alpha),
    offset: 0,
  }));
  // Only the reflected light belongs here. The dark puddle underneath
  // the theatre's roof leak would break the pool into separate islands.
  for (const { x, y, scale, offset } of poolReflections(expedition)) {
    const image = scene.add
      .image(x * ratio, y * ratio, POOL, offset)
      .setScale(scale * ratio)
      .setAlpha(0.16)
      .setBlendMode('ADD');
    pools.push({ image, offset });
  }
  for (const pool of pools) images.push(pool.image);
  for (const p of plan.marks) {
    const { w, h } = frames[p.name];
    washes(
      [
        {
          name: 'shade',
          x: p.x + 3,
          y: p.y + 6,
          w: w * p.scale * 1.18,
          h: h * p.scale * 1.1,
          alpha: 0.74,
          tint: 0xffffff,
        },
      ],
      false,
    );
  }
  paint(plan.marks);
  const details = clearTraces(plan, art.details, frames);
  for (const { contact } of details) if (contact) art.shadow.push(contact);
  washes(art.shadow, false);
  const sky = skylight(scene, expedition, ratio);
  images.push(...sky.images);
  choir?.project();
  paint(details, 'detail');
  paint(art.walls, 'wall');
  washes(art.glow, true);
  const lights = art.lights.map((light) => ({
    ...light,
    x: light.x * ratio,
    y: light.y * ratio,
    radius: light.radius * ratio,
  }));
  const releaseHorizon = addHorizon(scene, expedition, ratio);
  const opening = plan.marks[0];
  const sun = sunlight[theme];
  const boughs =
    sun && opening
      ? scene.add
          .image(opening.x * ratio, opening.y * ratio, DAPPLE, 0)
          .setAlpha(sun[0])
          .setRotation(sun[1])
          .setDisplaySize(sun[2] * ratio, sun[2] * 0.79 * ratio)
          .setBlendMode('ADD')
          .setDepth(0.1)
      : null;
  if (boughs) images.push(boughs);
  const weather = journeyWeather(scene, expedition, theme, ratio, Boolean(school));
  let phase = 0,
    leafPhase = 0;
  return {
    update(time, reduced, counting) {
      weather.update(time, reduced);
      if (tide) {
        const hit = tide.advance(time);
        channel?.update(tide, reduced, hit);
        outer?.update(tide, reduced, hit);
        if (hit) lapping?.hit(tide.strength, tide.pan);
      }
      school?.update(time, reduced || Boolean(counting));
      if (choir?.update(time, reduced)) playBasin(scene);
      if (!boughs && pools.length === 0) return;
      const { water: next, sun: wind } = traceFrames(time, reduced);
      if (boughs && wind !== leafPhase) {
        boughs.setFrame(wind);
        leafPhase = wind;
      }
      if (next !== phase) {
        for (const { image, offset } of pools) image.setFrame((next + offset) % WATER_FRAMES);
        phase = next;
      }
    },
    images,
    furniture,
    lights,
    castLights: [...lights, ...sky.shafts, {
      x: (expedition.extraction.x + 0.5) * tileSize,
      y: (expedition.extraction.y + 0.5) * tileSize,
      color: 0x52eaff, radius: 172, intensity: 0.8,
    }],
    destroy() {
      if (stage) EventBridge.off('supper', workLight);
      choir?.destroy();
      lapping?.destroy();
      outer?.destroy();
      channel?.destroy();
      school?.destroy();
      releaseHorizon?.();
      weather.destroy();
      for (const image of images) if (image.scene) image.destroy();
      sky.releaseTexture();
      images.length = 0;
      furniture.length = 0;
      lights.length = 0;
    },
  };
}
