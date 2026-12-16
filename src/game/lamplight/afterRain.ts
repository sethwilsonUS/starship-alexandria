import { SeededRandom } from '@/game/expeditions/rng';
import { isHavenPerch } from '@/game/expeditions/furnishings';
import type { GeneratedExpedition, ThemeId } from '@/game/expeditions/types';
import { center, STEP, roofLeak, sceneryOccupants, type Scenery } from './scenery';

// Spilled low relief can be crossed. Tall objects are confined to existing
// wall bays or the bases of solid furniture in the expedition model.
const remnants: Record<ThemeId, readonly string[]> = {
  scriptorium: ['spars1', 'salvage0', 'satchel0', 'salvage1'],
  cathedral: ['prisms0', 'fault1', 'prisms0', 'salvage0'],
  university: ['fault3', 'prisms1', 'satchel1', 'salvage0'],
  gardens: ['prisms1', 'tidemark2', 'spars0', 'salvage1'],
  harbor: ['joist1', 'tidemark0', 'satchel0', 'joist0'],
  theatre: ['spars0', 'tidemark1', 'salvage1', 'prisms0'],
  observatory: ['prisms1', 'fault2', 'satchel1', 'spars0'],
  caravan: ['satchel1', 'spars1', 'salvage0', 'fault4'],
  school: ['mapleDrift', 'tidemark1', 'mapleDrift', 'salvage1'],
  library: ['salvage0', 'fault2', 'satchel1', 'salvage1'],
  rec: ['tidemark1', 'salvage0', 'tidemark3', 'potsherds'],
  depot: ['satchel1', 'tidemark2', 'tickets', 'fault1'],
};

/** A break in a roof or a burst bank has a point of origin. Let damage fall
 * away from it in a short trail. Occupied tiles interrupt the trail, including
 * the bases of furniture, so that the art can't undermine a pickup's contour. */
export function scatterRemnants(world: GeneratedExpedition, art: Scenery): void {
  const { themeId, spawn, zones } = world;
  const rng = new SeededRandom(world.seed + '|' + themeId + '|after-rain');
  const taken = new Set(sceneryOccupants(world).map(({ position: p }) => p.x + ',' + p.y));
  // Haven's face, ears and floating heart project onto the row behind
  // his seat. Keep the player’s approaches clear too, especially the path
  // past the front of the desk when they play tag.
  for (const item of world.entities) {
    if (item.kind !== 'prop' || !isHavenPerch(item.propId)) continue;
    const { x, y } = item.position;
    for (let col = x - 1; col <= x + 1; col++) {
      for (let row = y - 1; row <= y + 1; row++) taken.add(col + ',' + row);
    }
  }
  // A loose lamp need not block a footstep, but its base must not float
  // above a puddle either. Reserve the real locations of the painted lights.
  for (const { name, x, y } of art.details) {
    if (name === 'lamp' || name === 'candles0' || name.startsWith('flotsam'))
      taken.add(Math.floor(x / STEP) + ',' + Math.floor(y / STEP));
  }
  const leak = roofLeak(world);
  if (leak) {
    for (let col = leak.col - 1; col <= leak.col + 1; col++) taken.add(col + ',' + leak.row);
  }
  function clear(x: number, y: number) {
    return (
      world.cells[y]?.[x]?.walkable &&
      !taken.has(x + ',' + y) &&
      (themeId !== 'rec' || world.cells[y][x].surface !== 'water') &&
      Math.hypot(x - spawn.x, y - spawn.y) > 2.2
    );
  }
  // Lay these below rugs and brasswork as well as below the furniture.
  // If the tiles alongside are occupied or drop away, shrink the spill.
  const floor: Scenery['inlay'] = [];
  const motifs = remnants[themeId];
  const wet = ['harbor', 'gardens', 'theatre', 'rec', 'school', 'depot'].includes(themeId);
  const fragments = rng.shuffle([...motifs]);
  let index = 0;
  for (const zone of zones) {
    const { x, y } = zone.center;
    const start = world.cells[spawn.y][spawn.x].zoneId === zone.id;
    const candidates = [];
    for (let v = zone.bounds.y1; v <= zone.bounds.y2; v++) {
      for (let u = zone.bounds.x1; u <= zone.bounds.x2; u++) {
        if (!clear(u, v) || world.cells[v][u].zoneId !== zone.id) continue;
        const distance = Math.hypot(x - u, y - v);
        if (distance < 1.6 || (start && (Math.abs(u - x) > 6 || Math.abs(v - y) > 3))) continue;
        const edge =
          !world.cells[v - 1][u].walkable ||
          !world.cells[v][u - 1].walkable ||
          !world.cells[v][u + 1].walkable;
        candidates.push({ u, v, weight: rng.next() + (edge ? 0.39 : 0) });
      }
    }
    candidates.sort((a, b) => b.weight - a.weight);
    const used: { u: number; v: number }[] = [];
    for (const { u, v } of candidates) {
      if (used.length >= (start ? 3 : 2)) break;
      if (used.some((p) => Math.hypot(p.u - u, p.v - v) < 3) || !clear(u, v)) continue;
      used.push({ u, v });
      const cx = center(u),
        cy = center(v);
      const wide = clear(u - 1, v) && clear(u + 1, v);
      const margin = wide ? 1 : 0.55;
      const surface = world.cells[v][u].surface;
      const stain = wet || surface === 'water' ? 'tidemark' + rng.int(0, 3) : 'fault' + rng.int(0, 4);
      const name = surface === 'water' ? 'joist0' : fragments[index++ % fragments.length];
      // Place the main deposit on the floor, below the actor's boot shadow.
      if (!name.startsWith('tidemark') && !name.startsWith('fault')) {
        floor.push({
          name: stain,
          x: cx,
          y: cy,
          scale: margin * (wet ? 0.85 : 0.96),
          alpha: wet ? 0.46 : 0.75,
        });
      }
      const pool = name.startsWith('tidemark');
      floor.push({
        name,
        x: cx,
        y: cy,
        scale: (pool ? margin : wide ? 1 : 0.76) * (0.9 + rng.next() * 0.17),
        alpha: pool ? 0.66 : 1,
      });
      taken.add(u + ',' + v);
      const dx = Math.abs(x - u) >= Math.abs(y - v) ? Math.sign(x - u) : 0;
      const dy = dx === 0 ? Math.sign(y - v) : 0;
      for (let step = 1; step <= 2; step++) {
        const a = u + dx * step,
          b = v + dy * step;
        if (!clear(a, b)) break;
        const tail =
          themeId === 'gardens' || themeId === 'school' ? 'leaves' : themeId === 'theatre' ? 'petals' : wet ? 'spars' : 'shards';
        const detail = tail === 'petals' ? tail : tail + rng.int(0, tail === 'spars' ? 1 : 2);
        floor.push({
          name: detail,
          x: center(a) - dx * 22,
          y: center(b) - dy * 22,
          scale: step === 1 ? 0.65 : 0.38,
          alpha: 0.87,
        });
        taken.add(a + ',' + b);
      }
    }
  }
  art.inlay.unshift(...floor);
}
