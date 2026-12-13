import { Scene } from 'phaser';
import { EventBridge } from '../EventBridge';
import { useGameStore } from '@/store/gameStore';
import type { MovementController, MovementContext, Direction } from '@/types/game';
import type { IControllablePlayer, Position } from '@/types/game';
import { TILE_SIZE, PLAYER_MOVE_DURATION, PLAYER_MOVE_DURATION_SLOW } from '@/config/gameConfig';
import type { GameInputAction } from '@/game/input/InputActionRouter';
import { resolveDirectionalMove } from '@/game/player/playerContract';
import { shouldUseMotion } from '@/game/motionPolicy';

import { routesFrom } from '../player/routes';
import { MOVE_KEYS } from '../input/InputActionRouter';

function canMove() {
  const s = useGameStore.getState().session;
  return !s.launchGateOpen && !s.activeUtility && s.gamePhase === 'exploring';
}

let playerMidStep = false;

/** Observability for the E2E snapshot: true while a movement tween is carrying the player between tiles. */
export function isPlayerMidStep(): boolean {
  return playerMidStep;
}

/**
 * Grid-based movement controller.
 * Listens for arrow keys / WASD, checks collision, tweens sprite.
 * Implements MovementController for swappability with FreeMovementController.
 */
export class GridMovement implements MovementController {
  private scene: Scene | null = null;
  private player: IControllablePlayer | null = null;
  private context: MovementContext | null = null;
  private isMoving = false;
  private nextRepeat = 0;
  private completedTweens = 0;
  get animatedStepsCompleted() {
    return this.completedTweens;
  }
  private boundHandler: (({ action }: { action: GameInputAction }) => void) | null = null;

  private held: Direction | null = null;
  private queued: Direction | null = null;
  private guide: { point: Position; label: string; path?: Position[] } | null = null;
  private cleanup: Array<() => void> = [];
  get guiding() {
    return this.guide !== null;
  }
  private release = (event: KeyboardEvent) => {
    if (MOVE_KEYS[event.code] === 'move.' + this.held) this.held = null;
  };
  private stop = () => {
    if (this.guide) EventBridge.emit('walk-status', { label: this.guide.label, remaining: 0, stopped: true });
    this.guide = null;
    this.held = this.queued = null;
  };
  private onWalk = (target: { point: Position; label: string }) => {
    if (!canMove() || !useGameStore.getState().session.hasAreaMap) return;
    this.stop();
    this.guide = { ...target };
  };

  walkInSight(path: Position[], label: string) {
    if (!canMove() || this.isMoving || !path.length) return;
    this.stop();
    this.guide = { point: path[path.length - 1], label, path };
  }

  /** Start another step only once the last one has actually landed. */
  update(): void {
    if (!this.player) return;
    if (!canMove()) {
      this.stop();
      return;
    }
    if (this.isMoving || (!this.queued && Date.now() < this.nextRepeat)) return;
    const manual = this.queued ?? this.held;
    this.queued = null;
    if (manual) {
      if (!this.tryMove(manual)) this.stop();
      return;
    }
    const walk = this.guide;
    if (!walk) return;
    const from = this.player.getGridPosition();
    const { mapWalls, landmarks } = useGameStore.getState().session;
    if (!walk.path) {
      const path = routesFrom(from, mapWalls, landmarks).to(walk.point);
      if (!path) {
        this.stop();
        return;
      }
      walk.path = path;
    }
    EventBridge.emit('walk-status', { label: walk.label, remaining: walk.path.length });
    const next = walk.path.shift();
    if (!next) {
      this.guide = null;
      return;
    }
    const direction = next.x > from.x ? 'right' : next.x < from.x ? 'left' : next.y > from.y ? 'down' : 'up';
    if (!this.tryMove(direction)) this.stop();
  }

  attach(scene: Scene, player: IControllablePlayer, context: MovementContext): void {
    this.completedTweens = 0;
    this.scene = scene;
    this.player = player;
    this.context = context;

    this.cleanup = [
      EventBridge.subscribe('walk-to', this.onWalk),
      EventBridge.subscribe('cancel-walk', this.stop),
      useGameStore.subscribe((state) => {
        if (state.session.activeUtility || state.session.gamePhase !== 'exploring') this.stop();
      }),
    ];
    window.addEventListener('keyup', this.release);
    window.addEventListener('blur', this.stop);
    this.boundHandler = this.handleKeyDown.bind(this);
    EventBridge.on('input-action', this.boundHandler);
    scene.events.once('shutdown', () => this.detach());
  }

