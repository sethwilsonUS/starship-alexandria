import type { IControllablePlayer, Position, Direction } from '@/types/game';
import { TILE_SIZE } from '@/config/gameConfig';
import { Bearer } from '../lamplight/bearer';

export class Player implements IControllablePlayer {
  readonly container: Phaser.GameObjects.Container;
  readonly bearer: Bearer;
  private facing: Direction = 'down';
  private stepStart: Position | null = null;
  private steps = 0;

  constructor(
    scene: Phaser.Scene,
    private gridX: number,
    private gridY: number,
  ) {
    this.container = scene.add.container((gridX + 0.5) * TILE_SIZE, (gridY + 0.5) * TILE_SIZE).setDepth(10);
    const feet = 0.38 * TILE_SIZE;
    const ring = scene.add
      .ellipse(0, feet, 0.94 * TILE_SIZE, 0.37 * TILE_SIZE, 0x061222, 0.55)
      .setStrokeStyle(Math.max(1.4, 0.022 * TILE_SIZE), 0x9ffff3, 0.88);
    this.container.add(ring);
    this.bearer = new Bearer(this.container, feet, TILE_SIZE * 1.26);
  }
  getGridPosition(): Position {
    return { x: this.gridX, y: this.gridY };
  }
  setGridPosition(x: number, y: number): void {
    this.gridX = x;
    this.gridY = y;
  }
  getDirection(): Direction {
    return this.facing;
  }
  setDirection(dir: Direction): void {
    this.facing = dir;
  }
  getSprite() {
    return this.container;
  }
  getPixelPosition() {
    return { x: this.container.x, y: this.container.y };
  }
  beginStep() {
    this.stepStart = this.getPixelPosition();
  }
  endStep() {
    if (this.stepStart) this.steps = (this.steps + 1) % 2;
    this.stepStart = null;
  }

  update(delta: number, reduced: boolean) {
    // Each axis travels at most one tile per step. Advance one footfall per
    // landing, including longer diagonals and slower water crossings.
    const start = this.stepStart;
    const stride = start
      ? this.steps +
        Math.max(Math.abs(this.container.x - start.x), Math.abs(this.container.y - start.y)) / TILE_SIZE
      : null;
    this.bearer.pose(this.facing, delta, stride, reduced);
  }
}
