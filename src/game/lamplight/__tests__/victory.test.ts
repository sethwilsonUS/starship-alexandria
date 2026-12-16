import { describe, expect, it, vi } from 'vitest';
import { Player } from '../../entities/Player';
import { closeUpZoom, PET_DURATION_MS, victoryFrame, type Victory } from '../cast';

vi.mock('../bearer', () => ({
  Bearer: class {
    pose = vi.fn();
  },
}));

function archivist() {
  const actor = { add: vi.fn(), addAt: vi.fn(), getIndex: () => 2, setDepth: vi.fn().mockReturnThis(), x: 0, y: 0 };
  const scene = {
    add: { container: () => actor, ellipse: () => ({ setStrokeStyle: vi.fn() }) },
  } as unknown as Phaser.Scene;
  return new Player(scene, 0, 0);
}

const world = { gamePhase: 'exploring', activeUtility: null } as const;
const reader = { ...world, gamePhase: 'reading' } as const;
const dialogue = { ...world, gamePhase: 'dialogue' } as const;

describe('the archivist’s victories', () => {
  it('matches the final page camera move when petting Haven, with time for both strokes', () => {
    for (const t of [0, 150, 420, 610, 665]) {
      expect(closeUpZoom('pet', t)).toBe(closeUpZoom('complete', t));
      expect(closeUpZoom('pet', PET_DURATION_MS - t)).toBe(closeUpZoom('complete', 1830 - t));
    }
    expect(closeUpZoom('pet', 2100)).toBeCloseTo(1.84);
    expect(closeUpZoom('pet', PET_DURATION_MS)).toBe(1);
  });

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

  it('finishes the latch before the reward, even if the reader opens during the lift', () => {
    const player = archivist();
    player.celebrate('vault', { x: 1, y: 0 });
    player.update(16, false, dialogue);
    expect(player.bearer.pose).toHaveBeenLastCalledWith('right', 16, null, false, 176);
    player.celebrate('complete');
    player.update(60_000, false, reader);
    expect(player.bearer.pose).toHaveBeenLastCalledWith('right', 60_000, null, false, 176);
    for (let i = 0; i < 12; i++) expect(player.update(100, false, world)).toBeNull();
    expect(player.celebrating).toBe(true);
    expect(player.update(16, false, world)).toBe(0);
    expect(player.bearer.pose).toHaveBeenLastCalledWith('right', 16, null, false, 208);
  });

  it('keeps the lamp aloft until the vault dialogue clears at high zoom', () => {
    const player = archivist();
    player.celebrate('vault', { x: 0, y: -1 });
    for (let i = 0; i < 45; i++) player.update(100, false, dialogue);
    player.update(100, false, world);
    expect(player.bearer.pose).toHaveBeenLastCalledWith('up', 100, null, false, 191);
    // Opening status during the return must not rewind the gesture.
    for (let i = 0; i < 4; i++) player.update(100, false, dialogue);
    for (let i = 0; i < 7; i++) player.update(100, false, world);
    expect(player.celebrating).toBe(false);
    expect(player.bearer.pose).toHaveBeenLastCalledWith('up', 100, null, false, null);
  });

  it('holds the pose and camera through an overlay and skips no gesture on a long frame', () => {
    const player = archivist();
    player.celebrate('complete');
    expect(player.update(60_000, false, reader)).toBeNull();
    expect(player.update(60_000, false, world)).toBe(0);
    const settings = { ...world, activeUtility: 'settings' } as const;
    const paused = player.update(20, false, settings);
    expect(paused).toBeGreaterThan(0);
    expect(paused).toBeLessThan(250);
    expect(player.update(60_000, false, settings)).toBe(paused);
    expect(player.update(20, false, world)).toBe(paused);
  });

  it('returns the vault prompt on a slow display even if Phaser smooths every frame to 16 ms', () => {
    const player = archivist();
    player.celebrate('vault');
    for (let i = 0; i < 6; i++) player.update(16, true, dialogue, 400);
    expect(player.celebrating).toBe(true);
    player.update(16, true, world, 40_000);
    expect(player.celebrating).toBe(true);
    player.update(16, true, world, 400);
    // A skipped gesture would have left the queue on this frame.
    expect(player.celebrating).toBe(true);
    player.update(16, true, world, 400);
    player.update(16, true, world, 400);
    expect(player.celebrating).toBe(false);
  });

  it('shows the peak of every animated victory even with half-second frame intervals', () => {
    for (const kind of ['vault', 'fragment', 'complete'] as const) {
      const player = archivist();
      player.celebrate(kind);
      for (let i = 0; i < 8; i++) player.update(16, false, world, 500);
      expect(player.bearer.pose).toHaveBeenCalledWith('down', 16, null, false, victoryFrame(kind, 'down', 700, false));
      expect(player.celebrating).toBe(false);
    }
  });

  it.each(['vault', 'fragment', 'complete'] as Victory[])('locks every frame of %s, including reduced motion', kind => {
    for (const reduced of [false, true]) {
      const player = archivist();
      player.celebrate(kind);
      const zooms = [];
      for (let ms = 0; ms <= 2000; ms += 10) {
        const elapsed = player.update(10, reduced, world);
        expect(player.celebrating).toBe(victoryFrame(kind, 'down', ms, reduced) !== null);
        zooms.push(elapsed === null ? 1 : closeUpZoom('complete', elapsed));
      }
      expect(zooms[0]).toBe(1);
      expect(zooms.at(-1)).toBe(1);
      if (!reduced && kind === 'complete') {
        expect(zooms[75]).toBeCloseTo(1.84);
        expect(zooms[120]).toBe(zooms[75]);
        expect(zooms[30]).toBeGreaterThan(1);
        expect(zooms[30]).toBeLessThan(zooms[75]);
        expect(zooms[160]).toBeLessThan(zooms[120]);
        expect(zooms[160]).toBeGreaterThan(1);
      } else expect(new Set(zooms)).toEqual(new Set([1]));
    }
  });
});
