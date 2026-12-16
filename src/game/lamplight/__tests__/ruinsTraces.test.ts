import type Phaser from 'phaser';
import archive from '../../../../public/lamplight/ruins/frames.json';
import aftermath from '../../../../public/lamplight/ruins/aftermath.json';
import landmarks from '../../../../public/lamplight/ruins/journeys.json';
import neighborhoods from '../../../../public/lamplight/ruins/neighborhoods.json';
import traces from '../../../../public/lamplight/ruins/traces.json';
import { describe, expect, it, vi } from 'vitest';
import { EXPEDITION_THEME_IDS, generateExpedition } from '../../expeditions';
import { buildScenery, preloadRuins } from '../ruins';
import { horizonMask } from '../ruinsHorizon';
import { clearTraces, planTraces, poolReflections, traceFrames, WATER_FRAMES } from '../ruinsTraces';
import { center, STEP, sceneryOccupants } from '../scenery';

const frames: Record<string, { w: number; h: number; ox: number; oy: number }> = {
  ...archive, ...aftermath, ...landmarks, ...traces, ...neighborhoods,
};

describe('weathering and distant scenery', () => {
  it('skips missing optional paper art before computing its bounds or trying to paint it', () => {
    const plan = { marks: [], pools: [], stains: [], footprints: [], stances: [] };
    const page = { name: 'folio0', x: 240, y: 180, scale: 1, alpha: 1 };
    expect(clearTraces(plan, [page], {})).toEqual([]);
    expect(clearTraces(plan, [page], frames)).toEqual([page]);
  });

  it('preloads shared atlases without depending on separate frame metadata responses', () => {
    const load = { image: vi.fn(), spritesheet: vi.fn(), json: vi.fn() };
    preloadRuins({ textures: { exists: () => false }, load } as unknown as Phaser.Scene);
    expect(load.image.mock.calls.map(([key]) => key)).toEqual(
      expect.arrayContaining(['lamplight-ruins', 'lamplight-traces', 'lamplight-aftermath', 'lamplight-neighborhoods']),
    );
    expect(load.image.mock.calls.map(([key]) => key)).not.toContain('lamplight-journeys');
    expect(load.json).not.toHaveBeenCalled();
  });

  it.each([
    ['harbor', 'beacon'],
    ['caravan', 'cistern'],
    ['observatory', 'dome'],
    ['theatre', 'stage'],
  ] as const)('keeps the %s landmark behind the navigation line', (themeId, name) => {
    const world = generateExpedition({ themeId, seed: 'theme-' + themeId, collectedFragmentIds: [] });
    const art = buildScenery(world);
    const stamp = art.walls.find((item) => item.name === name)!;
    const { h, oy } = landmarks[name];
    const edge = center(world.spawn.y) - 2.5 * STEP;
    // The atlas has at least two transparent pixels at the bottom.
    const base = stamp.y + (h - 2 - oy) * stamp.scale;
    expect(base).toBeLessThanOrEqual(edge - 2);
    expect(base).toBeGreaterThan(edge - 8);
    if (name !== 'stage') expect(stamp.y - oy * stamp.scale).toBeGreaterThan(center(world.spawn.y) - 356);
    expect(art.details.some((item) =>
      item.name.startsWith('folio') && Math.abs(item.x - stamp.x) < STEP &&
      item.y > edge && item.y < edge + STEP,
    )).toBe(false);
  });

  it.each(EXPEDITION_THEME_IDS)('keeps %s deposits on the ground and clear of pickups', (themeId) => {
    for (const seed of [
      'theme-' + themeId,
      'winter',
      'lamplight-823',
      'steady-lantern',
      'meridian',
      'alexandria-49',
      'after-rain',
    ]) {
      const world = generateExpedition({ themeId, seed, collectedFragmentIds: [] });
      const art = buildScenery(world);
      const snapshot = JSON.stringify(world);
      const plan = planTraces(world, art, frames);
      expect(plan, seed).toEqual(planTraces(world, art, frames));
      expect(JSON.stringify(world)).toBe(snapshot);
      if (seed === 'theme-' + themeId) expect(plan.marks, themeId).toHaveLength(2);
      for (const { left, right, top, bottom } of plan.footprints) {
        for (let y = Math.floor(top / STEP); y <= Math.floor(bottom / STEP); y++) {
          for (let x = Math.floor(left / STEP); x <= Math.floor(right / STEP); x++) {
            const cell = world.cells[y]?.[x];
            expect(cell?.walkable && cell.surface !== 'water', seed).toBe(true);
          }
        }
        const collisions = sceneryOccupants(world).filter(
          ({ position: { x, y } }) =>
            center(x) + 38 > left &&
            center(x) - 38 < right &&
            center(y) + 38 > top &&
            center(y) - 38 < bottom,
        );
        expect(collisions, seed).toEqual([]);
      }
      if (themeId === 'observatory') {
        const compasses = art.floors.filter((f) => f.name === 'tileStar3');
        expect(compasses.length).toBeLessThanOrEqual(1);
        for (const { x, y } of compasses) {
          const coversCompass = plan.footprints.some(
            (f) =>
              f.left < x + STEP / 2 &&
              f.right > x - STEP / 2 &&
              f.top < y + STEP / 2 &&
              f.bottom > y - STEP / 2,
          );
          expect(coversCompass, seed).toBe(false);
        }
      }
    }
  });

  it.each([
    ['scriptorium', 'polish-9'], ['cathedral', 'polish-18'], ['university', 'zoomies-439'],
    ['gardens', 'polish-23'], ['harbor', 'polish-1'], ['theatre', 'polish-15'],
    ['observatory', 'polish-7'], ['caravan', 'winter'], ['school', 'polish-13'],
    ['library', 'meridian'], ['rec', 'polish-25'], ['depot', 'polish-0'],
  ] as const)('leaves room for the player at %s interactions', (themeId, seed) => {
    const world = generateExpedition({ themeId, seed, collectedFragmentIds: [] });
    const art = buildScenery(world);
    const plan = planTraces(world, art, frames);
    const loose = clearTraces(plan, [...art.details, ...art.inlay], frames).filter(
      (s) => !s.solid && /^(folio|vellum|books|salvage|satchel|tickets)/.test(s.name),
    );
    const bases = [world.extraction];
    for (const item of [...world.entities, world.vault]) {
      if (!item) continue;
      const { x, y } = item.position;
      const perch = 'propId' in item;
      if (perch && !['returnCart', 'terminal', 'armchair'].includes(item.propId)) continue;
      bases.push(item.position);
      if (!perch && 'kind' in item && item.kind !== 'npc') continue;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (perch || !dx || !dy) bases.push({ x: x + dx, y: y + dy });
        }
      }
    }
    for (const { name, x, y, scale } of [...loose, ...plan.marks]) {
      const { w, h, ox, oy } = frames[name];
      const conflict = bases.find((p) => world.cells[p.y]?.[p.x]?.walkable &&
        center(p.x) + 40 > x - ox * scale && center(p.x) - 40 < x + (w - ox) * scale &&
        center(p.y) + 46 > y - oy * scale && center(p.y) - 46 < y + (h - oy) * scale);
      expect(conflict, name).toBeUndefined();
    }
  });

  it.each(['theme-library', 'zoomies-439'])('keeps Haven’s approaches clear in %s', (seed) => {
    const world = generateExpedition({ themeId: 'library', seed, collectedFragmentIds: [] });
    const art = buildScenery(world);
    const plan = planTraces(world, art, frames);
    const slips = plan.marks.find((item) => item.name === 'holdSlips')!;
    const dx = center(world.spawn.x) - slips.x, dy = center(world.spawn.y) - slips.y;
    expect(Math.hypot(dx, dy)).toBeLessThan(7 * STEP);
    for (const item of world.entities) {
      if (item.kind !== 'prop' || !['terminal', 'armchair', 'returnCart'].includes(item.propId)) continue;
      const { x, y } = item.position;
      const rubble = art.inlay.filter((t) => /^(fault|satchel|salvage|shards)/.test(t.name) &&
        Math.abs(Math.floor(t.x / STEP) - x) <= 1 && Math.abs(Math.floor(t.y / STEP) - y) <= 1);
      expect(rubble, item.propId).toEqual([]);
    }
  });

  it('takes the contact shadow with any discarded stack of books', () => {
    const world = generateExpedition({ themeId: 'library', seed: 'theme-library', collectedFragmentIds: [] });
    const art = buildScenery(world);
    const details = clearTraces(planTraces(world, art, frames), art.details, frames);
    const culled = art.details.find((s) => s.name.startsWith('books') && !details.includes(s));
    expect(culled?.contact).toBeDefined();
    expect(art.shadow).not.toContainEqual(culled?.contact);
  });

  it.each(['harbor', 'observatory', 'caravan'] as const)(
    'never paints scenery on a walkable %s cell',
    (themeId) => {
      for (const seed of ['theme-' + themeId, 'snowflake', 'meridian']) {
        const world = generateExpedition({ themeId, seed, collectedFragmentIds: [] });
        const { values, w, h } = horizonMask(world);
        let inside = 0,
          outside = 0;
        for (let j = 0; j < h; j++)
          for (let i = 0; i < w; i++) {
            if (!values[j * w + i]) continue;
            const x = Math.floor((center(world.spawn.x) + (i + 0.5 - w / 2) * 8) / STEP);
            const y = Math.floor((center(world.spawn.y) + (j + 0.5 - h / 2) * 8) / STEP);
            if (world.cells[y]?.[x]?.walkable) inside++;
            else outside++;
          }
        expect(inside).toBe(0);
        expect(outside).toBeGreaterThan(0);
      }
    },
  );
  it('spaces pool reflections across wet grout without crossing the dry rim', () => {
    for (const seed of ['theme-rec', 'winter', 'steady-lantern', 'meridian']) {
      const world = generateExpedition({ themeId: 'rec', seed, collectedFragmentIds: [] });
      const reflections = poolReflections(world);
      expect(reflections).toEqual(poolReflections(world));
      expect(reflections.length).toBeGreaterThan(1);
      expect(new Set(reflections.map((r) => r.scale)).size).toBeGreaterThan(1);
      for (const [i, { x, y, scale, offset }] of reflections.entries()) {
        expect(offset).toBeGreaterThanOrEqual(0);
        expect(offset).toBeLessThan(WATER_FRAMES);
        for (const other of reflections.slice(0, i)) {
          expect(Math.hypot(other.x - x, other.y - y)).toBeGreaterThanOrEqual(2.5 * STEP);
        }
        for (const edge of [x - 80 * scale, x + 80 * scale]) {
          for (const side of [y - 40 * scale, y + 40 * scale]) {
            expect(world.cells[Math.floor(side / STEP)][Math.floor(edge / STEP)]).toMatchObject({
              walkable: true,
              surface: 'water',
            });
          }
        }
      }
    }
    const harbor = generateExpedition({ themeId: 'harbor', seed: 'theme-harbor', collectedFragmentIds: [] });
    expect(poolReflections(harbor)).toEqual([]);
  });

  it('skips the duplicate end frames and holds both loops absolutely still in reduced motion', () => {
    const water = new Set<number>(),
      sun = new Set<number>();
    for (let t = 0; t < 16000; t += 20) {
      const f = traceFrames(t, false);
      water.add(f.water);
      sun.add(f.sun);
      expect(traceFrames(t, true)).toEqual({ water: 0, sun: 0 });
      expect(traceFrames(t + 16000, false)).toEqual(f);
    }
    expect(water.size).toBe(96);
    expect(sun.size).toBe(100);
    expect(traceFrames(8000, false)).toEqual({ water: 0, sun: 50 });
    expect(traceFrames(15999, false)).toEqual({ water: 95, sun: 99 });
  });
});
