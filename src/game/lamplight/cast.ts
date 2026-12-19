import type { Scene } from 'phaser';
import type { Direction } from '@/types/game';
import { petDrawing } from './petDrawing.mjs';

const ROOT = '/lamplight/cast/';
export const ARCHIVIST_KEY = 'lamplight-archivist';
export const DECK_ARCHIVIST_KEY = 'lamplight-deck-archivist';
// The crew stay aboard Alexandria and never enter the expedition pool.
export const BOOKBINDER_ID = 'kit';
export const FELIX_ID = 'felix';
// Load their sheets on visits to the corresponding rooms, outside the launch path.
export const ROOM_CREW = ['nessa', 'otis', 'red', 'venn'] as const;
export const SURVIVORS = [
  'martha', 'eli',
  'imani', 'anselm',
  'cora', 'rowan',
  'noor', 'theo',
  'nell', 'tomas',
  'bea', 'lucien',
  'yuna', 'ivo',
  'zahra', 'samir',
  'dot', 'luis',
  'june', 'walter',
  'denise', 'ravi',
  'pearl', 'benji',
] as const;
const IDLE_MS = new Map<string, number>(SURVIVORS.map((id, i) => [id, 125 + ((i * 11) % 34)]));
IDLE_MS.set(BOOKBINDER_ID, 145);
IDLE_MS.set(FELIX_ID, 128);
IDLE_MS.set('nessa', 135);
IDLE_MS.set('otis', 155);
IDLE_MS.set('red', 123);
IDLE_MS.set('venn', 157);
const ROW: Record<Direction, number> = { down: 0, left: 1, right: 2, up: 3 };

export function npcKey(id: string): string {
  return 'lamplight-' + id;
}

export function npcPortrait(id: string, thimbleReturned = false): string {
  return ROOT + (id === BOOKBINDER_ID && thimbleReturned ? 'kit-thimble' : id) + '.png';
}

/** The second set mirrors Kit's idle and welcome frames, including the still poses. */
export function kitFrame(frame: number, thimbleReturned: boolean): number {
  return thimbleReturned ? frame + 42 : frame;
}

export function castSheet(id: string) {
  return {
    key: npcKey(id),
    url: ROOT + id + '-sheet.webp',
    frame: { frameWidth: 192, frameHeight: 192 },
  };
}

/** All 192px squares share a foot pivot at (96, 172). */
export function preloadCast(scene: Scene, survivors: readonly string[] = SURVIVORS): void {
  if (!scene.textures.exists(DECK_ARCHIVIST_KEY)) {
    scene.load.spritesheet(DECK_ARCHIVIST_KEY, ROOT + 'deck-archivist.webp', { frameWidth: 192, frameHeight: 192 });
  }
  for (const id of ['archivist', ...survivors, BOOKBINDER_ID, FELIX_ID]) {
    const { key, url, frame } = castSheet(id);
    if (!scene.textures.exists(key)) scene.load.spritesheet(key, url, frame);
  }
}

/** Timing varies by character so that two characters do not move in lockstep. */
export function npcFrame(id: string, elapsedMs: number, reduced = false): number {
  if (reduced) return 0;
  return Math.floor(Math.max(0, elapsedMs) / (IDLE_MS.get(id) ?? 140)) % 24;
}

