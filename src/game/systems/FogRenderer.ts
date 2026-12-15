import { FOV_RADIUS, TILE_SIZE } from '@/config/gameConfig';
import { TILE } from '@/data/tilesets';
import type { Position } from '@/types/game';

const KEY = 'lamplight-veil';
const RES = 6;
// Cover overhanging walls when the camera makes room for the status bar
// or prompt. Offset the mask and its image equally, keeping tile (0, 0) fixed.
const EXTRA_ROWS = 2;

/**
 * Shadowcasting decides visibility. Only the painted edge gets a penumbra.
 * Redraw at six samples per tile on a completed step, never per animation frame.
 * Occluded interactives are hidden independently in ExploreScene.
 */
export class FogRenderer {
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly mask: HTMLCanvasElement;
  private readonly image: Phaser.GameObjects.Image;
  private readonly borders: Phaser.GameObjects.Graphics;
  constructor(
    private scene: Phaser.Scene,
    private walls: number[][],
  ) {
    const width = walls[0].length,
      height = walls.length + 2 * EXTRA_ROWS;
    this.texture = scene.textures.createCanvas(KEY, width * RES, height * RES)!;
    this.mask = document.createElement('canvas');
    this.mask.width = width * RES;
    this.mask.height = height * RES;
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
    this.texture.refresh();
  }
  destroy() {
    this.borders.destroy();
    this.image.destroy();
    this.scene.textures.remove(KEY);
  }
}
