import type { Scene } from 'phaser';
import { STEP_DELTAS } from '../player/playerContract';
import { TILE_SIZE } from '@/config/gameConfig';
import { isNarrationBusy } from '@/utils/speech';
import { playCue } from '../audio/AudioDirector';
import type { Player } from '../entities/Player';
import type { GeneratedExpedition, Point } from '../expeditions';
import { PET_DURATION_MS } from './cast';
import { createHavenRoute, type HavenPose } from './havenRoutes';
import { characterLight, celTints, paintLight } from './characterLight';
import type { RuinLight } from './scenery';
import { createHavenPurr } from './havenPurr';

const key = 'lamplight-haven';
const meow = 'lamplight-haven-meow';
// On the second stroke, the trill swells as the spoken “purrs” trails off.
const meowAtRemainingMs = PET_DURATION_MS - 1600;
const height = { returnCart: 38, armchair: 21, terminal: 27 };

export function preloadHaven(scene: Scene) {
  if (!scene.textures.exists(key)) {
    scene.load.spritesheet(key, '/lamplight/objects/haven.png',
      { frameWidth: 128, frameHeight: 128 }, { responseType: 'blob', timeout: 2500 });
  }
  if (!scene.cache.audio.exists(meow)) {
    scene.load.audio(meow, ['/lamplight/haven/meow.ogg', '/lamplight/haven/meow.mp3'], undefined,
      { responseType: 'arraybuffer', timeout: 2500 });
  }
}

function playMeow(scene: Scene) {
  if (globalThis.document && (document.hidden || !document.hasFocus())) return;
  try {
    if (scene.cache.audio.exists(meow)) playCue(scene, meow, isNarrationBusy() ? 0.3 : 0.44);
  } catch {
    // A lost sound device must never interrupt the gesture.
  }
}

function frame({ running, blink, facing, phase, jump, tag }: HavenPose) {
  if (!running) return blink ? 7 : Math.floor(phase * 7);
  const row = facing === 'down' ? 2 : facing === 'up' ? 3 : 1;
  if (tag !== undefined) return 8 * (row + 3) + Math.floor(tag * 8);
  return 8 * (jump === null ? row : row + 3) + Math.floor(phase * 8);
}

/** Canvas ignores sprite tints. Reuse one pose-sized mask, shaded in the
 * original sheet orientation and flipped together with the sprite. */
function canvasLight(scene: Scene, cat: Phaser.GameObjects.Sprite) {
  const sheet = cat.texture.getSourceImage();
  if (!(sheet instanceof HTMLImageElement || sheet instanceof HTMLCanvasElement)) return;
  const mask = scene.textures.createCanvas(key + '-light', cat.frame.width, cat.frame.height);
  if (!mask) return;
  // Hidden sprites can already have been sorted before Haven comes into sight.
  const wash = scene.add.image(0, 0, mask).setVisible(false).setDepth(cat.depth + 0.01)
    .setDisplaySize(cat.displayWidth, cat.displayHeight).setOrigin(cat.originX, cat.originY);
  wash.once('destroy', () => scene.textures.remove(mask.key));
  let lastFrame: Phaser.Textures.Frame | undefined;
  let lastLight: ReturnType<typeof characterLight> | undefined;
  return {
    wash,
    update(light: ReturnType<typeof characterLight>) {
      wash.setVisible(true).setPosition(cat.x, cat.y).setFlipX(cat.flipX);
      const depth = cat.depth + 0.01;
      if (wash.depth !== depth) wash.setDepth(depth);
      const dx = cat.flipX ? -light.dx : light.dx;
      if (cat.frame === lastFrame && lastLight?.dx === dx && lastLight.dy === light.dy &&
        lastLight.tint === light.tint && lastLight.exposure === light.exposure) return;
      lastFrame = cat.frame;
      lastLight = { ...light, dx };
      paintLight(mask.getContext(), sheet, cat.frame, lastLight);
    },
  };
}

