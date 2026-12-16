import { TILE } from '@/data/tilesets';
import type { Direction } from '@/types/game';
import type { GeneratedExpedition, Point } from '../expeditions';
import { isHavenPerch } from '../expeditions/furnishings';
import { SeededRandom } from '../expeditions/rng';
import { neighbors, routesFrom } from '../player/routes';

type Spot = Point & { perch?: 'returnCart' | 'armchair' | 'terminal' };
type Leg = { to: Spot; ms: number; chasing?: Point; tag?: Point };

export interface HavenPose extends Spot {
  facing: Direction;
  running: boolean;
  /** One cycle per tile in motion, or per pause at rest. */
  phase: number;
  blink: boolean;
  /** Fixed tile of the perch, including while the paws are in flight. */
  support?: Readonly<Point>;
  /** Fraction of the furniture height, plus progress through either hop. */
  elevation: number;
  jump: number | null;
  /** Brief tap from the tile behind the archivist, facing their heels. */
  tag?: number;
}

const distance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** Haven uses the archivist's pathfinder on a private grid. Even loose pages
 * stay clear of paws, and his position never enters the player's navigation. */
export function createHavenRoute(world: GeneratedExpedition) {
  const random = new SeededRandom(world.seed + '|haven');
  const walls = world.cells.map((row) => row.map((cell) => cell.walkable ? TILE.EMPTY : TILE.WALL));
  const seats: Spot[] = [];
  for (const entity of world.entities) {
    const { position } = entity;
    walls[position.y][position.x] = TILE.WALL;
    if (entity.kind !== 'prop') continue;
    const perch = entity.propId;
    if (isHavenPerch(perch)) {
      seats.push({ ...position, perch });
    }
  }
  walls[world.extraction.y][world.extraction.x] = TILE.WALL;
  const floor = walls.flatMap((row, y) => row.flatMap((tile, x) => tile === TILE.EMPTY ? [{ x, y }] : []));
  const desk = { x: world.spawn.x + 3, y: world.spawn.y };
  // The journal and furniture can box in a tile that looks free. Flood
  // out from the cart to find a desk-side start with a clear first trip.
  // Sort a copy so subsequent seeded walks keep their original order.
  const cart = seats.find((s) => s.perch === 'returnCart');
  const fromCart = cart && routesFrom(cart, walls, []);
  const byDesk = [...floor].sort((a, b) => distance(a, desk) - distance(b, desk));
  let here: Spot = byDesk.find((p) => fromCart?.to(p)) ?? byDesk[0];
  const legs: Leg[] = [{ to: here, ms: 3300 }];
  let playful = new SeededRandom(world.seed + '|haven:tag').chance(1 / 12);
  let step: { from: Point; to: Point; age: number } | undefined;
  let firstTrip = true;
  let still = false;
  let elapsed = 0;

  function wander(player: Point, canPlayTag: boolean) {
    // Choose a landing at takeoff. The archivist might now be standing
    // where Haven left the floor. Wait if every safe landing is occupied.
    if (here.perch) {
      const landing = random.pick(neighbors(here).filter((p) =>
        walls[p.y]?.[p.x] === TILE.EMPTY && distance(p, player) > 0,
      ));
      if (landing) legs.push({ to: landing, ms: 360 });
      legs.push({ to: landing ?? here, ms: random.int(650, 1300) });
      return;
    }
    // Route around the archivist, even when they have left the landing pad.
    const aisles = walls.slice();
    aisles[player.y] = walls[player.y].slice();
    aisles[player.y][player.x] = TILE.WALL;
    const routes = routesFrom(here, aisles, []);
    // Once at most, approach the last two tiles in the reader's direction
    // of travel. Retrace the same clear aisle at a sprint after the tap.
    if (!firstTrip && step && canPlayTag && distance(step.to, player) === 0) {
      const { from, to } = step;
      const path = routes.to({ x: 2 * from.x - to.x, y: 2 * from.y - to.y });
      if (path && path.length >= 2 && path.length <= 6 && path.every((p) => distance(p, from) > 0)) {
        playful = false;
        step = undefined;
        for (const p of [...path, from]) legs.push({ to: p, ms: 125, chasing: to });
        legs.push({ to: from, ms: 280, tag: to });
        for (const p of [...path.reverse(), here]) legs.push({ to: p, ms: 125 });
        legs.push({ to: here, ms: 1700 });
        return;
      }
    }
    const trot = (to: Point) => {
      const path = routes.to(to);
      if (!path) return false;
      const ms = path.length <= 8 && random.chance(0.25) ? 130 : random.int(220, 300);
      for (const step of path) legs.push({ to: step, ms });
      return true;
    };
    const nearby = distance(here, player) <= 8;
    const options = firstTrip
      ? seats.filter((s) => s.perch === 'returnCart')
      : seats.filter((s) => distance(s, here) <= 7);
    if (firstTrip || (nearby && random.chance(0.35))) {
      firstTrip = false;
      for (const seat of random.shuffle(options)) {
        const approaches = neighbors(seat).sort((a, b) => distance(a, here) - distance(b, here));
        if (approaches.some(trot)) {
          legs.push({ to: seat, ms: 440 }, { to: seat, ms: random.int(2400, 4600) });
          return;
        }
      }
    }
    const visiting = random.chance(nearby ? 0.25 : 0.75);
    const near = visiting ? player : here;
    const choices = floor.filter((p) => {
      const d = distance(p, near);
      return d >= 2 && d <= (visiting ? 4 : 8) && distance(p, here) >= 2;
    });
    // Sometimes seek out a hand. If those tiles are occupied, settle
    // farther away in the same aisle instead of displacing a landmark.
    const cameOver = visiting && random.shuffle(neighbors(player))
      .some((p) => aisles[p.y]?.[p.x] === TILE.EMPTY && distance(p, here) > 0 && trot(p));
    if (!cameOver) random.shuffle(choices).some(trot);
    legs.push({ to: legs.at(-1)?.to ?? here, ms: random.int(1700, 4400) });
  }

  return {
    forgetStep() {
      step = undefined;
    },
    followStep(from: Point, to: Point) {
      step = playful && !still && distance(from, to) === 1 &&
        walls[from.y]?.[from.x] === TILE.EMPTY && walls[to.y]?.[to.x] === TILE.EMPTY
        ? { from: { ...from }, to: { ...to }, age: 0 }
        : undefined;
    },
    update(deltaMs: number, player: Point, reduced = false, canPlayTag = false): HavenPose {
      if (reduced && !still) {
        step = undefined;
        // Ground a partial stride or hop at its nearest free end. Retire the
        // old path so the next outing starts from this exact resting place.
        const { to, ms } = legs[0];
        if (distance(to, player) > 0 && (elapsed >= ms / 2 || distance(here, player) === 0)) here = to;
        if (distance(here, player) === 0) {
          here = neighbors(here).find((p) => walls[p.y]?.[p.x] === TILE.EMPTY) ?? here;
        }
        legs.length = 0;
        legs.push({ to: here, ms: firstTrip ? 3300 : 1200 });
        elapsed = 0;
      }
      still = reduced;
      const chase = legs[0];
      if (chase.chasing && (!canPlayTag || distance(chase.chasing, player) > 0)) {
        // They moved. Reverse this stride at the same position and use the
        // matching return leg, skipping the tap and the rest of the chase.
        legs.splice(0, legs.findIndex((leg) => leg.to === here));
        here = chase.to;
        elapsed = chase.ms - elapsed;
      }
      const tick = !still && Number.isFinite(deltaMs) && deltaMs > 0 ? deltaMs : 0;
      elapsed += tick;
      if (step && (step.age += tick) > 6500) step = undefined;
      while (elapsed >= legs[0].ms) {
        const leg = legs.shift()!;
        elapsed -= leg.ms;
        here = leg.to;
        if (!legs.length) wander(player, canPlayTag);
        // Even a late frame gets a visible tap before the getaway.
        if (legs[0].tag) elapsed = Math.min(elapsed, legs[0].ms / 2);
      }
      const { to, ms, tag } = legs[0];
      const phase = elapsed / ms;
      const dx = (tag ?? to).x - here.x;
      const dy = (tag ?? to).y - here.y;
      const running = dx !== 0 || dy !== 0;
      const support = here.perch ? here : to.perch ? to : undefined;
      return {
        x: here.x + (to.x - here.x) * phase,
        y: here.y + (to.y - here.y) * phase,
        tag: tag ? phase : undefined,
        facing: dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'up' : 'down',
        running,
        phase,
        blink: !running && Math.abs(elapsed - ms * 0.65) < 80,
        support,
        perch: support?.perch,
        elevation: (here.perch ? 1 - phase : 0) + (to.perch ? phase : 0),
        jump: running && support ? phase : null,
      };
    },
  };
}
