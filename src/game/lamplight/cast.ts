import type { Scene } from 'phaser';
import type { Direction } from '@/types/game';

const ROOT = '/lamplight/cast/';
export const ARCHIVIST_KEY = 'lamplight-archivist';
export const DECK_ARCHIVIST_KEY = 'lamplight-deck-archivist';
export const SURVIVORS = [
  'martha', 'eli',
  'imani', 'anselm',
  'cora', 'rowan',
  'noor', 'theo',
  'nell', 'tomas',
  'bea', 'lucien',
  'yuna', 'ivo',
  'zahra', 'samir',
] as const;
const IDLE_MS = new Map<string, number>(SURVIVORS.map((id, i) => [id, 125 + ((i * 11) % 34)]));
const ROW: Record<Direction, number> = { down: 0, left: 1, right: 2, up: 3 };

export function npcKey(id: string): string {
  return 'lamplight-' + id;
}

export function npcPortrait(id: string): string {
  return ROOT + id + '.png';
}

/** All 192px squares share a foot pivot at (96, 172). */
export function preloadCast(scene: Scene): void {
  if (!scene.textures.exists(DECK_ARCHIVIST_KEY)) {
    scene.load.spritesheet(DECK_ARCHIVIST_KEY, ROOT + 'deck-archivist.png', { frameWidth: 192, frameHeight: 192 });
  }
  for (const id of ['archivist', ...SURVIVORS]) {
    const key = npcKey(id);
    if (!scene.textures.exists(key)) {
      scene.load.spritesheet(key, ROOT + id + '-sheet.png', { frameWidth: 192, frameHeight: 192 });
    }
  }
}

/** Timing varies by survivor so that two characters do not move in lockstep. */
export function npcFrame(id: string, elapsedMs: number, reduced = false): number {
  if (reduced) return 0;
  return Math.floor(Math.max(0, elapsedMs) / (IDLE_MS.get(id) ?? 140)) % 24;
}

/**
 * Pass the fractional number of footsteps from movement, or null while idle.
 * A 12-frame cycle covers two steps, with the lamp on the same frame as its hand.
 * Reduced motion still turns the character to face the target.
 */
export function archivistFrame(
  facing: Direction,
  walkPhase: number | null,
  idleMs: number,
  reduced = false
): number {
  const offset = ROW[facing] * 16;
  if (reduced) return offset;
  if (walkPhase !== null) return offset + 1 + (Math.floor(Math.abs(walkPhase) * 6) % 12);
  return offset + 64 + (Math.floor(Math.max(0, idleMs) / 225) % 16);
}

// Baked from scripts/lamplight-cast/archivist.mjs. Offsets from the soles (48, 86) in logical pixels.
// Rows 0–3 are down, left, right, up. Columns are rest, 12 walking poses, blink, half-blink, inhale.
// Rows 4–7 follow the same directions. All 16 poses form a single breathing cycle.
export const lanternOffsets: readonly (readonly [number, number])[] = [
  [30, -30],
  [27.629, -28.618],
  [26.904, -27.602],
  [26.907, -28.082],
  [27.735, -29.771],
  [29.039, -31.396],
  [30.248, -31.824],
  [30.938, -31.051],
  [31.051, -30.122],
  [30.782, -30.017],
  [30.299, -30.64],
  [29.606, -30.962],
  [28.665, -30.166],
  [30, -30],
  [30, -30],
  [30, -30.75],
  [-30, -30],
  [-27.168, -29.421],
  [-26.337, -28.459],
  [-26.387, -28.761],
  [-27.4, -30.081],
  [-28.98, -31.252],
  [-30.48, -31.278],
  [-31.399, -30.26],
  [-31.618, -29.299],
  [-31.302, -29.382],
  [-30.634, -30.363],
  [-29.666, -31.115],
  [-28.433, -30.712],
  [-30, -30],
  [-30, -30],
  [-30, -30.75],
  [30, -30],
  [27.168, -29.421],
  [26.337, -28.459],
  [26.387, -28.761],
  [27.4, -30.081],
  [28.98, -31.252],
  [30.48, -31.278],
  [31.399, -30.26],
  [31.618, -29.299],
  [31.302, -29.382],
  [30.634, -30.363],
  [29.666, -31.115],
  [28.433, -30.712],
  [30, -30],
  [30, -30],
  [30, -30.75],
  [-30, -30],
  [-27.629, -28.618],
  [-26.904, -27.602],
  [-26.907, -28.082],
  [-27.735, -29.771],
  [-29.039, -31.396],
  [-30.248, -31.824],
  [-30.938, -31.051],
  [-31.051, -30.122],
  [-30.782, -30.017],
  [-30.299, -30.64],
  [-29.606, -30.962],
  [-28.665, -30.166],
  [-30, -30],
  [-30, -30],
  [-30, -30.75],
  [29.004, -29.786],
  [29.402, -30.08],
  [29.887, -30.396],
  [30.445, -30.691],
  [31.017, -30.915],
  [31.495, -31.011],
  [31.749, -30.932],
  [31.683, -30.668],
  [31.279, -30.27],
  [30.619, -29.841],
  [29.859, -29.487],
  [29.176, -29.271],
  [28.701, -29.197],
  [28.485, -29.233],
  [28.504, -29.352],
  [28.695, -29.539],
  [-29.004, -29.786],
  [-29.402, -30.08],
  [-29.887, -30.396],
  [-30.445, -30.691],
  [-31.017, -30.915],
  [-31.495, -31.011],
  [-31.749, -30.932],
  [-31.683, -30.668],
  [-31.279, -30.27],
  [-30.619, -29.841],
  [-29.859, -29.487],
  [-29.176, -29.271],
  [-28.701, -29.197],
  [-28.485, -29.233],
  [-28.504, -29.352],
  [-28.695, -29.539],
  [29.004, -29.786],
  [29.402, -30.08],
  [29.887, -30.396],
  [30.445, -30.691],
  [31.017, -30.915],
  [31.495, -31.011],
  [31.749, -30.932],
  [31.683, -30.668],
  [31.279, -30.27],
  [30.619, -29.841],
  [29.859, -29.487],
  [29.176, -29.271],
  [28.701, -29.197],
  [28.485, -29.233],
  [28.504, -29.352],
  [28.695, -29.539],
  [-29.004, -29.786],
  [-29.402, -30.08],
  [-29.887, -30.396],
  [-30.445, -30.691],
  [-31.017, -30.915],
  [-31.495, -31.011],
  [-31.749, -30.932],
  [-31.683, -30.668],
  [-31.279, -30.27],
  [-30.619, -29.841],
  [-29.859, -29.487],
  [-29.176, -29.271],
  [-28.701, -29.197],
  [-28.485, -29.233],
  [-28.504, -29.352],
  [-28.695, -29.539],
];
