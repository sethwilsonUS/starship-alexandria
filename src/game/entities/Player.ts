import type { IControllablePlayer, Position, Direction } from '@/types/game';
import type { SessionState } from '@/types/store';
import { TILE_SIZE } from '@/config/gameConfig';
import { Bearer } from '../lamplight/bearer';
import { PET_DURATION_MS, victoryFrame, victoryPeakMs, type Victory } from '../lamplight/cast';
import { petGesture } from '../lamplight/petting';

export class Player implements IControllablePlayer {
  readonly container: Phaser.GameObjects.Container;
  readonly bearer: Bearer;
  private readonly figure: Phaser.GameObjects.Container;
  private readonly rings: Phaser.GameObjects.Ellipse[];
  private petting?: ReturnType<typeof petGesture>;
  private petElapsed = 0;
  private contact: ReturnType<ReturnType<typeof petGesture>> | null = null;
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
    // Ink under the cyan keeps the locator legible on sunlit floors.
    // Both strokes follow the same ellipse, even when the actor leans.
    const w = 0.94 * TILE_SIZE, h = 0.37 * TILE_SIZE;
    const line = Math.max(1.6, 0.025 * TILE_SIZE);
    this.rings = [
      scene.add.ellipse(0, feet, w, h).setStrokeStyle(line + 3, 0x10162e, 0.9),
      scene.add.ellipse(0, feet, w, h, 0x061222, 0.55).setStrokeStyle(line, 0x9ffff3, 0.96),
    ];
    this.figure = scene.add.container(0, 0);
    this.container.add(this.figure);
    this.bearer = new Bearer(this.figure, feet, TILE_SIZE * 1.26);
    // Keep the cyan stroke above the shadows even at the smallest pose.
    this.figure.addAt(this.rings, this.figure.getIndex(this.bearer.sprite));
  }
  getGridPosition(): Position {
    return { x: this.gridX, y: this.gridY };
  }
  setGridPosition(x: number, y: number): void {
    this.endPet();
    this.gridX = x;
    this.gridY = y;
  }
  getDirection(): Direction {
    return this.facing;
  }
  setDirection(dir: Direction): void {
    this.endPet();
    this.facing = dir;
  }
  get petPose() {
    return this.contact;
  }
  petHaven(target: Position, height = 0, verticalSide: -1 | 1 = -1) {
    if (this.stepStart || this.celebrating) return false;
    this.petElapsed = 0;
    this.petting = petGesture(
      this.getPixelPosition(), this.getGridPosition(), target, height, verticalSide, this.bearer.feet, this.bearer.size,
    );
    return true;
  }
  private endPet() {
    if (!this.petting) return;
    this.petting = undefined;
    this.contact = null;
    this.figure.setPosition(0, 0);
    this.bearer.plantFeet(0);
    for (const ring of this.rings) {
      ring.x = 0;
      ring.setScale(1).setAlpha(1);
    }
    this.container.setDepth(10);
  }
  celebrate(kind: Victory, target?: Position) {
    this.endPet();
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
    this.endPet();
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
    if (this.petting) {
      this.petElapsed += Math.max(0, Math.min(elapsedMs, 100));
      if (!playing || this.petElapsed >= PET_DURATION_MS) this.endPet();
      else {
        const pet = this.petting(this.petElapsed, reduced);
        this.contact = pet;
        this.facing = pet.side === 1 ? 'right' : 'left';
        this.figure.setPosition(pet.x, pet.y);
        // Step out from behind the perch before reaching over the near ear.
        const depth = pet.behind ? 10 : 10.75;
        if (this.container.depth !== depth) this.container.setDepth(depth);
        this.bearer.plantFeet(pet.bootX);
        for (const ring of this.rings) {
          ring.x = pet.bootX;
          ring.setScale(pet.ringScale, 1 - 0.3 * pet.reach).setAlpha(1 - 0.12 * pet.reach);
        }
        this.bearer.pose(this.facing, delta, null, reduced, pet.frame);
        return null;
      }
    }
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
