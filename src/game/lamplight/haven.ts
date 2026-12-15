import type { Scene } from 'phaser';
import { STEP_DELTAS } from '../player/playerContract';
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

function frame({ running, blink, facing, phase, jump, tag }: HavenPose) {
  if (!running) return blink ? 7 : Math.floor(phase * 7);
  const row = facing === 'down' ? 2 : facing === 'up' ? 3 : 1;
  if (tag !== undefined) return 8 * (row + 3) + Math.floor(tag * 8);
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
  const shadow = scene.add.ellipse(0, 0, 44, 13, 0x100d1b, 0.52).setDepth(3.1).setVisible(false);
  const cat = scene.add.sprite(0, 0, key).setDisplaySize(69, 69).setOrigin(0.5, 0.88).setDepth(3.2).setVisible(false);
  let sight: ReadonlySet<string> = new Set();
  let pose = route.update(0, world.spawn);
  let lastStep = world.spawn;
  let waiting = 0;
  let affection = 0;
  let leanLeft = false;
  // The grid's movement callback can update sight before Phaser paints.
  const seen = () => sight.has(Math.round(pose.x) + ',' + Math.round(pose.y));
  const open = (x: number, y: number) => world.cells[y][x].walkable &&
    !world.entities.some((item) => item.blocksMovement && item.position.x === x && item.position.y === y);
  const inReach = (player: Point) => {
    if (pose.running || !seen()) return false;
    const dx = Math.abs(pose.x - player.x), dy = Math.abs(pose.y - player.y);
    if (dx > 1 || dy > 1) return false;
    // A hand can reach around a corner, but not through two solid objects.
    return !dx || !dy || open(player.x, pose.y) || open(pose.x, player.y);
  };
  return {
    inReach,
    followStep(to: Point) {
      route.followStep(lastStep, to);
      lastStep = to;
    },
    contains(x: number, y: number) {
      return seen() && cat.getBounds().contains(x, y);
    },
    pet(player: Point) {
      if (!inReach(player) || affection > 0) return false;
      leanLeft = player.x < pose.x || (player.x === pose.x && player.y === pose.y);
      affection = 2800;
      return true;
    },
    setSight(visible: ReadonlySet<string>) {
      sight = visible;
    },
    get restingOn() {
      return seen() && !pose.running ? pose.perch : undefined;
    },
    update(delta: number, player: Point, reduced: boolean, active: boolean, canPlayTag = false) {
      const tick = active ? Math.min(delta, 100) : 0;
      affection = Math.max(0, affection - tick);
      // Allow time to hear the invitation. Never halt a running cat to
      // create a prompt, even if he crosses the archivist's own tile.
      if (inReach(player)) waiting += tick;
      else waiting = 0;
      const stay = affection > 0 || (waiting > 0 && waiting < 8500);
      // A pause or a cuddle ends the trail. His route clock stops for
      // both, so it can't expire a footstep on its own while we wait.
      if (stay || !active) route.forgetStep();
      const inTag = pose.tag !== undefined;
      pose = route.update(stay ? 0 : tick, player, reduced, canPlayTag && active && !stay);
      const { x, y, perch, support, elevation, jump } = pose;
      const visible = seen();
      purr.update(x - player.x, y - player.y, visible && active, Math.min(1, affection / 650));
      shadow.setVisible(visible);
      cat.setVisible(visible);
      if (!visible) return;
      // The archivist can walk behind the cart and raise its painted face.
      // Only follow that exact prop while perched or jumping on or off it.
      const seat = support && furniture.find((item) =>
        item.x === (support.x + 0.5) * TILE_SIZE && item.y === (support.y + 0.5) * TILE_SIZE,
      );
      // Come around the outside of the boot. A straight north/south
      // approach would send him across the archivist's face in projection.
      const spring = pose.tag === undefined ? 0 : Math.sin(Math.PI * pose.tag);
      const direction = STEP_DELTAS[pose.facing];
      const comingDown = direction.y === 1;
      const depth = pose.tag !== undefined && (!comingDown || spring > 0.88)
        ? 10.5 : Math.max(3, seat?.depth ?? 0);
      if (cat.depth !== depth + 0.2) {
        shadow.setDepth(depth + 0.1);
        cat.setDepth(depth + 0.2);
      }
      // Leave room at the archivist's feet when they share a tile.
      const atFeet = x === player.x && y === player.y && !pose.running;
      const lane = direction.y ? -(28 + (comingDown ? 76 * (1 - spring) : 0)) : direction.x * 49;
      const u = (x + 0.5) * TILE_SIZE + lane * spring + (atFeet ? 33 : 0);
      const v = (y + 0.5) * TILE_SIZE + 17 - (perch ? height[perch] * elevation : 0)
        + (direction.y * TILE_SIZE + 34) * spring;
      const t = jump === null ? 0 : Math.min(1, Math.max(0, (jump - 0.12) / 0.8));
      const air = 4 * t * (1 - t);
      shadow.setPosition(u, v).setScale(1 - 0.38 * air).setAlpha(0.52 - 0.3 * air);
      const nuzzle = reduced ? 4 : Math.floor((1 - affection / 2800) * 8);
      cat.setPosition(u, v - 42 * air)
        .setFrame(affection > 0 ? 56 + nuzzle : frame(pose))
        .setFlipX(affection > 0 ? leanLeft : pose.facing === 'left');
      return !inTag && pose.tag !== undefined;
    },
    destroy() {
      purr.destroy();
      cat.destroy();
      shadow.destroy();
    },
  };
}
