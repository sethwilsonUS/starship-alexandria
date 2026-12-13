import { describe, expect, it, vi } from 'vitest';
import { Player } from '../../entities/Player';
import { victoryFrame } from '../cast';

vi.mock('../bearer', () => ({
  Bearer: class {
    pose = vi.fn();
  },
}));

function archivist() {
  const actor = { add: vi.fn(), setDepth: vi.fn().mockReturnThis(), x: 0, y: 0 };
  const scene = {
    add: { container: () => actor, ellipse: () => ({ setStrokeStyle: vi.fn() }) },
  } as unknown as Phaser.Scene;
  return new Player(scene, 0, 0);
}

const world = { gamePhase: 'exploring', activeUtility: null } as const;
const reader = { ...world, gamePhase: 'reading' } as const;
const dialogue = { ...world, gamePhase: 'dialogue' } as const;

describe('the archivist’s victories', () => {
  it('anticipates, lifts once, holds and bows back to rest', () => {
    const poses: number[] = [];
    for (let ms = 0; ms < 1140; ms += 60) {
      const pose = victoryFrame('fragment', 'down', ms, false)! - 128;
      if (poses.at(-1) !== pose) poses.push(pose);
    }
    expect(poses).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 5, 4, 3, 2, 1]);
    expect(victoryFrame('fragment', 'down', 1140, false)).toBeNull();
    expect(victoryFrame('complete', 'down', 1140, false)).toBe(199);
    expect(victoryFrame('complete', 'down', 1830, false)).toBeNull();
  });

  it('holds one readable pose per facing and event in reduced motion', () => {
    const peaks = new Set<number>();
    for (const kind of ['fragment', 'vault', 'complete'] as const) {
      for (const facing of ['down', 'left', 'right', 'up'] as const) {
        const peak = victoryFrame(kind, facing, 600, false)!;
        peaks.add(peak);
        for (const time of [0, 150, 350, 750, 1000]) {
          expect(victoryFrame(kind, facing, time, true)).toBe(peak);
        }
        expect(victoryFrame(kind, facing, 2000, true)).toBeNull();
      }
    }
    expect(peaks.size).toBe(12);
  });

  it('answers the vault latch during dialogue, then waits until the recovered page closes', () => {
    const player = archivist();
    player.celebrate('vault', { x: 1, y: 0 });
    player.update(16, false, dialogue);
    expect(player.bearer.pose).toHaveBeenLastCalledWith('right', 16, null, false, 176);
    player.celebrate('complete');
    player.update(60_000, false, reader);
    expect(player.bearer.pose).toHaveBeenLastCalledWith('right', 60_000, null, false, null);
    player.update(600, false, world);
    expect(player.bearer.pose).toHaveBeenLastCalledWith('right', 600, null, false, 208);
    player.update(4000, false, { ...world, activeUtility: 'settings' });
    player.update(1300, false, world);
    expect(player.bearer.pose).toHaveBeenLastCalledWith('right', 1300, null, false, 215);
    player.update(16, false, world);
    expect(player.bearer.pose).toHaveBeenLastCalledWith('right', 16, null, false, null);
  });

  it('keeps the lamp aloft until the vault dialogue clears at high zoom', () => {
    const player = archivist();
    player.celebrate('vault', { x: 0, y: -1 });
    player.update(600, false, dialogue);
    player.update(30_000, false, dialogue);
    player.update(700, false, world);
    expect(player.bearer.pose).toHaveBeenLastCalledWith('up', 700, null, false, 191);
    player.update(16, false, world);
    expect(player.bearer.pose).toHaveBeenLastCalledWith('up', 16, null, false, null);
  });

  it.each([true, false])('immediately gives a step in the same direction priority (reduced=%s)', reduced => {
    const player = archivist();
    player.setDirection('left');
    player.celebrate('fragment');
    player.update(100, reduced, world);
    player.setDirection('left');
    if (!reduced) player.beginStep();
    player.update(16, reduced, world);
    expect(player.bearer.pose).toHaveBeenLastCalledWith('left', 16, reduced ? null : 0, reduced, null);
    player.endStep();
    player.update(16, reduced, world);
    expect(player.bearer.pose).toHaveBeenLastCalledWith('left', 16, null, reduced, null);
  });
});
