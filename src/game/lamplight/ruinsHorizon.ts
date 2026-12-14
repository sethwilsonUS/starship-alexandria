import type Phaser from 'phaser';
import type { GeneratedExpedition } from '@/game/expeditions/types';
import { center, STEP } from './scenery';

// The plate depicts an invented distant exterior. It has no information
// about the expedition. Never cut holes in the player's visibility mask.
const WIDTH = 2048;
const HEIGHT = 1152;
const GRID = 8;
const PREFIX = 'lamplight-distance-';

export function preloadHorizons(scene: Phaser.Scene) {
  for (const name of ['quay', 'summit']) {
    if (!scene.textures.exists(PREFIX + name))
      scene.load.image(PREFIX + name, '/lamplight/ruins/' + name + '.webp');
  }
}
const clamp = (n: number) => Math.min(1, Math.max(0, n));
function ease(x: number) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}

export function horizonMask(world: GeneratedExpedition) {
  const { spawn, cells } = world;
  const w = WIDTH / GRID,
    h = HEIGHT / GRID;
  const values = new Uint8ClampedArray(w * h);
  const originX = center(spawn.x) - WIDTH / 2;
  const originY = center(spawn.y) - HEIGHT / 2;
  // The existing overhang extends up to three cells north or one cell
  // sideways. Fade before its *outer* edge, including each re-entrant corner.
  function coverage(x: number, y: number) {
    if (cells[y + 2]?.[x]?.walkable || cells[y + 3]?.[x]?.walkable) return true;
    for (let r = y - 1; r <= y + 1; r++)
      for (let c = x - 1; c <= x + 1; c++) {
        if (cells[r]?.[c]?.walkable) return true;
      }
    return false;
  }
  const apron = cells.map((row, y) => row.map((_, x) => coverage(x, y)));
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = (originX + GRID * (i + 0.5)) / STEP;
      const y = (originY + GRID * (j + 0.5)) / STEP;
      const u = Math.floor(x),
        v = Math.floor(y);
      if (cells[v]?.[u]?.walkable) continue;
      let distance = 3,
        clearance = 3;
      if (apron[v]?.[u])
        for (let r = v - 2; r <= v + 3; r++)
          for (let c = u - 2; c <= u + 2; c++) {
            const dy = Math.max(r - y, 0, y - r - 1);
            const dx = Math.max(c - x, 0, x - c - 1);
            if (cells[r]?.[c]?.walkable)
              distance = Math.min(distance, Math.hypot(dx, dy * (y < r ? 0.45 : 1)));
            else if (!apron[r]?.[c]) clearance = Math.min(clearance, Math.hypot(dx, dy));
          }
      const mask = Math.max(ease((distance - 0.69) / 0.83), ease(1.11 - clearance / 0.76));
      const edge = ease(Math.min(i, w - i - 1) / 39) * ease(Math.min(j, h - j - 1) / 24);
      values[j * w + i] = Math.round(255 * mask * edge);
    }
  return { values, w, h };
}

export function addHorizon(scene: Phaser.Scene, world: GeneratedExpedition, ratio: number) {
  const name =
    world.themeId === 'harbor'
      ? 'quay'
      : world.themeId === 'observatory'
        ? 'summit'
        : world.themeId === 'caravan'
          ? 'market'
          : null;
  if (!name) return;
  const key = PREFIX + name + '-view';
  const denominator = name === 'market' ? 4 : 2;
  const width = WIDTH / denominator,
    height = HEIGHT / denominator;
  const tex = scene.textures.createCanvas(key, width, height)!;
  const ctx = tex.getContext();
  ctx.fillStyle = '#060d1b';
  ctx.fillRect(0, 0, width, height);
  if (name !== 'market') {
    ctx.globalAlpha = name === 'quay' ? 0.75 : 0.58;
    ctx.drawImage(scene.textures.get(PREFIX + name).getSourceImage() as HTMLImageElement, 0, 0);
    ctx.globalAlpha = 1;
  }
  const { values, w, h } = horizonMask(world);
  const mask = document.createElement('canvas');
  mask.width = w;
  mask.height = h;
  const matte = mask.getContext('2d')!;
  const data = matte.createImageData(w, h);
  for (let i = 0; i < values.length; i++) data.data[4 * i + 3] = values[i];
  matte.putImageData(data, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(mask, 0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';
  tex.refresh();
  const image = scene.add
    .image(center(world.spawn.x) * ratio, center(world.spawn.y) * ratio, key)
    .setScale(denominator * ratio)
    .setDepth(4.1);
  return () => {
    image.destroy();
    scene.textures.remove(key);
  };
}
