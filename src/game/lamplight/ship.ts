import type { GameObjects, Scene } from 'phaser';
import { createLightLoop, createOrbit, preloadOrbit } from './orbit.mjs';

/** Logical pixels in the 1440 × 864 perspective painting, measured at the feet. */
export const SHIP_ART = { left: -448, top: -224, width: 2336, height: 1312 } as const;
// Leave enough room for the wren above the shelves and the wider floor
// below. Stop zooming out before reaching the edges of the painted frame.
export function interiorZoom(width: number, height: number, density: number, displayHeight = 864) {
  // At high page zoom, wrapped controls can take a third of the window.
  // Leave painted floor below the feet even at the front of the room.
  const limit = displayHeight < 400 ? 780 : displayHeight < 520 ? 1040 : SHIP_ART.height;
  return Math.max(density * 0.9, width / SHIP_ART.width, height / limit);
}

export const SHIP_CENTER = { x: 720, y: 660 } as const;
export const SHIP_PAD = { x: 1200, y: 610 } as const;
export const SHIP_TERMINAL = { x: 228, y: 604 } as const;
export const SHIP_WALK = { left: 218, right: 1270, top: 554, bottom: 818 } as const;

/**
 * The back of the rug is only 36px in front of the crew. Walk in a
 * shallow arc around their workspaces so the hood clears both faces.
 * Project only the soles. Station ranges, destinations and travel times
 * remain in deck coordinates. This is linear in y and always monotone.
 */
export function deckFootY(x: number, y: number, crew: readonly { x: number }[], inverse = false) {
  const front = 631;
  if (y >= front) return y;
  let distance = Infinity;
  for (const person of crew) distance = Math.min(distance, Math.abs(person.x - x));
  if (distance >= 142) return y;
  const t = Math.min(1, (142 - distance) / 107);
  const compression = 1 - (48 / (front - SHIP_WALK.top)) * t * t * (3 - 2 * t);
  return front - (front - y) * (inverse ? 1 / compression : compression);
}

/**
 * Frame the stained glass above the usual walk. A short ultrawide window
 * can fit the floor or the high vault, so let the player look up by walking
 * towards the shelves. The camera stays still on a normal desktop.
 */
export function deckCenterY(
  height: number,
  feet: number = SHIP_WALK.bottom,
  displayHeight = 0,
  rose = false,
  floorBottom: number = SHIP_WALK.bottom,
) {
  const preferred = Math.min(432, height / 2 + (rose ? -44 : 52));
  // On a narrow, magnified desktop the controls wrap onto a second row.
  const compact = displayHeight > 0 && displayHeight < 400;
  const dock = height * Math.min(height > 864 || compact ? 0.32 : 0.16, 98 / Math.max(1, displayHeight));
  // Let the camera follow a fraction of the walk. If it travels faster
  // than the feet, walking towards the shelves looks like walking away.
  // Keep the familiar framing at the worktables. The new foreground
  // aisle can extend below that frame, especially on a panoramic display.
  const stillFloor = compact ? 0 : 716 - Math.max(0, 864 - height);
  const floor = Math.max(stillFloor, feet + (floorBottom - feet) * 0.08);
  const bottomLimit = SHIP_ART.top + SHIP_ART.height - height / 2;
  return Math.min(bottomLimit, Math.max(preferred, floor + 16 + dock - height / 2));
}

/** Follow the shot until the archivist would leave it. Even during a resize,
 * reserve his full silhouette from 120 above the anchor to 16 below it. */
export function departureCenter(
  shot: { x: number; y: number },
  actor: { x: number; y: number },
  camera: { width: number; height: number; zoom: number },
) {
  const dx = Math.max(0, camera.width / (2 * camera.zoom) - 70);
  const dy = Math.max(0, camera.height / (2 * camera.zoom) - 68);
  return {
    x: Math.max(actor.x - dx, Math.min(actor.x + dx, shot.x)),
    y: Math.max(actor.y - 52 - dy, Math.min(actor.y - 52 + dy, shot.y)),
  };
}

