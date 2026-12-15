import { beforeEach, expect, it, vi } from 'vitest';
import type { IControllablePlayer } from '@/types/game';
import { playDiscoveryChime, speak } from '@/utils/speech';
import { EventBridge } from '../../EventBridge';
import { InteractionSystem, unlockInteractions } from '../Interaction';

const session = vi.hoisted(() => ({ gamePhase: 'exploring', activeUtility: null as string | null, vaultOpened: false }));
vi.mock('@/store/gameStore', () => ({
  useGameStore: { getState: () => ({ session }) },
}));
vi.mock('@/utils/speech', () => ({ speak: vi.fn(), playDiscoveryChime: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  session.activeUtility = null;
  session.vaultOpened = false;
  session.gamePhase = 'exploring';
});

it('refreshes a safe after opening it in place and waits for dialogue to finish before speaking', () => {
  const scene = { events: { once: vi.fn() } } as unknown as Phaser.Scene;
  const player = { getGridPosition: () => ({ x: 4, y: 5 }), celebrating: false };
  const interaction = new InteractionSystem();
  const available = vi.fn();
  const cleanup = EventBridge.subscribe('interaction-available', available);
  interaction.attach(scene, player as IControllablePlayer);
  try {
    interaction.register({ id: 'lock', type: 'vault', label: 'Tide chest', gridX: 4, gridY: 4, interactionRange: 'adjacent' });
    interaction.update();
    expect(available).toHaveBeenCalledWith(expect.objectContaining({ label: 'a locked tide chest, North' }));
    expect(speak).toHaveBeenCalledWith('a locked tide chest, North. E or Space to interact.', {
      voiceLineId: ['nav.vault-locked.tide-chest', 'nav.bearing.north', 'nav.interact'],
    });
    EventBridge.emit('input-action', { action: 'interact' });
    session.gamePhase = 'dialogue';
    session.vaultOpened = true;
    interaction.update();
    expect(speak).toHaveBeenCalledTimes(1);
    expect(available).toHaveBeenCalledTimes(1);
    session.gamePhase = 'exploring';
    interaction.update();
    expect(available).toHaveBeenCalledTimes(1);
    unlockInteractions();
    interaction.update();
    interaction.update();
    expect(available).toHaveBeenLastCalledWith(expect.objectContaining({ label: 'an open tide chest, North' }));
    expect(speak).toHaveBeenCalledTimes(2);
    expect(speak).toHaveBeenLastCalledWith('an open tide chest, North. E or Space to interact.', {
      voiceLineId: ['nav.vault-open.tide-chest', 'nav.bearing.north', 'nav.interact'],
    });
    expect(interaction.getLandmarks()[0].label).toBe('Tide chest');
    player.celebrating = true;
    interaction.update();
    expect(available).toHaveBeenLastCalledWith({ type: '', label: undefined });
    session.gamePhase = 'reading';
    player.celebrating = false;
    interaction.update();
    expect(available).toHaveBeenCalledTimes(3);
    expect(speak).toHaveBeenCalledTimes(2);
    session.gamePhase = 'exploring';
    interaction.update();
    interaction.update();
    expect(available).toHaveBeenCalledTimes(4);
    expect(speak).toHaveBeenCalledTimes(3);
    expect(speak).toHaveBeenLastCalledWith('an open tide chest, North. E or Space to interact.', {
      voiceLineId: ['nav.vault-open.tide-chest', 'nav.bearing.north', 'nav.interact'],
    });
  } finally {
    cleanup();
    interaction.detach();
  }
});

it('announces the pad again after crossing empty floor but stays quiet while standing still', () => {
  const scene = { events: { once: vi.fn() } } as unknown as Phaser.Scene;
  const position = { x: 3, y: 5 };
  const player = { getGridPosition: () => position } as IControllablePlayer;
  const stop = vi.fn();
  vi.mocked(speak).mockReturnValueOnce(stop);
  let roomPending = true;
  const interaction = new InteractionSystem(() => roomPending);
  interaction.attach(scene, player);
  try {
    interaction.register({ id: 'pad', type: 'transporter', gridX: 3, gridY: 5 });
    interaction.update();
    expect(speak).not.toHaveBeenCalled();
    session.activeUtility = 'options';
    roomPending = false;
    interaction.update();
    expect(speak).not.toHaveBeenCalled();
    session.activeUtility = null;
    interaction.update();
    expect(speak).toHaveBeenCalledTimes(1);

    expect(stop).not.toHaveBeenCalled();
    for (const x of [4, 3]) {
      EventBridge.emit('player-moving');
      position.x = x;
      EventBridge.emit('player-moved', { ...position, surface: 'stone' });
      interaction.update();
    }
    expect(speak).toHaveBeenCalledTimes(2);
    expect(stop).toHaveBeenCalledOnce();
    expect(speak).toHaveBeenLastCalledWith('Transporter pad. E or Space to beam up.', {
      voiceLineId: ['nav.pad', 'nav.beam'],
    });
  } finally {
    interaction.detach();
  }
});

it('defers only prompt speech in later rooms and announces just the current target once', () => {
  const scene = { events: { once: vi.fn() } } as unknown as Phaser.Scene;
  const position = { x: 3, y: 5 };
  const player = { getGridPosition: () => position } as IControllablePlayer;
  let roomPending = false;
  const interaction = new InteractionSystem(() => roomPending);
  interaction.attach(scene, player);
  try {
    interaction.register({ id: 'pad', type: 'transporter', gridX: 3, gridY: 5 });
    interaction.register({ id: 'book', type: 'book', label: 'Book', gridX: 4, gridY: 5 });
    interaction.register({ id: 'clue-vault-scriptorium-555', type: 'journal', label: 'Catalog card', gridX: 5, gridY: 5 });
    interaction.update();
    expect(speak).toHaveBeenCalledTimes(1);
    roomPending = true;
    for (const x of [4, 5]) {
      EventBridge.emit('player-moving');
      position.x = x;
      EventBridge.emit('player-moved', { ...position, surface: 'stone' });
      interaction.update();
    }
    expect(playDiscoveryChime).toHaveBeenCalledTimes(2);
    expect(speak).toHaveBeenCalledTimes(1);
    roomPending = false;
    interaction.update();
    interaction.update();
    expect(speak).toHaveBeenCalledTimes(2);
    expect(speak).toHaveBeenLastCalledWith('Journal: Catalog card. E or Space to interact.', {
      voiceLineId: ['nav.journal', 'nav.clue.catalog-card', 'nav.interact'],
    });
  } finally {
    interaction.detach();
  }
});

it('reports a consumed item once so a revisited room can update its spoken count', () => {
  const interaction = new InteractionSystem();
  const page = { id: 'inferno-stars', type: 'book', gridX: 2, gridY: 8 } as const;
  interaction.register(page);
  expect(interaction.unregister(page.id)).toEqual(page);
  expect(interaction.unregister(page.id)).toBeUndefined();
  expect(interaction.getLandmarks()).toEqual([]);
});

it('accepts the next prompt immediately while suppressing duplicate pickups', () => {
  const scene = { events: { once: vi.fn() } } as unknown as Phaser.Scene;
  const position = { x: 3, y: 5 };
  const player = { getGridPosition: () => position } as IControllablePlayer;
  const interaction = new InteractionSystem(() => true);
  const triggered = vi.fn();
  const press = () => EventBridge.emit('input-action', { action: 'interact' });
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000);
  interaction.attach(scene, player);
  EventBridge.on('interaction-triggered', triggered);
  try {
    interaction.register({ id: 'clue', type: 'journal', gridX: 3, gridY: 5 });
    interaction.register({ id: 'pad', type: 'transporter', gridX: 4, gridY: 5 });
    interaction.update();
    press();
    unlockInteractions();
    press(); // The clue is still waiting to be removed from the scene.
    expect(triggered).toHaveBeenCalledTimes(1);

    EventBridge.emit('player-moving');
    position.x = 4;
    EventBridge.emit('player-moved', { ...position, surface: 'stone' });
    clock.mockReturnValue(1209);
    press();
    expect(triggered).toHaveBeenLastCalledWith({ type: 'transporter', id: 'pad' });
    press(); // The transporter dialogue is still loading.
    expect(triggered).toHaveBeenCalledTimes(2);
  } finally {
    clock.mockRestore();
    EventBridge.off('interaction-triggered', triggered);
    interaction.detach();
  }
});

