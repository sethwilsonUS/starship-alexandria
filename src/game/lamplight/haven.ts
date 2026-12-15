import type { Scene } from 'phaser';
import { TILE_SIZE } from '@/config/gameConfig';
import type { GeneratedExpedition, Point } from '../expeditions';
import { createHavenRoute, type HavenPose } from './havenRoutes';
import { createHavenPurr } from './havenPurr';

const key = 'lamplight-haven';
const height = { returnCart: 38, armchair: 21, terminal: 27 };

export function preloadHaven(scene: Scene) {
  if (!scene.textures.exists(key)) {
    scene.load.spritesheet(key, '/lamplight/objects/haven.png',
      { frameWidth: 128, frameHeight: 128 }, { responseType: 'blob', timeout: 2500 });
  }
}

function frame({ running, blink, facing, phase, jump }: HavenPose) {
  if (!running) return blink ? 7 : Math.floor(phase * 7);
  const row = facing === 'down' ? 2 : facing === 'up' ? 3 : 1;
  return 8 * (jump === null ? row : row + 3) + Math.floor(phase * 8);
}

/** A local inhabitant, independent of mission placement, collision and focus. */
export function createHaven(
  scene: Scene,
  world: GeneratedExpedition,
  furniture: readonly Pick<Phaser.GameObjects.Image, 'x' | 'y' | 'depth'>[],
) {
  if (!scene.textures.exists(key)) return;
  const route = createHavenRoute(world);
  const purr = createHavenPurr(scene);
  const shadow = scene.add.ellipse(0, 0, 44, 13, 0x100d1b, 0.52).setDepth(3.1);
  const cat = scene.add.sprite(0, 0, key).setDisplaySize(69, 69).setOrigin(0.5, 0.88).setDepth(3.2);
  let sight: ReadonlySet<string> = new Set();
  let pose = route.update(0, world.spawn);
  let waiting = 0;
  let affection = 0;
  let leanLeft = false;
  const inReach = (player: Point) => cat.visible && !pose.running &&
    Math.max(Math.abs(pose.x - player.x), Math.abs(pose.y - player.y)) <= 1;
  return {
    inReach,
    contains(x: number, y: number) {
      return cat.visible && cat.getBounds().contains(x, y);
    },
    pet(player: Point) {
      if (!inReach(player) || affection > 0) return false;
      leanLeft = player.x < pose.x;
      affection = 2800;
      return true;
    },
    setSight(visible: ReadonlySet<string>) {
      sight = visible;
    },
    get restingOn() {
      return cat.visible && !pose.running ? pose.perch : undefined;
    },
    update(delta: number, player: Point, reduced: boolean, active: boolean) {
      const tick = active ? Math.min(delta, 100) : 0;
      affection = Math.max(0, affection - tick);
      // Allow time to hear the invitation. Never halt a running cat to
      // create a prompt, even if he crosses the archivist's own tile.
      if (inReach(player)) waiting += tick;
      else waiting = 0;
      const stay = affection > 0 || (waiting > 0 && waiting < 8500);
      pose = route.update(stay ? 0 : tick, player, reduced);
      const { x, y, perch, support, elevation, jump } = pose;
      const visible = sight.has(Math.round(x) + ',' + Math.round(y));
      purr.update(x - player.x, y - player.y, visible && active, Math.min(1, affection / 650));
      shadow.setVisible(visible);
      cat.setVisible(visible);
      if (!visible) return;
      // The archivist can walk behind the cart and raise its painted face.
      // Only follow that exact prop while perched or jumping on or off it.
      const seat = support && furniture.find((item) =>
        item.x === (support.x + 0.5) * TILE_SIZE && item.y === (support.y + 0.5) * TILE_SIZE,
      );
      const depth = Math.max(3, seat?.depth ?? 0);
      if (cat.depth !== depth + 0.2) {
        shadow.setDepth(depth + 0.1);
        cat.setDepth(depth + 0.2);
      }
      const u = (x + 0.5) * TILE_SIZE;
      const v = (y + 0.5) * TILE_SIZE + 17 - (perch ? height[perch] * elevation : 0);
      const t = jump === null ? 0 : Math.min(1, Math.max(0, (jump - 0.12) / 0.8));
      const air = 4 * t * (1 - t);
      shadow.setPosition(u, v).setScale(1 - 0.38 * air).setAlpha(0.52 - 0.3 * air);
      // Leave room at the archivist's feet when they share a tile.
      const atFeet = x === player.x && y === player.y && !pose.running;
      const nuzzle = reduced ? 4 : Math.floor((1 - affection / 2800) * 8);
      cat.setPosition(atFeet ? u + 33 : u, v - 42 * air)
        .setFrame(affection > 0 ? 56 + nuzzle : frame(pose))
        .setFlipX(affection > 0 ? leanLeft : pose.facing === 'left');
    },
    destroy() {
      purr.destroy();
      cat.destroy();
      shadow.destroy();
    },
  };
}
