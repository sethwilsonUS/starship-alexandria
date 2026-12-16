import type Phaser from 'phaser';
import type { GeneratedExpedition } from '@/game/expeditions/types';
import { SeededRandom } from '@/game/expeditions/rng';
import { beaconSweep } from './fifthLight';
import { center, roofLeak } from './scenery';
import { headlamp } from './neighborhoods';
import { BEACON_LIGHT } from './journeys';
import { overlayFrame } from './overlayFrame';
import { renderDensity } from '../viewport';

/** Beams start at the beacon glass or proscenium lamps and pass behind
 * the bearer, below the fog. */
function beam(scene: Phaser.Scene) {
  const key = 'lamplight-lightcone';
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, 512, 240)!;
    const ctx = texture.getContext();
    const fade = ctx.createLinearGradient(0, 0, 512, 0);
    fade.addColorStop(0, '#fff4becc');
    fade.addColorStop(0.42, '#ffe9bc77');
    fade.addColorStop(0.83, '#ffde9f24');
    fade.addColorStop(1, '#ffcf8200');
    ctx.filter = 'blur(6px)';
    ctx.fillStyle = fade;
    ctx.beginPath();
    ctx.moveTo(0, 115);
    ctx.lineTo(512, 8);
    ctx.lineTo(512, 232);
    ctx.lineTo(0, 125);
    ctx.closePath();
    ctx.fill();
    texture.refresh();
  }
  return scene.add.image(0, 0, key).setOrigin(0, 0.5).setDepth(0.2).setBlendMode('ADD');
}

/** A single transparent fan of narrow vertical rays, in two spectral bands.
 * The rays fade into the snow and are occluded by unexplored terrain. */
function aurora(scene: Phaser.Scene) {
  const key = 'lamplight-aurora';
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, 768, 220)!;
    const ctx = texture.getContext();
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < 768; i++) {
        const t = i / 768;
        const v = t * Math.PI * 2;
        const base = 143 + 29 * layer + 21 * Math.cos(v * 2.2 + layer) + 8 * Math.cos(v * 4.1);
        const height = 119 + 19 * Math.sin(v * 3) + 14 * Math.sin(v * 9.1);
        const shimmer = 0.69 + 0.19 * Math.cos(275 * t) + 0.12 * Math.sin(109 * t);
        const fade = ctx.createLinearGradient(0, base - height, 0, base + 17);
        fade.addColorStop(0, '#558aff00');
        fade.addColorStop(0.53, layer ? '#4366da39' : '#81ffe53b');
        fade.addColorStop(0.87, layer ? '#ae85e5aa' : '#34ffacda');
        fade.addColorStop(1, '#1887ec00');
        ctx.globalAlpha = Math.sin(v / 2) * shimmer;
        ctx.fillStyle = fade;
        ctx.fillRect(i, base - height, 1, height + 17);
      }
    }
    texture.refresh();
  }
  return scene.add.image(0, 0, key).setDepth(0.16).setBlendMode('ADD');
}

// Three folds in the wet velvet release drops at different intervals.
// Match the impact points and repeat periods in rainpool.py. The fall
// begins at the broken rail even if the wet patch shrinks near a pickup.
const drips = [
  { x: -12, y: -6, interval: 8000 / 6, offset: 487 },
  { x: 3, y: 5, interval: 8000 / 9, offset: 0 },
  { x: 22, y: 1, interval: 2000, offset: 212 },
];

function drawRunoff(particles: Phaser.GameObjects.Graphics, time: number, scale: number) {
  for (const { x: dx, y: dy, interval, offset } of drips) {
    const x = dx * scale,
      y = dy * scale;
    const age = (time + offset) % interval;
    if (age < 285) {
      const t = age / 285;
      const tip = -72 + (72 + y) * t * t;
      particles.lineStyle(2, 0xc1ebff, 0.72);
      particles.lineBetween(x, tip - 3 - t * 8, x, tip);
    } else if (age < 745) {
      const t = (age - 285) / 460;
      const width = (5 + 28 * t) * scale;
      particles.lineStyle(1.6, 0xc1ebff, 0.78 * (1 - t));
      particles.strokeEllipse(x, y, width, width * 0.42, 16);
    }
  }
}

