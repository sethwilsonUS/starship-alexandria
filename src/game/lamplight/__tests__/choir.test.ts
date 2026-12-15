import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { generateExpedition } from '../../expeditions';
import { choirPosition, createChoir } from '../choir';
import { buildScenery } from '../ruins';
import { STEP } from '../scenery';

const cathedral = (seed: string) =>
  generateExpedition({ themeId: 'cathedral', seed, collectedFragmentIds: [] });

describe('the choir screen', () => {
  it('sits behind a continuous north wall and replaces only the old bays', () => {
    for (const seed of ['alexandria-25', 'choir-b', 'choir-c', 'meridian', 'winter']) {
      const world = cathedral(seed);
      const zone = world.zones.find((z) => z.kind === 'choir')!;
      const { x1, x2, y1 } = zone.bounds;
      const { x, y } = choirPosition(world)!;
      expect(x).toBe(x1 * STEP);
      expect(x + 880).toBe((x2 + 1) * STEP);
      expect(y + 320).toBe(y1 * STEP - 4);
      for (let i = x1; i <= x2; i++) {
        expect(world.cells[y1][i].walkable).toBe(true);
        expect(world.cells[y1 - 1][i].walkable).toBe(false);
      }
      const overlaps = (item: { x: number; y: number }) =>
        item.y <= y1 * STEP && item.x > x && item.x < x + 880;
      expect(buildScenery(world).walls.some(overlaps)).toBe(true);
      expect(buildScenery(world, true).walls.some(overlaps)).toBe(false);
    }
  });

  it('falls back to ordinary masonry if a future map cuts a passage or the art is unavailable', () => {
    const world = cathedral('choir-b');
    const scene = { textures: { exists: () => false } } as unknown as Phaser.Scene;
    expect(createChoir(scene, world, 1)).toBeUndefined();
    const { bounds } = world.zones.find((z) => z.kind === 'choir')!;
    world.cells[bounds.y1 - 1][bounds.x2].walkable = true;
    expect(choirPosition(world)).toBeUndefined();
  });

  it('sounds once at impact with movement off, and stays quiet outside the camera', () => {
    const image = {
      width: 1320, height: 480, destroy: vi.fn(),
      setOrigin: vi.fn().mockReturnThis(), setDisplaySize: vi.fn().mockReturnThis(),
      setDepth: vi.fn().mockReturnThis(), setCrop: vi.fn().mockReturnThis(),
    };
    const rain = {
      setPosition: vi.fn().mockReturnThis(), setScale: vi.fn().mockReturnThis(),
      setDepth: vi.fn().mockReturnThis(), clear: vi.fn(), destroy: vi.fn(),
    };
    const contains = vi.fn().mockReturnValue(true);
    const scene = {
      cameras: { main: { worldView: { top: 0, contains } } },
      add: { graphics: () => rain, image: () => image },
      textures: { exists: () => true },
    } as unknown as Phaser.Scene;
    const choir = createChoir(scene, cathedral('choir-c'), 1)!;
    expect(choir.update(0, true)).toBe(false);
    expect(choir.update(1450, true)).toBe(true);
    expect(choir.update(1450, true)).toBe(false);
    contains.mockReturnValue(false);
    expect(choir.update(12000, true)).toBe(false);
    contains.mockReturnValue(true);
    expect(choir.update(12032, true)).toBe(false);
    expect(choir.update(13500, true)).toBe(true);
    choir.destroy();
    expect(image.destroy).toHaveBeenCalledTimes(2);
    expect(rain.destroy).toHaveBeenCalledOnce();
  });
});
