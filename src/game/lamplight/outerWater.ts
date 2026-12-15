import type Phaser from 'phaser';
import type { GeneratedExpedition } from '../expeditions/types';
import { center, STEP } from './scenery';
import { wave, type QuayTide } from './tide';

const SWELL = 'quay-swell';
const FAR = 'quay-swell-distance';
const RES = 32;
const COLS = 5;
const ROWS = 4;

/** Only surfaces that JourneyScenery paints as sea. The far plate has
 * its own coverage mask. In particular, a solid cell is not always wet. */
export function quayWater(world: GeneratedExpedition) {
  const water: { x: number; y: number; shallow: boolean }[] = [];
  const edges: { x: number; y: number; dx: number; dy: number }[] = [];
  const open = (x: number, y: number) => world.cells[y]?.[x]?.walkable;
  for (let y = 0; y < world.height; y++) {
    for (let x = 0; x < world.width; x++) {
      const cell = world.cells[y][x];
      if (cell.walkable && cell.surface !== 'water') continue;
      let wet = cell.walkable || open(x, y + 2) || open(x, y + 3);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!open(x - dx, y - dy)) continue;
          wet = true;
          if (Math.abs(dx) + Math.abs(dy) !== 1 || world.cells[y - dy][x - dx].surface === 'water') continue;
          edges.push({ x: center(x) - dx * STEP / 2, y: center(y) - dy * STEP / 2, dx, dy });
        }
      }
      if (wet) water.push({ x, y, shallow: cell.walkable });
    }
  }
  return { water, edges };
}

// Integer wave counts make the slope continuous across the atlas edges.
// The longer swell travels faster than the smaller crossing wind waves.
function shade(field: ImageData, seconds: number) {
  const { data, width, height } = field;
  let p = 0;
  for (let j = 0; j < height; j++) {
    const v = 2 * Math.PI * j / height;
    for (let i = 0; i < width; i++) {
      const u = 2 * Math.PI * i / width;
      const swell = wave(u + 4 * v - 1.48 * seconds);
      const chop = wave(3 * u - 9 * v + 2.38 * seconds + 0.7 * swell);
      const slope = 0.48 * swell + 0.32 * chop +
        0.26 * wave(5 * u + 17 * v - 3.19 * seconds + 0.93 * chop) +
        0.19 * wave(9 * u - 23 * v + 3.76 * seconds);
      const lit = slope > 0;
      data[p++] = lit ? 138 : 0;
      data[p++] = lit ? 218 : 12;
      data[p++] = lit ? 239 : 31;
      data[p++] = lit ? 75 * slope * slope * slope : -87 * slope;
    }
  }
}

