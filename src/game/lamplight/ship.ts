import type { GameObjects, Scene } from 'phaser';

/** Logical pixels in the 1440 × 864 perspective painting, measured at the feet. */
export const SHIP_PAD = { x: 1090, y: 605 } as const;
export const SHIP_TERMINAL = { x: 366, y: 591 } as const;
export const SHIP_WALK = { left: 338, right: 1205, top: 554, bottom: 716 } as const;

const BASE = '/lamplight/ship/';
export const SHIP_PHASES = ['sunrise', 'day', 'sunset', 'night'] as const;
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
// Centres projected by deck.py. Each volume grows out from the brass centre rail.
export const SHIP_BINDINGS = [
  [694, 369],
  [746, 369],
  [664, 369],
  [776, 369],
  [635, 369],
  [805, 369],
  [605, 369],
  [835, 369],
  [694, 408],
  [746, 408],
  [665, 408],
  [775, 408],
  [636, 408],
  [804, 408],
  [834, 408],
  [695, 445],
  [745, 445],
  [666, 445],
  [774, 445],
  [636, 445],
  [804, 445],
] as const;

export const SHIP_BAY_SIZE = SHIP_BINDINGS.length;

// Rotate within each tier. The first volume matches the teal transit cover
// and its circular seal. Keep the spine and cover in sync on every shelf.
export function shipFolio(slot: number, bay: number) {
  const first = slot < 8 ? 0 : slot < 15 ? 8 : 15;
  const span = slot < 8 ? 8 : slot < 15 ? 7 : 6;
  const spine = first + ((slot - first + bay * 5 + 1) % span);
  return { spine, cover: spine % 6 };
}

