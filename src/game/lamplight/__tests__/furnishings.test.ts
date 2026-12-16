import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { TILE } from '@/data/tilesets';
import { EXPEDITION_THEME_IDS, expeditionToTilemap, generateExpedition } from '../../expeditions';
import { resolveDirectionalMove } from '../../player/playerContract';
import { coord, neighbors, routesFrom } from '../../player/routes';
import { lanternOffsets } from '../cast';
import { buildScenery, createRuins } from '../ruins';
import { STEP, center, furnitureDepth } from '../scenery';

vi.mock('../skylight', () => ({ skylight: () => ({ images: [], shafts: [], releaseTexture() {} }) }));
vi.mock('../journeyWeather', () => ({ journeyWeather: () => ({ destroy() {} }) }));

const frames: Record<string, { w: number; h: number; ox: number; oy: number }> = Object.assign(
  {},
  ...['frames', 'journeys', 'aftermath', 'neighborhoods'].map((name) =>
    JSON.parse(readFileSync('public/lamplight/ruins/' + name + '.json', 'utf8')),
  ),
);

// Player draws the 96px archivist at 1.26 tiles, feet 0.38 tiles below
// center. Include the lantern's 13.5px halo even at the bottom of a swing.
const lowestLamp = Math.max(...lanternOffsets.map(([, y]) => y + 13.5));
const clearance = STEP - (0.38 * STEP + (lowestLamp * 1.26 * STEP) / 96);

const relics = {
  scriptorium: 'press',
  cathedral: 'bell',
  university: 'planetarium',
  gardens: 'wheelbarrow',
  harbor: 'school',
  theatre: 'piano',
  observatory: 'chronometer',
  caravan: 'spices',
  school: 'scienceFair',
  library: 'returnCart',
  rec: 'ballCart',
  depot: 'baggageCart',
};

