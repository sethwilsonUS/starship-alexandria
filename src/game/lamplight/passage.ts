import type { Scene } from 'phaser';
import { SHIP_ART, type ShipDeck } from './ship';

export const PASSAGE_LIGHTS = [
  { x: 366, y: 213, color: 0xffb768, radius: 416, intensity: 0.76 },
  { x: 1074, y: 213, color: 0xffb768, radius: 416, intensity: 0.76 },
  { x: 720, y: 399, color: 0x9bdeff, radius: 326, intensity: 0.52 },
];

const hulls = [
  { x: 516, y: 221, width: 224, speed: 0, color: 0xeac275 },
  { x: 771, y: 273, width: 299, speed: 17, color: 0xd17639 },
  { x: 974, y: 293, width: 153, speed: -29, color: 0x63cbb5 },
];

export function fleetPositions(elapsedMs: number, reduced: boolean) {
  // The school ship holds formation, drifting slowly against the Earth.
  // The tug and carrier pass each other and wrap beyond the widest view.
  const t = reduced ? 0 : elapsedMs / 1000;
  const span = SHIP_ART.width + 400;
  const left = SHIP_ART.left - 200;
  return hulls.map(({ x, y, speed }) => ({
    x: speed ? left + (((x - left + t * speed) % span) + span) % span : x + 31 * Math.sin(t / 32),
    y: y + 11 * Math.sin(t * (speed || 3) / 120),
  }));
}

export type PassageView = ReturnType<typeof createPassage>;

/** A partial download still shows the window, two marked doors and moving
 * hulls. The projection matches the handoff from the Cycles camera. */
function drawPassage(scene: Scene) {
  const g = scene.add.graphics().setDepth(0);
  const { left, width, top, height } = SHIP_ART;
  g.fillStyle(0x253342).fillRect(left, 414, width, height);
  g.fillStyle(0x805340).fillRect(left, 524, width, height);
  g.fillStyle(0x183453).fillRect(left, 599, width, 118);
  g.fillStyle(0xdca451);
  for (const y of [414, 420, 520, 600, 710]) g.fillRect(left, y, width, 5);
  for (const side of [-1, 1]) {
    const x = 720 + side * 607;
    const lamp = 720 + side * 354;
    g.fillStyle(0x0e2737).fillRect(lamp - 5, top, 10, 414 - top);
    g.fillStyle(0xfde4a5).fillCircle(lamp, 213, 16);
    g.fillStyle(0x142938).fillRoundedRect(x - 110, 274, 220, 386, 53);
    g.lineStyle(6, 0xd19851).strokeRoundedRect(x - 102, 282, 204, 370, 50);
    g.lineStyle(4, 0x9df8eb).lineBetween(x, 318, x, 650);
    g.fillStyle(0xffe5aa).fillCircle(x - 20, 460, 8).fillCircle(x + 20, 460, 8);
    for (const offset of [0, 16, 32]) {
      const dx = x - (121 + offset) * side;
      g.lineStyle(4, 0xffd288).lineBetween(dx, 639, dx + 16 * side, 652)
        .lineBetween(dx + 16 * side, 652, dx, 665);
    }
  }
  return g;
}

/** A visit owns the pending decodes and registered textures. Reopening a door
 * only changes visibility. A late response cannot replace a different room. */
