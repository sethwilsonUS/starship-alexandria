import { describe, expect, it } from 'vitest';
import { generateExpedition } from '../../expeditions';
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
    throw new Error('Haven did not come over to the story corner');
  });

  it('settles only on real surfaces when visiting the computer room', () => {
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
