import type Phaser from 'phaser';
import type { GeneratedExpedition } from '../expeditions/types';
import { SeededRandom } from '../expeditions/rng';
import { STEP } from './scenery';

const PREFIX = 'choir-';
const WIDTH = 880;
const HEIGHT = 320;

export function preloadChoir(scene: Phaser.Scene) {
  for (const name of ['screen', 'west', 'east']) {
    if (!scene.textures.exists(PREFIX + name)) {
      scene.load.image(PREFIX + name, '/fifth/choir/' + name + '.webp');
    }
  }
}

/** The city sits above the veil, behind the player's hands and all revealed markers.
 * Only use this angle when the entire painting fits on solid cells. Leave four
 * pixels of dark stone for the navigation line along the foot of the sill. */
export function choirPosition(world: GeneratedExpedition) {
  if (world.themeId !== 'cathedral') return;
  const zone = world.zones.find((z) => z.kind === 'choir');
  if (!zone) return;
  const { x1, x2, y1 } = zone.bounds;
  if ((x2 - x1 + 1) * STEP !== WIDTH) return;
  for (let y = y1 - 1; y >= y1 - Math.ceil((HEIGHT + 4) / STEP); y--) {
    for (let x = x1; x <= x2; x++) {
      if (world.cells[y]?.[x]?.walkable) return;
    }
  }
  return { x: x1 * STEP, y: y1 * STEP - HEIGHT - 4 };
}

function basin(rain: Phaser.GameObjects.Graphics, age: number) {
  // Match the spout and the copper lip projected through the 40 mm lens.
  if (age >= -630 && age < 0) {
    const t = 1 + age / 630;
    const tip = 125 + 116 * t * t;
    rain.lineStyle(2.5, 0xdbfaff, 0.86);
    rain.lineBetween(658, Math.max(125, tip - 14 * t), 657, tip);
    rain.fillStyle(0xe3f9ff, 0.94);
    rain.fillCircle(657, tip, 2.35);
  } else if (age >= 0 && age < 780) {
    const t = age / 780;
    rain.lineStyle(1.5, 0xc8f1ff, 0.94 * (1 - t));
    rain.strokeEllipse(657, 241, 5 + 51 * t, 2 + 5 * t, 24);
    if (t < 0.4) {
      rain.fillStyle(0xe4fcff, 0.9 * (1 - t / 0.4));
      for (const side of [-1, 1]) {
        rain.fillCircle(657 + side * t * 33, 241 - 240 * t * (0.4 - t), 1.8);
      }
    }
  }
}

export function createChoir(scene: Phaser.Scene, world: GeneratedExpedition, ratio: number) {
  const wall = choirPosition(world);
  if (!wall || !scene.textures.exists(PREFIX + 'screen')) return;
  const x = wall.x * ratio;
  const y = wall.y * ratio;
  // Leave the foot of the wall under the fog and the votive stands.
  // Their candle flames extend one hand above the edge on some seeds.
  const sill = scene.add
    .image(x, y, PREFIX + 'screen')
    .setOrigin(0)
    .setDisplaySize(WIDTH * ratio, HEIGHT * ratio);
  const screen = scene.add
    .image(x, y, PREFIX + 'screen')
    .setOrigin(0)
    .setDisplaySize(WIDTH * ratio, HEIGHT * ratio)
    .setDepth(4.1)
    .setCrop(0, 0, sill.width, sill.height * 0.8125);
  const rain = scene.add.graphics().setPosition(x, y).setScale(ratio).setDepth(4.15);
  const windows: { side: number; light: Phaser.GameObjects.Image }[] = [];
  const random = new SeededRandom('cathedral rain');
  const streaks = Array.from({ length: 46 }, () => {
    const u = random.int(218, 644);
    const d = Math.abs(u - 440);
    // Inset from the inner order of the arch and from the rim of the basin.
    const top = 48 + 0.24 * d + 0.00088 * d * d;
    return { u, top, fall: (u > 610 ? 228 : 254) - top, phase: random.next() };
  });
  let nextDrop = 0;
  let lastDrop = -Infinity;
  let lastFrame = -1;
  let drop = 0;
  return {
    project() {
      for (const side of [-1, 1]) {
        const key = PREFIX + (side < 0 ? 'west' : 'east');
        if (!scene.textures.exists(key)) continue;
        const light = scene.add
          .image(0, y + 419 * ratio, key)
          .setDisplaySize(224 * ratio, 256 * ratio)
          .setFlipX(side === 1)
          .setBlendMode('ADD')
          .setAlpha(0);
        windows.push({ side, light });
      }
    },
    update(time: number, reduced: boolean) {
      const view = scene.cameras.main.worldView;
      if (view.top > y + 580 * ratio) return false;
      const visible = view.contains(x + 657 * ratio, y + 241 * ratio);
      if (!visible) nextDrop = 0;
      else if (!nextDrop) nextDrop = Math.max(time + 1450, lastDrop + 7100);
      const hit = visible && time >= nextDrop;
      if (hit) {
        lastDrop = time;
        nextDrop = time + [8170, 11300, 7100][drop++ % 3];
      }

      const frame = reduced ? 0 : 1 + Math.floor(time / 33);
      if (!hit && lastFrame === frame) return false;
      lastFrame = frame;
      for (const { side, light } of windows) {
        const sun = reduced ? 0.45 : Math.sin(time * 0.00047 + side * 0.56);
        light.setX(x + (440 + side * (290 - sun * 22)) * ratio);
        light.setAlpha(0.26 + 0.15 * sun);
      }
      rain.clear();
      if (!reduced) {
        rain.lineStyle(1.2, 0xc0dfff, 0.24);
        for (const { u, top, fall, phase } of streaks) {
          const v = top + fall * ((time * (0.0014 + phase * 0.0006) + phase) % 1);
          rain.lineBetween(u, v, u - 2, v + 8);
        }
        // The undulating reflections are in the Blender render. Only draw
        // rain rings on the unbroken strip in front of the submerged eaves.
        for (let i = 0; i < 7; i++) {
          const t = (time / 1510 + i * 0.31) % 1;
          rain.lineStyle(1, 0xcdf2ff, 0.43 * Math.sin(t * Math.PI));
          rain.strokeEllipse(227 + i * 42, 235 + (i * 11) % 19, 30 * t + 2, 7 * t + 1, 16);
        }
        basin(rain, time < nextDrop - 630 ? time - lastDrop : time - nextDrop);
      }
      return hit;
    },
    destroy() {
      screen.destroy();
      sill.destroy();
      rain.destroy();
      for (const { light } of windows) light.destroy();
    },
  };
}
