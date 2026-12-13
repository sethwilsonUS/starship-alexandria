import { beforeEach, expect, it, vi } from 'vitest';
import type { IControllablePlayer } from '@/types/game';
import { playDiscoveryChime, speak } from '@/utils/speech';
import { EventBridge } from '../../EventBridge';
import { InteractionSystem, unlockInteractions } from '../Interaction';

const session = vi.hoisted(() => ({ gamePhase: 'exploring', activeUtility: null as string | null }));
vi.mock('@/store/gameStore', () => ({
  useGameStore: { getState: () => ({ session }) },
}));
vi.mock('@/utils/speech', () => ({ speak: vi.fn(), playDiscoveryChime: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  session.activeUtility = null;
});

it('announces the pad again after crossing empty floor but stays quiet while standing still', () => {
  const scene = { events: { once: vi.fn() } } as unknown as Phaser.Scene;
  const position = { x: 3, y: 5 };
  const player = { getGridPosition: () => position } as IControllablePlayer;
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

    for (const x of [4, 3]) {
      EventBridge.emit('player-moving');
      position.x = x;
      EventBridge.emit('player-moved', { ...position, surface: 'stone' });
      interaction.update();
    }
    expect(speak).toHaveBeenCalledTimes(2);
    expect(speak).toHaveBeenLastCalledWith(expect.stringContaining('Transporter pad'));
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
    interaction.register({ id: 'clue', type: 'journal', label: 'Clue', gridX: 5, gridY: 5 });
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
    expect(speak).toHaveBeenLastCalledWith(expect.stringContaining('Clue'));
  } finally {
    interaction.detach();
  }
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
