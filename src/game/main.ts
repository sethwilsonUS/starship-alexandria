import { AUTO, Core, Game, Scale } from 'phaser';
import BootScene from './scenes/BootScene';
import ExploreScene from './scenes/ExploreScene';
import ShipScene from './scenes/ShipScene';
import { desktopViewport, GAME_FRAME } from './viewport';

const config: Phaser.Types.Core.GameConfig = {
  type: AUTO,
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

// CSS fills the window. Phaser measures the parent and updates its pointer
// transform on resize, even if the logical size stays the same. Change the
// drawing buffer between that measurement and the next scene update so we
// never clear an already rendered frame or nest resize events.
function followDesktopWindow({ scale, events }: Game) {
  let pending = false;
  const applySize = () => {
    pending = false;
    const { width, height } = desktopViewport(scale.parentSize.width, scale.parentSize.height);
    if (width === scale.width && height === scale.height) return;
    scale.resize(width, height);
  };
  const measure = () => {
    // A rapid drag can return to the original size before Phaser ticks.
    // Sample only the last measurement, once per frame.
    if (pending) return;
    pending = true;
    events.once(Core.Events.STEP, applySize);
  };
  scale.on(Scale.Events.RESIZE, measure);
  measure();
}

function StartGame(parent: string) {
  const touchOnly = window.matchMedia('(pointer: coarse) and (hover: none)').matches;
  return new Game({
    ...config,
    scale: {
      parent,
      ...GAME_FRAME,
      mode: touchOnly ? Scale.FIT : Scale.NONE,
      autoCenter: touchOnly ? Scale.CENTER_BOTH : Scale.NO_CENTER,
    },
    callbacks: touchOnly ? undefined : { postBoot: followDesktopWindow },
  });
}

export default StartGame;