describe('surface furniture', () => {
  it.each(EXPEDITION_THEME_IDS)('keeps a single relic off the central aisles in %s', (themeId) => {
    for (const seed of ['theme-' + themeId, 'lamplight-823', 'winter']) {
      const world = generateExpedition({ themeId, seed, collectedFragmentIds: [] });
      const pieces = world.entities.filter((e) => e.kind === 'prop' && e.propId === relics[themeId]);
      expect(pieces, seed).toHaveLength(1);
      const [{ position, blocksMovement }] = pieces;
      expect(blocksMovement).toBe(true);
      expect(position.x).not.toBe(world.spawn.x);
      expect(position.y).not.toBe(world.spawn.y);
      expect(world.cells[position.y][position.x].surface).not.toBe('water');
    }
  });

  it.each(EXPEDITION_THEME_IDS)(
    'keeps the archivist’s lantern visible behind %s fittings',
    (themeId) => {
      for (const seed of ['theme-' + themeId, 'lamplight-823', 'winter']) {
        const world = generateExpedition({ themeId, seed, collectedFragmentIds: [] });
        const art = buildScenery(world);
        for (const { name, x, y, scale, solid } of art.details) {
          if (!solid) continue;
          const { w, h, ox, oy } = frames[name];
          const dx = x - center(Math.floor(x / STEP));
          const dy = y - center(Math.floor(y / STEP));
          expect(oy * scale - dy, name).toBeLessThan(clearance);
          expect((h - oy) * scale + dy, name).toBeLessThanOrEqual(0.5 * STEP);
          expect(Math.max(ox * scale - dx, (w - ox) * scale + dx), name).toBeLessThanOrEqual(0.7 * STEP);
        }
      }
    },
  );

  it.each(EXPEDITION_THEME_IDS)('keeps the painted bases and routes aligned in %s', (themeId) => {
    const world = generateExpedition({ themeId, seed: 'lamplight-823', collectedFragmentIds: [] });
    const art = buildScenery(world);
    const { navigation, walls } = expeditionToTilemap(world);
    const props = world.entities.filter((e) => e.kind === 'prop' && e.blocksMovement);
    const bases = new Set(props.map((e) => coord(e.position)));
    const routes = routesFrom(world.spawn, navigation, []);
    expect(bases.size).toBeGreaterThan(0);

    // Look at actual stamps too, so a new desk painted outside the entity
    // pass cannot silently turn into a walkable part of the floor.
    const solidFrames = new Set([
      ...Object.values(relics),
      'cashbox',
      'desk',
      'cabinet',
      'lab',
      'telescope',
      'sphere',
      'pew',
      'stand',
      'seedbank',
      'owl',
      'crate',
      'bookBox',
      'seat',
      'wardrobe',
      'harp',
      'dyeVat',
      'waterJar',
      'stove',
      'pupilDesk',
      'overturnedDesk',
      'crookedDesk',
      'backpack',
      'globe',
      'bookTruck',
      'havenTray',
      'havenBowls',
      'armchair',
      'terminal',
      'checkoutTerminal',
      'pingPong',
      'towelRack',
      'potteryWheel',
      'stationBench',
      'suitcase',
      'newsRack',
      'strippedRack0',
      'strippedRack1',
    ]);
    const drawn = new Set(
      art.details
        .filter((stamp) => stamp.solid)
        .map(({ x, y }) => coord({ x: Math.floor(x / STEP), y: Math.floor(y / STEP) })),
    );
    expect(drawn).toEqual(bases);
    const stamps = art.details.filter(({ name }) => solidFrames.has(name));
    expect(stamps.length).toBeGreaterThan(0);
    for (const stamp of stamps) {
      const base = { x: Math.floor(stamp.x / STEP), y: Math.floor(stamp.y / STEP) };
      expect(bases.has(coord(base)), stamp.name).toBe(true);
    }
    for (const { position } of props) {
      expect(walls[position.y][position.x]).toBe(TILE.EMPTY);
      expect(routes.to(position)).toBeNull();
    }
    const anchors = [world.vault, ...world.entities.filter((e) => e.kind === 'npc')].filter((e) => !!e);
    for (const anchor of anchors) {
      expect(neighbors(anchor.position).some((p) => bases.has(coord(p)))).toBe(false);
    }
  });

  it('keeps fixture light above the furniture, loose props and walls after sorting', () => {
    const world = generateExpedition({ themeId: 'library', seed: 'theme-library', collectedFragmentIds: [] });
    const art = buildScenery(world);
    const scene = {
      game: { renderer: { gl: {} } },
      textures: { exists: () => true, get: () => ({ has: () => true }) },
      add: {
        image: (x: number, y: number, key: string, name: string) => ({
          x, y, name, depth: 0,
          setDepth(depth: number) { this.depth = depth; return this; },
          setOrigin() { return this; }, setScale() { return this; }, setDisplaySize() { return this; },
          setAlpha() { return this; }, setTint() { return this; }, setRotation() { return this; },
          setBlendMode() { return this; }, setLighting() { return this; }, destroy() {},
        }),
      },
    } as unknown as Phaser.Scene;
    const layer = createRuins(scene, world, STEP);
    const terminal = layer.furniture.find(image => image.name === 'terminal')!;
    const wall = layer.images.find(image => image.name === art.walls[0].name)!;
    const light = layer.images.find(image => image.name === 'glow')!;
    const loose = layer.images.find(image => image.name === 'havenMouse')!;
    expect(terminal.depth).toBe(furnitureDepth(terminal, terminal.x, terminal.y + STEP, STEP));
    expect(loose.depth).toBeGreaterThan(0);
    expect(Math.sign(loose.depth - terminal.depth)).toBe(Math.sign(loose.y - terminal.y));
    expect(wall.depth).toBeGreaterThan(terminal.depth);
    expect(light.depth).toBeGreaterThan(wall.depth);
    expect(light.depth).toBeLessThan(0.1);
    layer.destroy();
  });

  it('rests furniture above its floor glow and occludes only feet passing behind it', () => {
    const { oy } = frames.returnCart;
    for (const density of [1, 3]) {
      const item = {
        x: center(23), y: center(6) + 8, displayOriginY: oy * density, scaleY: 0.9 / density,
      };
      const layer = (x: number, y: number) => furnitureDepth(item, center(x), center(y), STEP);
      const rest = layer(22, 5);
      expect(rest).toBeGreaterThan(0);
      expect(rest).toBeLessThan(0.1);
      expect(layer(23, 5)).toBeGreaterThan(10);
      expect(layer(23, 5)).toBeLessThan(10.75);
      expect(layer(24, 5)).toBe(rest);
      expect(layer(23, 4)).toBe(rest);
      expect(layer(23, 6)).toBe(rest);
      expect(layer(23, 7)).toBe(rest);
    }
  });

  it.each([
    ['scriptorium', 'polish-1', 'desk', 'cabinet'],
    ['scriptorium', 'polish-48', 'desk', 'desk'],
    ['university', 'polish-31', 'desk', 'telescope'],
    ['university', 'polish-52', 'lab', 'desk'],
  ] as const)('keeps adjacent %s fittings separate under %s', (themeId, seed, left, right) => {
    const world = generateExpedition({ themeId, seed, collectedFragmentIds: [] });
    const { details, glow } = buildScenery(world);
    const solids = details.filter((s) => s.solid);
    let pairs = 0;
    for (const a of solids.filter((item) => item.name === left)) {
      const b = solids.find((item) => item.name === right && item.x === a.x + STEP &&
        Math.floor(item.y / STEP) === Math.floor(a.y / STEP));
      if (!b) continue;
      pairs++;
      const edge = a.x + (frames[left].w - frames[left].ox) * a.scale;
      expect(b.x - frames[right].ox * b.scale - edge).toBeGreaterThanOrEqual(4);
      const desk = a.name === 'desk' ? a : b;
      expect(glow).toContainEqual(expect.objectContaining({
        x: desk.x - 70 * desk.scale, y: desk.y - 91 * desk.scale,
      }));
      expect(desk.contact?.w).toBeCloseTo(210 * desk.scale);
    }
    expect(pairs).toBeGreaterThan(0);
  });

  it('keeps Haven’s receipt printer at the circulation desk and off the lab computers', () => {
    for (const seed of ['theme-library', 'paperback-45', 'winter', 'high tide']) {
      const world = generateExpedition({ themeId: 'library', seed, collectedFragmentIds: [] });
      const desk = world.zones.find((z) => z.kind === 'circulation')!;
      const terminals = world.entities.filter((e) => e.kind === 'prop' && e.propId === 'terminal');
      const art = buildScenery(world);
      const checkouts = art.details.filter(({ name }) => name === 'checkoutTerminal');
      expect(checkouts).toHaveLength(1);
      const { x, y } = checkouts[0];
      expect(world.cells[Math.floor(y / STEP)][Math.floor(x / STEP)].zoneId).toBe(desk.id);
      expect(art.details.filter(({ name }) => name === 'terminal')).toHaveLength(terminals.length - 1);
    }
  });

  it('keeps Haven’s dishes and tray apart and leaves the toys underfoot by the chairs', () => {
    const fittings = [
      ['havenBowls', 'circulation', true],
      ['havenTray', 'computers', true],
      ['havenBall', 'reading-room', false],
      ['havenMouse', 'story', false],
    ] as const;
    // Crowded corners must not hide a fitting or force a different layout.
    for (const seed of ['theme-library', 'east-branch-3531', 'east-branch-498', 'east-branch-4913']) {
      const world = generateExpedition({ themeId: 'library', seed, collectedFragmentIds: [] });
      expect(world.generation.attempts, seed).toBe(1);
      const art = buildScenery(world);
      const { navigation } = expeditionToTilemap(world);
      const props = world.entities.filter((e) => e.kind === 'prop');
      for (const [name, kind, solid] of fittings) {
        const matches = props.filter((p) => p.propId === name);
        expect(matches, seed).toHaveLength(1);
        const [{ position: { x, y }, zoneId, blocksMovement }] = matches;
        expect(world.zones.find((z) => z.id === zoneId)?.kind).toBe(kind);
        expect(world.cells[y][x].zoneId).toBe(zoneId);
        expect(blocksMovement).toBe(solid);
        expect(navigation[y][x]).toBe(solid ? TILE.WALL : TILE.EMPTY);
        const sprites = art.details.filter((item) => item.name === name);
        expect(sprites).toHaveLength(1);
        expect(sprites[0]).toMatchObject({ x: center(x), y: center(y) });
        if (!solid) {
          const byChair = props.some(({ propId, position }) => propId === 'armchair' &&
            Math.abs(x - position.x) <= 1 && Math.abs(y - position.y) <= 1);
          expect(byChair).toBe(true);
        }
      }
    }
  });

  it('keeps Booked Solid stripped of stock, including the randomly placed racks', () => {
    for (const seed of ['continuity-depot', 'winter', 'paperback-100', 'meridian', 'high tide']) {
      const world = generateExpedition({ themeId: 'depot', seed, collectedFragmentIds: [] });
      const shop = world.zones.find((z) => z.kind === 'newsstand')!;
      const concourse = world.zones.find((z) => z.kind === 'concourse')!;
      const fixtures = world.entities.flatMap((e) =>
        e.kind === 'prop' && e.zoneId === shop.id ? [e.propId] : [],
      );
      expect(fixtures.some((name) => name.startsWith('strippedRack'))).toBe(true);
      expect(fixtures.some((name) => name === 'newsRack' || name.startsWith('books'))).toBe(false);
      const art = buildScenery(world);
      expect(art.walls.some((piece) => piece.name.startsWith('shopBay'))).toBe(true);
      expect(art.walls.some((piece) => piece.name.startsWith('stacks'))).toBe(false);
      const clocks = art.walls.filter(({ name }) => name === 'stationClock');
      expect(clocks).toHaveLength(1);
      expect(Math.floor(clocks[0].y / STEP)).toBe(concourse.bounds.y1 - 1);
    }
  });

  it('uses quarry tile and drying shelves in the pottery studio', () => {
    for (const seed of ['continuity-rec', 'theme-rec', 'winter']) {
      const world = generateExpedition({ themeId: 'rec', seed, collectedFragmentIds: [] });
      const studio = world.zones.find((z) => z.kind === 'studio')!;
      const art = buildScenery(world);
      const floors = art.floors.filter(
        ({ x, y }) => world.cells[Math.floor(y / STEP)]?.[Math.floor(x / STEP)]?.zoneId === studio.id,
      );
      expect(floors.length).toBeGreaterThan(0);
      expect(floors.every((piece) => piece.name.startsWith('tileClay'))).toBe(true);
      expect(art.walls.some(({ name }) => name === 'dryingShelf')).toBe(true);
    }
  });

  it('stops a keyboard step at both sizes of desk and lets the archivist cross loose paper', () => {
    const world = generateExpedition({
      themeId: 'scriptorium',
      seed: 'lamplight-823',
      collectedFragmentIds: [],
    });
    const props = world.entities.filter((e) => e.kind === 'prop');
    for (const propId of ['writing-desk', 'desk', 'paper-debris']) {
      const target = props.find((e) => e.propId === propId);
      if (!target) throw new Error('Expected ' + propId + ' on this seed');
      const from = neighbors(target.position);
      const index = from.findIndex(
        (p) =>
          world.cells[p.y]?.[p.x]?.walkable &&
          (!world.vault || coord(world.vault.position) !== coord(p)) &&
          !world.entities.some((e) => e.blocksMovement && coord(e.position) === coord(p)),
      );
      expect(index).toBeGreaterThanOrEqual(0);
      const direction = (['down', 'left', 'up', 'right'] as const)[index];
      const result = resolveDirectionalMove(
        { position: from[index], direction },
        {
          width: world.width,
          height: world.height,
          cellAt: ({ x, y }) => world.cells[y]?.[x],
          blockedEntityIdsAt: (p) =>
            props.filter((e) => e.blocksMovement && coord(e.position) === coord(p)).map((e) => e.id),
        },
      );
      if (propId === 'paper-debris')
        expect(result).toMatchObject({ type: 'movement.succeeded', to: target.position });
      else
        expect(result).toMatchObject({
          type: 'movement.blocked',
          reason: 'entity',
          entityIds: [target.id],
        });
    }
  });
});
