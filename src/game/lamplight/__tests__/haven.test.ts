import { expect, it, vi } from 'vitest';
import { TILE_SIZE } from '@/config/gameConfig';
import { generateExpedition } from '../../expeditions';
import { coord } from '../../player/routes';
import { createHaven } from '../haven';

vi.mock('../havenPurr', () => ({ createHavenPurr: () => ({ update() {}, destroy() {} }) }));

function sprite() {
  return {
    depth: 0,
    visible: true,
    setDepth(depth: number) { this.depth = depth; return this; },
    setVisible(visible: boolean) { this.visible = visible; return this; },
    setDisplaySize() { return this; },
    setOrigin() { return this; },
    setPosition() { return this; },
    setScale() { return this; },
    setAlpha() { return this; },
    setFrame() { return this; },
    setFlipX() { return this; },
    destroy() {},
  };
}

it('draws Haven above his own raised perch, below pickups elsewhere and only in sight', () => {
  const world = generateExpedition({ seed: 'returns', themeId: 'library', collectedFragmentIds: [] });
  const { position } = world.entities.find((e) => e.kind === 'prop' && e.propId === 'returnCart')!;
  const cart = { x: (position.x + 0.5) * TILE_SIZE, y: (position.y + 0.5) * TILE_SIZE, depth: 0 };
  const other = { ...cart, x: cart.x + TILE_SIZE, depth: 10.25 };
  const cat = sprite(), shadow = sprite();
  const scene = {
    textures: { exists: () => true },
    add: { ellipse: () => shadow, sprite: () => cat },
  } as unknown as Phaser.Scene;
  const haven = createHaven(scene, world, [other, cart])!;
  const sight = new Set([coord(position)]);
  haven.setSight(sight);
  for (let i = 0; i < 90 && !haven.restingOn; i++) haven.update(100, world.spawn, false, true);
  expect(haven.restingOn).toBe('returnCart');
  expect(cat.depth).toBeLessThan(3.5);

  cart.depth = 10.25;
  haven.update(100, world.spawn, true, true);
  expect(haven.restingOn).toBe('returnCart');
  expect(shadow.depth).toBeGreaterThan(cart.depth);
  expect(cat.depth).toBeGreaterThan(shadow.depth);
  haven.setSight(new Set());
  haven.update(0, world.spawn, false, true);
  expect([cat.visible, shadow.visible]).toEqual([false, false]);

  cart.depth = 0;
  haven.setSight(sight);
  haven.update(0, world.spawn, false, true);
  expect([cat.visible, shadow.visible]).toEqual([true, true]);
  expect([cat.depth, shadow.depth]).toEqual([3.2, 3.1]);
  haven.destroy();
});
