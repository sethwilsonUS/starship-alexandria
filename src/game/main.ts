import { AUTO, Core, Game, Scale } from 'phaser';
import BootScene from './scenes/BootScene';
import ExploreScene from './scenes/ExploreScene';
import ShipScene from './scenes/ShipScene';
import type { GraphicsControl, GraphicsMode } from './viewport';
import { DENSITY, desktopViewport, GAME_FRAME, renderDensity, setRenderDensity } from './viewport';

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
    // Phaser caps each recovery frame at 1/60 s. Its default 120 frames
    // cost two seconds of movement after refocus on a 30 fps display.
    // Guard the first two frames, then smooth the actual intervals.
    panicMax: 2,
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
function followDesktopWindow(game: Game, onGraphics: (control: GraphicsControl) => void) {
  const { scale, events, renderer } = game;
  let pending = false;
  const applySize = () => {
    pending = false;
    const { width, height } = desktopViewport(scale.parentSize.width, scale.parentSize.height, renderDensity(game));
    if (width === scale.width && height === scale.height) return;
    scale.resize(width, height);
    // Some WebGL implementations silently allocate a smaller buffer under
    // memory pressure. Never leave the camera or input using its requested size.
    if (renderDensity(game) > 1 && renderDensity(game) <= DENSITY.ultra && 'gl' in renderer) {
      const { gl } = renderer;
      if (!gl.isContextLost() && (gl.drawingBufferWidth < width || gl.drawingBufferHeight < height)) {
        apply('standard');
      }
    }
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

  // Canvas and touch-only games retain the launch viewport. Check the
  // largest possible backing buffer and deck texture before offering either
  // experimental mode, including after a resize to a very wide desktop.
  if (!('gl' in renderer)) return;
  const { gl } = renderer;
  const viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
  if (
    !viewport || viewport[0] < 3840 || viewport[1] < 2160 ||
    gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096 || gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) < 4096
  ) return;

  if (process.env.NEXT_PUBLIC_E2E === '1' && new URLSearchParams(location.search).get('capture') === 'uhd') {
    // The offline film camera is only available in an instrumented build.
    Object.assign(window, { __STARSHIP_CAPTURE__: game });
    setRenderDensity(game, 2.5);
    return;
  }

  // Software WebGL often advertises large textures that it cannot draw at
  // interactive rates. Use the renderer name locally only when exposed.
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const adapter = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
  if (/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render|\bwarp\b/i.test(adapter)) return;
  if ('deviceMemory' in navigator && Number(navigator.deviceMemory) <= 4) return;

  function apply(mode: GraphicsMode) {
    if (DENSITY[mode] === renderDensity(game)) return;
    setRenderDensity(game, DENSITY[mode]);
    onGraphics({ mode, apply });
    // Selections come from the DOM, outside Phaser's resize event. Update
    // synchronously so the first frame has the new camera and buffer together.
    applySize();
  }
  renderer.on('restorewebgl', () => apply('standard'));
  onGraphics({ mode: 'standard', apply });
}

function StartGame(parent: string, onGraphics: (control: GraphicsControl) => void) {
  const touchOnly = window.matchMedia('(pointer: coarse) and (hover: none)').matches;
  return new Game({
    ...config,
    scale: {
      parent,
      ...GAME_FRAME,
      mode: touchOnly ? Scale.FIT : Scale.NONE,
      autoCenter: touchOnly ? Scale.CENTER_BOTH : Scale.NO_CENTER,
    },
    callbacks: touchOnly ? undefined : { postBoot: game => followDesktopWindow(game, onGraphics) },
  });
}

export default StartGame;
