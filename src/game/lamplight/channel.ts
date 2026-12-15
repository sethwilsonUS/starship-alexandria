import type Phaser from 'phaser';
import type { QuayTide } from './tide';
import { islandKey } from './island';

// Two painting pixels per sample. Only the water below the far bank is dynamic.
const W = 600, H = 100;
const key = 'quay-channel';
const TAU = 2 * Math.PI;
const sin = Float32Array.from({length: 2048}, (_, i) => Math.sin(i * TAU / 2048));
const wave = (phase: number) => sin[Math.floor(phase * (2048 / TAU)) & 2047];

function crest(distance: number, radius: number) {
  const d = distance / radius;
  return 1 / (1 + d * d);
}

// Crossed wave trains. At this scale the projection compresses depth roughly
// four to one. Short chop travels more slowly than the long swell (ω² = gk).
function train(length: number, bearing: number) {
  const k = TAU / length;
  return {
    x: k * Math.sin(bearing) / 24,
    y: k * Math.cos(bearing) / 6,
    speed: Math.sqrt(9.81 * k),
  };
}
const swell = train(4.3, 0.49);
const breeze = train(2.4, -0.86);
const chop = train(1.46, 1.02);
const echo = train(2.05, 2.68);
const ruffle = train(0.95, -0.74);

export function surface(
  base: Uint8ClampedArray, mask: Uint8ClampedArray,
  pixels: Uint8ClampedArray, tide: QuayTide,
) {
  const { seconds: t, age, until, strength, pan, approachingPan, approachingStrength } = tide;
  for (let y = 0; y < H; y++) {
    const a = y * swell.y - t * swell.speed;
    const b = y * breeze.y - t * breeze.speed;
    const c = y * chop.y - t * chop.speed;
    const d = y * echo.y - t * echo.speed;
    const e = y * ruffle.y - t * ruffle.speed;
    for (let x = 0, p = y * W * 4; x < W; x++, p += 4) {
      if (!mask[p]) continue;
      const roll = wave(a + x * swell.x);
      const ripple = wave(b + x * breeze.x + 0.48 * roll);
      const detail = wave(c + x * chop.x + ripple) + 0.61 * wave(d + x * echo.x);
      const tilt = roll * 0.54 + ripple * 0.39 + detail * 0.24;
      const fleck = wave(e + x * ruffle.x + 1.55 * ripple + detail);
      const sun = Math.max(0, tilt + 0.56 * fleck - 0.77);
      const reflected = Math.min(1, sun * sun * 1.6);
      // Never pull the mast, hull or masonry into a neighbouring water pixel.
      const sample = p + Math.round(1.4 * tilt) * W * 4;
      const src = mask[sample] > 150 ? sample : p;
      const damp = 0.5 + 0.005 * y;
      const light = (5 * tilt + 66 * reflected + 3.6 * fleck) * damp;
      // Break up the two ferry lamps' reflected light against the hull.
      const lampX = x + detail * 3 + ripple * 2;
      const warm = y > 69 && x < 270
        ? (crest(lampX - 118, 4) + crest(lampX - 237, 5)) * (10 + 112 * reflected)
        : 0;

      // The mask contains two distances along the water. Follow the tide in
      // to the hull and wall, then let a smaller ring travel back out.
      const edge = Math.min(mask[p + 1], mask[p + 2]);
      let wash = 0;
      if (edge < 42 && y > 49) {
        const distance = edge + 0.66 * detail + 0.48 * roll;
        const here = strength * crest(x - 300 - pan * 190, 50);
        const next = approachingStrength * crest(x - 300 - approachingPan * 190, 50);
        const coming = next * crest(until * 22 - distance, 1.25) * Math.max(0, 1 - until * 0.60);
        const draining = here * crest(age * 10 - distance, 1.25) * Math.max(0, 1 - age * 0.58);
        // Spent water holds briefly at the timbers. A broken, brighter lip
        // follows the line of contact before separating in the backwash.
        const foam = here * crest(distance - 1.4, 1.1) * crest(age - 0.15, 0.23);
        const breaks = 1 + 0.31 * ripple + 0.18 * detail + 0.29 * fleck;
        wash = (coming * 74 + draining * 71 + foam * 123) * breaks;
      }
      pixels[p] = base[src] + light * 0.66 + wash * 0.78 + warm;
      pixels[p + 1] = base[src + 1] + light + wash + warm * 0.59;
      pixels[p + 2] = base[src + 2] + light * 1.2 + wash * 1.04 + warm * 0.19;
      pixels[p + 3] = mask[p] * 0.56;
    }
  }
}

export function createChannel(scene: Phaser.Scene, x: number, y: number, ratio: number) {
  if (!scene.textures.exists('quay-waterline')) return;
  const tex = scene.textures.createCanvas(key, W, H);
  if (!tex) return;
  const context = tex.getContext();
  const source = (name: string) => scene.textures.get(name).getSourceImage() as HTMLImageElement;
  context.drawImage(source('quay-waterline'), 0, 0);
  const mask = context.getImageData(0, 0, W, H).data;
  context.clearRect(0, 0, W, H);
  context.drawImage(source(islandKey), 0, 200, 1200, 200, 0, 0, W, H);
  const base = context.getImageData(0, 0, W, H).data;
  const frame = context.createImageData(W, H);
  const water = scene.add.image(x * ratio, (y + 200) * ratio, key)
    .setOrigin(0.5, 0).setDisplaySize(1200 * ratio, 200 * ratio).setDepth(4.13).setVisible(false);
  let last = -1;
  return {
    update(tide: QuayTide, still: boolean, hit: boolean) {
      const view = scene.cameras.main.worldView;
      const active = !still && view.top < water.y + water.displayHeight && view.bottom > water.y
        && view.left < water.x + water.displayWidth / 2 && view.right > water.x - water.displayWidth / 2;
      if (!active) {
        if (water.visible) water.setVisible(false);
        return;
      }
      const stamp = Math.floor(tide.seconds * 24);
      if (water.visible && stamp === last && !hit) return;
      last = stamp;
      surface(base, mask, frame.data, tide);
      context.putImageData(frame, 0, 0);
      tex.refresh();
      water.setVisible(true);
    },
    destroy() {
      water.destroy();
      scene.textures.remove(key);
    },
  };
}
