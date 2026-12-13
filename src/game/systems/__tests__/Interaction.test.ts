import { expect, it, vi } from 'vitest';
import type { IControllablePlayer } from '@/types/game';
import { speak } from '@/utils/speech';
import { EventBridge } from '../../EventBridge';
import { InteractionSystem } from '../Interaction';

vi.mock('@/store/gameStore', () => ({
  useGameStore: { getState: () => ({ session: { gamePhase: 'exploring', activeUtility: null } }) },
}));
vi.mock('@/utils/speech', () => ({ speak: vi.fn(), playDiscoveryChime: vi.fn() }));

it('announces the pad again after crossing empty floor but stays quiet while standing still', () => {
  const scene = { events: { once: vi.fn() } } as unknown as Phaser.Scene;
  const position = { x: 3, y: 5 };
  const player = { getGridPosition: () => position } as IControllablePlayer;
  const interaction = new InteractionSystem();
  interaction.attach(scene, player);
  try {
    interaction.register({ id: 'pad', type: 'transporter', gridX: 3, gridY: 5 });
    interaction.update();
    expect(speak).not.toHaveBeenCalled();
    EventBridge.emit('room-announcements-complete');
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
