import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PLAYER_MOVE_DURATION, PLAYER_MOVE_DURATION_SLOW, TILE_SIZE } from '@/config/gameConfig';
import { TILE } from '@/data/tilesets';
import { useGameStore } from '@/store/gameStore';
import type { IControllablePlayer } from '@/types/game';
import { EventBridge } from '../../EventBridge';
import { handleKeyboardInput } from '../../input/gameInput';
import { GridMovement } from '../GridMovement';
import { InteractionSystem } from '../Interaction';

let movement: GridMovement;
let player: IControllablePlayer;
let scene: Phaser.Scene;
const actions = useGameStore.getState().actions;
const moved = vi.fn();
const bumped = vi.fn();
const facing = vi.fn();
const tween = vi.fn();
const solids = new Set<string>();
const press = (code: string) => handleKeyboardInput({ code, preventDefault() {} } as KeyboardEvent);
const release = (code: string) => window.dispatchEvent(Object.assign(new Event('keyup'), { code }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.stubGlobal('window', new EventTarget());
  actions.acceptLaunchGate();
  actions.beamToSurface('test');
  actions.setMotionPreference('reduce');
  solids.clear();
  let position = { x: 4, y: 4 };
  player = {
    getGridPosition: () => position,
    setGridPosition: (x: number, y: number) => { position = { x, y }; },
    setDirection: facing,
    getSprite: () => ({}),
  } as unknown as IControllablePlayer;
  scene = { events: { once: vi.fn() }, tweens: { add: tween } } as unknown as Phaser.Scene;
  movement = new GridMovement();
  movement.attach(scene, player, {
    mapWidth: 9, mapHeight: 9,
    getBlockedTiles: () => solids,
    getSurfaceAt: (_, y) => y === 5 ? 'water' : 'stone',
  });
  EventBridge.on('player-moved', moved);
  EventBridge.on('movement-blocked', bumped);
});

