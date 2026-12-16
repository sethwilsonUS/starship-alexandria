import type { GeneratedExpedition, ThemeId } from '@/game/expeditions/types';
import { interactionStances } from '@/game/expeditions/furnishings';
import { SeededRandom } from '@/game/expeditions/rng';
import { STEP, center, roofLeak, sceneryOccupants, type Stamp, type Scenery } from './scenery';

// The offsets select a side of the composition. The actual painted footprint
// must clear every occupied tile, lamp, wall and the entire transporter.
const deposits: Record<ThemeId, [relief: string, x: number, y: number, keepsake: string]> = {
  scriptorium: ['index', -1, 2.4, 'letter'],
  cathedral: ['tracery', 3.35, -1.22, 'beads'],
  university: ['pediment', -4.5, 0.1, 'proofs'],
  gardens: ['lattice', 4.8, -1.7, 'shears'],
  harbor: ['seine', -2.9, 1.4, 'lifeRing'],
  theatre: ['sunburst', 3.4, 1.1, 'violin'],
  observatory: ['iceDial', 3.7, 1.4, 'starChart'],
  caravan: ['inlay', -2.1, 2.2, 'slippers'],
  school: ['mapleDrift', -2.8, 0.6, 'paperPlane'],
  library: ['holdSlips', -3.1, -1, 'spectacles'],
  rec: ['potsherds', 3.8, 1.7, 'paddles'],
  depot: ['tickets', -3.6, -0.7, 'winterScarf'],
};

const wear: Record<ThemeId, [stamp: string, x: number, y: number, scale: number, alpha: number]> = {
  scriptorium: ['grain', 1.5, 2.4, 1, 0.65],
  cathedral: ['crack', 3, 2.5, 1.63, 0.83],
  university: ['roots', 4.4, -1.1, 1.42, 0.91],
  gardens: ['bracken', 3.9, 2.28, 1.28, 0.85],
  harbor: ['salt', 0.5, 2.6, 1, 0.63],
  theatre: ['foils', 0, 3.2, 1.42, 0.55],
  observatory: ['driven', 2.4, -1.18, 1.37, 0.78],
  caravan: ['ochre', 4.3, 1.8, 1.34, 0.87],
  school: ['roots', -3, 2.9, 1.04, 0.62],
  library: ['grain', 4, -0.5, 1, 0.72],
  rec: ['grain', -3.5, 2.4, 1, 0.64],
  depot: ['crack', -1.5, 3.4, 1.5, 0.82],
};

type Frame = { w: number; h: number; ox: number; oy: number };
type Footprint = { left: number; right: number; top: number; bottom: number };
export type TracePlan = {
  marks: Stamp[];
  pools: Stamp[];
  stains: Stamp[];
  footprints: Footprint[];
  stances: Footprint[];
};

