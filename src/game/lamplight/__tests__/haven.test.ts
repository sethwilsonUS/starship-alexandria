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
    x: 0,
    setPosition(x: number) { this.x = x; return this; },
    setScale() { return this; },
    setAlpha() { return this; },
    frame: 0,
    setFrame(frame: number) { this.frame = frame; return this; },
    flipped: false,
    setFlipX(flipped: boolean) { this.flipped = flipped; return this; },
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

it.each([false, true])('waits for petting, reacts once and purrs with reduced motion %s', (reduced) => {
  const world = generateExpedition({ seed: 'theme-library', themeId: 'library', collectedFragmentIds: [] });
  const cat = sprite();
  const scene = {
    textures: { exists: () => true },
    add: { ellipse: sprite, sprite: () => cat },
  } as unknown as Phaser.Scene;
  const haven = createHaven(scene, world, [])!;
  const player = { x: world.spawn.x + 2, y: world.spawn.y };
  haven.update(0, player, reduced, true);
  expect(haven.pet(player)).toBe(false);
  haven.setSight(new Set([coord({ ...player, x: player.x + 1 })]));
  for (let i = 0; i < 70; i++) haven.update(100, player, reduced, true);
  expect(haven.pet(world.spawn)).toBe(false);
  expect(haven.pet(player)).toBe(true);
  expect(haven.pet(player)).toBe(false);
  for (let i = 0; i < 15; i++) haven.update(100, player, reduced, true);
  expect(cat.frame).toBe(60);
  for (let i = 0; i < 15; i++) haven.update(100, player, reduced, true);
  expect(haven.pet(player)).toBe(true);
  haven.destroy();
});

it('refuses a pet during a dash or jump even at arm’s length', () => {
  const world = generateExpedition({ seed: 'theme-library', themeId: 'library', collectedFragmentIds: [] });
  const cat = sprite();
  const scene = {
    textures: { exists: () => true },
    add: { ellipse: sprite, sprite: () => cat },
  } as unknown as Phaser.Scene;
  const haven = createHaven(scene, world, [])!;
  haven.setSight(new Set(world.cells.flatMap((row, y) => row.map((_, x) => coord({ x, y })))));
  const cart = world.entities.find((e) => e.kind === 'prop' && e.propId === 'returnCart')!;
  for (let i = 0; i < 33; i++) haven.update(100, world.spawn, false, true);
  expect(cat.frame).toBeGreaterThanOrEqual(8);
  expect(haven.pet({ ...world.spawn, x: world.spawn.x + 3 })).toBe(false);
  for (let i = 0; i < 45 && cat.frame < 32; i++) haven.update(100, world.spawn, false, true);
  expect(cat.frame).toBeGreaterThanOrEqual(32);
  expect(haven.pet(cart.position)).toBe(false);
  haven.destroy();
});

it('allows a diagonal pet around one corner, but never through a wall and a book cart', () => {
  const world = generateExpedition({ seed: 'theme-library', themeId: 'library', collectedFragmentIds: [] });
  const feet = { x: world.spawn.x + 3, y: world.spawn.y };
  const player = { x: feet.x - 1, y: feet.y + 1 };
  world.cells[feet.y][player.x].walkable = false;
  const cart = world.entities.find((e) => e.kind === 'prop' && e.propId === 'returnCart')!;
  const scene = {
    textures: { exists: () => true },
    add: { ellipse: sprite, sprite },
  } as unknown as Phaser.Scene;
  for (const blocked of [false, true]) {
    if (blocked) cart.position = { x: feet.x, y: player.y };
    const haven = createHaven(scene, world, [])!;
    haven.setSight(new Set([coord(feet)]));
    expect(haven.inReach(player)).toBe(!blocked);
    expect(haven.pet(player)).toBe(!blocked);
    haven.destroy();
  }
});

it('checks the new view before the next paint and leans inward when sharing a tile', () => {
  const world = generateExpedition({ seed: 'theme-library', themeId: 'library', collectedFragmentIds: [] });
  const cat = sprite(), shadow = sprite();
  const scene = {
    textures: { exists: () => true },
    add: { ellipse: () => shadow, sprite: () => cat },
  } as unknown as Phaser.Scene;
  const haven = createHaven(scene, world, [])!;
  const feet = { x: world.spawn.x + 3, y: world.spawn.y };
  const sight = new Set([coord(feet)]);
  expect(haven.inReach(feet)).toBe(false);
  haven.setSight(sight);
  expect(haven.inReach(feet)).toBe(true);
  haven.update(30, feet, false, true);
  haven.setSight(new Set());
  expect(haven.pet(feet)).toBe(false);
  haven.setSight(sight);
  expect(haven.pet(feet)).toBe(true);
  haven.update(50, feet, false, true);
  expect(shadow.x).toBe(cat.x);
  expect(cat.flipped).toBe(true);
  haven.destroy();
});

it.each(['clear aisle', 'menu', 'pet'])('only tags on an uninterrupted trail (%s)', (scenario) => {
  const world = generateExpedition({ seed: 'zoomies-33', themeId: 'library', collectedFragmentIds: [] });
  const cat = sprite();
  const scene = {
    textures: { exists: () => true },
    add: { ellipse: sprite, sprite: () => cat },
  } as unknown as Phaser.Scene;
  const haven = createHaven(scene, world, [])!;
  haven.setSight(new Set(world.cells.flatMap((row, y) => row.map((_, x) => coord({ x, y })))));
  for (let i = 0; i < 65; i++) haven.update(100, world.spawn, false, true, true);
  if (scenario === 'pet') {
    const cart = world.entities.find((e) => e.kind === 'prop' && e.propId === 'returnCart')!;
    expect(haven.pet(cart.position)).toBe(true);
  }
  const player = { ...world.spawn };
  for (let i = 0; i < 3; i++) {
    player.y++;
    haven.followStep({ ...player });
  }
  if (scenario === 'menu') haven.update(100, player, false, false);
  let taps = 0;
  let curved = false;
  const center = (player.x + 0.5) * TILE_SIZE;
  for (let i = 0; i < 200; i++) {
    if (haven.update(50, player, false, true, taps === 0)) taps++;
    if (cat.depth > 10) {
      expect(haven.inReach(player)).toBe(false);
      expect(cat.x).toBeLessThan(center - 24);
      curved = true;
    }
  }
  expect(taps).toBe(scenario === 'clear aisle' ? 1 : 0);
  expect(curved).toBe(scenario === 'clear aisle');
  haven.destroy();
});