afterEach(() => {
  EventBridge.off('player-moved', moved);
  EventBridge.off('movement-blocked', bumped);
  movement.detach();
  actions.resetGame();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('finishes the celebration before taking the latest tap, without replaying an interaction', () => {
  const interaction = new InteractionSystem(() => true);
  const triggered = vi.fn();
  const prompt = vi.fn();
  const unsubscribe = EventBridge.subscribe('interaction-triggered', triggered);
  const clearPrompt = EventBridge.subscribe('interaction-available', prompt);
  interaction.attach(scene, player);
  try {
    interaction.register({ id: 'vault', type: 'vault', gridX: 4, gridY: 5, interactionRange: 'adjacent' });
    interaction.register({ id: 'pad', type: 'transporter', gridX: 5, gridY: 3 });
    interaction.update();
    Object.assign(player, { celebrating: true });
    press('KeyE'); // Even in the frame before the old prompt clears.
    interaction.update();
    expect(prompt).toHaveBeenLastCalledWith({ type: '', label: undefined });
    press('KeyA');
    release('KeyA');
    press('KeyW');
    press('KeyD');
    release('KeyD');
    release('KeyW');
    press('KeyE');
    press('Space');
    movement.update();
    expect(moved).not.toHaveBeenCalled();
    expect(facing).not.toHaveBeenCalled();
    Object.assign(player, { celebrating: false });
    movement.update();
    vi.advanceTimersByTime(500);
    movement.update();
    expect(moved).toHaveBeenCalledExactlyOnceWith({ x: 5, y: 3, surface: 'stone' });
    expect(triggered).not.toHaveBeenCalled();
    press('KeyE');
    expect(triggered).toHaveBeenCalledExactlyOnceWith({ type: 'transporter', id: 'pad' });
  } finally {
    interaction.detach();
    unsubscribe();
    clearPrompt();
  }
});

it('resumes a held direction when a second axis was released during a victory', () => {
  actions.setMotionPreference('full');
  Object.assign(player, { celebrating: true });
  press('KeyW');
  press('KeyD');
  release('KeyD');
  movement.update();
  expect(tween).not.toHaveBeenCalled();
  Object.assign(player, { celebrating: false });
  movement.update();
  tween.mock.calls[0][0].onComplete();
  movement.update();
  release('KeyW');
  tween.mock.calls[1][0].onComplete();
  movement.update();
  expect(tween).toHaveBeenCalledTimes(2);
  expect(moved.mock.calls.map(([event]) => [event.x, event.y])).toEqual([[4, 3], [4, 2]]);
});

it.each(['map', 'pointer'])('holds a %s route until the celebration ends', source => {
  Object.assign(player, { celebrating: true });
  const point = { x: 3, y: 4 };
  if (source === 'map') {
    actions.collectMap();
    const walls = Array.from({ length: 9 }, () => Array(9).fill(TILE.EMPTY));
    actions.setMapLayoutData([], walls, player.getGridPosition());
    actions.openMap();
    actions.closeMap();
    EventBridge.emit('walk-to', { point, label: 'desk' });
  } else movement.walkInSight([point], 'desk');
  movement.update();
  expect(movement.guiding).toBe(true);
  expect(moved).not.toHaveBeenCalled();
  Object.assign(player, { celebrating: false });
  movement.update();
  expect(moved).toHaveBeenCalledExactlyOnceWith({ ...point, surface: 'stone' });
});

it.each(['escape', 'blur', 'settings'])('clears a victory buffer on %s', event => {
  Object.assign(player, { celebrating: true });
  press('KeyW');
  if (event === 'escape') handleKeyboardInput({ key: 'Escape', code: 'Escape' } as KeyboardEvent);
  if (event === 'blur') window.dispatchEvent(new Event('blur'));
  if (event === 'settings') {
    actions.openSettings();
    actions.closeUtility();
  }
  Object.assign(player, { celebrating: false });
  movement.update();
  release('KeyW');
  expect(moved).not.toHaveBeenCalled();
});

it.each([
  ['KeyW', 'KeyD', 5, 3],
  ['ArrowLeft', 'ArrowUp', 3, 3],
  ['KeyS', 'ArrowLeft', 3, 5],
  ['ArrowRight', 'KeyS', 5, 5],
] as const)('lands a quick %s + %s tap exactly once', (first, second, x, y) => {
  press(first);
  press(second);
  release(first);
  release(second);
  movement.update();
  vi.advanceTimersByTime(500);
  movement.update();
  expect(moved).toHaveBeenCalledExactlyOnceWith({ x, y, surface: y === 5 ? 'water' : 'stone' });
  expect(facing).toHaveBeenCalledWith(x === 3 ? 'left' : 'right');
});

it('adds D mid-stride to held W, then continues north on release with one tween per landing', () => {
  actions.setMotionPreference('full');
  press('KeyW');
  movement.update();
  press('KeyD');
  movement.update();
  expect(tween).toHaveBeenCalledTimes(1);
  tween.mock.calls[0][0].onComplete();
  movement.update();
  expect(tween.mock.calls[1][0]).toMatchObject({
    x: 5.5 * TILE_SIZE, y: 2.5 * TILE_SIZE, duration: PLAYER_MOVE_DURATION * Math.SQRT2,
  });
  release('KeyD');
  tween.mock.calls[1][0].onComplete();
  movement.update();
  release('KeyW');
  tween.mock.calls[2][0].onComplete();
  movement.update();
  expect(tween).toHaveBeenCalledTimes(3);
  expect(moved.mock.calls.map(([event]) => [event.x, event.y])).toEqual([[4, 3], [5, 2], [5, 1]]);
});

it.each(['reduce', 'full'] as const)('handles W+D then E in order before the next frame (%s)', (motion) => {
  actions.setMotionPreference(motion);
  const interaction = new InteractionSystem(() => true);
  const triggered = vi.fn();
  const unsubscribe = EventBridge.subscribe('interaction-triggered', triggered);
  interaction.attach(scene, player);
  try {
    interaction.register({ id: 'pad', type: 'transporter', gridX: 4, gridY: 4 });
    interaction.register({ id: 'book', type: 'book', gridX: 5, gridY: 3 });
    interaction.update();
    press('KeyW');
    press('KeyD');
    press('KeyE');
    if (motion === 'full') {
      expect(triggered).not.toHaveBeenCalled();
      tween.mock.calls[0][0].onComplete();
      press('KeyE');
    }
    expect(triggered).toHaveBeenCalledExactlyOnceWith({ type: 'book', id: 'book' });
    vi.advanceTimersByTime(500);
    movement.update();
    expect(moved).toHaveBeenCalledExactlyOnceWith({ x: 5, y: 3, surface: 'stone' });
  } finally {
    interaction.detach();
    unsubscribe();
  }
});

it.each([
  ['settings', 'KeyO', actions.closeUtility],
  ['how to play', 'Slash', actions.closeUtility],
  ['missing map dialogue', 'KeyM', actions.closeDialogue],
  ['map', 'KeyM', actions.closeMap],
] as const)('discards held and queued keys when the %s opens mid-step', (overlay, code, close) => {
  actions.setMotionPreference('full');
  if (overlay === 'map') actions.collectMap();
  press('KeyW');
  movement.update();
  press('KeyD');
  press(code);
  expect(press('KeyA')).toBe(false);
  release('KeyD');
  tween.mock.calls[0][0].onComplete();
  close();
  movement.update();
  expect(tween).toHaveBeenCalledTimes(1);
  press('KeyD');
  movement.update();
  tween.mock.calls[1][0].onComplete();
  expect(moved).toHaveBeenLastCalledWith({ x: 5, y: 3, surface: 'stone' });
});

it('honors slower diagonal water cadence and independent arrow aliases in reduced motion', () => {
  press('KeyS');
  press('ArrowDown');
  press('KeyD');
  movement.update();
  release('KeyS');
  vi.advanceTimersByTime(Math.floor(PLAYER_MOVE_DURATION_SLOW * Math.SQRT2));
  movement.update();
  expect(moved).toHaveBeenCalledExactlyOnceWith({ x: 5, y: 5, surface: 'water' });
  vi.advanceTimersByTime(1);
  movement.update();
  expect(moved).toHaveBeenLastCalledWith({ x: 6, y: 6, surface: 'stone' });
  expect(tween).not.toHaveBeenCalled();
});

it('keeps two quick taps distinct and avoids a phantom step from a duplicate binding', () => {
  press('KeyW');
  release('KeyW');
  press('KeyD');
  movement.update();
  press('ArrowRight');
  release('KeyD');
  release('ArrowRight');
  vi.advanceTimersByTime(500);
  movement.update();
  expect(moved.mock.calls.map(([event]) => [event.x, event.y])).toEqual([[4, 3], [5, 3]]);
});

it('takes over a guided route with W, bends one step for a D tap, then keeps going north', () => {
  movement.walkInSight([{ x: 3, y: 4 }], 'desk');
  press('KeyW');
  expect(movement.guiding).toBe(false);
  movement.update();
  press('KeyD');
  release('KeyD');
  expect(moved).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(PLAYER_MOVE_DURATION);
  movement.update();
  vi.advanceTimersByTime(Math.ceil(PLAYER_MOVE_DURATION * Math.SQRT2));
  movement.update();
  expect(moved.mock.calls.map(([event]) => [event.x, event.y])).toEqual([[4, 3], [5, 2], [5, 1]]);
});

it('bumps once at a solid corner and resumes the open direction when the other key lifts', () => {
  solids.add('5,4');
  press('KeyW');
  press('KeyD');
  movement.update();
  movement.update();
  expect(bumped).toHaveBeenCalledExactlyOnceWith({ reason: 'entity' });
  expect(moved).not.toHaveBeenCalled();
  release('KeyD');
  movement.update();
  expect(moved).toHaveBeenCalledExactlyOnceWith({ x: 4, y: 3, surface: 'stone' });
});

it('cancels opposing keys by axis and discards held and buffered steps on blur or menus', () => {
  press('KeyW');
  press('KeyS');
  movement.update();
  expect(moved).not.toHaveBeenCalled();
  press('KeyD');
  movement.update();
  expect(moved).toHaveBeenCalledExactlyOnceWith({ x: 5, y: 4, surface: 'stone' });
  release('KeyS');
  window.dispatchEvent(new Event('blur'));
  vi.advanceTimersByTime(500);
  movement.update();
  press('KeyW');
  press('KeyA');
  actions.openSettings();
  actions.closeUtility();
  movement.update();
  expect(moved).toHaveBeenCalledTimes(1);
});
