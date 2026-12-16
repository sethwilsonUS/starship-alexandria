import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TILE_SIZE } from '@/config/gameConfig';
import { useGameStore } from '@/store/gameStore';
import * as speech from '@/utils/speech';
import { AUDIO_ASSETS } from '../../assets/assetManifest';
import { generateExpedition } from '../../expeditions';
import { coord } from '../../player/routes';
import { createHaven, preloadHaven } from '../haven';
import * as light from '../characterLight';
import { petGesture } from '../petting';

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

describe('Haven’s meow', () => {
  beforeEach(() => {
    const { settings, session } = useGameStore.getState();
    useGameStore.setState({
      settings: { ...settings, sfxEnabled: true, ambienceEnabled: false, masterVolume: 0.5 },
      session: { ...session, audioUnlocked: true },
    });
    return () => {
      vi.restoreAllMocks();
      useGameStore.setState({ settings, session });
    };
  });

  it('loads a local audio pair only at the library and reuses the cached clip', () => {
    const audio = vi.fn();
    const exists = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
    const scene = {
      textures: { exists: () => true }, cache: { audio: { exists } }, load: { audio },
    } as unknown as Phaser.Scene;
    preloadHaven(scene);
    preloadHaven(scene);
    expect(audio).toHaveBeenCalledOnce();
    const [key, [ogg, mp3]] = audio.mock.calls[0];
    expect(AUDIO_ASSETS.some((asset) => asset.key === key)).toBe(false);
    expect(exists).toHaveBeenCalledWith(key);
    expect(readFileSync('public' + ogg).subarray(0, 4).toString()).toBe('OggS');
    expect(readFileSync('public' + mp3).subarray(0, 3).toString()).toBe('ID3');
  });

  function visit(reduced = false) {
    const world = generateExpedition({ seed: 'theme-library', themeId: 'library', collectedFragmentIds: [] });
    const play = vi.fn(), exists = vi.fn(() => true);
    const scene = {
      textures: { exists: () => true }, add: { ellipse: sprite, sprite },
      cache: { audio: { exists } }, sound: { play },
    } as unknown as Phaser.Scene;
    const haven = createHaven(scene, world, [])!;
    const player = { x: world.spawn.x + 2, y: world.spawn.y };
    haven.setSight(new Set([coord({ x: player.x + 1, y: player.y })]));
    const advance = (frames: number) => {
      for (let i = 0; i < frames; i++) haven.update(100, player, reduced, true);
    };
    return { haven, player, play, exists, advance };
  }

  it.each([false, true])('answers once during the second stroke with reduced motion %s', (reduced) => {
    const { haven, player, play, advance } = visit(reduced);
    const busy = vi.spyOn(speech, 'isNarrationBusy').mockReturnValue(true);
    expect(haven.pet({ x: 0, y: 0 })).toBe(false);
    advance(18);
    expect(haven.pet(player)).toBe(true);
    expect(haven.pet(player)).toBe(false);
    advance(15);
    expect(play).not.toHaveBeenCalled();
    advance(1);
    expect(play).toHaveBeenCalledWith('lamplight-haven-meow', { volume: 0.15 });
    advance(12);
    busy.mockReturnValue(false);
    expect(haven.pet(player)).toBe(true);
    advance(28);
    expect(play).toHaveBeenCalledTimes(2);
    expect(play).toHaveBeenLastCalledWith('lamplight-haven-meow', { volume: 0.22 });
    haven.destroy();
  });

  it('skips a cancelled gesture, missing clip or muted cue and tolerates a lost device', () => {
    const { haven, player, play, exists, advance } = visit();
    expect(haven.pet(player)).toBe(true);
    advance(10);
    haven.setSight(new Set());
    advance(18);
    haven.setSight(new Set([coord({ x: player.x + 1, y: player.y })]));
    exists.mockReturnValueOnce(false);
    expect(haven.pet(player)).toBe(true);
    advance(28);
    expect(haven.pet(player)).toBe(true);
    const { settings } = useGameStore.getState();
    useGameStore.setState({ settings: { ...settings, sfxEnabled: false } });
    advance(28);
    expect(play).not.toHaveBeenCalled();
    useGameStore.setState({ settings });
    play.mockImplementationOnce(() => { throw new Error('Audio unavailable'); });
    expect(haven.pet(player)).toBe(true);
    advance(28);
    expect(play).toHaveBeenCalledOnce();
    haven.destroy();
  });
});

