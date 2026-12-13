import type { IControllablePlayer, Position, Direction } from '@/types/game';
import type { SessionState } from '@/types/store';
import { TILE_SIZE } from '@/config/gameConfig';
import { Bearer } from '../lamplight/bearer';
import { victoryFrame, victoryPeakMs, type Victory } from '../lamplight/cast';

export class Player implements IControllablePlayer {
  readonly container: Phaser.GameObjects.Container;
  readonly bearer: Bearer;
  private facing: Direction = 'down';
  private stepStart: Position | null = null;
  private steps = 0;
  private readonly victories: { kind: Victory; elapsed: number; advancing: boolean }[] = [];

  get celebrating() {
    return this.victories.length > 0;
  }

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
  celebrate(kind: Victory, target?: Position) {
    // An adjacent vault can open to either side of the last step.
    if (target) {
      const dx = target.x - this.gridX;
      this.facing = dx ? (dx > 0 ? 'right' : 'left') : target.y > this.gridY ? 'down' : 'up';
    }
    // Reading the reward immediately can put a page behind the vault gesture.
    this.victories.push({ kind, elapsed: 0, advancing: false });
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

  update(
    delta: number,
    reduced: boolean,
    session: Pick<SessionState, 'gamePhase' | 'activeUtility'>,
    elapsedMs = delta,
  ) {
    // Each axis travels at most one tile per step. Advance one footfall per
    // landing, including longer diagonals and slower water crossings.
    const start = this.stepStart;
    const stride = start
      ? this.steps +
        Math.max(Math.abs(this.container.x - start.x), Math.abs(this.container.y - start.y)) / TILE_SIZE
      : null;
    // The page gesture waits until the reader closes. Lift the lantern on
    // the latch cue and keep it up until the dialogue clears, even at high zoom.
    const pose = this.victories[0];
    const openingVault =
      pose?.kind === 'vault' && pose.elapsed <= victoryPeakMs('vault') && session.gamePhase === 'dialogue';
    const playing = !session.activeUtility && (session.gamePhase === 'exploring' || openingVault);
    let frame = null;
    let closeUpMs = null;
    if (pose && (playing || pose.elapsed > 0)) {
      frame = victoryFrame(pose.kind, this.facing, pose.elapsed, reduced);
      if (frame === null) this.victories.shift();
      else {
        if (!reduced && pose.kind === 'complete') closeUpMs = pose.elapsed;
        // The first interval can include time spent reading or in Options.
        // A static pose needs no intermediate drawings. For an animated one,
        // never step over the entire peak hold (at least 360 ms).
        if (playing) {
          const active = pose.advancing ? elapsedMs : Math.min(elapsedMs, 100);
          const next = pose.elapsed + (reduced ? active : Math.min(active, 350));
          pose.elapsed = openingVault ? Math.min(next, victoryPeakMs('vault')) : next;
        }
        const waitingAtLatch = openingVault && pose.elapsed === victoryPeakMs('vault');
        pose.advancing = playing && elapsedMs > 0 && !waitingAtLatch;
      }
    }
    this.bearer.pose(this.facing, delta, stride, reduced, frame);
    return closeUpMs;
  }
}
