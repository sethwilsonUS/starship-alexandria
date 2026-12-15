// @ts-check
/** @typedef {import('phaser').Scene} Scene */
/** @typedef {import('phaser').GameObjects.Image} Image */
/** @typedef {(image: Image) => Image} Keep */

const base = '/lamplight/ship/orbit-';
const watch = 'meridian-watch';
const storm = { key: 'meridian-storm', height: 160, y: 222, count: 16, period: 37 };
const aurora = { key: 'meridian-aurora', height: 164, y: 129, count: 24, period: 29 };
const daylight = { sunrise: 0.6, day: 0.76, sunset: 0.25, night: 0.13 };

/** @param {Scene} scene */
export function preloadOrbit(scene) {
  for (const [name, layer] of Object.entries({ storm, aurora })) {
    if (!scene.textures.exists(layer.key)) {
      scene.load.spritesheet(layer.key, base + name + '.webp', {
        frameWidth: 832,
        frameHeight: layer.height,
      });
    }
  }
  if (!scene.textures.exists(watch)) scene.load.image(watch, base + 'watch.webp');
}

/**
 * Interpolate radiance on the GPU (or Canvas lighter). The two images stay
 * registered to the sphere. No canvas uploads, timers or separate clock.
 * @param {Scene} scene
 * @param {Keep} keep
 * @param {{key:string, count:number, period:number, y:number}} layer
 * @param {number} light
 * @param {number} [depth]
 * @param {number} [scale]
 */
export function createLightLoop(scene, keep, { key, count, period, y }, light, depth = -14.75, scale = 2) {
  const image = () =>
    keep(scene.add.image(720, y, key, 0).setDepth(depth).setScale(scale).setBlendMode('ADD'));
  const a = image();
  const b = image();
  let previous = -1;

  /** @param {number} seconds @param {number} x @param {number} dy */
  return function paint(seconds, x, dy) {
    const sample = ((seconds % period) * count) / period;
    const index = Math.floor(sample);
    const mix = sample - index;
    if (index !== previous) {
      a.setFrame(index);
      b.setFrame((index + 1) % count);
      previous = index;
    }
    a.setPosition(x, y + dy).setAlpha(light * (1 - mix));
    b.setPosition(x, y + dy).setAlpha(light * mix);
  };
}

/**
 * The deck owns every object and freezes elapsed time under reduced motion.
 * @param {Scene} scene
 * @param {keyof typeof daylight} phase
 * @param {Keep} keep
 */
export function createOrbit(scene, phase, keep) {
  const clouds = createLightLoop(scene, keep, storm, daylight[phase]);
  const lights = phase === 'night' ? createLightLoop(scene, keep, aurora, 0.62) : null;
  const satellite = keep(scene.add.image(0, 0, watch).setDepth(-13.5).setScale(0.265));

  /** @param {number} seconds @param {number} shift @param {number} decay @param {boolean} active */
  return function paint(seconds, shift, decay, active) {
    clouds(seconds, 720 + shift, decay);
    lights?.(seconds, 720 + shift, decay);
    satellite.setVisible(active);
    if (!active) return;

    // A quiet pass along the limb. The return happens beyond even the
    // extended artwork, and the lens catches the sun once per orbit.
    const path = ((seconds + 18) % 94) / 94;
    const x = path * 2640 - 600;
    const y = 76 + (path - 0.54) ** 2 * 580;
    const glint = (path - (phase === 'sunset' ? 0.67 : 0.32)) * 45;
    satellite
      .setPosition(x + shift, y + decay)
      .setRotation((path - 0.7) * 0.84)
      .setAlpha((phase === 'night' ? 0.52 : 0.7) + 0.26 * Math.exp(-glint * glint));
  };
}
