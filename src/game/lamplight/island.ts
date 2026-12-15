import type Phaser from 'phaser';
import type { GeneratedExpedition } from '../expeditions/types';
import { center, STEP } from './scenery';
import { illuminate, procession } from './fifthLight';

export const islandKey = 'island-school';
export const islandImage = '/fifth/island.webp';

export function schoolPosition(world: GeneratedExpedition) {
  if (world.themeId !== 'harbor') return;
  const x = center(world.spawn.x) - 602;
  const y = center(world.spawn.y) - 265;
  // Only the channel can take the image. Reject even a partial overlap with
  // a generated walkable cell, including the feathered edges of the painting.
  for (let j = Math.floor((y - 87) / STEP); j <= Math.floor((y + 87) / STEP); j++)
    for (let i = Math.floor((x - 154) / STEP); i <= Math.floor((x + 154) / STEP); i++)
      if (world.cells[j]?.[i]?.walkable) return;
  return { x, y };
}

export function createSchool(scene: Phaser.Scene, world: GeneratedExpedition, ratio: number) {
  const position = schoolPosition(world);
  if (!position || !scene.textures.exists(islandKey)) return;
  const source = scene.textures.get(islandKey).getSourceImage() as HTMLImageElement;
  const key = islandKey + '-horizon';
  const tex = scene.textures.createCanvas(key, 480, 270);
  if (!tex) return;
  const c = tex.getContext();
  c.scale(0.5, 0.5);
  c.save();
  c.translate(480, 270);
  c.scale(480, 270);
  const mist = c.createRadialGradient(0, 0, 0.62, 0, 0, 1);
  mist.addColorStop(0, '#000');
  mist.addColorStop(1, '#0000');
  c.restore();
  const image = scene.add.image(position.x * ratio, position.y * ratio, key)
    .setDisplaySize(308 * ratio, 173.25 * ratio).setDepth(4.15);
  let elapsed = 0;
  let previous = -1;
  let frame = -1;
  return {
    update(time: number, still: boolean) {
      const delta = time - previous;
      previous = time;
      const view = scene.cameras.main.worldView;
      if (frame >= 0 && (image.x + 154 * ratio < view.left || image.x - 154 * ratio > view.right ||
        image.y + 87 * ratio < view.top || image.y - 87 * ratio > view.bottom)) return;
      if (!still) elapsed += Math.min(80, delta);
      const next = still ? 0 : 1 + Math.floor(elapsed / 100);
      if (next === frame) return;
      frame = next;
      const seconds = still ? 0 : elapsed / 1000;
      c.clearRect(0, 0, 960, 540);
      c.drawImage(source, 0, 0, 960, 540);
      illuminate(c, procession(seconds), seconds, 5, true);
      c.save();
      c.globalCompositeOperation = 'destination-in';
      c.translate(480, 270);
      c.scale(480, 270);
      c.fillStyle = mist;
      c.fillRect(-1,-1,2,2);
      c.restore();
      tex.refresh();
    },
    destroy() {
      image.destroy();
      scene.textures.remove(key);
    },
  };
}