// On the book's clock. Give the catch at 1810 ms room to finish before
// the saucer sounds. The crew keep their 24-frame idles after the welcome.
export const SAUCER_MS = 2110;
export function welcomeFrame(id: typeof BOOKBINDER_ID | typeof FELIX_ID, elapsedMs: number, reduced: boolean) {
  if (id === BOOKBINDER_ID) {
    if (reduced) return 41;
    // Read, mark the page, grip the handle (33), lift and hold (41).
    // Reverse the grip in order so the hand never leaves a moving cup.
    if (elapsedMs < 1680) return 24 + Math.min(17, Math.max(0, Math.floor((elapsedMs - 240) / 53)));
    if (elapsedMs < SAUCER_MS) return 41 - Math.floor((elapsedMs - 1680) / ((SAUCER_MS - 1680) / 8));
    if (elapsedMs < SAUCER_MS + 500) return 33 - Math.floor((elapsedMs - SAUCER_MS) / 50);
    return npcFrame(id, elapsedMs - SAUCER_MS - 500);
  }
  // Listen through the scan, let go, exhale (34), then draw the cards.
  if (reduced) return 34;
  if (elapsedMs < 1870) return 24 + Math.max(0, Math.floor((elapsedMs - 1100) / 70));
  if (elapsedMs < 2120) return 34;
  if (elapsedMs < 2610) return 35 + Math.floor((elapsedMs - 2120) / 70);
  return npcFrame(id, elapsedMs - 2610);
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

const VICTORIES = {
  fragment: { firstFrame: 128, beat: 60, hold: 420 },
  vault: { firstFrame: 160, beat: 60, hold: 360 },
  complete: { firstFrame: 192, beat: 75, hold: 930 },
};
export type Victory = keyof typeof VICTORIES;

export function victoryPeakMs(kind: Victory) {
  return 7 * VICTORIES[kind].beat;
}

function victoryDurationMs(kind: Victory) {
  const { beat, hold } = VICTORIES[kind];
  return 12 * beat + hold;
}

export const PET_DURATION_MS = 2800;

/** The same camera move for both gestures. Hold longer for Haven's second stroke. */
export function closeUpZoom(kind: 'complete' | 'pet', elapsedMs: number) {
  const duration = kind === 'pet' ? PET_DURATION_MS : victoryDurationMs(kind);
  const remaining = duration - elapsedMs;
  const t = Math.max(0, Math.min(elapsedMs / 665, remaining / 610, 1));
  return 1 + 0.42 * (1 - Math.cos(Math.PI * t));
}

/** Earth only. Rise through 0–6, settle at 7, then return through 5–1.
 * The overshoot in 6 belongs to the lift. Reduced motion holds just the peak. */
export function victoryFrame(kind: Victory, facing: Direction, elapsedMs: number, reduced: boolean) {
  const { firstFrame, beat, hold } = VICTORIES[kind];
  const base = firstFrame + ROW[facing] * 8;
  const release = victoryPeakMs(kind) + hold;
  if (elapsedMs >= victoryDurationMs(kind)) return null;
  if (reduced) return base + 7;
  if (elapsedMs < release) return base + Math.min(7, Math.floor(elapsedMs / beat));
  return base + 5 - Math.floor((elapsedMs - release) / beat);
}

/** Kneel, stroke twice and stand up. Keep the slow blink for reduced motion. */
export function petFrame(side: -1 | 1, raised: boolean, elapsed: number, reduced: boolean) {
  const approach = Math.max(0, Math.min(1, elapsed / 600, (PET_DURATION_MS - elapsed) / 600));
  const reach = reduced ? 1 : approach * approach * (3 - 2 * approach);
  const index = reduced ? 11 : approach < 1
    ? Math.floor(6 * approach)
    : 6 + Math.floor((elapsed - 600) / 80) % 10;
  const frame = 224 + (raised ? 32 : 0) + (side === -1 ? 16 : 0) + index;
  return { reach, frame, glove: petDrawing(index, raised) };
}

// Baked from scripts/lamplight-cast/archivist.mjs. Offsets from the soles (48, 86) in logical pixels.
// Rows 0–3 are down, left, right, up. Columns are rest, 12 walking poses, blink, half-blink, inhale.
// Rows 4–7 follow the same directions. All 16 poses form a single breathing cycle.
// Rows 8–13 hold three gestures, each with 8 poses per direction in the same order.
// Rows 14–17 share the petting artist's hand and lamp coordinates.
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
  // Fragment
  [30, -29.355],
  [29.29, -28.894],
  [28.933, -30.018],
  [29.061, -31.342],
  [29.683, -32.468],
  [29.857, -32.962],
  [29.262, -33.123],
  [29, -33],
  [-30, -29.355],
  [-29.29, -28.894],
  [-28.933, -30.018],
  [-29.061, -31.342],
  [-29.683, -32.468],
  [-29.857, -32.962],
  [-29.262, -33.123],
  [-29, -33],
  [30, -29.355],
  [29.29, -28.894],
  [28.933, -30.018],
  [29.061, -31.342],
  [29.683, -32.468],
  [29.857, -32.962],
  [29.262, -33.123],
  [29, -33],
  [-30, -29.355],
  [-29.29, -28.894],
  [-28.933, -30.018],
  [-29.061, -31.342],
  [-29.683, -32.468],
  [-29.857, -32.962],
  [-29.262, -33.123],
  [-29, -33],
  // Vault
  [30, -29.476],
  [29.187, -29.817],
  [29.344, -34.075],
  [30.482, -40.228],
  [32.31, -46.414],
  [33.076, -49.639],
  [32.482, -50.805],
  [32, -50],
  [-30, -29.476],
  [-29.187, -29.817],
  [-29.344, -34.075],
  [-30.482, -40.228],
  [-32.31, -46.414],
  [-33.076, -49.639],
  [-32.482, -50.805],
  [-32, -50],
  [30, -29.476],
  [29.187, -29.817],
  [29.344, -34.075],
  [30.482, -40.228],
  [32.31, -46.414],
  [33.076, -49.639],
  [32.482, -50.805],
  [32, -50],
  [-30, -29.476],
  [-29.187, -29.817],
  [-29.344, -34.075],
  [-30.482, -40.228],
  [-32.31, -46.414],
  [-33.076, -49.639],
  [-32.482, -50.805],
  [-32, -50],
  // Final fragment
  [30, -29.194],
  [29.29, -28.784],
  [28.933, -30.994],
  [29.061, -33.886],
  [29.683, -36.568],
  [29.857, -37.862],
  [29.262, -38.323],
  [29, -38],
  [-30, -29.194],
  [-29.37, -28.404],
  [-29.393, -28.809],
  [-30.101, -28.946],
  [-31.323, -28.778],
  [-31.817, -28.552],
  [-31.342, -28.443],
  [-31, -28.5],
  [30, -29.194],
  [29.37, -28.404],
  [29.393, -28.809],
  [30.101, -28.946],
  [31.323, -28.778],
  [31.817, -28.552],
  [31.342, -28.443],
  [31, -28.5],
  [-30, -29.194],
  [-29.29, -28.784],
  [-28.933, -30.994],
  [-29.061, -33.886],
  [-29.683, -36.568],
  [-29.857, -37.862],
  [-29.262, -38.323],
  [-29, -38],
  ...Array.from({ length: 64 }, (_, i) => {
    const { lampX, lampY } = petDrawing(i % 16, i >= 32);
    const sign = i % 32 < 16 ? 1 : -1;
    return [Number((sign * (lampX - 48)).toFixed(3)), Number((lampY - 86).toFixed(3))] as const;
  }),
];