// On the software renderer, blend at painting resolution when the water
// changes. This saves a second full-screen pass on every display frame.
function canvasHorizon(plate: HTMLCanvasElement) {
  const still = document.createElement('canvas');
  still.width = plate.width;
  still.height = plate.height;
  still.getContext('2d', { willReadFrequently: true })!.drawImage(plate, 0, 0);
  const ctx = plate.getContext('2d')!;
  return (waves?: HTMLCanvasElement) => {
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(still, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    if (waves) ctx.drawImage(waves, 0, 0, plate.width, plate.height);
  };
}

// Place the swell over the distant blue water only. The composited horizon's
// own alpha already excludes the footpaths, fog margins and nearby buildings.
function distantWater(scene: Phaser.Scene) {
  const key = 'lamplight-distance-quay-view';
  if (!scene.textures.exists(key)) return;
  const plate = scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
  const mask = document.createElement('canvas');
  mask.width = plate.width / 2;
  mask.height = plate.height / 2;
  const ctx = mask.getContext('2d', { willReadFrequently: true })!;
  ctx.scale(0.5, 0.5);
  ctx.drawImage(plate, 0, 0);
  // The rooftops, belfry and broken cloister in the 1024 × 576 painting.
  for (const [x, y, w, h] of [
    [197, 76, 72, 103], [14, 176, 260, 120], [32, 290, 137, 143], [181, 342, 71, 112],
    [934, 24, 89, 110], [772, 125, 201, 141], [763, 258, 156, 71], [780, 312, 89, 119],
    [927, 314, 80, 134],
  ]) ctx.clearRect(x, y, w, h);
  return { mask, paint: 'gl' in scene.game.renderer ? undefined : canvasHorizon(plate) };
}

// The tide picks its next target at first contact. The far end of this
// crest may still have a little way to travel before it starts to ebb.
export function pierWave(tide: QuayTide, side: number) {
  const age = tide.age - Math.abs(side - tide.pan * 0.38) * 0.52;
  const next = age > 1.55;
  const t = next ? -tide.until - Math.abs(side - tide.approachingPan * 0.38) * 0.52 : age;
  const height = next ? tide.approachingStrength : tide.strength;
  return {
    width: height * Math.max(0, t < 0 ? 1 + t / 1.24 : 1 - t / 1.55),
    retreat: t < 0 ? -t * 22 : t * 15,
  };
}

/** Insert directly after the floors so planks, tide marks, posts and
 * navigation outlines occlude the moving surface on both renderers. */
export function createOuterWater(scene: Phaser.Scene, world: GeneratedExpedition, ratio: number) {
  const { water, edges } = quayWater(world);
  const tex = scene.textures.createCanvas(SWELL, RES * COLS, RES * ROWS);
  if (!tex) return;
  const far = scene.textures.createCanvas(FAR, 512, 288);
  if (!far) {
    scene.textures.remove(SWELL);
    return;
  }
  const ctx = tex.getContext();
  const field = ctx.createImageData(tex.width, tex.height);
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++)
      tex.add('wave' + (x + y * COLS), 0, x * RES, y * RES, RES, RES);
  const tiles = water.map(({ x, y, shallow }) =>
    scene.add.image(center(x) * ratio, center(y) * ratio, SWELL, 'wave' + (x % COLS + (y % ROWS) * COLS))
      .setScale(STEP * ratio / RES).setAlpha(shallow ? 0.52 : 1).setVisible(false),
  );
  const foam = scene.add.graphics().setScale(ratio);
  const distant = scene.add.image(center(world.spawn.x) * ratio, center(world.spawn.y) * ratio, FAR)
    .setScale(4 * ratio).setDepth(4.11).setVisible(false);
  let horizon: ReturnType<typeof distantWater>;
  let last = -1;
  return {
    update(tide: QuayTide, still: boolean, hit: boolean) {
      const { seconds } = tide;
      const frame = still ? -1 : Math.floor(seconds * 20);
      if (last === frame && (still || !hit)) return;
      if (still || last === -1) {
        for (const tile of tiles) tile.setVisible(!still);
      }
      last = frame;
      foam.clear();
      const view = scene.cameras.main.worldView;
      const inView = !still && Math.abs(distant.x - view.centerX) < view.width / 2 + distant.displayWidth / 2 &&
        Math.abs(distant.y - view.centerY) < view.height / 2 + distant.displayHeight / 2;
      if (inView) horizon ??= distantWater(scene);
      distant.setVisible(inView && !!horizon && !horizon.paint);
      if (still) {
        horizon?.paint?.();
        return;
      }

      shade(field, seconds);
      ctx.putImageData(field, 0, 0);
      tex.refresh();
      if (inView && horizon) {
        const out = far.getContext();
        out.clearRect(0, 0, far.width, far.height);
        for (let j = 0; j < far.height; j += tex.height)
          for (let i = 0; i < far.width; i += tex.width)
            out.drawImage(tex.canvas, i, j);
        out.globalCompositeOperation = 'destination-in';
        out.drawImage(horizon.mask, 0, 0);
        out.globalCompositeOperation = 'source-over';
        if (horizon.paint) horizon.paint(far.canvas);
        else far.refresh();
      }

      // A crest reaches the favoured side first, then curls around the edge.
      // Ripples travel back out into the water, never across the walking line.
      for (const { x, y, dx, dy } of edges) {
        if (Math.abs(x * ratio - view.centerX) > view.width / 2 + STEP * ratio ||
          Math.abs(y * ratio - view.centerY) > view.height / 2 + STEP * ratio) continue;
        const side = (x * ratio - view.centerX) / view.width;
        const { width, retreat } = pierWave(tide, side);
        let prev = 0;
        for (let j = -40; j <= 40; j += 10) {
          const u = x + dy * j;
          const v = y + dx * j;
          const phase = u * 0.046 + v * 0.058;
          const curl = 0.5 + 0.5 * Math.sin(phase - seconds * 1.73);
          const amplitude = width * (0.1 + 0.9 * curl);
          const reach = 4 + 4 * curl + (1 - width) * 4;
          if (prev) {
            const a = u + dx * reach, b = v + dy * reach;
            const c = u + dx * prev - dy * 10, d = v + dy * prev - dx * 10;
            const foamLevel = amplitude * Math.max(0, 1 - retreat / 12);
            foam.lineStyle(1 + curl + foamLevel * 3, 0x9cdedf, 0.05 + curl * 0.12 + foamLevel * 0.43);
            foam.lineBetween(c, d, a, b);
            if (amplitude > 0.06) {
              foam.lineStyle(1.6, 0x91dceb, amplitude * 0.32);
              foam.lineBetween(c + dx * retreat, d + dy * retreat, a + dx * retreat, b + dy * retreat);
            }
          }
          prev = reach;
        }
      }
    },
    destroy() {
      for (const tile of tiles) tile.destroy();
      distant.destroy();
      foam.destroy();
      scene.textures.remove(SWELL);
      scene.textures.remove(FAR);
    },
  };
}