function overlap(a: Footprint, b: Footprint) {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function rect(x: number, y: number, rx: number, ry: number): Footprint {
  return { left: x - rx, right: x + rx, top: y - ry, bottom: y + ry };
}

function bounds(frame: Frame, x: number, y: number, scale: number): Footprint {
  return {
    left: x - frame.ox * scale,
    top: y - frame.oy * scale,
    right: x + (frame.w - frame.ox) * scale,
    bottom: y + (frame.h - frame.oy) * scale,
  };
}

export function planTraces(
  world: GeneratedExpedition,
  art: Scenery,
  frames: Record<string, Frame>,
): TracePlan {
  const { spawn, themeId } = world;
  const random = new SeededRandom(world.seed + '|' + themeId + '|traces');
  const [relief, dx, dy, keepsake] = deposits[themeId];
  const marks: Stamp[] = [],
    pools: Stamp[] = [];
  const footprints: Footprint[] = [],
    stains: Stamp[] = [];
  const x0 = center(spawn.x),
    y0 = center(spawn.y);
  // The lantern swings beyond the standing tile, and the locator extends
  // 45 px below its center. Leave a small margin for their silhouettes.
  const stances = interactionStances(world).map(({ x, y }) =>
    rect(center(x), center(y) - 6, 48, 55),
  );
  const obstacles = sceneryOccupants(world).map(({ position: p }) =>
    rect(center(p.x), center(p.y), 38, 38),
  );
  if (themeId === 'observatory') {
    const compass = art.floors.find((f) => f.name === 'tileStar3');
    if (compass) obstacles.push(rect(compass.x, compass.y, STEP / 2, STEP / 2));
  }
  for (const item of art.details) {
    if (!item.solid && /^(lamp|candles0|flotsam|mooring)/.test(item.name)) {
      obstacles.push(rect(item.x, item.y, 26, 24));
    }
  }
  for (const { name, x, y, scale } of art.inlay) {
    if (name.startsWith('rug')) obstacles.push(rect(x, y, 94 * scale, 94 * scale));
  }
  const leak = roofLeak(world);
  if (leak) {
    const { scale } = leak;
    pools.push({ name: 'rain', x: leak.x, y: leak.y, scale, alpha: 0.69 });
    footprints.push(rect(leak.x, leak.y, 96 * scale, 48 * scale));
  }
  function fits(r: Footprint) {
    // Keep clear of the circular brass inlay. A rectangular exclusion here
    // would unnecessarily remove the corners of the smaller scriptoria.
    const dx = Math.max(0, r.left - x0, x0 - r.right);
    const dy = Math.max(0, r.top - y0, y0 - r.bottom);
    if (Math.hypot(dx, dy) < (themeId === 'university' ? 160 : 119)) return false;
    if (footprints.some((f) => overlap(f, r))) return false;
    for (let j = Math.floor(r.top / STEP); j <= Math.floor(r.bottom / STEP); j++) {
      for (let i = Math.floor(r.left / STEP); i <= Math.floor(r.right / STEP); i++) {
        const cell = world.cells[j]?.[i];
        if (!cell?.walkable || cell.surface === 'water') return false;
      }
    }
    return !obstacles.some((ob) => overlap(r, ob));
  }

  // Try a hand-picked bearing first, then nearby dry locations. A missing
  // deposit is preferable to a second visible obstacle on a busy map.
  function place(
    name: string,
    x: number,
    y: number,
    size: number,
    alpha: number,
    layer: Stamp[] = marks,
  ) {
    const frame = name === 'rain' ? { w: 192, h: 96, ox: 96, oy: 48 } : frames[name];
    const candidates = [];
    for (let j = -4; j <= 4; j++)
      for (let i = -6; i <= 6; i++) {
        candidates.push({
          x: x + (i * STEP) / 2,
          y: y + (j * STEP) / 2,
          score: Math.hypot(i, j) + random.next() * 1.75,
        });
      }
    candidates.sort((a, b) => a.score - b.score);
    for (const factor of [1, 0.84, 0.68, 0.55]) {
      const scale = factor * size;
      for (const { x, y, score } of candidates) {
        if (factor > 0.7 && score > 3.8) continue;
        const r = bounds(frame, x, y, scale);
        if (!fits(r)) continue;
        // Move distinctive keepsakes out of the action. Puddles, cracks
        // and the grain of the boards can continue underneath the player.
        if (layer === marks && name !== 'rain' && stances.some((s) => overlap(r, s))) continue;
        // Reeds spread from the grass, never an isolated green bar on a path.
        if (
          name === 'bracken' &&
          world.cells[Math.floor((y + 20) / STEP)]?.[Math.floor(x / STEP)]?.surface === 'dirt'
        )
          continue;
        (name === 'rain' ? pools : layer).push({ name, x, y, scale, alpha });
        footprints.push(r);
        return;
      }
    }
  }

  place(relief, x0 + dx * STEP, y0 + dy * STEP, 1, 0.96);
  const wet = ['harbor', 'gardens', 'school', 'depot'].includes(themeId);
  if (wet)
    place('rain', x0 + (dx < 0 ? 2.9 : -2.9) * STEP, y0 + (dy < 0 ? 2.7 : -0.3) * STEP, 1.44, 0.77);
  if (themeId === 'cathedral') place('rain', x0 - 4.8 * STEP, y0 + 1.3 * STEP, 1.31, 0.61);
  const [u, v] =
    themeId === 'harbor' ? [1.4, 2.8] : themeId === 'scriptorium' ? [-2, -1.3] : [-dx * 0.75, -dy + 0.5];
  place(keepsake, x0 + u * STEP, y0 + v * STEP, 0.86, 0.92);
  const [motif, mx, my, scale, alpha] = wear[themeId];
  place(motif, x0 + mx * STEP, y0 + my * STEP, scale, alpha, stains);
  // Keep the second occurrence in a different room and adjust its scale.
  // The opera house's unique brass sweep belongs by the stage alone.
  if (themeId !== 'theatre') {
    const used = [spawn];
    for (const zone of world.zones) {
      if (used.some((p) => Math.hypot(p.x - zone.center.x, p.y - zone.center.y) < 13)) continue;
      const { x, y } = zone.center;
      const surface = world.cells[y]?.[x]?.surface;
      if ((themeId === 'scriptorium' || themeId === 'harbor') && surface !== 'wood') continue;
      if (themeId === 'gardens' && surface !== 'grass' && surface !== 'dirt') continue;
      if (themeId === 'caravan' && surface !== 'sand') continue;
      if (themeId === 'observatory' && surface === 'wood') continue;
      place(motif, center(x), center(y), scale * (0.71 + 0.42 * random.next()), alpha * 0.86, stains);
      used.push(zone.center);
    }
  }
  return { marks, pools, footprints, stains, stances };
}

// Never layer stray pages over a delicately drawn silhouette. Leave all
// meaningful items (including the base of the stage drip) in place.
export function clearTraces(plan: TracePlan, items: Stamp[], frames: Record<string, Frame>) {
  const papers: Stamp[] = [];
  return items.filter((item) => {
    if (item.solid) return true;
    const { name, x, y } = item;
    const paper = /^(folio|vellum|books|salvage|satchel|tickets)/.test(name);
    if (!paper && !/^(shards|leaves|spars|petals|fault|prisms|joist|tidemark|mapleDrift|potsherds)/.test(name))
      return true;
    if (name === 'tidemark1' && plan.pools.some((p) => p.x === x && p.y === y)) return true;
    // An optional page without a frame cannot be measured or painted.
    if (paper && !frames[name]) return false;
    const r = paper ? bounds(frames[name], x, y, item.scale) : rect(x, y, 22, 22);
    if (plan.footprints.some((f) => overlap(f, r))) return false;
    if (paper && plan.stances.some((s) => overlap(s, r))) return false;
    // Leave a margin between the two dressing passes. In particular, a
    // stray page beside the stack of slips can read as one oversized pile.
    if (paper && plan.marks.some((m) => Math.hypot(x - m.x, y - m.y) < STEP)) return false;
    if (name.startsWith('folio')) {
      if (papers.some((p) => Math.hypot(x - p.x, y - p.y) < 154)) return false;
      papers.push(item);
    }
    return true;
  });
}

export const WATER_FRAMES = 96;

// A few glints cross the submerged grout. Each 2:1 reflection fits inside
// a pair of wet tiles, even along the dry rim of the swimming pool.
export function poolReflections(world: GeneratedExpedition) {
  const glints: { x: number; y: number; scale: number; offset: number }[] = [];
  if (world.themeId !== 'rec') return glints;
  const random = new SeededRandom(world.seed + '|pool-reflections');
  const pairs = [];
  for (const [row, cells] of world.cells.entries()) {
    for (const [col, left] of cells.entries()) {
      const right = cells[col + 1];
      if (left.walkable && left.surface === 'water' && right?.walkable && right.surface === 'water') {
        pairs.push({ x: (col + 1) * STEP, y: center(row) });
      }
    }
  }
  for (const { x, y } of random.shuffle(pairs)) {
    if (glints.some((g) => Math.hypot(g.x - x, g.y - y) < STEP * 2.5)) continue;
    glints.push({ x, y, scale: 0.6 + random.next() * 0.36, offset: random.int(0, WATER_FRAMES - 1) });
  }
  return glints;
}

export function traceFrames(time: number, reduced: boolean) {
  return {
    water: reduced ? 0 : Math.floor(time * 0.012) % WATER_FRAMES,
    sun: reduced ? 0 : Math.floor(time / 160) % 100,
  };
}
