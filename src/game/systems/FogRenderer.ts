import { FOV_RADIUS, TILE_SIZE } from '@/config/gameConfig';
import { TILE } from '@/data/tilesets';
import type { Position } from '@/types/game';

const KEY = 'lamplight-veil';
const RES = 6;
// Cover overhanging walls when the camera makes room for the status bar
// or prompt. Offset the mask and its image equally, keeping tile (0, 0) fixed.
const EXTRA_ROWS = 2;

/**
 * The sea, snow, stage and sand continue for one painted cell beyond
 * the paths, and for three to the north behind the tallest scenery.
 * Fade that apron into the mist *before* the tile art ends. Only ever
 * darken solid terrain. Sight, sight history and the chart stay separate.
 */
export function edgeVeil(walls: number[][]) {
  const open = (x: number, y: number) => walls[y]?.[x] === TILE.EMPTY;
  const apron = walls.map((row, y) => row.map((_, x) => {
    for (let r = y - 1; r <= y + 1; r++)
      for (let c = x - 1; c <= x + 1; c++) if (open(c, r)) return true;
    return open(x, y + 2) || open(x, y + 3);
  }));
  const w = walls[0].length * RES;
  const alpha = new Uint8ClampedArray(w * walls.length * RES);
  for (let y = 0; y < walls.length; y++) {
    for (let x = 0; x < walls[y].length; x++) {
      if (open(x, y)) continue;
      if (!apron[y][x]) {
        for (let j = 0; j < RES; j++) {
          const i = (y * RES + j) * w + x * RES;
          alpha.fill(255, i, i + RES);
        }
        continue;
      }
      // Include diagonals to round off re-entrant corners of the shoreline.
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (apron[y + dy]?.[x + dx]) continue;
          for (let j = 0; j < RES; j++) {
            const v = dy === 0 ? 0 : dy > 0 ? RES - j - 1 : j;
            for (let i = 0; i < RES; i++) {
              const u = dx === 0 ? 0 : dx > 0 ? RES - i - 1 : i;
              const t = Math.max(0, 1 - Math.sqrt(u * u + v * v) / (RES - 0.5));
              const k = (y * RES + j) * w + x * RES + i;
              alpha[k] = Math.max(alpha[k], 255 * t * t * (3 - 2 * t));
            }
          }
        }
      }
    }
  }
  return { alpha, w, resolution: RES };
}

/**
 * Shadowcasting decides visibility. Only the painted edge gets a penumbra.
 * Redraw at six samples per tile on a completed step, never per animation frame.
 * Occluded interactives are hidden independently in ExploreScene.
 */
export class FogRenderer {
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly mask: HTMLCanvasElement;
  private readonly edge?: HTMLCanvasElement;
  private readonly image: Phaser.GameObjects.Image;
  private readonly borders: Phaser.GameObjects.Graphics;
  constructor(
    private scene: Phaser.Scene,
    private walls: number[][],
    feather = false,
  ) {
    const width = walls[0].length,
      height = walls.length + 2 * EXTRA_ROWS;
    this.texture = scene.textures.createCanvas(KEY, width * RES, height * RES)!;
    this.mask = document.createElement('canvas');
    this.mask.width = width * RES;
    this.mask.height = height * RES;
    if (feather) {
      const { alpha, w } = edgeVeil(walls);
      this.edge = document.createElement('canvas');
      this.edge.width = w;
      this.edge.height = alpha.length / w;
      const ctx = this.edge.getContext('2d')!;
      const pixels = ctx.createImageData(w, this.edge.height);
      for (let i = 0; i < alpha.length; i++) {
        pixels.data[i * 4] = 6;
        pixels.data[i * 4 + 1] = 13;
        pixels.data[i * 4 + 2] = 27;
        pixels.data[i * 4 + 3] = alpha[i];
      }
      ctx.putImageData(pixels, 0, 0);
    }
    this.image = scene.add
      .image(0, -EXTRA_ROWS * TILE_SIZE, KEY)
      .setOrigin(0)
      .setDisplaySize(width * TILE_SIZE, height * TILE_SIZE)
      .setDepth(4);
    this.borders = scene.add.graphics().setDepth(2.7);
  }
  render(visible: Set<string>, explored: Set<string>, origin: Position) {
    const { width, height } = this.mask,
      ctx = this.mask.getContext('2d')!;
    ctx.fillStyle = '#060d1b';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'destination-out';
    const erase = (coord: string, weight: number, lit: boolean) => {
      const [x, y] = coord.split(',').map(Number);
      const wall = this.walls[y]?.[x] !== TILE.EMPTY;
      const radius = Math.hypot(x - origin.x, y - origin.y) / FOV_RADIUS;
      ctx.globalAlpha = lit ? 1 - 0.39 * Math.min(1, Math.max(0, (radius - 0.61) / 0.47)) ** 2 : weight;
      // The crowns of the windows extend above the occluding cell.
      const tall = wall && this.walls[y + 1]?.[x] === TILE.EMPTY;
      ctx.fillRect(
        x * RES - 0.5,
        (y + EXTRA_ROWS) * RES - (tall ? RES * 1.32 : 0.5),
        RES + 1,
        tall ? RES * 2.4 : RES + 1,
      );
      if (!wall || !lit) return;
      const l = x * TILE_SIZE,
        r = l + TILE_SIZE,
        t = y * TILE_SIZE,
        b = t + TILE_SIZE;
      const edge = (i: number, j: number) => this.walls[j]?.[i] === TILE.EMPTY && visible.has(i + ',' + j);
      if (edge(x + 1, y)) this.borders.lineBetween(r, t, r, b);
      if (edge(x - 1, y)) this.borders.lineBetween(l, t, l, b);
      if (edge(x, y + 1)) this.borders.lineBetween(l, b, r, b);
      if (edge(x, y - 1)) this.borders.lineBetween(l, t, r, t);
    };
    this.borders.clear().lineStyle(4, 0xe8e4dc, 0.54);
    for (const coord of explored) if (!visible.has(coord)) erase(coord, 0.35, false);
    for (const coord of visible) erase(coord, 1, true);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const out = this.texture.getContext();
    out.clearRect(0, 0, width, height);
    out.filter = 'blur(3px)';
    out.drawImage(this.mask, 0, 0);
    if (this.edge) {
      out.filter = 'none';
      out.drawImage(this.edge, 0, EXTRA_ROWS * RES);
    }
    this.texture.refresh();
  }
  destroy() {
    this.borders.destroy();
    this.image.destroy();
    this.scene.textures.remove(KEY);
  }
}
