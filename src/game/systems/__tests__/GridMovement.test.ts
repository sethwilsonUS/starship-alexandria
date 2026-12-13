import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PLAYER_MOVE_DURATION, PLAYER_MOVE_DURATION_SLOW, TILE_SIZE } from '@/config/gameConfig';
import { useGameStore } from '@/store/gameStore';
import type { IControllablePlayer } from '@/types/game';
import { EventBridge } from '../../EventBridge';
import { handleKeyboardInput } from '../../input/gameInput';
import { GridMovement } from '../GridMovement';

const movement = new GridMovement();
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
  const player = {
    getGridPosition: () => position,
    setGridPosition: (x: number, y: number) => { position = { x, y }; },
    setDirection: facing,
    getSprite: () => ({}),
  } as unknown as IControllablePlayer;
  const scene = { events: { once: vi.fn() }, tweens: { add: tween } } as unknown as Phaser.Scene;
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