const BASE = '/lamplight/ship/';
export const SHIP_PHASES = ['sunrise', 'day', 'sunset', 'night'] as const;
export const SHIP_ROOMS = ['hearth', 'garden', 'orrery', 'rose'] as const;
type Room = (typeof SHIP_ROOMS)[number];
type Phase = (typeof SHIP_PHASES)[number];
const WREN = 'meridian-wren';
const STEAM = 'meridian-steam';
const EARTHSHINE = 'meridian-earthshine';
const SKY = 'meridian-orbit-';
const DECK = 'meridian-deck-';
const WINGS = 'meridian-wings';
const BRIDGE = 'meridian-bridge';
const CROWN = 'meridian-crown';
const CASE = 'meridian-case';
const FOLIOS = 'meridian-folios';
const BINDING = 'meridian-binding';
const HALO = 'meridian-halo';
const TAU = Math.PI * 2;
// The mesh and atlas share this order, independent of the order of recovery.
export const SHIP_SOCKETS = [
  [720, 300],
  [703, 300],
  [737, 300],
  [686, 300],
  [754, 300],
  [669, 300],
  [771, 300],
  [720, 359],
  [703, 359],
  [737, 359],
  [686, 359],
  [754, 359],
  [670, 359],
  [770, 359],
  [670, 417],
  [687, 417],
  [753, 417],
  [770, 417],
  [720, 417],
  [703, 417],
  [737, 417],
] as const;

// Leave the centre of the last row open between two books for Hope,
// volume 19 in the film. Close the row at its outer edges.
export const SHIP_BINDINGS = [
  ...SHIP_SOCKETS.slice(0, 14),
  ...[15, 19, 20, 16, 18, 14, 17].map((i) => SHIP_SOCKETS[i]),
] as const;
export const SHIP_BAY_SIZE = SHIP_BINDINGS.length;

// Rotate within each tier. The first volume matches the teal transit cover
// and its compass seal. Keep the spine and cover in sync on every shelf.
export function shipFolio(slot: number, bay: number) {
  const span = 7;
  const first = slot - (slot % span);
  // A plum spine and an umber one flank the teal compass in the film.
  const offset = first === 14 ? [3, 0, 1, 4, 5, 6, 2][slot - first] : slot - first + 1;
  const spine = first + ((offset + bay * 5) % span);
  return { spine, cover: spine % 6 };
}

// Centres of the visible windows in the port drum and the vaulted reading
// gallery. Mirror these across the room, leaving the roof and ribs dark.
const READING_WINDOWS = [
  [264, 221],
  [251, 225],
  [236, 229],
  [217, 232],
  [198, 233],
  [179, 258],
  [156, 262],
  [132, 267],
  [108, 272],
  [84, 278],
] as const;

