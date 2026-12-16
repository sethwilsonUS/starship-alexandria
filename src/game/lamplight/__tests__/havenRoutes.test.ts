import { describe, expect, it } from 'vitest';
import { DEFAULT_FRAGMENT_CATALOG, generateExpedition } from '../../expeditions';
import { coord } from '../../player/routes';
import { createHavenRoute } from '../havenRoutes';

function library(seed: string) {
  return generateExpedition({ seed, themeId: 'library', collectedFragmentIds: [] });
}

describe('Haven in the library', () => {
  it('starts beside returns and can pause in place, including mid-stride', () => {
    const world = library('returns');
    const route = createHavenRoute(world);
    const start = route.update(0, world.spawn);
    expect(start).toMatchObject({ running: false, blink: false, facing: 'down' });
    expect(Math.hypot(start.x - world.spawn.x - 3, start.y - world.spawn.y)).toBeLessThanOrEqual(1);
    expect(route.update(2150, world.spawn).blink).toBe(true);
    const step = route.update(1200, world.spawn);
    expect(step.running).toBe(true);
    expect(route.update(0, world.spawn)).toEqual(step);
  });

  it('starts on the cart side of the furniture when the usual spot is boxed in', () => {
    // Two chairs, the journal and a book truck enclose the tile beside returns.
    const world = generateExpedition({
      seed: 'east-branch-3252',
      themeId: 'library',
      collectedFragmentIds: DEFAULT_FRAGMENT_CATALOG.map((f) => f.id),
    });
    const route = createHavenRoute(world);
    const start = route.update(0, world.spawn);
    expect(start).not.toMatchObject({ x: world.spawn.x + 3, y: world.spawn.y });
    const landed = route.update(6500, world.spawn);
    expect(landed).toMatchObject({ perch: 'returnCart', running: false, elevation: 1 });
  });

  it('grounds a jump locally on Reduced Motion and restarts from the same perch', () => {
    const world = library('returns');
    const route = createHavenRoute(world);
    let pose = route.update(0, world.spawn);
    for (let i = 0; i < 180 && !(pose.jump !== null && pose.elevation > 0.6); i++) {
      pose = route.update(50, world.spawn);
    }
    expect(pose.jump).not.toBeNull();
    const rest = route.update(100, world.spawn, true);
    expect(rest).toMatchObject({ ...pose.support, running: false, jump: null, elevation: 1 });
    expect(route.update(60_000, world.spawn, true)).toEqual(rest);
    expect(route.update(0, world.spawn, false)).toEqual(rest);
    expect(route.update(100, world.spawn)).toMatchObject({ ...pose.support, running: false });
    expect(route.update(1200, world.spawn).jump).not.toBeNull();
  });

  it('can settle a stride without landing on the archivist', () => {
    const world = library('returns');
    const route = createHavenRoute(world);
    const step = route.update(3350, world.spawn);
    const player = { x: Math.round(step.x), y: Math.round(step.y) };
    const rest = route.update(0, player, true);
    expect(rest).toMatchObject({ running: false, jump: null, elevation: 0 });
    expect(Math.abs(rest.x - player.x) + Math.abs(rest.y - player.y)).toBe(1);
    expect(route.update(0, player, false)).toEqual(rest);
  });

  it('uses elapsed time and an independent seed stream without mutating the expedition', () => {
    const world = library('quiet hour');
    const before = JSON.stringify(world);
    const one = createHavenRoute(world);
    const many = createHavenRoute(world);
    for (let i = 0; i < 599; i++) many.update(100, world.spawn);
    expect(many.update(100, world.spawn)).toEqual(one.update(60_000, world.spawn));
    expect(JSON.stringify(world)).toBe(before);
  });

  it('hops onto the returns cart, sits, then picks a clear landing even if the archivist moved', () => {
    for (let i = 0; i < 20; i++) {
      const world = library('cart-' + i);
      const cart = world.entities.find((e) => e.kind === 'prop' && e.propId === 'returnCart')!;
      const route = createHavenRoute(world);
      let player = world.spawn;
      const events = new Set<string>();
      for (let i = 0; i < 150; i++) {
        const pose = route.update(100, player);
        if (pose.jump !== null) {
          events.add(pose.elevation === pose.jump ? 'up' : 'down');
          expect(Math.abs(pose.x - cart.position.x) + Math.abs(pose.y - cart.position.y))
            .toBeCloseTo(1 - pose.elevation);
        } else if (pose.perch) {
          events.add('sat');
          expect(pose).toMatchObject({ ...cart.position, perch: 'returnCart', running: false, elevation: 1 });
          player = { x: cart.position.x + 1, y: cart.position.y };
        } else if (events.has('sat')) {
          events.add('landed');
          expect(pose).toMatchObject({ elevation: 0, running: false });
          expect(coord(pose)).not.toBe(coord(player));
          break;
        }
      }
      expect([...events]).toEqual(['up', 'sat', 'down', 'landed']);
    }
  });

  it('occasionally approaches a waiting reader and sits within reach', () => {
    const world = library('at your feet');
    const player = world.zones.find((zone) => zone.kind === 'story')!.center;
    const route = createHavenRoute(world);
    for (let i = 0; i < 180; i++) {
      const pose = route.update(500, player);
      if (pose.running) continue;
      if (Math.abs(pose.x - player.x) + Math.abs(pose.y - player.y) === 1) return;
    }
    throw new Error('Haven did not come over to the children’s room');
  });

  it('settles only on real surfaces when visiting the computer lab', () => {
    const world = library('theme-library');
    const player = world.zones.find((zone) => zone.kind === 'computers')!.center;
    const route = createHavenRoute(world);
    const seats = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const pose = route.update(1000, player);
      if (pose.running || !pose.perch) continue;
      const seat = world.entities.find((e) => coord(e.position) === coord(pose));
      expect(seat).toMatchObject({ kind: 'prop', blocksMovement: true, propId: pose.perch });
      seats.add(pose.perch);
    }
    expect(seats).toEqual(new Set(['returnCart', 'armchair', 'terminal']));
  });

  it.each(['paperback', 'returns', 'quiet hour'])('visits the story room by clear aisles in %s', (seed) => {
    const world = library(seed);
    const story = world.zones.find((zone) => zone.kind === 'story')!;
    const route = createHavenRoute(world);
    const occupied = new Set([coord(world.extraction), ...world.entities.map((e) => coord(e.position))]);
    const visited = new Set<string>();
    let previous = route.update(0, world.spawn);
    let fastest = 0;
    for (let i = 0; i < 900; i++) {
      const pose = route.update(100, story.center);
      fastest = Math.max(fastest, Math.abs(pose.x - previous.x) + Math.abs(pose.y - previous.y));
      previous = pose;
      if (!pose.perch) visited.add(coord({ x: Math.round(pose.x), y: Math.round(pose.y) }));
    }
    expect(fastest).toBeLessThan(1);
    expect(visited.has(coord(story.center))).toBe(false);
    let reached = false;
    for (const key of visited) {
      const [x, y] = key.split(',').map(Number);
      expect(world.cells[y][x].walkable && !occupied.has(key), key).toBe(true);
      if (world.cells[y][x].zoneId === story.id) reached = true;
    }
    expect(reached).toBe(true);
  });
});