export function createPassage(scene: Scene, phase: ShipDeck['phase']) {
  const layer = scene.add.layer().setDepth(-1);
  const find = scene.add.graphics().setDepth(4);
  // Draw the find separately from the glass. A still frame has the same
  // silver lip and rows of dimples, even if the sky fails to download.
  find.fillStyle(0x8bdbff, .16).fillCircle(0, 0, 30);
  find.fillStyle(0x17283e).fillRoundedRect(-12, -14, 24, 29, 8);
  find.fillStyle(0x8caaca).fillRoundedRect(-10, -12, 20, 24, 7);
  find.fillStyle(0xdaeeff).fillRoundedRect(-9, -12, 11, 24, 6);
  find.fillStyle(0x465773);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) find.fillCircle(-6 + col * 4, -6 + row * 5, 1.25);
  }
  find.fillStyle(0xffefb8).fillRoundedRect(-13, 8, 26, 5, 2);
  find.fillStyle(0x30405a).fillEllipse(0, 13, 22, 4);
  layer.add(find);
  const fallback = drawPassage(scene);
  layer.add(fallback);
  const ships = hulls.map(({ width, color }, i) => {
    const shape = scene.add.graphics();
    shape.fillStyle(0x142438).fillRoundedRect(-width * .46, -13, width * .92, 27, 12);
    shape.fillStyle(color).fillRoundedRect(-width * .38, -22, width * .52, 21, 8);
    for (let j = 0; j < 7; j++) shape.fillStyle(0xd9ffff).fillRect(width * (j * .08 - .28), -5, 6, 5);
    const ship = scene.add.container(0, 0, shape).setDepth(-4 + i);
    layer.add(ship);
    return ship;
  });
  let disposed = false;
  let detailed = false;
  const pending = new Set<HTMLImageElement>();
  const textures: string[] = [];
  function load(
    key: string, path: string, width: number, height: number, show: (image: HTMLImageElement) => void,
  ) {
    const image = new Image();
    pending.add(image);
    image.src = path;
    image.decode().then(() => {
      if (disposed || image.naturalWidth !== width || image.naturalHeight !== height) return;
      textures.push(key);
      show(image);
    }).catch(() => {
      // An incomplete or unavailable plate leaves the previous layer visible.
    }).finally(() => pending.delete(image));
  }

  const base = 'ship-passage-' + phase;
  const high = base + '-detail';
  const atlas = 'ship-passage-fleet';
  let plate: Phaser.GameObjects.Image | undefined;
  let highRequested = false;
  function setDetail(enabled: boolean) {
    detailed = enabled;
    if (!plate || disposed) return;
    if (enabled && !highRequested) {
      highRequested = true;
      load(high, '/graphics/passage/' + phase + '.webp', 3942, 2214, (image) => {
        if (scene.textures.addImage(high, image)) setDetail(detailed);
      });
    }
    plate.setTexture(enabled && scene.textures.exists(high) ? high : base)
      .setDisplaySize(SHIP_ART.width, SHIP_ART.height);
  }
  load(base, '/lamplight/passage/' + phase + '.webp', SHIP_ART.width, SHIP_ART.height, (image) => {
    if (!scene.textures.addImage(base, image)) return;
    plate = scene.add.image(720, 432, base);
    layer.add(plate);
    fallback.destroy();
    setDetail(detailed);
  });
  load(atlas, '/lamplight/passage/fleet.webp', 1344, 192, (image) => {
    if (!scene.textures.addSpriteSheet(atlas, image, { frameWidth: 448, frameHeight: 192 })) return;
    ships.forEach((ship, index) => {
      ship.removeAll(true);
      ship.add(scene.add.image(0, 0, atlas, index).setScale(hulls[index].width / 448));
    });
  });

  return {
    setDetail,
    setVisible: (visible: boolean) => layer.setVisible(visible),
    update(elapsedMs: number, reduced: boolean, unseen: boolean) {
      const t = reduced ? 0 : elapsedMs / 1000;
      find.setVisible(unseen).setPosition(818, 470 + 5 * Math.sin(t)).setRotation(.3 + t * .46);
      fleetPositions(elapsedMs, reduced).forEach(({ x, y }, i) => ships[i].setPosition(x, y));
    },
    destroy() {
      disposed = true;
      for (const image of pending) image.removeAttribute('src');
      pending.clear();
      for (const key of textures) if (scene.textures.exists(key)) scene.textures.remove(key);
    },
  };
}