function count(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

/** There is always one browsable bay, including the empty library. */
export function shipBayCount(collected: number): number {
  return Math.max(1, Math.ceil(count(collected) / SHIP_BAY_SIZE));
}

export function shipBayFill(collected: number, index: number): number {
  if (!Number.isInteger(index) || index < 0) return 0;
  return Math.min(SHIP_BAY_SIZE, Math.max(0, count(collected) - index * SHIP_BAY_SIZE));
}

/** The physical archive follows the collection even while browsing earlier bays. */
export function shipView(collected: number) {
  const pages = count(collected);
  const fullBays = Math.floor(pages / SHIP_BAY_SIZE);
  const room: Room = fullBays >= 5 ? 'rose' : fullBays >= 2 ? 'orrery' : pages >= 12 ? 'garden' : 'hearth';
  return {
    room,
    phase: SHIP_PHASES[Math.floor(pages / 3) % SHIP_PHASES.length],
    manuscript: pages >= 7,
    port: fullBays >= 1,
    starboard: fullBays >= 2,
    bridge: fullBays >= 4,
    dome: fullBays >= 7,
    // Light the first window with the eighth full bay, then one per pair.
    lamps: Math.min(READING_WINDOWS.length * 2, Math.max(0, Math.floor((fullBays - 6) / 2))),
  };
}

export function describeShip(collected: number, visible?: { room: Room; phase: Phase }): string {
  const view = shipView(collected);
  const sky = {
    sunrise: 'Sunrise spills across the wood floor from the left.',
    day: 'Daylight illuminates the blue curve of Earth.',
    sunset: 'A red sunset shines through the windows on the right.',
    night: 'A blue-green aurora rises over the dark Earth.',
  };
  const rooms = {
    hearth: 'A clockwork wren perches above the first shelves against the curve of Earth.',
    garden: 'Flowers trail over the balcony on either side of the clockwork wren.',
    orrery: 'Two towers of books frame a brass dial with a clockwork wren at its heart.',
    rose: 'A rose window of red, blue and gold glass surrounds the clockwork wren above the shelves.',
  };
  const lines = [
    sky[visible?.phase ?? view.phase],
    rooms[visible?.room ?? view.room],
    'There’s open floor between the reading desk in the left alcove and the transporter in the right bay. The glass passage opens to the left below the desk. Kit Finch works at the table left of the shelves. Felix Moss keeps the table on the right. Press E within reach to talk.',
  ];
  if (view.manuscript) lines.push('A restored manuscript glows in a glass case.');
  if (view.dome) lines.push('The Dome of the Index rises beside the port gallery beyond the left window.');
  else if (view.bridge) lines.push('A vaulted bridge links the two galleries.');
  else if (view.starboard) lines.push('Two domed galleries frame the view of Earth.');
  else if (view.port) lines.push('A domed gallery extends beyond the left window.');
  if (view.lamps) lines.push(`${view.lamps} reading ${view.lamps === 1 ? 'lamp is' : 'lamps are'} lit.`);
  return lines.join(' ');
}

export function roomName(room: Room, phase: Phase) {
  return room === 'hearth' ? phase : room + '-' + phase;
}

/** Queue only the two large plates for this visit. The beam animation
 * usually hides the transfer. ShipScene.preload handles old saves whose
 * fragment IDs change when reconciled against the current catalogue. */
export function preloadRoom(scene: Scene, collected: number, timeout = 0) {
  const { phase, room } = shipView(collected);
  const deck = roomName(room, phase);
  let queued = false;
  for (const [key, file] of [
    [SKY + phase, 'orbit-' + phase],
    [DECK + deck, 'deck-' + deck],
  ]) {
    if (!scene.textures.exists(key)) {
      scene.load.image(key, BASE + file + '.webp', { responseType: 'blob', timeout });
      queued = true;
    }
  }
  return queued;
}

type Gallery = { room: Room; phase: Phase };

function isLoaded(scene: Scene, { room, phase }: Gallery) {
  return scene.textures.exists(SKY + phase) && scene.textures.exists(DECK + roomName(room, phase));
}

function loadedRoom(scene: Scene) {
  for (const room of SHIP_ROOMS) {
    for (const phase of SHIP_PHASES) {
      if (isLoaded(scene, { room, phase })) return { room, phase };
    }
  }
}

function roomForVisit(scene: Scene, wanted: Gallery) {
  // TextureManager is shared across restarts. If a later download fails,
  // the previous intact pair still has the same projection and sockets.
  const view = isLoaded(scene, wanted) ? wanted : (loadedRoom(scene) ?? wanted);
  const deckKey = DECK + roomName(view.room, view.phase);
  for (const key of scene.textures.getTextureKeys()) {
    if ((key.startsWith(SKY) && key !== SKY + view.phase) || (key.startsWith(DECK) && key !== deckKey)) {
      scene.textures.remove(key);
    }
  }
  return { ...view, deckKey };
}

export function preloadShip(scene: Scene, collected = 0): void {
  function webp(key: string, name: string) {
    if (!scene.textures.exists(key)) scene.load.image(key, BASE + name + '.webp');
  }
  preloadOrbit(scene);
  preloadRoom(scene, collected);
  if (!scene.textures.exists(WREN)) {
    scene.load.spritesheet(WREN, BASE + 'wren.webp', { frameWidth: 168, frameHeight: 168 });
  }
  if (!scene.textures.exists(EARTHSHINE)) {
    scene.load.spritesheet(EARTHSHINE, BASE + 'earthshine.webp', { frameWidth: 208, frameHeight: 168 });
  }
  if (!scene.textures.exists(STEAM)) {
    scene.load.spritesheet(STEAM, BASE + 'steam.webp', { frameWidth: 48, frameHeight: 72 });
  }
  webp(WINGS, 'wings');
  webp(BRIDGE, 'bridge');
  webp(CROWN, 'crown');
  webp(CASE, 'case');
  if (!scene.textures.exists(BINDING)) {
    scene.load.spritesheet(BINDING, BASE + 'binding.png', { frameWidth: 98, frameHeight: 126 });
  }
  if (!scene.textures.exists(FOLIOS)) {
    scene.load.spritesheet(FOLIOS, BASE + 'folios.png', { frameWidth: 16, frameHeight: 48 });
  }
}

function prepareHalo(scene: Scene, color: number): string {
  // Canvas skips vertex tints, so only WebGL can share a single white mask.
  const webgl = 'gl' in scene.game.renderer;
  const key = webgl ? HALO : HALO + '-' + color;
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, 128, 128)!;
  const context = t.getContext();
  const radial = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  const rgb = webgl ? '255,255,255' : [color >> 16, (color >> 8) & 255, color & 255].join(',');
  for (const [radius, alpha] of [
    [0, 1],
    [0.09, 0.91],
    [0.24, 0.57],
    [0.43, 0.27],
    [0.69, 0.067],
    [1, 0],
  ]) {
    radial.addColorStop(radius, 'rgba(' + rgb + ',' + alpha + ')');
  }
  context.fillStyle = radial;
  context.fillRect(0, 0, 128, 128);
  t.refresh();
  return key;
}

