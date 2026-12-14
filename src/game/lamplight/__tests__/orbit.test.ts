import type { GameObjects, Scene } from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { createOrbit, preloadOrbit } from '../orbit.mjs';

function image() {
  return {
    setDepth: vi.fn().mockReturnThis(),
    setScale: vi.fn().mockReturnThis(),
    setBlendMode: vi.fn().mockReturnThis(),
    setPosition: vi.fn().mockReturnThis(),
    setFrame: vi.fn().mockReturnThis(),
    setAlpha: vi.fn().mockReturnThis(),
    setVisible: vi.fn().mockReturnThis(),
    setRotation: vi.fn().mockReturnThis(),
  };
}

function windowView(phase: 'day' | 'night') {
  const add = { image: vi.fn(image) };
  const keep = vi.fn((object: GameObjects.Image) => object);
  const paint = createOrbit({ add } as unknown as Scene, phase, keep);
  const images = add.image.mock.results.map(({ value }) => value);
  expect(keep.mock.calls.map(([object]) => object)).toEqual(images);
  return { paint, images, add };
}

describe('Earth through the Archive windows', () => {
  it('reuses the two sprite sheets and the telescope across deck visits', () => {
    const load = { image: vi.fn(), spritesheet: vi.fn() };
    const textures = { exists: vi.fn().mockReturnValue(false) };
    const scene = { load, textures } as unknown as Scene;
    preloadOrbit(scene);
    textures.exists.mockReturnValue(true);
    preloadOrbit(scene);
    expect(load.image).toHaveBeenCalledTimes(1);
    expect(load.spritesheet).toHaveBeenCalledTimes(2);
  });

  it.each([
    { offset: 0, period: 37, count: 16 },
    { offset: 2, period: 29, count: 24 },
  ])('crossfades the final frame to the first at $period seconds', ({ offset, period, count }) => {
    const { paint, images } = windowView('night');
    const a = images[offset];
    const b = images[offset + 1];
    paint(period * (1 - 0.5 / count), 10, 3, true);
    expect(a.setFrame).toHaveBeenLastCalledWith(count - 1);
    expect(b.setFrame).toHaveBeenLastCalledWith(0);
    const halfway = a.setAlpha.mock.lastCall![0];
    expect(b.setAlpha.mock.lastCall![0]).toBeCloseTo(halfway);
    paint(period, 10, 3, true);
    expect(a.setFrame).toHaveBeenLastCalledWith(0);
    expect(a.setAlpha.mock.lastCall![0]).toBeCloseTo(2 * halfway);
    expect(b.setAlpha).toHaveBeenLastCalledWith(0);
  });

  it('keeps the clouds on the sphere and hides the crossing under reduced motion', () => {
    const { paint, images, add } = windowView('day');
    const [first, second, telescope] = images;
    paint(12, -53, 10, true);
    expect(telescope.setVisible).toHaveBeenLastCalledWith(true);
    paint(12, -53, 10, false);
    expect(first.setPosition).toHaveBeenLastCalledWith(667, 232);
    expect(second.setPosition).toHaveBeenLastCalledWith(667, 232);
    expect(telescope.setVisible).toHaveBeenLastCalledWith(false);
    expect(add.image).toHaveBeenCalledTimes(3);
  });
});