/** A local inhabitant, independent of mission placement, collision and focus. */
export function createHaven(
  scene: Scene,
  world: GeneratedExpedition,
  furniture: readonly Pick<Phaser.GameObjects.Image, 'x' | 'y' | 'depth'>[],
  archivist?: Pick<Player, 'petHaven' | 'petPose'> & Partial<Pick<Player, 'bearer'>>,
  lights?: readonly RuinLight[],
) {
  if (!scene.textures.exists(key)) return;
  const route = createHavenRoute(world);
  const purr = createHavenPurr(scene);
  const shadow = scene.add.ellipse(0, 0, 44, 13, 0x100d1b, 0.52).setDepth(3.1).setVisible(false);
  const cat = scene.add.sprite(0, 0, key).setDisplaySize(69, 69).setOrigin(0.5, 0.88).setDepth(3.2).setVisible(false);
  const fallback = lights && !('gl' in scene.game.renderer) ? canvasLight(scene, cat) : undefined;
  let sight: ReadonlySet<string> = new Set();
  let pose = route.update(0, world.spawn);
  let lastStep = world.spawn;
  let waiting = 0;
  let affection = 0;
  let leanLeft = false;
  // The grid's movement callback can update sight before Phaser paints.
  const seen = () => sight.has(Math.round(pose.x) + ',' + Math.round(pose.y));
  const open = (x: number, y: number) => world.cells[y]?.[x]?.walkable &&
    !world.entities.some((item) => item.blocksMovement && item.position.x === x && item.position.y === y);
  function approachSide(player: Point) {
    if (player.x === pose.x && player.y !== pose.y) {
      // The boots land beside Haven, so clear that row first. If both
      // sides are alike, keep the approach clear of shelves too.
      for (const y of [pose.y, player.y]) {
        const left = open(pose.x - 1, y), right = open(pose.x + 1, y);
        if (left && !right) return 1; // stand on the left, reach right
        if (right && !left) return -1;
      }
    }
    return -1;
  }
  const inReach = (player: Point) => {
    if (pose.running || !seen()) return false;
    const dx = Math.abs(pose.x - player.x), dy = Math.abs(pose.y - player.y);
    if (dx > 1 || dy > 1) return false;
    // The glove reaches from the side. Leave space for the boots on
    // Haven's row, even if the other half of a diagonal is walkable.
    if (dx && dy) return open(player.x, pose.y);
    if (dy && pose.perch) return open(pose.x - 1, pose.y) || open(pose.x + 1, pose.y);
    return true;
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
      const { x, y, perch } = pose;
      if (archivist && !archivist.petHaven({ x, y }, perch ? height[perch] : 0, approachSide(player))) return false;
      leanLeft = player.x < x || (player.x === x && player.y === y);
      affection = PET_DURATION_MS;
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
      const contact = archivist?.petPose;
      const previous = affection;
      affection = archivist ? (contact ? PET_DURATION_MS - contact.elapsed : 0) : Math.max(0, affection - tick);
      // Follow the pose clock. Walking away or opening a menu cancels the gesture.
      const secondStroke = previous > meowAtRemainingMs && affection <= meowAtRemainingMs && affection > 0;
      if (secondStroke && active && inReach(player)) playMeow(scene);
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
      if (!visible) {
        fallback?.wash.setVisible(false);
        return;
      }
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
      // Scratch behind the ear. Let the tilted head occlude the fingers,
      // while the paw shadow stays anchored to its actual support.
      const catDepth = contact ? 11 : depth + 0.2;
      if (shadow.depth !== depth + 0.1) shadow.setDepth(depth + 0.1);
      if (cat.depth !== catDepth) cat.setDepth(catDepth);
      // Leave room at the archivist's feet when they share a tile.
      const atFeet = x === player.x && y === player.y && !pose.running;
      const lane = direction.y ? -(28 + (comingDown ? 76 * (1 - spring) : 0)) : direction.x * 49;
      let u = (x + 0.5) * TILE_SIZE + lane * spring + (atFeet ? 33 : 0);
      let v = (y + 0.5) * TILE_SIZE + 17 - (perch ? height[perch] * elevation : 0)
        + (direction.y * TILE_SIZE + 34) * spring;
      if (contact) {
        leanLeft = contact.side === 1;
        // On the floor he leans into the hand. On furniture the
        // archivist comes to him, so his paws never slide off a perch.
        if (!perch) {
          u += (contact.paws.x - u) * contact.reach;
          v += (contact.paws.y - v) * contact.reach;
        }
      }
      const t = jump === null ? 0 : Math.min(1, Math.max(0, (jump - 0.12) / 0.8));
      const air = 4 * t * (1 - t);
      shadow.setPosition(u, v).setScale(1 - 0.38 * air).setAlpha(0.52 - 0.3 * air);
      const nuzzle = reduced ? 4 : Math.floor((1 - affection / PET_DURATION_MS) * 8);
      // While waiting for a hand, the route clock is stopped. Let him
      // breathe and give the reader the slow blink June promised.
      const resting = waiting % 3800;
      const idle = reduced ? 0 : resting >= 1920 && resting < 2320 ? 7 : Math.floor(resting * 7 / 3800);
      cat.setPosition(u, v - 42 * air)
        .setFrame(affection > 0 ? 56 + nuzzle : !pose.running && (reduced || stay) ? idle : frame(pose))
        .setFlipX(affection > 0 ? leanLeft : pose.facing === 'left');
      if (lights) {
        const glow = characterLight('library', 'wood', { x: u, y: cat.y - 26 }, lights, archivist?.bearer?.lamp);
        if (fallback) fallback.update(glow);
        else cat.setTint(...celTints(glow, cat.flipX));
      }
      return !inTag && pose.tag !== undefined;
    },
    destroy() {
      purr.destroy();
      fallback?.wash.destroy();
      cat.destroy();
      shadow.destroy();
    },
  };
}
