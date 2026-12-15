import type { StepDirection } from '../player/playerContract';
import { MOVE_KEYS, type GameInputAction } from './InputActionRouter';

/** Track accepted keydowns only. W and ArrowUp can be released independently. */
export class MovementKeys {
  private readonly held = new Map<string, GameInputAction>();
  direction: StepDirection | null = null;

  press(action: GameInputAction, code?: string) {
    const previous = this.direction;
    this.held.set(code ?? action, action);
    this.resolve();
    return this.direction !== previous;
  }

  release = ({ code }: KeyboardEvent) => {
    if (!this.held.delete(code) && !this.held.delete(MOVE_KEYS[code])) return false;
    this.resolve();
    return true;
  };

  clear() {
    this.held.clear();
    this.direction = null;
  }

  private resolve() {
    const active = new Set(this.held.values());
    const dx = Number(active.has('move.right')) - Number(active.has('move.left'));
    const dy = Number(active.has('move.down')) - Number(active.has('move.up'));
    const horizontal = dx > 0 ? 'right' : dx < 0 ? 'left' : null;
    const vertical = dy > 0 ? 'down' : dy < 0 ? 'up' : null;
    this.direction = horizontal && vertical ? `${vertical}-${horizontal}` : horizontal ?? vertical;
  }
}