describe('a game of tag', () => {
  const world = library('zoomies-33');
  const heels = { x: world.spawn.x, y: world.spawn.y + 2 };
  const player = { x: heels.x, y: heels.y + 1 };

  function afterReturns() {
    const route = createHavenRoute(world);
    expect(route.update(6500, world.spawn).perch).toBe('returnCart');
    route.followStep(heels, player);
    return route;
  }

  it('offers the prank on roughly one visit in twelve even with an ideal opening', () => {
    let count = 0;
    for (let i = 0; i < 240; i++) {
      // Hold the aisles and the player's path fixed while varying Haven's seed.
      const route = createHavenRoute({ ...world, seed: 'tag-' + i });
      for (let j = 0; j < 25; j++) {
        const pose = route.update(400, world.spawn);
        if (pose.perch && !pose.running) break;
      }
      route.followStep(heels, player);
      if (route.update(6400, player, false, true).tag !== undefined) count++;
    }
    expect(count).toBeGreaterThan(11);
    expect(count).toBeLessThan(31);
  });

  it('runs through clear tiles, taps only once from behind and bolts without offering a pet', () => {
    const route = afterReturns();
    const start = route.update(4600, player, false, true);
    const occupied = new Set([coord(world.extraction), ...world.entities.map((e) => coord(e.position))]);
    let previous = start;
    let tapped = false;
    for (let i = 0; i < 70; i++) {
      // The spoken cue starts on the first tap frame.
      const pose = route.update(25, player, false, !tapped);
      expect(Math.abs(pose.x - previous.x) + Math.abs(pose.y - previous.y)).toBeLessThan(0.21);
      previous = pose;
      const x = Math.round(pose.x), y = Math.round(pose.y);
      expect(world.cells[y][x].walkable && !occupied.has(coord({ x, y }))).toBe(true);
      if (Math.max(Math.abs(pose.x - player.x), Math.abs(pose.y - player.y)) <= 1) {
        expect(pose.running).toBe(true);
      }
      if (pose.tag !== undefined) {
        expect(pose).toMatchObject({ ...heels, facing: 'down', running: true });
        tapped = true;
      }
    }
    expect(tapped).toBe(true);
    expect(previous).toMatchObject({ x: start.x, y: start.y, running: false });
    for (let i = 0; i < 100; i++) {
      route.followStep(heels, player);
      expect(route.update(500, player, false, true).tag).toBeUndefined();
    }
  });

  it('turns back mid-stride if the reader moves or starts another interaction', () => {
    for (const moved of [true, false]) {
      const route = afterReturns();
      const before = route.update(5050, player, false, true);
      const next = moved ? { ...player, y: player.y + 1 } : player;
      const turn = route.update(0, next, false, moved);
      expect(turn.x).toBeCloseTo(before.x);
      expect(turn.y).toBeCloseTo(before.y);
      expect([before.facing, turn.facing]).toEqual(['right', 'left']);
      const rest = route.update(750, next, false, true);
      expect(rest.tag).toBeUndefined();
      expect(rest.running).toBe(false);
    }
  });

  it('skips invalid steps, blocked approaches, stale footsteps and reduced motion', () => {
    for (const from of [world.spawn, player, { x: player.x + 1, y: heels.y }]) {
      const route = afterReturns();
      route.followStep(from, player);
      expect(route.update(6400, player, false, true).tag).toBeUndefined();
    }
    const blocked = afterReturns();
    // The second tile behind this reader is the transporter.
    blocked.followStep({ ...heels, y: heels.y - 1 }, heels);
    expect(blocked.update(6400, heels, false, true).tag).toBeUndefined();
    const stale = createHavenRoute(world);
    stale.followStep(heels, player);
    stale.update(6600, player, false, true);
    expect(stale.update(6400, player, false, true).tag).toBeUndefined();
    expect(afterReturns().update(6400, player, true, true).tag).toBeUndefined();
    expect(afterReturns().update(6400, player, false, false).tag).toBeUndefined();
  });
});