  detach(): void {
    this.cleanup.splice(0).forEach((fn) => fn());
    window.removeEventListener('keyup', this.release);
    window.removeEventListener('blur', this.stop);
    this.stop();
    if (this.boundHandler) {
      EventBridge.off('input-action', this.boundHandler);
    }
    // A shutdown can interrupt the movement tween before its onComplete runs;
    // don't let a stale mid-step flag leak into the next scene's snapshots.
    playerMidStep = false;
    this.scene = null;
    this.player = null;
    this.context = null;
    this.boundHandler = null;
  }

  private handleKeyDown({ action }: { action: GameInputAction }): void {
    if (!this.player || !canMove()) return;
    if (action === 'interact') {
      this.stop();
      return;
    }
    if (!action.startsWith('move.')) return;
    const dir =
      action === 'move.up'
        ? 'up'
        : action === 'move.down'
          ? 'down'
          : action === 'move.left'
            ? 'left'
            : 'right';
    this.stop();
    this.held = dir;
    this.queued = dir;
    this.update();
  }

  private tryMove(direction: Direction): boolean {
    if (!this.scene || !this.player || !this.context) return false;
    if (this.isMoving) return false;
    if (!canMove()) return false;

    const pos = this.player.getGridPosition();
    const result = resolveDirectionalMove(
      { position: pos, direction },
      {
        width: this.context.mapWidth,
        height: this.context.mapHeight,
        blockedEntityIdsAt: ({ x, y }) =>
          this.context?.getBlockedTiles?.().has(`${x},${y}`) ? ['blocking-entity'] : [],
        cellAt: ({ x, y }) => {
          const semanticCell = this.context?.getSemanticCell?.(x, y);
          if (semanticCell) return semanticCell;
          const tile = this.context?.wallLayer?.getTileAt(x, y);
          const isBlocked = Boolean(tile && [4, 5].includes(tile.index));
          const surface =
            this.context?.getSurfaceAt?.(x, y) ??
            (this.context?.getFloodedTiles?.().has(`${x},${y}`) ? 'water' : 'stone');
          return { walkable: !isBlocked, surface };
        },
      },
    );

    if (result.type === 'movement.blocked') {
      EventBridge.emit('movement-blocked', { reason: result.reason });
      return false;
    }

    const { x: targetX, y: targetY } = result.to;
    const duration = result.surface === 'water' ? PLAYER_MOVE_DURATION_SLOW : PLAYER_MOVE_DURATION;

    this.isMoving = true;
    playerMidStep = true;
    EventBridge.emit('player-moving');
    this.player.setDirection(direction);
    const animate = shouldUseMotion(useGameStore.getState().settings.motionPreference);
    if (animate) {
      this.player.beginStep?.(duration);
    }

    const pixelTargetX = targetX * TILE_SIZE + TILE_SIZE / 2;
    const pixelTargetY = targetY * TILE_SIZE + TILE_SIZE / 2;

    const land = () => {
      if (!this.player) return;
      this.player.endStep?.();
      this.player.setGridPosition(targetX, targetY);
      this.isMoving = false;
      playerMidStep = false;
      EventBridge.emit('player-moved', { x: targetX, y: targetY, surface: result.surface });
    };
    if (!animate) {
      // Stand on the next tile without a visual slide. Held keys and automatic
      // routes keep the surface cadence. A fresh tap can still respond at once.
      this.nextRepeat = Date.now() + duration;
      Object.assign(this.player.getSprite(), { x: pixelTargetX, y: pixelTargetY });
      land();
    } else {
      this.scene.tweens.add({
        targets: this.player.getSprite(),
        x: pixelTargetX,
        y: pixelTargetY,
        duration,
        ease: 'Linear',
        onComplete: () => {
          this.completedTweens += 1;
          land();
        },
      });
    }
    return true;
  }
}