it('offers a pet only after a journal closes and rechecks Haven on the actual press', () => {
  const scene = { events: { once: vi.fn() } } as unknown as Phaser.Scene;
  const player = { getGridPosition: () => ({ x: 3, y: 2 }) } as IControllablePlayer;
  const cat = { inReach: vi.fn(() => true), pet: vi.fn(() => false) };
  const interaction = new InteractionSystem(() => false, cat);
  const available = vi.fn(), reacted = vi.fn();
  const press = () => EventBridge.emit('input-action', { action: 'interact' });
  const clear = EventBridge.subscribe('interaction-available', available);
  const cleanup = EventBridge.subscribe('haven-petted', reacted);
  interaction.attach(scene, player);
  try {
    interaction.register({ id: 'returns', type: 'journal', gridX: 3, gridY: 2 });
    interaction.update();
    press();
    expect(cat.pet).not.toHaveBeenCalled();
    interaction.unregister('returns');
    available.mockClear();
    interaction.update();
    session.gamePhase = 'dialogue';
    unlockInteractions();
    interaction.update();
    session.gamePhase = 'exploring';
    session.activeUtility = 'options';
    interaction.update();
    expect(available).not.toHaveBeenCalled();
    session.activeUtility = null;
    interaction.update();
    expect(available).toHaveBeenCalledWith({ type: 'pet', id: 'haven', label: 'Haven' });
    expect(interaction.getLandmarks()).toEqual([]);
    press();
    expect(reacted).not.toHaveBeenCalled();
    cat.pet.mockReturnValue(true);
    press();
    expect(reacted).toHaveBeenCalledOnce();
  } finally {
    session.gamePhase = 'exploring';
    session.activeUtility = null;
    clear();
    cleanup();
    interaction.detach();
  }
});
