// The surface beam gates player input. On slow displays Phaser can replace
// every long frame with an earlier 16 ms sample. Keep the reveal, camera
// and cue on one clock without changing how the rest of the scene ticks.
export const ARRIVAL_MS = 2340;

export function advanceArrival(previous: number, frameMs: number) {
  // Don't skip the materialization if the first frame includes loading or
  // the player returns from a suspended tab.
  const elapsed = Math.min(ARRIVAL_MS, previous + Math.min(200, Math.max(0, frameMs)));
  const phase = Math.min(1, elapsed / 2320);
  return {
    elapsed,
    zoom: 1 + 0.47 * (1 + Math.cos(Math.PI * phase)),
    playCue: previous < 680 && elapsed >= 680,
  };
}
