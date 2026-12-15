import type Phaser from 'phaser';
import type { GeneratedExpedition } from '../expeditions/types';
import { center, STEP } from './scenery';
import { illuminate, procession } from './fifthLight';

export const islandKey = 'harbour-quay';
export const islandImage = '/fifth/island.webp';
export const harbourImage = '/fifth/harbour.webp';

// Plate coordinates in scripts/fifth-quay/exposure.mjs. The nearest row of
// timbers ends at the four-pixel navigation line, exactly 2½ tiles north.
export function schoolPosition(world: GeneratedExpedition) {
  if (world.themeId !== 'harbor') return;
  const { x, y } = world.spawn;
  for (let j = y - 7; j <= y - 3; j++)
    for (let i = x - 7; i <= x + 7; i++)
      if (world.cells[j]?.[i]?.walkable) return;
  return { x: center(x), y: center(y) - 7.5 * STEP };
}

export function createSchool(scene: Phaser.Scene, world: GeneratedExpedition, ratio: number) {
  const position = schoolPosition(world);
  if (!position || !scene.textures.exists(islandKey)) return;
  const key = islandKey + '-lamps';
  const tex = scene.textures.createCanvas(key, 480, 270);
  if (!tex) return;
  const c = tex.getContext();
  c.scale(0.5, 0.5);
  const plate = scene.add.image(position.x * ratio, position.y * ratio, islandKey)
    .setOrigin(0.5, 0).setDisplaySize(1200 * ratio, 400 * ratio).setDepth(4.12);
  const image = scene.add.image((position.x - 240) * ratio, (position.y + 59) * ratio, key)
    .setOrigin(0).setDisplaySize(432 * ratio, 243 * ratio).setDepth(4.15);
  let elapsed = 0;
  let previous = -1;
  let frame = -1;
  return {
    position,
    update(time: number, still: boolean) {
      const delta = time - previous;
      previous = time;
      const view = scene.cameras.main.worldView;
      if (frame >= 0 && (image.x + image.displayWidth < view.left || image.x > view.right ||
        image.y + image.displayHeight < view.top || image.y > view.bottom)) return;
      if (!still) elapsed += Math.min(80, delta);
      const next = still ? 0 : 1 + Math.floor(elapsed / 100);
      if (next === frame) return;
      frame = next;
      const seconds = still ? 0 : elapsed / 1000;
      c.clearRect(0, 0, 960, 540);
      illuminate(c, procession(seconds), seconds);
      tex.refresh();
    },
    destroy() {
      image.destroy();
      plate.destroy();
      scene.textures.remove(key);
    },
  };
}
