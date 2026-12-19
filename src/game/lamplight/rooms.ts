import type { Scene } from 'phaser';
import type { ShipRoomId } from './shipStops';
import { SHIP_INTERIORS } from './shipStops';
import { SHIP_ART, type ShipDeck } from './ship';
import { castSheet, npcFrame } from './cast';
import { LitCharacter } from './bearer';

export const cabinCrew = {
  pantry: { id: 'nessa', x: 500, y: 504 },
  armory: { id: 'otis', x: 920, y: 504 },
  workshop: { id: 'red', x: 440, y: 504 },
  bridge: { id: 'venn', x: 440, y: 504 },
};
type Room = Exclude<ShipRoomId, 'archive' | 'passage'>;

export const roomLights = [
  { x: 430, y: 392, color: 0xffbb69, radius: 296, intensity: 0.85 },
  { x: 975, y: 386, color: 0x97dcff, radius: 316, intensity: 0.67 },
];

function fallback(scene: Scene, room: Room) {
  const g = scene.add.graphics();
  const { left, width } = SHIP_ART;
  const base = SHIP_INTERIORS[room].floor.top - 42;
  g.fillStyle(0x163349).fillRect(left, 324, width, base - 324);
  g.fillStyle(0x604335).fillRect(left, base, width, 750);
  for (let y = base; y < 1088; y += 36) g.lineStyle(2, 0x482e27).lineBetween(left, y, left + width, y);
  g.fillStyle(0xd9a551).fillRect(left, base, width, 4);
  for (const { id, approach, actions } of SHIP_INTERIORS[room].stops) {
    const { x, y } = approach;
    if (id === 'fleet') continue;
    if (id === 'folding-table' || actions.length > 1 || id === 'red' || id === 'cart') {
      const w = id === 'folding-table' ? 340 : 222;
      g.fillStyle(0x352132).fillRoundedRect(x - w / 2, y - 185, w, 112, 14);
      g.fillStyle(0x895039).fillRoundedRect(x - w / 2, y - 190, w, 90, 12);
      g.lineStyle(4, 0xd5a466).strokeRoundedRect(x - w / 2, y - 190, w, 90, 12);
    } else {
      g.fillStyle(0x0b1d33).fillRoundedRect(x - 80, y - 285, 160, 245, 38);
      g.lineStyle(6, 0xe1ac5f).strokeRoundedRect(x - 80, y - 285, 160, 245, 38);
      g.lineStyle(3, 0x8bf3e5).lineBetween(x, y - 274, x, y - 50);
      g.fillStyle(0xffe3a7).fillCircle(x + 16, y - 140, 7);
    }
  }
  return g;
}

export type Cabin = ReturnType<typeof createCabin>;

/** Load only on first entry. A room owns its pending decodes and layer
 * until beam-down, including its optional high-resolution replacement. */
export function createCabin(scene: Scene, room: Room, phase: ShipDeck['phase']) {
  const layer = scene.add.layer().setDepth(-1);
  const basic = fallback(scene, room);
  layer.add(basic);
  const pending = new Set<HTMLImageElement>();
  const keys: string[] = [];
  let closed = false;
  let detail = false;
  let requested = false;
  let actor: LitCharacter | undefined;
  let plate: Phaser.GameObjects.Image | undefined;
  const base = 'cabin-' + room, high = base + '-detail';

  function load(key: string, url: string, width: number, height: number,
    onReady: () => void, frame?: { frameWidth: number; frameHeight: number }) {
    const image = new Image();
    pending.add(image);
    image.src = url;
    image.decode().then(() => {
      if (closed || image.naturalWidth !== width || image.naturalHeight !== height) return;
      const added = frame ? scene.textures.addSpriteSheet(key, image, frame) : scene.textures.addImage(key, image);
      if (added) {
        keys.push(key);
        onReady();
      }
    }, () => { /* A missing image leaves the painted fallback and controls usable. */ })
      .finally(() => pending.delete(image));
  }

  function setDetail(enabled: boolean) {
    detail = enabled;
    if (closed || !plate) return;
    if (enabled && !requested) {
      requested = true;
      load(high, '/graphics/' + room + '/interior.webp', 3942, 2214, () => setDetail(detail));
    }
    plate.setTexture(enabled && scene.textures.exists(high) ? high : base)
      .setDisplaySize(SHIP_ART.width, SHIP_ART.height);
  }
  load(base, '/lamplight/' + room + '/interior.webp', SHIP_ART.width, SHIP_ART.height, () => {
    plate = scene.add.image(720, 432, base);
    layer.add(plate);
    basic.destroy();
    setDetail(detail);
  });
  const wash = scene.add.graphics().setDepth(1);
  const tint = { sunrise: 0xffb549, sunset: 0xff8659, day: 0xefeaff, night: 0x173b73 }[phase];
  wash.fillStyle(tint, phase === 'night' ? .14 : phase === 'day' ? 0 : .045)
    .fillRect(SHIP_ART.left, SHIP_ART.top, SHIP_ART.width, SHIP_ART.height);
  layer.add(wash);

  const person = room === 'lending' ? null : cabinCrew[room];
  if (person) {
    const { key, url, frame } = castSheet(person.id);
    load(key, url, 1152, 768, () => {
      const group = scene.add.container(person.x, person.y).setDepth(7);
      layer.add(group);
      actor = new LitCharacter(group, 0, 129, key);
    }, frame);
  }
  const ships: Phaser.GameObjects.Image[] = [];
  if (room === 'bridge') {
    const key = 'bridge-fleet';
    load(key, '/lamplight/passage/fleet.webp', 1344, 192, () => {
      for (const [i, x, y, width] of [[0, 715, 182, 217], [1, 928, 271, 260], [2, 1104, 179, 130]]) {
        const ship = scene.add.image(x, y, key, i).setDepth(-1).setScale(width / 448);
        layer.add(ship);
        ships.push(ship);
      }
    }, { frameWidth: 448, frameHeight: 192 });
  }
  return {
    setDetail,
    setVisible(visible: boolean) { layer.setVisible(visible); },
    update(elapsed: number, reduced: boolean) {
      if (actor && person) {
        actor.sprite.setFrame(npcFrame(person.id, elapsed, reduced));
        actor.illuminate(phase, 'wood', roomLights);
      }
      ships.forEach((ship, i) => { ship.y = [182, 271, 179][i] + (reduced ? 0 : 6 * Math.sin(i + elapsed / 6300)); });
    },
    destroy() {
      closed = true;
      for (const image of pending) image.removeAttribute('src');
      pending.clear();
      for (const key of keys) if (scene.textures.exists(key)) scene.textures.remove(key);
    },
  };
}
