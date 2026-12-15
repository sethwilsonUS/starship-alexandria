import type Phaser from 'phaser';
import { useGameStore } from '@/store/gameStore';
import { quietEffectsBus } from '@/utils/speech';
import { strike } from './resonance';

function contact(scene: Phaser.Scene, sound: 'cup' | 'basin') {
  const { session } = useGameStore.getState();
  if (document.hidden || !scene.sys.isActive() || session.activeUtility ||
      session.gamePhase !== (sound === 'cup' ? 'ship' : 'exploring')) return;
  const bus = quietEffectsBus();
  if (bus) strike(bus.context, sound, bus.masterVolume);
}

export const playPorcelain = (scene: Phaser.Scene) => contact(scene, 'cup');
export const playBasin = (scene: Phaser.Scene) => contact(scene, 'basin');
