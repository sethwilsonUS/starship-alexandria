import { forwardRef, useEffect, useLayoutEffect, useRef, type ForwardedRef } from 'react';
import type { GraphicsControl } from '@/game/viewport';
import StartGame from '@/game/main';

export interface IRefPhaserGame {
  game: Phaser.Game | null;
  scene: Phaser.Scene | null;
}

export function assignPhaserGameRef(
  ref: ForwardedRef<IRefPhaserGame>,
  value: IRefPhaserGame | null,
): void {
  if (typeof ref === 'function') {
    ref(value);
  } else if (ref) {
    ref.current = value;
  }
}

export function transferPhaserGameRef(
  previousRef: ForwardedRef<IRefPhaserGame>,
  nextRef: ForwardedRef<IRefPhaserGame>,
  game: Phaser.Game | null,
): void {
  if (previousRef === nextRef) return;
  assignPhaserGameRef(previousRef, null);
  if (game) assignPhaserGameRef(nextRef, { game, scene: null });
}

type Props = { onGraphics: (control: GraphicsControl) => void };

export const PhaserGame = forwardRef<IRefPhaserGame, Props>(function PhaserGame({ onGraphics }, ref) {
  const game = useRef<Phaser.Game | null>(null);
  const latestRef = useRef(ref);

  useLayoutEffect(() => {
    const previousRef = latestRef.current;
    latestRef.current = ref;
    transferPhaserGameRef(previousRef, ref, game.current);
  }, [ref]);

  useEffect(() => {
    // Let Strict Mode finish its setup/cleanup probe before creating a renderer.
    // Phaser can recycle a discarded opaque canvas as a transparent shadow mask.
    let disposed = false;
    queueMicrotask(() => {
      if (disposed) return;
      game.current = StartGame('game-container', onGraphics);
      assignPhaserGameRef(latestRef.current, { game: game.current, scene: null });
    });

    return () => {
      disposed = true;
      if (!game.current) return;
      game.current.destroy(true);
      game.current = null;
      assignPhaserGameRef(latestRef.current, null);
    };
  }, [onGraphics]);

  return <div id="game-container" role="img" aria-label="Starship Alexandria game world" />;
});