// Centres of the visible windows in the port drum and the vaulted reading
// gallery. Mirror these across the room, leaving the roof and ribs dark.
const READING_WINDOWS = [
  [364, 221],
  [352, 225],
  [338, 229],
  [321, 232],
  [304, 233],
  [280, 258],
  [256, 262],
  [232, 267],
  [208, 272],
  [184, 278],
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
  return {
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

export function describeShip(collected: number): string {
  const view = shipView(collected);
  const sky = {
    sunrise: 'Sunrise spills across the wood floor from the left.',
    day: 'Daylight illuminates the blue curve of Earth.',
    sunset: 'A red sunset shines through the windows on the right.',
    night: 'A blue-green aurora rises over the dark Earth.',
  };
  const lines = [
    sky[view.phase],
    'The reading desk is on the left, the shelves ahead and the transporter on the right.',
  ];
  if (view.manuscript) lines.push('A restored manuscript glows in a glass case.');
  if (view.dome) lines.push('The Dome of the Index crowns the bridge between the two galleries.');
  else if (view.bridge) lines.push('A vaulted bridge links the two galleries.');
  else if (view.starboard) lines.push('Two domed galleries frame the view of Earth.');
  else if (view.port) lines.push('A domed gallery extends beyond the left window.');
  if (view.lamps) lines.push(`${view.lamps} reading ${view.lamps === 1 ? 'lamp is' : 'lamps are'} lit.`);
  return lines.join(' ');
}

export function preloadShip(scene: Scene): void {
  function webp(key: string, name: string) {
    if (!scene.textures.exists(key)) scene.load.image(key, BASE + name + '.webp');
  }
  for (const phase of SHIP_PHASES) {
    webp(SKY + phase, 'orbit-' + phase);
    webp(DECK + phase, 'deck-' + phase);
  }
  webp(WINGS, 'wings');
  webp(BRIDGE, 'bridge');
  webp(CROWN, 'crown');
  webp(CASE, 'case');
  if (!scene.textures.exists(BINDING)) {
    scene.load.spritesheet(BINDING, BASE + 'binding.png', { frameWidth: 98, frameHeight: 126 });
  }
  if (!scene.textures.exists(FOLIOS)) {
    scene.load.spritesheet(FOLIOS, BASE + 'folios.png', { frameWidth: 28, frameHeight: 36 });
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
  readonly pad: { x: number; y: number };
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
  const sky = keep(scene.add.image(720, 201, SKY + view.phase).setDepth(-15));
  if (view.bridge) keep(scene.add.image(720, 246, BRIDGE).setDepth(-13));
  if (view.dome) keep(scene.add.image(720, 220, CROWN).setDepth(-12));
  if (view.port) {
    const wings = keep(scene.add.image(720, 200, WINGS).setDepth(-11));
    if (!view.starboard) wings.setCrop(0, 0, 720, 320);
  }
  keep(scene.add.image(720, 432, DECK + view.phase).setDepth(-8));
  if (view.manuscript) keep(scene.add.image(836, 252, CASE).setDepth(-7));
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
  if (view.manuscript) glow(838, 251, 142, 122, 0xffb752, 0.23);
  for (let i = 0; i < view.lamps; i++) {
    const [x, y] = READING_WINDOWS[Math.floor(i / 2)];
    glow(i % 2 ? 1440 - x : x, y, 21, 46, 0xffcd56, 0.81, -10);
  }
  let bay = bayCount - 1;
  // The same racks carry any number of successive 21-volume sections. Keep
  // rendered objects bounded independently of the number of discoveries.
  const volumes = SHIP_BINDINGS.slice(0, count(collected)).map(([x, y], i) =>
    keep(scene.add.image(x, y - 2, FOLIOS, i).setDepth(-7)),
  );
  const counter =
    bayCount > 1
      ? keep(
          scene.add
            .text(720, 329, '', {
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
    plate.fillStyle(0x0b1c2b, 1).fillRoundedRect(650, 310, 140, 38, 10);
    plate.lineStyle(2, 0xc28e48, 1).strokeRoundedRect(650, 310, 140, 38, 10);
    for (const x of [665, 775]) plate.fillStyle(0x7fdedd).fillCircle(x, 329, 2.5);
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
    arrived
      .setPosition(x, y - 2)
      .setScale(1)
      .setRotation(0)
      .setAlpha(1)
      .setDepth(-7);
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
    const [x, y0] = SHIP_BINDINGS[shipBayFill(collected, bay) - 1];
    const y = y0 - 2;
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
  const lamps = [
    [198, 189, 0xffa535, 216, 202, 0.32],
    [1242, 189, 0xffa535, 216, 202, 0.32],
    [137, 657, 0xffa13d, 222, 169, 0.23],
    [1304, 657, 0xffa13d, 222, 169, 0.23],
    [481, 394, 0xffaa51, 167, 148, 0.27],
    [374, 425, 0xffb244, 304, 170, 0.145],
    [1090, 608, 0x41dcd9, 424, 217, 0.17],
    [720, 330, 0x4affef, 71, 69, 0.32],
  ].map(([x, y, c, w, h, a]) => ({ image: glow(x, y, w, h, c, a), alpha: a }));
  glow(720, 397, 494, 221, 0xffaa4e, 0.015 + 0.13 * fraction);
  for (const [x, y] of [
    [445, 231],
    [994, 231],
  ])
    glow(x, y, 52, 54, 0x5aeef7, 0.35);
  const reflected = glow(SHIP_PAD.x, SHIP_PAD.y, 529, 294, 0x3efcfb, 0, -4);
  const flare = glow(SHIP_PAD.x, SHIP_PAD.y - 5, 394, 103, 0xe2fffd, 0, -3);
  const sun = view.phase === 'sunrise' ? 562 : view.phase === 'sunset' ? 884 : null;
  const rays = sun ? glow(sun, 121, 489, 132, 0xffb574, 0.15, -9) : null;
  const twinkles = Array.from({ length: 26 }, (_, i) => {
    const x = 40 + ((i * 353.115) % 1360);
    const y = 12 + ((i * 152.545) % 96);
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
  let seconds = 0;
  let charge = 0;
  let moving: boolean | undefined;
  let disposed = false;
  function paint(t: number, active: boolean) {
    const shift = 53 * Math.sin(t * 0.043);
    const decay = 10 * Math.sin(t * 0.074);
    sky.setPosition(720 + shift, 201 + decay);
    if (sun) rays?.setPosition(sun + shift, 121 + decay);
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
    if (active) seconds += Math.min(75, Math.max(0, delta)) / 1000;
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
  }
  update(0, 0);
  scene.events.on('update', update);
  scene.events.once('shutdown', destroy);
  return {
    pad: { ...SHIP_PAD },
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