/** Use a single immediate-mode pass for each sky. Sampling from scene time
 * avoids allocating tweens, event listeners or timers on a return visit. */
export function journeyWeather(
  scene: Phaser.Scene,
  world: GeneratedExpedition,
  theme: GeneratedExpedition['themeId'],
  ratio: number,
  harbour = false,
) {
  const x = center(world.spawn.x) * ratio;
  const y = center(world.spawn.y) * ratio;
  const shafts: Phaser.GameObjects.Image[] = [];
  if (theme === 'harbor') {
    const glass = beam(scene);
    if (harbour) {
      glass.setPosition(x + 244 * ratio, y - 476 * ratio)
        .setDisplaySize(765 * ratio, 91 * ratio).setDepth(4.16);
    } else glass.setPosition(x, y - BEACON_LIGHT * ratio).setScale(ratio);
    shafts.push(glass);
  } else if (theme === 'depot') {
    shafts.push(
      beam(scene)
        .setPosition(x + headlamp.x * ratio, y + headlamp.y * ratio)
        .setDisplaySize(451 * ratio, 118 * ratio)
        .setRotation(0.84)
        .setAlpha(0.42),
    );
  } else if (theme === 'library') {
    // A fan of late sunlight through the radial panes behind the circulation desk.
    for (const angle of [1.18, 1.45, 1.71]) {
      shafts.push(
        beam(scene)
          .setPosition(x, y - 310 * ratio)
          .setDisplaySize(524 * ratio, 104 * ratio)
          .setRotation(angle)
          .setAlpha(0.26),
      );
    }
  } else if (theme === 'theatre') {
    for (const side of [-1, 1]) {
      shafts.push(
        beam(scene)
          .setPosition(x + side * 158 * ratio, y - 267 * ratio)
          .setRotation(Math.atan2(253, -side * 158))
          .setDisplaySize(486 * ratio, 201 * ratio)
          .setAlpha(0.35),
      );
    }
  }
  const veils: { image: Phaser.GameObjects.Image; x: number }[] = [];
  if (theme === 'observatory') {
    for (const zone of world.zones) {
      if (zone.kind !== 'dome' && zone.kind !== 'bridge') continue;
      const px = center(zone.center.x) * ratio;
      const py = (center(zone.bounds.y1) - 123) * ratio;
      const image = aurora(scene).setPosition(px, py).setScale(ratio).setAlpha(0.52);
      veils.push({ image, x: px });
    }
  }
  const particles = scene.add.graphics().setDepth(2.5).setScrollFactor(0);
  const leak = roofLeak(world);
  // Drops follow a specific patch of floor. Leaves move across the viewport.
  const runoff = leak
    ? scene.add.graphics().setDepth(2.5).setPosition(leak.x * ratio, leak.y * ratio).setScale(ratio)
    : null;
  const random = new SeededRandom(world.seed + '|' + theme + '|weather');
  const rain = theme === 'harbor' || theme === 'depot',
    snow = theme === 'observatory',
    sand = theme === 'caravan';
  const count = theme === 'school' ? 17 : theme === 'depot' ? 69
    : rain ? 148 : snow ? 113 : theme === 'theatre' ? 0 : 52;
  const points = Array.from({ length: count }, () => ({
    u: random.next(),
    v: random.next(),
    rate: 0.52 + random.next() * 0.65,
    phase: random.next() * Math.PI * 2,
  }));
  const wrap = (v: number, n: number) => v - n * Math.floor(v / n);
  let lastFrame = -1;
  function update(time: number, reduced: boolean) {
    if (theme === 'harbor') {
      if (harbour) {
        const { tilt, brightness } = beaconSweep(time / 1000, reduced);
        shafts[0].setRotation(Math.PI + tilt).setAlpha(brightness);
      } else {
        const angle = reduced ? 0.27 : (time * 0.00033) % (Math.PI * 2);
        const bearing = Math.atan2(0.52 * Math.sin(angle), Math.cos(angle));
        shafts[0].setRotation(bearing).setAlpha(0.59 + 0.09 * Math.sin(angle));
      }
    }
    if (theme === 'depot') {
      shafts[0].setAlpha(reduced ? 0.42 : 0.42 + 0.06 * Math.sin(time * 0.002));
    } else if (theme === 'library') {
      for (let i = 0; i < shafts.length; i++) {
        shafts[i].setAlpha(reduced ? 0.26 : 0.26 + 0.055 * Math.cos(time * 0.00086 + i));
      }
    }
    for (const veil of veils) {
      const phase = reduced ? 0 : Math.sin(time * 0.00062 + veil.x);
      veil.image.setX(veil.x + phase * 48 * ratio).setAlpha(0.54 + phase * 0.08);
    }
    if (reduced) {
      if (lastFrame !== -1) {
        particles.clear();
        runoff?.clear();
      }
      lastFrame = -1;
      return;
    }
    // A slower cadence suffices for the snow and airborne dust.
    const frame = Math.floor(time / (rain || leak ? 22 : 33));
    if (frame === lastFrame) return;
    lastFrame = frame;
    particles.clear();
    if (leak && runoff) drawRunoff(runoff.clear(), time, leak.scale);
    if (theme === 'theatre') return;
    const view = overlayFrame(scene.cameras.main, renderDensity(scene.game));
    particles.setPosition(view.left, view.top);
    const width = view.width + 40,
      height = view.height + 40;
    const seconds = time / 1000;
    for (const { u, v, rate, phase } of points) {
      const drift = seconds * rate;
      const wave = Math.sin(phase + drift * 1.3);
      if (theme === 'school') {
        // Dry leaves catch under the eaves, turn edge-on and drop again.
        const x = wrap(width * u + 24 * drift + 35 * wave, width) - 20;
        const y = wrap(height * v + 36 * drift + 8 * Math.sin(phase + drift * 2.3), height) - 20;
        const span = 2.1 + 6 * Math.abs(Math.sin(phase + drift * 2.6));
        particles.fillStyle(u < 0.45 ? 0xe98332 : 0xffce66, 0.64);
        particles.fillEllipse(x, y, span * rate, 6 * rate, 8);
        particles.fillEllipse(x, y - 2 * rate, span * 0.52 * rate, 8 * rate, 6);
        particles.lineStyle(1.2, 0xa66729, 0.58);
        particles.lineBetween(x, y, x + span * wave * 0.5, y + 5 * rate);
        continue;
      }
      const sx =
        wrap(width * u + drift * (rain ? -227 : sand ? 79 : 19) + (rain ? 0 : wave * 19), width) - 20;
      const sy = wrap(height * v + drift * (rain ? 547 : snow ? 47 : -15), height) - 20;
      if (rain) {
        particles.lineStyle(1.25 * rate, 0xc1ebff, 0.19 * rate);
        particles.lineBetween(sx, sy, sx - 7 * rate, sy + 17 * rate);
      } else {
        particles.fillStyle(
          snow ? 0xebffff : theme === 'rec' ? 0x90fbff : 0xffe9ad,
          (snow ? 0.62 : 0.52) * rate * (0.77 + 0.23 * wave),
        );
        particles.fillCircle(sx, sy, (snow ? 2.7 : 1.7) * rate);
      }
    }
  }
  return {
    update,
    destroy() {
      for (const image of shafts) if (image.scene) image.destroy();
      for (const { image } of veils) if (image.scene) image.destroy();
      if (particles.scene) particles.destroy();
      if (runoff?.scene) runoff.destroy();
    },
  };
}
