import { AUTO, Game, Scale } from 'phaser';
import BootScene from './scenes/BootScene';
import ExploreScene from './scenes/ExploreScene';
import ShipScene from './scenes/ShipScene';

const config: Phaser.Types.Core.GameConfig = {
  type: AUTO,
  scale: {
    mode: Scale.FIT,
    autoCenter: Scale.CENTER_BOTH,
    width: 1440,
    height: 864,
    parent: 'game-container',
  },
  backgroundColor: '#1a1a2e',
  render: { antialias: true, roundPixels: false, maxLights: 8 },
  roundPixels: false,
  autoFocus: false,
  input: {
    keyboard: true,
    mouse: true,
    touch: false,
    gamepad: false,
  },
  fps: {
    target: 60,
    smoothStep: true,
  },
  scene: [BootScene, ExploreScene, ShipScene],
  physics: {
    default: 'arcade',
    arcade: {
      debug: false,
    },
  },
};

const StartGame = (parent: string) => {
  return new Game({ ...config, parent });
};

export default StartGame;