it('keeps Haven and his Canvas light over his own perch and only in sight', ({ onTestFinished }) => {
  const world = generateExpedition({ seed: 'returns', themeId: 'library', collectedFragmentIds: [] });
  const { position } = world.entities.find((e) => e.kind === 'prop' && e.propId === 'returnCart')!;
  const cart = { x: (position.x + 0.5) * TILE_SIZE, y: (position.y + 0.5) * TILE_SIZE, depth: 0 };
  class Sheet {}
  vi.stubGlobal('HTMLImageElement', Sheet);
  const paint = vi.spyOn(light, 'paintLight').mockImplementation(() => {});
  onTestFinished(() => {
    paint.mockRestore();
    vi.unstubAllGlobals();
  });
  const cat = { ...sprite(), texture: { getSourceImage: () => new Sheet() } };
  const wash = { ...sprite(), once() {} };
  const shadow = sprite();
  const other = { ...cart, x: cart.x + TILE_SIZE, depth: 10.25 };
  const scene = {
    game: { renderer: {} },
    textures: { exists: () => true, createCanvas: () => ({ getContext() {} }) },
    add: { ellipse: () => shadow, sprite: () => cat, image: () => wash },
  } as unknown as Phaser.Scene;
  const player = { x: position.x - 1, y: position.y };
  const gesture = petGesture(
    { x: cart.x - TILE_SIZE, y: cart.y }, player, position, 38, 1, 0.38 * TILE_SIZE, 1.26 * TILE_SIZE,
  );
  const actor = { petHaven: () => true, petPose: null as ReturnType<typeof gesture> | null };
  const haven = createHaven(scene, world, [other, cart], actor, [])!;
  haven.update(0, world.spawn, true, true);
  expect(wash.visible).toBe(false);
  expect(wash.depth).toBeGreaterThan(cat.depth);
  const sight = new Set([coord(position)]);
  haven.setSight(sight);
  for (let i = 0; i < 90 && !haven.restingOn; i++) haven.update(100, world.spawn, false, true);
  expect(haven.restingOn).toBe('returnCart');
  expect(cat.depth).toBeLessThan(3.5);
  expect(wash.visible).toBe(true);
  expect(wash.depth).toBeGreaterThan(cat.depth);
  expect(wash.depth).toBeLessThan(3.5);

  cart.depth = 10.25;
  haven.update(100, world.spawn, true, true);
  expect(haven.restingOn).toBe('returnCart');
  expect(shadow.depth).toBeGreaterThan(cart.depth);
  expect(cat.depth).toBeGreaterThan(shadow.depth);
  expect(wash.depth).toBeGreaterThan(cat.depth);
  haven.setSight(new Set());
  haven.update(0, world.spawn, false, true);
  expect([cat.visible, shadow.visible]).toEqual([false, false]);

  cart.depth = 0;
  haven.setSight(sight);
  haven.update(0, world.spawn, false, true);
  expect([cat.visible, shadow.visible]).toEqual([true, true]);
  expect([cat.depth, shadow.depth]).toEqual([3.2, 3.1]);

  // The near ear covers the stroking hand, but the shadow belongs
  // to the perch. Cancelling or leaving sight releases both at once.
  expect(haven.pet(player)).toBe(true);
  actor.petPose = gesture(1000, false);
  haven.update(0, player, false, true);
  expect(cat.depth).toBeGreaterThan(10.75);
  expect(wash.depth).toBeGreaterThan(cat.depth);
  expect(shadow.depth).toBe(3.1);
  haven.setSight(new Set());
  haven.update(0, player, false, true);
  expect([cat.visible, shadow.visible, wash.visible]).toEqual([false, false, false]);
  actor.petPose = null;
  haven.setSight(sight);
  haven.update(0, player, false, true);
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
  const frames = [];
  for (let i = 0; i < 70; i++) {
    haven.update(100, player, reduced, true);
    frames.push(cat.frame);
  }
  // Two slow blinks during the invitation. Never freeze with eyes shut.
  expect(frames.filter((frame) => frame === 7)).toHaveLength(reduced ? 0 : 8);
  expect(cat.frame).toBeLessThan(7);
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

it('only allows a diagonal pet if the landing beside Haven is clear', () => {
  const world = generateExpedition({ seed: 'theme-library', themeId: 'library', collectedFragmentIds: [] });
  const feet = { x: world.spawn.x + 3, y: world.spawn.y };
  const player = { x: feet.x - 1, y: feet.y + 1 };
  const cart = world.entities.find((e) => e.kind === 'prop' && e.propId === 'returnCart')!;
  const scene = {
    textures: { exists: () => true },
    add: { ellipse: sprite, sprite },
  } as unknown as Phaser.Scene;
  const parked = cart.position;
  for (const [blocked, otherCorner] of [[false, false], [true, false], [false, true], [true, true]]) {
    world.cells[feet.y][player.x].walkable = !blocked;
    cart.position = otherCorner ? { x: feet.x, y: player.y } : parked;
    const haven = createHaven(scene, world, [])!;
    haven.setSight(new Set([coord(feet)]));
    expect(haven.inReach(player)).toBe(!blocked);
    expect(haven.pet(player)).toBe(!blocked);
    haven.destroy();
  }
});

it.each([-1, 1])('checks both rows when approaching the cart from y offset %d', (dy) => {
  const world = generateExpedition({ seed: 'returns', themeId: 'library', collectedFragmentIds: [] });
  const { position } = world.entities.find((e) => e.kind === 'prop' && e.propId === 'returnCart')!;
  const { x, y } = position;
  const player = { x, y: y + dy };
  const scene = {
    textures: { exists: () => true },
    add: { ellipse: sprite, sprite },
  } as unknown as Phaser.Scene;
  const petHaven = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
  const haven = createHaven(scene, world, [], { petHaven, petPose: null })!;
  haven.setSight(new Set([coord(position)]));
  for (let i = 0; i < 90 && !haven.restingOn; i++) haven.update(100, world.spawn, false, true);
  expect(haven.restingOn).toBe('returnCart');

  // The shelf on our right makes us step left and reach right.
  world.cells[player.y][x + 1].walkable = false;
  // If the player is busy, don't announce a pet or consume the next attempt.
  expect(haven.pet(player)).toBe(false);
  expect(haven.pet(player)).toBe(true);
  expect(petHaven).toHaveBeenLastCalledWith(position, 38, 1);
  haven.update(0, player, false, true);

  // If that would put our boots inside a shelf beside the cart, the
  // landing takes priority over the approach.
  world.cells[y][x - 1].walkable = false;
  expect(haven.pet(player)).toBe(true);
  expect(petHaven).toHaveBeenLastCalledWith(position, 38, -1);
  world.cells[y][x + 1].walkable = false;
  expect(haven.inReach(player)).toBe(false);
  haven.destroy();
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
