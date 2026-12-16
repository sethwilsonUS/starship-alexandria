export const DENSITY = { standard: 1, enhanced: 5 / 4, ultra: 5 / 3 } as const;
export type GraphicsMode = keyof typeof DENSITY;

export interface GraphicsControl {
  mode: GraphicsMode;
  apply: (mode: GraphicsMode) => void;
}

// Starting a new game instance naturally
// restores Standard without touching the archive or browser storage.
const densities = new WeakMap<Phaser.Game, number>();

export function renderDensity(game: Phaser.Game) {
  return densities.get(game) ?? 1;
}

export function setRenderDensity(game: Phaser.Game, density: number) {
  densities.set(game, density);
}

export const GAME_FRAME = { width: 1440, height: 864 };

/** Expand the painted frame on the longer axis. On extreme windows, cap the
 * drawing buffer and reduce the other dimension by the same factor. A 4K
 * display and a laptop at the same aspect ratio see the same area of Earth. */
export function desktopViewport(width: number, height: number, density = 1) {
  if (width <= 0 || height <= 0) {
    width = GAME_FRAME.width;
    height = GAME_FRAME.height;
  }
  const fit = Math.max(GAME_FRAME.width / width, GAME_FRAME.height / height);
  const scale = Math.min(fit, 2304 / width, 1296 / height) * density;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