export interface ShipDeck {
  readonly room: Room;
  readonly phase: Phase;
  readonly elapsedMs: number;
  readonly description: string;
  readonly pad: { x: number; y: number };
  setDetail: (enabled: boolean) => void;
  setVisible: (visible: boolean) => void;
  setCharge: (amount: number) => void;
  setBay: (index: number) => void;
  destroy: () => void;
}

/**
 * Scenery and reflected light only. Scene owns the archivist and transport.
 * The book count is a snapshot taken each time the traveller returns to orbit.
 * The motion callback is live, so changing a preference on deck freezes it too.
 */
export function createShip(
  scene: Scene,
  { collected, total }: { collected: number; total: number },
  shouldAnimate: () => boolean,
  newlyReceived = 0,
): ShipDeck {
  const objects: GameObjects.GameObject[] = [];
  const keep = <T extends GameObjects.GameObject>(obj: T): T => {
    objects.push(obj);
    return obj;
  };
  const view = shipView(collected);
  const { phase, room, deckKey } = roomForVisit(scene, view);
  const sky = keep(scene.add.image(720, 148, SKY + phase).setDepth(-15));
  const orbit = createOrbit(scene, phase, keep);
  // Keep the orbital sky and its clock on both sides of an interior door.
  // A single layer hides the archive without disturbing individual bindings.
  const interior = keep(scene.add.layer().setDepth(-1));
  const firstInteriorObject = objects.length;
  if (view.bridge) keep(scene.add.image(720, 246, BRIDGE).setDepth(-13));
  if (view.dome) keep(scene.add.image(352, 222, CROWN).setDepth(-12));
  if (view.port) {
    const wings = keep(scene.add.image(720, 250, WINGS).setDepth(-11));
    if (!view.starboard) wings.setCrop(0, 0, SHIP_ART.width / 2, 420);
  }
  const painting = keep(scene.add.image(720, 432, deckKey).setDepth(-8));
  const detailKey = 'detail-' + deckKey;
  let detail: HTMLImageElement | undefined;
  // Keep the verified standard image on screen until the optional replacement
  // decodes. Never put a slow second download on the boarding critical path.
  function setDetail(enabled: boolean) {
    if (!enabled) {
      if (!detail) return;
      if (!disposed) painting.setTexture(deckKey).setDisplaySize(SHIP_ART.width, SHIP_ART.height);
      if (scene.textures.exists(detailKey)) scene.textures.remove(detailKey);
      detail.removeAttribute('src');
      detail = undefined;
      return;
    }
    if (disposed || detail) return;
    const image = new Image();
    detail = image;
    image.src = '/graphics/deck/deck-' + roomName(room, phase) + '.webp';
    image.decode().then(() => {
      if (disposed || detail !== image || !painting.scene) return;
      const offline = process.env.NEXT_PUBLIC_E2E === '1' && image.naturalWidth === 5840 && image.naturalHeight === 3280;
      if (!offline && (image.naturalWidth !== 3942 || image.naturalHeight !== 2214)) return;
      if (scene.textures.addImage(detailKey, image)) {
        painting.setTexture(detailKey).setDisplaySize(SHIP_ART.width, SHIP_ART.height);
      }
    }).catch(() => {
      // A failed request, invalid WebP or early departure leaves Standard in place.
    });
  }
  // The pin in all four Cycles scenes projects to (720, 177).
  const wren = keep(scene.add.image(720, 147, WREN, 0).setDepth(-7).setDisplaySize(96, 96));
  const reflectedSky = createLightLoop(
    scene,
    keep,
    { key: EARTHSHINE, count: 24, period: 31, y: 676 },
    { sunrise: 0.077, day: 0.139, sunset: 0.147, night: 0.202 }[phase],
    -7.5,
  );
  const tea = createLightLoop(scene, keep, { key: STEAM, count: 48, period: 5.4, y: 440 }, 0.232, -5, 1);
  if (view.manuscript) keep(scene.add.image(1080, 264, CASE).setDepth(-7));
  const fraction = total > 0 ? Math.max(0, Math.min(1, collected / total)) : 0;
  const glow = (x: number, y: number, w: number, h: number, c: number, a: number, depth = -6) =>
    keep(
      scene.add
        .image(x, y, prepareHalo(scene, c))
        .setDisplaySize(w, h)
        .setTint(c)
        .setBlendMode('ADD')
        .setDepth(depth)
        .setAlpha(a),
    );
  const bayCount = shipBayCount(collected);
  if (view.manuscript) glow(1090, 257, 142, 122, 0xffb752, 0.23);
  for (let i = 0; i < view.lamps; i++) {
    const [x, y] = READING_WINDOWS[Math.floor(i / 2)];
    glow(i % 2 ? 1440 - x : x, y, 21, 46, 0xffcd56, 0.81, -10);
  }
  let bay = bayCount - 1;
  // The same racks carry any number of successive 21-volume sections. Keep
  // rendered objects bounded independently of the number of discoveries.
  const volumes = SHIP_BINDINGS.slice(0, count(collected)).map(([x, y], i) =>
    keep(scene.add.image(x, y, FOLIOS, i).setDepth(-7)),
  );
  const counter =
    bayCount > 1
      ? keep(
          scene.add
            .text(720, 468, '', {
              fontFamily: '"Atkinson Hyperlegible", Verdana, sans-serif',
              fontSize: '21px',
              fontStyle: 'bold',
              color: '#fbedc7',
              resolution: 2,
            })
            .setOrigin(0.5)
            .setDepth(-3),
        )
      : null;
  if (counter) {
    const plate = keep(scene.add.graphics().setDepth(-4));
    plate.fillStyle(0x0b1c2b, 1).fillRoundedRect(650, 449, 140, 38, 10);
    plate.lineStyle(2, 0xc28e48, 1).strokeRoundedRect(650, 449, 140, 38, 10);
    for (const x of [665, 775]) plate.fillStyle(0x7fdedd).fillCircle(x, 468, 2.5);
  }
  const arrivalSlot = shipBayFill(collected, bay) - 1;
  const arrived = volumes[arrivalSlot];
  let inTransit = Boolean(arrived && count(newlyReceived) > 0 && shouldAnimate());
  const illuminated = inTransit
    ? keep(scene.add.image(0, 0, BINDING, shipFolio(arrivalSlot, bay).cover).setDepth(-2).setAlpha(0))
    : null;
  const seal = inTransit ? glow(0, 0, 168, 171, 0xffc443, 0, -3) : null;
  const trail = Array.from({ length: inTransit ? 34 : 0 }, (_, i) =>
    glow(0, 0, 8 + (i % 6), 8 + (i % 6), i % 3 === 0 ? 0xffe3a0 : 0xffb728, 0, -2),
  );

  function labelShelf() {
    const filled = shipBayFill(collected, bay);
    for (let i = 0; i < volumes.length; i++) {
      volumes[i].setFrame(shipFolio(i, bay).spine).setVisible(i < filled);
    }
    if (counter) counter.setText('BAY ' + String(bay + 1).padStart(2, '0'));
  }
  labelShelf();
  function settle() {
    if (!inTransit) return;
    inTransit = false;
    const [x, y] = SHIP_BINDINGS[shipBayFill(collected, bay) - 1];
    arrived.setPosition(x, y).setScale(1).setRotation(0).setAlpha(1).setDepth(-7);
    illuminated?.setAlpha(0);
    seal?.setAlpha(0);
    for (const img of trail) img.setAlpha(0);
  }

  // An arc leaves the illuminated pad, lifts above the sill, then descends
  // into the next open bracket. Sparks inherit its flight and fall under
  // gravity once the brass catch seats the volume.
  function flyIn(t: number, active: boolean) {
    if (!inTransit || !seal || !illuminated) return;
    if (!active || t > 2.64) {
      settle();
      return;
    }
    const [x, y] = SHIP_BINDINGS[shipBayFill(collected, bay) - 1];
    const progress = Math.min(1, Math.max(0, (t - 0.63) / 1.18));
    const flight = progress * progress * (3 - 2 * progress);
    const burst = Math.max(0, t - 1.81);
    const visible = Math.min(1, progress * 7);
    const u = SHIP_PAD.x - 29 + (x - SHIP_PAD.x + 29) * flight;
    const v = SHIP_PAD.y - 86 + (y - SHIP_PAD.y + 86) * flight - 126 * Math.sin(Math.PI * flight);
    const size = 1 + 1.39 * Math.sin(Math.PI * progress);
    const roll = -0.38 * Math.sin(Math.PI * progress * 2);
    const unbind = Math.max(0, Math.min(1, (progress - 0.86) / 0.13));
    illuminated
      .setPosition(u, v)
      .setDisplaySize(size * 31, size * 40)
      .setRotation(roll)
      .setAlpha(visible * (1 - unbind));
    arrived
      .setPosition(u, v)
      .setScale(size)
      .setDepth(-4)
      .setRotation(roll)
      .setAlpha(visible * unbind);
    seal
      .setPosition(u, v)
      .setAlpha(visible * ((0.34 + 0.44 * Math.exp(-8 * burst)) * (1 - Math.min(1, burst / 0.79))));
    trail.forEach((img, i) => {
      const phi = i * 2.399963;
      if (!burst) {
        const lag = (t * 1.27 + i * 0.619) % 1;
        const tail = Math.max(0, progress - lag * 0.24);
        const ahead = tail * tail * (3 - 2 * tail);
        const sx = SHIP_PAD.x - 29 + (x - SHIP_PAD.x + 29) * ahead;
        const sy = SHIP_PAD.y - 86 + (y - SHIP_PAD.y + 86) * ahead - 126 * Math.sin(Math.PI * ahead);
        img
          .setPosition(sx + Math.cos(phi) * 22, sy + Math.sin(phi) * 22 + lag * lag * 23)
          .setAlpha(visible * (1 - lag) * 0.92);
      } else {
        const velocity = 36 + ((i * 53) % 119);
        const age = burst / (0.43 + (i % 5) * 0.1);
        img
          .setPosition(
            x + burst * velocity * Math.cos(phi),
            y + burst * (velocity * Math.sin(phi) - 31) + burst * burst * 92,
          )
          .setAlpha(Math.max(0, 1 - age) * 0.95);
      }
    });
  }
  // Pin warm spill to the actual lamps in each gallery.
  const galleryLamps = {
    hearth: [
      [491, 152],
      [949, 152],
    ],
    garden: [
      [463, 182],
      [527, 133],
      [634, 98],
      [806, 98],
      [913, 133],
      [977, 182],
    ],
    orrery: [
      [525, 169],
      [915, 169],
    ],
    rose: [
      [525, 169],
      [915, 169],
      [395, 165],
      [1045, 165],
    ],
  };
  const lamps = [
    [115, 145, 0xffa535, 216, 202, 0.32],
    [1325, 145, 0xffa535, 216, 202, 0.32],
    [5, 849, 0xffa13d, 222, 169, 0.23],
    [1435, 849, 0xffa13d, 191, 152, 0.22],
    [318, 386, 0xffaa51, 167, 148, 0.27],
    [1032, 403, 0xffaa51, 167, 148, 0.24],
    [214, 425, 0xffb244, 304, 170, 0.145],
    [SHIP_PAD.x, SHIP_PAD.y + 3, 0x41dcd9, 424, 217, 0.17],
    ...galleryLamps[room].map(([x, y]) => [x, y, 0xffba6a, 114, 111, 0.16]),
  ].map(([x, y, c, w, h, a]) => ({ image: glow(x, y, w, h, c, a), alpha: a }));
  glow(720, 358, 290, 228, 0xffaa4e, 0.015 + 0.09 * fraction);
  const reflected = glow(SHIP_PAD.x, SHIP_PAD.y, 529, 294, 0x3efcfb, 0, -4);
  const flare = glow(SHIP_PAD.x, SHIP_PAD.y - 5, 394, 103, 0xe2fffd, 0, -3);
  const sun = phase === 'sunrise' ? 311 : phase === 'sunset' ? 1129 : null;
  const rays = sun ? glow(sun, 157, 489, 132, 0xffb574, 0.15, -9) : null;
  const twinkles = Array.from({ length: 26 }, (_, i) => {
    const x = -380 + ((i * 353.115) % 2200);
    const y = -172 + ((i * 152.545) % 265);
    return { img: glow(x, y, 6 + (i % 8), 6 + (i % 6), 0xb1defe, 0.5, -14), x, y };
  });
  const motes = Array.from({ length: 42 }, (_, i) => {
    const x = 154 + ((i * 47.359) % 1130);
    const y = 323 + ((i * 117.934) % 390);
    const size = 3 + (i % 5);
    return { img: glow(x, y, size, size, i % 4 ? 0xffd894 : 0xacffff, 0, -2), x, y };
  });
  // The orbit is computed in the same oblique projection as the deck geometry.
  // A horizontal world-space circle projects to an ellipse offset from the feet.
  const markers = Array.from({ length: 6 }, (_, i) => ({
    image: glow(0, 0, 36, 21, i < 3 ? 0x54f6ff : 0xffd387, 0.58, -3),
    spark: glow(0, 0, 9, 8, 0xe9ffff, 0.86, -2),
  }));
  let elapsedMs = 0;
  let charge = 0;
  let moving: boolean | undefined;
  let disposed = false;
  function paint(t: number, active: boolean) {
    const shift = 53 * Math.sin(t * 0.043);
    const decay = 10 * Math.sin(t * 0.074);
    sky.setPosition(720 + shift, 148 + decay);
    orbit(t, shift, decay, active);
    reflectedSky(t, 320, 0);
    tea(t, 595, 0);
    // Leave the little automaton at rest for most of its 26 second cycle.
    const pose = active ? Math.floor(((elapsedMs + 19_000) % 26_000) / 50) : 0;
    const frame = pose < 96 ? pose : 0;
    if (Number(wren.frame.name) !== frame) wren.setFrame(frame);
    if (sun) rays?.setPosition(sun + shift, 157 + decay);
    lamps.forEach(({ image, alpha }, i) => {
      const phase = i * 3.52 + t * (i < 6 ? 1.66 : 2.01);
      image.setAlpha(alpha * (1 + 0.062 * Math.sin(phase) + 0.027 * Math.sin(phase * 3.435)));
    });
    twinkles.forEach(({ img, x, y }, i) => {
      img.setPosition(x + shift * 0.68, y + decay * 0.63);
      img.setAlpha(0.27 + 0.27 * Math.sin(i * 6.9 + t * (0.91 + (i % 3) * 0.28)));
    });
    motes.forEach(({ img, x, y }, i) => {
      if (!active) {
        img.setAlpha(0);
        return;
      }
      const pulse = (i * 0.618 + t * (0.049 + (i % 7) * 0.007)) % 1;
      const phase = i * 2.17 + t * 0.42;
      img.setPosition(x + 19 * Math.sin(phase), y - 107 * pulse);
      img.setAlpha(Math.sin(pulse * Math.PI) ** 2 * (0.33 + (i % 3) * 0.079));
    });
    markers.forEach(({ image, spark }, i) => {
      const outer = i >= 3;
      const angle = (i * TAU) / 3 + t * (outer ? -0.21 : 0.41);
      const radius = outer ? 1.53 : 1.13;
      const y = radius * Math.sin(angle);
      const scale = 1800 / (18.4436 + 0.891 * y);
      const u = 720 + (3.7964 + radius * Math.cos(angle)) * scale;
      const v = 432 + (1.767 - 0.454 * y) * scale;
      image.setPosition(u, v).setAlpha((outer ? 0.38 : 0.61) + charge * 0.26);
      spark.setPosition(u, v).setAlpha((outer ? 0.51 : 0.76) + charge * 0.2);
    });
  }
  function update(_time: number, delta: number) {
    if (disposed) return;
    const active = shouldAnimate();
    if (!active && moving === false) return;
    moving = active;
    if (active) elapsedMs += Math.min(75, Math.max(0, delta));
    const seconds = elapsedMs / 1000;
    paint(seconds, active);
    flyIn(seconds, active);
  }
  function destroy() {
    if (disposed) return;
    disposed = true;
    scene.events.off('update', update);
    scene.events.off('shutdown', destroy);
    for (const item of objects) if (item.scene) item.destroy();
    objects.length = 0;
    setDetail(false);
  }
  interior.add(objects.slice(firstInteriorObject));
  update(0, 0);
  scene.events.on('update', update);
  scene.events.once('shutdown', destroy);
  return {
    room,
    phase,
    get elapsedMs() {
      return elapsedMs;
    },
    description: describeShip(collected, { room, phase }),
    pad: { ...SHIP_PAD },
    setDetail,
    setVisible(visible) {
      interior.setVisible(visible);
      if (!visible) settle();
    },
    setBay(index) {
      if (disposed) return;
      const next = Math.min(bayCount - 1, count(index));
      if (next === bay) return;
      settle();
      bay = next;
      labelShelf();
    },
    setCharge(amount) {
      if (disposed) return;
      charge = Math.min(1, Math.max(0, amount));
      reflected.setAlpha(charge * 0.64);
      flare.setAlpha(charge * 0.87);
    },
    destroy,
  };
}
