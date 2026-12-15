export const GAME_FRAME = { width: 1440, height: 864 };

/** Expand the painted frame on the longer axis. On extreme windows, cap the
 * drawing buffer and reduce the other dimension by the same factor. A 4K
 * display and a laptop at the same aspect ratio see the same area of Earth. */
export function desktopViewport(width: number, height: number) {
  if (width <= 0 || height <= 0) return GAME_FRAME;
  const fit = Math.max(GAME_FRAME.width / width, GAME_FRAME.height / height);
  const scale = Math.min(fit, 2304 / width, 1296 / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
